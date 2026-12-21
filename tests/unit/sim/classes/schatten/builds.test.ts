/**
 * The three documented example builds (docs/classes/schatten.md §4) compile cleanly, fight plausibly and stay near
 * the reference numbers of docs/BALANCE.md. Measured values: section "Messwerte" of the class document.
 */
import { describe, expect, it } from 'vitest';
import { BUILDS, M, S, Slot, arena, buildLoadout, campaign, fight, pack, ranksAtLevel, sustained, weaponDamageAt } from './kit';
import { compileBuild } from '../../../../../src/sim/build/compile';

/** Sustained single-target reference: 2.6 × attack damage per second × expected bonuses M(level) (BALANCE §3.2/3.3). */
const reference = (level: number): number => 2.6 * (12 + 1.2 * (level - 1) + weaponDamageAt(level)) * M(level);

describe('example builds', () => {
  for (const b of BUILDS) {
    it(`${b.key} compiles without warnings at every level and owns its abilities from the documented levels`, () => {
      for (const level of [4, 8, 12, 20, 40, 60]) {
        const build = compileBuild(buildLoadout(b, level), campaign());
        expect(build.warnings, `level ${level}`).toEqual([]);
        for (const id of [build.basicId, build.dashId, ...build.skillIds, build.ultimateId]) expect(build.ability(id), id).not.toBeNull();
      }
      expect(Object.values(ranksAtLevel(b, 60)).reduce((s, r) => s + r, 0)).toBe(70);
      const granted = compileBuild(buildLoadout(b, 30), campaign()).granted;
      expect(granted.has(b.ult)).toBe(true);
    });

    for (const level of [20, 60]) {
      it(`${b.key} L${level}: sustained damage within a factor of two of the reference, focus lasts`, () => {
        const r = sustained(b, buildLoadout(b, level));
        const ref = reference(level);
        expect(r.dps).toBeGreaterThan(ref * 0.7);
        expect(r.dps).toBeLessThan(ref * 2.05);
        expect(r.starved).toBeLessThan(0.25);
        for (const s of b.skills) expect(r.casts[s] ?? 0, s).toBeGreaterThanOrEqual(3);
        expect(r.casts[b.ult] ?? 0).toBeGreaterThanOrEqual(1);
      });
      it(`${b.key} L${level}: beats a pack, an elite and a warden in time and alive`, () => {
        const run = (ids: string[], opts?: Parameters<typeof pack>[2], limit = 180) => {
          const sim = arena([buildLoadout(b, level)]);
          pack(sim, ids, opts);
          return fight(sim, { limit, dist: b.dist });
        };
        const trash = run(['core_husk', 'core_husk', 'core_husk', 'core_spitter', 'core_spitter'], undefined, 40);
        expect(trash.won).toBe(true);
        expect(trash.time).toBeLessThan(12);
        expect(trash.minHp).toBeGreaterThan(0.5);
        const elite = run(['core_husk'], { elite: true });
        expect(elite.won).toBe(true);
        expect(elite.time).toBeGreaterThan(5);
        expect(elite.time).toBeLessThan(35);
        const warden = run(['t_sc_warden']);
        expect(warden.won).toBe(true);
        expect(warden.time).toBeGreaterThan(30);
        expect(warden.time).toBeLessThan(150);
        expect(warden.downs).toBe(0);
      });
    }
  }

  it('a rotation without basic attacks runs dry, one with them does not', () => {
    const b = BUILDS[0]!;
    const p = arena([buildLoadout(b, 20)]).world.players[0]!;
    const spend = b.skills.reduce((s, id) => s + (p.build.ability(id)!.cost * 60) / p.build.ability(id)!.cooldown, 0);
    expect(p.actor.stats[S.resourceRegen] * 60).toBeLessThan(spend);
    expect(p.slots[Slot.Dash].maxCharges).toBeGreaterThanOrEqual(2);
  });
});
