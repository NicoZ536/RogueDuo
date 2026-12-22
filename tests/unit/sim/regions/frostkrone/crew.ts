/** Who fights the bosses of the Frostkrone in the tests, and what must hold for every such fight. */
import { expect } from 'vitest';
import type { PlayerLoadout } from '../../../../../src/sim/api';
import { fighter, type Fight } from './kit';

export const TEAMS = ['v', 'a', 'va'] as const;
export type Team = (typeof TEAMS)[number];
export const NAME: Record<Team, string> = { v: 'Vernichter alone', a: 'Arkanistin alone', va: 'together' };
export const crew = (t: Team, level: number): PlayerLoadout[] => [...t].map((c) => fighter(c === 'v' ? 'vernichter' : 'arkanistin', level));

/** What holds for every fight, won or lost. */
export function fair(r: Fight, c: { worst: number; phases: number[] }): void {
  expect(r.unannounced).toEqual([]);
  expect(r.worst).toBeLessThan(c.worst);
  if (r.won) expect(r.phases).toEqual(c.phases);
}
