/** The fight against Malgrath, played by AshBots at equal level under the real rules; characters as in ./bosses.test.ts. */
import { describe, expect, it } from 'vitest';
import type { PlayerLoadout } from '../../../../../src/sim/api';
import { fight, fighter, type Fight } from './kit';

const ve = (l: number): PlayerLoadout => fighter('vernichter', l);
const ar = (l: number): PlayerLoadout => fighter('arkanistin', l);
const run = (id: string, level: number, team: PlayerLoadout[], seeds: number[]): Fight[] => seeds.map((seed) => fight(id, team, { level, seed, limit: 480 }));
/** `worst`: largest single hit as share of full health (a split mark nobody shares costs half). */
function fair(list: Fight[], phases: number[], worst: number): void {
  for (const r of list) {
    expect(r.unannounced).toEqual([]);
    expect(r.worst).toBeLessThan(worst);
    if (r.won) expect(r.phases).toEqual(phases);
  }
}

/**
 * Malgrath is a close fight for characters without talents, so single runs may be lost. Every team plays the same six
 * seeds, none picked for its result; measured when this was written: 6, 5 and 5 of 6 won in 176–285 s.
 */
describe('boss_malgrath', () => {
  const SEEDS = [101, 102, 103, 104, 105, 106];
  for (const [name, team, limit] of [['Vernichter alone', [ve(18)], 360], ['Arkanistin alone', [ar(18)], 270], ['together', [ve(18), ar(18)], 270]] as [string, PlayerLoadout[], number][]) {
    it(`${name}: most runs are won, in 2.5 min at least and well before the enrage (8 min)`, () => {
      const list = run('boss_malgrath', 18, team, SEEDS);
      fair(list, [0, 1, 2], 0.4);
      expect(list.filter((r) => r.won).length).toBeGreaterThanOrEqual(4);
      for (const r of list) {
        if (r.won) {
          expect(r.time).toBeGreaterThan(150);
          expect(r.time).toBeLessThan(limit);
        } else expect(r.boss.hp / r.boss.maxHp).toBeLessThan(0.35);
      }
      // the co-op mechanic works for these teams, alone through the echo
      expect(list.some((r) => r.announces.has('Die Glocke fällt!'))).toBe(true);
    }, 120000);
  }
});
