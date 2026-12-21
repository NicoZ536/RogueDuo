/** Snapshot encoder — wire format and loss model are documented in snapshotFormat.ts. */
import { BinTag } from '../api';
import type { Snapshot } from '../../sim/api';
import { F_ANIM, F_EXTRA, F_FACING, F_FLAGS, F_HP, F_MAXHP, F_OWNER, F_SCALE, F_SHIELD, F_SLEEP, F_STATUS, F_Z, HEADER, KIND_MASK, MAX_DATAGRAM, POS_SCALE, SNAPSHOT_VERSION, TAU, type DatagramSink } from './snapshotFormat';

export interface EncoderOptions {
  /** Max datagram size in bytes (default 1100). */
  maxDatagram?: number;
  /** Unchanged entities are sent this many times in full before they go to sleep (default 3). */
  repeat?: number;
  /** Every entity is sent in full at least every `refresh` snapshots (default 20 = 1 s at 20 Hz). */
  refresh?: number;
  /**
   * After reset() (new room, reconnect) nothing goes to sleep for this many snapshots (default 12 = 0.6 s). The
   * client drops datagrams until the reliable layout message of the room arrived; without this the props of a
   * room could stay invisible until their periodic refresh.
   */
  warmup?: number;
  /** Max entities per snapshot (default 4096). */
  maxEntities?: number;
}

export class SnapshotEncoder {
  /** Counters since creation (diagnostics / tests). */
  readonly stats = { snapshots: 0, datagrams: 0, bytes: 0, clampedPositions: 0, truncated: 0, sleeping: 0 };

  private readonly maxDatagram: number;
  private readonly repeat: number;
  private readonly refresh: number;
  private readonly warmup: number;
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
    this.warmup = Math.max(0, opts.warmup ?? 12);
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
      if (this.same[id]! >= this.repeat && counter > this.warmup && !refresh && !sendMaxHp) {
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

