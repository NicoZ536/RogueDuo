/**
 * NetSession liveness layer on top of SessionCore: heartbeats on both channels, loss detection, the reconnect
 * window, page lifecycle handling (frozen timers on iOS, visibility, pagehide), the liveness probe, the
 * connection test and the serverless (manual) handshake wiring.
 * Role specific signaling logic lives in sessionHost.ts / sessionClient.ts.
 */
import { BinTag, type LinkStats, type ManualHandshake, type NetConfig, type NetMessage, type SignalingKind } from './api';
import { createManualDriver } from './manualDriver';
import { SessionCore, type Phase, type SessionDeps } from './sessionCore';
import { monoNow, routeText } from './util/clock';

export { NET_PROTO } from './sessionCore';
export type { Phase, SessionDeps } from './sessionCore';

const PING_BYTES = 11;

export abstract class SessionBase extends SessionCore {
  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private pingSeq = 0;
  private readonly pingBuf = new ArrayBuffer(PING_BYTES);
  private readonly pingView = new DataView(this.pingBuf);
  private lastStatsAt = 0;
  private testPongsR = 0;
  private testPongsU = 0;
  /** Wall clock of the previous heartbeat tick: a large gap means the page was frozen (background, locked phone). */
  private lastTickWall = Date.now();
  /** Round trips of pings sent before this moment include a freeze of this page and say nothing about the link. */
  private rttValidFrom = 0;
  /** The partner was told that this app is in the background and has not been told yet that it is back. */
  private announcedHidden = false;
  /** Serverless mode: a code exchange for the reconnect is running; the window does not close before this. */
  private exchangeUntil = 0;
  /** Counts every inbound frame / datagram of the current session (liveness probes compare it). */
  private rxCount = 0;
  private probeTimer: ReturnType<typeof setTimeout> | null = null;
  /** When the reliable channel first refused a frame (0 = not stalled). */
  private stalledSince = 0;
  /** Tests / harness: see debugImpairInbound. */
  private debugInbound: ((data: ArrayBuffer, deliver: (data: ArrayBuffer) => void) => void) | null = null;
  private readonly onVisibility = (): void => this.visibilityChanged();
  private readonly onOnline = (): void => {
    if (this.phase === 'closed') return;
    this.signaling?.nudge?.();
    this.nudgeReconnect();
  };
  private readonly onPageHide = (ev: Event): void => {
    // The page is being unloaded for good (tab closed, reload, navigation): say goodbye so the partner does not
    // wait for the reconnect window. `persisted` = the page goes into the back/forward cache and may come back.
    if ((ev as PageTransitionEvent).persisted) return;
    this.close('pagehide');
  };

  constructor(cfg: NetConfig, deps: SessionDeps, role: 'host' | 'client', signalingKind: SignalingKind, name: string) {
    super(cfg, deps, role, signalingKind, name);
    this.heartbeat = setInterval(() => this.tick(), cfg.heartbeatMs);
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', this.onVisibility);
    }
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('online', this.onOnline);
      window.addEventListener('pagehide', this.onPageHide);
    }
  }

  protected stopLiveness(): void {
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.heartbeat = null;
    this.clearProbe();
    if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', this.onVisibility);
    }
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('online', this.onOnline);
      window.removeEventListener('pagehide', this.onPageHide);
    }
  }

  protected onLinkState(state: RTCPeerConnectionState): void {
    if (state === 'disconnected' && this.phase === 'up') this.checkSilence(true);
  }

  // ───────────────────────────── public API ─────────────────────────────

  async testConnection(): Promise<LinkStats> {
    const stats = this.ensureStats();
    if (this.phase !== 'up' || !this.link || !this.linkOpen) {
      stats.quality = 0;
      this.log('Verbindungstest: keine aktive Verbindung zum Partner.');
      this.emitState();
      return { ...stats };
    }
    this.log('Verbindungstest gestartet …');
    this.emitState();
    this.testPongsR = this.testPongsU = 0;
    const rounds = 5;
    const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < rounds; i++) {
      this.sendPings();
      await pause(80);
    }
    const deadline = monoNow() + 1500;
    while ((this.testPongsR < rounds || this.testPongsU < rounds) && monoNow() < deadline) await pause(40);
    this.pcStats = this.link ? await this.link.stats() : null;
    this.monitor.fill(stats, this.pcStats, this.isUp(), monoNow());
    const got = (n: number): string => `${Math.min(rounds, n)}/${rounds}`;
    this.log(
      `Verbindungstest: zuverlässiger Kanal ${got(this.testPongsR)}, Echtzeitkanal ${got(this.testPongsU)} Antworten, ` +
        `Laufzeit ${stats.rtt.toFixed(0)} ms, Weg: ${routeText(stats.route)}.`,
    );
    this.emitState();
    return { ...stats };
  }

  /** The current link became unusable. */
  protected linkLost(reason: string): void {
    if (this.phase === 'closed') return;
    if (this.phase === 'handshake') {
      this.handshakeFailed('ice_failed', reason);
      return;
    }
    if (this.phase !== 'up') return; // 'down': a reconnect attempt failed, the reconnect loop continues
    this.phase = 'down';
    this.lossAt = monoNow();
    this.exchangeUntil = 0; // left over from the exchange that ended the previous loss
    this.state.link = 'reconnecting';
    this.setPartnerConnected(false);
    const stats = this.ensureStats();
    stats.quality = 0;
    this.log(`Verbindung unterbrochen (${reason}) – Wiederverbindung läuft …`);
    this.emitState();
    this.fire('disconnected', { final: false, reason });
    // signaling is needed now: do not trust a socket that may have died together with the link
    this.signaling?.nudge?.();
    this.beginReconnect();
  }

  /**
   * Give the current link `probeMs` to prove that it is alive (any inbound packet) before declaring it lost.
   * Used when something only *suggests* a loss: the page was frozen, or the partner asked to resume.
   * `onDead` runs right before the loss is processed.
   */
  protected probeLink(reason: string, onDead?: () => void): void {
    if (this.phase !== 'up' || this.probeTimer) return;
    const link = this.link;
    const mark = this.rxCount;
    this.sendPings();
    this.probeTimer = setTimeout(() => {
      this.probeTimer = null;
      if (this.phase !== 'up' || this.link !== link || this.rxCount !== mark) return;
      onDead?.();
      this.linkLost(reason);
    }, this.deps.tuning.probeMs);
  }

  protected clearProbe(): void {
    if (this.probeTimer) clearTimeout(this.probeTimer);
    this.probeTimer = null;
  }

  /**
   * The page runs again after it was frozen (iOS suspends timers and sockets in the background) or it just
   * became visible. The silence of the frozen time says nothing about the link, so it is not judged; instead the
   * link is probed right away and signaling is checked, so a dead connection is noticed within `probeMs`
   * instead of after a full heartbeat timeout.
   */
  private resumed(): void {
    if (this.phase === 'closed') return;
    const now = monoNow();
    this.lastTickWall = Date.now();
    this.monitor.heard(now);
    this.monitor.resetRtt();
    this.rttValidFrom = now;
    // the reconnect window must not have "elapsed" while nothing could run
    if (this.phase === 'down') this.lossAt = Math.max(this.lossAt, now - this.cfg.reconnectWindowMs / 2);
    this.signaling?.nudge?.();
    this.afterFreeze();
    if (this.phase === 'up') {
      this.announceReturn();
      this.probeLink('keine Antwort nach der Rückkehr in die App');
    } else if (this.phase === 'down' && this.link && this.linkOpen) {
      this.sendPings();
    }
    this.nudgeReconnect();
  }

  /** Tell the partner that this app runs in the foreground again — only if it was told that it was gone. */
  private announceReturn(): void {
    if (!this.announcedHidden || (typeof document !== 'undefined' && document.visibilityState === 'hidden')) return;
    if (this.sendControl({ m: 'pause', on: false, reason: 'background' })) this.announcedHidden = false;
  }

  protected override restored(): void {
    super.restored();
    // the connection was down when this app came back: the partner still waits for the all-clear
    if (this.isUp()) this.announceReturn();
  }

  private noteRtt(sentAt: number): void {
    if (sentAt >= this.rttValidFrom) this.monitor.noteRtt(monoNow() - sentAt);
  }

  /** Role specific: wall-clock based deadlines must not have "elapsed" while the page could not run. */
  protected afterFreeze(): void {
    // nothing by default
  }

  /** How long the session waits for the partner after a loss (a running code exchange extends it further). */
  protected reconnectLimitMs(): number {
    return this.cfg.reconnectWindowMs;
  }

  /** Role specific periodic work (called once per heartbeat while the session is not closed). */
  protected onTick(): void {
    // nothing by default
  }

  private checkSilence(iceDisconnected: boolean): void {
    if (this.phase !== 'up') return;
    const silent = monoNow() - this.monitor.lastHeard;
    const limit = iceDisconnected ? Math.min(2500, this.cfg.timeoutMs) : this.cfg.timeoutMs;
    if (silent > limit) this.linkLost(iceDisconnected ? 'ICE getrennt' : 'keine Antwort vom Partner');
  }

  private tick(): void {
    if (this.phase === 'closed') return;
    const wall = Date.now();
    const gap = wall - this.lastTickWall;
    this.lastTickWall = wall;
    if (gap > Math.max(3 * this.cfg.heartbeatMs, 2500) || gap < -1000) {
      // Timers did not run for a while (page frozen) or the wall clock jumped: never judge that silence here —
      // 'visibilitychange' is not guaranteed to arrive before this timer fires.
      this.log(`App war ${Math.round(Math.abs(gap) / 1000)} s angehalten – Verbindung wird geprüft …`);
      this.resumed();
      this.emitState();
      return;
    }
    this.onTick();
    if (this.isClosed()) return;
    const now = monoNow();
    if (this.phase === 'up') {
      if (this.txStalled) this.retryStalled(now);
      else this.stalledSince = 0;
      if (!this.isUp()) return;
      this.sendPings();
      this.checkSilence(this.link?.connectionState === 'disconnected');
      if (this.phase === 'up' && now - this.lastStatsAt >= this.deps.tuning.statsMs) {
        this.lastStatsAt = now;
        const link = this.link;
        if (link) {
          void link.stats().then((s) => {
            if (this.link !== link || this.phase !== 'up') return;
            this.pcStats = s;
            this.monitor.fill(this.ensureStats(), s, true, monoNow());
            this.emitState();
          });
        }
      }
    } else if (this.phase === 'down') {
      // keep probing: if the old path comes back by itself the pongs flip us back to 'up'
      if (this.link && this.linkOpen) this.sendPings();
      if (now - this.lossAt > this.reconnectLimitMs() && now > this.exchangeUntil) {
        this.log('Wiederverbindung fehlgeschlagen – Zeitfenster abgelaufen.');
        this.endSession('timeout', 'Der Partner war zu lange nicht erreichbar.', 'timeout');
      }
    }
  }

  /**
   * The reliable channel refused a frame (send buffer full, channel closing). The receiver drops everything
   * behind the gap, so the whole unacknowledged tail is sent again, in order. If the channel keeps refusing for
   * a full timeout the connection object is useless for reliable data although datagrams may still flow:
   * give it up, so the reconnect builds a fresh one instead of "healing" the broken link over and over.
   */
  private retryStalled(now: number): void {
    if (this.stalledSince === 0) this.stalledSince = now;
    this.txStalled = false;
    this.reliable.resend(this.sendFrame);
    if (!this.txStalled) {
      this.stalledSince = 0;
      return;
    }
    if (now - this.stalledSince > this.cfg.timeoutMs) {
      this.stalledSince = 0;
      this.log('Der zuverlässige Kanal nimmt keine Daten mehr an – die Verbindung wird neu aufgebaut.');
      this.dropLink();
      this.linkLost('zuverlässiger Kanal blockiert');
    }
  }

  private sendPings(): void {
    const link = this.link;
    if (!link || !this.linkOpen) return;
    const t = monoNow();
    link.sendReliable(this.reliable.control(`{"m":"ping","t":${t}}`));
    this.pingSeq = (this.pingSeq + 1) & 0xffff;
    this.pingView.setUint8(0, BinTag.Ping);
    this.pingView.setUint16(1, this.pingSeq, true);
    this.pingView.setFloat64(3, t, true);
    link.sendBinary(this.pingBuf);
  }

  /**
   * Any inbound traffic while 'down' on the *same* link that was up before (it survived, e.g. after an ICE
   * restart or a short background pause) proves that the path works again. A brand-new link must complete
   * hello/welcome first.
   */
  private inbound(): void {
    this.monitor.heard(monoNow());
    if (this.phase === 'down' && this.linkOpen && this.linkReady) this.restored();
  }

  protected handleReliable(text: string): void {
    if (this.phase === 'closed' || typeof text !== 'string' || text.length === 0) return;
    this.rxCount++;
    // Sequenced frames are only consumed once hello/welcome completed on this link: consuming one earlier would
    // advance the delivery counter without delivering the message (it would be lost for good).
    if (text.charCodeAt(0) !== 67 /* C */ && !this.linkReady) return;
    const r = this.reliable.receive(text);
    if (!r) {
      this.monitor.heard(monoNow());
      return;
    }
    let msg: NetMessage;
    try {
      msg = JSON.parse(r.json) as NetMessage;
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object' || typeof msg.m !== 'string') return;
    if (r.kind === 'control') {
      switch (msg.m) {
        case 'ping':
          this.inbound();
          this.sendControl({ m: 'pong', t: typeof msg.t === 'number' ? msg.t : 0 });
          return;
        case 'pong':
          this.inbound();
          this.noteRtt(msg.t);
          this.testPongsR++;
          return;
        case 'bye':
          this.log('Der Partner hat die Sitzung verlassen.');
          // the reason comes from the other device: keep the lobby state well-typed whatever arrives
          this.endSession(this.role === 'client' ? 'closed_by_host' : 'unknown', typeof msg.reason === 'string' ? msg.reason.slice(0, 64) : '', 'bye');
          return;
        case 'pause':
          this.inbound();
          if (typeof msg.on !== 'boolean' || typeof msg.reason !== 'string') return;
          if (msg.reason === 'background') {
            this.partnerHidden = msg.on;
            this.log(msg.on ? 'Der Partner hat die App in den Hintergrund gelegt.' : 'Der Partner ist zurück in der App.');
            this.emitState();
          }
          if (this.phase === 'up') this.fire('message', msg);
          return;
        default:
          this.monitor.heard(monoNow());
          this.onControl(msg);
          return;
      }
    }
    this.inbound();
    if (this.phase !== 'up') return; // cannot happen on an ordered channel after hello, but never deliver early
    this.handleMessage(msg);
  }

  protected handleBinary(data: ArrayBuffer): void {
    const impair = this.debugInbound;
    if (impair) impair(data, this.deliverBinary);
    else this.deliverBinary(data);
  }

  /** Process one datagram of the unreliable channel (heartbeat or application data). */
  private readonly deliverBinary = (data: ArrayBuffer): void => {
    if (this.phase === 'closed' || !(data instanceof ArrayBuffer) || data.byteLength < 1) return;
    this.rxCount++;
    const now = monoNow();
    const view = new DataView(data);
    const tag = view.getUint8(0);
    if (tag === BinTag.Ping) {
      if (data.byteLength < PING_BYTES) return;
      this.inbound();
      this.monitor.notePeerPing(view.getUint16(1, true));
      view.setUint8(0, BinTag.Pong);
      this.link?.sendBinary(data);
      return;
    }
    if (tag === BinTag.Pong) {
      if (data.byteLength < PING_BYTES) return;
      this.inbound();
      this.noteRtt(view.getFloat64(3, true));
      this.testPongsU++;
      return;
    }
    this.inbound();
    if (this.phase !== 'up') return;
    this.monitor.noteArrival(now);
    this.fire('binary', data);
  };

  private visibilityChanged(): void {
    if (this.phase === 'closed' || typeof document === 'undefined') return;
    const hidden = document.visibilityState === 'hidden';
    if (hidden) {
      // iOS suspends the page shortly after this event: tell the partner while we still can
      this.announcedHidden = true;
      this.sendControl({ m: 'pause', on: true, reason: 'background' });
      return;
    }
    // back in the foreground: timers were frozen, so do not judge the silence of the past
    this.resumed();
  }

  // ───────────────────────────── serverless handshake ─────────────────────────────

  /** Driver for the two-way QR handshake (NetFactory.manual). */
  manualDriver(): ManualHandshake {
    return createManualDriver({
      role: this.role,
      gatherMs: this.deps.tuning.manualGatherMs,
      phase: () => this.phase,
      beginHandshake: () => {
        if (this.phase === 'lobby') this.phase = 'handshake';
        if (this.phase === 'handshake') this.state.link = 'signaling';
        this.state.error = null;
        // scanning two codes takes people longer than the reconnect window: do not end the session meanwhile
        if (this.phase === 'down') this.exchangeUntil = monoNow() + this.deps.tuning.manualAnswerWaitMs;
        return this.newLink(this.linkGen + 1);
      },
      currentLink: () => this.link,
      exchanged: () => {
        if (this.phase === 'handshake') this.state.link = 'connecting';
        // The host has both descriptions now and ICE can run. The joining side still has to wait until a human
        // scanned its answer code on the host — that takes far longer than an ICE timeout.
        const ms = this.role === 'client' ? this.deps.tuning.manualAnswerWaitMs : this.deps.tuning.iceTimeoutMs;
        this.startIceTimer(() => this.linkLost('Zeitüberschreitung beim Verbindungsaufbau'), ms);
      },
      log: (line) => {
        this.log(line);
        this.emitState();
      },
    });
  }

  /** Tests / harness: kill the transport without telling anyone (the heartbeat has to notice). */
  debugAbortLink(): void {
    this.link?.debugAbort();
  }

  /** Tests / harness: pretend the heartbeat timed out although the transport is fine (exercises the ICE restart). */
  debugSimulateLoss(): void {
    this.linkLost('Test: simulierter Verbindungsverlust');
  }

  /**
   * Tests / harness: route every inbound datagram of the unreliable channel (heartbeats included) through `fn`,
   * which may drop it or call `deliver` later — an artificially bad network on the receiving side. null = off.
   * Never used by the game.
   */
  debugImpairInbound(fn: ((data: ArrayBuffer, deliver: (data: ArrayBuffer) => void) => void) | null): void {
    this.debugInbound = fn;
  }

  /** Tests / harness: the RTCPeerConnection of the current link (null with a test double or without a link). */
  get debugPeerConnection(): RTCPeerConnection | null {
    return (this.link as { pc?: RTCPeerConnection } | null)?.pc ?? null;
  }

  /** Tests / harness. */
  get debugInfo(): { phase: Phase; linkGen: number; pending: number; rtt: number; iceUfrag: string } {
    const ufrag = /a=ice-ufrag:(\S+)/.exec(this.link?.localSdp() ?? '')?.[1] ?? '';
    return { phase: this.phase, linkGen: this.linkGen, pending: this.reliable.pending, rtt: this.monitor.rtt, iceUfrag: ufrag };
  }
}
