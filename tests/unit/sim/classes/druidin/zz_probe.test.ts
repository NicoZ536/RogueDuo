import { it } from 'vitest';
import { BUILDS, arena, buildLoadout, fight, pack, loadout, weaponItem, weaponDamageAt, place } from './kit';
import { spawnEnemy } from '../../../../../src/sim/enemies/spawn';
import type { DrBuild } from './kit';
const f = (n: number) => (Number.isFinite(n) ? n.toFixed(n < 10 ? 2 : 0) : '-');
function dummy(lo: any, sec = 40, noUlt = false) {
  const sim = arena([lo]);
  const e = spawnEnemy(sim.world, 'core_dummy', 14, 6, { spawnDelay: 0, noAi: true, passive: false })!;
  e.immortal = true;
  return fight(sim, { limit: sec, noUlt });
}
it('probe', () => {
  const out: string[] = [];
  for (const fam of ['naturstab', 'sichel', 'dornenzepter'] as const) {
    const row = [1, 10, 20, 30, 45, 60].map((L) => {
      const s = dummy(loadout('druidin', { level: L, items: [weaponItem(fam, weaponDamageAt(L))], ultimate: null as any }), 40, true);
      return `${f(s.dps)}/${(s.starved * 100).toFixed(0)}%`;
    });
    out.push(`raw ${fam}: ${row.join('  ')}`);
  }
  for (const b of BUILDS) for (const L of [20, 60]) {
    const lo = buildLoadout(b, L);
    const s = dummy(lo);
    const s2 = dummy(lo, 40, true);
    out.push(`${b.name} L${L} dummy ${f(s.dps)} (noult ${f(s2.dps)}) starved ${(s.starved * 100).toFixed(0)}% casts ${JSON.stringify(s.casts)}`);
    out.push('   ' + Object.entries(s.byAbility).map(([k, v]) => `${k.replace('dr_', '')} ${(v / s.dps / s.time * 100).toFixed(0)}%`).join(', '));
    const go = (ids: string[], o: any, limit: number, seeds = [1, 2, 3]) => seeds.map((sd) => { const sim = arena([lo], sd * 31); pack(sim, ids, o); return fight(sim, { limit }); });
    const show = (n: string, r: ReturnType<typeof go>) => out.push(`   ${n}: t ${r.map((x) => f(x.time) + (x.won ? '' : '!')).join('/')} minHp ${r.map((x) => x.minHp.toFixed(2)).join('/')} downs ${r.map((x) => x.downs).join('/')} pot ${r.map((x) => x.potions).join('/')}`);
    show('trash x1', go(['core_husk'], {}, 30));
    show('pack 5', go(['core_husk', 'core_husk', 'core_husk', 'core_spitter', 'core_spitter'], {}, 90));
    show('elite', go(['core_husk'], { elite: true }, 120));
    show('warden', go(['t_dr_warden'], {}, 300, [1]));
    show('boss', go(['t_dr_boss'], {}, 600, [1]));
  }
  require('node:fs').writeFileSync('/tmp/claude-0/s/767814286985/scratchpad/probe.txt', out.join('\n'));
}, 600000);
