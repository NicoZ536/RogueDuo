import { writeFileSync } from 'node:fs';
import { describe, it } from 'vitest';
import { BUILDS, arena, buildLoadout, fight, ranksAtLevel, target } from './kit';
import { spawnEnemy } from '../../../../../src/sim/enemies/spawn';
import { S } from '../../../../../src/sim/core/stats';
import { enemyDmgLevelMul, enemyHpLevelMul } from '../../../../../src/sim/enemies/scaling';

/**
 * Opt-in balance measurement behind docs/classes/arkanistin.md § 9 (not part of the normal run):
 *   AR_MEASURE=/tmp/ar.txt npx vitest run tests/unit/sim/classes/arkanistin/measure.test.ts
 * Columns per build: dps on a dummy (60 s, standing) without talents and gear | talents | gear | both, then
 * derived kill times, casts, dps per ability, hp and hits to die; below the live fights of the bot.
 */
const OUT = process.env.AR_MEASURE;
describe('balance measurement', () => {
it.runIf(OUT)('writes the measured numbers', () => {
  const out: string[] = [];
  // reference of docs/BALANCE.md § 3.3: wand, starter skills, no talents, no gear, no ultimate
  const ref: string[] = [];
  for (const level of [1, 10, 20, 30, 60]) for (const weapon of ['zauberstab', 'runenbuch', 'magierstab'] as const) {
    const b = { ...BUILDS[1]!, weapon, skills: ['ar_feuerball', 'ar_frostnova', 'ar_arkaner_strahl'] as [string, string, string] };
    const sim = arena([buildLoadout(b, level, false, false)]);
    target(sim.world, 12, 9, 'core_dummy');
    ref.push(`L${level} ${weapon} ${fight(sim, { limit: 40, dist: 4, still: true, noUlt: true }).dps.toFixed(0)}`);
  }
  out.push(ref.join(', '));
  for (const level of [20, 60]) {
    const lf = enemyHpLevelMul(level);
    for (const b of BUILDS) {
      const row: string[] = [];
      for (const [t, g] of [[false, false], [true, false], [false, true], [true, true]] as const) {
        const sim = arena([buildLoadout(b, level, t, g)]);
        target(sim.world, 12, 9, 'core_dummy');
        const r = fight(sim, { limit: 60, dist: 4, still: true });
        row.push(r.dps.toFixed(0));
        if (t && g) {
          row.push(`boss ${((8000 * lf) / r.dps / 60).toFixed(2)}min elite ${((630 * lf) / r.dps).toFixed(1)}s starved ${r.starved.toFixed(2)}`);
          row.push(JSON.stringify(r.casts), JSON.stringify(Object.fromEntries(Object.entries(r.byAbility).map(([k, v]) => [k, Math.round(v / 60)]))));
        }
      }
      {
        // hits of a level-appropriate standard melee enemy (core_husk, 11 damage) until 0 hp, without shields / healing
        const p = arena([buildLoadout(b, level)]).world.players[0]!.actor;
        const st = p.stats;
        const hit = 11 * enemyDmgLevelMul(level) * (100 / (100 + st[S.armor])) * (1 - st[S.res_physical]) * (1 + p.statAdd[S.damageTaken]) * p.statMul[S.damageTaken];
        row.push(`hp ${p.maxHp.toFixed(0)} ehpHits ${(p.maxHp / hit).toFixed(1)} hit ${((100 * hit) / p.maxHp).toFixed(1)}%`);
      }
      const pts = Object.values(ranksAtLevel(b, level)).reduce((x, y) => x + y, 0);
      out.push(`L${level} ${b.key} ${pts}pts ${row.join(' | ')}`);
      for (const kind of ['pack8', 'elite', 'mini']) {
        const sim = arena([buildLoadout(b, level)]);
        const w = sim.world;
        if (kind === 'pack8') for (let i = 0; i < 8; i++) spawnEnemy(w, i % 3 === 2 ? 'core_spitter' : 'core_husk', 17 + (i % 3) * 1.5, 4 + i * 1.3);
        else spawnEnemy(w, 'core_husk', 17, 9, { elite: true, hpMul: kind === 'mini' ? 5 : 1, dmgMul: kind === 'mini' ? 1.6 : 1 });
        const r = fight(sim, { limit: 150, dist: b.dist });
        const top = Object.entries(r.byAbility).slice(0, 5).map(([k, v]) => `${k}:${Math.round(v)}`);
        out.push(`   ${kind} ${r.time.toFixed(1)}s won=${r.won} dps ${r.dps.toFixed(0)} taken ${((100 * r.taken) / w.players[0]!.actor.maxHp).toFixed(0)}% min ${r.minHp.toFixed(2)} downs ${r.downs} pot ${r.potions} starved ${r.starved.toFixed(2)} ${top.join(' ')}`);
      }
    }
  }
  for (const b of BUILDS) {
    const run = (ranks: Record<string, number>): number => {
      const l = buildLoadout(b, 60);
      l.talents = ranks;
      const sim = arena([l]);
      target(sim.world, 12, 9, 'core_dummy');
      return fight(sim, { limit: 60, dist: 4, still: true }).dps;
    };
    const full = run(b.ranks);
    const abl = Object.keys(b.ranks).map((id): [string, number] => {
      const r = { ...b.ranks };
      delete r[id];
      return [id, 1 - run(r) / full];
    });
    out.push(`${b.key} ablation ${abl.sort((x, y) => y[1] - x[1]).slice(0, 14).map(([k, v]) => `${k}:${(v * 100).toFixed(1)}%`).join(' ')}`);
  }
  writeFileSync(OUT as string, out.join('\n'));
}, 100000);
});
