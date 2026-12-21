/**
 * Reliable message layer on top of the ordered data channel "r".
 *
 * The channel itself is reliable while it lives, but a session survives reconnects (ICE restart or a brand-new
 * RTCPeerConnection). Therefore every application message carries a per-sender sequence number `n`; the sender
 * keeps messages until they are acknowledged and re-sends the unacknowledged tail after a reconnect; the receiver
 * drops everything it has already delivered. Large messages are split into fragments (interoperable SCTP message
 * size is ~16 KiB).
 *
 * Text frames:
 *   C<ack>|<json>                      control (hello, welcome, reject, ping, pong, bye) — not sequenced, not queued
 *   M<n>,<ack>|<json>                  application message
 *   F<n>,<ack>,<index>,<count>|<part>  fragment of application message n
 * `ack` = highest sequence number the sender of the frame has delivered to its application.
 */

export type Received =
  | { kind: 'control'; json: string }
  | { kind: 'message'; json: string; n: number }
  /** Duplicate, incomplete fragment or malformed frame. */
  | null;

export interface ReliableOptions {
  /** Max UTF-16 code units per frame payload (worst case 3 bytes each in UTF-8). Default 5000. */
  chunkChars?: number;
  /** Max queued (unacknowledged) messages before `overflow` is reported. Default 4000. */
  maxQueued?: number;
  /** Max queued characters. Default 8 000 000. */
  maxQueuedChars?: number;
}

interface Entry {
  n: number;
  json: string;
}

export class ReliableLayer {
  private readonly chunkChars: number;
  private readonly maxQueued: number;
  private readonly maxQueuedChars: number;
  private nextSeq = 1;
  private queue: Entry[] = [];
  private queuedChars = 0;
  /** Highest contiguous sequence delivered from the peer. */
  private delivered = 0;
  private fragN = 0;
  private fragParts: string[] = [];
  private fragCount = 0;
  private fragChars = 0;
  /** Set when the queue limits were exceeded: the session must be terminated (a hole would break ordering). */
  overflow = false;

  constructor(opts: ReliableOptions = {}) {
    this.chunkChars = Math.max(16, opts.chunkChars ?? 5000);
    this.maxQueued = opts.maxQueued ?? 4000;
    this.maxQueuedChars = opts.maxQueuedChars ?? 8_000_000;
  }

  /** Number of messages not yet acknowledged by the peer. */
  get pending(): number {
    return this.queue.length;
  }

  /** Highest sequence number delivered from the peer (the value we acknowledge). */
  get ack(): number {
    return this.delivered;
  }

  /** Forget everything (new partner / new session). */
  reset(): void {
    this.nextSeq = 1;
    this.queue = [];
    this.queuedChars = 0;
    this.delivered = 0;
    this.fragN = 0;
    this.fragParts = [];
    this.fragCount = 0;
    this.fragChars = 0;
    this.overflow = false;
  }

  control(json: string): string {
    return `C${this.delivered}|${json}`;
  }

  /** Queue an application message and return its sequence number. */
  push(json: string): number {
    const n = this.nextSeq++;
    this.queue.push({ n, json });
    this.queuedChars += json.length;
    if (this.queue.length > this.maxQueued || this.queuedChars > this.maxQueuedChars) this.overflow = true;
    return n;
  }

  /** Frames for message `n` (must still be queued). `emit` is called once per frame, in order. */
  framesFor(n: number, emit: (frame: string) => void): void {
    // messages are appended in order → the wanted one is usually the last
    let entry: Entry | undefined;
    for (let i = this.queue.length - 1; i >= 0; i--) {
      if (this.queue[i]!.n === n) {
        entry = this.queue[i];
        break;
      }
    }
    if (entry) this.emitEntry(entry, emit);
  }

  /** Frames for every unacknowledged message (after a reconnect). */
  resend(emit: (frame: string) => void): void {
    for (let i = 0; i < this.queue.length; i++) this.emitEntry(this.queue[i]!, emit);
  }

  private emitEntry(entry: Entry, emit: (frame: string) => void): void {
    const json = entry.json;
    if (json.length <= this.chunkChars) {
      emit(`M${entry.n},${this.delivered}|${json}`);
      return;
    }
    // split without cutting a surrogate pair (a lone surrogate would be replaced when encoded as UTF-8)
    const cuts: number[] = [0];
    let pos = 0;
    while (pos < json.length) {
      let end = Math.min(json.length, pos + this.chunkChars);
      if (end < json.length) {
        const c = json.charCodeAt(end - 1);
        if (c >= 0xd800 && c <= 0xdbff) end--;
      }
      cuts.push(end);
      pos = end;
    }
    const count = cuts.length - 1;
    for (let i = 0; i < count; i++) emit(`F${entry.n},${this.delivered},${i},${count}|${json.slice(cuts[i], cuts[i + 1])}`);
  }

  private applyAck(ack: number): void {
    if (!(ack > 0)) return;
    let drop = 0;
    while (drop < this.queue.length && this.queue[drop]!.n <= ack) {
      this.queuedChars -= this.queue[drop]!.json.length;
      drop++;
    }
    if (drop > 0) this.queue.splice(0, drop);
  }

  /** Process an incoming frame. */
  receive(frame: string): Received {
    const bar = frame.indexOf('|');
    if (bar < 2) return null;
    const type = frame.charCodeAt(0);
    const head = frame.slice(1, bar).split(',');
    const body = frame.slice(bar + 1);
    if (type === 67 /* C */) {
      this.applyAck(Number(head[0]));
      return { kind: 'control', json: body };
    }
    const n = Number(head[0]);
    if (!Number.isInteger(n) || n < 1) return null;
    this.applyAck(Number(head[1]));
    if (type === 77 /* M */) {
      if (n !== this.delivered + 1) return null; // duplicate (or impossible gap on an ordered channel)
      this.delivered = n;
      this.fragN = 0;
      return { kind: 'message', json: body, n };
    }
    if (type === 70 /* F */) {
      const index = Number(head[2]);
      const count = Number(head[3]);
      if (n !== this.delivered + 1 || !Number.isInteger(index) || !Number.isInteger(count) || count < 1 || count > 100000) return null;
      if (index === 0) {
        this.fragN = n;
        this.fragParts = [];
        this.fragCount = count;
        this.fragChars = 0;
      }
      // a reconnect may interrupt a fragment train: it is re-sent from index 0
      if (this.fragN !== n || index !== this.fragParts.length || count !== this.fragCount) return null;
      this.fragChars += body.length;
      if (this.fragChars > this.maxQueuedChars) {
        // no honest sender produces a message larger than its own queue limit: refuse to buffer without bound
        this.fragParts = [];
        this.fragN = 0;
        this.fragChars = 0;
        return null;
      }
      this.fragParts.push(body);
      if (this.fragParts.length < count) return null;
      const json = this.fragParts.join('');
      this.fragParts = [];
      this.fragN = 0;
      this.delivered = n;
      return { kind: 'message', json, n };
    }
    return null;
  }
}
