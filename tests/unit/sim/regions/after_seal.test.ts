/** What a restored seal changes in the region (weather, ambience) and what shrines offer there. */
import '../../../../src/data/content';
import { describe, expect, it } from 'vitest';
import { DB } from '../../../../src/data/registry';
import { generateRoom } from '../../../../src/sim/world/roomgen';
import { rollBoons } from '../../../../src/sim/coop/runflags';
import type { ExpeditionScene } from '../../../../src/sim/expedition/scene';
import type { GameSimImpl } from '../../../../src/sim';
import type { ExpeditionSetup } from '../../../../src/sim/api';
import { campaign, loadout, mkSim } from '../helpers';

const SEAL = 'seal_6_restored';
function run(regionId: ExpeditionSetup['regionId'], flags: string[] = [], players = 2): GameSimImpl {
  const sim = mkSim(players > 1 ? [loadout('vernichter'), loadout('arkanistin')] : [loadout('vernichter')], 5, campaign({ flags }));
  sim.startExpedition({ regionId, expeditionId: 'free', difficulty: 'wanderer', modifiers: [], ngPlus: false, seed: 5 });
  return sim;
}

describe('Abgrund after the seal', () => {
  it('E-f8: stillness in about 40 % of the fights instead of 10 %', () => {
    const share = (flags?: ReadonlySet<string>): number => {
      let still = 0;
      let open = 0;
      for (let seed = 1; seed <= 90; seed++) {
        const l = generateRoom({ scene: 'abgrund', region: DB.regions.get('abgrund'), roomType: 'combat', seed, roomId: 1, exits: 1, expeditionId: 'free', layer: 6, layers: 10, theme: 'ab_rand', flags });
        if (l.weather === '') continue;
        open++;
        if (l.weather === 'stillness') still++;
      }
      return still / open;
    };
    expect(share(new Set(['seal_5_restored']))).toBeLessThan(0.2);
    const after = share(new Set([SEAL]));
    expect(after).toBeGreaterThan(0.3);
    expect(after).toBeLessThan(0.55);
  }, 60_000);

  it('E-d12: the run names the other ambience once the flag is set, also in the middle of a run', () => {
    expect(run('abgrund', [SEAL]).run.expedition!.ambience).toBe('ambient_ab_stille');
    expect(run('frostkrone', [SEAL]).run.expedition!.ambience).toBeUndefined();
    const sim = run('abgrund');
    expect(sim.run.expedition!.ambience).toBeUndefined();
    const rev = sim.run.rev;
    (sim.world.scene as ExpeditionScene).setFlag(SEAL);
    expect(sim.run.expedition!.ambience).toBe('ambient_ab_stille');
    expect(sim.run.rev).toBeGreaterThan(rev);
  });
});

describe('boons on offer', () => {
  /** How often boons that satisfy `is` come first in `n` rolls. */
  const count = (sim: GameSimImpl, shrine: boolean, is: (id: string) => boolean, n = 6000): number => {
    let hits = 0;
    for (let i = 0; i < n; i++) if (is(rollBoons(sim.world, sim.world.players[0]!, 1, null, null, shrine)[0])) hits++;
    return hits;
  };
  const own = (id: string): boolean => !!DB.boons.get(id).tags?.includes('abgrund');

  it('E-d10: at shrines of the abyss its own boons weigh twice as much, elsewhere they do not', () => {
    const ab = run('abgrund');
    const plain = count(ab, false, own);
    const shrine = count(ab, true, own);
    expect(plain).toBeGreaterThan(100);
    expect(shrine / plain).toBeGreaterThan(1.6);
    expect(shrine / plain).toBeLessThan(2.2);
    const fk = count(run('frostkrone'), true, own);
    expect(fk / plain).toBeGreaterThan(0.8);
    expect(fk / plain).toBeLessThan(1.2);
  });

  it('boons that need a partner are offered to two players, never to one', () => {
    const needs = (id: string): boolean => DB.boons.get(id).needsPartner === true;
    expect(DB.boons.all().filter((b) => b.tags?.includes('duo')).every((b) => b.needsPartner)).toBe(true);
    expect(needs('boon_fk_zweisam')).toBe(true);
    expect(count(run('frostkrone'), true, needs, 2000)).toBeGreaterThan(20);
    expect(count(run('frostkrone', [], 1), true, needs, 2000)).toBe(0);
  });
});
