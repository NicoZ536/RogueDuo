import * as fs from 'node:fs';
import { it } from 'vitest';
import { AshBot, Recorder, arenaOf, fighter, mkRoom, spawn } from './kit';
it('trace', () => {
  const l = arenaOf('al_mb_schlackenbestie');
  const sim = mkRoom([fighter('vernichter', 10)], l, { level: 10, seed: 11 });
  const boss = spawn(sim.world, 'al_mb_schlackenbestie', l.tags.boss.x, l.tags.boss.y);
  const rec = new Recorder(sim); const bot = new AshBot(sim, rec, 0);
  let s = '';
  for (let i = 0; i < 60 * 40; i++) {
    rec.run(1 / 60, () => bot.tick(boss));
    if (i % 15 === 0) { const a = sim.world.players[0]!.actor; s += `${sim.time.toFixed(2)} st=${boss.ai!.state} idx=${boss.ai!.atkIdx} boss=${boss.x.toFixed(1)},${boss.y.toFixed(1)} v=${boss.vx.toFixed(1)},${boss.vy.toFixed(1)} pl=${a.x.toFixed(1)},${a.y.toFixed(1)} hp=${(boss.hp / boss.maxHp).toFixed(2)} cc=${boss.cc} cds=${boss.ai!.cds.slice(0, 4).map((v) => v.toFixed(1))} casting=${boss.stagger ?? ''}\n`; }
  }
  fs.writeFileSync('/tmp/claude-0/s/767814286985/scratchpad/aschelande/trace.txt', s);
});
