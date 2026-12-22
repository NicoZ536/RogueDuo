/**
 * The two warden fights of the Frostkrone, played by FrostBots at equal level in the real arenas under the real rules
 * (alone: one 'Letzter Funke', then it is over). Characters have the gear of docs/BALANCE.md §3.2 but no talents,
 * resistances or boons, so the fights are a little harder here than in a real run.
 */
import { describe, expect, it } from 'vitest';
import { NAME, TEAMS, crew, fair, type Team } from './crew';
import { fight } from './kit';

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
