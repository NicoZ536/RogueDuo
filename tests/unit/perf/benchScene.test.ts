import { describe, expect, it } from 'vitest';
import { ANIM_IDS } from '../../../src/data/types';
import { BENCH_MAX_ACTORS, BENCH_ROOM, BENCH_SEED, BenchScene, createBenchLayout, hash01 } from '../../../src/perf/benchScene';
import type { ViewEntity } from '../../../src/render/api';
import { EntFlag, EntKind, Tile } from '../../../src/sim/api';
import type { SimEvent } from '../../../src/sim/api';
import { TEST_CONTENT } from './helpers';

const NUMERIC: (keyof ViewEntity)[] = ['id', 'kind', 'def', 'x', 'y', 'z', 'facing', 'hp', 'maxHp', 'shield', 'anim', 'animSeq', 'animDur', 'flags', 'status', 'owner', 'scale', 'extra', 'animTime', 'vx', 'vy'];

/** Deep, order-preserving copy of what a step produced. */
function capture(scene: BenchScene): string {
  const f = scene.frame;
  return JSON.stringify({ time: f.time, roomId: f.roomId, count: f.count, local: f.localEnt, partner: f.partnerEnt, removed: f.removed, soul: f.soulEnergy, boss: f.bossHp, ents: f.ents.slice(0, f.count), events: scene.events });
}

/** A fixed, irregular dt sequence (frame pacing of a slightly janky 60 fps device). */
function dts(n: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(i % 37 === 36 ? 0.05 : i % 5 === 4 ? 0.0183 : 0.0167);
  return out;
}

function play(seed: number, steps: number[], script?: (scene: BenchScene, i: number) => void): string[] {
  const scene = new BenchScene(TEST_CONTENT, seed);
  const frames: string[] = [];
  steps.forEach((dt, i) => {
    script?.(scene, i);
    scene.step(dt);
    frames.push(capture(scene));
  });
  return frames;
}

describe('BenchScene determinism', () => {
  const script = (scene: BenchScene, i: number): void => {
    if (i === 100) scene.setActors(60);
    if (i === 200) scene.setBurst(40);
    if (i === 320) scene.setActors(10);
    if (i === 400) scene.setBurst(0);
  };

  it('same seed and dt sequence → identical frames and events', () => {
    const a = play(BENCH_SEED, dts(480), script);
    const b = play(BENCH_SEED, dts(480), script);
    expect(a.length).toBe(480);
    for (let i = 0; i < a.length; i++) expect(a[i] === b[i], `frame ${i}`).toBe(true);
  });

  it('a different seed produces a different scene', () => {
    const a = play(1, dts(30));
    const b = play(2, dts(30));
    expect(a[10]).not.toBe(b[10]);
  });

  it('reset() replays the same time line', () => {
    const scene = new BenchScene(TEST_CONTENT, 7);
    const first: string[] = [];
    for (const dt of dts(90)) {
      scene.step(dt);
      first.push(capture(scene));
    }
    scene.reset();
    expect(scene.sceneTime).toBe(0);
    const second: string[] = [];
    for (const dt of dts(90)) {
      scene.step(dt);
      second.push(capture(scene));
    }
    expect(second).toEqual(first);
  });

  it('entity state depends on scene time only, not on how the time was stepped', () => {
    const coarse = new BenchScene(TEST_CONTENT, 5);
    const fine = new BenchScene(TEST_CONTENT, 5);
    for (let i = 0; i < 30; i++) coarse.step(1 / 30); // 1 s at 30 fps
    for (let i = 0; i < 120; i++) fine.step(1 / 120); // 1 s at 120 fps
    expect(coarse.frame.count).toBe(fine.frame.count);
    for (let i = 0; i < coarse.frame.count; i++) {
      const a = coarse.frame.ents[i]!;
      const b = fine.frame.ents[i]!;
      expect(a.id).toBe(b.id);
      expect(a.anim).toBe(b.anim);
      expect(a.animSeq).toBe(b.animSeq);
      expect(a.x).toBeCloseTo(b.x, 3);
      expect(a.y).toBeCloseTo(b.y, 3);
    }
  });

  it('hash01 is a stable function into [0, 1)', () => {
    expect(hash01(1, 2, 3)).toBe(hash01(1, 2, 3));
    expect(hash01(1, 2, 3)).not.toBe(hash01(2, 1, 3));
    let min = 1;
    let max = 0;
    let sum = 0;
    for (let i = 0; i < 5000; i++) {
      const v = hash01(i, i * 7 + 1, 0xec11);
      min = Math.min(min, v);
      max = Math.max(max, v);
      sum += v;
    }
    expect(min).toBeGreaterThanOrEqual(0);
    expect(max).toBeLessThan(1);
    expect(sum / 5000).toBeGreaterThan(0.45);
    expect(sum / 5000).toBeLessThan(0.55);
  });
});

describe('BenchScene validity', () => {
  /** Returns the problems of the current frame (empty = well formed). Plain checks: this runs ~200 000 times. */
  function checkFrame(scene: BenchScene, label: string, known: Set<number>): string[] {
    const f = scene.frame;
    const bad: string[] = [];
    if (!(f.count > 0 && f.count <= f.ents.length)) bad.push(`${label}: count ${f.count}`);
    if (!Number.isFinite(f.time)) bad.push(`${label}: time`);
    const ids = new Set<number>();
    let actors = 0;
    for (let i = 0; i < f.count; i++) {
      const e = f.ents[i]!;
      for (const key of NUMERIC) if (!Number.isFinite(e[key] as number)) bad.push(`${label}: ent ${e.id} ${key} not finite`);
      if (!(Number.isInteger(e.id) && e.id >= 1 && e.id <= 65535)) bad.push(`${label}: id ${e.id}`);
      if (ids.has(e.id)) bad.push(`${label}: duplicate id ${e.id}`);
      ids.add(e.id);
      if (e.isNew !== !known.has(e.id)) bad.push(`${label}: isNew of ${e.id} is ${String(e.isNew)}`);
      if (!(e.anim >= 0 && e.anim < ANIM_IDS.length)) bad.push(`${label}: anim ${e.anim}`);
      if (!(e.animSeq >= 0 && e.animSeq <= 255)) bad.push(`${label}: animSeq ${e.animSeq}`);
      const inRoom = e.x > 1 && e.x < BENCH_ROOM.w - 1 && e.y > 1 && e.y < BENCH_ROOM.h - 1;
      switch (e.kind) {
        case EntKind.Player:
          actors++;
          if (!TEST_CONTENT.classDefs.includes(e.def) || (e.extra !== 0 && e.extra !== 1) || !inRoom) bad.push(`${label}: player ${e.id}`);
          break;
        case EntKind.Enemy:
          actors++;
          if (!TEST_CONTENT.enemyDefs.includes(e.def) || !(e.hp > 0 && e.hp <= e.maxHp) || !inRoom) bad.push(`${label}: enemy ${e.id}`);
          break;
        case EntKind.Projectile:
          if (!TEST_CONTENT.projectileDefs.includes(e.def) || !(e.owner > 0)) bad.push(`${label}: projectile ${e.id}`);
          break;
        case EntKind.Zone:
          if (!TEST_CONTENT.zoneDefs.includes(e.def) || !(e.scale > 0.5) || !(e.extra >= 0 && e.extra <= 255) || !inRoom) bad.push(`${label}: zone ${e.id}`);
          break;
        default:
          bad.push(`${label}: unexpected entity kind ${e.kind}`);
      }
    }
    if (actors !== scene.actorCount) bad.push(`${label}: ${actors} actors, expected ${scene.actorCount}`);
    if (f.localEnt !== 1 || f.partnerEnt !== 2) bad.push(`${label}: player ids`);
    // removed ids were present before and are gone now; nothing vanishes silently
    for (const id of f.removed) if (!known.has(id) || ids.has(id)) bad.push(`${label}: bad removed id ${id}`);
    for (const id of known) if (!ids.has(id) && !f.removed.includes(id)) bad.push(`${label}: id ${id} vanished`);
    known.clear();
    for (const id of ids) known.add(id);
    return bad;
  }

  it('every frame is well formed across the whole benchmark script', () => {
    const scene = new BenchScene(TEST_CONTENT);
    const known = new Set<number>();
    const problems: string[] = [];
    const counts = [30, 2, 10, 60, 30, BENCH_MAX_ACTORS, 30];
    let frame = 0;
    for (const actors of counts) {
      scene.setActors(actors);
      for (const dt of dts(240)) {
        scene.step(dt);
        const bad = checkFrame(scene, `actors ${actors} frame ${frame++}`, known);
        if (bad.length > 0) problems.push(...bad.slice(0, 5));
      }
    }
    expect(problems.slice(0, 20)).toEqual([]);
    expect(frame).toBe(counts.length * 240);
    expect(scene.sceneTime).toBeGreaterThan(20);
  });

  it('actor count follows setActors and is clamped', () => {
    const scene = new BenchScene(TEST_CONTENT);
    const actorsIn = (): number => scene.frame.ents.slice(0, scene.frame.count).filter((e) => e.kind === EntKind.Player || e.kind === EntKind.Enemy).length;
    for (const [asked, expected] of [[10, 10], [30, 30], [60, 60], [0, 2], [1000, BENCH_MAX_ACTORS]] as const) {
      scene.setActors(asked);
      scene.step(1 / 60);
      expect(actorsIn()).toBe(expected);
    }
    scene.setActors(60);
    scene.step(1 / 60);
    const total60 = scene.frame.count;
    scene.setActors(10);
    scene.step(1 / 60);
    expect(scene.frame.count).toBeLessThan(total60);
    expect(scene.frame.removed.length).toBeGreaterThanOrEqual(50);
  });

  it('actors walk and attack: positions change, action animations restart', () => {
    const scene = new BenchScene(TEST_CONTENT);
    scene.setActors(30);
    scene.step(1 / 60);
    const start = scene.frame.ents.slice(0, 30).map((e) => ({ x: e.x, y: e.y, seq: e.animSeq }));
    let attacking = 0;
    let moving = 0;
    for (let i = 0; i < 360; i++) {
      scene.step(1 / 60);
      for (let k = 0; k < 30; k++) {
        const e = scene.frame.ents[k]!;
        if (e.anim !== 0) {
          attacking++;
          expect(e.animDur).toBeGreaterThan(0);
          expect(e.vx).toBe(0);
        } else if (Math.hypot(e.vx, e.vy) > 0.1) moving++;
      }
    }
    expect(attacking).toBeGreaterThan(1000);
    expect(moving).toBeGreaterThan(4000);
    const end = scene.frame.ents.slice(0, 30);
    expect(end.filter((e, i) => Math.hypot(e.x - start[i]!.x, e.y - start[i]!.y) > 0.3).length).toBeGreaterThan(20);
    expect(end.filter((e, i) => e.animSeq !== start[i]!.seq).length).toBeGreaterThan(25);
    expect(end.some((e) => (e.flags & EntFlag.Elite) !== 0)).toBe(true);
  });

  it('emits scripted combat events; the burst stage adds vfx, telegraphs and damage numbers', () => {
    const count = (events: SimEvent[], t: SimEvent['t']): number => events.filter((e) => e.t === t).length;
    const collect = (burst: number): SimEvent[] => {
      const scene = new BenchScene(TEST_CONTENT);
      scene.setActors(30);
      scene.setBurst(burst);
      const all: SimEvent[] = [];
      for (let i = 0; i < 300; i++) {
        scene.step(1 / 60);
        all.push(...scene.events);
      }
      return all;
    };
    const calm = collect(0);
    expect(count(calm, 'damage')).toBeGreaterThan(20);
    expect(count(calm, 'vfx')).toBeGreaterThan(40);
    expect(count(calm, 'telegraph')).toBeGreaterThan(5);
    expect(count(calm, 'telegraphEnd')).toBeGreaterThan(5);
    expect(count(calm, 'spawn')).toBe(28);
    const storm = collect(40);
    const extraVfx = count(storm, 'vfx') - count(calm, 'vfx'); // 40/s · 5 s
    expect(extraVfx).toBeGreaterThanOrEqual(196);
    expect(extraVfx).toBeLessThanOrEqual(200);
    expect(count(storm, 'damage')).toBeGreaterThan(count(calm, 'damage') + 90);
    expect(count(storm, 'telegraph')).toBeGreaterThan(count(calm, 'telegraph') + 30);
    expect(count(storm, 'heal')).toBeGreaterThan(20);
    for (const e of storm) {
      if (e.t === 'vfx') {
        expect(e.fx).toMatch(/^[a-z_]+_[a-z]+$/);
        expect(Number.isFinite(e.x) && Number.isFinite(e.y)).toBe(true);
      } else if (e.t === 'damage') {
        expect(e.target).toBeGreaterThanOrEqual(1);
        expect(e.target).toBeLessThanOrEqual(30);
        expect(e.amount).toBeGreaterThan(0);
      } else if (e.t === 'telegraph') {
        expect(e.dur).toBeGreaterThan(0);
        expect(Number.isInteger(e.id)).toBe(true);
      }
    }
  });

  it('the burst is bounded per step and time based (same events per second at any frame rate)', () => {
    const vfxPerSecond = (fps: number): number => {
      const scene = new BenchScene(TEST_CONTENT);
      scene.setActors(2);
      scene.setBurst(40);
      scene.step(1 / fps);
      let n = 0;
      for (let i = 0; i < fps * 4; i++) {
        scene.step(1 / fps);
        n += scene.events.filter((e) => e.t === 'vfx').length;
      }
      return n / 4;
    };
    expect(vfxPerSecond(30)).toBeGreaterThanOrEqual(40);
    expect(vfxPerSecond(120)).toBeGreaterThanOrEqual(40);
    expect(Math.abs(vfxPerSecond(30) - vfxPerSecond(120))).toBeLessThan(6);
    const scene = new BenchScene(TEST_CONTENT);
    scene.setBurst(100000);
    scene.step(0.1);
    scene.step(0.1);
    expect(scene.events.length).toBeLessThan(200);
  });

  it('copes with empty content lists and non-finite dt', () => {
    const scene = new BenchScene({ ...TEST_CONTENT, projectileDefs: [], zoneDefs: [] });
    scene.step(1 / 60);
    expect(scene.frame.ents.slice(0, scene.frame.count).every((e) => e.kind === EntKind.Player || e.kind === EntKind.Enemy)).toBe(true);
    const empty = new BenchScene({ ...TEST_CONTENT, classDefs: [], enemyDefs: [], projectileDefs: [], zoneDefs: [] });
    empty.step(1 / 60);
    expect(empty.frame.count).toBe(0);
    expect(empty.frame.localEnt).toBe(0);
    const t = scene.sceneTime;
    scene.step(Number.NaN);
    scene.step(-1);
    scene.step(Infinity);
    expect(scene.sceneTime).toBe(t);
  });
});

describe('synthetic layout', () => {
  it('is deterministic, closed and uses the given scene and props', () => {
    const a = createBenchLayout(TEST_CONTENT, 3);
    const b = createBenchLayout(TEST_CONTENT, 3);
    expect(JSON.stringify({ ...a, tiles: Array.from(a.tiles) })).toBe(JSON.stringify({ ...b, tiles: Array.from(b.tiles) }));
    expect(a.w).toBe(BENCH_ROOM.w);
    expect(a.h).toBe(BENCH_ROOM.h);
    expect(a.tiles.length).toBe(a.w * a.h);
    expect(a.scene).toBe(TEST_CONTENT.scene);
    for (let x = 0; x < a.w; x++) {
      expect(a.tiles[x]).toBe(Tile.Wall);
      expect(a.tiles[(a.h - 1) * a.w + x]).toBe(Tile.Wall);
    }
    for (let y = 0; y < a.h; y++) {
      expect(a.tiles[y * a.w]).toBe(Tile.Wall);
      expect(a.tiles[y * a.w + a.w - 1]).toBe(Tile.Wall);
    }
    expect(a.props.length).toBeGreaterThan(20);
    for (const p of a.props) {
      expect(TEST_CONTENT.props).toContain(p.def);
      expect(a.tiles[Math.floor(p.y) * a.w + Math.floor(p.x)]).toBe(Tile.Floor);
      // props stay out of the fight
      expect(Math.hypot((p.x - BENCH_ROOM.cx) / 10.5, (p.y - BENCH_ROOM.cy) / 6.2)).toBeGreaterThan(1);
    }
    expect(a.spawns.length).toBe(2);
    expect(a.lights.length).toBeGreaterThan(0);
    expect(createBenchLayout({ ...TEST_CONTENT, props: [] }).props).toEqual([]);
  });
});
