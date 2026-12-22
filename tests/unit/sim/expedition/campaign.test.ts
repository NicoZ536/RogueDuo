/**
 * Whole expeditions with the real enemy, warden and boss content (no stand-ins): the three story expeditions of the
 * Flüsterwald alone and together, and one free expedition in every other region — start room to results to hub.
 */
import { describe, expect, it } from 'vitest';
import '../../../../src/data/content/enemies';
import type { SimEvent } from '../../../../src/sim/api';
import { Bots, DB, SETUP, STAND_INS, drain, loadout, mkSim, scene } from './kit';

interface Result {
  success: boolean;
  rooms: string[];
  boss: string | null;
  warnings: string[];
  events: SimEvent[];
}
function play(players: number, regionId: string, expeditionId: string, seed: number): Result {
  const sim = mkSim(players === 2 ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('vernichter')], seed);
  drain(sim);
  sim.startExpedition({ ...SETUP, regionId: regionId as typeof SETUP.regionId, expeditionId, seed });
  const bots = new Bots(sim);
  const out: Result = { success: false, rooms: [], boss: null, warnings: [], events: bots.events };
  let last = -1;
  bots.run(
    () => {
      const ex = sim.run.expedition;
      if (ex && ex.roomIndex !== last) {
        last = ex.roomIndex;
        out.rooms.push(ex.roomType);
      }
      if (sim.run.summary) {
        out.success = sim.run.summary.success;
        out.boss = sim.run.summary.bossKilled;
        out.warnings = scene(sim).warnings.slice();
      }
      return sim.run.scene === 'hub';
    },
    60 * 40,
    `the end of ${expeditionId}`,
  );
  return out;
}

describe('expeditions with the real content', () => {
  it('uses the authored wardens and the boss', () => {
    expect(STAND_INS).toBe(false);
  });

  const fw = DB.regions.get('fluesterwald');
  for (const exp of fw.expeditions) {
    for (const players of [1, 2]) {
      it(`${exp.id} with ${players} player(s): every layer, the finale, results, hub`, () => {
        const r = play(players, 'fluesterwald', exp.id, 21);
        expect(r.success).toBe(true);
        expect(r.rooms.length).toBe(exp.layers + 2);
        expect(r.rooms[r.rooms.length - 1]).toBe(exp.finale);
        expect(r.warnings.filter((w) => !w.startsWith('loot table'))).toEqual([]);
        expect(r.events.some((e) => e.t === 'progress' && e.ev.p === 'kill' && e.ev.enemy === exp.finaleEnemy)).toBe(true);
        if (exp.finale === 'boss') expect(r.boss).toBe(exp.finaleEnemy);
      }, 120000);
    }
  }

  for (const region of DB.regions.all()) {
    if (region.id === 'fluesterwald') continue;
    it(`free expedition in ${region.id} can be finished`, () => {
      const r = play(2, region.id, 'free', 21);
      expect(r.success).toBe(true);
      expect(r.rooms.length).toBe(9);
      expect(r.warnings.filter((w) => w.includes('unreachable') || w.includes('is not registered — no'))).toEqual([]);
    }, 120000);
  }
});
