import { describe, expect, it } from 'vitest';
import { BinTag } from '../../../src/net/api';
import {
  MAX_DATAGRAM,
  SnapshotDecoder,
  SnapshotEncoder,
  UNKNOWN_MAX_HP,
  decodeSnapshot,
  encodeSnapshot,
  resetSnapshotCodec,
  type SnapshotPart,
} from '../../../src/net/replication/snapshotCodec';
import { EntFlag, EntKind, createSnapEntity, createSnapshot, type SnapEntity, type Snapshot } from '../../../src/sim/api';
import { Rng } from '../../../src/shared/rng';

function ent(id: number, kind: number, over: Partial<SnapEntity> = {}): SnapEntity {
  return { ...createSnapEntity(), id, kind: kind as SnapEntity['kind'], maxHp: 100, hp: 100, ...over };
}

function snapOf(tick: number, ents: SnapEntity[], over: Partial<Snapshot> = {}): Snapshot {
  return { ...createSnapshot(), tick, time: tick / 60, ents, count: ents.length, ...over };
}

/** Encode → copies of the datagrams. */
function encodeAll(enc: SnapshotEncoder, snap: Snapshot): Uint8Array[] {
  const out: Uint8Array[] = [];
  enc.encode(snap, (d) => out.push(d.slice()));
  return out;
}

/** Client-side world built from datagrams the way the interpolator applies them. */
class World {
  readonly ents = new Map<number, SnapEntity>();
  readonly dec = new SnapshotDecoder();
  private readonly scratch = createSnapshot();
  header = createSnapshot();
  apply(d: Uint8Array): SnapshotPart | null {
    const info = this.dec.decode(d, this.scratch);
    if (!info) return null;
    const listed = new Set<number>();
    for (let i = 0; i < this.scratch.count; i++) {
      const e = this.scratch.ents[i]!;
      listed.add(e.id);
      this.ents.set(e.id, { ...e });
    }
    for (const id of Array.from(this.ents.keys())) if (id >= info.idLo && id <= info.idHi && !listed.has(id)) this.ents.delete(id);
    this.header = { ...this.scratch, ents: [], playerEnt: [...this.scratch.playerEnt], ackSeq: [...this.scratch.ackSeq] };
    return { ...info };
  }
}

function randomWorld(rng: Rng, n: number): SnapEntity[] {
  const out: SnapEntity[] = [];
  for (let i = 0; i < n; i++) {
    const kind = rng.int(0, 8);
    const maxHp = rng.pick([50, 100, 1234.5, 80000]);
    out.push(
      ent(i * 3 + 1, kind, {
        def: rng.int(0, 300),
        x: rng.range(0, 52),
        y: rng.range(0, 40),
        z: rng.chance(0.3) ? rng.range(-2, 6) : 0,
        facing: rng.range(-Math.PI, Math.PI),
        maxHp,
        hp: rng.chance(0.5) ? maxHp : rng.range(0, maxHp),
        shield: rng.chance(0.2) ? rng.range(0, maxHp) : 0,
        anim: rng.int(0, 40),
        animSeq: rng.int(0, 255),
        animDur: rng.chance(0.5) ? rng.range(0, 3) : 0,
        flags: rng.chance(0.5) ? rng.int(0, 65535) : 0,
        status: rng.chance(0.3) ? rng.int(0, 0x7fffffff) : 0,
        owner: rng.chance(0.3) ? rng.int(1, 500) : 0,
        scale: rng.chance(0.3) ? rng.range(0.25, 12) : 1,
        extra: rng.chance(0.4) ? rng.int(0, 5000) : 0,
      }),
    );
  }
  return out;
}

const HAS_HEALTH = new Set<number>([EntKind.Player, EntKind.Enemy, EntKind.Summon, EntKind.Prop]);

function expectClose(got: SnapEntity, want: SnapEntity): void {
  expect(got.id).toBe(want.id);
  expect(got.kind).toBe(want.kind);
  expect(got.def).toBe(want.def);
  expect(Math.abs(got.x - want.x)).toBeLessThanOrEqual(1 / 128 + 1e-9);
  expect(Math.abs(got.y - want.y)).toBeLessThanOrEqual(1 / 128 + 1e-9);
  expect(Math.abs(got.z - want.z)).toBeLessThanOrEqual(1 / 16 + 1e-9);
  let df = Math.abs(got.facing - want.facing) % (Math.PI * 2);
  if (df > Math.PI) df = Math.PI * 2 - df;
  expect(df).toBeLessThanOrEqual(Math.PI / 256 + 1e-9);
  expect(got.anim).toBe(want.anim);
  expect(got.animSeq).toBe(want.animSeq & 255);
  expect(Math.abs(got.animDur - want.animDur)).toBeLessThanOrEqual(1 / 80 + 1e-9);
  expect(got.flags).toBe(want.flags);
  expect(got.owner).toBe(want.owner);
  expect(Math.abs(got.scale - want.scale)).toBeLessThanOrEqual(1 / 512 + 1e-9);
  expect(got.extra).toBe(want.extra);
  if (HAS_HEALTH.has(want.kind)) {
    expect(got.maxHp).toBeCloseTo(want.maxHp, 3);
    expect(got.status).toBe(want.status);
    expect(Math.abs(got.hp - want.hp)).toBeLessThanOrEqual(want.maxHp / 255 + 1e-6);
    if (want.hp > 0) expect(got.hp).toBeGreaterThan(0); // alive stays alive
    if (want.hp >= want.maxHp) expect(got.hp).toBe(got.maxHp);
    expect(Math.abs(got.shield - Math.min(want.shield, want.maxHp * 2))).toBeLessThanOrEqual(want.maxHp / 127 + 1e-6);
  } else {
    expect(got.hp).toBe(0);
    expect(got.maxHp).toBe(0);
    expect(got.status).toBe(0);
  }
}

describe('snapshot codec', () => {
  it('round trips header fields', () => {
    const enc = new SnapshotEncoder();
    const w = new World();
    const snap = snapOf(123456, [ent(5, EntKind.Player)], { time: 2057.6, roomId: 7, playerEnt: [5, 9], ackSeq: [70000, 4000000000], soulEnergy: 62.5, bossHp: 0.5 });
    const d = encodeAll(enc, snap);
    expect(d).toHaveLength(1);
    expect(d[0]![0]).toBe(BinTag.Snapshot);
    const info = w.apply(d[0]!)!;
    expect(info).toMatchObject({ tick: 123456, part: 0, parts: 1, idLo: 1, idHi: 65535, keepCount: 0 });
    expect(w.header.tick).toBe(123456);
    expect(w.header.time).toBeCloseTo(2057.6, 4);
    expect(w.header.roomId).toBe(7);
    expect(w.header.playerEnt).toEqual([5, 9]);
    expect(w.header.ackSeq).toEqual([70000, 4000000000]);
    expect(w.header.soulEnergy).toBe(62.5);
    expect(w.header.bossHp).toBeCloseTo(0.5, 2);
    // no boss
    w.apply(encodeAll(enc, snapOf(123457, [ent(5, EntKind.Player)], { bossHp: -1 }))[0]!);
    expect(w.header.bossHp).toBe(-1);
  });

  it('round trips random entities within the documented precision bounds', () => {
    const rng = new Rng(4711);
    for (let round = 0; round < 5; round++) {
      const enc = new SnapshotEncoder();
      const w = new World();
      const ents = randomWorld(rng, 150);
      for (const d of encodeAll(enc, snapOf(100 + round, ents))) expect(w.apply(d)).not.toBeNull();
      expect(w.ents.size).toBe(ents.length);
      for (const e of ents) expectClose(w.ents.get(e.id)!, e);
    }
  });

  it('accepts entities in any order and ignores duplicate ids', () => {
    const enc = new SnapshotEncoder();
    const w = new World();
    const ents = [ent(40, EntKind.Enemy, { x: 4 }), ent(3, EntKind.Player, { x: 1 }), ent(17, EntKind.Zone, { x: 2 }), ent(17, EntKind.Zone, { x: 9 })];
    for (const d of encodeAll(enc, snapOf(1, ents))) w.apply(d);
    expect(Array.from(w.ents.keys()).sort((a, b) => a - b)).toEqual([3, 17, 40]);
  });

  it('keeps every datagram within 1100 bytes and tiles the id space', () => {
    const rng = new Rng(99);
    const enc = new SnapshotEncoder();
    const ents = randomWorld(rng, 400);
    const d = encodeAll(enc, snapOf(1, ents));
    expect(d.length).toBeGreaterThan(3);
    const dec = new SnapshotDecoder();
    const out = createSnapshot();
    let expectLo = 1;
    let total = 0;
    d.forEach((dg, i) => {
      expect(dg.length).toBeLessThanOrEqual(MAX_DATAGRAM);
      const info = dec.decode(dg, out)!;
      expect(info.part).toBe(i);
      expect(info.parts).toBe(d.length);
      expect(info.idLo).toBe(expectLo);
      expectLo = info.idHi + 1;
      total += out.count;
      for (let k = 0; k < out.count; k++) {
        expect(out.ents[k]!.id).toBeGreaterThanOrEqual(info.idLo);
        expect(out.ents[k]!.id).toBeLessThanOrEqual(info.idHi);
      }
    });
    expect(expectLo).toBe(65536);
    expect(total).toBe(400);
    // datagrams are reasonably full (no pathological splitting)
    for (const dg of d.slice(0, -1)) expect(dg.length).toBeGreaterThan(MAX_DATAGRAM - 50);
  });

  it('respects a smaller datagram limit', () => {
    const enc = new SnapshotEncoder({ maxDatagram: 200 });
    const d = encodeAll(enc, snapOf(1, randomWorld(new Rng(5), 60)));
    for (const dg of d) expect(dg.length).toBeLessThanOrEqual(200);
    const w = new World();
    for (const dg of d) w.apply(dg);
    expect(w.ents.size).toBe(60);
  });

  it('tolerates the loss of individual datagrams: other ranges still update, nothing in the lost range is touched', () => {
    const rng = new Rng(7);
    const enc = new SnapshotEncoder();
    const w = new World();
    const ents = randomWorld(rng, 300);
    for (const d of encodeAll(enc, snapOf(1, ents))) w.apply(d);
    expect(w.ents.size).toBe(300);
    // tick 2: everything moves, every third entity disappears; datagram #1 is lost
    const next = ents.filter((_, i) => i % 3 !== 0).map((e) => ({ ...e, x: e.x + 1 }));
    const d2 = encodeAll(enc, snapOf(2, next));
    expect(d2.length).toBeGreaterThan(2);
    const lostInfo = new SnapshotDecoder().decode(d2[1]!, createSnapshot())!;
    const lostLo = lostInfo.idLo;
    const lostHi = lostInfo.idHi;
    d2.forEach((dg, i) => {
      if (i !== 1) w.apply(dg);
    });
    const nextIds = new Set(next.map((e) => e.id));
    for (const e of ents) {
      const got = w.ents.get(e.id);
      if (e.id >= lostLo && e.id <= lostHi) {
        // untouched: still the tick-1 state, including entities that were removed in tick 2
        expect(got).toBeDefined();
        expect(Math.abs(got!.x - e.x)).toBeLessThanOrEqual(1 / 128 + 1e-9);
      } else if (nextIds.has(e.id)) {
        expect(Math.abs(got!.x - (e.x + 1))).toBeLessThanOrEqual(1 / 128 + 1e-9);
      } else {
        expect(got).toBeUndefined(); // removal was applied without any extra message
      }
    }
    // tick 3 arrives completely → fully consistent again
    for (const dg of encodeAll(enc, snapOf(3, next))) w.apply(dg);
    expect(w.ents.size).toBe(next.length);
  });

  it('removes entities by range, including "everything gone"', () => {
    const enc = new SnapshotEncoder();
    const w = new World();
    for (const d of encodeAll(enc, snapOf(1, [ent(1, 0), ent(2, 1), ent(9, 3), ent(500, 4)]))) w.apply(d);
    expect(w.ents.size).toBe(4);
    for (const d of encodeAll(enc, snapOf(2, [ent(1, 0), ent(500, 4)]))) w.apply(d);
    expect(Array.from(w.ents.keys()).sort((a, b) => a - b)).toEqual([1, 500]);
    const d = encodeAll(enc, snapOf(3, []));
    expect(d).toHaveLength(1);
    w.apply(d[0]!);
    expect(w.ents.size).toBe(0);
  });

  it('puts unchanged entities to sleep after 3 sends and refreshes them periodically', () => {
    const enc = new SnapshotEncoder({ repeat: 3, refresh: 20, warmup: 0 });
    const w = new World();
    const statics = Array.from({ length: 60 }, (_, i) => ent(i + 10, EntKind.Prop, { x: i, y: 3, def: 4, maxHp: 30, hp: 30 }));
    const mover = ent(1, EntKind.Player, { x: 5, y: 5 });
    const sizes: number[] = [];
    for (let t = 1; t <= 60; t++) {
      mover.x += 0.1;
      const d = encodeAll(enc, snapOf(t, [mover, ...statics]));
      sizes.push(d.reduce((a, b) => a + b.length, 0));
      for (const dg of d) w.apply(dg);
      // the world stays complete and correct every tick
      expect(w.ents.size).toBe(61);
      expect(Math.abs(w.ents.get(1)!.x - mover.x)).toBeLessThanOrEqual(1 / 128 + 1e-9);
      expect(w.ents.get(30)!.x).toBe(20);
      expect(w.ents.get(30)!.maxHp).toBe(30);
    }
    // first sends are full, later ones much smaller
    expect(sizes[0]).toBeGreaterThan(600);
    expect(sizes[2]).toBeGreaterThan(450);
    const tail = sizes.slice(10);
    expect(Math.max(...tail)).toBeLessThan(sizes[0]! * 0.5);
    expect(enc.stats.sleeping).toBeGreaterThan(1000);
    // a change wakes the entity up immediately
    statics[5]!.hp = 10;
    for (const dg of encodeAll(enc, snapOf(61, [mover, ...statics]))) w.apply(dg);
    expect(Math.abs(w.ents.get(15)!.hp - 10)).toBeLessThanOrEqual(30 / 255 + 1e-6);
  });

  it('a receiver that missed all full copies heals with the periodic refresh', () => {
    const enc = new SnapshotEncoder({ repeat: 3, refresh: 20, warmup: 0 });
    const statics = Array.from({ length: 40 }, (_, i) => ent(i + 1, EntKind.Interactable, { x: i, y: 2, def: 7 }));
    // the late receiver sees nothing of the first 6 snapshots
    for (let t = 1; t <= 6; t++) encodeAll(enc, snapOf(t, statics));
    const w = new World();
    let complete = -1;
    for (let t = 7; t <= 30; t++) {
      for (const dg of encodeAll(enc, snapOf(t, statics))) w.apply(dg);
      if (complete < 0 && w.ents.size === 40) complete = t;
    }
    expect(w.dec.stats.unknownSleepers).toBeGreaterThan(0);
    expect(complete).toBeGreaterThan(7);
    expect(complete).toBeLessThanOrEqual(7 + 20);
    // encoder.reset() (reconnect) makes everything full again at once
    enc.reset();
    const w2 = new World();
    for (const dg of encodeAll(enc, snapOf(31, statics))) w2.apply(dg);
    expect(w2.ents.size).toBe(40);
  });

  it('after reset() nothing sleeps for the warm-up: a client that drops the first half second (layout still on its way) sees the whole room at once', () => {
    const enc = new SnapshotEncoder();
    const statics = Array.from({ length: 40 }, (_, i) => ent(i + 1, EntKind.Prop, { x: i, y: 2, def: 7, maxHp: 25, hp: 25 }));
    for (let round = 0; round < 2; round++) {
      const base = round * 100;
      for (let t = 1; t <= 10; t++) encodeAll(enc, snapOf(base + t, statics)); // 0.5 s, dropped by the client
      const w = new World();
      for (const dg of encodeAll(enc, snapOf(base + 11, statics))) w.apply(dg);
      expect(w.ents.size).toBe(40);
      expect(w.ents.get(17)!.x).toBe(16);
      expect(w.dec.stats.unknownSleepers).toBe(0);
      // afterwards the bandwidth saving sets in as usual
      const before = enc.stats.sleeping;
      for (let t = 12; t <= 30; t++) encodeAll(enc, snapOf(base + t, statics));
      expect(enc.stats.sleeping - before).toBeGreaterThan(500);
      enc.reset();
    }
  });

  it('sends maxHp only when needed and survives its loss gracefully', () => {
    const enc = new SnapshotEncoder({ repeat: 2, refresh: 50 });
    const e = ent(3, EntKind.Enemy, { maxHp: 2000, hp: 2000, x: 1 });
    const sizes: number[] = [];
    const all: Uint8Array[][] = [];
    for (let t = 1; t <= 8; t++) {
      e.x += 0.5; // keeps it awake
      e.hp -= 100;
      const d = encodeAll(enc, snapOf(t, [e]));
      sizes.push(d[0]!.length);
      all.push(d);
    }
    expect(sizes[0]).toBe(sizes[1]); // two sends with maxHp
    expect(sizes[2]).toBe(sizes[0]! - 4); // then without the float
    // receiver that only gets the later datagrams: ratio is right, absolute value uses the placeholder
    const w = new World();
    w.apply(all[5]![0]!);
    const got = w.ents.get(3)!;
    expect(got.maxHp).toBe(UNKNOWN_MAX_HP);
    expect(got.hp / got.maxHp).toBeCloseTo(1400 / 2000, 2);
    // maxHp change is sent again
    e.maxHp = 3000;
    const d9 = encodeAll(enc, snapOf(9, [e]));
    expect(d9[0]!.length).toBe(sizes[0]);
    w.apply(d9[0]!);
    expect(w.ents.get(3)!.maxHp).toBe(3000);
  });

  it('clamps positions outside the int16 range and counts them', () => {
    const enc = new SnapshotEncoder();
    const w = new World();
    for (const d of encodeAll(enc, snapOf(1, [ent(1, 0, { x: 9999, y: -9999 }), ent(2, 0, { x: NaN, y: 3 })]))) w.apply(d);
    expect(enc.stats.clampedPositions).toBe(2);
    expect(w.ents.get(1)!.x).toBeCloseTo(32767 / 64, 5);
    expect(w.ents.get(1)!.y).toBe(-512);
    expect(w.ents.get(2)!.x).toBe(0);
  });

  it('handles id reuse: a new entity under an old id is sent in full again', () => {
    const enc = new SnapshotEncoder();
    const w = new World();
    const a = ent(7, EntKind.Pickup, { x: 3, y: 3, def: 1 });
    for (let t = 1; t <= 6; t++) for (const d of encodeAll(enc, snapOf(t, [a]))) w.apply(d); // asleep now
    for (const d of encodeAll(enc, snapOf(7, []))) w.apply(d);
    expect(w.ents.size).toBe(0);
    // same id, same bytes as before → must not be a sleep marker
    for (const d of encodeAll(enc, snapOf(8, [a]))) w.apply(d);
    expect(w.ents.get(7)).toBeDefined();
    expect(w.dec.stats.unknownSleepers).toBe(0);
  });

  it('resets its memory on room change', () => {
    const enc = new SnapshotEncoder();
    const w = new World();
    const a = ent(7, EntKind.Prop, { x: 3, y: 3, def: 1 });
    for (let t = 1; t <= 6; t++) for (const d of encodeAll(enc, snapOf(t, [a], { roomId: 1 }))) w.apply(d);
    for (const d of encodeAll(enc, snapOf(7, [a], { roomId: 2 }))) w.apply(d);
    expect(w.dec.stats.unknownSleepers).toBe(0);
    expect(w.ents.get(7)!.maxHp).toBe(100);
  });

  it('rejects malformed datagrams without throwing', () => {
    const dec = new SnapshotDecoder();
    const out = createSnapshot();
    expect(dec.decode(new Uint8Array(0), out)).toBeNull();
    expect(dec.decode(new Uint8Array([BinTag.Input, 1, 2, 3]), out)).toBeNull();
    const enc = new SnapshotEncoder();
    const good = encodeAll(enc, snapOf(1, randomWorld(new Rng(1), 20)))[0]!;
    expect(dec.decode(good.subarray(0, 20), out)).toBeNull();
    expect(dec.decode(good.subarray(0, good.length - 7), out)).toBeNull();
    const wrongVersion = good.slice();
    wrongVersion[1] = 99;
    expect(dec.decode(wrongVersion, out)).toBeNull();
    // random garbage with a valid header prefix never throws
    const rng = new Rng(3);
    for (let i = 0; i < 300; i++) {
      const junk = good.slice();
      for (let k = 33; k < junk.length; k++) if (rng.chance(0.2)) junk[k] = rng.int(0, 255);
      expect(() => dec.decode(junk, out)).not.toThrow();
    }
    expect(dec.stats.malformed).toBeGreaterThan(3);
    // ArrayBuffer input works too
    const ab = new ArrayBuffer(good.length);
    new Uint8Array(ab).set(good);
    expect(new SnapshotDecoder().decode(ab, out)).not.toBeNull();
  });

  it('reuses buffers and entity objects (no per-call allocation of datagrams or entities)', () => {
    const enc = new SnapshotEncoder();
    const dec = new SnapshotDecoder();
    const out = createSnapshot();
    const e = ent(1, EntKind.Enemy, { flags: EntFlag.Elite });
    const views = new Set<Uint8Array>();
    const buffers = new Set<ArrayBufferLike>();
    const infos = new Set<SnapshotPart>();
    const entObjs = new Set<SnapEntity>();
    for (let t = 1; t <= 50; t++) {
      e.x = (t % 2) * 3; // two alternating states → two datagram lengths at most
      enc.encode(snapOf(t, [e]), (d) => {
        views.add(d);
        buffers.add(d.buffer);
        const info = dec.decode(d, out)!;
        infos.add(info);
        entObjs.add(out.ents[0]!);
      });
    }
    expect(buffers.size).toBe(1);
    expect(views.size).toBeLessThanOrEqual(3);
    expect(infos.size).toBe(1);
    expect(entObjs.size).toBe(1);
    expect(out.ents.length).toBe(1);
  });

  it('stays within the bandwidth budget for a busy room (20 Hz)', () => {
    const rng = new Rng(2026);
    const enc = new SnapshotEncoder();
    const ents: SnapEntity[] = [];
    let id = 1;
    const add = (kind: number, n: number, over: () => Partial<SnapEntity>): void => {
      for (let i = 0; i < n; i++) ents.push(ent(id++, kind, { x: rng.range(2, 50), y: rng.range(2, 38), def: rng.int(0, 40), ...over() }));
    };
    add(EntKind.Player, 2, () => ({ maxHp: 1200, hp: 900, anim: 2, animSeq: 7 }));
    add(EntKind.Enemy, 30, () => ({ maxHp: 400, hp: rng.range(50, 400), anim: 3, animSeq: rng.int(0, 200), flags: rng.chance(0.2) ? EntFlag.Elite : 0 }));
    add(EntKind.Summon, 4, () => ({ maxHp: 200, hp: 200, owner: 1 }));
    add(EntKind.Projectile, 20, () => ({ owner: rng.int(1, 30), flags: EntFlag.Hostile }));
    add(EntKind.Zone, 10, () => ({ owner: 1, scale: 3, extra: 200 }));
    add(EntKind.Pickup, 10, () => ({ extra: 12 }));
    add(EntKind.Interactable, 5, () => ({ flags: EntFlag.Active }));
    add(EntKind.Prop, 40, () => ({ maxHp: 30, hp: 30 }));
    const moving = ents.filter((e) => e.kind === EntKind.Player || e.kind === EntKind.Enemy || e.kind === EntKind.Summon || e.kind === EntKind.Projectile);
    let bytes = 0;
    let datagrams = 0;
    let maxPerTick = 0;
    const ticks = 200; // 10 s
    for (let t = 1; t <= ticks; t++) {
      for (const e of moving) {
        e.x += rng.range(-0.3, 0.3);
        e.y += rng.range(-0.3, 0.3);
        e.facing = rng.range(-3, 3);
      }
      let tickBytes = 0;
      datagrams += enc.encode(snapOf(t * 3, ents), (d) => {
        tickBytes += d.length;
        expect(d.length).toBeLessThanOrEqual(MAX_DATAGRAM);
      });
      bytes += tickBytes;
      maxPerTick = Math.max(maxPerTick, tickBytes);
    }
    const perSecond = (bytes / ticks) * 20;
    console.info(
      `[snapshotCodec] 121 entities (56 moving): ${(bytes / ticks).toFixed(0)} B/snapshot avg, ${maxPerTick} B max, ${(datagrams / ticks).toFixed(2)} datagrams/snapshot, ${(perSecond / 1024).toFixed(1)} kB/s at 20 Hz`,
    );
    expect(perSecond).toBeLessThan(24 * 1024);
    expect(datagrams / ticks).toBeLessThanOrEqual(2);
  });

  it('module-level encodeSnapshot / decodeSnapshot share one stream', () => {
    resetSnapshotCodec();
    const out = createSnapshot();
    let n = 0;
    const count = encodeSnapshot(snapOf(1, [ent(1, 0, { x: 2.5 }), ent(2, 1)]), (d) => {
      const info = decodeSnapshot(d, out);
      expect(info).not.toBeNull();
      n += out.count;
    });
    expect(count).toBe(1);
    expect(n).toBe(2);
    expect(out.ents[0]!.x).toBe(2.5);
  });
});
