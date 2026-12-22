/** Art of the Frostkrone: creatures, props, looks, staging, arena phases and the live room (without a GL context). */
import { beforeAll, describe, expect, it } from 'vitest';
import type { BufferAttribute } from 'three';
import '../../../../src/data/content';
import { DB, finalizeRegistry } from '../../../../src/data/registry';
import { ANIM_IDS } from '../../../../src/data/types';
import type { AnimId, BossDef } from '../../../../src/data/types';
import '../../../../src/sim';
import { Tile } from '../../../../src/sim/api';
import type { RoomLayout } from '../../../../src/sim/api';
import { generateRoom } from '../../../../src/sim/world/roomgen';
import { hasOwnClip } from '../../../../src/render/anim';
import { sampleClip } from '../../../../src/render/anim/clip';
import { getCompiledClip } from '../../../../src/render/anim/clipsets';
import { bareGeometry, losesHeld } from '../../../../src/render/entities/disarm';
import type { EnvContext } from '../../../../src/render/env/environment';
import { hasEnvironmentKit } from '../../../../src/render/env/environment';
import { interactableVisuals, propVisuals } from '../../../../src/render/env/props';
import '../../../../src/render/env/kits/frostkrone';
import { pine } from '../../../../src/render/env/kits/frostkrone/field';
import { FrostkroneEnvironment } from '../../../../src/render/env/kits/frostkrone/environment';
import { CHASM, CRACKS, ICE, RIME } from '../../../../src/render/env/kits/frostkrone/layer';
import { TALL, frostkroneLook } from '../../../../src/render/env/kits/frostkrone/look';
import { MOODS } from '../../../../src/render/env/kits/frostkrone/moods';
import { FK_THEMES } from '../../../../src/render/env/kits/frostkrone/palette';
import { FK_PROP_IDS } from '../../../../src/render/env/kits/frostkrone/props';
import { abyssOf, isOpenAir, stageLayout } from '../../../../src/render/env/kits/frostkrone/stage';
import { hasLightProfile } from '../../../../src/render/lighting/profile';
import { getModel, getModelRecipe, listModelIds } from '../../../../src/render/models';
import { POSE_STRIDE, resetPose } from '../../../../src/render/models/rig';
import { slab } from '../../../../src/render/models/recipes/frostkrone/shared';
import { QUALITY_PRESETS } from '../../../../src/render/quality';

const ENEMIES = ['fk_frostling', 'fk_reifklinge', 'fk_gletscherschild', 'fk_zapfenschuetze', 'fk_schneeweberin', 'fk_klagefrau', 'fk_firnschleicher', 'fk_gletscherhauer', 'fk_kaeltelicht'] as const;
const WARDENS = ['fk_mb_eisgardist', 'fk_mb_frostwyrm'] as const;
const BOSS = 'boss_ylvara';
const PLAYER = 1.85;
/** Centre pieces that stand once in a room may cost more than scattered props. */
const CENTRE = new Set(['fk_wyrm_bones', 'fk_statue_king', 'fk_steel_gate', 'fk_ice_pillar_cracked', 'fk_ice_coffin']);

beforeAll(() => finalizeRegistry());

const region = () => DB.regions.get('frostkrone');
const room = (theme: string, seed: number): RoomLayout => generateRoom({ scene: 'frostkrone', region: region(), roomType: 'combat', roomId: 1, exits: 2, seed, theme } as Parameters<typeof generateRoom>[0]);
const arena = (id: string): RoomLayout => generateRoom({ scene: 'frostkrone', region: region(), roomType: id === BOSS ? 'boss' : 'miniboss', arena: (DB.enemies.get(id) as BossDef).arena, roomId: 1, exits: 1, seed: 3 } as Parameters<typeof generateRoom>[0]);
const height = (id: string): number => getModel(id).height * DB.enemies.get(id).scale;
const ctx = (): EnvContext => ({ quality: { ...QUALITY_PRESETS.high }, reducedEffects: false, lights: { acquireLight: () => null, releaseLight: () => undefined } }) as unknown as EnvContext;

describe('Frostkrone creatures', () => {
  it('has an own model for every enemy, both wardens and the boss', () => {
    const ids = listModelIds();
    for (const id of [...ENEMIES, ...WARDENS, BOSS]) {
      expect(ids).toContain(id);
      expect(DB.enemies.get(id).model).toBe(id);
    }
    expect(ids).toContain('fk_eisblock');
  });

  it('stays inside the triangle budgets of the art direction', () => {
    for (const id of ENEMIES) expect(getModel(id).triangles, id).toBeLessThanOrEqual(id === 'fk_frostling' ? 1500 : 4000);
    for (const id of WARDENS) expect(getModel(id).triangles, id).toBeLessThan(6000);
    expect(getModel(BOSS).triangles).toBeLessThan(8500);
  });

  it('builds the main boss and both wardens at least three times as tall as a hero', () => {
    for (const id of [...WARDENS, BOSS]) expect(height(id), id).toBeGreaterThanOrEqual(PLAYER * 3);
    expect(height('fk_frostling')).toBeLessThan(PLAYER * 0.5);
  });

  it('gives every creature a clip set of the region and every boss own moves', () => {
    const moves = ['special1', 'special2', 'special3', 'special4', 'roar', 'attack1', 'attack3', 'attack_heavy', 'spin', 'channel', 'cast1', 'cast2', 'cast_ground', 'summon', 'block'] as AnimId[];
    for (const id of ENEMIES) expect(getModelRecipe(id)?.anim?.set, id).toMatch(/^fk_/);
    for (const id of [...WARDENS, BOSS]) {
      const set = getModelRecipe(id)?.anim?.set as string;
      expect(moves.filter((a) => hasOwnClip(set, a)).length, id).toBeGreaterThanOrEqual(5);
    }
    for (const a of ['special1', 'special2', 'special3', 'special4'] as AnimId[]) expect(hasOwnClip('fk_ylvara', a), a).toBe(true);
    expect(getModelRecipe(BOSS)?.anim?.phases).toHaveLength((DB.enemies.get(BOSS) as BossDef).phases.length);
  });

  it('samples every clip of every creature to finite poses', () => {
    for (const id of [...ENEMIES, ...WARDENS, BOSS, 'fk_eisblock']) {
      const { rig } = getModel(id);
      const anim = getModelRecipe(id)?.anim;
      const pose = new Float32Array(rig.count * POSE_STRIDE);
      for (const set of new Set([anim?.set as string, ...((anim?.phases ?? []) as string[])])) for (let a = 0; a < ANIM_IDS.length; a++) {
        const clip = getCompiledClip(set, a, rig);
        for (const t of [0, 0.3, 0.9]) {
          resetPose(pose, rig.count);
          sampleClip(clip, t, pose, 1);
          if (!pose.every(Number.isFinite)) throw new Error(`${id}/${set}/${ANIM_IDS[a]} at ${t}`);
        }
      }
    }
  });

  it('sets the pane of an ice slab into its front, whichever way the outline runs', () => {
    const o: [number, number][] = [[-1, -1], [1, -1], [1.2, 1], [-0.8, 1.1]];
    for (const outline of [o, [...o].reverse()]) {
      const pane = slab('body', outline, 0.1, [0, 0, 0], [0, 0, 0])[1];
      if (pane?.shape !== 'tris') throw new Error('pane');
      const t = pane.tris as number[];
      expect(t).toHaveLength(4 * 9);
      for (let i = 0; i < t.length; i += 9) {
        const [ax, ay, az, bx, by, , cx, cy] = t.slice(i, i + 9) as [number, number, number, number, number, number, number, number];
        expect((bx - ax) * (cy - ay) - (cx - ax) * (by - ay)).toBeGreaterThan(0);
        expect(az).toBeGreaterThan(0.05);
      }
    }
  });

  it('puts the head of the Frostwyrm where the simulation looks for him', () => {
    const { rig, scale } = getModel('fk_mb_frostwyrm');
    const def = DB.enemies.get('fk_mb_frostwyrm');
    const z = (rig.restWorld[(rig.index.get('head') as number) * 3 + 2] as number) * scale * def.scale;
    expect(Math.abs(z)).toBeLessThan(def.radius * 0.5);
  });

  it('takes the slab from the shield bearer when it melts and leaves the man', () => {
    expect(losesHeld('fk_shield_melt')).toBe(true);
    expect(losesHeld('fk_shatter')).toBe(false);
    const t = getModel('fk_gletscherschild');
    const bare = bareGeometry(t);
    const n = bare?.getAttribute('position').count as number;
    expect(n).toBe(t.heldFrom);
    expect(n).toBeGreaterThan(600);
    expect(n).toBeLessThan(t.geometry.getAttribute('position').count - 300);
    expect(bareGeometry(t)).toBe(bare);
    // a creature without a held part has nothing to lose
    expect(bareGeometry(getModel('fk_frostling'))).toBeNull();
  });
});

describe('Frostkrone props', () => {
  it('shows the snowy side of the frozen pine to the sky', () => {
    const snow = pine(1).filter((p) => p.shape === 'tris').pop();
    if (snow?.shape !== 'tris') throw new Error('snow');
    const t = snow.tris as number[];
    for (let i = 0; i < t.length; i += 9) {
      const [ax, , az, bx, , bz, cx, , cz] = t.slice(i, i + 9) as [number, number, number, number, number, number, number, number, number];
      expect((bz - az) * (cx - ax) - (bx - ax) * (cz - az)).toBeGreaterThan(0);
    }
  });

  it('covers every prop of the region with finite, unit normals and a phone sized mesh', () => {
    const named = DB.props.all().filter((p) => p.region === 'frostkrone').map((p) => p.visual);
    expect(named.length).toBeGreaterThan(15);
    for (const v of named) expect(propVisuals.has(v), v).toBe(true);
    for (const id of FK_PROP_IDS) for (let v = 0; v < (propVisuals.resolve(id).variants ?? 1); v++) {
      const g = propVisuals.geometry(id, v);
      expect(g, id).not.toBeNull();
      const p = g?.getAttribute('position') as BufferAttribute;
      const n = g?.getAttribute('normal') as BufferAttribute;
      expect((g?.index?.count ?? p.count) / 3, id).toBeLessThan(CENTRE.has(id) ? 2800 : 1900);
      for (let i = 0; i < p.count; i++) {
        if (!Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))) throw new Error(`${id}/${v}: bad position ${i}`);
        if (Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) > 0.02) throw new Error(`${id}/${v}: normal ${i} not unit`);
      }
    }
  });

  it('lets every tall prop step aside for the heroes', () => {
    for (const p of DB.props.all()) if (p.region === 'frostkrone' && p.tall) expect(TALL.test(p.visual), p.visual).toBe(true);
  });

  it('shows braziers and lanterns lit and dead', () => {
    for (const id of ['fk_brazier', 'fk_lantern_procession']) {
      const lit = interactableVisuals.geometry(id, 1);
      expect(lit, id).not.toBeNull();
      expect(interactableVisuals.geometry(id, 0), id).not.toBe(lit);
    }
  });
});

describe('Frostkrone looks', () => {
  it('registers a kit, a profile per theme and every phase of the fights', () => {
    expect(hasEnvironmentKit('frostkrone')).toBe(true);
    for (const t of FK_THEMES) for (const v of ['', ':eclipse', ':eclipse_on', ':seal_restore', ':frost_spread', ':weather_blizzard']) expect(hasLightProfile(`frostkrone/${t}${v}`), t + v).toBe(true);
    for (const v of ['grat_ruhe', 'grat_sturm']) expect(hasLightProfile('frostkrone/fk_nordpass:' + v)).toBe(true);
    for (const v of ['galerie_wache', 'galerie_eis']) expect(hasLightProfile('frostkrone/fk_hochfirn:' + v)).toBe(true);
    for (const v of ['halle_still', 'halle_wiegenlied', 'halle_sturm', 'halle_nachklang']) expect(hasLightProfile('frostkrone/fk_stille_halle:' + v)).toBe(true);
  });

  it('keeps the one sun of the world', () => {
    for (const t of FK_THEMES) {
      expect(MOODS[t].key.azimuth).toBe(-112);
      expect(MOODS[t].key.elevation).toBe(50);
    }
  });

  it('only plants and stages pieces that exist, the same way every time', () => {
    for (const t of FK_THEMES) for (const seed of [1, 2]) {
      const l = room(t, seed * 7919);
      const before = JSON.stringify([l.props.length, Array.from(l.tiles), l.lights]);
      const staged = stageLayout(l);
      expect(JSON.stringify(stageLayout(l).props)).toBe(JSON.stringify(staged.props));
      expect(JSON.stringify([l.props.length, Array.from(l.tiles), l.lights])).toBe(before);
      const look = frostkroneLook(l, isOpenAir(l, abyssOf(l)));
      for (const s of look.species) expect(propVisuals.geometry(s.id, 0), s.id).not.toBeNull();
      expect(staged.props.length, t).toBeGreaterThan(l.props.length);
      for (const p of staged.props) if (p.def.startsWith('fk_')) {
        expect(propVisuals.has(p.def), p.def).toBe(true);
        const low = look.lowStandIn?.(p.def);
        if (low) expect(propVisuals.has(low), low).toBe(true);
      }
    }
  });

  it('dresses the three arenas', () => {
    const hall = stageLayout(arena(BOSS)).props.map((p) => p.def);
    expect(hall).toContain('fk_ice_coffin');
    expect(hall.filter((d) => d === 'fk_ice_pillar_cracked').length).toBeGreaterThanOrEqual(3);
    for (const id of WARDENS) expect(stageLayout(arena(id)).props.length, id).toBeGreaterThan(arena(id).props.length + 10);
  });
});

describe('Frostkrone room', () => {
  const live = (l: RoomLayout) => {
    const env = new FrostkroneEnvironment(l, ctx());
    const run = (s: number): void => {
      for (let k = 0; k < s * 30; k++) env.update(1 / 30, k / 30, l.w / 2, l.h / 2);
    };
    return { env, run };
  };

  it('breaks the outer ring of the hall away and keeps the ice of the centre', () => {
    const l = arena(BOSS);
    const { env, run } = live(l);
    const c = l.tags.coffin as { x: number; y: number };
    let out = -1;
    let near = -1;
    for (let i = 0; i < l.tiles.length; i++) {
      const d = Math.hypot((i % l.w) + 0.5 - c.x, Math.floor(i / l.w) + 0.5 - c.y);
      if (out < 0 && d > 14 && d < 17 && l.tiles[i] === Tile.Floor) out = i;
      if (near < 0 && d < 9 && l.tiles[i] === Tile.Ice) near = i;
    }
    expect(Math.min(out, near)).toBeGreaterThanOrEqual(0);
    expect(env.layer.current(out, CHASM)).toBe(0);
    env.setTile(out, Tile.Pit);
    expect(env.handleEnv('halle_ring_outer_broken')).toBe(false); // the light stays with the renderer
    run(3);
    expect(env.layer.current(out, CHASM)).toBeCloseTo(1, 2);
    expect(env.layer.current(near, CHASM)).toBe(0);
    expect(env.layer.current(near, ICE)).toBe(1);
    env.dispose();
  });

  it('follows the phases of the queen with weather and rime', () => {
    const l = arena(BOSS);
    const { env, run } = live(l);
    const ice = Array.from(l.tiles).indexOf(Tile.Ice);
    env.handleEnv('halle_still');
    run(1);
    expect(env.air).toBe('snow_still');
    env.handleEnv('halle_sturm');
    run(4);
    expect(env.air).toBe('blizzard');
    expect(env.layer.current(ice, RIME)).toBeCloseTo(0.4, 1);
    env.handleEnv('halle_nachklang');
    run(4);
    expect(env.air).toBe('diamond_dust');
    expect(env.layer.current(ice, RIME)).toBeCloseTo(0, 1);
    env.handleEnv('weather_clear_cold');
    expect(env.air).toBe('clear_cold');
    env.dispose();
  });

  it('whitens a freezing floor before it bites and cracks the ice that is about to fall', () => {
    const l = room('fk_nordpass', 7919);
    const i = Array.from(l.tiles).findIndex((t, k) => t === Tile.Floor && l.tiles[k + 1] === Tile.Floor && l.tiles[k + l.w] === Tile.Floor);
    const x = (i % l.w) + 0.5;
    const y = Math.floor(i / l.w) + 0.5;
    l.tiles[i] = Tile.Cracked;
    l.hazards.push({ id: 901, def: 'hz_freeze_zone', shape: 'circle', x, y, r: 2.4 } as RoomLayout['hazards'][number], { id: 902, def: 'hz_collapsing_ice', shape: 'circle', x, y, r: 1 } as RoomLayout['hazards'][number]);
    const { env, run } = live(l);
    env.handleHazard(901, 'warn', 1);
    run(3);
    const warn = env.layer.current(i, RIME);
    expect(warn).toBeGreaterThan(0.2);
    env.handleHazard(901, 'on', 1);
    run(3);
    expect(env.layer.current(i, RIME)).toBeGreaterThan(warn);
    env.handleHazard(901, 'off', 0);
    run(4);
    expect(env.layer.current(i, RIME)).toBeLessThan(0.05);
    const thin = env.layer.current(i, CRACKS);
    env.handleHazard(902, 'warn', 1);
    run(2);
    expect(env.layer.current(i, CRACKS)).toBeGreaterThan(thin);
    env.dispose();
  });
});
