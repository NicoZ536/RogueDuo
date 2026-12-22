/**
 * The two warden fights of Die vergessene Wüste (the main boss: ./sandverschlinger.test.ts), played by VwBots at equal
 * level in the real arenas under the real rules: alone there is one 'Letzter Funke', in co-op somebody has to revive.
 * The characters have the gear of docs/BALANCE.md §3.2 but no talents, resistances or boons. Bots play without breaks:
 * people need roughly 1.5 to 2 times as long, which is where the 3–4 minutes of the region document come from.
 */
import { describe, expect, it } from 'vitest';
import type { PlayerLoadout } from '../../../../../src/sim/api';
import { fight, type Fight } from './bot';
import { fighter } from './kit';

const TEAMS = [['Vernichter alone', ['vernichter']], ['Arkanistin alone', ['arkanistin']], ['together', ['vernichter', 'arkanistin']]] as const;
const SEEDS = [101, 102, 103];
for (const [id, level] of [['vw_mb_grabwaechter', 34], ['vw_mb_skarabaeenmutter', 38]] as const) {
  describe(id, () => {
    for (const [name, team] of TEAMS) {
      it(`${name}: finished within the window and fair`, () => {
        const list: Fight[] = SEEDS.map((seed) => fight(id, team.map((c): PlayerLoadout => fighter(c, level)), { level, seed, limit: 420 }));
        for (const r of list) {
          expect(r.unannounced).toEqual([]);
          expect(r.worst).toBeLessThan(0.35);
          expect(r.phases).toEqual([0, 1]);
          if (!r.won) continue;
          expect(r.time).toBeGreaterThan(70);
          expect(r.time).toBeLessThan(240);
        }
        expect(list.filter((r) => r.won).length).toBeGreaterThanOrEqual(team.length > 1 ? 3 : 2);
      }, 120000);
    }
  });
}
