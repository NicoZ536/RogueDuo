/** Art of the abyss: creatures, clip sets, props, light, the void under the plates and the three arenas (without a GL context). */
import { beforeAll, describe, expect, it } from 'vitest';
import type { BufferAttribute } from 'three';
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
import { propVisuals } from '../../../../src/render/env/props';
import { getLightProfile, hasLightProfile } from '../../../../src/render/lighting/profile';
import '../../../../src/render/env/kits/abgrund';
import type { ArenaDressing } from '../../../../src/render/env/kits/abgrund/arena';
import type { Drifters } from '../../../../src/render/env/kits/abgrund/drifters';
import { AbgrundEnvironment } from '../../../../src/render/env/kits/abgrund/environment';
import { AIR, CRACKS, DECK } from '../../../../src/render/env/kits/abgrund/layer';
import type { VoidLayer } from '../../../../src/render/env/kits/abgrund/layer';
import { PHASE_KEYS } from '../../../../src/render/env/kits/abgrund/moods';
import { AB_THEMES, abArena } from '../../../../src/render/env/kits/abgrund/palette';
import { AB_PROP_IDS } from '../../../../src/render/env/kits/abgrund/props';
import { WEATHER } from '../../../../src/render/env/kits/abgrund/weather';

const SMALL = 'ab_splitterling';
const ENEMIES = [SMALL, 'ab_leerenklinge', 'ab_kristallhueter', 'ab_echoschuetze', 'ab_implosionskeim', 'ab_schwerkraftweber', 'ab_spaltrufer', 'ab_nachbild', 'ab_kettenschlepper'] as const;
/** What the enemies call into the room. */
const CALLED = ['ab_spaltriss', 'ab_resonanzkristall'] as const;
const RIFT = 'ab_mb_risswandler';
const TWIN = 'ab_mb_spiegelzwilling';
const BOSS = 'boss_stimme_der_leere';
const LEADERS = [RIFT, TWIN, BOSS] as const;
/** Every prop id the brief lists. */
const BRIEF = ['ab_crystal_spire', 'ab_crystal_cluster', 'ab_chain_link_giant', 'ab_chain_bridge', 'ab_ruin_arch_floating', 'ab_ruin_wall_tilted', 'ab_mirror_slab', 'ab_mirror_broken', 'ab_rift_tear', 'ab_void_lantern', 'ab_anchor_ring', 'ab_floating_rock', 'ab_pulpit_rail', 'ab_song_pipes', 'ab_statue_inverted', 'ab_stair_fragment', 'ab_bundring_pile', 'ab_gravity_pylon', 'ab_echo_bell', 'ab_debris_drift'];
const STATES: Record<string, string[]> = { [RIFT]: ['ab_riss_ganz', 'ab_riss_geteilt'], [TWIN]: ['ab_spiegel_heil', 'ab_spiegel_bruch'], [BOSS]: ['ab_kanzel_vers', 'ab_kanzel_stimmen', 'ab_kanzel_schweigen'] };
const PLAYER = 1.85;

beforeAll(() => finalizeRegistry());

const room = (theme: string, seed: number): RoomLayout => generateRoom({ scene: 'abgrund', region: DB.regions.get('abgrund'), roomType: 'combat', roomId: 1, exits: 2, seed, theme } as Parameters<typeof generateRoom>[0]);
const arena = (id: string): RoomLayout => generateRoom({ scene: 'abgrund', region: DB.regions.get('abgrund'), roomType: id === BOSS ? 'boss' : 'miniboss', arena: (DB.enemies.get(id) as BossDef).arena, roomId: 1, exits: 1, seed: 3 } as Parameters<typeof generateRoom>[0]);
const height = (id: string): number => getModel(id).height * DB.enemies.get(id).scale;
const ctx = (): EnvContext => ({ quality: { ...QUALITY_PRESETS.high }, reducedEffects: false, lights: { acquireLight: () => null, releaseLight: () => undefined, setProfile: () => undefined } }) as unknown as EnvContext;
const inside = (env: AbgrundEnvironment): { layer: VoidLayer; arena: ArenaDressing; drifters: Drifters } => env as unknown as { layer: VoidLayer; arena: ArenaDressing; drifters: Drifters };
const run = (env: AbgrundEnvironment, seconds: number): void => {
  for (let t = 0; t < seconds; t += 1 / 30) env.update(1 / 30, t, 20, 15);
};

describe('Der Abgrund creatures', () => {
  it('has an own model for every enemy, both wardens and the boss', () => {
    const ids = listModelIds();
    for (const id of [...ENEMIES, ...CALLED, ...LEADERS]) {
      expect(ids).toContain(id);
      expect(DB.enemies.get(id).model, id).toBe(id);
    }
  });

  it('stays inside the triangle budgets of the art direction', () => {
    for (const id of [...ENEMIES, ...CALLED]) expect(getModel(id).triangles, id).toBeLessThanOrEqual(id === SMALL ? 1900 : 4500);
    for (const id of LEADERS) expect(getModel(id).triangles, id).toBeLessThan(6000);
  });

  it('towers over the heroes with wardens and boss', () => {
    expect(height(BOSS)).toBeGreaterThanOrEqual(PLAYER * 3);
    expect(height(RIFT)).toBeGreaterThanOrEqual(PLAYER * 3);
    // the brief wants the reflection of a hero, twice: its scale of 1.5 keeps the pair below three heads of height
    expect(height(TWIN)).toBeGreaterThanOrEqual(PLAYER * 2.2);
    expect(height(SMALL)).toBeLessThan(PLAYER * 0.75);
  });

  it('gives every creature its own clip set and every boss own special moves', () => {
    for (const id of [...ENEMIES, ...CALLED]) expect(getModelRecipe(id)?.anim?.set, id).toMatch(/^ab_/);
    for (const id of LEADERS) {
      const hints = getModelRecipe(id)?.anim;
      expect(hints?.phases?.length, id).toBe((DB.enemies.get(id) as BossDef).phases.length);
      for (const set of [hints?.set as string, ...(hints?.phases ?? [])]) {
        const own = (['special1', 'special2', 'special3', 'roar', 'attack1', 'attack2', 'attack_heavy', 'cast1', 'cast2', 'cast_ground', 'channel', 'stunned', 'spawn', 'death'] as AnimId[]).filter((a) => hasOwnClip(set, a));
        expect(own.length, set).toBeGreaterThanOrEqual(8);
        expect(own.some((a) => a.startsWith('special')), set).toBe(true);
      }
    }
  });
});

describe('Der Abgrund props', () => {
  it('builds every piece of the kit with finite, unit normals and a phone sized mesh', () => {
    for (const id of BRIEF) expect(AB_PROP_IDS, id).toContain(id);
    for (const id of AB_PROP_IDS) for (let v = 0; v < (propVisuals.resolve(id).variants ?? 1); v++) {
      const g = propVisuals.geometry(id, v);
      expect(g, id).not.toBeNull();
      const p = g?.getAttribute('position') as BufferAttribute;
      const n = g?.getAttribute('normal') as BufferAttribute;
      expect(p.count / 3, id).toBeLessThan(2250);
      for (let i = 0; i < p.count; i++) {
        if (!Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))) throw new Error(`${id}/${v}: bad position ${i}`);
        if (Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) > 0.02) throw new Error(`${id}/${v}: normal ${i} not unit`);
      }
    }
  });

  it('has a visual for every prop the rooms place', () => {
    const missing = new Set<string>();
    for (const l of [...AB_THEMES.flatMap((t) => [1, 2, 3].map((s) => room(t, s * 7919))), ...LEADERS.map(arena)]) for (const p of l.props) if (p.def.startsWith('ab_') && !propVisuals.has(p.def)) missing.add(p.def);
    expect([...missing]).toEqual([]);
  });
});

describe('Der Abgrund looks', () => {
  it('registers a kit, a profile per theme and every phase of the fights', () => {
    expect(hasEnvironmentKit('abgrund')).toBe(true);
    for (const t of AB_THEMES) for (const v of ['', ':eclipse']) expect(hasLightProfile(`abgrund/${t}${v}`), t + v).toBe(true);
    for (const list of Object.values(STATES)) for (const s of list) expect(PHASE_KEYS.some((k) => k.endsWith(':' + s)), s).toBe(true);
  });

  it('keeps the one sun of the world', () => {
    for (const k of [...PHASE_KEYS, ...AB_THEMES.map((t) => 'abgrund/' + t), 'abgrund:eclipse']) {
      const p = getLightProfile(k);
      expect([p.key.azimuth, p.key.elevation], k).toEqual([-112, 50]);
    }
  });

  it('knows every weather of the region', () => {
    for (const w of (DB.regions.get('abgrund') as unknown as { weathers?: { id: string }[] }).weathers ?? []) expect(Object.keys(WEATHER), w.id).toContain(w.id);
    for (const w of ['void_drift', 'gravity_storm', 'echo_rain', 'stillness', 'none']) expect(WEATHER[w], w).toHaveLength(4);
  });

  it('tells the arenas apart', () => {
    expect(LEADERS.map((id) => abArena(arena(id)))).toEqual(['riss', 'spiegel', 'kanzel']);
    expect(abArena(room('ab_kanzel', 7919))).toBeNull();
  });
});

describe('Der Abgrund room', () => {
  it.each([...AB_THEMES])('builds %s without touching the room of the simulation', (t) => {
    const l = room(t, 15838);
    const before = JSON.stringify([l.props.length, Array.from(l.tiles), l.lights]);
    const env = new AbgrundEnvironment(l, ctx());
    expect(env.group.children.length).toBeGreaterThan(2);
    run(env, 0.4);
    expect(JSON.stringify([l.props.length, Array.from(l.tiles), l.lights])).toBe(before);
    // every gap of the floor is open sky below, every bridge a deck over it
    const { layer } = inside(env);
    l.tiles.forEach((k, i) => {
      if (k === Tile.Pit || k === Tile.Bridge) expect(layer.level(i, AIR), `${i}`).toBe(1);
      if (k === Tile.Bridge) expect(layer.level(i, DECK), `${i}`).toBe(1);
    });
    env.dispose();
  });

  it('opens the void where a tile falls and closes it when it returns', () => {
    const l = room('ab_schwebende_ruinen', 7919);
    const env = new AbgrundEnvironment(l, ctx());
    const { layer } = inside(env);
    const i = l.tiles.indexOf(Tile.Floor);
    env.setTile(i, Tile.Pit);
    expect(layer.level(i, AIR)).toBe(1);
    expect(layer.current(i, AIR)).toBeLessThan(1);
    run(env, 2);
    expect(layer.current(i, AIR)).toBeCloseTo(1, 1);
    env.setTile(i, Tile.Floor);
    run(env, 2);
    expect(layer.current(i, AIR)).toBeCloseTo(0, 1);
    env.dispose();
  });

  it('plays every state of the three arenas', () => {
    for (const id of LEADERS) {
      const l = arena(id);
      const env = new AbgrundEnvironment(l, ctx());
      for (const change of [...(STATES[id] as string[]), 'ab_crystals_on', 'ab_crystals_off', 'ab_quote_1', 'ab_quote_5', 'ab_kanzel_tilt', 'ab_gravity_warn', 'ab_gravity_on', 'ab_gravity_off', 'weather_echo_rain', 'eclipse']) {
        expect(() => env.handleEnv(change), change).not.toThrow();
        run(env, 0.5);
      }
      for (const h of l.hazards) for (const s of ['warn', 'on', 'off'] as const) expect(() => env.handleHazard(h.id, s, 0.5, 0)).not.toThrow();
      env.dispose();
    }
  });

  it('cracks exactly the segment that is about to fall, never the seal in the middle', () => {
    const l = arena(BOSS);
    const env = new AbgrundEnvironment(l, ctx());
    const { layer } = inside(env);
    const c = l.tags.center as { x: number; y: number };
    const cracked = (): number[] => Array.from(l.tiles.keys()).filter((i) => layer.level(i, CRACKS) === 1);
    expect(cracked()).toEqual([]);
    env.handleEnv('ab_segment_warn_seg_i0');
    const inner = cracked();
    expect(inner.length).toBeGreaterThan(10);
    const t = l.tags.seg_i0 as { x: number; y: number };
    for (const i of inner) {
      const x = (i % l.w) + 0.5 - c.x;
      const y = Math.floor(i / l.w) + 0.5 - c.y;
      expect(Math.hypot(x, y)).toBeGreaterThan(4.5);
      expect(x * (t.x - c.x) + y * (t.y - c.y)).toBeGreaterThan(0);
    }
    env.handleEnv('ab_segment_warn_seg_o3');
    expect(cracked().length).toBeGreaterThan(inner.length);
    env.dispose();
  });

  it('lets two chains go in the silence and blinds a broken mirror for its time', () => {
    const boss = new AbgrundEnvironment(arena(BOSS), ctx());
    expect(inside(boss).arena.chainsHolding).toBe(6);
    boss.handleEnv('ab_kanzel_schweigen');
    expect(inside(boss).arena.chainsHolding).toBe(4);
    boss.dispose();
    const twins = new AbgrundEnvironment(arena(TWIN), ctx());
    const { arena: hall } = inside(twins);
    twins.handleEnv('ab_slab_broken_0');
    run(twins, 1);
    expect(hall.blindSlabs).toBe(1);
    run(twins, 19.5);
    expect(hall.blindSlabs).toBe(0);
    twins.dispose();
  });
});
