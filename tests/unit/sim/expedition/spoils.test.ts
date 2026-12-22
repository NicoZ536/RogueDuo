/** What a kill is worth: enemies of the room pay in full, summoned ones a quarter of the experience and nothing else. */
import { describe, expect, it } from 'vitest';
import { drain, enemies, loadout, mkSim, scene, SETUP, stepN } from './kit';
import type { GameSimImpl } from '../../../../src/sim';
import { killActor } from '../../../../src/sim/combat/damage';
import type { Actor } from '../../../../src/sim/core/entities';
import { spawnEnemy, summonSpoils } from '../../../../src/sim/enemies/spawn';
import { mkSim as mkPlain } from '../helpers';

const ID = 'fw_mb_hohler_ritter'; // a warden: every grant of a kill is certain, not a matter of luck

function run(): GameSimImpl {
  const sim = mkSim([loadout('vernichter'), loadout('arkanistin')]);
  sim.startExpedition(SETUP);
  stepN(sim, 5);
  drain(sim);
  return sim;
}
/** Everything a kill can hand out. */
function spoils(sim: GameSimImpl, e: Actor): Record<string, number> {
  const w = sim.world;
  const before = { xp: w.counters.xp, soul: w.soulEnergy, pickups: w.pickups.length };
  killActor(w, e, w.players[0]!.actor);
  const ev = drain(sim);
  return {
    xp: w.counters.xp - before.xp,
    soul: w.soulEnergy - before.soul,
    pickups: w.pickups.length - before.pickups,
    quest: ev.filter((x) => x.t === 'progress' && x.ev.p === 'kill').length,
  };
}

describe('spoils of a kill', () => {
  it('a room enemy gives experience, soul energy, loot and quest progress; a summoned one only a quarter of the experience', () => {
    const sim = run();
    const w = sim.world;
    w.soulEnergy = 0;
    const real = spawnEnemy(w, ID, 8, 8, { level: 10 })!;
    const xp = real.xp;
    const add = spawnEnemy(w, ID, 9, 8, { level: 10, spawnedBy: real.id, how: 'summon' })!;
    summonSpoils(real, add);
    expect(spoils(sim, add)).toEqual({ xp: Math.round(xp * 0.25), soul: 0, pickups: 0, quest: 0 });
    const full = spoils(sim, real);
    expect(full.xp).toBe(xp);
    expect(full.soul).toBeGreaterThan(0);
    expect(full.pickups).toBeGreaterThan(0);
    expect(full.quest).toBe(1);
  });

  it('summoned units drop nothing in the simple arena either', () => {
    const sim = mkPlain([loadout('vernichter')]);
    sim.startExpedition({ ...SETUP, regionId: 'nirgendwo' as typeof SETUP.regionId, expeditionId: 'free', modifiers: [] });
    drain(sim);
    const w = sim.world;
    for (let i = 0; i < 20; i++) expect(spoils(sim, spawnEnemy(w, ID, 8, 8, { spawnedBy: -1 })!).pickups).toBe(0);
    expect(spoils(sim, spawnEnemy(w, ID, 8, 8)!).pickups).toBeGreaterThan(0);
  });

  it('keeping a summoner alive never pays more than killing it: the brood shares one budget', () => {
    const sim = run();
    const w = sim.world;
    const caller = spawnEnemy(w, ID, 8, 8, { level: 10 })!;
    let sum = 0;
    for (let i = 0; i < 12; i++) {
      const add = spawnEnemy(w, ID, 9, 8, { level: 10, spawnedBy: caller.id })!;
      summonSpoils(caller, add);
      sum += spoils(sim, add).xp;
    }
    expect(sum).toBe(caller.xp);
    expect(enemies(w).includes(caller)).toBe(true);
    expect(scene(sim).done).toBe(false);
  });
});
