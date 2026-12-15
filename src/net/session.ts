/**
 * NetSession base: everything host and client share — lobby state, link ownership, the reliable layer,
 * heartbeats on both channels, loss detection, the reconnect window, the serverless (manual) handshake and the
 * connection test. Role specific signaling logic lives in sessionHost.ts / sessionClient.ts.
 *
 * Internal phases:
 *   lobby      no partner yet (host: waiting; client: join sent, no offer yet)
 *   handshake  a link to a NEW partner is being established
 *   up         partner connected ('hello'/'welcome' done)
 *   down       partner was connected and is currently unreachable → reconnecting until the window elapses
 *   closed     session finished
 */
import { Emitter, type Unsubscribe } from '../shared/emitter';
import {
  BinTag,
  type LinkStats,
  type LobbyError,
  type LobbyPlayer,
  type LobbyState,
  type ManualHandshake,
  type NetConfig,
  type NetMessage,
  type NetSession,
  type NetSessionEvents,
  type SignalMsg,
  type SignalingKind,
} from './api';
import type { NetTuning } from './config';
import { LobbyFailure } from './errors';
import { LinkMonitor } from './monitor';
import type { LinkFactory, LinkHandlers, LinkLike, PcStats } from './peerLink';
import { ReliableLayer } from './reliable';
import { packSdp, unpackSdp } from './signaling/sdpPack';
import type { SignalMeta, SignalingEx } from './signaling/types';

/** Wire protocol version (hello.proto). Bump on incompatible changes of framing / codecs. */
export const NET_PROTO = 1;

export type Phase = 'lobby' | 'handshake' | 'up' | 'down' | 'closed';

export interface SessionDeps {
  build: string;
  content: string;
  tuning: NetTuning;
  createLink: LinkFactory;
}

const LOG_LIMIT = 80;
const PING_BYTES = 11;

function monoNow(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now();
}

export function routeText(route: LinkStats['route']): string {
  switch (route) {
    case 'host':
      return 'direkt im lokalen Netz';
    case 'srflx':
      return 'direkt über das Internet (STUN)';
    case 'prflx':
      return 'direkt (peer-reflexiv)';
    case 'relay':
      return 'über TURN-Relay';
    default:
      return 'unbekannt';
  }
}

export abstract class SessionBase implements NetSession {
  abstract readonly role: 'host' | 'client';
  readonly state: LobbyState;

  protected readonly emitter = new Emitter<NetSessionEvents>();
  protected readonly reliable = new ReliableLayer();
  protected readonly monitor = new LinkMonitor();
  protected link: LinkLike | null = null;
  /** Generation of the current link; a new RTCPeerConnection gets a new generation. */
  protected linkGen = 0;
  /** Channels of the current link are open. */
  protected linkOpen = false;
  /** hello/welcome completed on the current link. */
  protected linkReady = false;
  protected phase: Phase = 'lobby';
  protected signaling: SignalingEx | null = null;
  protected lossAt = 0;
  protected partnerHidden = false;
  /** True once this session was connected at least once. */
  protected everConnected = false;

  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private pingSeq = 0;
  private readonly pingBuf = new ArrayBuffer(PING_BYTES);
  private readonly pingView = new DataView(this.pingBuf);
  private lastStatsAt = 0;
  private pcStats: PcStats | null = null;
  private iceTimer: ReturnType<typeof setTimeout> | null = null;
  private helloTimer: ReturnType<typeof setTimeout> | null = null;
  private testPongsR = 0;
  private testPongsU = 0;
  private offSignal: Unsubscribe | null = null;
  private offStatus: Unsubscribe | null = null;
  private readonly onVisibility = (): void => this.visibilityChanged();
  private readonly onOnline = (): void => this.nudgeReconnect();

  constructor(
    protected readonly cfg: NetConfig,
    protected readonly deps: SessionDeps,
    role: 'host' | 'client',
    signalingKind: SignalingKind,
    protected readonly name: string,
  ) {
    this.state = {
      role,
      link: 'idle',
      signaling: signalingKind,
      ticket: null,
      joinUrl: null,
      players: [null, null],
      pendingJoin: null,
      error: null,
      stats: null,
      log: [],
    };
    const me: LobbyPlayer = { name, classId: null, level: 1, ready: false, connected: true, isHost: role === 'host' };
    this.state.players[role === 'host' ? 0 : 1] = me;
    this.monitor.reset(monoNow());
    this.heartbeat = setInterval(() => this.tick(), cfg.heartbeatMs);
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', this.onVisibility);
    }
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('online', this.onOnline);
    }
  }

  // ───────────────────────────── public API ─────────────────────────────

  on<K extends keyof NetSessionEvents>(event: K, fn: (payload: NetSessionEvents[K]) => void): Unsubscribe {
    return this.emitter.on(event, fn);
  }

  send(msg: NetMessage): void {
    if (this.phase === 'closed') return;
    let out: NetMessage = msg;
    if (msg.m === 'lobbySet') {
      const idx = this.role === 'host' ? 0 : 1;
      const me = this.state.players[idx];
      if (me) {
        me.classId = msg.classId;
        me.level = msg.level;
        me.ready = msg.ready;
        me.name = msg.name || me.name;
      }
      this.emitState();
      // the host is the authority for the lobby: it broadcasts the whole player list instead
      if (this.role === 'host') out = { m: 'lobby', players: this.state.players };
    }
    // Nothing is queued while there is no partner: the lobby state is exchanged when the handshake completes.
    if (this.phase !== 'up' && this.phase !== 'down') return;
    const n = this.reliable.push(JSON.stringify(out));
    if (this.reliable.overflow) {
      this.log('Zu viele unbestätigte Nachrichten – die Sitzung wird beendet.');
      this.endSession('timeout', 'Warteschlange übergelaufen', 'queue_overflow');
      return;
    }
    if (this.phase === 'up' && this.link && this.linkOpen) this.reliable.framesFor(n, this.sendFrame);
  }

  sendBinary(data: ArrayBuffer | ArrayBufferView): void {
    if (this.phase === 'up' && this.link && this.linkOpen) this.link.sendBinary(data);
  }

  canSendBinary(): boolean {
    return this.phase === 'up' && !!this.link && this.linkOpen && this.link.canSendBinary();
  }

  abstract confirmJoin(accept: boolean): void;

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
    this.testPongsR = 0;
    this.testPongsU = 0;
    const rounds = 5;
    for (let i = 0; i < rounds; i++) {
      this.sendPings();
      await new Promise((r) => setTimeout(r, 80));
    }
    const deadline = monoNow() + 1500;
    while ((this.testPongsR < rounds || this.testPongsU < rounds) && monoNow() < deadline) {
      await new Promise((r) => setTimeout(r, 40));
    }
    const link = this.link;
    this.pcStats = link ? await link.stats() : null;
    const up = this.isUp();
    this.monitor.fill(stats, this.pcStats, up, monoNow());
    this.log(
      `Verbindungstest: zuverlässiger Kanal ${Math.min(rounds, this.testPongsR)}/${rounds}, Echtzeitkanal ${Math.min(rounds, this.testPongsU)}/${rounds} Antworten, ` +
        `Laufzeit ${stats.rtt.toFixed(0)} ms, Weg: ${routeText(stats.route)}.`,
    );
    this.emitState();
    return { ...stats };
  }

  close(reason = 'leave'): void {
    if (this.phase === 'closed') return;
    if (this.link && this.linkOpen) this.link.sendReliable(this.reliable.control(JSON.stringify({ m: 'bye', reason })));
    this.sendSignalBye();
    this.log('Sitzung beendet.');
    this.shutdown('closed');
    this.emitState();
  }

  // ───────────────────────────── hooks for the roles ─────────────────────────────

  /** Channels of the current link opened. */
  protected abstract onLinkOpen(): void;
  /** Control message that the base class does not handle itself (hello / welcome / reject). */
  protected abstract onControl(msg: NetMessage): void;
  /** Signaling message from the partner. */
  protected abstract onSignal(msg: SignalMsg, meta: SignalMeta): void;
  /** Phase just became 'down': start whatever gets the link back. */
  protected abstract beginReconnect(): void;
  /** Something suggests trying again right now (page visible again, network back). */
  protected abstract nudgeReconnect(): void;
  /** The link of a handshake (new partner) failed. */
  protected abstract handshakeFailed(code: LobbyError, detail: string): void;
  /** Partner is gone for good (bye, window elapsed, queue overflow). */
  protected abstract endSession(code: LobbyError, detail: string, reason: string): void;
  protected abstract sendSignalBye(): void;
  /** Peer id used in signaling messages for the current link. */
  protected abstract signalPeer(): string;

  // ───────────────────────────── helpers ─────────────────────────────

  protected isUp(): boolean {
    return this.phase === 'up';
  }

  /** Method form so TypeScript does not narrow `phase` across calls that change it. */
  protected isClosed(): boolean {
    return this.phase === 'closed';
  }

  protected log(line: string): void {
    const log = this.state.log;
    if (log.length > 0 && log[log.length - 1] === line) return;
    log.push(line);
    if (log.length > LOG_LIMIT) log.splice(0, log.length - LOG_LIMIT);
  }

  protected emitState(): void {
    this.emitter.emit('state', this.state);
  }

  protected ensureStats(): LinkStats {
    if (!this.state.stats) this.state.stats = { rtt: 0, jitter: 0, loss: 0, route: 'unknown', bytesIn: 0, bytesOut: 0, quality: 0 };
    return this.state.stats;
  }

  protected attachSignaling(signaling: SignalingEx): void {
    this.signaling = signaling;
    this.offSignal = signaling.onMessage((msg, meta) => {
      if (this.phase !== 'closed') this.onSignal(msg, meta);
    });
    let lastStatus = '';
    this.offStatus = signaling.onStatus((status, detail) => {
      if (this.phase === 'closed' || status === lastStatus) return;
      lastStatus = status;
      if (status === 'open') this.log(`Signalisierung: ${detail ?? signaling.describe()}.`);
      else if (status === 'error') this.log(`Signalisierung nicht erreichbar${detail ? ` (${detail})` : ''} – neuer Versuch läuft.`);
      this.emitState();
    });
  }

  protected readonly sendFrame = (frame: string): void => {
    this.link?.sendReliable(frame);
  };

  protected sendControl(msg: NetMessage): boolean {
    if (!this.link || !this.linkOpen) return false;
    return this.link.sendReliable(this.reliable.control(JSON.stringify(msg)));
  }

  /** Replace the current link with a fresh one. */
  protected newLink(gen: number): LinkLike {
    this.dropLink();
    this.linkGen = gen;
    this.linkOpen = false;
    this.linkReady = false;
    const handlers: LinkHandlers = {
      onIce: (cand) => {
        if (this.link === link && this.signaling) this.signaling.send({ s: 'ice', peer: this.signalPeer(), cand });
      },
      onOpen: () => {
        if (this.link !== link || this.phase === 'closed') return;
        this.linkOpen = true;
        this.clearIceTimer();
        this.monitor.heard(monoNow());
        this.onLinkOpen();
      },
      onLost: (reason) => {
        if (this.link === link) this.linkLost(reason);
      },
      onState: (state) => {
        if (this.link !== link) return;
        if (state === 'disconnected' && this.phase === 'up') this.checkSilence(true);
      },
      onReliable: (text) => {
        if (this.link === link) this.handleReliable(text);
      },
      onBinary: (data) => {
        if (this.link === link) this.handleBinary(data);
      },
      onLog: (line) => {
        if (this.link === link && this.phase !== 'closed') {
          this.log(line);
          this.emitState();
        }
      },
    };
    const link = this.deps.createLink(this.cfg.iceServers, handlers);
    this.link = link;
    return link;
  }

  protected dropLink(): void {
    const old = this.link;
    this.link = null;
    this.linkOpen = false;
    this.linkReady = false;
    this.clearIceTimer();
    this.clearHelloTimer();
    if (old) old.close();
  }

  protected startIceTimer(onTimeout: () => void): void {
    this.clearIceTimer();
    this.iceTimer = setTimeout(() => {
      this.iceTimer = null;
      if (this.phase !== 'closed' && !this.linkOpen) onTimeout();
    }, this.deps.tuning.iceTimeoutMs);
  }

  protected clearIceTimer(): void {
    if (this.iceTimer) clearTimeout(this.iceTimer);
    this.iceTimer = null;
  }

  protected startHelloTimer(onTimeout: () => void): void {
    this.clearHelloTimer();
    this.helloTimer = setTimeout(() => {
      this.helloTimer = null;
      if (this.phase !== 'closed') onTimeout();
    }, this.deps.tuning.helloTimeoutMs);
  }

  protected clearHelloTimer(): void {
    if (this.helloTimer) clearTimeout(this.helloTimer);
    this.helloTimer = null;
  }

  /** Partner handshake finished for a new partner. */
  protected established(): void {
    this.clearHelloTimer();
    this.phase = 'up';
    this.linkReady = true;
    this.everConnected = true;
    this.partnerHidden = false;
    this.state.link = 'connected';
    this.state.error = null;
    this.state.errorDetail = undefined;
    this.monitor.reset(monoNow());
    this.ensureStats();
    this.log('Verbindung steht.');
    this.emitState();
    this.emitter.emit('connected', { resumed: false });
    this.reportRouteSoon();
  }

  /** The partner is reachable again (same session): flush what was queued meanwhile. */
  protected restored(): void {
    if (this.phase !== 'down') return;
    this.clearHelloTimer();
    this.phase = 'up';
    this.linkReady = true;
    this.partnerHidden = false;
    this.state.link = 'connected';
    this.setPartnerConnected(true);
    this.monitor.heard(monoNow());
    this.log(`Verbindung wiederhergestellt${this.reliable.pending > 0 ? ` – ${this.reliable.pending} Nachricht(en) werden nachgereicht` : ''}.`);
    this.reliable.resend(this.sendFrame);
    this.emitState();
    this.emitter.emit('connected', { resumed: true });
    this.reportRouteSoon();
  }

  protected setPartnerConnected(connected: boolean): void {
    const p = this.state.players[this.role === 'host' ? 1 : 0];
    if (p) p.connected = connected;
  }

  private reportRouteSoon(): void {
    const link = this.link;
    setTimeout(() => {
      if (this.link !== link || !link || this.phase !== 'up') return;
      void link.stats().then((s) => {
        if (!s || this.link !== link || this.phase !== 'up') return;
        this.pcStats = s;
        this.monitor.fill(this.ensureStats(), s, true, monoNow());
        this.log(`Verbindungsweg: ${routeText(s.route)}${s.localType ? ` (${s.localType} ↔ ${s.remoteType})` : ''}.`);
        this.emitState();
      });
    }, 400);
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
    this.state.link = 'reconnecting';
    this.setPartnerConnected(false);
    const stats = this.ensureStats();
    stats.quality = 0;
    this.log(`Verbindung unterbrochen (${reason}) – Wiederverbindung läuft …`);
    this.emitState();
    this.emitter.emit('disconnected', { final: false, reason });
    this.beginReconnect();
  }

  private checkSilence(iceDisconnected: boolean): void {
    if (this.phase !== 'up') return;
    const silent = monoNow() - this.monitor.lastHeard;
    const limit = iceDisconnected ? Math.min(2500, this.cfg.timeoutMs) : this.cfg.timeoutMs;
    if (silent > limit) this.linkLost(iceDisconnected ? 'ICE getrennt' : 'keine Antwort vom Partner');
  }

  private tick(): void {
    if (this.phase === 'closed') return;
    const now = monoNow();
    if (this.phase === 'up') {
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
      if (now - this.lossAt > this.cfg.reconnectWindowMs) {
        this.log('Wiederverbindung fehlgeschlagen – Zeitfenster abgelaufen.');
        this.endSession('timeout', 'Der Partner war zu lange nicht erreichbar.', 'timeout');
      }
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

  private handleReliable(text: string): void {
    if (this.phase === 'closed') return;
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
          this.sendControl({ m: 'pong', t: msg.t });
          return;
        case 'pong':
          this.inbound();
          this.monitor.noteRtt(monoNow() - msg.t);
          this.testPongsR++;
          return;
        case 'bye':
          this.log('Der Partner hat die Sitzung verlassen.');
          this.endSession(this.role === 'client' ? 'closed_by_host' : 'unknown', msg.reason, 'bye');
          return;
        case 'pause':
          this.inbound();
          if (msg.reason === 'background') {
            this.partnerHidden = msg.on;
            this.log(msg.on ? 'Der Partner hat die App in den Hintergrund gelegt.' : 'Der Partner ist zurück in der App.');
            this.emitState();
          }
          if (this.phase === 'up') this.emitter.emit('message', msg);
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

  /** Sequenced application message. */
  protected handleMessage(msg: NetMessage): void {
    this.emitter.emit('message', msg);
  }

  private handleBinary(data: ArrayBuffer): void {
    if (this.phase === 'closed' || data.byteLength < 1) return;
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
      this.monitor.noteRtt(now - view.getFloat64(3, true));
      this.testPongsU++;
      return;
    }
    this.inbound();
    if (this.phase !== 'up') return;
    this.monitor.noteArrival(now);
    this.emitter.emit('binary', data);
  }

  private visibilityChanged(): void {
    if (this.phase === 'closed' || typeof document === 'undefined') return;
    const hidden = document.visibilityState === 'hidden';
    if (hidden) {
      // iOS suspends the page shortly after this event: tell the partner while we still can
      this.sendControl({ m: 'pause', on: true, reason: 'background' });
      return;
    }
    // back in the foreground: timers were frozen, so do not judge the silence of the past
    this.monitor.heard(monoNow());
    if (this.phase === 'down') this.lossAt = Math.max(this.lossAt, monoNow() - this.cfg.reconnectWindowMs / 2);
    this.sendControl({ m: 'pause', on: false, reason: 'background' });
    this.sendPings();
    this.nudgeReconnect();
  }

  /** Stop everything. `linkState` is the final LobbyState.link. */
  protected shutdown(linkState: 'closed' | 'failed'): void {
    this.phase = 'closed';
    this.state.link = linkState;
    this.state.pendingJoin = null;
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.heartbeat = null;
    this.clearIceTimer();
    this.clearHelloTimer();
    if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
      document.removeEventListener('visibilitychange', this.onVisibility);
    }
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('online', this.onOnline);
    }
    this.offSignal?.();
    this.offStatus?.();
    this.offSignal = this.offStatus = null;
    const signaling = this.signaling;
    this.signaling = null;
    signaling?.close();
    // give the final 'bye' a moment to leave before the transport is torn down
    const link = this.link;
    this.link = null;
    this.linkOpen = false;
    if (link) setTimeout(() => link.close(), 250);
    if (this.state.stats) this.state.stats.quality = 0;
  }

  // ───────────────────────────── serverless handshake ─────────────────────────────

  /** Driver for the two-way QR handshake (NetFactory.manual). */
  manualDriver(): ManualHandshake {
    const fail = (err: unknown, what: string): never => {
      const detail = err instanceof Error ? err.message : String(err);
      this.log(`${what}: ${detail}`);
      this.emitState();
      throw err instanceof LobbyFailure ? err : new LobbyFailure('invalid_code', detail);
    };
    const gather = async (link: LinkLike): Promise<void> => {
      this.log('ICE: Kandidaten werden gesammelt …');
      this.emitState();
      await link.waitIceComplete(this.deps.tuning.manualGatherMs);
    };
    return {
      createOffer: async () => {
        if (this.role !== 'host') throw new LobbyFailure('unknown', 'Nur der Host erzeugt den ersten Code.');
        if (this.phase === 'closed') throw new LobbyFailure('unknown', 'Sitzung ist beendet.');
        if (this.phase === 'up') throw new LobbyFailure('lobby_full');
        try {
          if (this.phase === 'lobby') this.phase = 'handshake';
          if (this.phase === 'handshake') this.state.link = 'signaling';
          this.state.error = null;
          const link = this.newLink(this.linkGen + 1);
          await link.createOffer(false);
          await gather(link);
          const blob = await packSdp('offer', link.localSdp());
          this.log(`Schritt 1: Verbindungs-Code erzeugt (${blob.length} Zeichen). Zeige ihn dem Partner.`);
          this.emitState();
          return blob;
        } catch (err) {
          return fail(err, 'Verbindungs-Code konnte nicht erzeugt werden');
        }
      },
      acceptOffer: async (blob: string) => {
        if (this.role !== 'client') throw new LobbyFailure('unknown', 'Nur der beitretende Spieler liest den ersten Code.');
        if (this.phase === 'closed') throw new LobbyFailure('unknown', 'Sitzung ist beendet.');
        try {
          const offer = await unpackSdp(blob, 'offer');
          if (this.phase === 'lobby') this.phase = 'handshake';
          if (this.phase === 'handshake') this.state.link = 'signaling';
          this.state.error = null;
          const link = this.newLink(this.linkGen + 1);
          await link.acceptOffer(offer.sdp);
          await gather(link);
          const answer = await packSdp('answer', link.localSdp());
          if (this.phase === 'handshake') this.state.link = 'connecting';
          this.log(`Schritt 2: Antwort-Code erzeugt (${answer.length} Zeichen). Zeige ihn dem Host.`);
          this.emitState();
          this.startIceTimer(() => this.linkLost('Zeitüberschreitung beim Verbindungsaufbau'));
          return answer;
        } catch (err) {
          return fail(err, 'Der Code des Hosts konnte nicht verarbeitet werden');
        }
      },
      acceptAnswer: async (blob: string) => {
        if (this.role !== 'host') throw new LobbyFailure('unknown', 'Nur der Host liest den Antwort-Code.');
        const link = this.link;
        if (this.phase === 'closed' || !link) throw new LobbyFailure('unknown', 'Erzeuge zuerst einen Verbindungs-Code.');
        try {
          const answer = await unpackSdp(blob, 'answer');
          await link.acceptAnswer(answer.sdp);
          if (this.phase === 'handshake') this.state.link = 'connecting';
          this.log('Schritt 3: Antwort-Code übernommen – Verbindung wird aufgebaut …');
          this.emitState();
          this.startIceTimer(() => this.linkLost('Zeitüberschreitung beim Verbindungsaufbau'));
        } catch (err) {
          fail(err, 'Der Antwort-Code konnte nicht verarbeitet werden');
        }
      },
    };
  }

  /** Tests / harness: kill the transport without telling anyone (the heartbeat has to notice). */
  debugAbortLink(): void {
    this.link?.debugAbort();
  }

  /** Tests / harness. */
  get debugInfo(): { phase: Phase; linkGen: number; pending: number; rtt: number } {
    return { phase: this.phase, linkGen: this.linkGen, pending: this.reliable.pending, rtt: this.monitor.rtt };
  }
}
