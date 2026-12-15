/**
 * Minimal MQTT 3.1.1 packet codec (only what signaling needs): CONNECT (clean session, optional will),
 * CONNACK, PUBLISH (QoS 0 out; QoS 0/1 in), PUBACK, SUBSCRIBE/SUBACK, UNSUBSCRIBE/UNSUBACK, PINGREQ/PINGRESP,
 * DISCONNECT. Spec: http://docs.oasis-open.org/mqtt/mqtt/v3.1.1/os/mqtt-v3.1.1-os.html
 */
import { fromUtf8, utf8 } from '../util/bytes';

export const PacketType = {
  CONNECT: 1,
  CONNACK: 2,
  PUBLISH: 3,
  PUBACK: 4,
  SUBSCRIBE: 8,
  SUBACK: 9,
  UNSUBSCRIBE: 10,
  UNSUBACK: 11,
  PINGREQ: 12,
  PINGRESP: 13,
  DISCONNECT: 14,
} as const;

export type MqttPacket =
  | { type: 'connack'; sessionPresent: boolean; returnCode: number }
  | { type: 'publish'; topic: string; payload: Uint8Array; retain: boolean; qos: number; dup: boolean; packetId: number }
  | { type: 'puback'; packetId: number }
  | { type: 'suback'; packetId: number; granted: number[] }
  | { type: 'unsuback'; packetId: number }
  | { type: 'pingreq' }
  | { type: 'pingresp' }
  | { type: 'disconnect' }
  | { type: 'unknown'; code: number };

export interface ConnectOptions {
  clientId: string;
  /** Seconds. */
  keepAlive: number;
  /** Last will: published by the broker when the connection dies without DISCONNECT. */
  will?: { topic: string; payload: Uint8Array; retain: boolean };
  username?: string;
  password?: string;
}

/** Variable length "remaining length" (1–4 bytes). */
export function encodeRemainingLength(len: number): number[] {
  if (len < 0 || len > 268435455) throw new Error('mqtt: remaining length out of range');
  const out: number[] = [];
  do {
    let b = len % 128;
    len = Math.floor(len / 128);
    if (len > 0) b |= 0x80;
    out.push(b);
  } while (len > 0);
  return out;
}

function str(text: string): Uint8Array {
  const body = utf8(text);
  if (body.length > 65535) throw new Error('mqtt: string too long');
  const out = new Uint8Array(body.length + 2);
  out[0] = body.length >> 8;
  out[1] = body.length & 0xff;
  out.set(body, 2);
  return out;
}

function bin(body: Uint8Array): Uint8Array {
  const out = new Uint8Array(body.length + 2);
  out[0] = body.length >> 8;
  out[1] = body.length & 0xff;
  out.set(body, 2);
  return out;
}

function packet(firstByte: number, parts: Uint8Array[]): Uint8Array {
  let len = 0;
  for (const p of parts) len += p.length;
  const rl = encodeRemainingLength(len);
  const out = new Uint8Array(1 + rl.length + len);
  out[0] = firstByte;
  out.set(rl, 1);
  let o = 1 + rl.length;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

export function encodeConnect(opts: ConnectOptions): Uint8Array {
  let flags = 0x02; // clean session
  const payload: Uint8Array[] = [str(opts.clientId)];
  if (opts.will) {
    flags |= 0x04; // will flag, QoS 0
    if (opts.will.retain) flags |= 0x20;
    payload.push(str(opts.will.topic), bin(opts.will.payload));
  }
  if (opts.username !== undefined) {
    flags |= 0x80;
    payload.push(str(opts.username));
  }
  if (opts.password !== undefined) {
    flags |= 0x40;
    payload.push(str(opts.password));
  }
  const ka = Math.max(0, Math.min(65535, Math.round(opts.keepAlive)));
  const head = new Uint8Array([0, 4, 0x4d, 0x51, 0x54, 0x54, 4 /* protocol level 3.1.1 */, flags, ka >> 8, ka & 0xff]);
  return packet(PacketType.CONNECT << 4, [head, ...payload]);
}

/** QoS 0 publish. An empty retained payload clears the retained message on the broker. */
export function encodePublish(topic: string, payload: Uint8Array, retain = false): Uint8Array {
  return packet((PacketType.PUBLISH << 4) | (retain ? 1 : 0), [str(topic), payload]);
}

export function encodePubAck(packetId: number): Uint8Array {
  return new Uint8Array([PacketType.PUBACK << 4, 2, packetId >> 8, packetId & 0xff]);
}

/** Subscribe with QoS 0 for every topic filter. */
export function encodeSubscribe(packetId: number, topics: string[]): Uint8Array {
  const parts: Uint8Array[] = [new Uint8Array([packetId >> 8, packetId & 0xff])];
  for (const t of topics) parts.push(str(t), new Uint8Array([0]));
  return packet((PacketType.SUBSCRIBE << 4) | 0x02, parts);
}

export function encodeUnsubscribe(packetId: number, topics: string[]): Uint8Array {
  const parts: Uint8Array[] = [new Uint8Array([packetId >> 8, packetId & 0xff])];
  for (const t of topics) parts.push(str(t));
  return packet((PacketType.UNSUBSCRIBE << 4) | 0x02, parts);
}

export function encodePingReq(): Uint8Array {
  return new Uint8Array([PacketType.PINGREQ << 4, 0]);
}

export function encodeDisconnect(): Uint8Array {
  return new Uint8Array([PacketType.DISCONNECT << 4, 0]);
}

function decodeBody(first: number, body: Uint8Array): MqttPacket {
  const type = first >> 4;
  switch (type) {
    case PacketType.CONNACK:
      if (body.length < 2) throw new Error('mqtt: malformed CONNACK');
      return { type: 'connack', sessionPresent: (body[0]! & 1) === 1, returnCode: body[1]! };
    case PacketType.PUBLISH: {
      const qos = (first >> 1) & 3;
      if (body.length < 2) throw new Error('mqtt: malformed PUBLISH');
      const tl = (body[0]! << 8) | body[1]!;
      let o = 2 + tl;
      if (o > body.length) throw new Error('mqtt: malformed PUBLISH topic');
      const topic = fromUtf8(body.subarray(2, o));
      let packetId = 0;
      if (qos > 0) {
        if (o + 2 > body.length) throw new Error('mqtt: malformed PUBLISH id');
        packetId = (body[o]! << 8) | body[o + 1]!;
        o += 2;
      }
      // copy: the parser's buffer is reused
      return { type: 'publish', topic, payload: body.slice(o), retain: (first & 1) === 1, qos, dup: (first & 8) !== 0, packetId };
    }
    case PacketType.PUBACK:
      return { type: 'puback', packetId: ((body[0] ?? 0) << 8) | (body[1] ?? 0) };
    case PacketType.SUBACK: {
      if (body.length < 2) throw new Error('mqtt: malformed SUBACK');
      const granted: number[] = [];
      for (let i = 2; i < body.length; i++) granted.push(body[i]!);
      return { type: 'suback', packetId: (body[0]! << 8) | body[1]!, granted };
    }
    case PacketType.UNSUBACK:
      return { type: 'unsuback', packetId: ((body[0] ?? 0) << 8) | (body[1] ?? 0) };
    case PacketType.PINGREQ:
      return { type: 'pingreq' };
    case PacketType.PINGRESP:
      return { type: 'pingresp' };
    case PacketType.DISCONNECT:
      return { type: 'disconnect' };
    default:
      return { type: 'unknown', code: type };
  }
}

/**
 * Incremental parser: WebSocket frames may contain partial or several MQTT packets.
 * Throws on protocol violations (the client then drops the connection).
 */
export class MqttParser {
  private buf = new Uint8Array(1024);
  private len = 0;
  /** Guard against a hostile / broken broker. */
  constructor(private readonly maxPacket = 262144) {}

  push(chunk: Uint8Array): MqttPacket[] {
    if (this.len + chunk.length > this.buf.length) {
      const next = new Uint8Array(Math.max(this.buf.length * 2, this.len + chunk.length));
      next.set(this.buf.subarray(0, this.len));
      this.buf = next;
    }
    this.buf.set(chunk, this.len);
    this.len += chunk.length;

    const out: MqttPacket[] = [];
    let pos = 0;
    for (;;) {
      if (this.len - pos < 2) break;
      // remaining length
      let mul = 1;
      let rl = 0;
      let i = pos + 1;
      let complete = false;
      for (let n = 0; n < 4; n++, i++) {
        if (i >= this.len) break;
        const b = this.buf[i]!;
        rl += (b & 0x7f) * mul;
        mul *= 128;
        if ((b & 0x80) === 0) {
          complete = true;
          i++;
          break;
        }
        if (n === 3) throw new Error('mqtt: malformed remaining length');
      }
      if (!complete) break;
      if (rl > this.maxPacket) throw new Error('mqtt: packet too large');
      if (this.len - i < rl) break;
      out.push(decodeBody(this.buf[pos]!, this.buf.subarray(i, i + rl)));
      pos = i + rl;
    }
    if (pos > 0) {
      this.buf.copyWithin(0, pos, this.len);
      this.len -= pos;
    }
    return out;
  }

  reset(): void {
    this.len = 0;
  }
}
