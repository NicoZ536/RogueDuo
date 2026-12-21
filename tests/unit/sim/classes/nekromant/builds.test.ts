/**
 * The three documented builds: they compile cleanly, kill level-appropriate enemies in the time frame of
 * docs/BALANCE.md §1, survive it and can pay for their rotation. Measured numbers: docs/classes/nekromant.md
 * ("Messwerte"); run with NE_REPORT=1 to print them.
 */
import { describe, expect, it } from 'vitest';
import { campaign } from '../../helpers';
import { compileBuild } from '../../../../../src/sim/build/compile';
import { enemyHpLevelMul } from '../../../../../src/sim/enemies/scaling';
import { BUILDS, M, arena, buildLoadout, fight, pack, sustained, type FightStats, type NeBuild } from './kit';

const report: string[] = [];
const f = (v: number, d = 1): string => v.toFixed(d).replace('.', ',');
const TRASH = ['t_ne_trash', 't_ne_trash', 'core_spitter', 't_ne_trash', 'core_spitter', 't_ne_trash'];

function run(b: NeBuild, level: number, ids: string[], elite: boolean, limit: number): FightStats {
  const sim = arena([buildLoadout(b, level)]);
  pack(sim, ids, elite ? { elite: true } : undefined);
  return fight(sim, { limit, dist: b.dist });
}
/** Reference damage per second: raw rotation of BALANCE §3.3 (mean of both starter classes) × M(L). */
const REF: Record<number, number> = { 20: 235, 60: 626 };

for (const b of BUILDS) {
  describe(b.title, () => {
    it('compiles without warnings at level 20 and 60', () => {
      for (const level of [20, 60]) expect(compileBuild(buildLoadout(b, level), campaign()).warnings).toEqual([]);
    });
    for (const level of [20, 60]) {
      it(`level ${level}: damage, time to kill, survival, economy`, () => {
        const one = sustained(buildLoadout(b, level), b.dist, 1);
        const three = sustained(buildLoadout(b, level), b.dist, 3);
        const trash = run(b, level, TRASH, false, 60);
        const elite = run(b, level, ['t_ne_trash'], true, 90);
        const boss = run(b, level, ['t_ne_boss'], false, 420);
        const want = REF[level]! * M(level);
        report.push(
          `| ${b.title} | ${level} | ${Math.round(one.dps)} (${f(one.dps / want, 2)}×) | ${Math.round(three.dps)} | ${f(trash.time / TRASH.length)} s | ${f(elite.time)} s | ${f(boss.time / 60)} min | ${Math.round(trash.minHp * 100)} / ${Math.round(elite.minHp * 100)} / ${Math.round(boss.minHp * 100)} % (${boss.potions} Tränke) | ${Math.round(one.starved * 100)} % | ${one.maxMinions} |`,
          `  ${Object.entries(one.byAbility).slice(0, 7).map(([k, v]) => `${k} ${Math.round((v / one.dps / 60) * 100)}%`).join(', ')} | casts ${JSON.stringify(one.casts)}`,
        );
        // pure damage race on the dummy: within factor 2 of the 2.5 minutes a boss is meant to last
        expect((8000 * enemyHpLevelMul(level)) / one.dps).toBeGreaterThan(75);
        expect(one.dps / want).toBeGreaterThan(0.75);
        expect(trash.won && elite.won && boss.won).toBe(true);
        expect(trash.downs + elite.downs + boss.downs).toBe(0);
        expect(trash.time / TRASH.length).toBeLessThan(3);
        expect(elite.time).toBeGreaterThan(6);
        expect(elite.time).toBeLessThan(24);
        expect(boss.time).toBeGreaterThan(75);
        expect(boss.time).toBeLessThan(300);
        // the rotation can be paid for: at most a third of the time a ready skill waits for Seelenkraft
        expect(one.starved).toBeLessThan(0.34);
      }, 60000);
    }
  });
}

describe('Bericht', () => {
  it('prints the measured numbers on request', () => {
    const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
    if (env.NE_REPORT) console.info(report.join('\n'));
    expect(report.length).toBeGreaterThan(0);
  });
});
