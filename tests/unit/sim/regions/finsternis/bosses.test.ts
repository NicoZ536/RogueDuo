/**
 * Complete fights of bots against the two wardens: real arenas, real rules (alone one 'Letzter Funke', in co-op
 * somebody has to revive), equal level, plain weapon and armour, no talents, no boons.
 * Documented windows: docs/regions/finsternis.md, "Bosskämpfe – gemessen".
 */
import { describe, expect, it } from 'vitest';
import { KOLOSS, RICHTER, type ClassKey } from './kit';
import { fight, sound } from './fight';

const VN: ClassKey[] = ['vernichter'];
const AR: ClassKey[] = ['arkanistin'];
const DUO: ClassKey[] = ['vernichter', 'arkanistin'];

describe('Der Seelenrichter', () => {
  for (const team of [VN, AR, DUO]) {
    it(`against ${team.join(' + ')}`, () => {
      const r = fight(RICHTER, team);
      sound(r, [85, 380], [0, 1]);
      expect(r.attacks.size).toBeGreaterThanOrEqual(6);
      expect(r.attacks.has('urteilsstrahl')).toBe(true);
      expect(r.said('Verurteilt')).toBeGreaterThanOrEqual(1);
      expect(r.downs).toBeLessThanOrEqual(1);
      expect(r.pressure).toBeLessThan(3.2);
    }, 60000);
  }
  it('can be beaten without touching the scales', () => {
    const r = fight(RICHTER, DUO, { helps: false });
    expect(r.won).toBe(true);
    expect(r.said('Die Waage steht gleich')).toBe(0);
  }, 60000);
});

describe('Der Knochenkoloss', () => {
  for (const team of [VN, AR, DUO]) {
    it(`against ${team.join(' + ')}`, () => {
      const r = fight(KOLOSS, team);
      sound(r, [110, 380], [0, 1]);
      expect(r.attacks.size).toBeGreaterThanOrEqual(4);
      expect(r.downs).toBeLessThanOrEqual(1);
      expect(r.pressure).toBeLessThan(1.5);
    }, 60000);
  }
});
