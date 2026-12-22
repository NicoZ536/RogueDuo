/** Region kits that draw the dangers of their rooms themselves: asleep, announced, active, over, and for whoever joins late. */
import { beforeAll, describe, expect, it } from 'vitest';
import { Color, Matrix4 } from 'three';
import type { InstancedMesh, Object3D } from 'three';
import '../../../../src/data/content';
import { DB, finalizeRegistry } from '../../../../src/data/registry';
import type { BossDef } from '../../../../src/data/types';
import '../../../../src/sim';
import { Tile } from '../../../../src/sim/api';
import type { HazardInst, RoomLayout } from '../../../../src/sim/api';
import { segmentTag } from '../../../../src/sim/regions/abgrund/segments';
import { generateRoom } from '../../../../src/sim/world/roomgen';
import type { EnvContext } from '../../../../src/render/env/environment';
import '../../../../src/render/env/kits/abgrund';
import type { ArenaDressing } from '../../../../src/render/env/kits/abgrund/arena';
import { AbgrundEnvironment } from '../../../../src/render/env/kits/abgrund/environment';
import { CRACKS } from '../../../../src/render/env/kits/abgrund/layer';
import type { VoidLayer } from '../../../../src/render/env/kits/abgrund/layer';
import '../../../../src/render/env/kits/aschelande';
import { AschelandeEnvironment } from '../../../../src/render/env/kits/aschelande/environment';
import { CRACK } from '../../../../src/render/env/kits/aschelande/lava';
import '../../../../src/render/env/kits/vergessene_wueste';
import { VwEnvironment } from '../../../../src/render/env/kits/vergessene_wueste/environment';
import '../../../../src/render/env/kits/versunkenes_reich';
import { Hazards } from '../../../../src/render/env/kits/versunkenes_reich/hazards';
import { RoomSignals } from '../../../../src/render/fx/signals';
import { QUALITY_PRESETS } from '../../../../src/render/quality';

beforeAll(() => finalizeRegistry());

const room = (scene: string, theme: string, seed: number): RoomLayout => generateRoom({ scene, region: DB.regions.get(scene), roomType: 'combat', roomId: 1, exits: 2, seed, theme } as Parameters<typeof generateRoom>[0]);
const arena = (scene: string, id: string, boss = false): RoomLayout => generateRoom({ scene, region: DB.regions.get(scene), roomType: boss ? 'boss' : 'miniboss', arena: (DB.enemies.get(id) as BossDef).arena, roomId: 1, exits: 1, seed: 3 } as Parameters<typeof generateRoom>[0]);
const ctx = (): EnvContext => ({ quality: { ...QUALITY_PRESETS.high }, reducedEffects: false, lights: { acquireLight: () => null, releaseLight: () => undefined, setProfile: () => undefined } }) as unknown as EnvContext;
const run = (env: { update(dt: number, t: number, x: number, y: number): void }, seconds: number): void => {
  for (let t = 0; t < seconds; t += 1 / 30) env.update(1 / 30, t, 20, 15);
};
/** Length of the three axes of instance `i`. */
const size = (o: Object3D | undefined, i: number): number[] => {
  const m = new Matrix4();
  (o as InstancedMesh).getMatrixAt(i, m);
  const e = m.elements; // extractBasis() answers with unit axes when one of them is flat
  return [0, 4, 8].map((k) => Math.hypot(e[k] as number, e[k + 1] as number, e[k + 2] as number));
};

describe('traps of the desert', () => {
  const trap = (id: number, def: string): HazardInst => ({ id, def, shape: 'circle', x: 10 + id * 3, y: 12, r: 1.2 });
  const hidden = (): string[] => DB.hazards.all().filter((h) => h.script === 'vw_hidden_trap').map((h) => h.id);
  function desert(): { env: VwEnvironment; part: (name: string) => Object3D | undefined; ids: number[] } {
    const l = room('vergessene_wueste', 'vw_stundenarchiv', 5);
    l.hazards = hidden().map((d, i) => trap(i + 1, d));
    const env = new VwEnvironment(l, ctx());
    return { env, part: (n) => env.group.getObjectByName(n), ids: l.hazards.map((h) => h.id) };
  }

  it('glimmer while armed, lie bolted while the lever holds them, and wake again', () => {
    const { env, part } = desert();
    run(env, 0.1);
    const ward = (): number => (part('vwa_trap_ward')?.visible ? (size(part('vwa_trap_ward'), 0)[2] as number) : 0);
    const bolt = (): number => (part('vwa_trap_bolt')?.visible ? (size(part('vwa_trap_bolt'), 0)[0] as number) : 0);
    expect([ward(), bolt()]).toEqual([1, 0]);
    env.handleEnv('vw_traps_off');
    run(env, 0.6);
    expect(ward()).toBe(0);
    expect(bolt()).toBeCloseTo(1, 5);
    env.handleEnv('vw_traps_on');
    run(env, 0.6);
    expect(ward()).toBeCloseTo(1, 5);
    expect(bolt()).toBe(0);
    env.dispose();
  });

  it('every kind flashes before it works, is pressed down while it does and rises after', () => {
    const { env, part, ids } = desert();
    expect(ids.length).toBeGreaterThan(1);
    for (let i = 0; i < ids.length; i++) {
      const lit = (): number => {
        let n = 0;
        env.group.traverse((o) => void (o.name === 'vwa_signal' && o.visible && n++));
        return n;
      };
      expect(lit()).toBe(0);
      env.handleHazard(ids[i] as number, 'warn', 1);
      let seen = 0;
      for (let k = 0; k < 20; k++) {
        env.update(1 / 30, k / 30, 20, 15);
        seen += lit();
      }
      expect(seen).toBeGreaterThan(8);
      env.handleHazard(ids[i] as number, 'on', 1);
      run(env, 0.5);
      expect(lit()).toBe(0);
      expect(size(part('vwa_trap_ward'), i)[2]).toBeLessThan(0.05);
      env.handleHazard(ids[i] as number, 'off', 0);
      run(env, 0.5);
      expect(size(part('vwa_trap_ward'), i)[2]).toBeCloseTo(1, 5);
    }
    env.dispose();
  });
});

describe('ground of the abyss', () => {
  const inside = (env: AbgrundEnvironment): { layer: VoidLayer; arena: ArenaDressing } => env as unknown as { layer: VoidLayer; arena: ArenaDressing };
  it('understands the names the simulation gives the segments of the pulpit', () => {
    const l = arena('abgrund', 'boss_stimme_der_leere', true);
    const env = new AbgrundEnvironment(l, ctx());
    const cracked = (): number => Array.from(l.tiles.keys()).filter((i) => inside(env).layer.level(i, CRACKS) === 1).length;
    const shafts = (): number => (inside(env).arena as unknown as { shaftN: number }).shaftN;
    let before = 0;
    for (const k of [1, 12]) {
      env.handleEnv(`ab_segment_warn_${segmentTag(k)}`);
      expect(cracked(), segmentTag(k)).toBeGreaterThan(before + 8);
      before = cracked();
      const n = shafts();
      env.handleEnv(`ab_segment_fallen_${segmentTag(k)}`);
      expect(shafts()).toBe(n + 1);
    }
    env.dispose();
  });
  it('a mirror slab is blind until the simulation calls it whole', () => {
    const env = new AbgrundEnvironment(arena('abgrund', 'ab_mb_spiegelzwilling'), ctx());
    env.handleEnv('ab_slab_broken_1');
    run(env, 6);
    expect(inside(env).arena.blindSlabs).toBe(1);
    env.handleEnv('ab_slab_whole_1');
    run(env, 2);
    expect(inside(env).arena.blindSlabs).toBe(0);
    env.dispose();
  });
});

describe('bridges of the Aschelande', () => {
  it('crack before they fall; what did not fall is whole again', () => {
    const l = room('aschelande', 'al_schlackenfelder', 4);
    const w = l.w;
    const cells = [0, 1, 2, 3].map((k) => 14 * w + 12 + k);
    for (const i of cells) l.tiles[i] = Tile.Bridge;
    l.hazards = [{ id: 71, def: 'hz_collapsing_bridge', shape: 'rect', x: 14, y: 14.5, r: 2, h: 0.5 }];
    const env = new AschelandeEnvironment(l, ctx());
    env.handleHazard(71, 'warn');
    for (const i of cells) expect(env.lava.level(i, CRACK)).toBeCloseTo(0.9, 5);
    // the partner stands on the next piece: that one is still about to go
    env.handleHazard(71, 'warn');
    env.setTile(cells[0] as number, Tile.Pit);
    env.handleHazard(71, 'on');
    for (const i of cells.slice(1)) expect(env.lava.level(i, CRACK)).toBeCloseTo(0.9, 5);
    env.handleHazard(71, 'on');
    for (const i of cells.slice(1)) expect(env.lava.level(i, CRACK)).toBe(0);
    env.dispose();
  });
});

describe('rafts of the sunken realm', () => {
  const light = { uAmb: { value: new Color() }, uKey: { value: new Color() } };
  const rafts = (h: Hazards): { id: number; head: number; s: number; x: number }[] => (h as unknown as { rafts: { id: number; head: number; s: number; x: number }[] }).rafts;
  const spare = (h: Hazards): unknown[] => (h as unknown as { spare: unknown[] }).spare;
  it('a slab of the throne hall that broke loose is a raft for a late guest, too, and not a second one', () => {
    const l = arena('versunkenes_reich', 'boss_letzter_koenig', true);
    const there = new Hazards(l, light, 'koenig');
    const free = spare(there).length;
    expect(free).toBeGreaterThan(0);
    const p = spare(there)[0] as { x: number; y: number };
    const at = { x: p.x, y: p.y };
    there.handle(500, 'warn', 1);
    l.hazards.push({ id: 500, def: 'hz_moving_platform', shape: 'rect', x: at.x - 3, y: at.y, r: 2.5, h: 7, dir: 0, phase: 0 });
    const late = new Hazards(l, light, 'koenig');
    expect(rafts(late).map((r) => [r.id, r.s, r.x])).toEqual(rafts(there).map((r) => [r.id, r.s, r.x]));
    expect(spare(late)).toHaveLength(free - 1);
    late.handle(500, 'on', 4, Math.PI);
    expect(rafts(late)[0]?.head).toBe(-1);
    there.dispose();
    late.dispose();
  });
});

describe('every danger a room of these regions can hold', () => {
  /** Told by the tiles, a telegraph, an entity or painted ground alone: there is no state to miss. */
  const OTHERWISE = new Set(['hz_lava', 'hz_ember_rain', 'hz_mod_blitz', 'hz_deep_water', 'hz_quicksand', 'hz_glass_shards', 'hz_dust_devil', 'hz_fire_field']);
  it('changes the picture when it is announced', () => {
    const DRAWN: Record<string, readonly string[]> = {
      aschelande: ['hz_geyser', 'hz_collapsing_bridge'],
      vergessene_wueste: ['hz_sandstorm', ...DB.hazards.all().filter((h) => h.script === 'vw_hidden_trap' || h.script === 'vw_shifting_room').map((h) => h.id)],
      versunkenes_reich: ['hz_flood', 'hz_current', 'hz_electrified_water', 'hz_moving_platform'],
    };
    for (const scene of Object.keys(DRAWN)) {
      const met = new Set<string>(DB.regions.get(scene).hazards);
      for (const theme of DB.regions.get(scene).themes) for (const seed of [1, 2, 3]) for (const h of room(scene, theme, seed).hazards) met.add(h.def);
      for (const id of met) if (!OTHERWISE.has(id)) expect(DRAWN[scene], `${scene}: ${id}`).toContain(id);
    }
  });
  it('the tide is left to the shared signs, the rest of the water to its kit', () => {
    const l = room('versunkenes_reich', 'vr_kronschleusen', 11);
    l.hazards = [{ id: 1, def: 'hz_flood', shape: 'rect', x: 10, y: 10, r: 0, h: 0 }, { id: 2, def: 'hz_current', shape: 'rect', x: 10, y: 10, r: 3, h: 2, dir: 0 }];
    const s = new RoomSignals();
    s.begin(l, { handleHazard() {}, owns: { hazards: (id: string) => id !== 'hz_flood' } } as never);
    expect(s.hazards.list.map((h) => h.look.kind)).toEqual(['tide']);
  });
});
