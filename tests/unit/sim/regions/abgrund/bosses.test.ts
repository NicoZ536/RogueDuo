/**
 * Complete fights of bots against the two wardens and the Stimme der Leere: real arenas, real rules (alone one 'Letzter
 * Funke', in co-op somebody has to revive), equal level, weapon and armour after docs/BALANCE.md, no talents, no boons.
 * Windows and measured values: docs/regions/abgrund.md, "Bosskämpfe – gemessen".
 */
import { describe, expect, it } from 'vitest';
import { fight, fighter, type Fight } from './kit';

const TEAMS = { solo_nah: ['vernichter'], solo_fern: ['arkanistin'], duo: ['vernichter', 'arkanistin'] } as const;
function run(boss: string, team: keyof typeof TEAMS, level: number, seed: number): Fight {
  return fight(boss, TEAMS[team].map((c) => fighter(c, level)), { level, seed });
}
/** Won inside the window through all phases; nothing out of the blue, no single hit above `worst` of the health. */
function sound(r: Fight, window: readonly [number, number], phases: number[], worst: number): void {
  expect(r.won, `lost after ${r.time.toFixed(0)} s at ${((r.boss.hp / r.boss.maxHp) * 100).toFixed(0)} %`).toBe(true);
  expect(r.time).toBeGreaterThan(window[0]);
  expect(r.time).toBeLessThan(window[1]);
  expect(r.phases).toEqual(phases);
  expect(r.unannounced).toEqual([]);
  expect(r.worst, r.worstBy).toBeLessThan(worst);
  expect(r.downs).toBeLessThanOrEqual(1);
}

describe('Der Risswandler (level 42)', () => {
  for (const [team, seed, window] of [
    ['solo_nah', 1, [130, 300]], // 145–207 s over six seeds since the Vernichter ignores part of the armour
    ['solo_fern', 2, [90, 200]],
    ['duo', 1, [100, 240]],
    ['duo', 3, [100, 240]],
  ] as const) {
    it(`${team}, seed ${seed}`, () => {
      const r = run('ab_mb_risswandler', team, 42, seed);
      sound(r, window, [0, 1], 0.3);
      expect(r.attacks.size).toBeGreaterThanOrEqual(6);
      expect(r.announces.get('Eine Hälfte kniet') ?? 0).toBeGreaterThanOrEqual(1);
    }, 120000);
  }
});

describe('Der Spiegelzwilling (level 46)', () => {
  for (const [team, seed, window] of [
    ['solo_nah', 1, [110, 270]], // the mirror slabs hold on this level: fewer detours, a shorter fight
    ['solo_fern', 1, [100, 220]],
    ['duo', 1, [80, 220]],
    ['duo', 3, [80, 220]],
  ] as const) {
    it(`${team}, seed ${seed}`, () => {
      const r = run('ab_mb_spiegelzwilling', team, 46, seed);
      sound(r, window, [0, 1], 0.35);
      expect(r.attacks.has('spiegelresonanz')).toBe(true);
    }, 120000);
  }
});

describe('Die Stimme der Leere (level 50)', () => {
  for (const [team, seed, window] of [
    ['solo_nah', 1, [260, 480]], // 294–335 s over six seeds
    ['solo_fern', 1, [200, 420]],
    ['duo', 1, [180, 420]],
    ['duo', 3, [180, 420]],
  ] as const) {
    it(`${team}, seed ${seed}: three phases, three verses`, () => {
      const r = run('boss_stimme_der_leere', team, 50, seed);
      sound(r, window, [0, 1, 2], 0.4);
      expect(r.announces.get('Schlussvers')).toBe(3);
      expect(r.announces.get('Der Vers bricht') ?? 0).toBeGreaterThanOrEqual(1);
      expect(r.attacks.size).toBeGreaterThanOrEqual(9);
    }, 120000);
  }
  it('NG+ on the highest difficulty: every attack of hers starts at least once and stays announced', () => {
    const seen = new Set<string>();
    for (const seed of [1, 2]) {
      const r = fight('boss_stimme_der_leere', TEAMS.duo.map((c) => ({ ...fighter(c, 50), soulAct: 'seelenstoss' })), { level: 46, seed, difficulty: 'verdammnis', ngPlus: true, limit: 200 });
      expect(r.unannounced).toEqual([]);
      for (const a of r.attacks.keys()) seen.add(a);
    }
    for (const a of ['silbe', 'versstrahl', 'klangring', 'widerhall', 'kanon']) expect([...seen], a).toContain(a);
  }, 120000);
});
