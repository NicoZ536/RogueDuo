/** Art of the realm of darkness: creatures, props, masonry, light, hazards and arenas (without a GL context). */
import { Color } from 'three';
import type { BufferAttribute, Mesh } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import '../../../../src/data/content';
import { DB, finalizeRegistry } from '../../../../src/data/registry';
import { ANIM_IDS } from '../../../../src/data/types';
import type { AnimId, BossDef } from '../../../../src/data/types';
import '../../../../src/sim';
import { Tile } from '../../../../src/sim/api';
import type { RoomLayout } from '../../../../src/sim/api';
import { generateRoom } from '../../../../src/sim/world/roomgen';
import { QUALITY_PRESETS } from '../../../../src/render/quality';
import { hasOwnClip } from '../../../../src/render/anim';
import { Animator, createAnimInput } from '../../../../src/render/anim/animator';
import { getClipSrc } from '../../../../src/render/anim/clipsets';
import { getModel, getModelRecipe, listModelIds } from '../../../../src/render/models';
import { armForms } from '../../../../src/render/models/recipes/finsternis/forms';
import type { EnvContext } from '../../../../src/render/env/environment';
import { hasEnvironmentKit } from '../../../../src/render/env/environment';
import { propVisuals } from '../../../../src/render/env/props';
import { hasLightProfile } from '../../../../src/render/lighting/profile';
import '../../../../src/render/env/kits/finsternis';
import { SET } from '../../../../src/render/env/kits/finsternis/arenaProps';
import { FiEnvironment } from '../../../../src/render/env/kits/finsternis/environment';
import { floorPlan } from '../../../../src/render/env/kits/finsternis/floors';
import { WAY } from '../../../../src/render/env/kits/finsternis/masonry';
import { profileOf } from '../../../../src/render/env/kits/finsternis/moods';
import { fiArena, fiTheme } from '../../../../src/render/env/kits/finsternis/palette';
import type { FiTheme } from '../../../../src/render/env/kits/finsternis/palette';
import { PROP_IDS } from '../../../../src/render/env/kits/finsternis/props';
import { forecourt, plateTiles, readSite, wallRuns } from '../../../../src/render/env/kits/finsternis/site';
import { FAR } from '../../../../src/render/env/kits/finsternis/town';
import { WALL_HEIGHT, WALL_VARIANTS, wallId } from '../../../../src/render/env/kits/finsternis/walls';

const ENEMIES = ['fi_schemen', 'fi_stadtwache', 'fi_beinpanzer', 'fi_rippenschuetze', 'fi_finsternispriester', 'fi_totenrufer', 'fi_seelenhaescher', 'fi_gebeinriese', 'fi_klageglocke'] as const;
const WARDENS = ['fi_mb_seelenrichter', 'fi_mb_knochenkoloss'] as const;
const BOSS = 'boss_nharos';
const PLAYER = 1.85;
const THEMES: Record<FiTheme, string> = { gassen: 'fi_auren_gassen', richthof: 'fi_richthof', knochenfeld: 'fi_knochenfeld', sonnenhof: 'fi_sonnenhof', schwelle: 'fi_schwelle' };
const KEYS = Object.keys(THEMES) as FiTheme[];

beforeAll(() => finalizeRegistry());

const region = () => DB.regions.get('finsternis');
const room = (theme: string, seed: number): RoomLayout => generateRoom({ scene: 'finsternis', region: region(), roomType: 'combat', roomId: 1, exits: 2, seed, theme } as Parameters<typeof generateRoom>[0]);
const arena = (id: string): RoomLayout => generateRoom({ scene: 'finsternis', region: region(), roomType: id === BOSS ? 'boss' : 'miniboss', arena: (DB.enemies.get(id) as BossDef).arena, roomId: 1, exits: 1, seed: 3 } as Parameters<typeof generateRoom>[0]);
const height = (id: string): number => getModel(id).height * DB.enemies.get(id).scale;
const ctx = (): EnvContext => ({
  quality: { ...QUALITY_PRESETS.high }, reducedEffects: false,
  lights: { acquireLight: () => null, releaseLight: () => undefined, hemi: { color: new Color(0xffffff), intensity: 1 }, key: { color: new Color(0xffffff), intensity: 1 } },
}) as unknown as EnvContext;
const run = (env: FiEnvironment, s: number): void => {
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
const variants = (id: string): number => propVisuals.resolve(id).variants ?? 1;
/** Height and width of the boss in one of his forms, in model units. */
const shape = (form: number): { h: number; w: number } => {
  const t = getModel(BOSS);
  const a = new Animator(t);
  a.reset(1);
  a.setForm(form);
  const m = new Float32Array(16 * t.rig.count);
  for (let i = 0; i < 30; i++) a.update(0.1, createAnimInput(), m);
  const p = t.geometry.getAttribute('position');
  const s = t.geometry.getAttribute('skinIndex');
  let [h, x0, x1] = [0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    const b = s.getX(i) * 16;
    const at = (r: number): number => (m[b + r] as number) * p.getX(i) + (m[b + 4 + r] as number) * p.getY(i) + (m[b + 8 + r] as number) * p.getZ(i) + (m[b + 12 + r] as number);
    const x = at(0);
    expect(Number.isFinite(x)).toBe(true);
    h = Math.max(h, at(1));
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
  }
  return { h, w: x1 - x0 };
};

describe('Reich der Finsternis creatures', () => {
  it('has an own model for every enemy, both wardens and the boss', () => {
    const ids = listModelIds();
    for (const id of [...ENEMIES, ...WARDENS, BOSS]) {
      expect(ids).toContain(id);
      expect(DB.enemies.get(id).model).toBe(id);
    }
    // helpers of the fights
    for (const id of ['fi_koloss_haelfte', 'fi_partnerschatten']) expect(ids).toContain(id);
  });

  it('stays inside the triangle budgets', () => {
    for (const id of ENEMIES) expect(getModel(id).triangles, id).toBeLessThanOrEqual(4000);
    expect(getModel('fi_schemen').triangles).toBeLessThanOrEqual(1700);
    expect(getModel('fi_stadtwache').triangles).toBeLessThanOrEqual(3000);
    expect(getModel(WARDENS[0]).triangles).toBeLessThan(6000);
    // built of a hundred single bones, alone on its field
    expect(getModel(WARDENS[1]).triangles).toBeLessThan(6000);
    // five shapes in one mesh; four of them are always folded away
    expect(getModel(BOSS).triangles).toBeLessThan(8500);
  });

  it('builds Nharos and both wardens at least three times as tall as a hero', () => {
    for (const id of [...WARDENS, BOSS]) expect(height(id), id).toBeGreaterThanOrEqual(PLAYER * 2.98);
    expect(height('fi_schemen')).toBeLessThan(PLAYER * 1.05);
    expect(height('fi_gebeinriese')).toBeGreaterThan(PLAYER * 1.6);
  });

  it('gives every creature its own clip set and every boss own special moves', () => {
    const sets = new Set<string>();
    for (const id of ENEMIES) {
      const set = getModelRecipe(id)?.anim?.set as string;
      expect(set, id).toMatch(/^fi_/);
      sets.add(set);
    }
    expect(sets.size).toBe(ENEMIES.length);
    const phases = getModelRecipe(BOSS)?.anim?.phases ?? [];
    expect(phases).toHaveLength(5);
    for (const set of [...WARDENS.map((id) => getModelRecipe(id)?.anim?.set as string), phases[0] as string]) {
      const own = (['special1', 'special2', 'special3', 'roar', 'attack1', 'attack_heavy', 'leap', 'spin', 'channel', 'cast1', 'cast_ground', 'summon'] as AnimId[]).filter((a) => hasOwnClip(set, a));
      expect(own.length, set).toBeGreaterThanOrEqual(4);
      expect(own.filter((a) => a.startsWith('special')).length, set).toBeGreaterThanOrEqual(1);
    }
  });

  it('has only finite keys in its clips', () => {
    const sets = new Set([...ENEMIES, ...WARDENS].map((id) => getModelRecipe(id)?.anim?.set as string));
    for (const p of getModelRecipe(BOSS)?.anim?.phases ?? []) sets.add(p);
    for (const set of sets) for (const a of ANIM_IDS) {
      const c = getClipSrc(set, a);
      if (!c) continue;
      for (const [bone, keys] of Object.entries(c.tracks)) for (const k of keys ?? []) for (const v of k) if (typeof v === 'number' && !Number.isFinite(v)) throw new Error(`${set}/${a}/${bone}`);
    }
  });

  it('shows five different shapes of Nharos on one skeleton', () => {
    armForms();
    const s = [0, 1, 2, 3, 4].map(shape);
    for (const [i, q] of s.entries()) {
      expect(q.h, `form ${i + 1}`).toBeGreaterThan(1);
      for (const [j, o] of s.entries()) if (i < j) expect(Math.abs(q.h - o.h) + Math.abs(q.w - o.w), `${i + 1}/${j + 1}`).toBeGreaterThan(0.08);
    }
  });
});

describe('Reich der Finsternis pieces', () => {
  it('has a visual for every prop the region places', () => {
    const used = new Set<string>();
    for (const t of KEYS) for (const seed of [3, 11, 7919]) for (const p of room(THEMES[t], seed).props) used.add(p.def);
    for (const id of [...WARDENS, BOSS]) for (const p of arena(id).props) used.add(p.def);
    for (const id of used) if (id.startsWith('fi_')) expect(PROP_IDS, id).toContain(DB.props.get(id).visual);
    expect(used.size).toBeGreaterThan(12);
  });

  it('builds every prop with finite, unit normals and a phone sized mesh', () => {
    for (const id of PROP_IDS) for (let v = 0; v < variants(id); v++) checkGeometry(id, v, 3200);
  });

  it('builds every wall bay, walkway, set piece and the town beyond', () => {
    for (const t of KEYS) for (const c of ['low', 'mid', 'full'] as const) for (const w of [0, 1, 2, 3]) for (let v = 0; v < (w === 0 ? 1 : WALL_VARIANTS); v++) checkGeometry(wallId(t, c, w), v, 3200);
    for (const id of Object.values(WAY)) for (let v = 0; v < variants(id); v++) checkGeometry(id, v, 1500);
    // each of these stands once in its arena
    for (const id of Object.values(SET)) if (id !== SET.none) for (let v = 0; v < variants(id); v++) checkGeometry(id, v, 6000);
    for (const id of Object.values(FAR)) for (let v = 0; v < variants(id); v++) checkGeometry(id, v, 5500);
  });
});

describe('Reich der Finsternis light', () => {
  it('registers a kit, a profile per theme and every state of the fights', () => {
    expect(hasEnvironmentKit('finsternis')).toBe(true);
    for (const t of ['', '/fi_richthof', '/fi_knochenfeld', '/fi_sonnenhof', '/fi_schwelle', '/arena_seelenrichter', '/arena_knochenkoloss', '/arena_nharos']) for (const v of ['', ':eclipse']) expect(hasLightProfile(`finsternis${t}${v}`), t + v).toBe(true);
    for (const v of ['session', 'verdict', 'rising', 'split', 'court', 'faces', 'chains', 'corona']) expect(hasLightProfile('finsternis:' + v), v).toBe(true);
    // both arenas know a `split`; the court of Nharos asks with its theme first
    expect(hasLightProfile('finsternis/' + arena(BOSS).theme + ':split')).toBe(true);
  });

  it('keeps the one sun of the world', () => {
    for (const p of [...KEYS.map((t) => profileOf(t, null)), profileOf('richthof', 'richter'), profileOf('knochenfeld', 'koloss'), profileOf('sonnenhof', 'nharos')]) {
      expect(p.key.azimuth).toBe(-112);
      expect(p.key.elevation).toBe(50);
    }
  });
});

describe('Reich der Finsternis site', () => {
  it('knows its themes and arenas', () => {
    for (const t of KEYS) expect(fiTheme(room(THEMES[t], 5).theme)).toBe(t);
    expect(fiArena(room('fi_richthof', 5).tags)).toBeNull();
    expect(fiArena(arena(WARDENS[0]).tags)).toBe('richter');
    expect(fiArena(arena(WARDENS[1]).tags)).toBe('koloss');
    expect(fiArena(arena(BOSS).tags)).toBe('nharos');
  });

  it('is deterministic and leaves the room of the simulation alone', () => {
    const l = arena(WARDENS[1]);
    const before = JSON.stringify([l.props, Array.from(l.tiles), l.lights, l.hazards]);
    const read = (): string => {
      const f = forecourt(l);
      const s = readSite(f);
      return JSON.stringify([s, wallRuns(f, s), Array.from(plateTiles(f, s)), floorPlan(f, s, 'knochenfeld', 'koloss').seals]);
    };
    expect(read()).toBe(read());
    expect(JSON.stringify([l.props, Array.from(l.tiles), l.lights, l.hazards])).toBe(before);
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
    for (const t of KEYS) expect(WALL_HEIGHT[t].low).toBeLessThan(PLAYER * 0.6);
  });
});

describe('Reich der Finsternis room', () => {
  type Inside = { nothing: { mood: { x: number; y: number } }; arena: { flare: number } | null };

  it('flares with the strike of the eclipse and calms down again', () => {
    const env = new FiEnvironment(room('fi_schwelle', 11), ctx());
    const mood = (env as unknown as Inside).nothing.mood;
    run(env, 1);
    const calm = mood.x;
    env.handleEnv('eclipse_warn');
    run(env, 2);
    expect(mood.x).toBeLessThan(calm - 0.2);
    env.handleEnv('eclipse_strike');
    run(env, 0.2);
    expect(mood.x).toBeGreaterThan(0.6);
    run(env, 6);
    expect(mood.x).toBeCloseTo(calm, 1);
    env.dispose();
    expect(env.group.children).toHaveLength(0);
  });

  it('plays every state of the three arenas and leaves nothing behind', () => {
    for (const [id, states] of [[WARDENS[0], ['session', 'verdict']], [WARDENS[1], ['rising', 'split']], [BOSS, ['court', 'faces', 'chains', 'anchor_broken_1', 'split', 'corona', 'corona_ring', 'reset']]] as const) {
      const env = new FiEnvironment(arena(id), ctx());
      expect(env.group.getObjectByName('fi.arena'), id).toBeDefined();
      for (const s of states) {
        // light phases are profiles: the renderer blends them
        expect(env.handleEnv(s), s).toBe(false);
        run(env, 1);
      }
      env.dispose();
      expect(env.group.children).toHaveLength(0);
    }
  });

  it('raises the masks and the chains of Nharos and lets the anchors go with the disc', () => {
    const env = new FiEnvironment(arena(BOSS), ctx());
    const group = env.group.getObjectByName('fi.arena');
    const shown = (name: string): number => (group?.children ?? []).filter((c) => c.name === name && c.visible).length;
    run(env, 0.2);
    expect([shown(SET.face), shown(SET.chain), shown('fi_chain_anchor')]).toEqual([0, 0, 7]);
    env.handleEnv('faces');
    run(env, 3);
    expect(shown(SET.face)).toBe(9);
    env.handleEnv('anchor_broken_2');
    env.handleEnv('chains');
    run(env, 3);
    expect(shown(SET.chain)).toBe(5);
    env.handleEnv('corona');
    run(env, 5);
    expect([shown(SET.face), shown(SET.chain), shown('fi_chain_anchor')]).toEqual([0, 0, 0]);
    env.dispose();
  });

  it('draws its own hazards, leaves the fracture to the telegraphs and follows the tiles', () => {
    const l = room('fi_sonnenhof', 11);
    const env = new FiEnvironment(l, ctx());
    const own = env.owns.hazards as (id: string) => boolean;
    expect(own('hz_corruption_pool')).toBe(true);
    expect(own('hz_seal_fracture')).toBe(false);
    for (const h of l.hazards) for (const s of ['warn', 'on', 'off'] as const) env.handleHazard(h.id, s);
    expect(env.handleEnv('pool_1_25')).toBe(true);
    const i = Array.from(l.tiles).indexOf(Tile.Floor);
    env.setTile(i, Tile.Pit);
    env.setTile(i, Tile.Floor);
    run(env, 1);
    env.dispose();
  });

  // one case per room: each of them is a whole environment
  const ROOMS: [string, () => ReturnType<typeof room>][] = [...KEYS.map((t): [string, () => ReturnType<typeof room>] => [t, () => room(THEMES[t], 11)]), ...[BOSS, ...WARDENS].map((id): [string, () => ReturnType<typeof room>] => [id, () => arena(id)])];
  it.each(ROOMS)('stands inside the budget of one picture: %s', (_name, make) => {
    const env = new FiEnvironment(make(), ctx());
    let tris = 0;
    env.group.traverse((o) => {
      const g = (o as Mesh).geometry;
      if (g) tris += (g.index ? g.index.count : (g.getAttribute('position')?.count ?? 0)) / 3;
    });
    // the whole room; about a third of it is in view at once
    expect(tris).toBeLessThan(420000);
    env.dispose();
  });
});
