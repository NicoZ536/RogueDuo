import { appendFileSync } from 'node:fs';
import { it } from 'vitest';
import { fight, type ClassKey } from './kit';
const log = (...a: unknown[]): void => appendFileSync('/tmp/claude-0/s/767814286985/scratchpad/vr-sim/probe.txt', a.join(' ') + '\n');
const T: ClassKey[][] = [['vernichter'], ['arkanistin'], ['vernichter', 'arkanistin']];
const E = process.env;
it('probe', () => {
  for (const seed of (E.SEED ?? '11').split(',').map(Number)) for (const t of T) {
    if (E.TEAM && E.TEAM !== String(T.indexOf(t))) continue;
    const r = fight(E.BOSS ?? 'vr_mb_gezeitenwaechter', t, {
      limit: Number(E.LIMIT ?? 700), seed, difficulty: E.DIFF, wheels: E.WHEELS !== '0',
      each: (sim, b) => {
        const w = sim.world;
        if (!E.TRACE || w.tick % Number(E.TRACE) !== 0 || w.time < Number(E.FROM ?? 0)) return;
        log(w.time.toFixed(1), 'B', b.x.toFixed(1), b.y.toFixed(1), 'hp', (b.hp / b.maxHp).toFixed(2), 'st', b.ai!.state, b.ai!.atkIdx >= 0 ? b.enemyDef!.attacks[b.ai!.atkIdx].id : '-', 'gcd', b.ai!.gcd.toFixed(1), 'inv', b.invulnT.toFixed(1), ...w.players.flatMap((p) => (p ? ['P', p.actor.x.toFixed(1), p.actor.y.toFixed(1), Math.round(p.actor.hp), 'cc' + p.actor.cc, p.actor.downed ? 'DOWN' : '', 't' + w.tile(p.actor.x, p.actor.y)] : [])), 'it', w.interactables.filter((i) => i.active).map((i) => i.tag + (i.usable ? 'U' : '') + (i.on ? 'O' : '')).join());
      },
    });
    const says = new Map<string, number>();
    for (const e of r.rec.events) if (e.t === 'announce') says.set(e.text, (says.get(e.text) ?? 0) + 1);
    log(`${seed} ${t.map((x) => x.slice(0, 2)).join('+')} won ${r.won} time ${r.time.toFixed(0)} hp ${r.hpLeft.toFixed(2)} ph ${r.phases.join()} downs ${r.downs} press ${r.pressure.toFixed(2)} att ${r.attacks.size} | ${[...r.by].sort((a, b) => b[1] - a[1]).map(([k, v]) => k + '=' + v.toFixed(0)).join(' ')} | ${E.SAY ? [...says].map(([k, v]) => k.slice(0, 26) + ':' + v).join(' ') : ''}`);
  }
}, 120000);
