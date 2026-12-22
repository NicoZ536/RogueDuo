/** Der Sandverschlinger at equal level (42), played to the end by VwBots; the rules of the setting: ./wardens.test.ts. */
import { describe, expect, it } from 'vitest';
import type { PlayerLoadout } from '../../../../../src/sim/api';
import { fight } from './bot';
import { fighter } from './kit';

const TEAMS = [['Vernichter alone', ['vernichter'], 1], ['Arkanistin alone', ['arkanistin'], 1], ['together', ['vernichter', 'arkanistin'], 2]] as const;
describe('boss_sandverschlinger', () => {
  for (const [name, team, wins] of TEAMS) {
    it(`${name}: finished within the window and fair`, () => {
      let won = 0;
      for (const seed of [102, 103]) {
        const r = fight('boss_sandverschlinger', team.map((c): PlayerLoadout => fighter(c, 42)), { level: 42, seed, limit: 660 });
        expect(r.unannounced).toEqual([]);
        expect(r.worst).toBeLessThan(0.35);
        expect(r.phases).toEqual([0, 1, 2]);
        if (!r.won) continue;
        won++;
        expect(r.time).toBeGreaterThan(180);
        expect(r.time).toBeLessThan(560);
      }
      expect(won).toBeGreaterThanOrEqual(wins);
    }, 120000);
  }
});
