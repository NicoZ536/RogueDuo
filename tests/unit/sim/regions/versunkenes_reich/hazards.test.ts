/** Hazard scripts and expedition modifiers of the region: currents, flood, rafts, basins, deep water, live wires. */
import { describe, expect, it } from 'vitest';
import { Tile, type HazardInst, type RoomLayout } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import { hasStatus } from '../../../../../src/sim/combat/status';
import { getModifierScript } from '../../../../../src/sim/enemies/modifiers';
import { spawnInteractable } from '../../../../../src/sim/interact';
import { deepAhead } from '../../../../../src/sim/regions/versunkenes_reich/water';
import { flipCurrents, floodState, holdRafts, laneRunning, raftAt } from '../../../../../src/sim/regions/versunkenes_reich/hazards';
import { fillRect } from '../../../../../src/sim/world/grid';
import { DB, Recorder, loadout, mkRoom, openRoom, put, room, setInput, spawn, sturdy } from './kit';

const hz = (def: string, x: number, y: number, r: number, over: Partial<HazardInst> = {}): HazardInst => ({ id: 0, def, shape: 'rect', x, y, r, ...over });
function build(paint: (l: RoomLayout) => void, hazards: HazardInst[], players = 1): GameSimImpl {
  const l = openRoom(40, 30);
  paint(l);
  hazards.forEach((h, i) => l.hazards.push({ ...h, id: i + 1 }));
  const sim = mkRoom(players === 2 ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('vernichter')], l);
  for (let i = 0; i < players; i++) sturdy(sim, i);
  return sim;
}
const none = (): void => {};
const DEEP = hz('hz_deep_water', 20, 15, 0, { h: 0 });

describe('vr_current', () => {
  it('pushes players and enemies along its direction, a dash is immune, a turned wheel reverses it after a warning', () => {
    const sim = build((l) => fillRect(l, 8, 12, 24, 4, Tile.Water), [hz('hz_current', 20, 14, 12, { h: 2, dir: 0 })]);
    const w = sim.world;
    const p = put(sim, 0, 14, 14);
    const e = spawn(w, 'core_dummy', 18, 13);
    e.kbFactor = 1;
    const rec = new Recorder(sim);
    rec.run(1);
    expect(p.x).toBeGreaterThan(16.4);
    expect(p.x).toBeLessThan(17.4);
    expect(e.x).toBeGreaterThan(20);
    const wheel = spawnInteractable(w, 'lever', 30, 20, null, 'sluice')!;
    rec.run(0.3);
    expect(wheel.usable).toBe(true); // the room is being fought over
    wheel.onUse!(w, wheel, 0);
    expect(rec.events.some((x) => x.t === 'hazard' && x.state === 'warn')).toBe(false);
    const x0 = p.x;
    rec.run(1.9);
    expect(p.x).toBeGreaterThan(x0 + 3); // still the old direction during the warning
    expect(rec.events.some((x) => x.t === 'hazard' && x.state === 'warn' && x.dur === 2)).toBe(true);
    rec.run(0.2);
    const x1 = p.x;
    rec.run(1);
    expect(p.x).toBeLessThan(x1 - 2.4);
    w.setPhase('cleared');
    rec.run(0.4);
    expect(wheel.usable).toBe(false);
  });
  it('a lane with a negative phase stays off', () => {
    const sim = build(none, [hz('hz_current', 20, 14, 8, { h: 2, dir: 0, phase: -1 })]);
    const p = put(sim, 0, 18, 14);
    new Recorder(sim).run(1);
    expect(p.x).toBeCloseTo(18, 1);
    expect(laneRunning(sim.world.hazards[0])).toBe(false);
    expect(flipCurrents(sim.world)).toBe(false);
  });
  it('ends in deep water: whoever drifts over the edge goes under', () => {
    const sim = build((l) => fillRect(l, 25, 11, 4, 6, Tile.Pit), [hz('hz_current', 20, 14, 5, { h: 2, dir: 0 }), DEEP]);
    const p = put(sim, 0, 21, 14);
    new Recorder(sim).run(3.4);
    expect((p.maxHp - p.hp) / p.maxHp).toBeCloseTo(0.12, 1);
    expect(sim.world.tile(p.x, p.y)).toBe(Tile.Floor);
  });
});

describe('vr_flood', () => {
  const sim = (phase = 0): GameSimImpl =>
    build((l) => {
      fillRect(l, 10, 8, 12, 10, Tile.FloorAlt);
      fillRect(l, 22, 8, 3, 10, Tile.Water);
      fillRect(l, 14, 12, 4, 2, Tile.Bridge);
    }, [hz('hz_flood', 20, 15, 0, { h: 0, phase }), DEEP]);
  it('bells, then the low ground floods, fords vanish; players are slower and wet; then everything returns', () => {
    const s = sim(5);
    const w = s.world;
    const rec = new Recorder(s);
    put(s, 0, 11.5, 10);
    rec.run(3.9);
    expect(floodState(w)).toBe(0);
    rec.run(0.3);
    expect(rec.events.some((e) => e.t === 'announce' && e.text === 'Die Pegelglocken läuten')).toBe(true);
    expect(w.tile(12, 10)).toBe(Tile.FloorAlt);
    rec.run(5);
    expect(w.tile(12, 10)).toBe(Tile.Water);
    expect(w.tile(15.5, 12.5)).toBe(Tile.Pit);
    const p = put(s, 0, 11.5, 10);
    expect(hasStatus(p, 'wet')).toBe(true);
    const speed = (y: number): number => {
      put(s, 0, y < 7 ? 11 : 10.6, y);
      const x0 = p.x;
      rec.run(0.6, () => setInput(s, 0, 1, 0));
      return p.x - x0;
    };
    const wet = speed(9.5);
    const dry = speed(5);
    expect(wet / dry).toBeGreaterThan(0.64);
    expect(wet / dry).toBeLessThan(0.8);
    rec.run(9);
    expect(w.tile(12, 10)).toBe(Tile.FloorAlt);
    expect(w.tile(15.5, 12.5)).toBe(Tile.Bridge);
    expect(rec.events.filter((e) => e.t === 'env').map((e) => (e as { change: string }).change)).toEqual(['vr_flood_high', 'vr_flood_low']);
  });
  it('nobody is locked in: whoever stands on a ford when it goes is moved to solid ground without damage', () => {
    const s = sim(11.5);
    const p = put(s, 0, 16, 13);
    new Recorder(s).run(2.5);
    expect(s.world.tile(p.x, p.y)).not.toBe(Tile.Pit);
    expect(p.hp).toBe(p.maxHp);
  });
});

describe('vr_moving_platform', () => {
  it('carries its passengers over deep water and back, and never leaves them standing in it', () => {
    const s = build((l) => fillRect(l, 12, 8, 16, 14, Tile.Pit), [hz('hz_moving_platform', 13.5, 15, 1.5, { h: 13, dir: 0 }), DEEP]);
    const w = s.world;
    const p = put(s, 0, 13.5, 15);
    const rec = new Recorder(s);
    const at = { x: 0, y: 0 };
    let far = 0;
    rec.run(17, () => {
      raftAt(w.hazards[0], at);
      expect(Math.abs(p.x - at.x)).toBeLessThan(1.6);
      far = Math.max(far, p.x);
    });
    expect(far).toBeGreaterThan(26);
    expect(p.x).toBeLessThan(15.5);
    expect(p.hp).toBe(p.maxHp);
    holdRafts(w, true);
    const x = p.x;
    rec.run(4);
    expect(p.x).toBeCloseTo(x, 3);
  });
});

describe('vr_electrified_water', () => {
  it('flickers for 1.5 s first, then hits whoever stands in the basin — half again as hard when wet — and enemies too', () => {
    const s = build((l) => fillRect(l, 14, 10, 6, 6, Tile.Water), [hz('hz_electrified_water', 17, 13, 3, { h: 3, phase: 1 })]);
    const w = s.world;
    const p = put(s, 0, 17, 13);
    const e = spawn(w, 'vr_schlickkriecher', 16, 12, { noAi: true, passive: false });
    const rec = new Recorder(s);
    rec.run(1.1);
    const warn = rec.teles.find((t) => t.style === 'hazard')!;
    expect(warn.dur).toBeCloseTo(1.5, 1);
    expect(p.hp).toBe(p.maxHp);
    rec.run(1.7);
    const hits = rec.damage.filter((d) => d.target === p.id);
    expect(hits.length).toBeGreaterThanOrEqual(1);
    expect(hits[0].t).toBeGreaterThan(warn.t + 1.4);
    expect(e.hp).toBeLessThan(e.maxHp);
    expect(hasStatus(p, 'shock')).toBe(true);
    // dry ground beside it is safe
    put(s, 0, 21.5, 13);
    const n = rec.damage.length;
    rec.run(6);
    expect(rec.damage.slice(n).filter((d) => d.target === p.id)).toEqual([]);
  });
});

describe('vr_deep_water', () => {
  const s = (): GameSimImpl => build((l) => fillRect(l, 22, 10, 6, 10, Tile.Pit), [DEEP]);
  it('walking stops at the edge; enemies pushed over it lose a quarter of their health and come back', () => {
    const sim = s();
    const w = sim.world;
    const p = put(sim, 0, 20.5, 15);
    const rec = new Recorder(sim);
    rec.run(1, () => setInput(sim, 0, 1, 0));
    expect(p.x).toBeLessThan(22);
    expect(p.hp).toBe(p.maxHp);
    const e = spawn(w, 'vr_schlickkriecher', 21.3, 12, { noAi: true });
    e.kbFactor = 1;
    e.kx = 14;
    rec.run(0.2);
    expect(e.targetable).toBe(false);
    rec.run(1);
    expect(e.targetable).toBe(true);
    expect(e.hp / e.maxHp).toBeCloseTo(0.75, 1);
    expect(w.tile(e.x, e.y)).not.toBe(Tile.Pit);
  });
  it('never kills a player and spares wardens', () => {
    const sim = s();
    const p = put(sim, 0, 21, 15);
    p.hp = p.maxHp * 0.05;
    p.kx = 14;
    const boss = spawn(sim.world, 'vr_mb_ertrunkene_hofdame', 20.5, 11, { noAi: true });
    boss.kx = 14;
    new Recorder(sim).run(1.2);
    expect(p.alive && !p.downed).toBe(true);
    expect(boss.hp).toBe(boss.maxHp);
    expect(deepAhead(sim.world, 21, 15, 1, 0, 1.2)).toBeGreaterThan(0);
    expect(deepAhead(sim.world, 21, 15, 1, 0, 0.9)).toBe(-1);
  });
});

describe('modifiers of the region', () => {
  const id = (script: string): string => DB.modifiers.all().find((m) => m.script === script)!.id;
  function modRoom(script: string, over: Parameters<typeof room>[0]): GameSimImpl {
    const l = room(over);
    const sim = mkRoom([loadout('vernichter')], l);
    sturdy(sim, 0);
    sim.world.modifiers.length = 0;
    const base = DB.modifiers.get(id(script));
    const def = { ...base, params: { ...base.params, deathDischargeChance: 1 } };
    const impl = getModifierScript(script)!;
    sim.world.modifiers.push({ def, script: impl });
    impl.onRoomStart!(sim.world, def);
    return sim;
  }
  it('spring tide floods every fight; live wires discharge the dead', () => {
    let floods = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const sim = modRoom('vr_mod_spring_tide', { seed, theme: 'vr_ertrunkene_gassen' });
      if (sim.world.hazards.some((h) => h.def.id === 'hz_flood')) floods++;
      new Recorder(sim).run(0.5);
    }
    expect(floods).toBe(10);
    const sim = modRoom('vr_mod_live_wires', { seed: 4, theme: 'vr_kanalwerk' });
    const w = sim.world;
    const at = w.layout.tags.center;
    const e = spawn(w, 'vr_schlickkriecher', at.x, at.y, { noAi: true });
    put(sim, 0, at.x + 1.2, at.y);
    const rec = new Recorder(sim);
    w.modifiers[0].script!.onEnemySpawn!(w, w.modifiers[0].def, e);
    e.hp = 1;
    rec.run(1.5, () => setInput(sim, 0, 0, 0, 1));
    const tele = rec.teles.find((t) => t.shape.k === 'circle' && t.shape.r === 2.5);
    expect(tele).toBeDefined();
  });
});
