/** Generic hazard script library and the four Flüsterwald hazards. */
import { describe, expect, it } from 'vitest';
import type { HazardDef } from '../../../../src/data/types';
import { Tile, type RoomLayout, type SimEvent } from '../../../../src/sim/api';
import { hasStatus } from '../../../../src/sim/combat/status';
import { S } from '../../../../src/sim/core/stats';
import type { GameSimImpl } from '../../../../src/sim';
import { loadRoom } from '../../../../src/sim/scenes/common';
import * as grid from '../../../../src/sim/world/grid';
import { cloudCentre } from '../../../../src/sim/world/hazard_scripts';
import { getHazardScript } from '../../../../src/sim/world/hazards';
import { DB, drain, loadout, mkSim, place, stepN, stepSec } from '../expedition/kit';

function hz(id: string, script: string, params: Record<string, number>, extra: Partial<HazardDef> = {}): void {
  if (!DB.hazards.has(id)) DB.hazards.add({ id, name: id, desc: '', script, params, visual: id, ...extra });
}
hz('t_zone', 'periodic_zone', { tick: 0.5, dmgPctMaxHp: 0.04, statusDuration: 2 }, { dtype: 'fire', status: 'burn' });
hz('t_current', 'current', { speed: 4 });
hz('t_sand', 'quicksand', { pull: 2, slow: 1.5, tick: 0.25 });
hz('t_collapse', 'collapse', { delay: 0.6, respawn: 2 });
hz('t_toggle', 'tile_toggle', { onMin: 1, onMax: 1, warn: 0.5, offMin: 1, offMax: 1, offTile: Tile.Pit });
hz('t_shift', 'shifting_walls', { period: 4, warn: 0.5, shift: 3 });
hz('t_freeze', 'freezing', { period: 3, warn: 0.5, frozen: 1, statusDuration: 2 }, { status: 'chill', dtype: 'frost' });
hz('t_tele', 'teleporter', { lockout: 1.5 });
hz('t_pull', 'gravity_well', { force: 4 });
hz('t_push', 'gravity_well', { force: -4 });
hz('t_shock', 'electrified_water', { period: 2, warn: 0.5, active: 1, tick: 0.25, dmgPctMaxHp: 0.03, wetBonus: 1, statusDuration: 2 }, { dtype: 'lightning', status: 'shock' });
hz('t_strike', 'random_strike', { interval: 0.5, count: 2, radius: 1.5, warn: 0.5, dmgPctMaxHp: 0.05, nearPlayers: 1, nearRadius: 0.5 }, { dtype: 'fire' });
hz('t_pulse', 'periodic_zone', { period: 2, warn: 0.5, active: 0.2, dmgPctMaxHp: 0.1, freezeDuration: 1 }, { dtype: 'frost', status: 'freeze' });
hz('t_sink', 'quicksand', { pullToCentre: 0.2, slow: 0.6, sinkTime: 2, rootMax: 1.5, dmgPctMaxHp: 0.12 }, { status: 'root' });
hz('t_crack', 'random_strike', { shape: 1, length: 14, width: 1.4, interval: 1, intervalPerEnemy: -0.5, minInterval: 0.5, warn: 0.5, dmgPctMaxHp: 0.1, aimAtPlayerChance: 1, nearRadius: 0.1 }, { dtype: 'soul' });
hz('t_ice', 'slippery', { paint: 1 });

function room(build: (l: RoomLayout) => void, players = 1): { sim: GameSimImpl; l: RoomLayout } {
  const sim = mkSim(players === 2 ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('vernichter')]);
  const l = grid.simpleRoom(30, 18, 'fluesterwald', 'combat');
  build(l);
  loadRoom(sim.world, l);
  drain(sim);
  return { sim, l };
}
const states = (ev: SimEvent[]): string => ev.flatMap((e) => (e.t === 'hazard' ? [e.state] : [])).join(',');

describe('hazard script library', () => {
  it('registers every generic script and every script the hazard content of all regions that is generic', () => {
    const generic = ['damage_zone', 'periodic', 'periodic_zone', 'eruption', 'current', 'quicksand', 'snare', 'darkness', 'cloud', 'collapse', 'tile_toggle', 'shifting_walls', 'freezing', 'teleporter', 'gravity_well', 'electrified_water', 'random_strike', 'slippery'];
    for (const id of generic) expect(getHazardScript(id), id).toBeDefined();
    for (const id of ['hz_poison_plant', 'hz_grasping_roots', 'hz_dark_zone', 'hz_spore_cloud', 'hz_mod_blitz']) expect(getHazardScript(DB.hazards.get(id).script), id).toBeDefined();
    expect(DB.regions.get('fluesterwald').hazards.every((h) => DB.hazards.has(h))).toBe(true);
  });

  it('hz_poison_plant erupts on a cycle with a telegraph and poisons who stays inside', () => {
    const { sim } = room((l) => grid.addHazard(l, 'hz_poison_plant', 'circle', 10, 9, 2));
    const a = place(sim, 0, 20, 9);
    stepSec(sim, 6);
    const ev = drain(sim);
    expect(states(ev)).toContain('warn,on,off');
    expect(ev.some((e) => e.t === 'telegraph' && e.style === 'hazard' && e.shape.k === 'circle' && e.shape.r === 2)).toBe(true);
    expect(hasStatus(a, 'poison')).toBe(false);
    expect(a.hp).toBe(a.maxHp);
    place(sim, 0, 10, 9);
    a.hp = a.maxHp * 0.5; // below the regeneration ceiling so that the hit shows
    stepSec(sim, 5.2);
    expect(hasStatus(a, 'poison')).toBe(true);
  });

  it('hz_grasping_roots grab only those who are still inside after the tell, then re-arm', () => {
    const { sim } = room((l) => grid.addHazard(l, 'hz_grasping_roots', 'circle', 10, 9, 1.8));
    const a = place(sim, 0, 10, 9);
    stepSec(sim, 0.3);
    expect(states(drain(sim))).toBe('warn');
    place(sim, 0, 16, 9); // stepped aside in time
    stepSec(sim, 1);
    expect(hasStatus(a, 'root')).toBe(false);
    stepSec(sim, 5.5); // re-armed
    place(sim, 0, 10, 9);
    stepSec(sim, 1);
    expect(hasStatus(a, 'root')).toBe(true);
    expect(states(drain(sim))).toContain('warn,on');
  });

  it('hz_dark_zone cuts ranged reach while inside', () => {
    const { sim } = room((l) => grid.addHazard(l, 'hz_dark_zone', 'circle', 10, 9, 3));
    const a = place(sim, 0, 20, 9);
    stepSec(sim, 0.6);
    const base = a.stats[S.range];
    place(sim, 0, 10, 9);
    stepSec(sim, 0.6);
    expect(a.stats[S.range]).toBeLessThan(base - 0.3);
    expect(sim.hud(0).buffs.some((b) => b.id === 'hz_darkness' && b.debuff)).toBe(true);
    place(sim, 0, 20, 9);
    stepSec(sim, 1.2);
    expect(a.stats[S.range]).toBeCloseTo(base);
  });

  it('hz_spore_cloud drifts around its origin and poisons on contact', () => {
    const { sim } = room((l) => grid.addHazard(l, 'hz_spore_cloud', 'circle', 14, 9, 2, { phase: 0 }));
    const h = sim.world.hazards[0];
    const p0 = { x: 0, y: 0 };
    const p1 = { x: 0, y: 0 };
    cloudCentre(h, 0, p0);
    cloudCentre(h, 6, p1);
    expect(Math.hypot(p0.x - 14, p0.y - 9)).toBeCloseTo(2.5);
    expect(Math.hypot(p1.x - p0.x, p1.y - p0.y)).toBeGreaterThan(1);
    // stand where the cloud centre is right now
    const a = place(sim, 0, p0.x, p0.y);
    a.hp = a.maxHp * 0.5;
    stepSec(sim, 1);
    expect(hasStatus(a, 'poison')).toBe(true);
    // the origin itself is outside the cloud's reach at the start? (r 2 < drift radius 2.5) — no hit there
    const b = room((l) => grid.addHazard(l, 'hz_spore_cloud', 'circle', 14, 9, 2, { phase: 0 }));
    const far = place(b.sim, 0, 14 - 2.5, 9);
    stepSec(b.sim, 1);
    expect(hasStatus(far, 'poison')).toBe(false);
  });

  it('periodic_zone, current and quicksand act on who stands inside', () => {
    const { sim } = room((l) => {
      grid.addHazard(l, 't_zone', 'rect', 6, 5, 2, { h: 1.5 });
      grid.addHazard(l, 't_current', 'rect', 15, 5, 3, { h: 1.5, dir: 0 });
      grid.addHazard(l, 't_sand', 'circle', 22, 12, 3);
    });
    const a = place(sim, 0, 6, 5);
    a.hp = a.maxHp * 0.5;
    stepSec(sim, 1.2);
    expect(hasStatus(a, 'burn')).toBe(true);
    place(sim, 0, 13, 5);
    stepSec(sim, 0.5);
    expect(a.x).toBeGreaterThan(14.5); // carried along +x
    expect(a.y).toBeCloseTo(5, 1);
    place(sim, 0, 24, 12);
    stepSec(sim, 0.75);
    expect(Math.hypot(a.x - 22, a.y - 12)).toBeLessThan(1.2);
    expect(hasStatus(a, 'slow')).toBe(true);
  });

  it('collapse and tile_toggle change tiles with events and restore them', () => {
    const { sim, l } = room((x) => {
      grid.fillRect(x, 8, 8, 3, 2, Tile.Cracked);
      grid.addHazard(x, 't_collapse', 'rect', 9.5, 9, 1.5, { h: 1 });
      grid.addHazard(x, 't_toggle', 'rect', 20.5, 9, 1.5, { h: 1 });
    });
    const w = sim.world;
    stepSec(sim, 0.9);
    expect(w.tile(9.5, 8.5)).toBe(Tile.Cracked);
    place(sim, 0, 9.5, 8.5);
    stepSec(sim, 0.3);
    place(sim, 0, 4, 4);
    stepSec(sim, 0.6);
    expect(w.tile(8.5, 9.5)).toBe(Tile.Pit); // the whole segment went down
    stepSec(sim, 2.2);
    expect(w.tile(8.5, 9.5)).toBe(Tile.Cracked);
    const ev = drain(sim);
    expect(ev.filter((e) => e.t === 'tile' && e.tile === Tile.Pit).length).toBeGreaterThanOrEqual(6);
    // the toggling floor went through at least one full cycle in the meantime
    expect(states(ev)).toContain('warn,on');
    expect(ev.some((e) => e.t === 'tile' && e.tile === Tile.Floor)).toBe(true);
    let pit = 0;
    for (let t = 0; t < 240; t++) {
      sim.step();
      if (w.tile(20.5, 9) === Tile.Pit) pit++;
    }
    expect(pit).toBeGreaterThan(30);
    expect(pit).toBeLessThan(210);
    expect(l.tiles.length).toBe(l.w * l.h);
  });

  it('shifting_walls slide between two positions and never trap an actor inside', () => {
    const { sim } = room((x) => grid.addHazard(x, 't_shift', 'rect', 12.5, 9, 0.5, { h: 2, dir: 0 }));
    const w = sim.world;
    expect(w.tile(12.5, 9)).toBe(Tile.Wall);
    expect(w.tile(15.5, 9)).toBe(Tile.Floor);
    const a = place(sim, 0, 15.5, 9);
    stepSec(sim, 2.2);
    expect(w.tile(12.5, 9)).toBe(Tile.Floor);
    expect(w.tile(15.5, 9)).toBe(Tile.Wall);
    expect(w.tile(a.x, a.y)).not.toBe(Tile.Wall);
    stepSec(sim, 2);
    expect(w.tile(12.5, 9)).toBe(Tile.Wall);
    expect(w.shotBlocked(12.5, 9)).toBe(true);
    expect(w.shotBlocked(15.5, 9)).toBe(false);
  });

  it('freezing turns water to ice and back; electrified water only hurts in the water during a pulse', () => {
    const { sim } = room((x) => {
      grid.fillRect(x, 5, 6, 4, 4, Tile.Water);
      grid.addHazard(x, 't_freeze', 'rect', 7, 8, 2, { h: 2 });
      grid.fillRect(x, 18, 6, 4, 4, Tile.Water);
      grid.addHazard(x, 't_shock', 'rect', 20, 8, 4, { h: 3 });
    });
    const w = sim.world;
    const a = place(sim, 0, 7, 8);
    let ice = 0;
    let water = 0;
    for (let t = 0; t < 360; t++) {
      sim.step();
      if (w.tile(7, 8) === Tile.Ice) ice++;
      else if (w.tile(7, 8) === Tile.Water) water++;
    }
    expect(ice).toBeGreaterThan(50);
    expect(water).toBeGreaterThan(100);
    expect(hasStatus(a, 'chill') || ice > 0).toBe(true);
    // dry ground inside the hazard area is safe
    place(sim, 0, 23.5, 8);
    a.hp = a.maxHp * 0.5;
    stepSec(sim, 4);
    expect(hasStatus(a, 'shock')).toBe(false);
    place(sim, 0, 20, 8);
    stepSec(sim, 2.5);
    expect(hasStatus(a, 'shock')).toBe(true);
    expect(states(drain(sim))).toContain('warn,on,off');
  });

  it('teleporters come in pairs with a lockout; gravity wells pull and push', () => {
    const { sim } = room((x) => {
      grid.addHazard(x, 't_tele', 'circle', 5, 5, 1);
      grid.addHazard(x, 't_tele', 'circle', 24, 13, 1);
      grid.addHazard(x, 't_pull', 'circle', 8, 12, 3);
      grid.addHazard(x, 't_push', 'circle', 20, 5, 3);
    });
    const a = place(sim, 0, 5, 5);
    stepN(sim, 6);
    expect(Math.hypot(a.x - 24, a.y - 13)).toBeLessThan(1);
    stepSec(sim, 1); // lockout: no bounce back
    expect(Math.hypot(a.x - 24, a.y - 13)).toBeLessThan(1);
    stepSec(sim, 1);
    expect(Math.hypot(a.x - 5, a.y - 5)).toBeLessThan(1);
    place(sim, 0, 10.5, 12);
    stepSec(sim, 1);
    expect(Math.hypot(a.x - 8, a.y - 12)).toBeLessThan(2);
    place(sim, 0, 21, 5);
    stepSec(sim, 1);
    expect(Math.hypot(a.x - 20, a.y - 5)).toBeGreaterThan(2.5);
  });

  it('random strikes are telegraphed, aim near players and only fall during fights; slippery paints ice', () => {
    const { sim } = room((x) => {
      grid.addHazard(x, 't_strike', 'circle', 15, 9, 0);
      grid.addHazard(x, 't_ice', 'rect', 26, 14, 1.5, { h: 1.5 });
    });
    const w = sim.world;
    expect(w.tile(26, 14)).toBe(Tile.Ice);
    const a = place(sim, 0, 12, 9);
    a.hp = a.maxHp * 0.5;
    w.players[0]!.actor.base.base(S.hpRegen, -1e6); // no regeneration: damage must show
    stepSec(sim, 3);
    expect(drain(sim).some((e) => e.t === 'telegraph')).toBe(false); // idle phase: quiet
    w.setPhase('combat');
    const hp = a.hp;
    stepSec(sim, 3);
    const ev = drain(sim);
    const tele = ev.filter((e): e is Extract<SimEvent, { t: 'telegraph' }> => e.t === 'telegraph');
    expect(tele.length).toBeGreaterThanOrEqual(6);
    for (const t of tele) expect(Math.hypot(t.x - a.x, t.y - a.y)).toBeLessThan(1);
    expect(a.hp).toBeLessThan(hp);
    expect(ev.some((e) => e.t === 'damage' && e.dtype === 'fire')).toBe(true);
  });

  it('a periodic zone with a period pulses with a warning instead of hurting all the time', () => {
    const { sim } = room((l) => grid.addHazard(l, 't_pulse', 'circle', 10, 9, 2));
    const a = place(sim, 0, 10, 9);
    stepSec(sim, 1);
    expect(drain(sim).some((e) => e.t === 'damage')).toBe(false);
    stepSec(sim, 1);
    const ev = drain(sim);
    expect(states(ev)).toMatch(/^warn,on/);
    expect(ev.filter((e) => e.t === 'telegraph').length).toBe(1);
    expect(ev.filter((e) => e.t === 'damage').length).toBe(1);
    expect(hasStatus(a, 'freeze')).toBe(true);
  });

  it('quicksand with sinkTime swallows whoever stays, leaving starts over', () => {
    const { sim } = room((l) => grid.addHazard(l, 't_sink', 'circle', 10, 9, 3));
    const a = place(sim, 0, 10, 9);
    stepSec(sim, 1.4);
    expect(hasStatus(a, 'slow')).toBe(true);
    place(sim, 0, 20, 9); // out of the sand
    stepSec(sim, 0.7);
    place(sim, 0, 10, 9);
    stepSec(sim, 1.4);
    expect(drain(sim).some((e) => e.t === 'damage')).toBe(false);
    stepSec(sim, 1);
    expect(drain(sim).filter((e) => e.t === 'damage').length).toBe(1);
    expect(hasStatus(a, 'root')).toBe(true);
  });

  it('cracks strike along an announced line', () => {
    const { sim } = room((l) => grid.addHazard(l, 't_crack', 'circle', 15, 9, 0));
    place(sim, 0, 15, 9);
    sim.world.setPhase('combat');
    stepSec(sim, 1.8);
    const ev = drain(sim);
    const tele = ev.find((e): e is Extract<SimEvent, { t: 'telegraph' }> => e.t === 'telegraph')!;
    expect(tele.shape).toEqual({ k: 'rect', len: 14, width: 1.4 });
    expect(Math.hypot(tele.x + Math.cos(tele.dir) * 7 - 15, tele.y + Math.sin(tele.dir) * 7 - 9)).toBeLessThan(0.3);
    expect(ev.some((e) => e.t === 'damage' && e.dtype === 'soul')).toBe(true);
  });
});
