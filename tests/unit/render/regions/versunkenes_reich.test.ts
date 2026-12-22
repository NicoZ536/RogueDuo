/** Art of the drowned kingdom: creatures, props, masonry, light, water and arenas (without a GL context). */
import { Color, Group } from 'three';
import type { BufferAttribute, Mesh } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import '../../../../src/data/content';
import { DB, finalizeRegistry } from '../../../../src/data/registry';
import type { AnimId, BossDef } from '../../../../src/data/types';
import '../../../../src/sim';
import { Tile } from '../../../../src/sim/api';
import type { RoomLayout } from '../../../../src/sim/api';
import { generateRoom } from '../../../../src/sim/world/roomgen';
import { QUALITY_PRESETS } from '../../../../src/render/quality';
import { hasOwnClip } from '../../../../src/render/anim';
import { getModel, getModelRecipe, listModelIds } from '../../../../src/render/models';
import type { EnvContext } from '../../../../src/render/env/environment';
import { hasEnvironmentKit } from '../../../../src/render/env/environment';
import { contains, outlines } from '../../../../src/render/env/ground/contour';
import { propVisuals } from '../../../../src/render/env/props';
import { hasLightProfile } from '../../../../src/render/lighting/profile';
import '../../../../src/render/env/kits/versunkenes_reich';
import { makeArena } from '../../../../src/render/env/kits/versunkenes_reich/arena';
import { SET } from '../../../../src/render/env/kits/versunkenes_reich/arenaProps';
import { LEVEL, VrEnvironment } from '../../../../src/render/env/kits/versunkenes_reich/environment';
import { floorPlan } from '../../../../src/render/env/kits/versunkenes_reich/floors';
import { Hazards } from '../../../../src/render/env/kits/versunkenes_reich/hazards';
import { massHeight } from '../../../../src/render/env/kits/versunkenes_reich/masonry';
import { profileOf } from '../../../../src/render/env/kits/versunkenes_reich/moods';
import { vrArena, vrTheme } from '../../../../src/render/env/kits/versunkenes_reich/palette';
import type { VrTheme } from '../../../../src/render/env/kits/versunkenes_reich/palette';
import { PROPS } from '../../../../src/render/env/kits/versunkenes_reich/props';
import { CLASSES, plateTiles, readSite, wallRuns } from '../../../../src/render/env/kits/versunkenes_reich/site';
import { WALL_HEIGHT, WALL_VARIANTS, wallId } from '../../../../src/render/env/kits/versunkenes_reich/walls';

const ENEMIES = ['vr_schlickkriecher', 'vr_ertrunkener_gardist', 'vr_muschelritter', 'vr_harpunier', 'vr_gezeitenweberin', 'vr_glockenlaeuter', 'vr_aalschatten', 'vr_korallenkoloss', 'vr_laternenqualle'] as const;
const WARDENS = ['vr_mb_gezeitenwaechter', 'vr_mb_ertrunkene_hofdame'] as const;
const BOSS = 'boss_letzter_koenig';
const PLAYER = 1.85;
const THEMES: Record<VrTheme, string> = { schleusen: 'vr_kronschleusen', gassen: 'vr_ertrunkene_gassen', gaerten: 'vr_hofgaerten', kanal: 'vr_kanalwerk', thron: 'vr_thronhalle' };
const KEYS = Object.keys(THEMES) as VrTheme[];
/** Props named by the region brief. */
const BRIEF = [
  'vr_bronze_statue', 'vr_statue_coral', 'vr_column_verdigris', 'vr_column_broken', 'vr_bell', 'vr_sunglass_lamp', 'vr_sluice_wheel', 'vr_pipe_conduit', 'vr_sunglass_capacitor', 'vr_boat_wreck', 'vr_fountain_dry',
  'vr_bench_court', 'vr_bridge_rail', 'vr_hollow_courtier', 'vr_chandelier_fallen', 'vr_coral_cluster', 'vr_amphora', 'vr_treasure_coffer', 'vr_kelp', 'vr_banner_elar', 'vr_shell_heap',
];

beforeAll(() => finalizeRegistry());

const room = (theme: string, seed: number): RoomLayout => generateRoom({ scene: 'versunkenes_reich', region: DB.regions.get('versunkenes_reich'), roomType: 'combat', roomId: 1, exits: 2, seed, theme } as Parameters<typeof generateRoom>[0]);
const arena = (id: string): RoomLayout => generateRoom({ scene: 'versunkenes_reich', region: DB.regions.get('versunkenes_reich'), roomType: id === BOSS ? 'boss' : 'miniboss', arena: (DB.enemies.get(id) as BossDef).arena, roomId: 1, exits: 1, seed: 3 } as Parameters<typeof generateRoom>[0]);
const height = (id: string): number => getModel(id).height * DB.enemies.get(id).scale;
const ctx = (): EnvContext => ({
  quality: { ...QUALITY_PRESETS.high }, reducedEffects: false,
  lights: { acquireLight: () => null, releaseLight: () => undefined, hemi: { color: new Color(0xffffff), intensity: 1 }, key: { color: new Color(0xffffff), intensity: 1 } },
}) as unknown as EnvContext;
const open = (l: RoomLayout): VrEnvironment => new VrEnvironment(l, ctx(), { hazards: (q, light, kind) => new Hazards(q, light, kind), arena: makeArena });
const level = (env: VrEnvironment): number => (env as unknown as { liquid: { level: { value: number } } }).liquid.level.value;
const run = (env: VrEnvironment, s: number): void => {
  for (let k = 0; k < s * 30; k++) env.update(1 / 30, k / 30, 12, 10);
};
const checkGeometry = (id: string, v: number, max: number): void => {
  const g = propVisuals.geometry(id, v);
  expect(g, id).not.toBeNull();
  const p = g?.getAttribute('position') as BufferAttribute;
  const n = g?.getAttribute('normal') as BufferAttribute;
  expect(p.count, id).toBeGreaterThan(0);
  expect(p.count / 3, `${id}/${v}`).toBeLessThan(max);
  for (let i = 0; i < p.count; i++) {
    if (!Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))) throw new Error(`${id}/${v}: bad position ${i}`);
    if (Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) > 0.02) throw new Error(`${id}/${v}: normal ${i} not unit`);
  }
};

describe('Versunkenes Königreich creatures', () => {
  it('has an own model for every enemy, both wardens and the boss', () => {
    const ids = listModelIds();
    for (const id of [...ENEMIES, ...WARDENS, BOSS]) {
      expect(ids).toContain(id);
      expect(DB.enemies.get(id).model).toBe(id);
    }
  });

  it('stays inside the triangle budgets', () => {
    for (const id of ENEMIES) expect(getModel(id).triangles, id).toBeLessThanOrEqual(4000);
    // thirty of these stand in one picture
    expect(getModel('vr_schlickkriecher').triangles).toBeLessThanOrEqual(1700);
    expect(getModel('vr_ertrunkener_gardist').triangles).toBeLessThanOrEqual(3000);
    for (const id of WARDENS) expect(getModel(id).triangles, id).toBeLessThan(6000);
    expect(getModel(BOSS).triangles).toBeLessThan(8500);
  });

  it('builds the King and both wardens at least three times as tall as a hero, the crawlers knee-high', () => {
    for (const id of [...WARDENS, BOSS]) expect(height(id), id).toBeGreaterThanOrEqual(PLAYER * 3);
    expect(height('vr_schlickkriecher')).toBeLessThan(PLAYER * 0.6);
    expect(height('vr_korallenkoloss')).toBeGreaterThan(PLAYER * 1.8);
  });

  it('gives every creature its own clip set and every boss own special moves', () => {
    const sets = new Set<string>();
    for (const id of ENEMIES) {
      const set = getModelRecipe(id)?.anim?.set as string;
      expect(set, id).toMatch(/^vr_/);
      sets.add(set);
    }
    expect(sets.size).toBe(ENEMIES.length);
    for (const id of [...WARDENS, BOSS]) {
      const set = getModelRecipe(id)?.anim?.set as string;
      const own = (['special1', 'special2', 'special3', 'roar', 'attack1', 'attack_heavy', 'leap', 'spin', 'channel', 'cast1', 'cast_ground', 'summon'] as AnimId[]).filter((a) => hasOwnClip(set, a));
      expect(own.length, id).toBeGreaterThanOrEqual(4);
      expect(own.filter((a) => a.startsWith('special')).length, id).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('Versunkenes Königreich pieces', () => {
  it('builds every prop of the brief with finite, unit normals and a phone sized mesh', () => {
    for (const id of BRIEF) expect(Object.keys(PROPS), id).toContain(id);
    for (const id of Object.keys(PROPS)) for (let v = 0; v < (propVisuals.resolve(id).variants ?? 1); v++) checkGeometry(id, v, 3200);
  });

  it('builds every wall bay, corner and set piece of the arenas', () => {
    for (const t of KEYS) for (const c of CLASSES) for (const w of [0, 1, 2, 3]) for (let v = 0; v < (w === 0 ? 1 : WALL_VARIANTS); v++) checkGeometry(wallId(t, c, w), v, 2600);
    // each of these stands once in its arena
    for (const id of Object.values(SET)) checkGeometry(id, 0, 6000);
  });
});

describe('Versunkenes Königreich light', () => {
  it('registers a kit, a profile per theme and every state of the fights', () => {
    expect(hasEnvironmentKit('versunkenes_reich')).toBe(true);
    for (const t of ['', '/gassen', '/gaerten', '/kanal', '/thron', '/hofdame', '/koenig']) for (const v of ['', ':eclipse']) expect(hasLightProfile(`versunkenes_reich${t}${v}`), t + v).toBe(true);
    for (const v of ['gw_niedrigwasser', 'gw_hochwasser', 'gw_abgelassen', 'hd_spiegelwasser', 'hd_schlaflied', 'lk_audienz', 'lk_knietief', 'lk_flut', 'lk_abgelassen', 'lk_vater', 'lk_ewige_audienz']) expect(hasLightProfile('versunkenes_reich:' + v), v).toBe(true);
  });

  it('keeps the one sun of the world', () => {
    for (const p of [...KEYS.map((t) => profileOf(t, null)), profileOf('thron', 'hofdame'), profileOf('thron', 'koenig')]) {
      expect(p.key.azimuth).toBe(-112);
      expect(p.key.elevation).toBe(50);
    }
  });
});

describe('Versunkenes Königreich site', () => {
  it('knows its themes and arenas', () => {
    for (const t of KEYS) expect(vrTheme(room(THEMES[t], 5).theme)).toBe(t);
    expect(vrArena(room('vr_kronschleusen', 5).tags)).toBeNull();
    expect(vrArena(arena(WARDENS[0]).tags)).toBe('gezeiten');
    expect(vrArena(arena(WARDENS[1]).tags)).toBe('hofdame');
    expect(vrArena(arena(BOSS).tags)).toBe('koenig');
  });

  it('is deterministic and leaves the room of the simulation alone', () => {
    const l = room('vr_ertrunkene_gassen', 7919);
    const before = JSON.stringify([l.props, Array.from(l.tiles), l.lights, l.hazards]);
    const read = (): string => {
      const s = readSite(l);
      return JSON.stringify([s, wallRuns(l, s), Array.from(plateTiles(l, s)), floorPlan(l, s, 'gassen', null).seals]);
    };
    expect(read()).toBe(read());
    expect(JSON.stringify([l.props, Array.from(l.tiles), l.lights, l.hazards])).toBe(before);
  });

  it('builds slanted quays: no stair steps, and the painted edge stays with the tiles one can walk on', () => {
    for (const t of KEYS) {
      const l = room(THEMES[t], 11);
      const s = readSite(l);
      const tiles = plateTiles(l, s);
      const solid = (i: number): boolean => tiles[i] === Tile.Floor;
      const rims = outlines(l.w, l.h, solid);
      expect(rims.length, t).toBeGreaterThan(0);
      let slanted = 0;
      for (const p of rims) for (let i = 0; i < p.length; i += 2) {
        const dx = (p[(i + 2) % p.length] as number) - (p[i] as number);
        const dy = (p[(i + 3) % p.length] as number) - (p[i + 1] as number);
        if (Math.abs(dx) > 0.05 && Math.abs(dy) > 0.05) slanted++;
      }
      expect(slanted, t).toBeGreaterThan(3);
      let wrong = 0;
      let all = 0;
      for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) {
        let n = 0;
        for (const p of rims) if (contains(p, x + 0.5, y + 0.5)) n++;
        all++;
        if ((n % 2 === 1) !== solid(y * l.w + x)) wrong++;
      }
      // the middle of a tile lies on the side the simulation says; a slant may only touch single corner tiles
      expect(wrong / all, t).toBeLessThan(0.01);
    }
  });

  it('joins the walls: no single tile stands as a loose block beside a lower wall, and none ever rises', () => {
    let sunk = 0;
    for (const t of KEYS) for (const seed of [11, 33, 95]) {
      const l = room(THEMES[t], seed);
      const s = readSite(l);
      const H = massHeight(l, s, t);
      const own = [0, WALL_HEIGHT[t].low, WALL_HEIGHT[t].mid, WALL_HEIGHT[t].full];
      for (let y = 1; y < l.h - 1; y++) for (let x = 1; x < l.w - 1; x++) {
        const i = y * l.w + x;
        const h = H[i] as number;
        if (h === 0 || s.terrace[i]) continue;
        const base = own[s.wall[i] as number] as number;
        expect(h, `${t}/${seed} ${x},${y}`).toBeLessThanOrEqual(base + 1e-5);
        if (h < base - 1e-5) sunk++;
        const near = [i - 1, i + 1, i - l.w, i + l.w].map((o) => H[o] as number);
        const same = near.some((n) => Math.abs(n - h) < 1e-5);
        const lower = near.some((n) => n > 0 && n < h - 1e-5);
        expect(same || !lower, `loose block ${t}/${seed} ${x},${y}`).toBe(true);
      }
    }
    expect(sunk).toBeGreaterThan(5);
  });

  it('never puts a full wall between the camera and the floor behind it', () => {
    let full = 0;
    for (const t of KEYS) for (const seed of [11, 7919]) {
      const l = room(THEMES[t], seed);
      const s = readSite(l);
      for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) {
        const cls = s.wall[y * l.w + x] as number;
        if (cls === 0) continue;
        const tile = l.tiles[y * l.w + x] as number;
        expect(tile === Tile.Wall || tile === Tile.Void, `${t} ${x},${y}`).toBe(true);
        const north = y > 0 ? (l.tiles[(y - 1) * l.w + x] as number) : Tile.Void;
        if (cls === 3) {
          full++;
          expect(north === Tile.Wall || north === Tile.Void, `${t} ${x},${y}`).toBe(true);
        }
      }
    }
    expect(full).toBeGreaterThan(40);
    for (const t of KEYS) expect(WALL_HEIGHT[t].low).toBeLessThan(PLAYER * 0.5);
  });
});

describe('Versunkenes Königreich room', () => {
  it('raises, drains and charges the water with the phases of the fights', () => {
    const l = arena(BOSS);
    const env = open(l);
    run(env, 1);
    expect(level(env)).toBeCloseTo(LEVEL.ankle, 2);
    for (const [change, want] of [['lk_knietief', LEVEL.knee], ['lk_flut', LEVEL.high], ['lk_abgelassen', LEVEL.drained], ['lk_audienz', LEVEL.ankle]] as const) {
      // light phases are profiles: the renderer blends them
      expect(env.handleEnv(change)).toBe(false);
      run(env, 8);
      expect(level(env), change).toBeCloseTo(want, 2);
    }
    env.handleEnv('lk_blitz_an');
    run(env, 1);
    env.handleEnv('lk_blitz_aus');
    env.dispose();
    expect(env.group.children).toHaveLength(0);
  });

  it('follows the tiles of the simulation', () => {
    const l = room('vr_kronschleusen', 11);
    const env = open(l);
    const liquid = (env as unknown as { liquid: { isWet(i: number): boolean } }).liquid;
    const i = Array.from(l.tiles).indexOf(Tile.FloorAlt);
    expect(i).toBeGreaterThan(0);
    expect(liquid.isWet(i)).toBe(false);
    env.setTile(i, Tile.Water);
    expect(liquid.isWet(i)).toBe(true);
    env.setTile(i, Tile.FloorAlt);
    expect(liquid.isWet(i)).toBe(false);
    env.dispose();
  });

  it('announces, runs and stops the live basins and turns a current', () => {
    const l = arena(WARDENS[0]);
    const hz = new Hazards(l, { uAmb: { value: new Color() }, uKey: { value: new Color() } }, 'gezeiten');
    const strips = (hz as unknown as { strips: Map<number, { on: number; warn: number; sign: number }> }).strips;
    const go = (): void => {
      for (let k = 0; k < 90; k++) hz.update(1 / 30, LEVEL.ankle);
    };
    const live = l.hazards.find((h) => h.def === 'hz_electrified_water');
    const current = l.hazards.find((h) => h.def === 'hz_current');
    expect(live ?? current).toBeDefined();
    if (live) {
      hz.handle(live.id, 'warn', 1);
      go();
      expect(strips.get(live.id)?.warn).toBeCloseTo(1, 2);
      expect(strips.get(live.id)?.on).toBeCloseTo(0, 2);
      hz.handle(live.id, 'on', 1);
      go();
      expect(strips.get(live.id)?.on).toBeCloseTo(1, 2);
      hz.handle(live.id, 'off', 0);
      go();
      expect(strips.get(live.id)?.on).toBeCloseTo(0, 2);
    }
    if (current) {
      hz.handle(current.id, 'on', 1, (current.dir ?? 0) + Math.PI);
      go();
      expect(strips.get(current.id)?.sign).toBeCloseTo(-1, 1);
    }
    hz.dispose();
  });

  it('dresses the three arenas and stands inside the budget of one picture', () => {
    for (const id of [...WARDENS, BOSS]) {
      const env = open(arena(id));
      const dress = env.group.getObjectByName('vr.arena') as Group;
      expect(dress, id).toBeDefined();
      env.dispose();
    }
    for (const t of KEYS) {
      const env = open(room(THEMES[t], 11));
      let tris = 0;
      env.group.traverse((o) => {
        const g = (o as Mesh).geometry;
        if (!g) return;
        const n = g.index ? g.index.count : (g.getAttribute('position')?.count ?? 0);
        tris += n / 3;
      });
      // the whole room; about a third of it is in view at once
      expect(tris, t).toBeLessThan(300000);
      env.dispose();
    }
  });
});
