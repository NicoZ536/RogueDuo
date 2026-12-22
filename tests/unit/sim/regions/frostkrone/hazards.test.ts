/** Hazards of the Frostkrone: slippery ground, the cold meter, freezing fields, breaking ice, icicles, gusts, ice walls. */
import { describe, expect, it } from 'vitest';
import { Btn, Tile, type HazardInst, type RoomLayout } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import { damageProp, dealDamage } from '../../../../../src/sim/combat/damage';
import { HF } from '../../../../../src/sim/combat/flags';
import { CC } from '../../../../../src/sim/core/entities';
import { applyStatus } from '../../../../../src/sim/combat/status';
import { STATUS_IDS } from '../../../../../src/shared/ids';
import { coldOf, fkRoom } from '../../../../../src/sim/regions/frostkrone/room';
import { holdsFigure, raiseWall } from '../../../../../src/sim/regions/frostkrone/props';
import { breakIceAt } from '../../../../../src/sim/regions/frostkrone/collapse';
import { DB, Recorder, loadout, mkRoom, openRoom, put, setInput, spawn, sturdy } from './kit';

function field(hz: Partial<HazardInst>[], tile: number = Tile.Floor, weather = 'none', props: [string, number, number][] = [], tags: Record<string, { x: number; y: number }> = {}): RoomLayout {
  const l = openRoom(40, 30);
  l.weather = weather as RoomLayout['weather'];
  if (tile !== Tile.Floor) for (let y = 4; y < 26; y++) for (let x = 4; x < 36; x++) l.tiles[y * l.w + x] = tile;
  l.hazards = hz.map((h, id) => ({ id, def: '', shape: 'circle', x: 20, y: 15, r: 0, ...h }) as HazardInst);
  for (const [def, x, y] of props) l.props.push({ def, x, y, rot: 0, scale: 1, variant: 0, ent: 0 });
  Object.assign(l.tags, tags);
  return l;
}
function start(l: RoomLayout, players = 1, sturdyHp = true): { sim: GameSimImpl; rec: Recorder } {
  const sim = mkRoom((['vernichter', 'arkanistin'] as const).slice(0, players).map((c) => loadout(c)), l, { level: 20, downed: 'coop' });
  if (sturdyHp) for (let i = 0; i < players; i++) sturdy(sim, i);
  return { sim, rec: new Recorder(sim) };
}
/** Something alive so that the room counts as a fight; it does nothing. */
function foe(sim: GameSimImpl, x = 6, y = 6, id = 'fk_reifklinge') {
  const e = spawn(sim.world, id, x, y);
  e.noAi = true;
  return e;
}
const FLOOR = { def: 'hz_ice_floor' };

describe('hz_ice_floor', () => {
  const slide = (tile: number): { run: number; stop: number; dash: number } => {
    const { sim, rec } = start(field([FLOOR], tile));
    const a = put(sim, 0, 8, 15);
    rec.run(0.25, () => setInput(sim, 0, 1, 0));
    const run = a.x - 8;
    rec.run(1.5, () => setInput(sim, 0, 1, 0));
    const from = a.x;
    rec.run(1, () => setInput(sim, 0, 0, 0));
    const stop = a.x - from;
    put(sim, 0, 8, 15);
    rec.run(1 / 60, () => setInput(sim, 0, 1, 0, Btn.Dash));
    rec.run(0.12, () => setInput(sim, 0, 1, 0));
    return { run, stop, dash: a.x - 8 };
  };
  it('starts and stops slowly, dashes carry farther', () => {
    const firm = slide(Tile.Floor);
    const ice = slide(Tile.Ice);
    expect(ice.run).toBeLessThan(firm.run * 0.6);
    expect(ice.stop).toBeGreaterThan(firm.stop + 1);
    expect(ice.dash).toBeGreaterThan(firm.dash * 1.1);
  });
  it('enemies slide as well, creatures of the ice do not', () => {
    const push = (id: string, tile: number): number => {
      const { sim, rec } = start(field([FLOOR], tile));
      put(sim, 0, 35, 25);
      const e = spawn(sim.world, id, 12, 15);
      e.maxHp = e.hp = 1e7;
      rec.run(0.2);
      const x = e.x;
      const y = e.y;
      e.kx = 9;
      rec.run(1, () => {
        e.cc |= CC.Stun;
      });
      return Math.hypot(e.x - x, e.y - y);
    };
    expect(push('fk_reifklinge', Tile.Ice)).toBeGreaterThan(push('fk_reifklinge', Tile.Floor) * 1.15);
    const sure = DB.enemies.all().find((e) => e.region === 'frostkrone' && e.tags?.includes('ice_sure') && e.speed > 0 && e.category !== 'boss' && e.category !== 'miniboss')!;
    expect(push(sure.id, Tile.Ice)).toBeCloseTo(push(sure.id, Tile.Floor), 1);
  });
});

describe('hz_frost_aura', () => {
  const AURA = { def: 'hz_frost_aura' };
  const after = (sec: number, l: RoomLayout, players: number, at: [number, number][], fight = true): number[] => {
    const { sim, rec } = start(l, players);
    if (fight) foe(sim);
    rec.run(sec, () => at.forEach((p, i) => void put(sim, i, p[0], p[1])));
    return at.map((_, i) => coldOf(sim.world, i));
  };
  it('rises in a fight, half as fast beside the partner, alone as with him', () => {
    const apart = after(10, field([AURA]), 2, [[12, 15], [30, 15]]);
    const close = after(10, field([AURA]), 2, [[20, 15], [23, 15]]);
    const solo = after(10, field([AURA]), 1, [[20, 15]]);
    expect(apart[0]).toBeCloseTo(30, 0);
    expect(close[0]).toBeCloseTo(15, 0);
    expect(solo[0]).toBeCloseTo(15, 0);
    expect(after(10, field([AURA], Tile.Floor, 'blizzard'), 2, [[12, 15], [30, 15]])[0]).toBeCloseTo(45, 0);
  });
  it('fire warms, without enemies nobody freezes', () => {
    const { sim, rec } = start(field([FLOOR, AURA], Tile.Floor, 'none', [], { brazier1: { x: 20, y: 15 } }), 1);
    foe(sim);
    fkRoom(sim.world).cold[0] = 80;
    rec.run(3, () => void put(sim, 0, 22, 15));
    expect(coldOf(sim.world, 0)).toBeLessThan(42);
    expect(after(10, field([AURA]), 2, [[12, 15], [30, 15]], false)[0]).toBe(0);
  });
  it('a full meter freezes for a moment, costs a little life and starts again at half', () => {
    const { sim, rec } = start(field([AURA]), 2);
    foe(sim);
    const a = put(sim, 0, 12, 15);
    put(sim, 1, 30, 15);
    fkRoom(sim.world).cold[0] = 99;
    rec.run(0.6);
    expect(a.cc & CC.Freeze).toBeTruthy();
    expect(coldOf(sim.world, 0)).toBeLessThan(55);
    const hurt = rec.damage.filter((d) => d.target === a.id).reduce((n, d) => n + d.amount, 0);
    expect(hurt / a.maxHp).toBeGreaterThan(0.03);
    expect(hurt / a.maxHp).toBeLessThan(0.1);
    rec.run(1.5);
    expect(a.cc & CC.Freeze).toBeFalsy();
  });
});

describe('hz_freeze_zone', () => {
  it('warns 1.5 s, then freezes whoever stands inside, enemies too, and nobody outside', () => {
    const { sim, rec } = start(field([{ def: 'hz_freeze_zone', r: 2.5, phase: 0 }]), 2);
    const e = foe(sim, 21, 15);
    e.maxHp = e.hp = 1e7;
    put(sim, 0, 20, 15);
    put(sim, 1, 24, 15);
    const p = sim.world.players.map((q) => q!.actor);
    let t = -1;
    rec.run(6, () => {
      if (t < 0 && p[0].cc & CC.Freeze) t = sim.time;
    });
    const mark = rec.teles.find((q) => q.shape.k === 'circle')!;
    expect(mark.dur).toBeCloseTo(1.5, 1);
    expect(t - mark.t).toBeGreaterThan(1.4);
    expect(rec.damage.filter((d) => d.target === p[0].id).length).toBe(1);
    expect(rec.damage.filter((d) => d.target === e.id).length).toBe(1);
    expect(rec.damage.filter((d) => d.target === p[1].id).length).toBe(0);
  });
});

describe('hz_collapsing_ice', () => {
  const thin = (dir?: number): RoomLayout => {
    const l = field([{ def: 'hz_collapsing_ice', shape: 'rect', r: 16, h: 11, dir }]);
    for (let y = 12; y < 18; y++) for (let x = 16; x < 24; x++) l.tiles[y * l.w + x] = Tile.Cracked;
    return l;
  };
  it('cracks under a player, is marked, breaks after its delay; whoever stays falls and stands on firm ground again', () => {
    const { sim, rec } = start(thin());
    const a = put(sim, 0, 20.5, 14.5);
    rec.run(1);
    expect(rec.teles.length).toBe(1);
    expect(sim.world.tile(20.5, 14.5)).toBe(Tile.Cracked);
    expect(rec.damage.length).toBe(0);
    rec.run(0.4);
    expect(sim.world.tile(20.5, 14.5)).toBe(Tile.Pit);
    expect(rec.damage.filter((d) => d.target === a.id).length).toBe(1);
    expect(sim.world.tile(a.x, a.y)).toBe(Tile.Floor);
    expect(a.invulnT).toBeGreaterThan(0.5);
  });
  it('whoever keeps walking gets across', () => {
    const { sim, rec } = start(thin());
    const a = put(sim, 0, 14, 14.5);
    rec.run(2.2, () => setInput(sim, 0, 1, 0));
    expect(a.x).toBeGreaterThan(24);
    expect(rec.damage.length).toBe(0);
  });
  it('enemies break it as well; a charge shatters it at once', () => {
    const { sim, rec } = start(thin());
    put(sim, 0, 5, 5);
    const e = spawn(sim.world, 'fk_reifklinge', 18.5, 14.5);
    e.maxHp = e.hp = 1e6;
    let fell = false;
    rec.run(4, () => {
      fell ||= sim.world.layout.tiles.includes(Tile.Pit as never);
    });
    expect(fell).toBe(true);
    breakIceAt(sim.world, 22, 14, 1.5);
    expect(sim.world.tile(22.5, 14.5)).toBe(Tile.Pit);
  });
  it('icicles only fall where there is a ceiling, always marked a second before', () => {
    const run = (dir?: number): { marks: number; hits: number; bad: number } => {
      const { sim, rec } = start(thin(dir));
      foe(sim);
      put(sim, 0, 8, 8);
      rec.run(45);
      return { marks: rec.teles.filter((t) => t.shape.k === 'circle' && Math.abs(t.shape.r - 1.5) < 0.01).length, hits: rec.damage.length, bad: rec.damage.filter((d) => !rec.announced(d, 0.5, 0.9, 0.2)).length };
    };
    const open = run();
    const cave = run(1);
    expect(open.marks).toBe(0);
    expect(cave.marks).toBeGreaterThan(2);
    expect(cave.hits).toBeGreaterThan(0);
    expect(cave.bad).toBe(0);
  });
});

describe('hz_blizzard_gust', () => {
  const GUST = { def: 'hz_blizzard_gust', shape: 'rect' as const, dir: 0 };
  /** Metres somebody was carried by the first gust. */
  const carried = (weather: string, props: [string, number, number][] = []): { by: number; warned: number } => {
    const { sim, rec } = start(field([GUST], Tile.Floor, weather, props));
    foe(sim);
    const a = put(sim, 0, 20, 15);
    let by = 0;
    for (let i = 0; i < 60 * 16 && !rec.events.some((e) => e.t === 'hazard' && e.state === 'off'); i++) {
      rec.run(1 / 60);
      by = a.x - 20;
    }
    return { by, warned: rec.teles.filter((t) => t.shape.k === 'rect' && t.shape.width === 6 && Math.abs(t.dur - 1.6) < 0.05).length };
  };
  it('is announced, carries four metres down the wind, and only blows in a blizzard', () => {
    const storm = carried('blizzard');
    expect(storm.warned).toBe(1);
    expect(storm.by).toBeGreaterThan(3);
    expect(storm.by).toBeLessThan(5);
    expect(carried('snow_still')).toEqual({ by: 0, warned: 0 });
  });
  it('behind something tall one stands in the lee', () => {
    expect(Math.abs(carried('blizzard', [['fk_ice_pillar', 18.4, 15]]).by)).toBeLessThan(0.1);
  });
});

describe('ice of the region', () => {
  const FROZEN = STATUS_IDS.indexOf('freeze');
  it('a cracked pillar gives its frozen figure back unharmed', () => {
    const l = field([FLOOR], Tile.Floor, 'none', [['fk_ice_pillar_cracked', 20, 15]]);
    const { sim, rec } = start(l);
    rec.run(0.1);
    const w = sim.world;
    const p = w.props.find((q) => q.active && q.def.id === 'fk_ice_pillar_cracked')!;
    expect(p.maxHp).toBeGreaterThan(p.def.destructible!.hp);
    expect(holdsFigure(w, p)).toBe(true);
    put(sim, 0, 18.4, 15);
    rec.run(2, () => sim.setInput(0, { seq: Math.round(sim.time * 60) + 9000, mx: 0, my: 0, buttons: Btn.Attack, ax: 1, ay: 0 }));
    expect(p.hp).toBeLessThan(p.maxHp);
    damageProp(w, p, p.maxHp, sim.world.players[0]!.actor);
    rec.run(0.1);
    expect(p.active).toBe(false);
    const f = w.props.find((q) => q.active && q.def.id === 'fk_frozen_figure')!;
    expect(f).toBeTruthy();
    expect(f.passive).toBe(true);
  });
  it('an ice wall blocks the way, falls after its hits, melts after its time', () => {
    const { sim, rec } = start(field([FLOOR]));
    const w = sim.world;
    const e = foe(sim);
    const a = put(sim, 0, 14, 15);
    const spec = { x: 18, y: 15, dir: Math.PI / 2, length: 9, thickness: 1, spacing: 1.5, duration: 8, hits: 3, fireBreaks: false, fireMul: 2 };
    expect(raiseWall(w, e, spec)).toBe(6);
    rec.run(1.5, () => setInput(sim, 0, 1, 0));
    expect(a.x).toBeLessThan(18);
    const up = (): number => w.props.filter((q) => q.active && q.def.id === 'fk_ice_wall').length;
    rec.run(3, () => sim.setInput(0, { seq: Math.round(sim.time * 60) + 9000, mx: 0, my: 0, buttons: Btn.Attack, ax: 1, ay: 0 }));
    expect(up()).toBeLessThan(6);
    rec.run(4);
    expect(up()).toBe(0);
  });
  it('a frost crystal bursts late, marked, and freezes nobody who left', () => {
    const { sim, rec } = start(field([FLOOR], Tile.Floor, 'none', [['fk_frost_crystal', 20, 15]]));
    const a = put(sim, 0, 18.6, 15);
    const near = foe(sim, 20.8, 16);
    near.maxHp = near.hp = 1e6;
    const w = sim.world;
    rec.run(6, () => {
      const up = w.props.some((q) => q.active && q.def.id === 'fk_frost_crystal');
      if (!up) put(sim, 0, 10, 15);
      sim.setInput(0, { seq: Math.round(sim.time * 60) + 9000, mx: 0, my: 0, buttons: up ? Btn.Attack : 0, ax: 1, ay: 0 });
    });
    expect(w.props.some((q) => q.active && q.def.id === 'fk_frost_crystal')).toBe(false);
    expect(rec.teles.some((t) => t.shape.k === 'circle' && Math.hypot(t.x - 20, t.y - 15) < 0.1)).toBe(true);
    expect(rec.damage.filter((d) => d.target === a.id).length).toBe(0);
    expect(rec.damage.some((d) => d.target === near.id)).toBe(true);
    // sanity: a freeze on a player holds him
    applyStatus(w, a, FROZEN, 1, 1, null);
    expect(a.cc & CC.Freeze).toBeTruthy();
    dealDamage(w, null, a, 1, 0, HF.Unavoidable, null, null);
  });
});
