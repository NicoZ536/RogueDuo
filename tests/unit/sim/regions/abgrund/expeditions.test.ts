/**
 * Two bots play the three story expeditions of the Abgrund from the start room to the results: every layer, both
 * wardens and Sereth in their arenas, no soft-lock, nothing the bots could not reach.
 */
import { describe, expect, it } from 'vitest';
import '../../../../../src/data/content/enemies';
import type { SimEvent } from '../../../../../src/sim/api';
import { roomMeta } from '../../../../../src/sim/world/roomgen';
import { DB, SETUP, drain, loadout, mkSim, scene } from '../../expedition/kit';
import { RiftBots } from './walker';

interface Run {
  success: boolean;
  rooms: string[];
  themes: string[];
  warnings: string[];
  repairs: string[];
  gaveUp: string[];
  events: SimEvent[];
  time: number;
}
function play(expeditionId: string, players: number, seed: number): Run {
  const level = DB.regions.get('abgrund').expeditions.find((e) => e.id === expeditionId)!.enemyLevel;
  const sim = mkSim(players === 2 ? [loadout('vernichter', { level }), loadout('arkanistin', { level })] : [loadout('arkanistin', { level })], seed);
  drain(sim);
  sim.startExpedition({ ...SETUP, regionId: 'abgrund', expeditionId, seed });
  const bots = new RiftBots(sim);
  const out: Run = { success: false, rooms: [], themes: [], warnings: [], repairs: [], gaveUp: [], events: bots.events, time: 0 };
  let last = -1;
  let seen = 0;
  bots.run(
    () => {
      const ex = sim.run.expedition;
      if (ex && ex.roomIndex !== last && sim.run.phase === 'intro') {
        last = ex.roomIndex;
        out.rooms.push(ex.roomType);
        out.themes.push(sim.layout.theme);
        out.repairs.push(...roomMeta(sim.layout).warnings);
      }
      // coins lying among crates only need a swing at the crates (the bots do not smash them)
      for (; seen < bots.gaveUp.length; seen++) {
        const at = /@ ([\d.]+),([\d.]+)/.exec(bots.gaveUp[seen]);
        const near = at && sim.layout.props.some((p) => DB.props.get(p.def).destructible && Math.hypot(p.x - Number(at[1]), p.y - Number(at[2])) < 1.2);
        if (!near) out.gaveUp.push(bots.gaveUp[seen]);
      }
      if (sim.run.summary) {
        out.success = sim.run.summary.success;
        out.warnings = scene(sim).warnings.slice();
      }
      return sim.run.scene === 'hub';
    },
    60 * 40,
    `the end of ${expeditionId}`,
  );
  out.time = sim.time;
  return out;
}

/** Themes each stage may show (docs/regions/abgrund.md, section f). */
const STAGE_THEMES: Record<string, string[]> = {
  ab_exp1: ['ab_rand', 'ab_schwebende_ruinen'],
  ab_exp2: ['ab_kettengrube', 'ab_schwebende_ruinen', 'ab_spiegelhalle'],
  ab_exp3: ['ab_kanzel', 'ab_spiegelhalle', 'ab_kettengrube'],
};

describe('abgrund: story expeditions with bots', () => {
  for (const exp of DB.regions.get('abgrund').expeditions) {
    for (const [players, seed] of [
      [2, 21],
      [2, 77],
      [1, 5],
    ]) {
      it(`${exp.id}, ${players} player(s), seed ${seed}`, () => {
        const r = play(exp.id, players, seed);
        expect(r.success).toBe(true);
        expect(r.rooms.length).toBe(exp.layers + 2);
        expect(r.rooms[r.rooms.length - 1]).toBe(exp.finale);
        expect(r.warnings.filter((w) => !w.startsWith('loot table'))).toEqual([]);
        expect(r.repairs.filter((w) => !w.startsWith('repair'))).toEqual([]);
        expect(r.gaveUp).toEqual([]);
        // stagings of events and story beats may bring their own look
        r.rooms.forEach((type, i) => {
          if (type === 'combat' || type === 'elite') expect(STAGE_THEMES[exp.id]).toContain(r.themes[i]);
        });
        expect(r.events.some((e) => e.t === 'progress' && e.ev.p === 'kill' && e.ev.enemy === exp.finaleEnemy)).toBe(true);
      }, 120000);
    }
  }
});
