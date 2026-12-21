/**
 * TEST DOUBLE for signaling: an in-memory wire between one host and one client endpoint with full control over
 * what happens to every message — pass, drop, hold back for later (re-ordering), duplicate, or inject forged /
 * stale messages. Lets the session state machines be attacked with exactly the orderings a slow, unordered
 * rendezvous service (several MQTT brokers in parallel) can produce.
 *
 * Only used by tests; production signaling is MqttSignaling / the manual QR exchange.
 */
import type { Unsubscribe } from '../../../src/shared/emitter';
import type { SignalMsg } from '../../../src/net/api';
import type { SignalMeta, SignalStatus, SignalingEx } from '../../../src/net/signaling/types';

export type Side = 'host' | 'client';
export type Verdict = 'pass' | 'drop' | 'hold';

export interface WireEntry {
  from: Side;
  msg: SignalMsg;
  verdict: Verdict;
}

export class Wire {
  readonly host = new WireEnd(this, 'host');
  readonly client = new WireEnd(this, 'client');
  /** Decides the fate of every message sent by a session. */
  rule: (from: Side, msg: SignalMsg) => Verdict = () => 'pass';
  /** Whether client messages count as "sent with the lobby secret". */
  verified = true;
  /** Everything the sessions sent, in order. */
  readonly log: WireEntry[] = [];
  readonly held: WireEntry[] = [];

  route(from: Side, msg: SignalMsg): void {
    const verdict = this.rule(from, msg);
    const entry: WireEntry = { from, msg, verdict };
    this.log.push(entry);
    if (verdict === 'hold') this.held.push(entry);
    else if (verdict === 'pass') this.deliver(from === 'host' ? 'client' : 'host', msg);
  }

  /** Deliver a message to one side as if the other had sent it (asynchronously, like a real transport). */
  deliver(to: Side, msg: SignalMsg, verified = this.verified): void {
    const end = to === 'host' ? this.host : this.client;
    const copy = JSON.parse(JSON.stringify(msg)) as SignalMsg;
    setTimeout(() => end.receive(copy, { verified }), 0);
  }

  /** Release held messages (all, or those matching `pick`) in their original order. */
  release(pick: (e: WireEntry) => boolean = () => true): number {
    let n = 0;
    for (let i = 0; i < this.held.length; ) {
      const e = this.held[i]!;
      if (pick(e)) {
        this.held.splice(i, 1);
        this.deliver(e.from === 'host' ? 'client' : 'host', e.msg);
        n++;
      } else i++;
    }
    return n;
  }

  sent(from: Side, kind: SignalMsg['s']): SignalMsg[] {
    return this.log.filter((e) => e.from === from && e.msg.s === kind).map((e) => e.msg);
  }
}

export class WireEnd implements SignalingEx {
  readonly kind = 'local' as const;
  remoteExpiry = 0;
  nudges = 0;
  expiry = 0;
  closed = false;
  private readonly listeners = new Set<(msg: SignalMsg, meta: SignalMeta) => void>();
  private readonly statusListeners = new Set<(status: SignalStatus, detail?: string) => void>();

  constructor(
    private readonly wire: Wire,
    private readonly side: Side,
  ) {}

  open(): Promise<void> {
    return Promise.resolve();
  }

  send(msg: SignalMsg): void {
    if (!this.closed) this.wire.route(this.side, msg);
  }

  receive(msg: SignalMsg, meta: SignalMeta): void {
    if (this.closed) return;
    for (const fn of Array.from(this.listeners)) fn(msg, meta);
  }

  onMessage(fn: (msg: SignalMsg, meta: SignalMeta) => void): Unsubscribe {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  onStatus(fn: (status: SignalStatus, detail?: string) => void): Unsubscribe {
    this.statusListeners.add(fn);
    return () => this.statusListeners.delete(fn);
  }

  setExpiry(expires: number): void {
    this.expiry = expires;
  }

  nudge(): void {
    this.nudges++;
  }

  describe(): string {
    return 'Test-Draht';
  }

  close(): void {
    this.closed = true;
    this.listeners.clear();
    this.statusListeners.clear();
  }
}
