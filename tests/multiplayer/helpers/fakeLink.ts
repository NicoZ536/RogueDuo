/**
 * TEST DOUBLE for PeerLink: an in-memory "WebRTC" link so the session state machine (handshake, heartbeats,
 * reconnect ladder, reliable queue) can be exercised deterministically in Node. It is only ever injected through
 * NetFactoryDeps.createLink inside tests — production code always uses RTCPeerConnection, and real WebRTC is
 * covered by the Playwright scripts in tests/e2e/net.
 *
 * Semantics mirrored from the real thing:
 *  - a link opens once both sides have applied offer/answer (and the network is not blocked)
 *  - `net.blocked = true` is a black hole: unreliable data is lost, reliable data is buffered (SCTP retransmits)
 *    and flows again when the path returns — exactly what happens during a Wi-Fi drop followed by an ICE restart
 *  - `debugAbort()` kills one side without local notification; the other side notices the closed channels
 */
import type { LinkFactory, LinkHandlers, LinkLike, PcStats } from '../../../src/net/peerLink';

let nextId = 1;

export class FakeNet {
  readonly links = new Map<string, FakeLink>();
  /** Black hole between all links. */
  private _blocked = false;
  /** Links created so far (diagnostics). */
  created = 0;
  /** Offers flagged as ICE restart. */
  iceRestarts = 0;

  readonly createLink: LinkFactory = (_ice, handlers) => {
    this.created++;
    return new FakeLink(this, handlers);
  };

  get blocked(): boolean {
    return this._blocked;
  }

  set blocked(v: boolean) {
    this._blocked = v;
    if (!v) for (const l of this.links.values()) l.flush();
  }
}

export class FakeLink implements LinkLike {
  readonly id = `L${nextId++}`;
  peer: FakeLink | null = null;
  private opened = false;
  private closed = false;
  private readonly backlog: string[] = [];

  constructor(
    private readonly net: FakeNet,
    private readonly h: LinkHandlers,
  ) {
    net.links.set(this.id, this);
  }

  get isOpen(): boolean {
    return this.opened && !this.closed;
  }

  get alive(): boolean {
    return !this.closed && !(this.peer?.closed ?? false);
  }

  get connectionState(): string {
    return this.closed ? 'closed' : this.opened ? 'connected' : 'connecting';
  }

  async createOffer(iceRestart = false): Promise<string> {
    if (iceRestart) this.net.iceRestarts++;
    return `fake-offer ${this.id}${iceRestart ? ' restart' : ''}`;
  }

  async acceptOffer(sdp: string): Promise<string> {
    const remote = this.net.links.get(sdp.split(' ')[1] ?? '');
    if (!remote) throw new Error('unknown fake offer');
    if (this.peer && this.peer !== remote) throw new Error('fingerprint mismatch (different connection)');
    this.peer = remote;
    return `fake-answer ${this.id}`;
  }

  async acceptAnswer(sdp: string): Promise<void> {
    const remote = this.net.links.get(sdp.split(' ')[1] ?? '');
    if (!remote) throw new Error('unknown fake answer');
    if (this.peer && this.peer !== remote) throw new Error('fingerprint mismatch (different connection)');
    this.peer = remote;
    if (remote.peer !== this) return;
    setTimeout(() => this.tryOpen(), 1);
  }

  private tryOpen(): void {
    const peer = this.peer;
    if (!peer || this.closed || peer.closed) return;
    if (this.net.blocked) {
      setTimeout(() => this.tryOpen(), 5);
      return;
    }
    for (const l of [this, peer]) {
      if (!l.opened) {
        l.opened = true;
        l.h.onState('connected');
        l.h.onOpen();
      }
    }
  }

  addIce(): void {
    // candidates are irrelevant for the fake
  }

  waitIceComplete(): Promise<void> {
    return Promise.resolve();
  }

  localSdp(): string {
    return `fake ${this.id}`;
  }

  sendReliable(text: string): boolean {
    if (!this.isOpen) return false;
    this.backlog.push(text);
    this.flush();
    return true;
  }

  /** Deliver buffered reliable frames in order (asynchronously, like a real channel). */
  flush(): void {
    if (this.net.blocked || this.closed) return;
    const peer = this.peer;
    if (!peer || peer.closed) return;
    while (this.backlog.length > 0) {
      const text = this.backlog.shift()!;
      queueMicrotask(() => {
        if (!peer.closed && !this.closed) peer.h.onReliable(text);
      });
    }
  }

  sendBinary(data: ArrayBuffer | ArrayBufferView): boolean {
    if (!this.isOpen) return false;
    const peer = this.peer;
    if (this.net.blocked || !peer || peer.closed) return true; // sent, but lost on the way
    const src = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    const copy = new ArrayBuffer(src.length);
    new Uint8Array(copy).set(src);
    queueMicrotask(() => {
      if (!peer.closed && !this.closed) peer.h.onBinary(copy);
    });
    return true;
  }

  canSendBinary(): boolean {
    return this.isOpen;
  }

  async stats(): Promise<PcStats | null> {
    return this.isOpen ? { rtt: 1, route: 'host', bytesIn: 0, bytesOut: 0, localType: 'host', remoteType: 'host' } : null;
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.net.links.delete(this.id);
    const peer = this.peer;
    if (peer && !peer.closed && peer.opened) setTimeout(() => !peer.closed && peer.h.onLost('Datenkanal geschlossen'), 1);
  }

  debugAbort(): void {
    this.close();
  }
}
