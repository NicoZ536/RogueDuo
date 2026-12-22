/** Signs of a room (fx/signals): every hazard, force, weather and phase of the content has a picture, and it tells the truth. */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import '../../../src/data/content';
import { DB } from '../../../src/data/registry';
import type { BossDef } from '../../../src/data/types';
import type { FrameView, ViewEntity } from '../../../src/render/api';
import { DecalBatch, DecalShape, GlowBatch, ShapeBatch } from '../../../src/render/entities/batches';
import type { VisualContext } from '../../../src/render/entities/registries';
import type { EnvironmentInstance } from '../../../src/render/env/environment';
import '../../../src/render/env/kits/aschelande/moods';
import '../../../src/render/env/kits/abgrund/moods';
import '../../../src/render/env/kits/finsternis/moods';
import '../../../src/render/env/kits/frostkrone/moods';
import '../../../src/render/env/kits/versunkenes_reich/moods';
import '../../../src/render/env/kits/vergessene_wueste/moods';
import { FxKit } from '../../../src/render/fx/kit';
import { resolveFx } from '../../../src/render/fx/resolve';
import { RoomSignals, lastingEvents } from '../../../src/render/fx/signals';
import { flowCue, hazardLook, weatherLook } from '../../../src/render/fx/signals/data';
import { HazardState } from '../../../src/render/fx/signals/hazards';
import { inkShared } from '../../../src/render/ink/shared';
import { MoodDirector, moodOf } from '../../../src/render/lighting/moods';
import { getLightProfile, hasLightProfile } from '../../../src/render/lighting/profile';
import type { LightProfile } from '../../../src/render/lighting/profile';
import { EntFlag, EntKind, Tile } from '../../../src/sim/api';
import type { HazardInst, RoomLayout, SimEvent } from '../../../src/sim/api';
import { keepRoomState } from '../../../src/sim/core/room_state';
import { decodeLayout, encodeLayout } from '../../../src/net/replication';
import { cloudCentre } from '../../../src/sim/world/hazard_scripts';
import type { HazardRuntime } from '../../../src/sim/world/hazards';

const DT = 1 / 60;

function context(): VisualContext {
  const m = { elements: new Float32Array([1, 0, 0, 0, 0, 0.57, -0.82, 0, 0, 0.82, 0.57, 0, 0, 0, 0, 1]) };
  const ctx = {
    time: 1, dt: DT, decals: new DecalBatch(420, true, 2), shadows: new DecalBatch(192, false, 1), glows: new GlowBatch(64, 6), shapes: new ShapeBatch(64, 5),
    lights: { acquireLight: () => null, releaseLight() {}, addTransient() {} },
    camera: { camera: { matrixWorld: m }, focusX: 10, focusY: 10, sphereVisible: () => true },
    quality: { preset: 'high', particles: 1, weather: true }, reducedEffects: false, root: null,
  } as unknown as VisualContext;
  ctx.fx = new FxKit(ctx);
  return ctx;
}
const ent = (o: Partial<ViewEntity>): ViewEntity => ({ id: 1, kind: EntKind.Player, def: 0, x: 8, y: 10, z: 0, vx: 0, vy: 0, facing: 0, scale: 1, extra: 0, flags: 0, status: 0, hp: 1, maxHp: 1, shield: 0, ...o }) as unknown as ViewEntity;
function layout(hazards: HazardInst[] = [], o: Partial<RoomLayout> = {}): RoomLayout {
  return { roomId: 1, scene: 'fluesterwald', roomType: 'combat', theme: 'x', seed: 1, w: 24, h: 24, tiles: new Uint8Array(24 * 24).fill(Tile.Floor), props: [], hazards, lights: [], spawns: [], weather: 'none', darkness: 0, tags: {}, ...o };
}

/** Runs the signals for some seconds and records what they push in the last frame. */
class Room {
  readonly ctx = context();
  readonly s = new RoomSignals();
  readonly frame: FrameView = { time: 0, simTime: 0, roomId: 1, count: 2, ents: [ent({}), ent({ id: 2, x: 14, extra: 1 })], localEnt: 1, partnerEnt: 2, removed: [], soulEnergy: 0, bossHp: -1 };
  shapes: number[] = [];
  dirs: number[] = [];
  cards = 0;
  constructor(l: RoomLayout, env: Partial<EnvironmentInstance> | null = null) {
    this.s.begin(l, env as EnvironmentInstance | null);
  }
  run(seconds: number): this {
    const { ctx, frame } = this;
    const push = ctx.decals.push.bind(ctx.decals);
    const n = Math.max(1, Math.round(seconds / DT));
    for (let i = 0; i < n; i++) {
      ctx.time += DT;
      frame.time += DT;
      frame.simTime = frame.time;
      this.shapes = [];
      this.dirs = [];
      ctx.decals.begin(ctx.time);
      ctx.decals.push = ((...a: Parameters<typeof push>) => {
        this.shapes.push(a[0]);
        this.dirs.push(a[5]);
        push(...a);
      }) as typeof push;
      this.s.update(DT, frame, ctx, 10, 10);
      ctx.decals.push = push;
      ctx.fx!.update(DT);
      ctx.fx!.commit(ctx.time);
      this.cards = ctx.fx!.cards.used;
    }
    return this;
  }
  send(e: SimEvent): this {
    this.s.handleEvent(e);
    return this;
  }
}
const inst = (def: string, o: Partial<HazardInst> = {}): HazardInst => ({ id: 1, def, shape: 'circle', x: 10, y: 10, r: 2, ...o });

function sources(...dirs: string[]): { file: string; text: string }[] {
  const out: { file: string; text: string }[] = [];
  const walk = (d: string): void => {
    for (const f of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, f.name);
      if (f.isDirectory()) walk(p);
      else if (p.endsWith('.ts')) out.push({ file: p, text: readFileSync(p, 'utf8') });
    }
  };
  dirs.forEach(walk);
  return out;
}

describe('hazards', () => {
  it('everything that hurts or hampers on a fixed spot has a picture', () => {
    // told by telegraphs, tiles or entities instead
    const elsewhere = new Set(['fk_ice_floor', 'fk_frost_aura', 'fk_collapsing_ice', 'fk_blizzard_gust', 'fi_eclipse_pulse', 'fi_hollow_queue', 'fi_seal_fracture', 'hz_gravity_shift', 'hz_void_edge', 'storm_sand', 'storm_sand_small', 'wall_arcane_rail', 'hz_collapsing_bridge', 'hz_ember_rain', 'vr_raft', 'vr_deep_water', 'vr_current']);
    for (const def of DB.hazards.all()) {
      const l = hazardLook(def);
      if (def.script === 'random_strike' || elsewhere.has(def.visual)) continue;
      expect(l.kind, def.id).not.toBe('none');
    }
  });

  it('draws every hazard in both shapes and in every state without running over the batch', () => {
    for (const def of DB.hazards.all()) {
      const l = hazardLook(def);
      if (l.kind === 'none') continue;
      for (const shape of ['circle', 'rect'] as const) {
        const r = new Room(layout([inst(def.id, { shape, h: 1.2 })], l.kind === 'tide' ? { tiles: new Uint8Array(24 * 24).fill(Tile.FloorAlt) } : {}));
        r.run(0.5);
        if (l.kind !== 'floor' && l.kind !== 'tide') expect(r.shapes.length + r.cards, def.id + ' quiet').toBeGreaterThan(0);
        r.send({ t: 'hazard', id: 1, state: 'warn', dur: 1 }).run(0.5);
        expect(r.shapes.length, def.id + ' warn').toBeGreaterThan(0);
        r.send({ t: 'hazard', id: 1, state: 'on', dur: 1 }).run(0.5);
        expect(r.ctx.decals.used).toBeLessThan(40);
      }
    }
  });

  it('a pool follows its radius and dries up', () => {
    const r = new Room(layout([inst('hz_corruption_pool', { id: 7, r: 2.5 })])).run(0.2);
    const h = r.s.hazards.list[0]!;
    r.send({ t: 'env', change: 'pool_7_40' }).run(0.1);
    expect(h.r).toBeGreaterThan(2.5);
    expect(h.r).toBeLessThan(4);
    r.run(1.5);
    expect(h.r).toBeCloseTo(4, 1);
    r.send({ t: 'env', change: 'pool_7_0' }).send({ t: 'hazard', id: 7, state: 'off' }).run(1.5);
    expect(r.shapes.length).toBe(0);
  });

  it('a spore cloud is drawn where the simulation has it', () => {
    const def = DB.hazards.find('hz_spore_cloud')!;
    const i = inst('hz_spore_cloud', { phase: 1.3 });
    const r = new Room(layout([i])).run(3);
    const at = { x: 0, y: 0 };
    cloudCentre({ inst: i, def } as unknown as HazardRuntime, r.frame.simTime!, at);
    const h = r.s.hazards.list[0]!;
    expect(h.x).toBeCloseTo(at.x, 5);
    expect(h.y).toBeCloseTo(at.y, 5);
    expect(Math.hypot(h.x - 10, h.y - 10)).toBeCloseTo(def.params.driftRadius!, 5);
  });

  it('time bubbles tell slow from fast and do not mistake the slow mode for a warning', () => {
    const r = new Room(layout([inst('hz_distortion', { id: 1, phase: 0 }), inst('hz_distortion', { id: 2, x: 16, phase: 1 })]));
    r.send({ t: 'hazard', id: 1, state: 'warn' }).send({ t: 'hazard', id: 2, state: 'on' }).run(0.2);
    expect(r.shapes).toEqual([DecalShape.Dial, DecalShape.Dial]);
    expect(r.s.hazards.list.map((h) => h.state)).toEqual([HazardState.On, HazardState.On]);
  });

  it('pairs rifts by their glyph; one that goes out takes its partner along', () => {
    const r = new Room(layout([inst('hz_teleport_field', { id: 1, phase: 0 }), inst('hz_teleport_field', { id: 2, phase: 2 }), inst('hz_teleport_field', { id: 3, phase: 2 }), inst('hz_teleport_field', { id: 4, phase: 0 })]));
    const [a, b, c, d] = r.s.hazards.list;
    expect(a!.peer).toBe(d);
    expect(b!.peer).toBe(c);
    r.run(0.1);
    expect(r.shapes.filter((s) => s === DecalShape.Vortex)).toHaveLength(4);
    r.send({ t: 'hazard', id: 2, state: 'off' }).run(0.1);
    expect(r.shapes.filter((s) => s === DecalShape.Vortex)).toHaveLength(2);
  });

  it('leaves to a kit what it draws itself, but keeps the direction of a storm', () => {
    const wind: number[] = [];
    const l = layout([inst('hz_quicksand', { id: 1 }), inst('hz_sandstorm', { id: 2, r: 30 })]);
    const r = new Room(l, { handleHazard() {}, handleWind: (d: number) => void wind.push(d) });
    expect(r.s.hazards.list).toHaveLength(1);
    r.send({ t: 'hazard', id: 2, state: 'warn', dur: 4, dir: 2.4 }).run(0.6);
    expect(r.shapes).toContain(DecalShape.Arrow);
    expect(wind).toEqual([2.4]);
    const some = new Room(l, { handleHazard() {}, owns: { hazards: (id) => id === 'hz_sandstorm' } });
    expect(some.s.hazards.list.map((h) => h.look.kind)).toContain('zone');
  });
});

describe('forces with a direction', () => {
  it('arrows point along the pull for the whole warning, strokes for the whole pull', () => {
    const r = new Room(layout());
    expect(r.s.handleEvent({ t: 'vfx', fx: 'ab_gravity_arrow', x: 12, y: 12, dir: 0.785, scale: 12, dur: 3 })).toBe(true);
    for (const at of [0.3, 2.4]) {
      r.run(at);
      const arrows = r.dirs.filter((_, i) => r.shapes[i] === DecalShape.Arrow);
      expect(arrows.length).toBeGreaterThan(6);
      expect(arrows.every((d) => d === 0.785)).toBe(true);
    }
    r.send({ t: 'vfx', fx: 'ab_gravity_pull', x: 12, y: 12, dir: 0.785, dur: 6 }).run(5.5);
    expect(r.shapes).toContain(DecalShape.Stream);
    expect(r.s.flow.running).toBe(true);
    r.send({ t: 'env', change: 'ab_gravity_off' }).run(1.5);
    expect(r.shapes).toHaveLength(0);
  });
  it('no arrow lies on a wall or over a hole', () => {
    const l = layout();
    l.tiles.fill(Tile.Pit);
    const r = new Room(l).send({ t: 'vfx', fx: 'wind_warn_sand', x: 12, y: 12, dir: 0, dur: 3 }).run(0.5);
    expect(r.shapes).not.toContain(DecalShape.Arrow);
  });
  it('knows a cue for every announcement of the simulation', () => {
    for (const id of ['ab_gravity_arrow', 'ab_gravity_pull', 'ab_gravity_off', 'wind_warn_sand', 'vw_storm_on', 'vw_storm_off']) expect(flowCue(id), id).toBeDefined();
  });
});

describe('weather and sight', () => {
  it('every weather of the content is known', () => {
    const ids = new Set<string>();
    for (const { text } of sources('src/data/content/world', 'src/sim/world', 'src/sim/regions')) {
      for (const m of text.matchAll(/weather(?::| =) '([a-z_]+)'/g)) ids.add(m[1]!);
      for (const m of text.matchAll(/weather: \[([^\]]+)\]/g)) for (const q of m[1]!.matchAll(/'([a-z_]+)'/g)) ids.add(q[1]!);
      for (const m of text.matchAll(/AB_WEATHER = \[([^\]]+)\]/g)) for (const q of m[1]!.matchAll(/'([a-z_]+)'/g)) ids.add(q[1]!);
    }
    expect(ids.size).toBeGreaterThan(10);
    // clear forest air and the kits with air of their own (Aschelande, Versunkenes Reich)
    const own = new Set(['mist', 'fireflies', 'heat_haze', 'smoke_wall', 'caustics', 'mist_lake']);
    expect([...ids].filter((id) => weatherLook(id) === undefined && !own.has(id))).toEqual([]);
  });
  it('follows the room, changes on demand and respects the setting', () => {
    const r = new Room(layout([], { weather: 'snow_still' })).run(0.1);
    expect(r.s.weather.mesh.visible).toBe(true);
    r.send({ t: 'env', change: 'weather_blizzard' }).run(2);
    expect(r.s.weather.id).toBe('blizzard');
    r.ctx.quality.weather = false;
    r.run(0.1);
    expect(r.s.weather.mesh.visible).toBe(false);
    expect(new Room(layout([], { weather: 'snow_still' }), { handleHazard() {} }).run(0.1).s.weather.mesh.visible).toBe(false);
  });
  it('darkness reaches the shader, by layout, by event and by a change of the shared layout', () => {
    const l = layout([], { darkness: 1 });
    const r = new Room(l).run(0.1);
    expect(inkShared.uGloom.value.x).toBeGreaterThan(0.8);
    const near = inkShared.uGloom.value.y;
    r.send({ t: 'env', change: 'darkness_20' }).run(4);
    expect(inkShared.uGloom.value.x).toBeLessThan(0.4);
    expect(inkShared.uGloom.value.y).toBeGreaterThan(near);
    l.darkness = 0;
    r.run(6);
    expect(inkShared.uGloom.value.x).toBe(0);
  });
  it('the eclipse closes from the rim and never shuts the middle', () => {
    const r = new Room(layout()).send({ t: 'env', change: 'eclipse_warn' }).run(0.5);
    const wide = inkShared.uGloomRing.value.z;
    r.run(2.4);
    expect(inkShared.uGloomRing.value.z).toBeLessThan(wide);
    expect(inkShared.uGloomRing.value.z).toBeGreaterThan(4);
    r.run(3);
    expect(inkShared.uGloomRing.value.w).toBe(0);
  });
  it('the ring takes its time from the telegraph, opens when called off, and leaves small pulses to their telegraph', () => {
    const pulse = (r: number, dur: number): SimEvent => ({ t: 'telegraph', id: 77, shape: { k: 'ring', r, inner: r - 1.2 }, x: 10, y: 8, dir: 0, dur, hostile: true, style: 'boss' });
    const ring = inkShared.uGloomRing.value;
    const r = new Room(layout()).send({ t: 'env', change: 'eclipse_warn' }).send(pulse(16, 6)).run(4);
    expect(ring.z).toBeGreaterThan(6);
    expect(ring.w).toBeGreaterThan(0.5);
    r.send({ t: 'telegraphEnd', id: 77 }).run(0.6);
    expect(ring.w).toBe(0);
    r.send({ t: 'env', change: 'eclipse_warn' }).send(pulse(5, 1.5)).run(1);
    expect(ring.w).toBe(0);
  });
});

describe('standing pictures', () => {
  const row = (r: Room, at: number): void => {
    for (let k = 0; k < 4; k++) for (const side of [-1, 1]) r.send({ t: 'vfx', fx: 'court_row', x: 4 + k * 4, y: at + side * 2.4, dir: side > 0 ? -Math.PI / 2 : Math.PI / 2, scale: 1 });
  };
  it('courtiers glide with the lane instead of multiplying, and leave with the audience', () => {
    const r = new Room(layout());
    for (let i = 0; i < 8; i++) {
      row(r, 8 + i);
      r.run(0.5);
      expect(r.s.standing.court.filter((c) => c.on)).toHaveLength(8);
    }
    expect(r.s.standing.court.filter((c) => c.on && c.dir > 0).every((c) => Math.abs(c.y - (15 - 2.4)) < 0.05)).toBe(true);
    r.send({ t: 'env', change: 'lk_ewige_audienz_ende' }).run(1.5);
    expect(r.s.standing.court.some((c) => c.on)).toBe(false);
  });
  it('a soul echo stands for the seconds it was given', () => {
    const r = new Room(layout()).send({ t: 'vfx', fx: 'soul_echo', x: 9, y: 9, dur: 4 }).run(3.8);
    expect(r.s.standing.activeEcho).not.toBeNull();
    expect(r.shapes).toContain(DecalShape.Gauge);
    r.run(0.4);
    expect(r.s.standing.activeEcho).toBeNull();
  });
  it('the seal stands while the boss is shielded and breaks with it', () => {
    const r = new Room(layout());
    const boss = ent({ id: 9, kind: EntKind.Enemy, flags: EntFlag.Shielded });
    r.frame.ents.push(boss);
    r.frame.count = 3;
    r.send({ t: 'vfx', fx: 'shield_holy_seal', x: 8, y: 10, ent: 9, scale: 5 }).run(6);
    expect(r.shapes).toContain(DecalShape.Sun);
    boss.flags = 0;
    r.run(0.2);
    expect(r.shapes).not.toContain(DecalShape.Sun);
  });
  it('every sender of a soul echo gives its time in dur', () => {
    let n = 0;
    for (const { file, text } of sources('src/sim')) for (const m of text.matchAll(/vfx\('soul_echo',([^;]+)\);/g)) {
      n++;
      expect(m[1]!.replace(/\((?:[^()]|\([^()]*\))*\)/g, '').split(',').length, file).toBe(6);
    }
    expect(n).toBeGreaterThanOrEqual(9);
  });
  it('the bond joins both heroes and lets go again', () => {
    const r = new Room(layout()).send({ t: 'env', change: 'bond_far_warn' }).run(0.3);
    expect(r.ctx.fx!.ribbons.used).toBeGreaterThan(20);
    r.send({ t: 'env', change: 'bond_near' }).run(0.3);
    expect(r.ctx.fx!.ribbons.used).toBeGreaterThan(60);
    r.send({ t: 'env', change: 'bond_normal' }).run(1);
    expect(r.ctx.fx!.ribbons.used).toBe(0);
  });
});

describe('moods', () => {
  it('no phase of a boss or warden passes without light of its own', () => {
    const missing: string[] = [];
    const themed = (scene: string, change: string): boolean => DB.regions.all().some((r) => r.themes.some((t) => hasLightProfile(scene + '/' + (typeof t === 'string' ? t : (t as { id: string }).id) + ':' + change)));
    // answered by the scenery of the kit (water, stirred ash)
    const scenery = /^(gw|hd)_|^al_halde|^al_kapelle/;
    for (const { file, text } of sources('src/data/content/enemies')) {
      const scene = /enemies[\\/](\w+)/.exec(file)![1]!;
      for (const m of text.matchAll(/arenaState: '([^']+)'/g)) if (!moodOf(m[1]!) && !hasLightProfile(scene + ':' + m[1]!) && !themed(scene, m[1]!) && !scenery.test(m[1]!)) missing.push(scene + ':' + m[1]!);
    }
    expect(missing).toEqual([]);
  });
  it('seals and eclipses work in every region, "seal_restored" like "seal_restore"', () => {
    for (const scene of ['fluesterwald', 'aschelande', 'versunkenes_reich', 'frostkrone', 'vergessene_wueste', 'abgrund', 'finsternis']) {
      const base = getLightProfile(scene);
      const d = new MoodDirector();
      d.begin(base, scene, '');
      for (const c of ['eclipse_on', 'seal_break', 'seal_restore']) {
        const p = d.change(c)!.profile;
        expect(p, scene + c).not.toBe(base);
        // one sun for the whole world
        expect(p.key.azimuth).toBe(base.key.azimuth);
        expect(p.key.elevation).toBe(base.key.elevation);
      }
      const restored = d.change('seal_restored')!.profile;
      expect(restored).toBe(d.change('seal_restore')!.profile);
      expect(d.change('normal')!.profile).toBe(base);
    }
  });
  it('a passing mood gives way to the one that was there before', () => {
    const base = getLightProfile('abgrund');
    const d = new MoodDirector();
    d.begin(base, 'abgrund', '');
    const verse = d.change('ab_kanzel_vers')!.profile;
    expect(d.change('ab_quote_2')!.profile).not.toBe(verse);
    expect(d.update(1)).toBeNull();
    expect(d.update(2)!.profile).toBe(verse);
    expect(d.update(5)).toBeNull();
    expect(d.change('no_such_change')).toBeNull();
  });
});

describe('light of a cutscene', () => {
  const start = () => {
    const base = getLightProfile('fluesterwald');
    const d = new MoodDirector();
    d.begin(base, 'fluesterwald', '');
    return { base, d };
  };

  it('ends with the cutscene', () => {
    const { base, d } = start();
    expect(d.change('eclipse_on', true)!.profile).not.toBe(base);
    expect(d.change('cutscene_end', true)!.profile).toBe(base);
    expect(d.change('cutscene_end', true)).toBeNull();
  });

  it('keeps what the fight set before or meanwhile', () => {
    const { d } = start();
    const boss = d.change('boss')!.profile;
    d.change('eclipse_on', true);
    expect(d.change('cutscene_end', true)!.profile).toBe(boss);
    d.change('eclipse_on', true);
    expect(d.change('seal_restored')).toBeNull(); // hidden behind the picture
    const after = d.change('cutscene_end', true)!.profile;
    expect(after).not.toBe(boss);
    expect(after).toBe(d.change('seal_restored')!.profile);
  });
});

describe('vocabulary of the regions', () => {
  it('a prefix never overrules a word that names an element', () => {
    const want: Record<string, string> = {
      al_brazier_lit: 'fire', al_magma_breath: 'fire', al_scheiterhaufen_blast: 'fire', al_volley_rain: 'fire', al_brandmal_mark: 'fire',
      fi_devour_maw: 'void', fi_darkness_wall: 'shadow', fi_bond_crimson: 'blood', fi_lantern_snuff: 'fire', fk_ice_prison: 'frost', ab_gravity_well: 'void',
    };
    for (const [id, el] of Object.entries(want)) expect(resolveFx(id).element, id).toBe(el);
  });
  it('no effect of Finsternis borrows the cyan of the souls without saying so', () => {
    const ids = new Set<string>();
    for (const { text } of sources('src/sim', 'src/data/content')) for (const m of text.matchAll(/'((?:fi|al|ab|fk|fw|vw|vr)_[a-z0-9_]+)'/g)) ids.add(m[1]!);
    const soul = /soul|seele|echo|ghost|legion|voice|memory|geleit|song|chorus|bond|link|totem|tether|roll|despawn|revive/;
    expect([...ids].filter((id) => resolveFx(id).element === 'soul' && !soul.test(id))).toEqual([]);
  });
  it('cut ropes, weak spots and darts have pictures of their own', () => {
    expect(resolveFx('chain_break').recipe).toBe('snap');
    expect(resolveFx('ab_chain_snap').recipe).toBe('snap');
    expect(resolveFx('chain_soul').recipe).toBe('chain');
    expect(resolveFx('weak_hit').recipe).toBe('weak');
    expect(resolveFx('trap_dart_volley')).toMatchObject({ recipe: 'darts', element: 'physical' });
  });
});

describe('who comes later sees the same room', () => {
  /** What the host sends to somebody who joins now. */
  const sent = (l: RoomLayout): RoomLayout => decodeLayout(JSON.parse(JSON.stringify(encodeLayout(l))) as ReturnType<typeof encodeLayout>);
  const join = (l: RoomLayout, env: Partial<EnvironmentInstance> | null = null): Room => {
    const r = new Room(l, env);
    for (const e of lastingEvents(l)) r.send(e);
    return r;
  };
  /** Kits of the forest, the frost and the abyss leave less of a room's own darkness to the shared picture. */
  const soft: Partial<EnvironmentInstance> = { owns: { sight: 0.3 } };
  const rule: SimEvent = { t: 'env', change: 'darkness_100' };

  it('limited sight as a rule is as dark for a late guest as for those who were there, alone or together', () => {
    for (const mood of [0, 0.5, 1]) {
      // a guest of the first minute hears the event on his own copy of the layout
      const host = layout([], { darkness: mood });
      const own = sent(host);
      const present = new Room(own, soft);
      const solo = new Room(host, soft);
      keepRoomState(host, rule);
      keepRoomState(own, rule);
      present.send(rule).run(5);
      solo.send(rule).run(5);
      const late = join(sent(host), soft).run(5);
      expect(solo.s.gloom.room, `mood ${mood}`).toBe(1);
      expect(present.s.gloom.room).toBe(1);
      expect(late.s.gloom.room).toBe(1);
    }
    expect(join(layout([], { darkness: 1 }), soft).run(1).s.gloom.room, 'a mood alone stays soft').toBeCloseTo(0.3, 5);
  });

  it('dead rifts, sleeping traps and broken ground arrive with the layout', () => {
    const l = layout([inst('hz_teleport_field', { id: 1, phase: 1 }), inst('hz_teleport_field', { id: 2, phase: 1 })]);
    for (const e of [{ t: 'hazard', id: 1, state: 'off' }, { t: 'hazard', id: 2, state: 'off' }, { t: 'env', change: 'vw_traps_off', hold: 'traps' }, { t: 'env', change: 'ab_segment_warn_seg_i3', hold: 'seg_i3' }, { t: 'env', change: 'ab_segment_fallen_seg_i3', hold: 'seg_i3' }, { t: 'env', change: 'arena_hazard_cycle' }] as SimEvent[]) keepRoomState(l, e);
    const got = sent(l);
    expect(lastingEvents(got).map((e) => (e.t === 'env' ? e.change : e.t === 'hazard' ? `${e.id} ${e.state}` : e.t))).toEqual(['vw_traps_off', 'ab_segment_fallen_seg_i3', '1 off', '2 off']);
    const r = join(got).run(2);
    expect(r.shapes.filter((s) => s === DecalShape.Vortex)).toHaveLength(0);
    expect(r.s.hazards.asleep).toBe(true);
    expect(join(sent(layout([inst('hz_teleport_field', { id: 1 })]))).run(0.1).shapes).toContain(DecalShape.Vortex);
  });
});

describe('the light of a fight for whoever comes later', () => {
  it('is the one the others see, after every phase of every boss and after the fight', () => {
    const wrong: string[] = [];
    for (const region of DB.regions.all()) {
      for (const id of [...region.minibosses, region.boss]) {
        const def = DB.enemies.find(id) as BossDef | undefined;
        if (!def?.phases) continue;
        const themes = ['', ...region.themes.map((t) => (typeof t === 'string' ? t : (t as { id: string }).id))];
        for (const theme of themes) {
          const l = layout();
          const base = getLightProfile(region.id, theme);
          const seen = new MoodDirector();
          seen.begin(base, region.id, theme);
          let last = base;
          const tell = (change: string, hold: string): void => {
            keepRoomState(l, { t: 'env', change, hold });
            last = seen.change(change)?.profile ?? last;
            const late = new MoodDirector();
            late.begin(base, region.id, theme);
            let got = base;
            for (const e of lastingEvents(l)) if (e.t === 'env') got = late.change(e.change)?.profile ?? got;
            if (got !== last) wrong.push(`${id} ${theme} ${change}`);
          };
          tell('boss', 'fight');
          for (const p of def.phases) if (p.arenaState) tell(p.arenaState, 'arena');
          tell('normal', 'outcome');
        }
      }
    }
    expect(wrong).toEqual([]);
  });
  it('the eternal audience gives back the light of the phase, also when the phase changes meanwhile', () => {
    const at = (...changes: string[]): LightProfile | undefined => {
      const m = new MoodDirector();
      m.begin(getLightProfile('versunkenes_reich', 'koenig'), 'versunkenes_reich', 'koenig');
      let p: LightProfile | undefined;
      for (const c of changes) p = m.change(c)?.profile ?? p;
      return p;
    };
    expect(at('lk_knietief', 'lk_ewige_audienz')).not.toBe(at('lk_knietief'));
    expect(at('lk_knietief', 'lk_ewige_audienz', 'lk_ewige_audienz_ende')).toBe(at('lk_knietief'));
    expect(at('lk_knietief', 'lk_ewige_audienz', 'lk_flut', 'lk_ewige_audienz_ende')).toBe(at('lk_flut'));
    expect(at('lk_flut', 'lk_ewige_audienz_ende')).toBe(at('lk_flut'));
  });
});

describe('seal and pull for whoever comes later', () => {
  it('a sealed boss carries his seal, an open one does not', () => {
    const boss = ent({ id: 9, kind: EntKind.Enemy, x: 12, y: 8, flags: EntFlag.Boss | EntFlag.Shielded });
    const r = new Room(layout());
    r.frame.ents.push(boss);
    r.frame.count = 3;
    r.run(0.2);
    expect(r.shapes, 'a shield alone is no seal').not.toContain(DecalShape.Sun);
    r.send({ t: 'env', change: 'boss_sealed', hold: 'seal' }).run(0.2);
    expect(r.shapes).toContain(DecalShape.Sun);
    boss.flags = EntFlag.Boss;
    r.send({ t: 'env', change: 'boss_unsealed', hold: 'seal' }).run(1);
    expect(r.shapes).not.toContain(DecalShape.Sun);
  });
  it('a room that tips says where to', () => {
    const l = layout();
    keepRoomState(l, { t: 'env', change: 'ab_gravity_on', hold: 'gravity', dir: 2 });
    const r = new Room(l);
    for (const e of lastingEvents(l)) r.send(e);
    expect([r.s.flow.phase, r.s.flow.dir]).toEqual(['run', 2]);
    r.send({ t: 'env', change: 'ab_gravity_off', hold: 'gravity' });
    expect(r.s.flow.phase).toBe('off');
  });
  it('the sign of a force does not end before the force while the world waits for a partner', () => {
    const r = new Room(layout());
    r.run(0.1).send({ t: 'env', change: 'ab_gravity_on', dir: 2, dur: 6 });
    r.run(1);
    const stands = r.frame.simTime!;
    const step = (seconds: number, speed: number): void => {
      for (let i = 0; i < seconds * 60; i++) {
        r.frame.simTime = r.frame.simTime! + DT * speed;
        r.s.update(DT, r.frame, r.ctx, 10, 10);
      }
    };
    step(20, 0);
    expect([r.frame.simTime, r.s.flow.phase]).toEqual([stands, 'run']);
    step(4, 1);
    expect(r.s.flow.phase).toBe('run');
    step(2, 1);
    expect(r.s.flow.phase, 'nobody said it is over: it runs out').toBe('off');
  });
});

describe('what is on its way', () => {
  it('a strike of the arena burrows from the boss to its mark and breaks the ground there, only while it is announced', () => {
    const r = new Room(layout());
    r.frame.ents.push(ent({ id: 9, kind: EntKind.Enemy, x: 4, y: 4 }));
    r.frame.count = 3;
    expect(r.s.handleEvent({ t: 'vfx', fx: 'omen_nature', x: 14, y: 14, scale: 2.5, dur: 1.5, ent: 9 })).toBe(true);
    r.run(0.4);
    expect(r.cards, 'stones over the head of the trail').toBeGreaterThan(0);
    expect(r.shapes).not.toContain(DecalShape.Crack);
    r.run(0.9);
    expect(r.shapes).toContain(DecalShape.Crack);
    expect(r.s.omens.live).toBe(1);
    r.run(0.3);
    expect(r.shapes).toEqual([]);
    expect(r.s.omens.live).toBe(0);
  });

  it('a tide marks the low ground it will take, and nothing when it falls', () => {
    const tiles = new Uint8Array(24 * 24).fill(Tile.Floor);
    for (let y = 8; y < 14; y++) tiles.fill(Tile.FloorAlt, y * 24 + 6, y * 24 + 18);
    const l = layout([inst('hz_flood', { shape: 'rect', x: 12, y: 12, r: 0, h: 0 })], { tiles });
    const r = new Room(l).run(0.3);
    expect(r.shapes).toEqual([]);
    r.send({ t: 'hazard', id: 1, state: 'warn', dur: 3 }).run(0.7);
    expect(r.shapes.length).toBeGreaterThan(12);
    const at = r.s.hazards.list[0]!.marks!;
    for (let i = 0; i < at.length; i += 2) expect(tiles[Math.floor(at[i + 1]!) * 24 + Math.floor(at[i]!)]).toBe(Tile.FloorAlt);
    tiles.forEach((t, i) => void (t === Tile.FloorAlt && (tiles[i] = Tile.Water)));
    r.send({ t: 'hazard', id: 1, state: 'on', dur: 8 }).run(0.3);
    expect(r.shapes).toEqual([]);
    r.send({ t: 'hazard', id: 1, state: 'warn', dur: 3 }).run(0.7);
    expect(r.shapes).toEqual([]);
  });
});
