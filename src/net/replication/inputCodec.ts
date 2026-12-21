/**
 * Input codec for the unreliable channel (client → host).
 *
 * Every packet carries the newest input plus the two before it, so a single lost datagram never loses an input.
 * The receiver de-duplicates by sequence number and hands out new inputs in ascending order.
 *
 * Packet: tag u8 (BinTag.Input) · count u8 (1..3) · newest seq u32 · then `count` records, newest first:
 *   seq delta u8 (to the previous, newer record; 0 for the first) · mx i8 · my i8 (1/127) ·
 *   buttons u16 (bit 15 = manual aim present) · aim u8 (1/256 turn)
 * 6 + 6·count bytes ≤ 24 bytes.
 */
import { BinTag } from '../api';
import type { PlayerInput } from '../../sim/api';

export const INPUT_REDUNDANCY = 3;
const RECORD = 6;
const HEAD = 6;
const TAU = Math.PI * 2;
const AIM_BIT = 0x8000;

function q127(v: number): number {
  const q = Math.round(v * 127);
  return q < -127 ? -127 : q > 127 ? 127 : q;
}

/**
 * Round an input to exactly what the host will decode (stick 1/127, aim 1/256 turn). The predictor must run on
 * the quantised values, otherwise it drifts against the host.
 */
export function quantizeInput(input: PlayerInput): PlayerInput {
  input.mx = q127(input.mx) / 127;
  input.my = q127(input.my) / 127;
  input.buttons &= 0x7fff;
  if (input.ax !== 0 || input.ay !== 0) {
    const a = ((Math.round((Math.atan2(input.ay, input.ax) / TAU) * 256) & 255) / 256) * TAU;
    input.ax = Math.cos(a);
    input.ay = Math.sin(a);
  }
  return input;
}

export class InputEncoder {
  private readonly buf = new ArrayBuffer(HEAD + RECORD * INPUT_REDUNDANCY);
  private readonly dv = new DataView(this.buf);
  private readonly views: Uint8Array[] = [];
  // ring of the last inputs (already quantised wire values)
  private readonly seq = new Float64Array(INPUT_REDUNDANCY);
  private readonly mx = new Int8Array(INPUT_REDUNDANCY);
  private readonly my = new Int8Array(INPUT_REDUNDANCY);
  private readonly btn = new Uint16Array(INPUT_REDUNDANCY);
  private readonly aim = new Uint8Array(INPUT_REDUNDANCY);
  private count = 0;

  constructor() {
    for (let i = 0; i <= INPUT_REDUNDANCY; i++) this.views.push(new Uint8Array(this.buf, 0, HEAD + RECORD * i));
  }

  reset(): void {
    this.count = 0;
  }

  /**
   * Add `input` (seq must not decrease) and return the packet to send — a view on an internal buffer that is
   * only valid until the next call.
   */
  encode(input: PlayerInput): Uint8Array {
    if (this.count > 0 && this.seq[0] === input.seq) {
      // same seq again: replace the newest record
    } else {
      for (let i = INPUT_REDUNDANCY - 1; i > 0; i--) {
        this.seq[i] = this.seq[i - 1]!;
        this.mx[i] = this.mx[i - 1]!;
        this.my[i] = this.my[i - 1]!;
        this.btn[i] = this.btn[i - 1]!;
        this.aim[i] = this.aim[i - 1]!;
      }
      if (this.count < INPUT_REDUNDANCY) this.count++;
    }
    this.seq[0] = input.seq;
    this.mx[0] = q127(input.mx);
    this.my[0] = q127(input.my);
    const hasAim = input.ax !== 0 || input.ay !== 0;
    this.btn[0] = (input.buttons & 0x7fff) | (hasAim ? AIM_BIT : 0);
    this.aim[0] = hasAim ? Math.round((Math.atan2(input.ay, input.ax) / TAU) * 256) & 255 : 0;

    const dv = this.dv;
    dv.setUint8(0, BinTag.Input);
    dv.setUint32(2, this.seq[0]! >>> 0, true);
    let n = 0;
    let o = HEAD;
    for (let i = 0; i < this.count; i++) {
      const delta = i === 0 ? 0 : this.seq[i - 1]! - this.seq[i]!;
      if (delta < 0 || delta > 255) break; // older record too far away to express → drop the redundancy
      dv.setUint8(o, delta);
      dv.setInt8(o + 1, this.mx[i]!);
      dv.setInt8(o + 2, this.my[i]!);
      dv.setUint16(o + 3, this.btn[i]!, true);
      dv.setUint8(o + 5, this.aim[i]!);
      o += RECORD;
      n++;
    }
    dv.setUint8(1, n);
    return this.views[n]!;
  }
}

export class InputDecoder {
  /** Highest sequence number delivered so far (0 = none). */
  lastSeq = 0;
  /** Diagnostics: packets seen, inputs delivered, inputs recovered from redundancy, inputs lost for good. */
  readonly stats = { packets: 0, delivered: 0, recovered: 0, lost: 0 };

  private readonly scratch: PlayerInput = { seq: 0, mx: 0, my: 0, buttons: 0, ax: 0, ay: 0 };
  /** Usual distance between consecutive sequence numbers of the sender (learnt from the packets). */
  private stride = 1;
  private readonly buf = new Uint8Array(HEAD + RECORD * INPUT_REDUNDANCY);
  private readonly dv = new DataView(this.buf.buffer);

  reset(): void {
    this.lastSeq = 0;
    this.stride = 1;
  }

  /**
   * Decode a packet and call `onInput` for every input not seen before, oldest first. The PlayerInput object is
   * reused between calls — copy it if you keep it. Returns the number of new inputs.
   */
  decode(data: ArrayBuffer | Uint8Array, onInput: (input: PlayerInput) => void): number {
    const src = data instanceof Uint8Array ? data : new Uint8Array(data);
    if (src.length < HEAD + RECORD || src[0] !== BinTag.Input) return 0;
    const n = src[1]!;
    if (n < 1 || n > INPUT_REDUNDANCY || src.length < HEAD + RECORD * n) return 0;
    this.buf.set(src.length > this.buf.length ? src.subarray(0, this.buf.length) : src);
    const dv = this.dv;
    this.stats.packets++;
    const newest = dv.getUint32(2, true);
    // A sequence far below the last one means the sender restarted (new session on the same decoder).
    if (newest + 100000 < this.lastSeq) this.lastSeq = 0;
    if (newest <= this.lastSeq) return 0;

    // how many records are new? (records are newest first; walk to the oldest new one)
    let seq = newest;
    let firstNew = 0;
    let overlap = false; // a record we already know follows the new ones → nothing can be missing in between
    let stride = 0; // largest distance between two records of this packet
    for (let i = 1; i < n; i++) {
      const delta = dv.getUint8(HEAD + RECORD * i);
      // delta 0 never comes from InputEncoder (it would repeat a sequence number): ignore the rest of the packet
      if (delta === 0) break;
      if (delta > stride) stride = delta;
      seq -= delta;
      if (seq <= this.lastSeq) {
        overlap = true;
        break;
      }
      firstNew = i;
    }
    if (stride > 0) this.stride = stride;
    // sequence of the oldest new record
    let s = newest;
    for (let i = 1; i <= firstNew; i++) s -= dv.getUint8(HEAD + RECORD * i);
    // Lost for good = a hole the redundancy could not bridge. The sender may skip sequence numbers on purpose
    // (the game produces inputs at 60 Hz and sends every second one), so holes are measured in strides.
    if (this.lastSeq > 0 && !overlap && s - this.lastSeq > this.stride) this.stats.lost += Math.round((s - this.lastSeq) / this.stride) - 1;
    let delivered = 0;
    const out = this.scratch;
    for (let i = firstNew; i >= 0; i--) {
      const o = HEAD + RECORD * i;
      out.seq = s;
      out.mx = dv.getInt8(o + 1) / 127;
      out.my = dv.getInt8(o + 2) / 127;
      const btn = dv.getUint16(o + 3, true);
      out.buttons = btn & 0x7fff;
      if (btn & AIM_BIT) {
        const a = (dv.getUint8(o + 5) / 256) * TAU;
        out.ax = Math.cos(a);
        out.ay = Math.sin(a);
      } else {
        out.ax = 0;
        out.ay = 0;
      }
      onInput(out);
      delivered++;
      if (i > 0) s += dv.getUint8(o); // delta of record i leads to the next newer one
    }
    if (firstNew > 0) this.stats.recovered += firstNew;
    this.stats.delivered += delivered;
    this.lastSeq = newest;
    return delivered;
  }
}
