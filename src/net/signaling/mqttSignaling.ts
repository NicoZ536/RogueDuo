/**
 * Signaling over public MQTT brokers (WSS). No account, no own server:
 *
 *   <prefix>/<rid>/p   retained presence {"v":1,"exp":<unix ms>}  (host; cleared on close and by the MQTT will)
 *   <prefix>/<rid>/c   client → host   (sealed SignalMsg)
 *   <prefix>/<rid>/h   host → client   (sealed SignalMsg)
 *
 * rid = first 24 hex chars of SHA-256('rde1:' + code). All configured brokers are contacted in parallel; every
 * broker that answers is used, each message is published on all of them and de-duplicated by its IV.
 */
import type { Unsubscribe } from '../../shared/emitter';
import type { SignalMsg } from '../api';
import type { NetTuning } from '../config';
import { KEY_CODE, KEY_SECRET, deriveRoomKeys, open as openSealed, seal, sealedId, type KeyId, type RoomKeys } from '../crypto';
import { LobbyFailure } from '../errors';
import { fromUtf8, utf8 } from '../util/bytes';
import { MqttClient } from './mqttClient';
import { isSignalMsg, peerBase, type SignalMeta, type SignalStatus, type SignalingEx } from './types';

export interface MqttSignalingOptions {
  brokers: string[];
  topicPrefix: string;
  /** Lobby secret from the ticket (absent for typed-code joins). */
  secret?: string;
  /** Host: lobby expiry (unix ms) advertised in the presence message. */
  expires?: number;
  tuning: NetTuning;
  WebSocketCtor?: typeof WebSocket;
}

interface Broker {
  client: MqttClient;
  host: string;
  /** Subscribed and usable. */
  ready: boolean;
  /** First connection attempt concluded (either way). */
  settled: boolean;
  error: string;
  /** Host: pending re-publication of a presence that was wiped on this broker. */
  healTimer: ReturnType<typeof setTimeout> | null;
}

function hostOf(url: string): string {
  const m = /^wss?:\/\/([^/:]+)/i.exec(url);
  return m ? m[1]! : url;
}

const EMPTY = new Uint8Array(0);
/** Host: delay before a wiped presence is published again (also limits the rate if something keeps wiping it). */
const PRESENCE_HEAL_MS = 250;

function reportFault(what: string, err: unknown): void {
  if (typeof console !== 'undefined') console.error(`[net] ${what} failed`, err);
}

export class MqttSignaling implements SignalingEx {
  readonly kind = 'mqtt' as const;
  remoteExpiry = 0;

  private role: 'host' | 'client' = 'host';
  private keys: RoomKeys | null = null;
  private topicPresence = '';
  private topicIn = '';
  private topicOut = '';
  private brokers: Broker[] = [];
  private closed = false;
  private opened = false;
  private expires: number;
  private status: SignalStatus = 'connecting';
  private readonly msgListeners = new Set<(msg: SignalMsg, meta: SignalMeta) => void>();
  private readonly statusListeners = new Set<(status: SignalStatus, detail?: string) => void>();
  private readonly seen = new Set<string>();
  private readonly seenOrder: string[] = [];
  /** Host: which key each peer used, so replies are sealed with the same one. */
  private readonly peerKeys = new Map<string, KeyId>();
  private outbox: { bytes: Uint8Array; at: number }[] = [];
  private txChain: Promise<void> = Promise.resolve();
  private rxChain: Promise<void> = Promise.resolve();
  private lastReadyAt = 0;
  private presenceSeen = false;
  private presenceCleared = false;
  private tornDown = false;

  constructor(private readonly opts: MqttSignalingOptions) {
    this.expires = opts.expires ?? 0;
  }

  async open(room: string, role: 'host' | 'client'): Promise<void> {
    this.role = role;
    const hasSecret = !!this.opts.secret;
    try {
      this.keys = await deriveRoomKeys(
        room,
        this.opts.secret,
        { secret: hasSecret, code: role === 'host' || !hasSecret },
        this.opts.tuning.pbkdf2Iterations,
      );
    } catch (err) {
      throw new LobbyFailure('unknown', err instanceof Error ? err.message : 'key derivation failed');
    }
    if (this.closed) throw new LobbyFailure('unknown', 'closed');
    const base = `${this.opts.topicPrefix}/${this.keys.topicId}`;
    this.topicPresence = `${base}/p`;
    this.topicIn = role === 'host' ? `${base}/c` : `${base}/h`;
    this.topicOut = role === 'host' ? `${base}/h` : `${base}/c`;

    if (this.opts.brokers.length === 0) throw new LobbyFailure('signaling_unreachable', 'Keine MQTT-Broker konfiguriert.');
    this.setStatus('connecting');
    for (const url of this.opts.brokers) this.addBroker(url);

    const started = Date.now();
    await new Promise<void>((resolve, reject) => {
      const finish = (err?: LobbyFailure): void => {
        clearInterval(timer);
        if (err) {
          this.close();
          reject(err);
        } else {
          this.opened = true;
          resolve();
        }
      };
      const check = (): void => {
        if (this.closed) return finish(new LobbyFailure('unknown', 'closed'));
        const now = Date.now();
        const ready = this.brokers.filter((b) => b.ready).length;
        const allSettled = this.brokers.every((b) => b.settled);
        const timedOut = now - started >= this.opts.tuning.signalOpenMs;
        if (ready === 0) {
          if (allSettled || timedOut) finish(new LobbyFailure('signaling_unreachable', this.failureDetail()));
          return;
        }
        if (role === 'host') return finish();
        // client: wait for the host's retained presence
        if (this.presenceSeen && this.remoteExpiry > 0) {
          if (this.remoteExpiry + this.opts.tuning.clockSkewMs < now) finish(new LobbyFailure('expired'));
          else finish();
          return;
        }
        const waited = now - this.lastReadyAt >= this.opts.tuning.presenceWaitMs;
        if (waited && (allSettled || timedOut)) {
          finish(new LobbyFailure('invalid_code', `Kein Lobby-Eintrag auf ${ready} erreichbaren Broker(n) gefunden.`));
        }
      };
      const timer = setInterval(check, 50);
      check();
    });
  }

  private failureDetail(): string {
    return this.brokers.map((b) => `${b.host}: ${b.error || 'keine Antwort'}`).join('; ');
  }

  private addBroker(url: string): void {
    const will = this.role === 'host' ? { topic: this.topicPresence, payload: EMPTY, retain: true } : undefined;
    const client = new MqttClient({ url, will, WebSocketCtor: this.opts.WebSocketCtor, connectTimeoutMs: Math.min(6000, this.opts.tuning.signalOpenMs) });
    const broker: Broker = { client, host: hostOf(url), ready: false, settled: false, error: '', healTimer: null };
    this.brokers.push(broker);
    client.onUp = () => {
      // the host watches its own presence as well, see handlePresence
      const topics = [this.topicIn, this.topicPresence];
      client.subscribe(topics).then(
        () => {
          if (this.closed) return;
          broker.ready = true;
          broker.settled = true;
          broker.error = '';
          this.lastReadyAt = Date.now();
          if (this.role === 'host') this.publishPresence(broker);
          this.flushOutbox();
          this.refreshStatus();
        },
        (err: Error) => {
          broker.error = err.message;
          broker.settled = true;
          // connected but deaf: without a subscription this broker is useless → reconnect and try again
          if (!this.closed) client.restart(err.message);
          this.refreshStatus();
        },
      );
    };
    client.onDown = (reason) => {
      broker.ready = false;
      broker.settled = true;
      broker.error = reason;
      this.refreshStatus();
    };
    client.onMessage = (topic, payload) => {
      if (this.closed) return;
      if (topic === this.topicPresence) this.handlePresence(payload, broker);
      else if (topic === this.topicIn) this.handleSealed(payload);
    };
    client.start();
  }

  private publishPresence(broker: Broker): void {
    broker.client.publish(this.topicPresence, utf8(JSON.stringify({ v: 1, exp: this.expires })), true);
  }

  private handlePresence(payload: Uint8Array, broker: Broker): void {
    if (this.role === 'host') {
      // Our retained presence was wiped although this lobby is open: the will of an earlier connection of ours
      // that the broker noticed late (the socket died silently while the page was frozen), or a broker that lost
      // its retained messages. Without the presence nobody can join ("invalid code") → publish it again.
      if (payload.length === 0 && !this.closed && !broker.healTimer) {
        broker.healTimer = setTimeout(() => {
          broker.healTimer = null;
          if (!this.closed && broker.ready) this.publishPresence(broker);
        }, PRESENCE_HEAL_MS);
      }
      return;
    }
    if (payload.length === 0) {
      this.presenceCleared = true;
      return;
    }
    try {
      const p = JSON.parse(fromUtf8(payload)) as { exp?: unknown };
      if (typeof p.exp === 'number' && Number.isFinite(p.exp)) {
        // several brokers may still hold different values: the newest expiry wins
        if (p.exp > this.remoteExpiry) this.remoteExpiry = p.exp;
        this.presenceSeen = true;
      }
    } catch {
      // not ours
    }
  }

  private handleSealed(payload: Uint8Array): void {
    if (payload.length < 29) return;
    const id = sealedId(payload);
    if (this.seen.has(id)) return; // same message relayed by another broker
    this.seen.add(id);
    this.seenOrder.push(id);
    if (this.seenOrder.length > 512) this.seen.delete(this.seenOrder.shift()!);
    const keys = this.keys;
    if (!keys) return;
    // decrypt strictly in arrival order
    this.rxChain = this.rxChain
      .then(async () => {
        const opened = await openSealed(keys, payload);
        if (!opened || this.closed) return;
        let msg: unknown;
        try {
          msg = JSON.parse(fromUtf8(opened.plain));
        } catch {
          return;
        }
        if (!isSignalMsg(msg)) return;
        if (this.role === 'host') {
          // A peer that proved knowledge of the secret never falls back to the weaker code-only key: whoever
          // guessed the 6 character code must not be able to speak in its name.
          const base = peerBase(msg.peer);
          if (opened.keyId === KEY_CODE && this.peerKeys.get(base) === KEY_SECRET) return;
          this.peerKeys.set(base, opened.keyId);
        }
        const meta: SignalMeta = { verified: opened.keyId === KEY_SECRET };
        for (const fn of Array.from(this.msgListeners)) fn(msg, meta);
      })
      // one bad message must not poison the chain: a rejected promise would swallow every later message
      .catch((err: unknown) => reportFault('incoming signaling message', err));
  }

  send(msg: SignalMsg): void {
    const keys = this.keys;
    if (this.closed || !keys) return;
    let keyId: KeyId;
    if (this.role === 'client') keyId = keys.secretKey ? KEY_SECRET : KEY_CODE;
    else keyId = this.peerKeys.get(peerBase(msg.peer)) ?? (keys.secretKey ? KEY_SECRET : KEY_CODE);
    const key = keyId === KEY_SECRET ? keys.secretKey : keys.codeKey;
    if (!key) return;
    const plain = utf8(JSON.stringify(msg));
    this.txChain = this.txChain
      .then(async () => {
        const bytes = await seal(key, keyId, plain);
        if (this.tornDown) return;
        if (!this.publishAll(bytes)) {
          this.outbox.push({ bytes, at: Date.now() });
          if (this.outbox.length > 32) this.outbox.shift();
        }
      })
      .catch((err: unknown) => reportFault('outgoing signaling message', err));
  }

  private publishAll(bytes: Uint8Array): boolean {
    let sent = false;
    for (const b of this.brokers) if (b.ready && b.client.publish(this.topicOut, bytes)) sent = true;
    return sent;
  }

  private flushOutbox(): void {
    if (this.outbox.length === 0) return;
    const now = Date.now();
    const pending = this.outbox.filter((o) => now - o.at < 15000);
    this.outbox = [];
    for (const o of pending) if (!this.publishAll(o.bytes)) this.outbox.push(o);
  }

  /** See SignalingEx.nudge: verify every broker connection now (dead sockets are replaced, back-off is skipped). */
  nudge(): void {
    if (this.closed) return;
    for (const b of this.brokers) b.client.kick();
  }

  setExpiry(expires: number): void {
    this.expires = expires;
    if (this.role !== 'host') return;
    for (const b of this.brokers) if (b.ready) this.publishPresence(b);
  }

  onMessage(fn: (msg: SignalMsg, meta: SignalMeta) => void): Unsubscribe {
    this.msgListeners.add(fn);
    return () => this.msgListeners.delete(fn);
  }

  onStatus(fn: (status: SignalStatus, detail?: string) => void): Unsubscribe {
    this.statusListeners.add(fn);
    return () => this.statusListeners.delete(fn);
  }

  private setStatus(status: SignalStatus, detail?: string): void {
    if (status === this.status && status !== 'error') return;
    this.status = status;
    for (const fn of Array.from(this.statusListeners)) fn(status, detail);
  }

  private refreshStatus(): void {
    if (this.closed) return;
    const ready = this.brokers.filter((b) => b.ready).length;
    if (ready > 0) this.setStatus('open', this.describe());
    else if (this.brokers.some((b) => b.client.state === 'connecting' && !b.settled)) this.setStatus('connecting');
    else if (this.status !== 'error') this.setStatus('error', this.failureDetail());
  }

  /** Number of brokers currently usable. */
  get readyCount(): number {
    return this.brokers.filter((b) => b.ready).length;
  }

  /** True once the host's retained presence was removed (lobby closed) — diagnostics only. */
  get hostGone(): boolean {
    return this.presenceCleared;
  }

  describe(): string {
    const ready = this.brokers.filter((b) => b.ready);
    const names = ready.map((b) => b.host).join(', ');
    return `MQTT – ${ready.length} von ${this.brokers.length} Brokern verbunden${names ? ` (${names})` : ''}`;
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.status = 'closed';
    for (const fn of Array.from(this.statusListeners)) fn('closed');
    this.msgListeners.clear();
    this.statusListeners.clear();
    for (const b of this.brokers) {
      if (b.healTimer) clearTimeout(b.healTimer);
      b.healTimer = null;
    }
    // let already queued messages (e.g. the final 'bye') leave before the sockets are closed
    const teardown = (): void => {
      this.tornDown = true;
      const clearPresence = this.role === 'host' && this.opened;
      for (const b of this.brokers) {
        b.ready = false;
        b.client.onUp = b.client.onDown = b.client.onMessage = null;
        b.client.close(clearPresence ? (c) => c.publish(this.topicPresence, EMPTY, true) : undefined);
      }
      this.outbox = [];
    };
    this.txChain.then(teardown, teardown);
  }
}
