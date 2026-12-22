/** Art of the forgotten desert: creatures, clip sets, props, looks, arena phases and the live room (without a GL context). */
import { beforeAll, describe, expect, it } from 'vitest';
import { Group } from 'three';
import type { BufferAttribute } from 'three';
import '../../../../src/data/content';
import { DB, finalizeRegistry } from '../../../../src/data/registry';
import type { AnimId, BossDef } from '../../../../src/data/types';
import '../../../../src/sim';
import type { RoomLayout } from '../../../../src/sim/api';
import { generateRoom } from '../../../../src/sim/world/roomgen';
import { QUALITY_PRESETS } from '../../../../src/render/quality';
import { hasOwnClip } from '../../../../src/render/anim';
import { getClipSrc } from '../../../../src/render/anim/clipsets';
import { getModel, getModelRecipe, listModelIds } from '../../../../src/render/models';
import type { EnvContext } from '../../../../src/render/env/environment';
import { hasEnvironmentKit } from '../../../../src/render/env/environment';
import { propVisuals } from '../../../../src/render/env/props';
import { getLightProfile, hasLightProfile } from '../../../../src/render/lighting/profile';
import '../../../../src/render/env/kits/vergessene_wueste';
import { VwEnvironment } from '../../../../src/render/env/kits/vergessene_wueste/environment';
import { PROFILE_KEYS, stormProfile } from '../../../../src/render/env/kits/vergessene_wueste/moods';
import { vwArena, vwTheme } from '../../../../src/render/env/kits/vergessene_wueste/palette';
import { floorPlan, groundStyle } from '../../../../src/render/env/kits/vergessene_wueste/floors';
import { ChunkedMesh } from '../../../../src/render/env/ink/chunks';
import { VW_PROP_IDS } from '../../../../src/render/env/kits/vergessene_wueste/props';

const SMALL = 'vw_buchkaefer';
const ENEMIES = [SMALL, 'vw_sandlaeufer', 'vw_stundenwaechter', 'vw_glasschuetze', 'vw_sandschreiber', 'vw_urnenhueterin', 'vw_truggestalt', 'vw_duenenbrecher', 'vw_namenloser'] as const;
const WARDENS = ['vw_mb_grabwaechter', 'vw_mb_skarabaeenmutter'] as const;
const BOSS = 'boss_sandverschlinger';
const THEMES = ['vw_duenenmeer', 'vw_begrabene_stadt', 'vw_grabkammern', 'vw_stundenarchiv', 'vw_glaswueste'] as const;
const PHASES: Record<string, string[]> = {
  vw_mb_grabwaechter: ['vw_gw_p1_sealed', 'vw_gw_p2_walls'],
  vw_mb_skarabaeenmutter: ['vw_sm_p1_brood', 'vw_sm_p2_torches'],
  boss_sandverschlinger: ['vw_sv_p1_buried', 'vw_sv_p2_archive', 'vw_sv_p3_maelstrom'],
};
/** Landmarks and moving stage machinery: few per room. */
const CENTRE = new Set(['vw_tower_top', 'vw_bookshelf_rail']);
const PLAYER = 1.85;

beforeAll(() => finalizeRegistry());

const room = (theme: string, seed: number): RoomLayout => generateRoom({ scene: 'vergessene_wueste', region: DB.regions.get('vergessene_wueste'), roomType: 'combat', roomId: 1, exits: 2, seed, theme } as Parameters<typeof generateRoom>[0]);
const arena = (id: string): RoomLayout => generateRoom({ scene: 'vergessene_wueste', region: DB.regions.get('vergessene_wueste'), roomType: id === BOSS ? 'boss' : 'miniboss', arena: (DB.enemies.get(id) as BossDef).arena, roomId: 1, exits: 1, seed: 3 } as Parameters<typeof generateRoom>[0]);
const height = (id: string): number => getModel(id).height * DB.enemies.get(id).scale;
const ctx = (): EnvContext & { asked: unknown[] } => {
  const asked: unknown[] = [];
  return { quality: { ...QUALITY_PRESETS.high }, reducedEffects: false, asked, lights: { acquireLight: () => null, releaseLight: () => undefined, setProfile: (p: unknown) => asked.push(p) } } as unknown as EnvContext & { asked: unknown[] };
};

describe('Vergessene Wüste creatures', () => {
  it('has an own model for every enemy, both wardens and the boss', () => {
    const ids = listModelIds();
    for (const id of [...ENEMIES, ...WARDENS, BOSS]) {
      expect(ids).toContain(id);
      expect(DB.enemies.get(id).model).toBe(id);
    }
  });

  it('stays inside the triangle budgets of the art direction', () => {
    for (const id of ENEMIES) expect(getModel(id).triangles, id).toBeLessThanOrEqual(id === SMALL ? 1900 : 4500);
    for (const id of WARDENS) expect(getModel(id).triangles, id).toBeLessThan(6000);
    // three bodies on one skeleton, of which one is on stage at a time
    expect(getModel(BOSS).triangles).toBeLessThan(8500);
  });

  it('towers over the heroes with wardens and boss', () => {
    expect(height(BOSS)).toBeGreaterThanOrEqual(PLAYER * 3);
    expect(height('vw_mb_grabwaechter')).toBeGreaterThanOrEqual(PLAYER * 3);
    // the mother is a beetle: long as a cart, not tall
    expect(height('vw_mb_skarabaeenmutter')).toBeGreaterThanOrEqual(PLAYER * 1.4);
    expect(height(SMALL)).toBeLessThan(PLAYER * 0.75);
  });

  it('gives every creature its own clip set and every boss own special moves', () => {
    for (const id of ENEMIES) expect(getModelRecipe(id)?.anim?.set, id).toMatch(/^vw_/);
    for (const id of [...WARDENS, BOSS]) {
      const hints = getModelRecipe(id)?.anim;
      for (const set of [hints?.set as string, ...(hints?.phases ?? [])]) {
        const own = (['special1', 'special2', 'special3', 'roar', 'attack1', 'attack_heavy', 'burrow', 'cast1', 'cast2', 'cast_ground', 'channel', 'stunned', 'spawn', 'death'] as AnimId[]).filter((a) => hasOwnClip(set, a));
        expect(own.length, set).toBeGreaterThanOrEqual(8);
        expect(own.some((a) => a.startsWith('special')), set).toBe(true);
      }
    }
  });

  it('shows exactly one body of the sand devourer per phase, in every clip', () => {
    const phases = getModelRecipe(BOSS)?.anim?.phases as string[];
    expect(phases).toHaveLength(3);
    expect((DB.enemies.get(BOSS) as BossDef).phases).toHaveLength(3);
    const seen = phases.map((set, phase) => {
      const on = [phase === 0, phase === 2, phase > 0];
      for (const a of ['idle', 'walk', 'run', 'attack1', 'attack2', 'attack_heavy', 'cast1', 'cast2', 'cast_ground', 'special1', 'special2', 'special3', 'channel', 'burrow', 'roar', 'stunned', 'spawn', 'death', 'hit'] as AnimId[]) {
        const t = getClipSrc(set, a).tracks;
        for (const [i, bone] of ['thigh_L.s', 'thigh_R.s', 'spine.s'].entries()) {
          const keys = t[bone];
          expect(keys, `${set}/${a}/${bone}`).toBeDefined();
          for (const k of keys ?? []) if (on[i]) expect(k[1], `${set}/${a}/${bone}`).toBeGreaterThan(0.1);
          else expect(k[1], `${set}/${a}/${bone}`).toBeLessThan(0.01);
        }
      }
      return set;
    });
    expect(new Set(seen).size).toBe(3);
  });
});

describe('Vergessene Wüste props', () => {
  it('builds every piece of the kit with finite, unit normals and a phone sized mesh', () => {
    expect(VW_PROP_IDS.length).toBeGreaterThanOrEqual(25);
    for (const id of VW_PROP_IDS) for (let v = 0; v < (propVisuals.resolve(id).variants ?? 1); v++) {
      const g = propVisuals.geometry(id, v);
      expect(g, id).not.toBeNull();
      const p = g?.getAttribute('position') as BufferAttribute;
      const n = g?.getAttribute('normal') as BufferAttribute;
      expect(p.count / 3, id).toBeLessThan(CENTRE.has(id) ? 3000 : 2250);
      for (let i = 0; i < p.count; i++) {
        if (!Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))) throw new Error(`${id}/${v}: bad position ${i}`);
        if (Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) > 0.02) throw new Error(`${id}/${v}: normal ${i} not unit`);
      }
    }
  });

  it('has a visual for every prop the rooms place', () => {
    const missing = new Set<string>();
    for (const l of [...THEMES.flatMap((t) => [1, 2, 3].map((s) => room(t, s * 7919))), ...Object.keys(PHASES).map(arena)]) for (const p of l.props) if (p.def.startsWith('vw_') && !propVisuals.has(p.def)) missing.add(p.def);
    expect([...missing]).toEqual([]);
  });
});

describe('Vergessene Wüste looks', () => {
  it('registers a kit, a profile per theme and every phase of the fights', () => {
    expect(hasEnvironmentKit('vergessene_wueste')).toBe(true);
    for (const t of THEMES) for (const v of ['', ':eclipse']) expect(hasLightProfile(`vergessene_wueste/${t}${v}`), t + v).toBe(true);
    for (const list of Object.values(PHASES)) for (const c of list) expect(hasLightProfile('vergessene_wueste:' + c), c).toBe(true);
  });

  it('keeps the one sun of the world, also in a storm', () => {
    for (const k of PROFILE_KEYS) {
      const p = getLightProfile(k);
      const s = stormProfile(p);
      for (const q of [p, s]) expect([q.key.azimuth, q.key.elevation]).toEqual([-112, 50]);
      expect(s.fog.density).toBeGreaterThan(p.fog.density);
    }
  });

  it('tells themes and arenas apart', () => {
    expect(new Set(THEMES.map(vwTheme)).size).toBe(5);
    expect(['vw_mb_grabwaechter', 'vw_mb_skarabaeenmutter', BOSS].map((id) => vwArena(arena(id).tags))).toEqual(['grab', 'lesesaal', 'rotunde']);
    expect(vwArena(room('vw_grabkammern', 7919).tags)).toBeNull();
  });
});

/** Luminance 0..255 of a CSS colour. */
const lum = (css: string): number => {
  const v = parseInt(css.slice(1), 16);
  return 0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255);
};

describe('Vergessene Wüste readability', () => {
  it('keeps the walkable sand calm: little contrast between its tones, no light rings', () => {
    for (const t of THEMES) {
      const g = groundStyle(vwTheme(t), undefined);
      expect(lum(g.earthLight) - lum(g.earthDark), t).toBeLessThan(26);
      expect(Math.abs(lum(g.moss) - lum(g.earth)), t).toBeLessThan(12);
      expect(g.dapples, t).toBe(0);
    }
  });

  it('lays quiet floors in the halls: joints and stones close to each other, above a mid tone', () => {
    for (const t of ['vw_grabkammern', 'vw_stundenarchiv'] as const) {
      const plan = floorPlan(room(t, 7919), vwTheme(t), null);
      expect(plan?.floors.length, t).toBe(2);
      for (const f of plan?.floors ?? []) {
        expect(lum(f.stone), t).toBeGreaterThan(120);
        expect(lum(f.stoneLight) - lum(f.stoneDark), t).toBeLessThan(40);
      }
    }
  });

  it('shows the bottom of a shaft instead of a black hole', () => {
    for (const t of THEMES) {
      const pit = groundStyle(vwTheme(t), undefined).pit;
      expect(pit, t).toBeDefined();
      expect(lum(pit?.floor ?? '#000000'), t).toBeGreaterThan(70);
      expect(lum(pit?.lip ?? '#000000'), t).toBeGreaterThan(lum(pit?.floor ?? '#ffffff'));
    }
  });

  it('gathers low pieces in wider cells than tall ones', () => {
    const geo = propVisuals.geometry('vw_urn_scroll', 0);
    expect(geo).not.toBeNull();
    const count = (tall: boolean): number => {
      const c = new ChunkedMesh(8, 16);
      if (geo) for (const x of [2, 10]) c.add(geo, x, 0, 2, 0, 1, 1, 0xffffff, tall);
      const g = new Group();
      c.build(g);
      const n = c.meshes.length;
      c.dispose();
      return n;
    };
    expect([count(true), count(false)]).toEqual([2, 1]);
  });
});

describe('Vergessene Wüste room', () => {
  // one case per theme: together they would come close to the time limit on a busy machine
  it.each([...THEMES])('builds %s without touching the room of the simulation', (t) => {
    const l = room(t, 15838);
    const before = JSON.stringify([l.props.length, Array.from(l.tiles), l.lights]);
    const env = new VwEnvironment(l, ctx());
    expect(env.group.children.length).toBeGreaterThan(2);
    for (let k = 0; k < 10; k++) env.update(1 / 30, k / 30, l.w / 2, l.h / 2);
    expect(JSON.stringify([l.props.length, Array.from(l.tiles), l.lights])).toBe(before);
    env.dispose();
  });

  it('plays every phase of the three arenas and the storm', () => {
    for (const [id, list] of Object.entries(PHASES)) {
      const l = arena(id);
      const c = ctx();
      const env = new VwEnvironment(l, c);
      for (const change of [...list, 'vw_storm_on', 'vw_storm_off', 'vw_traps_on', 'vw_traps_off', 'reset']) {
        expect(() => env.handleEnv(change), change).not.toThrow();
        for (let k = 0; k < 20; k++) env.update(1 / 30, k / 30, l.w / 2, l.h / 2);
      }
      for (const h of l.hazards) for (const s of ['warn', 'on', 'off'] as const) expect(() => env.handleHazard(h.id, s, 0.5)).not.toThrow();
      env.dispose();
    }
  });
});
