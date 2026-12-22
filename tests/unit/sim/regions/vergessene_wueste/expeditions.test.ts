/**
 * Bots play the three story expeditions of the Vergessene Wüste from the start room to the results: every
 * layer, both wardens and the Sandverschlinger in their arenas, no soft-lock, nothing the bots could not reach.
 */
import { describe, expect, it } from 'vitest';
import '../../../../../src/data/content/enemies';
import { Btn, EntFlag, type SimEvent } from '../../../../../src/sim/api';
import type { Actor } from '../../../../../src/sim/core/entities';
import { roomMeta } from '../../../../../src/sim/world/roomgen';
import { walkMask } from '../../../../../src/sim/world/validate';
import { Bots, DB, SETUP, drain, loadout, mkSim, scene } from '../../expedition/kit';

/**
 * Loot behind crates and amphorae only needs a swing at them, which the shared bots do not know: is the place
 * connected to the player once everything breakable is gone?
 */
function behindCrates(sim: ReturnType<typeof mkSim>, what: string): boolean {
  const at = /@ ([\d.]+),([\d.]+)/.exec(what);
  if (!at) return false;
  const l = sim.layout;
  const free = walkMask({ ...l, props: l.props.filter((p) => !DB.props.get(p.def).destructible) });
  const a = sim.world.players[0]!.actor;
  const seen = new Uint8Array(free.length);
  const q = [Math.floor(a.y) * l.w + Math.floor(a.x)];
  seen[q[0]] = 1;
  for (let k = 0; k < q.length; k++) {
    if (Math.hypot((q[k] % l.w) + 0.5 - Number(at[1]), Math.floor(q[k] / l.w) + 0.5 - Number(at[2])) < 1) return true;
    for (const o of [-1, 1, -l.w, l.w]) {
      const n = q[k] + o;
      if (seen[n] || !free[n]) continue;
      seen[n] = 1;
      q.push(n);
    }
  }
  return false;
}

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
  const sim = mkSim(players === 2 ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('arkanistin')], seed);
  drain(sim);
  sim.startExpedition({ ...SETUP, regionId: 'vergessene_wueste', expeditionId, seed });
  const bots = new Bots(sim);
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
      for (; seen < bots.gaveUp.length; seen++) if (!behindCrates(sim, bots.gaveUp[seen])) out.gaveUp.push(bots.gaveUp[seen]);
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

describe('vergessene_wueste: story expeditions with bots', () => {
  for (const exp of DB.regions.get('vergessene_wueste').expeditions) {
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
        expect(r.themes.every((t) => t.startsWith('vw_') || t.startsWith('arena'))).toBe(true);
        expect(r.events.some((e) => e.t === 'progress' && e.ev.p === 'kill' && e.ev.enemy === exp.finaleEnemy)).toBe(true);
      }, 120000);
    }
  }
});
