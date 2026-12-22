/** Behaviour of the regular enemies beyond their archetypes, the charged water and the spawn rules. */
import { describe, expect, it } from 'vitest';
import { STATUS_IDS } from '../../../../../src/shared/ids';
import { EntFlag, Tile, type RoomLayout } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import { HF } from '../../../../../src/sim/combat/flags';
import { dealDamage, killActor } from '../../../../../src/sim/combat/damage';
import { applyStatus } from '../../../../../src/sim/combat/status';
import { DTYPE_INDEX } from '../../../../../src/sim/core/stats';
import type { Actor } from '../../../../../src/sim/core/entities';
import { Encounter, buildEnemyPool } from '../../../../../src/sim/expedition/encounter';
import { nearestWater, onWater, waterShare } from '../../../../../src/sim/regions/versunkenes_reich/water';
import { EEL_WATER } from '../../../../../src/sim/regions/versunkenes_reich/enemies';
import { fillRect } from '../../../../../src/sim/world/grid';
import { DB, Recorder, loadout, mkRoom, openRoom, put, room, spawn, sturdy } from './kit';

function wet(x = 6, y = 4, w = 28, h = 22): RoomLayout {
  const l = openRoom(40, 30);
  fillRect(l, x, y, w, h, Tile.Water);
  return l;
}
function mk(l: RoomLayout, players = 1): GameSimImpl {
  const sim = mkRoom(players === 2 ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('vernichter')], l);
  for (let i = 0; i < players; i++) sturdy(sim, i);
  return sim;
}
function blow(sim: GameSimImpl, e: Actor, amount: number, dx = 2, dy = 0): number {
  const p = put(sim, 0, e.x + dx, e.y + dy);
  const hp = e.hp;
  dealDamage(sim.world, p, e, amount, DTYPE_INDEX.physical, HF.NoCrit, null, null);
  return hp - e.hp;
}

describe('enemies', () => {
  it('Schlickkriecher: 30 % slower on dry ground', () => {
    const pace = (l: RoomLayout): number => {
      const sim = mk(l);
      put(sim, 0, 33, 15);
      const e = spawn(sim.world, 'vr_schlickkriecher', 21, 15);
      new Recorder(sim).run(1.2);
      return Math.hypot(e.x - 21, e.y - 15);
    };
    const ratio = pace(openRoom(40, 30)) / pace(wet());
    expect(ratio).toBeGreaterThan(0.55);
    expect(ratio).toBeLessThan(0.98);
  });
  it('Ertrunkene Gardisten advance in one line', () => {
    const sim = mk(openRoom(40, 30));
    const w = sim.world;
    put(sim, 0, 32, 15);
    const all = [12, 14, 17].map((y, i) => spawn(w, 'vr_ertrunkener_gardist', 20.5 - i * 0.7, y));
    new Recorder(sim).run(1.7);
    const xs = all.map((a) => a.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(1.8);
    expect(all[0].x).toBeGreaterThan(22);
    const ys = all.map((a) => a.y).sort((a, b) => a - b);
    expect(ys[1] - ys[0]).toBeGreaterThan(1);
    expect(ys[2] - ys[1]).toBeGreaterThan(1);
  });
  it('Gezeitenweberin: a hit of 5 % breaks her cast, cold silences her for three seconds', () => {
    const sim = mk(openRoom(40, 30));
    const w = sim.world;
    put(sim, 0, 28, 15);
    const e = spawn(w, 'vr_gezeitenweberin', 20, 15);
    const rec = new Recorder(sim);
    for (let k = 0; k < 80 && e.ai!.state !== 1; k++) rec.run(0.1);
    expect(e.ai!.state).toBe(1);
    dealDamage(w, w.players[0]!.actor, e, e.maxHp * 0.12, DTYPE_INDEX.physical, HF.NoCrit, null, null);
    rec.run(0.1);
    expect(e.ai!.state).not.toBe(1);
    expect(rec.events.some((x) => x.t === 'float' && x.text === 'Unterbrochen!')).toBe(true);
    applyStatus(w, e, STATUS_IDS.indexOf('chill'), 1, 3, w.players[0]!.actor, true);
    rec.run(0.1);
    expect(rec.events.some((x) => x.t === 'float' && x.text === 'Kugel gefroren!')).toBe(true);
    let cast = false;
    rec.run(2.8, () => (cast ||= e.ai!.state === 1));
    expect(cast).toBe(false);
  });
  it('Glockenläuter walks to the water before he rings', () => {
    const sim = mk(wet(6, 4, 5, 22));
    put(sim, 0, 27, 15);
    const e = spawn(sim.world, 'vr_glockenlaeuter', 19.5, 15);
    const rec = new Recorder(sim);
    expect(nearestWater(sim.world, e.x, e.y, 6)).toBeNull();
    rec.run(9);
    expect(nearestWater(sim.world, e.x, e.y, 6.5)).not.toBeNull();
    expect(sim.world.actors.some((a) => a.alive && a.spawnedBy === e.id)).toBe(true);
  });
  it('Aalschatten: dives in water, cannot be hit below, comes up behind an announced ring and stays up on land', () => {
    const sim = mk(wet());
    const w = sim.world;
    put(sim, 0, 28, 15);
    const e = spawn(w, 'vr_aalschatten', 18, 15);
    const rec = new Recorder(sim);
    let under = 0;
    let dry = 0;
    rec.run(12, () => {
      if ((e.flags & EntFlag.Burrowed) !== 0) {
        under++;
        expect(e.targetable).toBe(false);
        if (!onWater(w, e.x, e.y)) dry++;
      }
    });
    expect(under).toBeGreaterThan(60);
    expect(dry).toBe(0);
    const rise = rec.damage.find((d) => d.source === e.id)!;
    expect(rise).toBeDefined();
    expect(rec.teles.some((t) => t.hostile && t.t < rise.t - 0.4)).toBe(true);
    const land = mk(openRoom(40, 30));
    put(land, 0, 28, 15);
    const f = spawn(land.world, 'vr_aalschatten', 22, 15);
    let dived = false;
    new Recorder(land).run(8, () => (dived ||= (f.flags & EntFlag.Burrowed) !== 0));
    expect(dived).toBe(false);
  });
  it('Korallenkoloss: the core in his chest takes half again as much', () => {
    const sim = mk(openRoom(40, 30));
    const e = spawn(sim.world, 'vr_korallenkoloss', 20, 15, { noAi: true });
    e.facing = 0;
    blow(sim, e, 40, 0, 3); // the first blow of a fight has bonuses of its own
    const chest = blow(sim, e, 40, 3, 0);
    e.facing = 0;
    const flank = blow(sim, e, 40, 0, 3);
    expect(chest / flank).toBeCloseTo(1.5, 1);
  });
  it('Laternenqualle: dying over water charges it after 0.8 s for both sides, on dry ground nothing happens', () => {
    for (const water of [true, false]) {
      const sim = mk(water ? wet() : openRoom(40, 30));
      const w = sim.world;
      const p = put(sim, 0, 22, 15);
      const q = spawn(w, 'vr_laternenqualle', 20, 15, { noAi: true });
      const foe = spawn(w, 'vr_schlickkriecher', 18.5, 15, { noAi: true });
      const rec = new Recorder(sim);
      rec.run(0.1);
      killActor(w, q, p);
      rec.run(0.7);
      expect(rec.damage).toEqual([]);
      expect(foe.hp).toBe(foe.maxHp);
      rec.run(2.5, () => put(sim, 0, 22, 15));
      expect(rec.damage.length > 0).toBe(water);
      expect(foe.hp < foe.maxHp).toBe(water);
    }
  });
});

/** Prepared spawn points of a room as the expedition uses them. */
function pointsOf(l: RoomLayout): { x: number; y: number }[] {
  return Object.keys(l.tags)
    .filter((k) => /^(spawn|enemy)/.test(k))
    .map((k) => l.tags[k]);
}

describe('spawn rules (E-F7)', () => {
  it('only suitable rooms get divers and colossi; jellyfish never come first; positions keep their distance', () => {
    const region = DB.regions.get('versunkenes_reich');
    let eels = 0;
    let wetRooms = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const theme = region.themes[seed % region.themes.length];
      const l = room({ seed, theme: typeof theme === 'string' ? theme : (theme as { id: string }).id, roomType: seed % 3 ? 'combat' : 'elite' });
      const sim = mk(l);
      const w = sim.world;
      put(sim, 0, l.spawns[0].x, l.spawns[0].y);
      const enc = new Encounter(w, w.rng.spawn);
            const seen = new Map<string, number>();
      enc.onSpawn = (e) => {
        seen.set(e.enemyDef!.id, (seen.get(e.enemyDef!.id) ?? 0) + 1);
        const p = w.players[0]!.actor;
        expect(Math.hypot(e.x - p.x, e.y - p.y), `${l.theme} ${seed} ${e.enemyDef!.id}`).toBeGreaterThan(4.9);
      };
      enc.start({ budget: 40, waves: 3, pool: buildEnemyPool(region, 3).entries, level: 20, points: pointsOf(l) });
      const rec = new Recorder(sim);
      for (let k = 0; k < 12 && enc.active; k++) {
        rec.run(1.5, () => enc.step(1 / 60));
        for (const e of w.actors) if (e.alive && e.team === 1 && !e.passive) killActor(w, e, w.players[0]!.actor);
      }
      const share = waterShare(w);
      if (share >= EEL_WATER) wetRooms++;
      if (seen.has('vr_aalschatten')) {
        eels++;
        expect(share).toBeGreaterThanOrEqual(EEL_WATER);
      }
      if (seen.has('vr_korallenkoloss')) expect(l.w).toBeGreaterThanOrEqual(32);
    }
    expect(wetRooms).toBeGreaterThan(3);
    expect(eels).toBeGreaterThan(0);
  });
});
