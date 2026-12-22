/** Art of the Aschelande: creatures, props, looks, staging, arena phases and the live room (without a GL context). */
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
import { armForms, FORMS } from '../../../../src/render/models/recipes/aschelande/forms';
import { getCompiledClip } from '../../../../src/render/anim/clipsets';
import { ANIM_IDS } from '../../../../src/data/types';
import { POSE_STRIDE, resetPose } from '../../../../src/render/models/rig';
import { sampleClip } from '../../../../src/render/anim/clip';
import { crust } from '../../../../src/render/models/recipes/aschelande/crust';
import type { EnvContext } from '../../../../src/render/env/environment';
import { hasEnvironmentKit } from '../../../../src/render/env/environment';
import { interactableVisuals, propVisuals } from '../../../../src/render/env/props';
import { TileField, isMass } from '../../../../src/render/env/ground/field';
import { hasLightProfile } from '../../../../src/render/lighting/profile';
import '../../../../src/render/env/kits/aschelande';
import { outlines } from '../../../../src/render/env/kits/aschelande/contour';
import { AschelandeEnvironment, BELL_AWAY, BELL_HIGH, BELL_LOW } from '../../../../src/render/env/kits/aschelande/environment';
import { channelCells, floorPlan } from '../../../../src/render/env/kits/aschelande/floors';
import { CRACK, LAVA } from '../../../../src/render/env/kits/aschelande/lava';
import { aschelandeLook } from '../../../../src/render/env/kits/aschelande/look';
import { MOODS } from '../../../../src/render/env/kits/aschelande/moods';
import { AL_THEMES } from '../../../../src/render/env/kits/aschelande/palette';
import { AL_PROP_IDS } from '../../../../src/render/env/kits/aschelande/props';
import { stageLayout } from '../../../../src/render/env/kits/aschelande/stage';

const ENEMIES = ['al_glutsoldat', 'al_schlackenschild', 'al_funkenschleuderer', 'al_aschenseherin', 'al_glutrufer', 'al_russklinge', 'al_zundertraeger', 'al_aschling', 'al_magmakoloss'] as const;
const WARDENS = ['al_mb_schlackenbestie', 'al_mb_aschepriester'] as const;
const BOSS = 'boss_malgrath';
/** Centre pieces that stand once in a room may cost more than scattered props. */
const CENTRE = new Set(['al_chain_mold', 'al_pyre', 'al_winch_chain']);
const PLAYER = 1.85;
/** Props named by the region brief. */
const BRIEF = ['al_obsidian_spire', 'al_basalt_column', 'al_basalt_column_broken', 'al_slag_heap', 'al_lava_crust', 'al_charred_tree', 'al_ash_dune', 'al_sword_hilt', 'al_sword_row', 'al_war_banner', 'al_siege_wreck', 'al_powder_keg', 'al_anvil', 'al_forge_furnace', 'al_chain_mold', 'al_chain_link', 'al_ember_brazier', 'al_pyre', 'al_cooling_trough', 'al_tally_stone', 'al_hollow_rank'];

beforeAll(() => finalizeRegistry());

const room = (theme: string, seed: number): RoomLayout => generateRoom({ scene: 'aschelande', region: DB.regions.get('aschelande'), roomType: 'combat', roomId: 1, exits: 2, seed, theme } as Parameters<typeof generateRoom>[0]);
const arena = (id: string): RoomLayout => generateRoom({ scene: 'aschelande', region: DB.regions.get('aschelande'), roomType: id === BOSS ? 'boss' : 'miniboss', arena: (DB.enemies.get(id) as BossDef).arena, roomId: 1, exits: 1, seed: 3 } as Parameters<typeof generateRoom>[0]);
const height = (id: string): number => getModel(id).height * DB.enemies.get(id).scale;
const ctx = (): EnvContext => ({ quality: { ...QUALITY_PRESETS.high }, reducedEffects: false, lights: { acquireLight: () => null, releaseLight: () => undefined } }) as unknown as EnvContext;

describe('Aschelande creatures', () => {
  it('has an own model for every enemy, both wardens and the boss', () => {
    const ids = listModelIds();
    for (const id of [...ENEMIES, ...WARDENS, BOSS]) {
      expect(ids).toContain(id);
      expect(DB.enemies.get(id).model).toBe(id);
    }
  });

  it('stays inside the triangle budgets of the art direction', () => {
    for (const id of ENEMIES) expect(getModel(id).triangles, id).toBeLessThanOrEqual(id === 'al_aschling' ? 1700 : 4000);
    for (const id of WARDENS) expect(getModel(id).triangles, id).toBeLessThan(6000);
    expect(getModel(BOSS).triangles).toBeLessThan(8500);
  });

  it('builds the main boss and both wardens at least three times as tall as a hero', () => {
    for (const id of [...WARDENS, BOSS]) expect(height(id), id).toBeGreaterThanOrEqual(PLAYER * 3);
    expect(height('al_aschling')).toBeLessThan(PLAYER * 0.75);
  });

  it('does not hang the head of the slag beast over the hero in front of it', () => {
    const { rig } = getModel('al_mb_schlackenbestie');
    const def = DB.enemies.get('al_mb_schlackenbestie');
    const scale = (getModelRecipe('al_mb_schlackenbestie')?.scale ?? 1) * def.scale;
    const head = (rig.index.get('head') as number) * 3;
    expect((rig.restWorld[head + 2] as number) * scale).toBeLessThan(def.radius + 0.5);
  });

  it('breaks a crust into the same outward facing floes every time and only burns where it is hot', () => {
    const make = (hot: boolean) => crust('body', [0, 0, 0], [0.5, 0.4, 0.6], { n: 30, seed: 5, colors: ['base', 'dark'], hollow: true, floor: -1, ...(hot ? { hot: [{ d: [0, 1, 0] as [number, number, number], a: 50 }] } : {}) });
    expect(JSON.stringify(make(true))).toBe(JSON.stringify(make(true)));
    expect(make(false).some((q) => (q.emissive ?? 0) > 0)).toBe(false);
    expect(make(true).filter((q) => (q.emissive ?? 0) > 0)).toHaveLength(1);
    let out = 0;
    let all = 0;
    for (const q of make(false)) if (q.shape === 'tris') for (let i = 0; i < q.tris.length; i += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = q.tris.slice(i, i + 9) as [number, number, number, number, number, number, number, number, number];
      expect(Number.isFinite(ax + ay + az + bx + by + bz + cx + cy + cz)).toBe(true);
      const n = [(by - ay) * (cz - az) - (bz - az) * (cy - ay), (bz - az) * (cx - ax) - (bx - ax) * (cz - az), (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)] as const;
      all++;
      if (n[0] * (ax + bx + cx) + n[1] * (ay + by + cy) + n[2] * (az + bz + cz) > 0) out++;
    }
    expect(all).toBeGreaterThan(200);
    expect(out / all).toBeGreaterThan(0.95);
  });

  it('shows the phase of a fight on the figure: parts let out or shed by the clip set of the phase', () => {
    for (const id of [...WARDENS, BOSS]) {
      const phases = getModelRecipe(id)?.anim?.phases as string[];
      expect(phases, id).toHaveLength((DB.enemies.get(id) as BossDef).phases.length);
      const { rig } = getModel(id);
      const pose = new Float32Array(rig.count * POSE_STRIDE);
      const scaleOf = (set: string, bone: string): number => {
        resetPose(pose, rig.count);
        const clip = getCompiledClip(set, ANIM_IDS.indexOf('idle'), rig);
        sampleClip(clip, 0.4, pose, 1);
        return pose[(rig.index.get(bone) as number) * POSE_STRIDE + 7] as number;
      };
      armForms(id);
      armForms(id);
      for (const f of FORMS[id] ?? []) for (const [bone, k] of Object.entries(f.bones)) {
        expect(phases.indexOf(f.set), f.set).toBeGreaterThan(0);
        expect(rig.index.get(bone), bone).toBeGreaterThanOrEqual(rig.baseCount);
        expect(scaleOf(phases[0] as string, bone), bone).toBeCloseTo(1, 5);
        expect(scaleOf(f.set, bone), bone).toBeCloseTo(k, 3);
      }
    }
  });

  it('gives every creature its own clip set and every boss own special moves', () => {
    const anims = new Set<AnimId>();
    for (const id of [...WARDENS, BOSS]) {
      const set = getModelRecipe(id)?.anim?.set as string;
      const own = (['special1', 'special2', 'special3', 'roar', 'attack1', 'attack_heavy', 'leap', 'spin', 'channel', 'cast1', 'cast_ground', 'summon'] as AnimId[]).filter((a) => hasOwnClip(set, a));
      for (const a of own) anims.add(a);
      expect(own.length, id).toBeGreaterThanOrEqual(4);
      expect(own.some((a) => a.startsWith('special')), id).toBe(true);
    }
    for (const id of ENEMIES) expect(getModelRecipe(id)?.anim?.set, id).toMatch(/^al_/);
  });
});

describe('Aschelande props', () => {
  it('builds every piece of the kit with finite, unit normals and a phone sized mesh', () => {
    const ids = AL_PROP_IDS;
    for (const id of BRIEF) expect(ids, id).toContain(id);
    for (const id of ids) for (let v = 0; v < (propVisuals.resolve(id).variants ?? 1); v++) {
      const g = propVisuals.geometry(id, v);
      expect(g, id).not.toBeNull();
      const p = g?.getAttribute('position') as BufferAttribute;
      const n = g?.getAttribute('normal') as BufferAttribute;
      expect(p.count / 3, id).toBeLessThan(CENTRE.has(id) ? 5200 : 2000);
      for (let i = 0; i < p.count; i++) {
        if (!Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))) throw new Error(`${id}/${v}: bad position ${i}`);
        if (Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) > 0.02) throw new Error(`${id}/${v}: normal ${i} not unit`);
      }
    }
  });

  it('shows the fire basins lit and dead', () => {
    const lit = interactableVisuals.geometry('al_ember_brazier', 1);
    const dead = interactableVisuals.geometry('al_ember_brazier', 0);
    expect(lit).not.toBeNull();
    expect(dead).not.toBeNull();
    expect(lit).not.toBe(dead);
  });
});

describe('Aschelande looks', () => {
  it('registers a kit, a profile per theme and every phase of the fights', () => {
    expect(hasEnvironmentKit('aschelande')).toBe(true);
    for (const t of AL_THEMES) for (const v of ['', ':eclipse', ':eclipse_on', ':seal_restore']) expect(hasLightProfile(`aschelande/${t}${v}`), t + v).toBe(true);
    for (const v of ['channels_closed', 'channels_open', 'channels_all', 'pyre_ablaze']) expect(hasLightProfile('aschelande/al_scheiterfeste:' + v)).toBe(true);
    for (const v of ['al_halde_ruhig', 'al_halde_aufgewuehlt']) expect(hasLightProfile('aschelande/al_aschefeld:' + v)).toBe(true);
    for (const v of ['al_kapelle_litanei', 'al_kapelle_oelung']) expect(hasLightProfile('aschelande/al_kettenschmiede:' + v)).toBe(true);
  });

  it('keeps the one sun of the world', () => {
    for (const t of AL_THEMES) {
      expect(MOODS[t].key.azimuth).toBe(-112);
      expect(MOODS[t].key.elevation).toBe(50);
    }
  });

  it('only plants and stages pieces that exist', () => {
    for (const t of AL_THEMES) for (const seed of [1, 2]) {
      const l = room(t, seed * 7919);
      const look = aschelandeLook(l);
      for (const s of look.species) expect(propVisuals.geometry(s.id, 0), s.id).not.toBeNull();
      for (const p of stageLayout(l).props) if (p.def.startsWith('al_')) {
        expect(propVisuals.has(p.def), p.def).toBe(true);
        const low = look.lowStandIn?.(p.def);
        if (low) expect(propVisuals.has(low), low).toBe(true);
      }
    }
  });
});

describe('Aschelande staging', () => {
  it('is deterministic and leaves the room of the simulation alone', () => {
    const l = room('al_glutwerke', 15838);
    const before = JSON.stringify([l.props.length, Array.from(l.tiles), l.lights]);
    expect(JSON.stringify(stageLayout(l).props)).toBe(JSON.stringify(stageLayout(l).props));
    expect(JSON.stringify([l.props.length, Array.from(l.tiles), l.lights])).toBe(before);
    expect(outlines(l, 2)).toEqual(outlines(l, 2));
  });

  it('never puts a full wall between the camera and the floor behind it', () => {
    for (const t of ['al_glutwerke', 'al_kettenschmiede', 'al_scheiterfeste', 'al_lavastrom']) {
      const l = room(t, 23757);
      let full = 0;
      for (const p of stageLayout(l).props) {
        if (!/^al_(hall|fort|basalt|fresco)_wall$/.test(p.def)) continue;
        full++;
        for (let d = 0.5; d <= 2.6; d += 0.7) {
          const y = Math.floor(p.y - d);
          if (y < 0) continue;
          const tile = l.tiles[y * l.w + Math.floor(p.x)] as number;
          expect([Tile.Floor, Tile.FloorAlt, Tile.Bridge, Tile.Cracked].includes(tile as never), `${t} ${p.x},${p.y}`).toBe(false);
        }
      }
      expect(full, t).toBeGreaterThan(4);
    }
  });

  it('shows every blocked tile next to open floor as a piece of masonry or rock', () => {
    const open = [Tile.Floor, Tile.FloorAlt, Tile.Bridge, Tile.Cracked] as number[];
    for (const t of ['al_glutwerke', 'al_kettenschmiede', 'al_scheiterfeste']) for (const seed of [11, 13, 14, 15]) {
      const l = room(t, seed);
      const pieces = stageLayout(l).props;
      const exits = Object.keys(l.tags).filter((k) => /^exit\d/.test(k)).map((k) => l.tags[k] as { x: number; y: number });
      for (let y = 1; y < l.h - 1; y++) for (let x = 1; x < l.w - 1; x++) {
        const i = y * l.w + x;
        if (l.tiles[i] !== Tile.Wall || ![i - 1, i + 1, i - l.w, i + l.w].some((j) => open.includes(l.tiles[j] as number))) continue;
        if (exits.some((e) => Math.hypot(e.x - x - 0.5, e.y - y - 0.5) < 3)) continue;
        expect(pieces.some((p) => Math.hypot(p.x - x - 0.5, p.y - y - 0.5) < 1.7 * p.scale), `${t}/${seed} ${x},${y}`).toBe(true);
      }
    }
  });

  it('keeps ash drifts off the ground where people fight', () => {
    for (const seed of [11, 12]) {
      const l = room('al_aschefeld', seed);
      for (const p of stageLayout(l).props) if (p.def === 'al_ash_dune') expect([Tile.Floor, Tile.FloorAlt].includes(l.tiles[Math.floor(p.y) * l.w + Math.floor(p.x)] as never)).toBe(false);
    }
  });

  it('keeps single blades (no collision, size of an enemy) at the edge of the field', () => {
    for (const seed of [11, 31, 61]) {
      const l = room('al_aschefeld', seed);
      const deep = new TileField(l.tiles, l.w, l.h, isMass, 3);
      for (const p of stageLayout(l).props) if (p.def === 'al_sword_hilt' && p.ent === 0) expect(deep.at(p.x, p.y)).toBeGreaterThanOrEqual(0.3);
    }
  });

  it('draws the floor of a fight lighter and with softer seams than the closed ground', () => {
    const lum = (c: string): number => [1, 3, 5].reduce((s, i, k) => s + parseInt(c.slice(i, i + 2), 16) * ([0.2126, 0.7152, 0.0722][k] as number), 0);
    for (const t of AL_THEMES) if (t !== 'al_aschefeld') {
      const plan = floorPlan(room(t, 11), t);
      expect(plan?.smooth, t).toBe(true);
      const [hall, second, , closed] = plan?.floors ?? [];
      if (!hall || !second || !closed) throw new Error(t);
      for (const f of [hall, second]) {
        expect(lum(f.stone) - lum(closed.stone), t).toBeGreaterThan(25);
        expect(lum(f.stone) - lum(f.ink as string), t).toBeLessThan(70);
        expect(lum(f.ink as string) - lum(closed.ink as string), t).toBeGreaterThan(15);
      }
    }
  });

  it('dresses the three arenas', () => {
    const yard = stageLayout(arena(BOSS)).props.map((p) => p.def);
    expect(yard.filter((d) => d === 'al_gate_house').length).toBeGreaterThanOrEqual(2);
    expect(yard.filter((d) => d === 'al_winch_chain')).toHaveLength(2);
    for (const d of ['al_fort_wall', 'al_hollow_far', 'al_graves_far']) expect(yard).toContain(d);
    const heap = stageLayout(arena('al_mb_schlackenbestie')).props.map((p) => p.def);
    for (const d of ['al_link_buried', 'al_slag_heap', 'al_vent']) expect(heap).toContain(d);
    const nave = stageLayout(arena('al_mb_aschepriester')).props.map((p) => p.def);
    for (const d of ['al_fresco_wall', 'al_lectern', 'al_chain_mold']) expect(nave).toContain(d);
  });

  it('lays grates over the channels of the yard and settles the pavings', () => {
    const l = arena(BOSS);
    const cells = channelCells(l);
    const plan = floorPlan(l, 'al_scheiterfeste');
    let grates = 0;
    for (let i = 0; i < cells.length; i++) if (cells[i]) {
      grates++;
      expect(plan?.cells[i]).toBe(3);
      expect(l.tiles[i]).toBe(Tile.FloorAlt);
    }
    expect(grates).toBeGreaterThan(40);
    expect(floorPlan(room('al_aschefeld', 7919), 'al_aschefeld')).toBeUndefined();
  });
});

describe('Aschelande room', () => {
  it('opens and closes a channel with the tiles of the fight', () => {
    const l = arena(BOSS);
    const env = new AschelandeEnvironment(l, ctx());
    const i = channelCells(l).indexOf(1);
    env.setTile(i, Tile.Lava);
    for (let k = 0; k < 90; k++) env.update(1 / 30, k / 30, 23, 20);
    expect(env.lava.level(i, LAVA)).toBeCloseTo(1, 2);
    env.setTile(i, Tile.FloorAlt);
    for (let k = 0; k < 120; k++) env.update(1 / 30, 3 + k / 30, 23, 20);
    expect(env.lava.level(i, LAVA)).toBeCloseTo(0, 2);
    env.dispose();
  });

  it('lets the bell down, draws it up and clears the view for a fight behind it', () => {
    const l = arena(BOSS);
    const env = new AschelandeEnvironment(l, ctx());
    const run = (s: number, x: number, y: number): void => {
      for (let k = 0; k < s * 30; k++) env.update(1 / 30, k / 30, x, y);
    };
    const bell = env.group.getObjectByName('al.bell');
    expect(bell).toBeDefined();
    run(2, 2, 34);
    expect(bell?.position.y).toBeCloseTo(BELL_HIGH, 3);
    const pyre = l.tags.pyre as { x: number; y: number };
    run(2, pyre.x, pyre.y - 6);
    expect(bell?.visible).toBe(false);
    expect(bell?.position.y).toBeCloseTo(BELL_AWAY, 3);
    expect(env.handleEnv('bell_down')).toBe(true);
    run(4, pyre.x, pyre.y - 6);
    expect(env.bellY).toBeCloseTo(BELL_LOW, 3);
    expect(bell?.visible).toBe(true);
    expect(env.handleEnv('bell_up')).toBe(true);
    run(4, 2, 34);
    expect(env.bellY).toBeCloseTo(BELL_HIGH, 3);
    // light phases are profiles: the renderer blends them
    expect(env.handleEnv('channels_open')).toBe(false);
    env.dispose();
  });

  it('tears the ground open before a geyser breaks through', () => {
    const l = arena('al_mb_schlackenbestie');
    const env = new AschelandeEnvironment(l, ctx());
    const h = l.hazards.find((x) => x.def === 'hz_geyser');
    expect(h).toBeDefined();
    if (!h) return;
    const i = Math.floor(h.y) * l.w + Math.floor(h.x);
    env.handleHazard(h.id, 'warn');
    for (let k = 0; k < 60; k++) env.update(1 / 30, k / 30, h.x, h.y);
    expect(env.lava.level(i, CRACK)).toBeGreaterThan(0.5);
    env.handleHazard(h.id, 'off');
    for (let k = 0; k < 120; k++) env.update(1 / 30, k / 30, h.x, h.y);
    expect(env.lava.level(i, CRACK)).toBeLessThan(0.05);
    env.dispose();
  });
});
