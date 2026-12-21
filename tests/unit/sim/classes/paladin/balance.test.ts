/**
 * Paladin balance harness: raw damage per weapon and the three documented builds at level 20 and 60 against the
 * targets of docs/BALANCE.md §1 / §3.3. The bands are wide (factor 2, see the class wiring brief) — this test catches
 * outliers, the measured numbers live in docs/classes/paladin.md § 8.
 * `PA_MEASURE=<file> npx vitest run tests/unit/sim/classes/paladin/balance.test.ts` writes the table.
 */
import { writeFileSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { BUILDS, buildLoadout, campaign, fight, loadout, mkLab, place, target, weaponDamageAt, weaponItem, type FightStats, type PaBuild } from './kit';
import { compileBuild } from '../../../../../src/sim/build/compile';
import { refreshStats } from '../../../../../src/sim/combat/status';
import { S } from '../../../../../src/sim/core/stats';
import type { GameSimImpl } from '../../../../../src/sim';

const rows: string[] = [];
afterAll(() => {
  if (process.env.PA_MEASURE) writeFileSync(process.env.PA_MEASURE, rows.join('\n') + '\n');
});
const n0 = (v: number): string => v.toFixed(0);
const n1 = (v: number): string => v.toFixed(1);
const pc = (v: number): string => `${(v * 100).toFixed(0)} %`;

/** Documented raw damage of the Vernichter / Arkanistin (docs/BALANCE.md §3.3). */
const RAW: Record<number, [number, number]> = { 1: [45, 54], 10: [124, 151], 20: [212, 258], 60: [564, 687] };

describe('raw damage (weapon only, starter skills, dummy, 40 s)', () => {
  for (const lv of [1, 10, 20, 60]) {
    it(`level ${lv}: every weapon stays within ±35 % of the reference band`, () => {
      const [lo, hi] = RAW[lv]!;
      const out: string[] = [];
      for (const fam of ['hammer', 'schwert_schild', 'morgenstern'] as const) {
        const sim = mkLab([loadout('paladin', { level: lv, items: [weaponItem(fam, weaponDamageAt(lv))] })]);
        place(sim, 0, 12, 9);
        sim.world.enemyLevel = lv;
        target(sim.world, 13.6, 9, 'core_dummy').immortal = true;
        const r = fight(sim, 40);
        out.push(n0(r.dps));
        expect(r.dps, fam).toBeGreaterThan(lo * 0.65);
        expect(r.dps, fam).toBeLessThan(hi * 1.35);
        // the rotation is affordable, and faith is worth watching (neither always full nor always empty)
        expect(r.starved, `${fam} starved`).toBeLessThan(0.25);
        expect(r.fervor, `${fam} fervor`).toBeGreaterThan(0.3);
      }
      rows.push(`raw | ${lv} | ${out.join(' | ')}`);
    });
  }
});

function arena(b: PaBuild, level: number): GameSimImpl {
  const sim = mkLab([buildLoadout(b, level)], 77);
  place(sim, 0, 8, 9);
  sim.world.enemyLevel = level;
  sim.world.rules.aiEnabled = true;
  return sim;
}

describe('documented builds', () => {
  it('compile without warnings at level 20 and 60', () => {
    for (const b of BUILDS) for (const lv of [20, 60]) expect(compileBuild(buildLoadout(b, lv), campaign()).warnings, `${b.title} ${lv}`).toEqual([]);
  });

  for (const b of BUILDS) {
    for (const lv of [20, 60]) {
      it(`${b.title} — level ${lv}: group, elite, boss and swarm`, () => {
        const dummy = arena(b, lv);
        target(dummy.world, 9.6, 9, 'core_dummy').immortal = true;
        const d = fight(dummy, 60);

        const pack = arena(b, lv);
        for (let i = 0; i < 6; i++) target(pack.world, 15 + (i % 3), 7 + i, i % 3 === 2 ? 'core_spitter' : 'core_husk', { noAi: false });
        const g = fight(pack, 60);

        const elite = arena(b, lv);
        target(elite.world, 15, 9, 'core_husk', { noAi: false, elite: true });
        const e = fight(elite, 90);

        // stand-in for a main boss (8000 hp at level 1): slow heavy hits, no weakness to holy
        const bossSim = arena(b, lv);
        const boss = target(bossSim.world, 15, 9, 'core_husk', { noAi: false, hpMul: 8000 / 70, dmgMul: 2.4 });
        boss.boss = true;
        boss.kbFactor = 0;
        boss.base.add[S.res_holy] = 0;
        refreshStats(boss);
        const m = fight(bossSim, 480);

        // endurance: eight tough melee enemies at once, the bot never dodges
        const swarm = arena(b, lv);
        for (let i = 0; i < 8; i++) target(swarm.world, 14 + (i % 2) * 2, 5 + i, 'core_husk', { noAi: false, hpMul: 5 });
        const s = fight(swarm, 90);

        const hp = dummy.world.players[0]!.actor.maxHp;
        const show = (r: FightStats): string => `${n1(r.time)} s / ${pc(r.minHp)}`;
        rows.push(`${b.key} | ${lv} | ${n0(hp)} | ${n0(d.dps)} | ${show(g)} | ${show(e)} | ${show(m)} (${n1(m.time / 60)} min, Ult ${m.casts.ult ?? 0}×, Trank ${m.potions}) | ${show(s)} (Trank ${s.potions}) | ${pc(m.starved)} | ${pc(m.fervor)}`);

        for (const r of [d, g, e, m, s]) {
          expect(Number.isFinite(r.dps) && r.dps > 0).toBe(true);
          expect(r.downs).toBe(0);
        }
        expect(g.won && e.won && m.won && s.won).toBe(true);
        // docs/BALANCE.md §1 with factor 2: elite 12–20 s, main boss 2.5–4 min
        expect(e.time).toBeGreaterThan(6);
        expect(e.time).toBeLessThan(40);
        expect(m.time).toBeGreaterThan(75);
        expect(m.time).toBeLessThan(480);
        // resource economy of a long fight: the rotation keeps running
        expect(m.starved).toBeLessThan(0.2);
        for (const id of b.skills) expect(m.casts[id] ?? 0, id).toBeGreaterThan(2);
      });
    }
  }
});
