/**
 * Client side of a session: announces itself with 'join' through signaling, answers the host's offers, says
 * 'hello' on the reliable channel and — after a loss — keeps asking for a new connection with its resume token.
 */
import type { LobbyError, LobbyPlayer, LobbyTicket, NetConfig, NetMessage, SignalMsg, SignalingKind } from './api';
import { NET_PROTO, SessionBase, type SessionDeps } from './session';
import { toLobbyError } from './errors';
import { makePeer, makeResume, peerBase, peerGen, type SignalingEx } from './signaling/types';
import { formatCode } from './ticket';
import { randomId } from './util/bytes';

const RESUME_FIRST_MS = 1500;
const RESUME_DEAD_MS = 200;
/** ICE candidates that arrived before the offer of their link generation (signaling does not guarantee order). */
const MAX_EARLY_ICE = 32;

/** Lobby entries come from the other device: keep the state well-typed whatever arrives (the UI renders it). */
function cleanPlayer(v: unknown, isHost: boolean): LobbyPlayer | null {
  if (!v || typeof v !== 'object') return null;
  const p = v as Partial<Record<keyof LobbyPlayer, unknown>>;
  return {
    name: typeof p.name === 'string' ? p.name.slice(0, 32) : isHost ? 'Spieler 1' : 'Spieler 2',
    classId: typeof p.classId === 'string' ? (p.classId as LobbyPlayer['classId']) : null,
    level: typeof p.level === 'number' && Number.isFinite(p.level) ? Math.max(1, Math.floor(p.level)) : 1,
    ready: p.ready === true,
    connected: p.connected === true,
    isHost,
  };
}

export class ClientSession extends SessionBase {
  readonly role = 'client' as const;

  private readonly peerId = randomId(6);
  private sessionId = '';
  private resumeToken = '';
  private joinTimer: ReturnType<typeof setInterval> | null = null;
  private offerTimer: ReturnType<typeof setTimeout> | null = null;
  private resumeTimer: ReturnType<typeof setTimeout> | null = null;
  private offerChain: Promise<void> = Promise.resolve();
  /** Highest link generation an offer was seen for. */
  private offerGen = 0;
  private earlyIce: { gen: number; cand: RTCIceCandidateInit | null }[] = [];

  constructor(cfg: NetConfig, deps: SessionDeps, signalingKind: SignalingKind, name: string) {
    super(cfg, deps, 'client', signalingKind, name);
  }

  /** Called by the factory once signaling is open and the lobby presence was found. */
  beginJoin(signaling: SignalingEx, ticket: LobbyTicket): void {
    this.attachSignaling(signaling);
    this.state.ticket = { ...ticket, expires: signaling.remoteExpiry || ticket.expires };
    this.state.link = 'signaling';
    this.log(`Signalisierung: ${signaling.describe()}.`);
    this.log(
      ticket.secret
        ? `Lobby ${formatCode(ticket.code)} gefunden – Beitritt wird angefragt …`
        : `Lobby ${formatCode(ticket.code)} gefunden – warte auf Bestätigung durch den Host …`,
    );
    this.emitState();
    this.sendJoin();
    this.joinTimer = setInterval(() => this.sendJoin(), this.deps.tuning.joinRetryMs);
    const wait = ticket.secret ? this.deps.tuning.offerTimeoutMs : this.deps.tuning.confirmTimeoutMs;
    this.offerTimer = setTimeout(() => {
      if (this.phase === 'lobby') this.fail('timeout', ticket.secret ? 'Der Host hat nicht geantwortet.' : 'Der Host hat den Beitritt nicht bestätigt.');
    }, wait);
  }

  confirmJoin(): void {
    // host only
  }

  protected signalPeer(): string {
    return makePeer(this.peerId, this.linkGen);
  }

  protected sendSignalBye(): void {
    this.signaling?.send({ s: 'bye', peer: this.signalPeer() });
  }

  private sendJoin(): void {
    if (this.phase === 'closed' || !this.signaling) return;
    if (this.phase === 'lobby') {
      this.signaling.send({ s: 'join', peer: makePeer(this.peerId, 0), name: this.name, build: this.deps.build });
    } else if (this.phase === 'down' && this.resumeToken) {
      // generation 0 tells the host that our connection object is gone (an ICE restart cannot help)
      const gen = this.link && this.link.alive ? this.linkGen : 0;
      const resume = makeResume(this.resumeToken, this.linkGen);
      this.signaling.send({ s: 'join', peer: makePeer(this.peerId, gen), name: this.name, build: this.deps.build, resume });
    }
  }

  private stopJoinTimers(): void {
    if (this.joinTimer) clearInterval(this.joinTimer);
    if (this.offerTimer) clearTimeout(this.offerTimer);
    this.joinTimer = this.offerTimer = null;
  }

  private stopResume(): void {
    if (this.resumeTimer) clearTimeout(this.resumeTimer);
    this.resumeTimer = null;
  }

  protected onSignal(msg: SignalMsg): void {
    if (peerBase(msg.peer) !== this.peerId) return; // addressed to somebody else in the same lobby
    const gen = peerGen(msg.peer);
    switch (msg.s) {
      case 'offer':
        // Offers for one connection are applied strictly one after the other. An offer for a NEWER connection
        // makes a running one pointless and must not wait for it: its promises may never settle (connection
        // closed or suspended half-way), which would block every further reconnect attempt.
        if (gen > this.offerGen) {
          this.offerGen = gen;
          this.offerChain = this.onOffer(gen, msg.sdp).catch(() => undefined);
          return;
        }
        this.offerChain = this.offerChain.then(() => this.onOffer(gen, msg.sdp)).catch(() => undefined);
        return;
      case 'ice':
        if (gen === this.linkGen && this.link) this.link.addIce(msg.cand);
        else if (gen > this.linkGen && this.earlyIce.length < MAX_EARLY_ICE) {
          // candidate of a link whose offer has not arrived yet: keep it, the offer handler adds it
          this.earlyIce.push({ gen, cand: msg.cand });
        }
        return;
      case 'reject': {
        const reason = toLobbyError(msg.reason);
        if (this.phase === 'lobby' || this.phase === 'handshake') this.fail(reason);
        else if (this.phase === 'down') {
          // the host no longer has our session (its reconnect window elapsed first)
          this.log('Der Host hat die Sitzung bereits beendet.');
          this.endSession(reason, 'Die Sitzung existiert beim Host nicht mehr.', 'timeout');
        }
        return;
      }
      case 'bye':
        if (this.phase === 'up' || this.phase === 'down') {
          this.log('Der Host hat die Sitzung beendet.');
          this.endSession('closed_by_host', 'bye', 'bye');
        } else {
          this.fail('closed_by_host');
        }
        return;
      default:
        return;
    }
  }

  private async onOffer(gen: number, sdp: string): Promise<void> {
    if (this.phase === 'closed' || gen < this.linkGen) return;
    this.stopJoinTimers();
    let link = this.link;
    try {
      if (link && gen === this.linkGen && link.alive) {
        // renegotiation of the existing connection (ICE restart)
        this.log('Wiederverbindung: ICE-Neustart vom Host erhalten.');
      } else {
        if (this.phase === 'up') this.linkLost('Host baut die Verbindung neu auf');
        if (this.isClosed()) return;
        if (this.phase === 'lobby') {
          this.phase = 'handshake';
          this.state.link = 'connecting';
          this.log('Angebot des Hosts erhalten – WebRTC-Verbindung wird aufgebaut …');
        } else {
          this.log('Wiederverbindung: neue WebRTC-Verbindung wird aufgebaut …');
        }
        link = this.newLink(gen);
        this.startIceTimer(() => this.linkLost('Zeitüberschreitung beim Verbindungsaufbau'));
        // candidates that overtook this offer (held back in the link until the description is applied)
        const early = this.earlyIce;
        this.earlyIce = [];
        for (const e of early) {
          if (e.gen === gen) link.addIce(e.cand);
          else if (e.gen > gen) this.earlyIce.push(e);
        }
      }
      this.emitState();
      const answer = await link.acceptOffer(sdp);
      if (this.link !== link || this.isClosed()) return;
      this.signaling?.send({ s: 'answer', peer: makePeer(this.peerId, gen), sdp: answer });
    } catch (err) {
      if (this.isClosed() || (link && this.link !== link)) return; // replaced or dropped meanwhile: nobody waits for it
      const detail = err instanceof Error ? err.message : String(err);
      this.log(`Angebot des Hosts konnte nicht verarbeitet werden: ${detail}`);
      if (this.phase === 'handshake') this.fail('ice_failed', detail);
      else this.emitState();
    }
  }

  protected onLinkOpen(): void {
    const resume = this.phase === 'down' && this.resumeToken ? this.resumeToken : undefined;
    this.sendControl({ m: 'hello', proto: NET_PROTO, build: this.deps.build, content: this.deps.content, name: this.name, resume });
    this.startHelloTimer(() => {
      if (this.phase === 'handshake') this.fail('timeout', 'Der Host hat den Beitritt nicht beantwortet.');
    });
  }

  protected onControl(msg: NetMessage): void {
    if (msg.m === 'reject') {
      const reason = toLobbyError(msg.reason);
      if (this.phase === 'handshake') this.fail(reason);
      else if (this.phase === 'down') {
        this.log('Der Host hat die Wiederaufnahme abgelehnt.');
        this.endSession(reason, 'Wiederaufnahme abgelehnt', 'rejected');
      }
      return;
    }
    if (msg.m !== 'welcome' || typeof msg.session !== 'string' || typeof msg.resumeToken !== 'string') return;
    this.stopResume();
    if (this.phase === 'handshake') {
      this.sessionId = msg.session;
      this.resumeToken = msg.resumeToken;
      this.reliable.reset();
      this.established();
      this.sendOwnLobbyState();
      return;
    }
    if (this.phase === 'down') {
      if (msg.session === this.sessionId) {
        this.resumeToken = msg.resumeToken;
        this.restored();
        return;
      }
      // The host no longer knows our session (its reconnect window elapsed first) and took us in as a new
      // partner: the old session is over, a new one starts.
      this.log('Der Host hat eine neue Sitzung gestartet.');
      this.fire('disconnected', { final: true, reason: 'session_reset' });
      if (this.isClosed()) return; // the app left the session: do not revive it
      this.sessionId = msg.session;
      this.resumeToken = msg.resumeToken;
      this.reliable.reset();
      this.established();
      this.sendOwnLobbyState();
    }
  }

  private sendOwnLobbyState(): void {
    const me = this.state.players[1];
    if (me) this.send({ m: 'lobbySet', classId: me.classId, level: me.level, ready: me.ready, name: me.name });
  }

  protected override handleMessage(msg: NetMessage): void {
    if (msg.m === 'lobby' && Array.isArray(msg.players)) {
      this.state.players = [cleanPlayer(msg.players[0], true), cleanPlayer(msg.players[1], false)];
      this.emitState();
    }
    super.handleMessage(msg);
  }

  protected handshakeFailed(code: LobbyError, detail: string): void {
    this.fail(code, detail);
  }

  /**
   * Serverless mode: this side only learns that the players are exchanging codes once it has scanned the new code
   * of the host. Walking over, opening the camera and aiming easily outlasts the normal window, and without a
   * signaling service there is no other way back into the running session – so leave the time to begin an exchange
   * (which is what the app shows, see offlineGuestWindowMs) and to finish one that began at the last moment.
   */
  protected override reconnectLimitMs(): number {
    return this.cfg.reconnectWindowMs + (this.signaling ? 0 : 2 * this.deps.tuning.manualAnswerWaitMs);
  }

  protected beginReconnect(): void {
    this.stopResume();
    if (!this.signaling) return; // manual mode: the players repeat the QR handshake
    const again = (): void => {
      if (this.phase !== 'down') return;
      this.sendJoin();
      this.resumeTimer = setTimeout(again, this.deps.tuning.resumeRepeatMs);
    };
    // with a dead connection object there is nothing an ICE restart from the host could revive: ask right away
    this.resumeTimer = setTimeout(again, this.link && this.link.alive ? RESUME_FIRST_MS : RESUME_DEAD_MS);
  }

  protected nudgeReconnect(): void {
    if (this.phase === 'down') this.sendJoin();
  }

  /** Connection attempt failed before a session existed. */
  private fail(code: LobbyError, detail?: string): void {
    if (this.phase === 'closed') return;
    this.stopJoinTimers();
    this.stopResume();
    this.state.error = code;
    this.state.errorDetail = detail;
    this.log(`Beitritt fehlgeschlagen: ${code}${detail ? ` – ${detail}` : ''}`);
    this.sendSignalBye();
    this.shutdown('failed');
    this.emitState();
  }

  protected endSession(code: LobbyError, detail: string, reason: string): void {
    if (this.phase === 'closed') return;
    const had = this.phase === 'up' || this.phase === 'down';
    this.stopJoinTimers();
    this.stopResume();
    this.state.error = code;
    this.state.errorDetail = detail;
    this.setPartnerConnected(false);
    this.shutdown('closed');
    this.emitState();
    if (had) this.fire('disconnected', { final: true, reason });
  }

  override close(reason = 'leave'): void {
    this.stopJoinTimers();
    this.stopResume();
    super.close(reason);
  }
}
