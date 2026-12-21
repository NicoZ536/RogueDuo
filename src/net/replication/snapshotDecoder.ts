/** Snapshot decoder — wire format and loss model are documented in snapshotFormat.ts. */
import { BinTag } from '../api';
import { copySnapEntity, createSnapEntity, type SnapEntity, type Snapshot } from '../../sim/api';
import { F_ANIM, F_EXTRA, F_FACING, F_FLAGS, F_HP, F_MAXHP, F_OWNER, F_SCALE, F_SHIELD, F_SLEEP, F_STATUS, F_Z, HEADER, KIND_MASK, KIND_MAX, MAX_DATAGRAM, POS_SCALE, SNAPSHOT_VERSION, TAU, UNKNOWN_MAX_HP, type SnapshotPart } from './snapshotFormat';

export class SnapshotDecoder {
  /** Counters (diagnostics / tests). */
  readonly stats = { datagrams: 0, malformed: 0, unknownSleepers: 0, stale: 0 };

  private buf = new Uint8Array(MAX_DATAGRAM + 64);
  private dv = new DataView(this.buf.buffer);
  private readonly keep = new Uint16Array(256);
  private readonly info: SnapshotPart = { tick: 0, part: 0, parts: 1, idLo: 1, idHi: 65535, keep: this.keep, keepCount: 0 };
  // last known state per id (for sleep markers)
  private readonly known: SnapEntity[] = [];
  private knownCount = 0;
  private readonly slot = new Int32Array(65536).fill(-1);
  private readonly touched = new Uint32Array(65536);
  private readonly maxHp = new Float32Array(65536).fill(NaN);
  private stamp = 0;
  private roomId = -1;
  private lastTick = 0;

  reset(): void {
    for (let i = 0; i < this.knownCount; i++) this.slot[this.known[i]!.id] = -1;
    this.knownCount = 0;
    this.maxHp.fill(NaN);
    this.roomId = -1;
    this.lastTick = 0;
  }

  private remember(e: SnapEntity): void {
    let i = this.slot[e.id]!;
    if (i < 0) {
      i = this.knownCount++;
      if (i >= this.known.length) this.known.push(createSnapEntity());
      this.slot[e.id] = i;
    }
    copySnapEntity(this.known[i]!, e);
  }

  private forget(i: number): void {
    const gone = this.known[i]!;
    this.slot[gone.id] = -1;
    this.maxHp[gone.id] = NaN;
    const lastIdx = --this.knownCount;
    if (i !== lastIdx) {
      const moved = this.known[lastIdx]!;
      this.known[i] = moved;
      this.known[lastIdx] = gone;
      this.slot[moved.id] = i;
    }
  }

  /**
   * Decode one datagram. `out` receives the header fields and — in ents[0..count) — the entities listed in this
   * datagram (full state, also for sleeping entities). Returns the part description (object reused between
   * calls) or null when the datagram is not a valid snapshot or is older than one that was already applied
   * (the channel is unordered: a late datagram must not overwrite newer state or resurrect removed entities).
   * Never throws, whatever the input.
   */
  decode(data: ArrayBuffer | Uint8Array, out: Snapshot): SnapshotPart | null {
    const src = data instanceof Uint8Array ? data : new Uint8Array(data);
    const len = src.length;
    if (len < HEADER || src[0] !== BinTag.Snapshot || src[1] !== SNAPSHOT_VERSION) {
      this.stats.malformed++;
      return null;
    }
    if (len > this.buf.length) {
      this.buf = new Uint8Array(len + 256);
      this.dv = new DataView(this.buf.buffer);
    }
    const b = this.buf;
    b.set(src);
    const dv = this.dv;

    const tick = dv.getUint32(2, true);
    const roomId = b[12]!;
    const parts = b[11]!;
    if (parts === 0 || b[10]! >= parts) return this.bad(out);
    if (tick < this.lastTick && this.lastTick - tick < 600) {
      // out of order: something newer (possibly of the next room) is already applied
      this.stats.stale++;
      out.count = 0;
      return null;
    }
    if (roomId !== this.roomId || tick < this.lastTick) {
      // new room / restarted simulation: nothing we remember applies any more
      this.reset();
      this.roomId = roomId;
    }
    this.lastTick = tick;

    const info = this.info;
    info.tick = tick;
    info.part = b[10]!;
    info.parts = parts;
    info.idLo = dv.getUint16(27, true);
    info.idHi = dv.getUint16(29, true);
    info.keepCount = 0;
    if (info.idLo < 1 || info.idHi < info.idLo) return this.bad(out);
    const count = dv.getUint16(31, true);

    out.tick = tick;
    out.time = dv.getUint32(6, true) / 10000;
    out.roomId = roomId;
    out.playerEnt[0] = dv.getUint16(13, true);
    out.playerEnt[1] = dv.getUint16(15, true);
    out.ackSeq[0] = dv.getUint32(17, true);
    out.ackSeq[1] = dv.getUint32(21, true);
    out.soulEnergy = b[25]! / 2;
    out.bossHp = b[26] === 255 ? -1 : b[26]! / 254;

    const stamp = ++this.stamp;
    const ents = out.ents;
    let o = HEADER;
    let id = info.idLo - 1;
    let written = 0;
    for (let k = 0; k < count; k++) {
      // id delta
      let d = 0;
      let shift = 0;
      for (;;) {
        if (o >= len) return this.bad(out);
        const c = b[o++]!;
        d |= (c & 0x7f) << shift;
        if (c < 0x80) break;
        shift += 7;
        if (shift > 21) return this.bad(out);
      }
      id += d;
      if (d === 0 || id > 65535 || o >= len) return this.bad(out);
      this.touched[id] = stamp;
      const lo = b[o++]!;
      const kind = lo & 15;
      if (kind > KIND_MAX || id > info.idHi) return this.bad(out);
      if (written >= ents.length) ents.push(createSnapEntity());
      const e = ents[written]!;
      if (lo & F_SLEEP) {
        const i = this.slot[id]!;
        if (i < 0) {
          // its full state was lost; the periodic refresh brings it back — until then: alive, state unknown
          this.stats.unknownSleepers++;
          if (info.keepCount! < this.keep.length) this.keep[info.keepCount!++] = id;
          continue;
        }
        copySnapEntity(e, this.known[i]!);
        written++;
        continue;
      }
      if (o >= len) return this.bad(out);
      const bits = lo | (b[o++]! << 8);
      // worst case body: def 5 + pos 4 + z 1 + facing 1 + hp 1 + shield 1 + anim 3 + flags 5 + status 5 + owner 2 + scale 2 + extra 5 + maxHp 4
      if (o + 39 > this.buf.length) return this.bad(out);
      e.id = id;
      e.kind = kind as SnapEntity['kind'];
      let v = 0;
      shift = 0;
      for (;;) {
        const c = b[o++]!;
        v |= (c & 0x7f) << shift;
        if (c < 0x80 || shift >= 28) break;
        shift += 7;
      }
      e.def = v >>> 0;
      e.x = dv.getInt16(o, true) / POS_SCALE;
      e.y = dv.getInt16(o + 2, true) / POS_SCALE;
      o += 4;
      e.z = bits & F_Z ? dv.getInt8(o++) / 8 : 0;
      if (bits & F_FACING) {
        const f = (b[o++]! / 256) * TAU;
        e.facing = f > Math.PI ? f - TAU : f;
      } else e.facing = 0;
      const hpQ = bits & F_HP ? b[o++]! : -1;
      const shieldQ = bits & F_SHIELD ? b[o++]! : 0;
      if (bits & F_ANIM) {
        e.anim = b[o]!;
        e.animSeq = b[o + 1]!;
        e.animDur = b[o + 2]! / 40;
        o += 3;
      } else {
        e.anim = 0;
        e.animSeq = 0;
        e.animDur = 0;
      }
      if (bits & F_FLAGS) {
        v = 0;
        shift = 0;
        for (;;) {
          const c = b[o++]!;
          v |= (c & 0x7f) << shift;
          if (c < 0x80 || shift >= 28) break;
          shift += 7;
        }
        e.flags = v >>> 0;
      } else e.flags = 0;
      if (bits & F_STATUS) {
        v = 0;
        shift = 0;
        for (;;) {
          const c = b[o++]!;
          v |= (c & 0x7f) << shift;
          if (c < 0x80 || shift >= 28) break;
          shift += 7;
        }
        e.status = v >>> 0;
      } else e.status = 0;
      if (bits & F_OWNER) {
        e.owner = dv.getUint16(o, true);
        o += 2;
      } else e.owner = 0;
      if (bits & F_SCALE) {
        e.scale = dv.getUint16(o, true) / 256;
        o += 2;
      } else e.scale = 1;
      if (bits & F_EXTRA) {
        v = 0;
        shift = 0;
        for (;;) {
          const c = b[o++]!;
          v |= (c & 0x7f) << shift;
          if (c < 0x80 || shift >= 28) break;
          shift += 7;
        }
        e.extra = v >>> 0;
      } else e.extra = 0;
      let newMaxHp = -1;
      if (bits & F_MAXHP) {
        newMaxHp = dv.getFloat32(o, true);
        o += 4;
      }
      if (o > len) return this.bad(out); // truncated: the body above was read from stale buffer bytes
      // NaN / infinite / absurd values never reach hp maths
      if (newMaxHp >= 0 && newMaxHp < 1e9) this.maxHp[id] = newMaxHp;
      if (KIND_MASK[kind]! & F_HP) {
        const known = this.maxHp[id]!;
        const maxHp = known === known ? known : UNKNOWN_MAX_HP;
        e.maxHp = maxHp;
        e.hp = hpQ < 0 ? maxHp : (hpQ / 255) * maxHp;
        e.shield = maxHp > 0 ? (shieldQ / 127) * maxHp : shieldQ;
      } else {
        e.maxHp = 0;
        e.hp = 0;
        e.shield = 0;
      }
      this.remember(e);
      written++;
    }
    out.count = written;

    // ids inside the range that were not listed are gone
    for (let i = this.knownCount - 1; i >= 0; i--) {
      const kid = this.known[i]!.id;
      if (kid >= info.idLo && kid <= info.idHi && this.touched[kid] !== stamp) this.forget(i);
    }
    this.stats.datagrams++;
    return info;
  }

  private bad(out: Snapshot): null {
    out.count = 0;
    this.stats.malformed++;
    return null;
  }
}

