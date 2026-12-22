/**
 * Host side of a session: owns the lobby ticket, answers join requests with WebRTC offers, validates the
 * 'hello' of the partner and drives the reconnect ladder:
 *
 *   loss detected ─► ICE restart on the existing connection (offer through signaling)
 *                └─► after 5 s (then every 12 s, or immediately when the client says its connection is gone):
 *                    brand-new RTCPeerConnection, hello{resume} → welcome → 'connected' {resumed:true}
 *                └─► reconnect window elapsed: 'disconnected' {final:true}, the lobby is open again
 *                    (serverless mode: the session is only parked, a later code exchange still resumes it)
 *
 * While the partner is known to be in the background nothing is torn down: its page is frozen and cannot answer
 * an offer, but the existing connection often survives and is usable the moment the page runs again.
 */
import type { LinkLike } from './peerLink';
import type { LobbyError, LobbyPlayer, LobbyTicket, NetConfig, NetMessage, SignalMsg, SignalingKind } from './api';
import { LOBBY_ERROR_TEXT } from './api';
import { NET_PROTO, SessionBase, type SessionDeps } from './session';
import { makePeer, peerBase, peerGen, resumeGen, resumeToken, type SignalMeta, type SignalingEx } from './signaling/types';
import { buildJoinUrl, formatCode } from './ticket';
import { randomId } from './util/bytes';
import { monoNow } from './util/clock';

/** How long an expired, still open lobby keeps answering joins with 'expired' before it shuts down by itself. */
const EXPIRED_LINGER_MS = 5 * 60 * 1000;
/** Lower bound for the silence after which an unconfirmed code-only join request is dropped. */
const PENDING_JOIN_MIN_MS = 1000;

export class HostSession extends SessionBase {
  readonly role = 'host' as const;

  /** Signaling id (without generation) of the partner or of the peer currently in the handshake. */
  private partnerPeer = '';
  /** Code-only join waiting for confirmJoin(); `seenAt` = wall clock of the newest 'join' of that peer. */
  private pendingPeer: { peer: string; name: string; seenAt: number } | null = null;
  private pendingName = '';
  private sessionId = '';
  private resumeToken = '';
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempt = 0;
  private lastOfferAt = 0;
  /** Link whose offer is being created right now. Not a plain flag, see sendOffer(). */
  private offering: LinkLike | null = null;
  private skipRestart = false;
  private lastOfferWasRestart = false;
  /** An answer to the newest offer arrived (tells "partner never answered" from "ICE found no route"). */
  private answerSeen = false;
  /** Wall clock (ms) at which the unused lobby was found expired; 0 = not expired. */
  private expiredAt = 0;
  /**
   * Serverless mode after the reconnect window: the app was told that the partner is gone, but nobody could join in
   * the meantime anyway, so the session waits (phase 'down') for the next code exchange. Holds the lobby seat.
   */
  private parked: LobbyPlayer | null = null;

  constructor(cfg: NetConfig, deps: SessionDeps, signalingKind: SignalingKind, name: string) {
    super(cfg, deps, 'host', signalingKind, name);
  }

  /** Called by the factory once signaling is open. */
  openLobby(signaling: SignalingEx, ticket: LobbyTicket, baseUrl: string): void {
    this.attachSignaling(signaling);
    this.state.ticket = ticket;
    this.state.joinUrl = buildJoinUrl(baseUrl, ticket);
    this.state.link = 'signaling';
    this.log(`Lobby erstellt – Code ${formatCode(ticket.code)} (gültig ${Math.round(this.cfg.lobbyTtl / 60)} min).`);
    this.log(`Signalisierung: ${signaling.describe()}.`);
    this.emitState();
  }

  confirmJoin(accept: boolean): void {
    const pending = this.pendingPeer;
    if (!pending || this.phase === 'closed') return;
    this.pendingPeer = null;
    this.state.pendingJoin = null;
    if (!accept) {
      this.log(`Beitritt von „${pending.name}“ abgelehnt.`);
      this.signaling?.send({ s: 'reject', peer: pending.peer, reason: 'rejected' });
      this.emitState();
      return;
    }
    this.log(`Beitritt von „${pending.name}“ bestätigt.`);
    this.emitState();
    void this.beginHandshake(peerBase(pending.peer), pending.name);
  }

  protected signalPeer(): string {
    return makePeer(this.partnerPeer, this.linkGen);
  }

  protected sendSignalBye(): void {
    if (this.partnerPeer) this.signaling?.send({ s: 'bye', peer: this.signalPeer() });
    if (this.pendingPeer) this.signaling?.send({ s: 'reject', peer: this.pendingPeer.peer, reason: 'closed_by_host' });
  }

  private reject(peer: string, reason: LobbyError, who: string): void {
    this.log(`Beitrittsanfrage${who ? ` von „${who}“` : ''} abgewiesen: ${LOBBY_ERROR_TEXT[reason]}`);
    this.signaling?.send({ s: 'reject', peer, reason });
    this.emitState();
  }

  protected onSignal(msg: SignalMsg, meta: SignalMeta): void {
    const base = peerBase(msg.peer);
    switch (msg.s) {
      case 'join':
        this.onJoin(msg, base, meta);
        return;
      case 'answer':
        if (base !== this.partnerPeer || peerGen(msg.peer) !== this.linkGen || !this.link) return;
        this.answerSeen = true;
        this.link.acceptAnswer(msg.sdp).catch((err: unknown) => {
          this.log(`Antwort des Partners konnte nicht übernommen werden: ${err instanceof Error ? err.message : String(err)}`);
          this.emitState();
        });
        return;
      case 'ice':
        if (base !== this.partnerPeer || peerGen(msg.peer) !== this.linkGen || !this.link) return;
        this.link.addIce(msg.cand);
        return;
      case 'bye':
        if (this.pendingPeer && peerBase(this.pendingPeer.peer) === base) {
          this.pendingPeer = null;
          this.state.pendingJoin = null;
          this.emitState();
          return;
        }
        if (base !== this.partnerPeer) return;
        if (this.phase === 'up' || this.phase === 'down') {
          this.log('Der Partner hat die Sitzung verlassen.');
          this.endSession('unknown', 'bye', 'bye');
        } else if (this.phase === 'handshake') {
          this.handshakeFailed('unknown', 'Der Partner hat den Beitritt abgebrochen.', false, false);
        }
        return;
      default:
        return; // offers / rejects are host → client only
    }
  }

  private onJoin(msg: Extract<SignalMsg, { s: 'join' }>, base: string, meta: SignalMeta): void {
    // resume request of the known partner
    const known = this.phase === 'up' || this.phase === 'down';
    if (msg.resume && this.resumeToken && resumeToken(msg.resume) === this.resumeToken && base === this.partnerPeer && known) {
      // Generation of the newest link the client knew when it sent this. Older than ours: the request was sent
      // before the client saw our current offer — a straggler (signaling is slow and unordered).
      const clientGen = resumeGen(msg.resume);
      // peer generation 0 = the client has no usable connection object any more → an ICE restart cannot help
      const clientHasLink = peerGen(msg.peer) === this.linkGen;
      if (this.phase === 'up') {
        if (clientGen >= 0 && clientGen < this.linkGen) return; // predates the link that is up right now
        if (!clientHasLink) {
          // the client's connection object is gone: nothing on this link can come back by itself
          this.skipRestart = true;
          this.linkLost('Partner meldet Verbindungsverlust');
          return;
        }
        // The client lost us before our own timeout fired — or this request was already on its way when the
        // link healed. Let the link prove itself before a working connection is torn down.
        this.probeLink('Partner meldet Verbindungsverlust');
        return;
      }
      if (!clientHasLink && this.lastOfferWasRestart) {
        this.reconnectAttempt = Math.max(1, this.reconnectAttempt);
        void this.reconnectStep();
        return;
      }
      // The client repeats its request while the new connection is still being negotiated. ICE may well need
      // longer than the repeat interval (TURN, mobile network): replacing the link on every request would never
      // let it finish. The reconnect timer replaces it if it really leads nowhere.
      if (clientHasLink && this.answerSeen && !this.lastOfferWasRestart && !this.linkOpen && this.link?.connectionState !== 'failed') return;
      this.partnerHidden = false; // it is obviously running again
      if (Date.now() - this.lastOfferAt >= this.deps.tuning.offerSpacingMs) void this.reconnectStep();
      return;
    }
    if (msg.resume) {
      // somebody wants to resume a session this host no longer has (its reconnect window elapsed, or the host
      // was restarted): tell them it is over instead of silently treating it as a fresh join
      this.signaling?.send({ s: 'reject', peer: msg.peer, reason: 'timeout' });
      return;
    }
    // A repeated first 'join' of the partner we already have (the client re-sends it until the offer arrives;
    // a copy may surface late): a reloaded page would come with a new peer id, so this is never a new player.
    if (known && base === this.partnerPeer) return;
    if (this.phase === 'up') {
      // The partner may just have been killed without a goodbye (iOS discarded the page, app swiped away) and is
      // already back with a new page, before the heartbeat timeout: do not turn it away with "lobby full". Its
      // join is repeated; by then the old connection either proved to be alive or is recognised as lost.
      if (monoNow() - this.monitor.lastHeard > 2 * this.cfg.heartbeatMs) {
        this.probeLink('keine Antwort vom Partner');
        return;
      }
      return this.reject(msg.peer, 'lobby_full', msg.name);
    }
    if (this.phase === 'handshake') {
      if (base === this.partnerPeer) return; // repeated join while the offer is on its way
      return this.reject(msg.peer, 'lobby_full', msg.name);
    }
    if (this.pendingPeer) {
      if (peerBase(this.pendingPeer.peer) === base) {
        this.pendingPeer.seenAt = Date.now(); // still asking (the client repeats its join until it is answered)
        return;
      }
      return this.reject(msg.peer, 'lobby_full', msg.name);
    }
    const ticket = this.state.ticket;
    if (this.phase !== 'down' && ticket?.expires && Date.now() > ticket.expires) return this.reject(msg.peer, 'expired', msg.name);
    if (msg.build !== this.deps.build) return this.reject(msg.peer, 'version_mismatch', msg.name);
    if (!meta.verified) {
      // typed code without the secret: the host has to confirm who is joining
      this.pendingPeer = { peer: msg.peer, name: msg.name, seenAt: Date.now() };
      this.state.pendingJoin = { name: msg.name };
      this.log(`„${msg.name}“ möchte per Code beitreten – Bestätigung erforderlich.`);
      this.emitState();
      return;
    }
    this.log(`Beitrittsanfrage von „${msg.name}“.`);
    void this.beginHandshake(base, msg.name);
  }

  private async beginHandshake(base: string, name: string): Promise<void> {
    if (this.phase === 'closed') return;
    if (this.phase === 'down') {
      // somebody new takes the place of the partner we were waiting for
      this.releasePartner('replaced', true);
    }
    if (this.phase !== 'lobby') return;
    this.phase = 'handshake';
    this.partnerPeer = base;
    this.pendingName = name;
    this.state.link = 'connecting';
    this.state.error = null;
    this.state.errorDetail = undefined;
    this.emitState();
    const offered = this.sendOffer(false);
    // Armed right away, not after the offer went out: creating it must not be able to block the lobby either.
    if (this.isHandshaking()) {
      this.startIceTimer(() => {
        if (this.answerSeen) this.handshakeFailed('ice_failed', 'Zeitüberschreitung beim Verbindungsaufbau');
        else this.handshakeFailed('timeout', 'Der Partner hat auf das Verbindungsangebot nicht geantwortet.');
      });
    }
    await offered;
  }

  /** Method form so TypeScript does not narrow `phase` across calls that change it. */
  private isHandshaking(): boolean {
    return this.phase === 'handshake';
  }

  /**
   * Create an offer (fresh link or ICE restart on the current one) and send it through signaling.
   *
   * WebRTC promises of a connection that gets closed meanwhile are never settled (that is what the
   * specification demands), so "an offer is being created" must be tied to the link it is created on: a plain
   * busy flag would stay set forever and the host could never offer anything again.
   */
  private async sendOffer(iceRestart: boolean): Promise<void> {
    if (!this.signaling) return;
    if (this.offering && this.offering === this.link && Date.now() - this.lastOfferAt < this.deps.tuning.offerSpacingMs) return;
    let link: LinkLike | null = null;
    try {
      link = iceRestart && this.link ? this.link : this.newLink(this.linkGen + 1);
      const gen = this.linkGen;
      this.offering = link;
      this.answerSeen = false;
      this.lastOfferAt = Date.now();
      this.lastOfferWasRestart = iceRestart;
      const sdp = await link.createOffer(iceRestart);
      if (this.link !== link || this.linkGen !== gen || this.isClosed()) return;
      this.signaling?.send({ s: 'offer', peer: makePeer(this.partnerPeer, gen), sdp });
    } catch (err) {
      if (link && this.link !== link) return; // that link was replaced or dropped meanwhile: nobody waits for it
      this.log(`WebRTC-Angebot konnte nicht erstellt werden: ${err instanceof Error ? err.message : String(err)}`);
      this.emitState();
      if (this.phase === 'handshake') this.handshakeFailed('ice_failed', 'WebRTC-Angebot fehlgeschlagen');
    } finally {
      if (this.offering === link) this.offering = null;
    }
  }

  protected onLinkOpen(): void {
    // the client speaks first
    this.startHelloTimer(() => {
      if (this.phase === 'handshake') this.handshakeFailed('timeout', 'Der Partner hat sich nach dem Verbindungsaufbau nicht gemeldet.');
    });
  }

  protected onControl(msg: NetMessage): void {
    if (msg.m !== 'hello') return;
    if (msg.proto !== NET_PROTO || msg.build !== this.deps.build || msg.content !== this.deps.content) {
      this.sendControl({ m: 'reject', reason: 'version_mismatch' });
      this.log(
        `„${msg.name}“ abgewiesen: Versionen passen nicht (Protokoll ${msg.proto}/${NET_PROTO}, Build ${msg.build}/${this.deps.build}, Inhalte ${msg.content}/${this.deps.content}).`,
      );
      if (this.phase === 'handshake') this.handshakeFailed('version_mismatch', 'Versionen passen nicht zusammen.', true);
      else this.emitState();
      return;
    }
    if (typeof msg.resume === 'string' && this.resumeToken && msg.resume === this.resumeToken && (this.phase === 'down' || this.phase === 'up')) {
      // same session, same seat: the resumed client is player index 1 again
      this.sendControl({ m: 'welcome', player: 1, session: this.sessionId, resumeToken: this.resumeToken });
      this.stopReconnect();
      if (this.phase === 'down') this.restored();
      else this.linkReady = true;
      return;
    }
    if (this.phase === 'down' && !this.signaling) {
      // Serverless mode: the partner had to restart its app and has no resume token any more. The host scanned its
      // answer by hand, which is all the consent there is – it takes the seat of the partner we were waiting for.
      this.releasePartner('replaced', true, true);
      if (this.isClosed()) return; // the app ended the session because of that
      this.phase = 'handshake';
    }
    if (this.phase !== 'handshake') {
      this.sendControl({ m: 'reject', reason: 'lobby_full' });
      return;
    }
    // new partner
    this.reliable.reset();
    this.sessionId = randomId(9);
    this.resumeToken = randomId(16);
    const partnerName = (typeof msg.name === 'string' && msg.name.slice(0, 32)) || this.pendingName || 'Spieler 2';
    this.state.players[1] = { name: partnerName, classId: null, level: 1, ready: false, connected: true, isHost: false };
    this.sendControl({ m: 'welcome', player: 1, session: this.sessionId, resumeToken: this.resumeToken });
    this.log(`„${this.state.players[1].name}“ ist beigetreten.`);
    this.established();
    this.send({ m: 'lobby', players: this.state.players });
  }

  protected override handleMessage(msg: NetMessage): void {
    if (msg.m === 'lobbySet') {
      const p = this.state.players[1];
      if (p) {
        // values come from the other device: keep the lobby state well-typed whatever arrives
        p.classId = typeof msg.classId === 'string' ? msg.classId : null;
        p.level = typeof msg.level === 'number' && Number.isFinite(msg.level) ? Math.max(1, Math.floor(msg.level)) : 1;
        p.ready = msg.ready === true;
        if (typeof msg.name === 'string' && msg.name) p.name = msg.name.slice(0, 32);
      }
      this.emitState();
      this.send({ m: 'lobby', players: this.state.players });
    }
    super.handleMessage(msg);
  }

  /** `tellPartner`: the partner does not know yet (it neither left itself nor got a 'reject' over the link). */
  protected handshakeFailed(code: LobbyError, detail: string, keepLinkBriefly = false, tellPartner = code !== 'version_mismatch'): void {
    if (this.phase !== 'handshake') return;
    this.log(`Verbindungsaufbau mit „${this.pendingName || 'Partner'}“ fehlgeschlagen: ${detail}`);
    if (tellPartner) this.signaling?.send({ s: 'reject', peer: this.signalPeer(), reason: code });
    this.state.error = code;
    this.state.errorDetail = detail;
    this.phase = 'lobby';
    this.partnerPeer = '';
    this.state.link = this.signaling ? 'signaling' : 'idle';
    if (keepLinkBriefly) {
      // let the 'reject' control frame leave before the transport is closed
      const link = this.link;
      setTimeout(() => {
        if (this.link === link) this.dropLink();
      }, 300);
    } else {
      this.dropLink();
    }
    this.emitState();
  }

  protected override afterFreeze(): void {
    // the asking device could not reach us while this page was frozen: give it time to repeat its request
    if (this.pendingPeer) this.pendingPeer.seenAt = Date.now();
  }

  protected override onTick(): void {
    // A join request that waits for confirmation is only valid while the asking device keeps repeating it. If
    // it went away without a 'bye' reaching us (app killed, signaling lost) the question must not stay on the
    // host's screen forever — and must not block the seat for somebody else.
    const pending = this.pendingPeer;
    if (pending && Date.now() - pending.seenAt > Math.max(4 * this.deps.tuning.joinRetryMs, PENDING_JOIN_MIN_MS)) {
      this.pendingPeer = null;
      this.state.pendingJoin = null;
      this.log(`Die Beitrittsanfrage von „${pending.name}“ ist verfallen (keine Rückmeldung mehr).`);
      this.emitState();
    }
    // The code has to work the moment the partner needs it: an app that was killed and restarted looks the lobby up
    // before this side has noticed the loss (beginReconnect extends the ticket only then).
    if (this.phase === 'up') {
      const until = this.state.ticket?.expires;
      if (until && until - Date.now() < this.cfg.lobbyTtl * 500) this.extendTicket(this.cfg.lobbyTtl * 1000);
      return;
    }
    // An unused lobby does not live forever: once the code expired nobody can join any more, so the host is
    // told (link 'failed', error 'expired') instead of showing a dead QR code indefinitely.
    const ticket = this.state.ticket;
    if (this.phase !== 'lobby' || !this.signaling || !ticket?.expires) return;
    const overdue = Date.now() - ticket.expires;
    if (overdue <= 0) return;
    if (this.expiredAt === 0) {
      this.expiredAt = Date.now();
      this.log('Die Lobby ist abgelaufen – bitte eine neue erstellen.');
      if (this.pendingPeer) this.signaling.send({ s: 'reject', peer: this.pendingPeer.peer, reason: 'expired' });
      this.pendingPeer = null;
      this.state.pendingJoin = null;
      this.state.error = 'expired';
      this.state.errorDetail = undefined;
      this.state.link = 'failed';
      this.emitState();
      return;
    }
    // For a while late joiners still get a proper 'expired' answer (onJoin); then the session cleans itself up
    // in case the UI never closed it.
    if (Date.now() - this.expiredAt > EXPIRED_LINGER_MS) {
      this.shutdown('failed');
      this.emitState();
    }
  }

  protected beginReconnect(): void {
    this.reconnectAttempt = this.skipRestart ? 1 : 0;
    this.skipRestart = false;
    this.extendTicket(this.cfg.reconnectWindowMs + 60000);
    void this.reconnectStep();
  }

  protected nudgeReconnect(): void {
    if (this.phase === 'down' && Date.now() - this.lastOfferAt >= this.deps.tuning.offerSpacingMs) void this.reconnectStep();
  }

  private async reconnectStep(): Promise<void> {
    if (this.phase !== 'down' || !this.signaling) return; // manual mode: the players repeat the QR handshake
    this.stopReconnect();
    const link = this.link;
    if (this.partnerHidden && link && this.linkReady && link.alive && link.connectionState !== 'failed') {
      // The partner announced that its app went into the background: nobody can answer an offer there, but as
      // long as ICE has not given up, its first packet after the return heals this very connection at once.
      this.log('Der Partner ist im Hintergrund – die Verbindung wird für seine Rückkehr offen gehalten.');
      this.emitState();
      this.reconnectTimer = setTimeout(() => void this.reconnectStep(), this.deps.tuning.offerSpacingMs);
      return;
    }
    const restart = this.reconnectAttempt === 0 && !!this.link && this.link.alive;
    this.reconnectAttempt++;
    this.log(restart ? 'Wiederverbindung: ICE-Neustart …' : 'Wiederverbindung: neue WebRTC-Verbindung wird aufgebaut …');
    this.emitState();
    this.reconnectTimer = setTimeout(() => void this.reconnectStep(), restart ? this.deps.tuning.iceRestartGraceMs : this.deps.tuning.freshLinkMs);
    await this.sendOffer(restart);
  }

  private stopReconnect(): void {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
  }

  /** Keep the lobby joinable for at least `ms` from now (reconnects by page reload need a valid ticket). */
  private extendTicket(ms: number): void {
    const ticket = this.state.ticket;
    if (!ticket || !this.signaling) return;
    const want = Date.now() + ms;
    if (!ticket.expires || ticket.expires < want) {
      ticket.expires = want;
      this.signaling.setExpiry(want);
    }
  }

  protected override reconnectLimitMs(): number {
    return this.parked ? Infinity : super.reconnectLimitMs();
  }

  protected override restored(): void {
    if (this.parked) this.state.players[1] = this.parked;
    this.parked = null;
    super.restored();
  }

  /** Serverless mode, window elapsed: the app goes on alone, the session stays resumable (see `parked`). */
  private park(reason: string): void {
    this.dropLink();
    this.parked = this.state.players[1] ?? { name: 'Spieler 2', classId: null, level: 1, ready: false, connected: false, isHost: false };
    this.state.players[1] = null;
    this.state.link = 'idle';
    this.emitState();
    this.fire('disconnected', { final: true, reason });
  }

  /** Forget the partner and return to an open lobby. */
  private releasePartner(reason: string, notify: boolean, keepLink = false): void {
    // a parked partner was already reported as gone
    const had = (this.phase === 'up' || this.phase === 'down') && !this.parked;
    this.parked = null;
    this.stopReconnect();
    if (!keepLink) this.dropLink();
    this.reliable.reset();
    this.state.players[1] = null;
    this.partnerPeer = '';
    this.resumeToken = '';
    this.sessionId = '';
    this.phase = 'lobby';
    this.state.link = this.signaling ? 'signaling' : 'idle';
    if (this.state.stats) this.state.stats.quality = 0;
    if (had && notify) this.fire('disconnected', { final: true, reason });
  }

  protected endSession(_code: LobbyError, _detail: string, reason: string): void {
    if (this.phase === 'closed') return;
    if (reason === 'queue_overflow') {
      // tell the partner (if it still listens) that this session is over
      if (this.partnerPeer) this.signaling?.send({ s: 'bye', peer: this.signalPeer() });
    }
    if (reason === 'timeout' && this.phase === 'down' && !this.signaling) {
      this.park(reason);
      return;
    }
    this.releasePartner(reason, true);
    this.extendTicket(this.cfg.lobbyTtl * 1000);
    if (this.signaling) this.log('Die Lobby ist wieder offen.');
    this.emitState();
  }

  override close(reason = 'leave'): void {
    this.stopReconnect();
    super.close(reason);
  }
}
