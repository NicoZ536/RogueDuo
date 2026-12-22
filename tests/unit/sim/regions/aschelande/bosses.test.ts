/**
 * The two warden fights of the Aschelande (Malgrath: ./malgrath.test.ts), played by AshBots at equal level in the real arenas under the real rules
 * (alone: one 'Letzter Funke', then it is over). Characters have the gear of docs/BALANCE.md §3.2 but no talents,
 * resistances or boons, so the fights are a little harder here than in a real run.
 */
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

for (const [id, level] of [['al_mb_schlackenbestie', 10], ['al_mb_aschepriester', 14]] as const) {
  describe(id, () => {
    for (const [name, team] of [['Vernichter alone', [ve(level)]], ['Arkanistin alone', [ar(level)]], ['together', [ve(level), ar(level)]]] as [string, PlayerLoadout[]][]) {
      it(`${name}: won within 45–130 s`, () => {
        const list = run(id, level, team, [101, 102, 103]);
        fair(list, [0, 1], 0.55);
        for (const r of list) {
          expect(r.won).toBe(true);
          expect(r.time).toBeGreaterThan(45);
          expect(r.time).toBeLessThan(130);
        }
      }, 120000);
    }
  });
}
