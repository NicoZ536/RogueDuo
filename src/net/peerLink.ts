/**
 * PeerLink — one RTCPeerConnection with two NEGOTIATED data channels:
 *
 *   id 0 "r": ordered + reliable, text (JSON frames of the reliable layer)
 *   id 1 "u": unordered, maxRetransmits 0, binary (snapshots, inputs, heartbeats)
 *
 * Negotiated channels need no in-band open handshake and exist on both sides before the connection is up, which
 * keeps the offer/answer symmetric (important for the serverless QR handshake) and works on iOS Safari.
 * No getUserMedia is involved: Safari then only exposes mDNS (".local") host candidates, which is fine inside one
 * Wi-Fi as long as the router forwards multicast (see docs/NETWORKING.md).
 */

export type Route = 'host' | 'srflx' | 'prflx' | 'relay' | 'unknown';

export interface PcStats {
  /** Round trip time of the selected candidate pair in ms (-1 when unknown). */
  rtt: number;
  route: Route;
  bytesIn: number;
  bytesOut: number;
  localType: string;
  remoteType: string;
}

export interface LinkHandlers {
  /** Local ICE candidate to forward through signaling (null = end of candidates). */
  onIce(cand: RTCIceCandidateInit | null): void;
  /** Both data channels are open. */
  onOpen(): void;
  /** The link is unusable (ICE failed, channel closed). May fire more than once. */
  onLost(reason: string): void;
  /** ICE / connection state changed ('disconnected' is a warning, not yet a loss). */
  onState(state: RTCPeerConnectionState): void;
  onReliable(text: string): void;
  onBinary(data: ArrayBuffer): void;
  /** German diagnostics line. */
  onLog(line: string): void;
}

/** What the session needs from a link; implemented by PeerLink (WebRTC) and by test doubles in tests/. */
export interface LinkLike {
  createOffer(iceRestart?: boolean): Promise<string>;
  acceptOffer(sdp: string): Promise<string>;
  acceptAnswer(sdp: string): Promise<void>;
  addIce(cand: RTCIceCandidateInit | null): void;
  /** Resolves when ICE gathering completed or after `timeoutMs`. */
  waitIceComplete(timeoutMs: number): Promise<void>;
  /** Current local SDP including the candidates gathered so far. */
  localSdp(): string;
  sendReliable(text: string): boolean;
  sendBinary(data: ArrayBuffer | ArrayBufferView): boolean;
  canSendBinary(): boolean;
  /** Both channels open. */
  readonly isOpen: boolean;
  /** The underlying connection has not been closed / failed for good (an ICE restart may still succeed). */
  readonly alive: boolean;
  readonly connectionState: string;
  stats(): Promise<PcStats | null>;
  close(): void;
  /** Tests: kill the transport abruptly without any local notification. */
  debugAbort(): void;
}

/** A description could not be created / applied because the link was closed meanwhile. */
export class LinkClosedError extends Error {
  constructor() {
    super('Die Verbindung wurde inzwischen geschlossen.');
    this.name = 'LinkClosedError';
  }
}

export type LinkFactory = (iceServers: RTCIceServer[], handlers: LinkHandlers) => LinkLike;

/** Stop sending unreliable data when more than this is still queued in the channel. */
const UNRELIABLE_HIGH_WATER = 64 * 1024;
/** Upper bound for candidates held back until their remote description arrives (hostile / runaway peers). */
const MAX_HELD_CANDIDATES = 32;
const END_OF_CANDIDATES_DELAY_MS = 1500;
/** Without any candidate `waitIceComplete` waits this many times its normal limit. */
const FIRST_CANDIDATE_PATIENCE = 6;

/** ICE username fragment of an SDP ('' when absent). */
export function ufragOf(sdp: string | null | undefined): string {
  if (!sdp) return '';
  const m = /^a=ice-ufrag:(\S+)/m.exec(sdp);
  return m ? m[1]! : '';
}

export function isWebRtcSupported(): boolean {
  return typeof RTCPeerConnection === 'function';
}

function candidateInfo(c: RTCIceCandidate): { type: string; mdns: boolean; v6: boolean; proto: string } {
  // Safari does not populate the parsed fields in all versions → parse the candidate line.
  const parts = c.candidate.split(' ');
  const typIdx = parts.indexOf('typ');
  const type = c.type ?? (typIdx >= 0 ? parts[typIdx + 1] : '') ?? '';
  const address = parts[4] ?? '';
  return { type, mdns: address.endsWith('.local'), v6: address.includes(':'), proto: (parts[2] ?? '').toLowerCase() };
}

/**
 * Browsers reject the WHOLE configuration when one ICE server entry is unusable (typo in a user-entered TURN
 * address, a TURN url without user name / password): every connection attempt would then fail before it even
 * started. Such entries are left out — with a line in the diagnostics log — so the remaining servers and the
 * local network still work. Only called after the full configuration was refused.
 */
function usableIceServers(iceServers: RTCIceServer[], log: (line: string) => void): RTCIceServer[] {
  const probe = (list: RTCIceServer[]): boolean => {
    try {
      new RTCPeerConnection({ iceServers: list }).close();
      return true;
    } catch {
      return false;
    }
  };
  const good: RTCIceServer[] = [];
  for (const server of iceServers) {
    if (probe([server])) good.push(server);
    else {
      const urls = Array.isArray(server.urls) ? server.urls.join(', ') : String(server.urls);
      log(`ICE: Server-Eintrag „${urls.slice(0, 80)}“ ist ungültig und wird ignoriert (bei TURN: Adresse, Benutzername und Passwort prüfen).`);
    }
  }
  return good;
}

export class PeerLink implements LinkLike {
  readonly pc: RTCPeerConnection;
  private readonly r: RTCDataChannel;
  private readonly u: RTCDataChannel;
  private opened = false;
  private closed = false;
  private remoteSet = false;
  /** ICE username fragment of the applied remote description (changes with every ICE restart). */
  private remoteUfrag = '';
  /** Candidates that arrived before any remote description. */
  private pendingIce: (RTCIceCandidateInit | null)[] = [];
  /** Candidates of another ICE generation than the applied remote description (see addIce). */
  private deferredIce: RTCIceCandidateInit[] = [];
  private eocTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly iceErrors = new Set<string>();
  private readonly seenTypes = new Set<string>();
  private gatherWaiters: (() => void)[] = [];
  /** Rejects the description promises that are still pending when the link closes, see settle(). */
  private readonly closeWaiters = new Set<() => void>();
  private lastCandidateAt = 0;
  private readonly hasIceServers: boolean;

  constructor(
    iceServers: RTCIceServer[],
    private readonly h: LinkHandlers,
  ) {
    if (!isWebRtcSupported()) throw new Error('WebRTC wird von diesem Browser nicht unterstützt.');
    let servers = iceServers;
    let pc: RTCPeerConnection;
    try {
      pc = new RTCPeerConnection({ iceServers: servers, bundlePolicy: 'max-bundle' });
    } catch {
      // one unusable ICE server entry rejects the whole configuration → retry without the bad entries
      servers = usableIceServers(iceServers, h.onLog);
      pc = new RTCPeerConnection({ iceServers: servers, bundlePolicy: 'max-bundle' });
    }
    this.pc = pc;
    this.hasIceServers = servers.length > 0;
    this.r = pc.createDataChannel('r', { negotiated: true, id: 0, ordered: true });
    this.u = pc.createDataChannel('u', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 });
    this.r.binaryType = 'arraybuffer';
    this.u.binaryType = 'arraybuffer';

    const maybeOpen = (): void => {
      if (this.closed || this.opened) return;
      if (this.r.readyState === 'open' && this.u.readyState === 'open') {
        this.opened = true;
        h.onLog('Datenkanäle offen (zuverlässig + Echtzeit).');
        h.onOpen();
      }
    };
    this.r.onopen = maybeOpen;
    this.u.onopen = maybeOpen;
    this.r.onclose = () => this.lost('Datenkanal geschlossen');
    this.u.onclose = () => this.lost('Datenkanal geschlossen');
    this.r.onerror = () => undefined; // followed by onclose
    this.u.onerror = () => undefined;
    this.r.onmessage = (ev: MessageEvent) => {
      if (typeof ev.data === 'string') h.onReliable(ev.data);
    };
    this.u.onmessage = (ev: MessageEvent) => {
      if (ev.data instanceof ArrayBuffer) h.onBinary(ev.data);
    };

    pc.onicecandidate = (ev) => {
      if (this.closed) return;
      const c = ev.candidate;
      if (!c || c.candidate === '') {
        // End of candidates for THIS ICE generation: tag it with our ufrag so the receiver can tell a stale
        // marker (sent before an ICE restart) from a current one.
        const ufrag = ufragOf(pc.localDescription?.sdp);
        h.onIce(ufrag ? { candidate: '', sdpMid: '0', sdpMLineIndex: 0, usernameFragment: ufrag } : null);
        return;
      }
      this.lastCandidateAt = Date.now();
      const info = candidateInfo(c);
      const key = `${info.type}${info.mdns ? '-mdns' : ''}`;
      if (!this.seenTypes.has(key)) {
        this.seenTypes.add(key);
        if (info.type === 'host') h.onLog(info.mdns ? 'ICE: lokaler Kandidat gefunden (mDNS-Name, WLAN-direkt).' : 'ICE: lokaler Kandidat gefunden (WLAN-direkt).');
        else if (info.type === 'srflx') h.onLog('ICE: öffentlicher Kandidat über STUN gefunden.');
        else if (info.type === 'relay') h.onLog('ICE: Relay-Kandidat über TURN gefunden.');
      }
      h.onIce(c.toJSON());
    };
    pc.onicecandidateerror = (ev: Event) => {
      if (this.closed) return;
      // STUN/TURN server problems are the usual reason for "works at home, not on the road": say so once per server
      const e = ev as RTCPeerConnectionIceErrorEvent;
      const url = typeof e.url === 'string' ? e.url : '';
      const code = typeof e.errorCode === 'number' ? e.errorCode : 0;
      const key = `${url}|${code}`;
      if (!url || this.iceErrors.has(key) || this.iceErrors.size >= 8) return;
      this.iceErrors.add(key);
      const server = url.replace(/\?.*$/, '');
      if (code === 401 || code === 403 || code === 438) h.onLog(`ICE: ${server} lehnt die Zugangsdaten ab (Fehler ${code}) – TURN-Benutzername/Passwort prüfen.`);
      else if (/^turns?:/i.test(url)) h.onLog(`ICE: TURN-Server ${server} antwortet nicht (Fehler ${code}).`);
      else h.onLog(`ICE: STUN-Server ${server} antwortet nicht (Fehler ${code}) – ohne Internet ist nur das lokale Netz nutzbar.`);
    };
    pc.onicegatheringstatechange = () => {
      if (pc.iceGatheringState === 'complete') {
        if (this.seenTypes.size === 0 && !this.closed) h.onLog('ICE: keine Kandidaten gefunden – ist das Gerät mit einem Netzwerk verbunden?');
        const waiters = this.gatherWaiters;
        this.gatherWaiters = [];
        for (const w of waiters) w();
      }
    };
    pc.oniceconnectionstatechange = () => {
      if (this.closed) return;
      const s = pc.iceConnectionState;
      if (s === 'checking') h.onLog('ICE: Verbindungswege werden geprüft …');
      else if (s === 'connected' || s === 'completed') h.onLog('ICE: Verbindungsweg gefunden.');
      else if (s === 'disconnected') h.onLog('ICE: Verbindung unterbrochen (kurzzeitig?).');
      else if (s === 'failed') {
        h.onLog('ICE: kein Verbindungsweg gefunden.');
        // browsers without RTCPeerConnection.connectionState only report the failure here
        if (typeof pc.connectionState !== 'string') this.lost('ICE fehlgeschlagen');
      }
    };
    pc.onconnectionstatechange = () => {
      if (this.closed) return;
      const s = pc.connectionState;
      h.onState(s);
      if (s === 'failed') this.lost('ICE fehlgeschlagen');
      else if (s === 'closed') this.lost('Verbindung geschlossen');
    };
  }

  private lost(reason: string): void {
    if (this.closed) return;
    this.h.onLost(reason);
  }

  get isOpen(): boolean {
    return !this.closed && this.r.readyState === 'open' && this.u.readyState === 'open';
  }

  get alive(): boolean {
    if (this.closed) return false;
    if (this.pc.connectionState === 'closed') return false;
    // once the remote side closed the association, the channels are gone for good (ICE restart cannot help)
    for (const ch of [this.r, this.u]) if (ch.readyState === 'closed' || ch.readyState === 'closing') return false;
    return true;
  }

  get connectionState(): string {
    if (this.closed) return 'closed';
    return typeof this.pc.connectionState === 'string' ? this.pc.connectionState : this.pc.iceConnectionState;
  }

  /**
   * Await a promise of the RTCPeerConnection. The specification demands that these are NEVER settled once the
   * connection is closed (verified in Chromium): whoever awaits one directly may hang forever.
   */
  private settle<T>(promise: Promise<T>): Promise<T> {
    if (this.closed) {
      promise.catch(() => undefined);
      return Promise.reject(new LinkClosedError());
    }
    return new Promise<T>((resolve, reject) => {
      const onClose = (): void => reject(new LinkClosedError());
      this.closeWaiters.add(onClose);
      promise.then(
        (v) => {
          this.closeWaiters.delete(onClose);
          resolve(v);
        },
        (err: unknown) => {
          this.closeWaiters.delete(onClose);
          reject(err instanceof Error ? err : new Error(String(err)));
        },
      );
    });
  }

  async createOffer(iceRestart = false): Promise<string> {
    const offer = await this.settle(this.pc.createOffer(iceRestart ? { iceRestart: true } : undefined));
    await this.settle(this.pc.setLocalDescription(offer));
    return this.pc.localDescription?.sdp ?? offer.sdp ?? '';
  }

  async acceptOffer(sdp: string): Promise<string> {
    if (this.pc.signalingState === 'have-local-offer') {
      // Glare (both sides offered). By protocol only the host offers, so this side yields: roll back our offer.
      try {
        await this.settle(this.pc.setLocalDescription({ type: 'rollback' }));
      } catch {
        // browsers without explicit rollback apply it implicitly in setRemoteDescription
      }
    }
    await this.settle(this.pc.setRemoteDescription({ type: 'offer', sdp }));
    this.remoteReady(sdp);
    const answer = await this.settle(this.pc.createAnswer());
    await this.settle(this.pc.setLocalDescription(answer));
    return this.pc.localDescription?.sdp ?? answer.sdp ?? '';
  }

  async acceptAnswer(sdp: string): Promise<void> {
    if (this.pc.signalingState !== 'have-local-offer') return; // duplicate / stale answer
    await this.settle(this.pc.setRemoteDescription({ type: 'answer', sdp }));
    this.remoteReady(sdp);
  }

  /** A remote description was applied: flush the candidates that were waiting for it. */
  private remoteReady(sdp: string): void {
    if (this.closed) return;
    this.remoteSet = true;
    this.remoteUfrag = ufragOf(sdp);
    if (this.eocTimer) clearTimeout(this.eocTimer);
    this.eocTimer = null;
    const pending = this.pendingIce;
    const deferred = this.deferredIce;
    this.pendingIce = [];
    this.deferredIce = [];
    for (const c of pending) this.addIce(c);
    for (const c of deferred) this.addIce(c);
  }

  /**
   * Add a remote ICE candidate (null / empty candidate string = end of candidates).
   *
   * Signaling gives no ordering guarantee between a description and its candidates (several brokers in
   * parallel, retries), so candidates are held back
   *   • until the first remote description exists, and
   *   • when they carry the username fragment of ANOTHER ICE generation: after an ICE restart the candidates of
   *     the new generation may overtake the restart offer/answer. Adding them to the old generation fails and
   *     they would be lost; they are retried when the next remote description is applied.
   */
  addIce(cand: RTCIceCandidateInit | null): void {
    if (this.closed) return;
    if (cand !== null && typeof cand !== 'object') return;
    if (!this.remoteSet) {
      if (this.pendingIce.length < MAX_HELD_CANDIDATES) this.pendingIce.push(cand);
      return;
    }
    const ufrag = cand && typeof cand.usernameFragment === 'string' ? cand.usernameFragment : '';
    if (cand && ufrag && this.remoteUfrag && ufrag !== this.remoteUfrag) {
      this.deferredIce.push(cand);
      if (this.deferredIce.length > MAX_HELD_CANDIDATES) this.deferredIce.shift(); // stale ones age out
      return;
    }
    if (!cand || !cand.candidate) {
      // End of candidates. Applied with a delay: a straggling candidate of the same generation may still be on
      // its way, and browsers are allowed to ignore candidates after the marker.
      if (this.eocTimer) return;
      const generation = this.remoteUfrag;
      this.eocTimer = setTimeout(() => {
        this.eocTimer = null;
        if (this.closed || this.remoteUfrag !== generation) return;
        // not all browsers accept addIceCandidate(null) → empty candidate string
        this.safeAddIce({ candidate: '', sdpMid: '0', sdpMLineIndex: 0 });
      }, END_OF_CANDIDATES_DELAY_MS);
      return;
    }
    this.safeAddIce(cand);
  }

  private safeAddIce(cand: RTCIceCandidateInit): void {
    try {
      // rejected promise: malformed or stale candidate — harmless, the remaining ones still work
      this.pc.addIceCandidate(cand).catch(() => undefined);
    } catch {
      // some engines throw synchronously on malformed input
    }
  }

  /**
   * Resolves when gathering is complete, after `timeoutMs` (later if there is no candidate at all yet), or — because some browsers report 'complete' only
   * after many seconds — once candidates stopped arriving for a moment and nothing better can be expected
   * (no ICE servers configured, or a server-reflexive / relay candidate is already there).
   */
  waitIceComplete(timeoutMs: number): Promise<void> {
    if (this.pc.iceGatheringState === 'complete' || this.closed) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const started = Date.now();
      let done = false;
      const finish = (): void => {
        if (done) return;
        done = true;
        clearInterval(poll);
        resolve();
      };
      const poll = setInterval(() => {
        const now = Date.now();
        const waited = now - started;
        const quiet = this.lastCandidateAt > 0 && now - this.lastCandidateAt >= 400;
        // without any candidate the code leads nowhere: a slow device gets more time for the first one
        if ((quiet && waited >= timeoutMs) || waited >= timeoutMs * FIRST_CANDIDATE_PATIENCE) return finish();
        const best = !this.hasIceServers || this.seenTypes.has('srflx') || this.seenTypes.has('relay');
        if (quiet && best) finish();
      }, 50);
      this.gatherWaiters.push(finish);
    });
  }

  localSdp(): string {
    return this.pc.localDescription?.sdp ?? '';
  }

  sendReliable(text: string): boolean {
    if (this.closed || this.r.readyState !== 'open') return false;
    try {
      this.r.send(text);
      return true;
    } catch {
      return false;
    }
  }

  sendBinary(data: ArrayBuffer | ArrayBufferView): boolean {
    if (this.closed || this.u.readyState !== 'open') return false;
    try {
      // The overloads differ per lib version; both ArrayBuffer and views are valid at runtime.
      this.u.send(data as ArrayBuffer);
      return true;
    } catch {
      return false;
    }
  }

  canSendBinary(): boolean {
    return !this.closed && this.u.readyState === 'open' && this.u.bufferedAmount < UNRELIABLE_HIGH_WATER;
  }

  async stats(): Promise<PcStats | null> {
    if (this.closed) return null;
    let report: RTCStatsReport;
    try {
      report = await this.pc.getStats();
    } catch {
      return null;
    }
    type AnyStat = Record<string, unknown> & { id: string; type: string };
    const byId = new Map<string, AnyStat>();
    let pair: AnyStat | null = null;
    let transport: AnyStat | null = null;
    report.forEach((s: AnyStat) => {
      byId.set(s.id, s);
      if (s.type === 'transport') transport = s;
    });
    const t = transport as AnyStat | null;
    if (t && typeof t.selectedCandidatePairId === 'string') pair = byId.get(t.selectedCandidatePairId) ?? null;
    if (!pair) {
      // Firefox / older Safari: no transport stats → look for the nominated, succeeded pair
      byId.forEach((s) => {
        if (s.type !== 'candidate-pair') return;
        if (s.selected === true || (s.nominated === true && s.state === 'succeeded')) pair = pair ?? s;
      });
    }
    const p = pair as AnyStat | null;
    if (!p) return { rtt: -1, route: 'unknown', bytesIn: 0, bytesOut: 0, localType: '', remoteType: '' };
    const local = typeof p.localCandidateId === 'string' ? byId.get(p.localCandidateId) : undefined;
    const remote = typeof p.remoteCandidateId === 'string' ? byId.get(p.remoteCandidateId) : undefined;
    const lt = typeof local?.candidateType === 'string' ? local.candidateType : '';
    const rt = typeof remote?.candidateType === 'string' ? remote.candidateType : '';
    let route: Route = 'unknown';
    if (lt === 'relay' || rt === 'relay') route = 'relay';
    else if (lt === 'host' && rt === 'host') route = 'host';
    else if (lt === 'srflx' || rt === 'srflx') route = 'srflx';
    else if (lt === 'prflx' || rt === 'prflx') route = 'prflx';
    else if (lt === 'host' || rt === 'host') route = 'host';
    const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
    const rtt = typeof p.currentRoundTripTime === 'number' ? p.currentRoundTripTime * 1000 : -1;
    const src = t && (typeof t.bytesSent === 'number' || typeof t.bytesReceived === 'number') ? t : p;
    return { rtt, route, bytesIn: num(src.bytesReceived), bytesOut: num(src.bytesSent), localType: lt, remoteType: rt };
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    if (this.eocTimer) clearTimeout(this.eocTimer);
    this.eocTimer = null;
    this.pendingIce = [];
    this.deferredIce = [];
    const waiters = this.gatherWaiters;
    this.gatherWaiters = [];
    for (const w of waiters) w();
    const pending = Array.from(this.closeWaiters);
    this.closeWaiters.clear();
    for (const reject of pending) reject();
    for (const ch of [this.r, this.u]) {
      ch.onopen = ch.onclose = ch.onmessage = ch.onerror = null;
      try {
        ch.close();
      } catch {
        // ignore
      }
    }
    const pc = this.pc;
    pc.onicecandidate = pc.onicecandidateerror = pc.onicegatheringstatechange = pc.oniceconnectionstatechange = pc.onconnectionstatechange = null;
    try {
      pc.close();
    } catch {
      // ignore
    }
  }

  debugAbort(): void {
    // Detach handlers first so this side learns about the loss only through missing heartbeats.
    for (const ch of [this.r, this.u]) ch.onclose = ch.onmessage = null;
    this.pc.onconnectionstatechange = this.pc.oniceconnectionstatechange = null;
    try {
      this.pc.close();
    } catch {
      // ignore
    }
  }
}

export const createPeerLink: LinkFactory = (iceServers, handlers) => new PeerLink(iceServers, handlers);
