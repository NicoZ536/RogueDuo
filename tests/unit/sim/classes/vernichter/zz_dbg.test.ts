import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { BUILDS, arena, buildLoadout, fight, pack } from './kit';
it('dbg', () => {
  const sim = arena([buildLoadout(BUILDS[2]!, 60)]);
  const [e] = pack(sim, ['t_vn_warden']);
  const hp = e!.maxHp;
  const agg: Record<string, number> = {};
  const max: Record<string, number> = {};
  const step = sim.drainEvents.bind(sim);
  sim.drainEvents = ((out: never[]) => {
    step(out);
    for (const x of out as unknown as { t: string; target: number; amount: number; dtype: string; dot?: boolean; crit: boolean }[]) if (x.t === 'damage' && x.target === e!.id) {
      const k = `${x.dtype}${x.dot ? ':dot' : ''}${x.crit ? ':crit' : ''}`;
      agg[k] = (agg[k] ?? 0) + x.amount; max[k] = Math.max(max[k] ?? 0, x.amount);
    }
    return undefined as never;
  }) as never;
  const r = fight(sim, { limit: 200 });
  writeFileSync('/tmp/claude-0/s/767814286985/scratchpad/dbg.txt', JSON.stringify({ hp, t: r.time, agg, max, by: r.byAbility, casts: r.casts }, null, 1));
});
