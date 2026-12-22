/** Ylvara, played by FrostBots under the conditions of ./bosses.test.ts. */
import { describe, expect, it } from 'vitest';
import { NAME, TEAMS, crew, fair, type Team } from './crew';
import { fight } from './kit';

describe('boss_ylvara', () => {
  const c = { worst: 0.35, phases: [0, 1, 2] };
  const WINDOW: Record<Team, [number, number]> = { v: [220, 480], a: [90, 260], va: [100, 300] };
  for (const team of TEAMS) {
    // the Vernichter without talents is at the limit of what one alone can do here: one attempt may fail
    const need = team === 'v' ? 2 : 3;
    it(`${NAME[team]}: won ${need} of 3 times within ${WINDOW[team][0]}–${WINDOW[team][1]} s, the song hardly ever sung to its end`, () => {
      const list = [101, 102, 103].map((seed) => fight('boss_ylvara', crew(team, 34), { level: 34, seed, limit: 540 }));
      for (const r of list) {
        fair(r, c);
        expect(r.announces.get('Wiegenlied') ?? 0).toBeGreaterThan(0);
        if (!r.won) continue;
        expect(r.time).toBeGreaterThan(WINDOW[team][0]);
        expect(r.time).toBeLessThan(WINDOW[team][1]);
      }
      // unbroken it can be survived (mechanics.test.ts); these bots miss about one song in fifteen
      expect(list.reduce((n, r) => n + (r.announces.get('Der Schlusston!') ?? 0), 0)).toBeLessThanOrEqual(1);
      expect(list.filter((r) => r.won).length).toBeGreaterThanOrEqual(need);
    }, 120000);
  }
});
