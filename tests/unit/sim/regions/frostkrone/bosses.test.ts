/**
 * The three boss fights of the Frostkrone, played by FrostBots at equal level in the real arenas under the real rules
 * (alone: one 'Letzter Funke', then it is over). Characters have the gear of docs/BALANCE.md §3.2 but no talents,
 * resistances or boons, so the fights are a little harder here than in a real run.
 */
import { describe, expect, it } from 'vitest';
import type { PlayerLoadout } from '../../../../../src/sim/api';
import { fight, fighter, type Fight } from './kit';

const TEAMS = ['v', 'a', 'va'] as const;
type Team = (typeof TEAMS)[number];
const NAME: Record<Team, string> = { v: 'Vernichter alone', a: 'Arkanistin alone', va: 'together' };
const crew = (t: Team, level: number): PlayerLoadout[] => [...t].map((c) => fighter(c === 'v' ? 'vernichter' : 'arkanistin', level));

interface Case {
  id: string;
  level: number;
  phases: number[];
  /** Largest single hit as share of full health. */
  worst: number;
  /** Shortest and longest fight (s) per team. */
  time: Record<Team, [number, number]>;
}
const CASES: Case[] = [
  { id: 'fk_mb_frostwyrm', level: 26, phases: [0, 1], worst: 0.35, time: { v: [120, 300], a: [80, 240], va: [70, 210] } },
  { id: 'fk_mb_eisgardist', level: 31, phases: [0, 1], worst: 0.25, time: { v: [150, 340], a: [50, 150], va: [50, 140] } },
];
/** What holds for every fight, won or lost. */
function fair(r: Fight, c: Pick<Case, 'worst' | 'phases'>): void {
  expect(r.unannounced).toEqual([]);
  expect(r.worst).toBeLessThan(c.worst);
  if (r.won) expect(r.phases).toEqual(c.phases);
}

for (const c of CASES) {
  describe(c.id, () => {
    for (const team of TEAMS) {
      it(`${NAME[team]}: won within ${c.time[team][0]}–${c.time[team][1]} s`, () => {
        for (const seed of [101, 102, 103]) {
          const r = fight(c.id, crew(team, c.level), { level: c.level, seed, limit: 480 });
          fair(r, c);
          expect(r.won, `seed ${seed}`).toBe(true);
          expect(r.time).toBeGreaterThan(c.time[team][0]);
          expect(r.time).toBeLessThan(c.time[team][1]);
        }
      }, 120000);
    }
  });
}

describe('boss_ylvara', () => {
  const c = { worst: 0.35, phases: [0, 1, 2] };
  const WINDOW: Record<Team, [number, number]> = { v: [220, 480], a: [90, 260], va: [100, 300] };
  for (const team of TEAMS) {
    // the Vernichter without talents is at the limit of what one alone can do here: one attempt may fail
    const need = team === 'v' ? 2 : 3;
    it(`${NAME[team]}: won ${need} of 3 times within ${WINDOW[team][0]}–${WINDOW[team][1]} s, the song broken every time`, () => {
      const list = [101, 102, 103].map((seed) => fight('boss_ylvara', crew(team, 34), { level: 34, seed, limit: 540 }));
      for (const r of list) {
        fair(r, c);
        expect(r.announces.get('Wiegenlied') ?? 0).toBeGreaterThan(0);
        expect(r.announces.get('Der Schlusston!') ?? 0).toBe(0);
        if (!r.won) continue;
        expect(r.time).toBeGreaterThan(WINDOW[team][0]);
        expect(r.time).toBeLessThan(WINDOW[team][1]);
      }
      expect(list.filter((r) => r.won).length).toBeGreaterThanOrEqual(need);
    }, 120000);
  }
});
