/**
 * Two bots play the three story expeditions of the Frostkrone from the start room to the results: every layer, both
 * wardens and Ylvara in their arenas, no soft-lock, nothing the bots could not reach.
 */
import { describe, expect, it } from 'vitest';
import '../../../../../src/data/content/enemies';
import type { SimEvent } from '../../../../../src/sim/api';
import type { GameSimImpl } from '../../../../../src/sim';
import { reach, walkMask } from '../../../../../src/sim/world/validate';
import { roomMeta } from '../../../../../src/sim/world/roomgen';
import { DB, SETUP, drain, loadout, mkSim, scene } from '../../expedition/kit';
import { SmashBots } from './smash';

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
/** Is this place closed for somebody who smashes nothing, but open for somebody who does? */
function needsSwing(sim: GameSimImpl, what: string): boolean {
  const at = /@ ([\d.]+),([\d.]+)/.exec(what);
  if (!at) return false;
  const l = sim.layout;
  const live = { ...l, props: l.props.filter((p) => p.ent === 0 || !sim.world.deadProps.has(p.ent)) };
  const open = (smash: boolean): boolean => {
    const seen = reach(live, walkMask(live, undefined, smash), l.spawns[0]);
    for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) if (Math.hypot(ox, oy) <= 1.5 && seen[Math.floor(Number(at[2]) + oy) * l.w + Math.floor(Number(at[1]) + ox)]) return true;
    return false;
  };
  return !open(false) && open(true);
}
function play(expeditionId: string, players: number, seed: number): Run {
  const sim = mkSim(players === 2 ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('arkanistin')], seed);
  drain(sim);
  sim.startExpedition({ ...SETUP, regionId: 'frostkrone', expeditionId, seed });
  const bots = new SmashBots(sim);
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
      // the bots smash nothing but ice walls: what an urn or a figure walls in only needs a swing at it
      for (; seen < bots.gaveUp.length; seen++) if (!needsSwing(sim, bots.gaveUp[seen])) out.gaveUp.push(bots.gaveUp[seen]);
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

/** Themes each stage may show (docs/regions/frostkrone.md, section f). */
const STAGE_THEMES: Record<string, string[]> = {
  fk_exp1: ['fk_nordpass', 'fk_gefrorener_zug', 'fk_gletscherspalte'],
  fk_exp2: ['fk_hochfirn', 'fk_gletscherspalte', 'fk_gefrorener_zug'],
  fk_exp3: ['fk_stille_halle', 'fk_hochfirn'],
};

describe('frostkrone: story expeditions with bots', () => {
  for (const exp of DB.regions.get('frostkrone').expeditions) {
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
          if (type === 'combat' || type === 'elite') expect(STAGE_THEMES[exp.id], r.themes[i]).toContain(r.themes[i]);
        });
        expect(r.events.some((e) => e.t === 'progress' && e.ev.p === 'kill' && e.ev.enemy === exp.finaleEnemy)).toBe(true);
      }, 120000);
    }
  }
});
