/** Complete fights against Nharos: all five phases, alone and together (see bosses.test.ts for the rules). */
import { describe, expect, it } from 'vitest';
import { NHAROS, type ClassKey } from './kit';
import { fight, sound } from './fight';

describe('Nharos, der Verschlinger', () => {
  for (const [team, seed] of [
    [['vernichter', 'arkanistin'], 11],
    [['arkanistin'], 11],
    [['vernichter'], 14],
  ] as [ClassKey[], number][]) {
    it(`against ${team.join(' + ')}: five phases, the door is held`, () => {
      const r = fight(NHAROS, team, { seed });
      sound(r, [300, 960], [0, 1, 2, 3, 4]);
      expect(r.attacks.size).toBeGreaterThanOrEqual(12);
      expect(r.said('Ein Riegel fällt')).toBeGreaterThanOrEqual(1);
      expect(r.downs).toBeLessThanOrEqual(2);
      expect(r.pressure).toBeLessThan(1.8);
    }, 120000);
  }
});
