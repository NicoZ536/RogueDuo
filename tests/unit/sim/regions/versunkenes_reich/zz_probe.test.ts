import { appendFileSync } from 'node:fs';
import { it } from 'vitest';
import { fight, type ClassKey } from './kit';
const log = (...a: unknown[]): void => appendFileSync('/tmp/claude-0/s/767814286985/scratchpad/vr-sim/probe.txt', a.join(' ') + '\n');
const T: ClassKey[][] = [['vernichter'], ['arkanistin'], ['vernichter', 'arkanistin']];
const only = process.env.BOSS ?? 'vr_mb_gezeitenwaechter';
it('probe', () => {
  for (const t of T) {
    if (process.env.TEAM && process.env.TEAM !== String(T.indexOf(t))) continue;
    const t0 = performance.now();
    const r = fight(only, t, { limit: Number(process.env.LIMIT ?? 700), each: (sim, b) => { const w = sim.world; if (!process.env.TRACE || w.tick % Number(process.env.TRACE) !== 0 || w.time < Number(process.env.FROM ?? 0)) return; log(w.time.toFixed(1), 'B', b.x.toFixed(1), b.y.toFixed(1), 'hp', (b.hp / b.maxHp).toFixed(2), 'st', b.ai!.state, b.ai!.atkIdx >= 0 ? b.enemyDef!.attacks[b.ai!.atkIdx].id : '-', 'gcd', b.ai!.gcd.toFixed(1), 'inv', b.invulnT.toFixed(1), ...w.players.flatMap((p) => p ? ['P', p.actor.x.toFixed(1), p.actor.y.toFixed(1), Math.round(p.actor.hp), 'cc' + p.actor.cc, p.actor.downed ? 'DOWN' : '', 't' + w.tile(p.actor.x, p.actor.y)] : []), 'it', w.interactables.filter((i) => i.active).map((i) => i.tag + (i.usable ? 'U' : '') + (i.on ? 'O' : '')).join()); }, seed: Number(process.env.SEED ?? 11) });
    const says: Record<string, number> = {};
    for (const e of r.rec.events) if (e.t === 'announce') says[e.text] = (says[e.text] ?? 0) + 1;
    const dmg: Record<string, number> = {};
    for (const d of r.rec.damage) { const s = r.sim.world.getActor(d.source); if (d.target === r.sim.world.players[0]!.actor.id || d.target === r.sim.world.players[1]?.actor.id) { const k = (s?.enemyDef?.id ?? (d.source ? 'gone' : 'hazard')) + (d.dot ? '/dot' : ''); dmg[k] = (dmg[k] ?? 0) + Math.round(d.amount); } }
    log(only, t.join('+'), 'won', r.won, 'time', r.time.toFixed(0), 'hp', r.hpLeft.toFixed(2), 'ph', r.phases.join(), 'downs', r.downs, 'press', r.pressure.toFixed(2), 'att', [...r.attacks].join(','), JSON.stringify(says), JSON.stringify(dmg), 'maxHp', r.sim.world.players[0]!.actor.maxHp, 'ms', (performance.now() - t0).toFixed(0), r.rec.events.filter((e) => e.t === 'bossPhase').length);
  }
}, 120000);
