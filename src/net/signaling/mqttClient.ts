/**
 * Small MQTT 3.1.1 client over WebSocket (sub-protocol "mqtt"): clean session, QoS 0, retained publishes,
 * keep-alive pings and automatic reconnect with back-off. One instance talks to one broker.
 */
import { toArrayBuffer } from '../util/bytes';
import {
  MqttParser,
  encodeConnect,
  encodeDisconnect,
  encodePingReq,
  encodePubAck,
  encodePublish,
  encodeSubscribe,
  type ConnectOptions,
} from './mqttPacket';

export type MqttState = 'idle' | 'connecting' | 'up' | 'down' | 'closed';

export interface MqttClientOptions {
  url: string;
  /** Keep-alive announced to the broker in seconds (default 60). */
  keepAliveSec?: number;
  /** Max time from socket creation to CONNACK (default 6000 ms). */
  connectTimeoutMs?: number;
  /** Max time from SUBSCRIBE to SUBACK (default 5000 ms). */
  subackTimeoutMs?: number;
  will?: ConnectOptions['will'];
  /** Reconnect automatically after failures (default true). */
  reconnect?: boolean;
  /** Injected for tests / non-browser environments. Defaults to the global WebSocket. */
  WebSocketCtor?: typeof WebSocket;
}

const CONNACK_REASONS: Record<number, string> = {
  1: 'unacceptable protocol version',
  2: 'client id rejected',
  3: 'server unavailable',
  4: 'bad user name or password',
  5: 'not authorized',
};

const ID_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';

export function randomClientId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let out = 'rde';
  for (let i = 0; i < bytes.length; i++) out += ID_CHARS[bytes[i]! % ID_CHARS.length]!;
  return out; // 19 chars, within the 23 char limit every 3.1.1 broker must accept
}

/** A SUBSCRIBE that is not acknowledged within this time is treated as failed. */
const SUBACK_TIMEOUT_MS = 5000;

interface PendingSub {
  resolve(): void;
  reject(err: Error): void;
}

export class MqttClient {
  readonly url: string;
  /** Called after every successful CONNACK (initial connect and reconnects). Subscriptions must be renewed here. */
  onUp: (() => void) | null = null;
  /** Called when a connection attempt fails or an established connection is lost. */
  onDown: ((reason: string) => void) | null = null;
  onMessage: ((topic: string, payload: Uint8Array, retain: boolean) => void) | null = null;

  private readonly opts: Required<Pick<MqttClientOptions, 'keepAliveSec' | 'connectTimeoutMs' | 'reconnect'>> & MqttClientOptions;
  private ws: WebSocket | null = null;
  private _state: MqttState = 'idle';
  private readonly parser = new MqttParser();
  private nextPacketId = 1;
  private readonly pendingSubs = new Map<number, PendingSub>();
  private connectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private kickTimer: ReturnType<typeof setTimeout> | null = null;
  private attempts = 0;
  private lastRx = 0;
  private lastPong = 0;
  /**
   * One client id for the whole life of this object, also across reconnects. A broker that still believes the
   * previous socket is alive (it died silently: frozen page, network change) then takes the session over at
   * CONNECT time and settles the old connection's will BEFORE anything the new connection publishes. With a
   * fresh id per socket the old will would fire up to 1.5 keep-alive periods later and wipe whatever the new
   * connection has published as retained message in the meantime (the lobby presence).
   */
  readonly clientId = randomClientId();
  /** Number of successful connects (diagnostics). */
  connects = 0;
  lastError = '';

  constructor(opts: MqttClientOptions) {
    this.url = opts.url;
    this.opts = { keepAliveSec: 60, connectTimeoutMs: 6000, reconnect: true, ...opts };
  }

  get state(): MqttState {
    return this._state;
  }

  /** Begin connecting (idempotent). Progress is reported through onUp / onDown. */
  start(): void {
    if (this._state !== 'idle') return;
    this.openSocket();
  }

  private openSocket(): void {
    if (this._state === 'closed') return;
    this._state = 'connecting';
    this.parser.reset();
    const Ctor = this.opts.WebSocketCtor ?? globalThis.WebSocket;
    if (typeof Ctor !== 'function') {
      this.fail('WebSocket is not available');
      return;
    }
    let ws: WebSocket;
    try {
      ws = new Ctor(this.url, 'mqtt');
    } catch (err) {
      this.fail(err instanceof Error ? err.message : 'WebSocket constructor failed');
      return;
    }
    ws.binaryType = 'arraybuffer';
    this.ws = ws;
    this.connectTimer = setTimeout(() => {
      if (this.ws === ws && this._state === 'connecting') this.drop(ws, 'connect timeout');
    }, this.opts.connectTimeoutMs);

    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.sendRaw(encodeConnect({ clientId: this.clientId, keepAlive: this.opts.keepAliveSec, will: this.opts.will }));
    };
    ws.onmessage = (ev: MessageEvent) => {
      if (this.ws !== ws) return;
      const data: unknown = ev.data;
      if (!(data instanceof ArrayBuffer)) return; // text frames are not MQTT
      this.lastRx = Date.now();
      try {
        const packets = this.parser.push(new Uint8Array(data));
        for (const p of packets) {
          switch (p.type) {
            case 'connack':
              if (p.returnCode !== 0) {
                this.drop(ws, `CONNACK ${p.returnCode}: ${CONNACK_REASONS[p.returnCode] ?? 'refused'}`);
                return;
              }
              this.handleUp();
              break;
            case 'publish':
              if (p.qos === 1) this.sendRaw(encodePubAck(p.packetId));
              this.onMessage?.(p.topic, p.payload, p.retain);
              break;
            case 'suback': {
              const pend = this.pendingSubs.get(p.packetId);
              if (pend) {
                this.pendingSubs.delete(p.packetId);
                if (p.granted.some((g) => g === 0x80)) pend.reject(new Error('subscription refused by broker'));
                else {
                  this.attempts = 0; // only a usable connection resets the back-off, not a mere CONNACK
                  pend.resolve();
                }
              }
              break;
            }
            case 'pingresp':
              this.lastPong = Date.now();
              break;
            default:
              break; // everything else only refreshes lastRx
          }
        }
      } catch (err) {
        this.drop(ws, err instanceof Error ? err.message : 'protocol error');
      }
    };
    ws.onerror = () => {
      if (this.ws === ws) this.lastError = 'socket error';
    };
    ws.onclose = (ev: CloseEvent) => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.fail(this.lastError && this.lastError !== 'socket error' ? this.lastError : `socket closed (${ev.code}${ev.reason ? ' ' + ev.reason : ''})`);
    };
  }

  private handleUp(): void {
    if (this.connectTimer) clearTimeout(this.connectTimer);
    this.connectTimer = null;
    this._state = 'up';
    this.connects++;
    this.lastError = '';
    this.lastRx = Date.now();
    if (this.pingTimer) clearInterval(this.pingTimer);
    const keepMs = this.opts.keepAliveSec * 1000;
    this.pingTimer = setInterval(
      () => {
        const ws = this.ws;
        if (!ws || this._state !== 'up') return;
        // no traffic (not even PINGRESP) for a whole keep-alive period: the connection is dead
        if (Date.now() - this.lastRx > keepMs * 1.2) {
          this.drop(ws, 'keep-alive timeout');
          return;
        }
        this.sendRaw(encodePingReq());
      },
      Math.max(1000, keepMs * 0.4),
    );
    this.onUp?.();
  }

  /** Close a socket because of an error; onclose → fail() schedules the retry. */
  private drop(ws: WebSocket, reason: string): void {
    this.lastError = reason;
    try {
      ws.close();
    } catch {
      // ignore
    }
    // Some implementations delay onclose for a dead peer: make progress right away.
    if (this.ws === ws) {
      this.ws = null;
      ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
      this.fail(reason);
    }
  }

  /**
   * Check the connection right now. A WebSocket can be dead without any event (the page was frozen in the
   * background, the phone changed networks): `send` still "works" and the keep-alive would need more than a
   * minute to notice. A PINGREQ must be answered within `timeoutMs`, otherwise the socket is dropped and
   * re-opened. Only the PINGRESP counts: messages that were received before the page froze may still be waiting
   * in the socket's buffer and are handed over now, although the connection is long gone. While waiting for a retry the back-off is skipped.
   */
  kick(timeoutMs = 2500): void {
    if (this._state === 'down') {
      if (!this.retryTimer) return;
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
      this.attempts = 0;
      this.openSocket();
      return;
    }
    const ws = this.ws;
    if (this._state !== 'up' || !ws || this.kickTimer) return;
    const sentAt = Date.now();
    if (!this.sendRaw(encodePingReq())) {
      this.drop(ws, 'send failed');
      return;
    }
    this.kickTimer = setTimeout(() => {
      this.kickTimer = null;
      if (this.ws === ws && this._state === 'up' && this.lastPong < sentAt) this.drop(ws, 'no answer to ping');
    }, timeoutMs);
  }

  private fail(reason: string): void {
    if (this.connectTimer) clearTimeout(this.connectTimer);
    this.connectTimer = null;
    if (this.kickTimer) clearTimeout(this.kickTimer);
    this.kickTimer = null;
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = null;
    for (const p of this.pendingSubs.values()) p.reject(new Error('connection lost'));
    this.pendingSubs.clear();
    if (this._state === 'closed') return;
    this._state = 'down';
    this.lastError = reason;
    this.onDown?.(reason);
    if (this._state !== 'down') return; // closed inside the callback
    if (!this.opts.reconnect) return;
    const delay = Math.min(15000, 1000 * 2 ** Math.min(this.attempts, 4));
    this.attempts++;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      if (this._state === 'down') this.openSocket();
    }, delay);
  }

  private sendRaw(bytes: Uint8Array): boolean {
    const ws = this.ws;
    if (!ws || ws.readyState !== 1 /* OPEN */) return false;
    try {
      ws.send(toArrayBuffer(bytes));
      return true;
    } catch {
      return false;
    }
  }

  /** The connection is up but unusable (subscription refused / unanswered): replace it, with back-off. */
  restart(reason: string): void {
    if (this._state === 'up' && this.ws) this.drop(this.ws, reason);
  }

  /** Subscribe (QoS 0). Resolves on SUBACK; rejects when it is refused, not answered in time or the connection drops. */
  subscribe(topics: string[]): Promise<void> {
    if (this._state !== 'up') return Promise.reject(new Error('not connected'));
    const id = this.nextPacketId;
    this.nextPacketId = id >= 65535 ? 1 : id + 1;
    return new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pendingSubs.delete(id)) reject(new Error('no answer to SUBSCRIBE'));
      }, this.opts.subackTimeoutMs ?? SUBACK_TIMEOUT_MS);
      this.pendingSubs.set(id, {
        resolve: () => {
          clearTimeout(timer);
          resolve();
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });
      if (!this.sendRaw(encodeSubscribe(id, topics))) {
        clearTimeout(timer);
        this.pendingSubs.delete(id);
        reject(new Error('send failed'));
      }
    });
  }

  /** Publish with QoS 0. Returns false when the broker is currently not connected. */
  publish(topic: string, payload: Uint8Array, retain = false): boolean {
    if (this._state !== 'up') return false;
    return this.sendRaw(encodePublish(topic, payload, retain));
  }

  /**
   * Close for good. `farewell` runs first while the connection is still usable (e.g. to clear a retained
   * presence); then DISCONNECT is sent so the broker does not publish the will.
   */
  close(farewell?: (client: MqttClient) => void): void {
    if (this._state === 'closed') return;
    if (this._state === 'up' && farewell) {
      try {
        farewell(this);
      } catch {
        // ignore
      }
    }
    const wasUp = this._state === 'up';
    this._state = 'closed';
    if (this.connectTimer) clearTimeout(this.connectTimer);
    if (this.pingTimer) clearInterval(this.pingTimer);
    if (this.retryTimer) clearTimeout(this.retryTimer);
    if (this.kickTimer) clearTimeout(this.kickTimer);
    this.connectTimer = this.pingTimer = this.retryTimer = this.kickTimer = null;
    for (const p of this.pendingSubs.values()) p.reject(new Error('closed'));
    this.pendingSubs.clear();
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      if (wasUp && ws.readyState === 1) {
        try {
          ws.send(toArrayBuffer(encodeDisconnect()));
        } catch {
          // ignore
        }
      }
      ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
      try {
        ws.close(1000);
      } catch {
        // ignore
      }
    }
  }
}
