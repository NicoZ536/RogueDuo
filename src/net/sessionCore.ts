/**
 * NetSession core: the state every session has regardless of role — lobby state, link ownership, the reliable
 * layer, handshake timers and the established / restored / shutdown transitions.
 *
 * Liveness (heartbeats, loss detection, page freeze handling, connection test) is layered on top in session.ts;
 * role specific signaling logic lives in sessionHost.ts / sessionClient.ts.
 *
 * Internal phases:
 *   lobby      no partner yet (host: waiting; client: join sent, no offer yet)
 *   handshake  a link to a NEW partner is being established
 *   up         partner connected ('hello'/'welcome' done)
 *   down       partner was connected and is currently unreachable → reconnecting until the window elapses
 *   closed     session finished
 */
import { Emitter, type Unsubscribe } from '../shared/emitter';
import type { LinkStats, LobbyError, LobbyPlayer, LobbyState, NetConfig, NetMessage, NetSession, NetSessionEvents, SignalMsg, SignalingKind } from './api';
import type { NetTuning } from './config';
import { LinkMonitor } from './monitor';
import type { LinkFactory, LinkHandlers, LinkLike, PcStats } from './peerLink';
import { ReliableLayer } from './reliable';
import { monoNow, routeText } from './util/clock';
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

export abstract class SessionCore implements NetSession {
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
  protected pcStats: PcStats | null = null;

  /**
   * A frame could not be handed to the reliable channel while the session is up (send buffer full, channel
   * closing). The receiver then sees a gap and drops everything after it, so the unacknowledged tail has to be
   * sent again in order — the liveness layer does that (see SessionBase.retryStalled).
   */
  protected txStalled = false;

  private iceTimer: ReturnType<typeof setTimeout> | null = null;
  private helloTimer: ReturnType<typeof setTimeout> | null = null;
  private offSignal: Unsubscribe | null = null;
  private offStatus: Unsubscribe | null = null;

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
    // while a retransmission is pending, new messages only join the queue (the receiver would drop them anyway)
    if (this.phase === 'up' && this.link && this.linkOpen && !this.txStalled) this.reliable.framesFor(n, this.sendFrame);
  }

  sendBinary(data: ArrayBuffer | ArrayBufferView): void {
    if (this.phase === 'up' && this.link && this.linkOpen) this.link.sendBinary(data);
  }

  canSendBinary(): boolean {
    return this.phase === 'up' && !!this.link && this.linkOpen && this.link.canSendBinary();
  }

  abstract confirmJoin(accept: boolean): void;

  abstract testConnection(): Promise<LinkStats>;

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

  // ───────────────────────────── implemented by the liveness layer (session.ts) ─────────────────────────────

  /** The current link became unusable. */
  protected abstract linkLost(reason: string): void;
  /** RTCPeerConnection state of the current link changed. */
  protected abstract onLinkState(state: RTCPeerConnectionState): void;
  /** Text frame from the reliable channel of the current link. */
  protected abstract handleReliable(text: string): void;
  /** Datagram from the unreliable channel of the current link. */
  protected abstract handleBinary(data: ArrayBuffer): void;
  /** Cancel a pending liveness probe. */
  protected abstract clearProbe(): void;
  /** Stop heartbeats and page lifecycle listeners (session is shutting down). */
  protected abstract stopLiveness(): void;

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

  /**
   * Emit an event to the app. A listener that throws (a UI bug) must never abort a state transition half-way —
   * e.g. a failing 'state' listener would otherwise prevent the reconnect from starting.
   */
  protected fire<K extends keyof NetSessionEvents>(event: K, payload: NetSessionEvents[K]): void {
    try {
      this.emitter.emit(event, payload);
    } catch (err) {
      if (typeof console !== 'undefined') console.error(`[net] listener for '${event}' threw`, err);
    }
  }

  protected emitState(): void {
    this.fire('state', this.state);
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
    if (this.txStalled) return; // keep the order: nothing overtakes the frame that could not be sent
    const link = this.link;
    if (!link || !link.sendReliable(frame)) this.txStalled = true;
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
    // `link` is assigned after the factory returned; a link may already log while it is being constructed
    let link: LinkLike | null = null;
    const mine = (): boolean => link !== null && this.link === link;
    const handlers: LinkHandlers = {
      onIce: (cand) => {
        if (mine() && this.signaling) this.signaling.send({ s: 'ice', peer: this.signalPeer(), cand });
      },
      onOpen: () => {
        if (!mine() || this.phase === 'closed') return;
        this.linkOpen = true;
        this.clearIceTimer();
        this.monitor.heard(monoNow());
        this.onLinkOpen();
      },
      onLost: (reason) => {
        if (mine()) this.linkLost(reason);
      },
      onState: (state) => {
        if (mine()) this.onLinkState(state);
      },
      onReliable: (text) => {
        if (mine()) this.handleReliable(text);
      },
      onBinary: (data) => {
        if (mine()) this.handleBinary(data);
      },
      onLog: (line) => {
        if ((link === null || this.link === link) && this.phase !== 'closed') {
          this.log(line);
          this.emitState();
        }
      },
    };
    const created = this.deps.createLink(this.cfg.iceServers, handlers);
    link = created;
    this.link = created;
    return created;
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

  protected startIceTimer(onTimeout: () => void, ms = this.deps.tuning.iceTimeoutMs): void {
    this.clearIceTimer();
    this.iceTimer = setTimeout(() => {
      this.iceTimer = null;
      if (this.phase !== 'closed' && !this.linkOpen) onTimeout();
    }, ms);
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
    this.clearProbe();
    this.phase = 'up';
    this.linkReady = true;
    this.everConnected = true;
    this.partnerHidden = false;
    this.state.link = 'connected';
    this.state.error = null;
    this.state.errorDetail = undefined;
    this.monitor.reset(monoNow());
    this.ensureStats();
    this.txStalled = false;
    this.log('Verbindung steht.');
    this.emitState();
    this.fire('connected', { resumed: false });
    this.reportRouteSoon();
  }

  /** The partner is reachable again (same session): flush what was queued meanwhile. */
  protected restored(): void {
    if (this.phase !== 'down') return;
    this.clearHelloTimer();
    this.clearProbe();
    this.phase = 'up';
    this.linkReady = true;
    this.partnerHidden = false;
    this.state.link = 'connected';
    this.setPartnerConnected(true);
    this.monitor.heard(monoNow());
    // the outage itself is over: its lost heartbeats must not depress the quality bars for the next half minute
    this.monitor.resetLoss();
    this.log(`Verbindung wiederhergestellt${this.reliable.pending > 0 ? ` – ${this.reliable.pending} Nachricht(en) werden nachgereicht` : ''}.`);
    this.txStalled = false;
    this.reliable.resend(this.sendFrame);
    this.emitState();
    this.fire('connected', { resumed: true });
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

  /** Sequenced application message. */
  protected handleMessage(msg: NetMessage): void {
    this.fire('message', msg);
  }

  /** Stop everything. `linkState` is the final LobbyState.link. */
  protected shutdown(linkState: 'closed' | 'failed'): void {
    this.phase = 'closed';
    this.state.link = linkState;
    this.state.pendingJoin = null;
    this.stopLiveness();
    this.clearIceTimer();
    this.clearHelloTimer();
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
}
