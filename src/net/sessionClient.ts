/**
 * Client side of a session: announces itself with 'join' through signaling, answers the host's offers, says
 * 'hello' on the reliable channel and — after a loss — keeps asking for a new connection with its resume token.
 */
import type { LobbyError, LobbyTicket, NetConfig, NetMessage, SignalMsg, SignalingKind } from './api';
import { NET_PROTO, SessionBase, type SessionDeps } from './session';
import { makePeer, peerBase, peerGen, type SignalMeta, type SignalingEx } from './signaling/types';
import { formatCode } from './ticket';
import { randomId } from './util/bytes';

const RESUME_FIRST_MS = 1500;
const RESUME_DEAD_MS = 200;
const RESUME_REPEAT_MS = 4000;

export class ClientSession extends SessionBase {
  readonly role = 'client' as const;

  private readonly peerId = randomId(6);
  private sessionId = '';
  private resumeToken = '';
  private joinTimer: ReturnType<typeof setInterval> | null = null;
  private offerTimer: ReturnType<typeof setTimeout> | null = null;
  private resumeTimer: ReturnType<typeof setTimeout> | null = null;
  private offerChain: Promise<void> = Promise.resolve();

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
      this.signaling.send({ s: 'join', peer: makePeer(this.peerId, gen), name: this.name, build: this.deps.build, resume: this.resumeToken });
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
        // offers are applied strictly one after the other
        this.offerChain = this.offerChain.then(() => this.onOffer(gen, msg.sdp)).catch(() => undefined);
        return;
      case 'ice':
        if (gen === this.linkGen && this.link) this.link.addIce(msg.cand);
        return;
      case 'reject':
        if (this.phase === 'lobby' || this.phase === 'handshake') this.fail(msg.reason);
        else if (this.phase === 'down') {
          // the host no longer has our session (its reconnect window elapsed first)
          this.log('Der Host hat die Sitzung bereits beendet.');
          this.endSession(msg.reason, 'Die Sitzung existiert beim Host nicht mehr.', 'timeout');
        }
        return;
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
    try {
      let link = this.link;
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
      }
      this.emitState();
      const answer = await link.acceptOffer(sdp);
      if (this.link !== link || this.isClosed()) return;
      this.signaling?.send({ s: 'answer', peer: makePeer(this.peerId, gen), sdp: answer });
    } catch (err) {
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
      if (this.phase === 'handshake') this.fail(msg.reason);
      else if (this.phase === 'down') {
        this.log('Der Host hat die Wiederaufnahme abgelehnt.');
        this.endSession(msg.reason, 'Wiederaufnahme abgelehnt', 'rejected');
      }
      return;
    }
    if (msg.m !== 'welcome') return;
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
      this.emitter.emit('disconnected', { final: true, reason: 'session_reset' });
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
      this.state.players = [msg.players[0] ?? null, msg.players[1] ?? null];
      this.emitState();
    }
    super.handleMessage(msg);
  }

  protected handshakeFailed(code: LobbyError, detail: string): void {
    this.fail(code, detail);
  }

  protected beginReconnect(): void {
    this.stopResume();
    if (!this.signaling) return; // manual mode: the players repeat the QR handshake
    const again = (): void => {
      if (this.phase !== 'down') return;
      this.sendJoin();
      this.resumeTimer = setTimeout(again, RESUME_REPEAT_MS);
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
    if (had) this.emitter.emit('disconnected', { final: true, reason });
  }

  override close(reason = 'leave'): void {
    this.stopJoinTimers();
    this.stopResume();
    super.close(reason);
  }
}
