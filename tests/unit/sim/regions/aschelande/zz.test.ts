import * as fs from 'node:fs';
import { it } from 'vitest';
import { fight, fighter } from './kit';
const S = '/tmp/claude-0/s/767814286985/scratchpad/aschelande/fight.txt';
const VN = (l: number) => fighter('vernichter', l);
const AR = (l: number) => fighter('arkanistin', l);
it('fights', () => {
  fs.writeFileSync(S, '');
  const which = (process.env.B ?? 'al_mb_schlackenbestie:10').split(',');
  for (const x of which) {
    const [id, lv] = x.split(':');
    const L = Number(lv);
    for (const team of [[VN(L)], [AR(L)], [VN(L), AR(L)]]) for (const seed of [11, 12]) {
      const t0 = performance.now();
      const r = fight(id, team, { level: L, seed, limit: 600 });
      fs.appendFileSync(S, `${id} ${team.map((t) => t.classId.slice(0, 2)).join('+')} s${seed}: won=${r.won} t=${r.time.toFixed(0)} hp=${((r.boss.hp / r.boss.maxHp) * 100).toFixed(0)}% phases=${r.phases} downs=${r.downs} taken=${r.taken.map((v) => v.toFixed(1))} worst=${r.worst.toFixed(2)} unann=${r.unannounced.length} ${r.unannounced.slice(0, 5)} (${(performance.now() - t0).toFixed(0)} ms)\n   ${JSON.stringify([...r.attacks])}\n   ${JSON.stringify([...r.announces])}\n   ${[...r.sources].sort((a, b) => b[1] - a[1]).map(([k, v]) => k + '=' + v.toFixed(2)).join(' ')}\n`);
    }
  }
}, 170000);
