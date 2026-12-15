/**
 * Binary snapshot codec for the unreliable channel.
 *
 * LOSS MODEL — every datagram is self-contained and at most MAX_DATAGRAM bytes:
 *   • A snapshot is split into `parts` datagrams. Entities are sorted by id; each part covers a contiguous id
 *     range [idLo, idHi] and the ranges of all parts tile 1..65535. An id inside a part's range that is not
 *     listed in that part does not exist any more → removal needs no extra message and no acknowledgement.
 *   • A lost part only means "no news for that id range in this tick"; all other parts are applied as usual.
 *     Nothing refers to earlier datagrams except the *sleep* marker below.
 *   • Sleep: an entity whose encoded state did not change for REPEAT consecutive sends is afterwards listed with
 *     a single marker byte ("still there, unchanged"). Every entity is sent in full again at least every
 *     REFRESH snapshots (staggered by id), so a receiver that missed all REPEAT copies heals within ~1 s.
 *   • maxHp is sent on first sight, when it changes (REPEAT times) and with every refresh; hp travels as an
 *     8 bit fraction of it.
 *
 * Datagram layout (little endian):
 *   0 tag u8 (BinTag.Snapshot) · 1 version u8 · 2 tick u32 · 6 time u32 (1/10000 s) · 10 part u8 · 11 parts u8 ·
 *   12 roomId u8 · 13 playerEnt[2] u16 · 17 ackSeq[2] u32 · 25 soulEnergy u8 (×2) · 26 bossHp u8 (255 = none) ·
 *   27 idLo u16 · 29 idHi u16 · 31 entry count u16 · 33 entries …
 * Entry: id delta (varuint, relative to the previous entry; first: relative to idLo − 1), then
 *   sleep:  1 byte  kind | 0x10
 *   full:   2 bytes kind | field bits, def varuint, x i16, y i16 (1/64 m), then the optional fields in bit order:
 *           z i8 (1/8 m) · facing u8 (1/256 turn) · hp u8 (fraction) · shield u8 (1/127 of maxHp) ·
 *           anim u8 + animSeq u8 + animDur u8 (1/40 s) · flags varuint · status varuint · owner u16 ·
 *           scale u16 (1/256) · extra varuint · maxHp f32
 * Field sets per kind: Player / Enemy / Summon / Prop carry everything; Projectile / Zone / Pickup /
 * Interactable / Npc never carry hp, maxHp, shield or status (decoded as 0).
 *
 * Neither encode nor decode allocate in steady state (buffers, views and entity objects are reused).
 */
import { BinTag } from '../api';
import { EntKind, createSnapEntity, copySnapEntity, type SnapEntity, type Snapshot } from '../../sim/api';

export const MAX_DATAGRAM = 1100;
export const SNAPSHOT_VERSION = 1;
const HEADER = 33;
const TAU = Math.PI * 2;

const F_SLEEP = 1 << 4;
const F_Z = 1 << 5;
const F_FACING = 1 << 6;
const F_HP = 1 << 7;
const F_SHIELD = 1 << 8;
const F_ANIM = 1 << 9;
const F_FLAGS = 1 << 10;
const F_STATUS = 1 << 11;
const F_OWNER = 1 << 12;
const F_SCALE = 1 << 13;
const F_EXTRA = 1 << 14;
const F_MAXHP = 1 << 15;
const F_ALL = F_Z | F_FACING | F_HP | F_SHIELD | F_ANIM | F_FLAGS | F_STATUS | F_OWNER | F_SCALE | F_EXTRA | F_MAXHP;
const F_NO_HEALTH = F_ALL & ~(F_HP | F_SHIELD | F_MAXHP | F_STATUS);

/** Allowed optional fields per entity kind (index = EntKind). */
const KIND_MASK = new Int32Array(16).fill(F_ALL);
KIND_MASK[EntKind.Projectile] = F_NO_HEALTH;
KIND_MASK[EntKind.Zone] = F_NO_HEALTH;
KIND_MASK[EntKind.Pickup] = F_NO_HEALTH;
KIND_MASK[EntKind.Interactable] = F_NO_HEALTH;
KIND_MASK[EntKind.Npc] = F_NO_HEALTH;

/** maxHp assumed by the decoder while the real value has not arrived yet (keeps hp/maxHp ratios intact). */
export const UNKNOWN_MAX_HP = 100;

export const POS_SCALE = 64;
export const POS_MIN = -32768 / POS_SCALE;
export const POS_MAX = 32767 / POS_SCALE;

export type DatagramSink = (datagram: Uint8Array) => void;

export interface SnapshotPart {
  tick: number;
  /** 0-based index and total number of datagrams of this snapshot. */
  part: number;
  parts: number;
  /** Entity id range this datagram is authoritative for (inclusive). */
  idLo: number;
  idHi: number;
}

export interface EncoderOptions {
  /** Max datagram size in bytes (default 1100). */
  maxDatagram?: number;
  /** Unchanged entities are sent this many times in full before they go to sleep (default 3). */
  repeat?: number;
  /** Every entity is sent in full at least every `refresh` snapshots (default 20 = 1 s at 20 Hz). */
  refresh?: number;
  /** Max entities per snapshot (default 4096). */
  maxEntities?: number;
}

export class SnapshotEncoder {
  /** Counters since creation (diagnostics / tests). */
  readonly stats = { snapshots: 0, datagrams: 0, bytes: 0, clampedPositions: 0, truncated: 0, sleeping: 0 };

  private readonly maxDatagram: number;
  private readonly repeat: number;
  private readonly refresh: number;
  private readonly maxEntities: number;
  // all entries of one snapshot, back to back
  private readonly scratch: Uint8Array;
  private readonly sv: DataView;
  // one datagram
  private readonly out: ArrayBuffer;
  private readonly ou: Uint8Array;
  private readonly ov: DataView;
  private readonly views: (Uint8Array | undefined)[] = [];
  private order: Int32Array;
  private entryEnd: Int32Array;
  private entryId: Uint16Array;
  // per entity id
  private readonly lastHash = new Uint32Array(65536);
  private readonly same = new Uint8Array(65536);
  private readonly lastSeen = new Uint32Array(65536);
  private readonly sentMaxHp = new Float32Array(65536).fill(NaN);
  private readonly maxHpRepeat = new Uint8Array(65536);
  private counter = 0;
  private roomId = -1;

  constructor(opts: EncoderOptions = {}) {
    this.maxDatagram = Math.max(HEADER + 40, opts.maxDatagram ?? MAX_DATAGRAM);
    this.repeat = Math.max(1, opts.repeat ?? 3);
    this.refresh = Math.max(1, opts.refresh ?? 20);
    this.maxEntities = opts.maxEntities ?? 4096;
    this.scratch = new Uint8Array(this.maxEntities * 40 + 64);
    this.sv = new DataView(this.scratch.buffer);
    this.out = new ArrayBuffer(this.maxDatagram);
    this.ou = new Uint8Array(this.out);
    this.ov = new DataView(this.out);
    this.order = new Int32Array(this.maxEntities);
    this.entryEnd = new Int32Array(this.maxEntities);
    this.entryId = new Uint16Array(this.maxEntities);
  }

  /** Forget what the receiver is assumed to know (new partner / reconnect): everything is sent in full again. */
  reset(): void {
    this.lastHash.fill(0);
    this.same.fill(0);
    this.lastSeen.fill(0);
    this.sentMaxHp.fill(NaN);
    this.maxHpRepeat.fill(0);
    this.counter = 0;
  }

  /**
   * Encode `snap` into one or more datagrams. `sink` is called synchronously once per datagram with a view that
   * is only valid during the call (RTCDataChannel.send copies it). Returns the number of datagrams.
   */
  encode(snap: Snapshot, sink: DatagramSink): number {
    if (snap.roomId !== this.roomId) {
      this.roomId = snap.roomId;
      this.reset();
    }
    const counter = ++this.counter;
    const ents = snap.ents;
    let n = snap.count;
    if (n > this.maxEntities) {
      this.stats.truncated += n - this.maxEntities;
      n = this.maxEntities;
    }

    // order by id (insertion sort: snapshots are nearly sorted already)
    const order = this.order;
    for (let i = 0; i < n; i++) {
      const id = ents[i]!.id;
      let j = i - 1;
      while (j >= 0 && ents[order[j]!]!.id > id) {
        order[j + 1] = order[j]!;
        j--;
      }
      order[j + 1] = i;
    }

    // encode every entry into the scratch buffer
    const s = this.scratch;
    const sv = this.sv;
    let o = 0;
    let prevId = 0;
    let entries = 0;
    for (let k = 0; k < n; k++) {
      const e = ents[order[k]!]!;
      const id = e.id & 0xffff;
      if (id === 0 || id === prevId) continue; // invalid / duplicate id
      // id delta
      let d = id - prevId;
      while (d >= 0x80) {
        s[o++] = (d & 0x7f) | 0x80;
        d >>>= 7;
      }
      s[o++] = d;
      const start = o;

      const fresh = this.lastSeen[id] !== counter - 1;
      this.lastSeen[id] = counter;
      const kind = e.kind & 15;
      const mask = KIND_MASK[kind]!;
      let bits = kind;
      o += 2; // header written below
      // def
      let v = e.def >>> 0;
      while (v >= 0x80) {
        s[o++] = (v & 0x7f) | 0x80;
        v >>>= 7;
      }
      s[o++] = v;
      // position
      let qx = Math.round(e.x * POS_SCALE);
      let qy = Math.round(e.y * POS_SCALE);
      if (qx < -32768 || qx > 32767 || qy < -32768 || qy > 32767 || qx !== qx || qy !== qy) {
        this.stats.clampedPositions++;
        qx = qx !== qx ? 0 : qx < -32768 ? -32768 : qx > 32767 ? 32767 : qx;
        qy = qy !== qy ? 0 : qy < -32768 ? -32768 : qy > 32767 ? 32767 : qy;
      }
      sv.setInt16(o, qx, true);
      sv.setInt16(o + 2, qy, true);
      o += 4;
      if (mask & F_Z) {
        let qz = Math.round(e.z * 8);
        qz = qz < -128 ? -128 : qz > 127 ? 127 : qz;
        if (qz !== 0) {
          bits |= F_Z;
          sv.setInt8(o++, qz);
        }
      }
      if (mask & F_FACING) {
        const qf = Math.round((e.facing / TAU) * 256) & 255;
        if (qf !== 0) {
          bits |= F_FACING;
          s[o++] = qf;
        }
      }
      const maxHp = e.maxHp > 0 ? e.maxHp : 0;
      if (mask & F_HP && e.hp < maxHp) {
        let q = Math.round((e.hp / maxHp) * 255);
        q = e.hp > 0 ? (q < 1 ? 1 : q > 254 ? 254 : q) : 0;
        bits |= F_HP;
        s[o++] = q;
      }
      if (mask & F_SHIELD && e.shield > 0) {
        let q = Math.round(maxHp > 0 ? (e.shield / maxHp) * 127 : e.shield);
        q = q < 1 ? 1 : q > 255 ? 255 : q;
        bits |= F_SHIELD;
        s[o++] = q;
      }
      if (mask & F_ANIM && (e.anim !== 0 || e.animSeq !== 0 || e.animDur !== 0)) {
        let q = Math.round(e.animDur * 40);
        q = q < 0 ? 0 : q > 255 ? 255 : q;
        bits |= F_ANIM;
        s[o++] = e.anim & 255;
        s[o++] = e.animSeq & 255;
        s[o++] = q;
      }
      if (mask & F_FLAGS && e.flags !== 0) {
        bits |= F_FLAGS;
        v = e.flags >>> 0;
        while (v >= 0x80) {
          s[o++] = (v & 0x7f) | 0x80;
          v >>>= 7;
        }
        s[o++] = v;
      }
      if (mask & F_STATUS && e.status !== 0) {
        bits |= F_STATUS;
        v = e.status >>> 0;
        while (v >= 0x80) {
          s[o++] = (v & 0x7f) | 0x80;
          v >>>= 7;
        }
        s[o++] = v;
      }
      if (mask & F_OWNER && e.owner !== 0) {
        bits |= F_OWNER;
        sv.setUint16(o, e.owner & 0xffff, true);
        o += 2;
      }
      if (mask & F_SCALE) {
        let q = Math.round(e.scale * 256);
        q = q < 0 ? 0 : q > 65535 ? 65535 : q;
        if (q !== 256) {
          bits |= F_SCALE;
          sv.setUint16(o, q, true);
          o += 2;
        }
      }
      if (mask & F_EXTRA && e.extra > 0) {
        bits |= F_EXTRA;
        v = Math.round(e.extra) >>> 0;
        while (v >= 0x80) {
          s[o++] = (v & 0x7f) | 0x80;
          v >>>= 7;
        }
        s[o++] = v;
      }
      s[start] = bits & 0xff;
      s[start + 1] = bits >>> 8;

      // unchanged? (FNV-1a over header + body, without maxHp)
      let h = 0x811c9dc5;
      for (let i = start; i < o; i++) h = Math.imul(h ^ s[i]!, 0x01000193);
      h >>>= 0;
      if (fresh) {
        this.same[id] = 0;
        this.lastHash[id] = h;
        this.sentMaxHp[id] = NaN;
      } else if (h === this.lastHash[id]) {
        if (this.same[id]! < 255) this.same[id] = this.same[id]! + 1;
      } else {
        this.same[id] = 0;
        this.lastHash[id] = h;
      }
      const refresh = (counter + id) % this.refresh === 0;
      let sendMaxHp = false;
      if (mask & F_MAXHP) {
        const f = Math.fround(e.maxHp);
        if (f !== this.sentMaxHp[id]) {
          this.sentMaxHp[id] = f;
          this.maxHpRepeat[id] = this.repeat;
        }
        if (this.maxHpRepeat[id]! > 0) {
          this.maxHpRepeat[id] = this.maxHpRepeat[id]! - 1;
          sendMaxHp = true;
        } else if (refresh) {
          sendMaxHp = true;
        }
      }
      if (this.same[id]! >= this.repeat && !refresh && !sendMaxHp) {
        // sleep marker instead of the body
        o = start;
        s[o++] = kind | F_SLEEP;
        this.stats.sleeping++;
      } else if (sendMaxHp) {
        s[start + 1] = (bits | F_MAXHP) >>> 8;
        sv.setFloat32(o, e.maxHp, true);
        o += 4;
      }
      this.entryEnd[entries] = o;
      this.entryId[entries] = id;
      entries++;
      prevId = id;
    }

    // split into datagrams
    const budget = this.maxDatagram - HEADER;
    let parts = 1;
    {
      let begin = 0;
      for (let i = 0; i < entries; i++) {
        if (this.entryEnd[i]! - begin > budget) {
          // entry i does not fit any more → it opens the next datagram
          parts++;
          begin = i > 0 ? this.entryEnd[i - 1]! : 0;
        }
      }
    }
    let total = entries;
    if (parts > 255) {
      // cannot happen with sane entity counts; keep the wire format valid by dropping the tail
      parts = 255;
    }

    const ov = this.ov;
    const ou = this.ou;
    let first = 0; // first entry of the current part
    let begin = 0; // scratch offset of the first entry
    let idLo = 1;
    let sent = 0;
    for (let p = 0; p < parts; p++) {
      // take as many entries as fit
      let last = first;
      while (last < total && this.entryEnd[last]! - begin <= budget) last++;
      const isLast = p === parts - 1;
      let cut = false;
      if (isLast && last < total) {
        // more than 255 datagrams worth of entities: the tail is not covered (and therefore not removed either)
        this.stats.truncated += total - last;
        total = last;
        cut = last > first;
      }
      const end = last > first ? this.entryEnd[last - 1]! : begin;
      const idHi = isLast && !cut ? 65535 : this.entryId[last - 1]!;
      ov.setUint8(0, BinTag.Snapshot);
      ov.setUint8(1, SNAPSHOT_VERSION);
      ov.setUint32(2, snap.tick >>> 0, true);
      ov.setUint32(6, Math.round(snap.time * 10000) >>> 0, true);
      ov.setUint8(10, p);
      ov.setUint8(11, parts);
      ov.setUint8(12, snap.roomId & 255);
      ov.setUint16(13, snap.playerEnt[0] & 0xffff, true);
      ov.setUint16(15, snap.playerEnt[1] & 0xffff, true);
      ov.setUint32(17, snap.ackSeq[0] >>> 0, true);
      ov.setUint32(21, snap.ackSeq[1] >>> 0, true);
      const soul = Math.round(snap.soulEnergy * 2);
      ov.setUint8(25, soul < 0 ? 0 : soul > 255 ? 255 : soul);
      ov.setUint8(26, snap.bossHp < 0 ? 255 : Math.round((snap.bossHp > 1 ? 1 : snap.bossHp) * 254));
      ov.setUint16(27, idLo, true);
      ov.setUint16(29, idHi, true);
      ov.setUint16(31, last - first, true);
      const len = HEADER + (end - begin);
      ou.set(s.subarray(begin, end), HEADER);
      let view = this.views[len];
      if (!view) view = this.views[len] = new Uint8Array(this.out, 0, len);
      sink(view);
      sent++;
      this.stats.bytes += len;
      first = last;
      begin = end;
      idLo = idHi + 1;
    }
    this.stats.snapshots++;
    this.stats.datagrams += sent;
    return sent;
  }
}

export class SnapshotDecoder {
  /** Counters (diagnostics / tests). */
  readonly stats = { datagrams: 0, malformed: 0, unknownSleepers: 0 };

  private buf = new Uint8Array(MAX_DATAGRAM + 64);
  private dv = new DataView(this.buf.buffer);
  private readonly info: SnapshotPart = { tick: 0, part: 0, parts: 1, idLo: 1, idHi: 65535 };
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
   * calls) or null when the datagram is not a valid snapshot.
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
    if (roomId !== this.roomId || tick + 600 < this.lastTick) {
      // new room / restarted simulation: nothing we remember applies any more
      this.reset();
      this.roomId = roomId;
    }
    if (tick > this.lastTick) this.lastTick = tick;

    const info = this.info;
    info.tick = tick;
    info.part = b[10]!;
    info.parts = b[11]!;
    info.idLo = dv.getUint16(27, true);
    info.idHi = dv.getUint16(29, true);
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
      if (written >= ents.length) ents.push(createSnapEntity());
      const e = ents[written]!;
      if (lo & F_SLEEP) {
        const i = this.slot[id]!;
        if (i < 0) {
          this.stats.unknownSleepers++; // its full state was lost; the periodic refresh brings it back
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
      if (bits & F_MAXHP) {
        this.maxHp[id] = dv.getFloat32(o, true);
        o += 4;
      }
      if (o > len) return this.bad(out);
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

let defaultEncoder: SnapshotEncoder | null = null;
let defaultDecoder: SnapshotDecoder | null = null;

/**
 * Encode with a module-level encoder (one stream). `target` receives every datagram (≤ 1100 bytes) synchronously,
 * e.g. `(d) => session.sendBinary(d)`. Use your own SnapshotEncoder for several independent streams and call
 * `resetSnapshotCodec()` when the partner (re)connects.
 */
export function encodeSnapshot(snap: Snapshot, target: DatagramSink): number {
  if (!defaultEncoder) defaultEncoder = new SnapshotEncoder();
  return defaultEncoder.encode(snap, target);
}

/** Decode one datagram with a module-level decoder. See SnapshotDecoder.decode. */
export function decodeSnapshot(buffer: ArrayBuffer | Uint8Array, outSnapshot: Snapshot): SnapshotPart | null {
  if (!defaultDecoder) defaultDecoder = new SnapshotDecoder();
  return defaultDecoder.decode(buffer, outSnapshot);
}

/** Reset the module-level encoder and decoder (new session / reconnect). */
export function resetSnapshotCodec(): void {
  defaultEncoder?.reset();
  defaultDecoder?.reset();
}
