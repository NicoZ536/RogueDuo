import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { BUILDS, M, arena, buildLoadout, fight, pack, ranksAtLevel, sustained } from './kit';
import { sheetFromBuild } from '../../../../../src/sim/build/sheet';
import { compileBuild } from '../../../../../src/sim/build/compile';
import { campaign } from '../../helpers';
it('measure', () => {
  const out: string[] = [];
  const f = (x: number, d = 1): string => x.toFixed(d);
  const dummy = (b: (typeof BUILDS)[0], lvl: number, tal: boolean, gear: boolean, n = 1): ReturnType<typeof fight> => sustained(buildLoadout(b, lvl, tal, gear), n);
  for (const b of BUILDS) for (const lvl of [20, 60]) {
    const base = dummy(b, lvl, false, false);
    const full = dummy(b, lvl, true, true);
    const three = dummy(b, lvl, true, true, 3);
    out.push(`${b.key} L${lvl} pts=${Object.values(ranksAtLevel(b, lvl)).reduce((x, y) => x + y, 0)} base=${f(base.dps, 0)} full=${f(full.dps, 0)} ratio=${f(full.dps / base.dps, 2)} M=${f(M(lvl), 2)} 3t=${f(three.dps, 0)} starved=${f(full.starved, 2)} ${JSON.stringify(full.casts)}`);
    out.push('   share ' + Object.entries(full.byAbility).map(([k, v]) => `${k}=${f((v / full.dps / 60) * 100, 0)}%`).join(' '));
    const sh = sheetFromBuild(compileBuild(buildLoadout(b, lvl), campaign()));
    out.push(`   ehp=${sh.ehp} hp=${f(sh.stats.maxHp!, 0)} armor=${f(sh.stats.armor!, 0)}`);
    for (const [name, ids, opts, limit] of [
      ['pack8', ['core_husk', 'core_husk', 'core_husk', 'core_husk', 'core_husk', 'core_husk', 'core_spitter', 'core_spitter'], {}, 90],
      ['elite', ['core_husk'], { elite: true }, 120],
      ['elite+4', ['core_husk', 'core_husk', 'core_husk', 'core_spitter', 'core_spitter'], {}, 120],
      ['warden', ['t_vn_warden'], {}, 240],
      ['boss', ['t_vn_boss'], {}, 480],
    ] as const) {
      const sim = arena([buildLoadout(b, lvl)]);
      if (name === 'elite+4') { pack(sim, ['core_husk'], { elite: true }); }
      pack(sim, ids as readonly string[], opts);
      const r = fight(sim, { limit });
      out.push(`   ${name}: t=${f(r.time)} won=${r.won} minHp=${f(r.minHp, 2)} downs=${r.downs} pot=${r.potions} taken/s=${f(r.taken / r.time, 0)} heal/s=${f(r.healed / r.time, 0)} dps=${f(r.dps, 0)}`);
    }
  }
  writeFileSync('/tmp/claude-0/s/767814286985/scratchpad/measure.txt', out.join('\n'));
}, 600000);
