import * as fs from 'node:fs';
import { it } from 'vitest';
import { AshBot, Recorder, circleArena, fighter, mkRoom, spawn } from './kit';
it('fw', () => {
  let s = '';
  for (const id of ['fw_mb_hohler_ritter', 'fw_mb_dornenkoenigin', 'boss_waldhueter']) for (const t of [['vernichter'], ['arkanistin'], ['vernichter', 'arkanistin']] as const) {
    const l = circleArena(16);
    const sim = mkRoom(t.map((c) => fighter(c, 10)), l, { level: 10, seed: 11, downed: t.length > 1 ? 'coop' : 'auto' });
    const boss = spawn(sim.world, id, l.tags.center.x, l.tags.center.y - 4);
    const rec = new Recorder(sim); const bots = t.map((_, i) => new AshBot(sim, rec, i));
    let time = 0;
    while (boss.alive && time < 400) { rec.run(1 / 60, () => bots.forEach((b) => b.tick(boss))); time += 1 / 60; if (sim.world.players.every((p) => !p || !p.up)) break; }
    s += `${id} ${t} t=${time.toFixed(0)} hp=${(boss.hp / boss.maxHp).toFixed(2)} downs=${bots.map((b) => b.downs)} taken=${bots.map((b, i) => (b.taken / sim.world.players[i]!.actor.maxHp).toFixed(1))}\n`;
  }
  fs.writeFileSync('/tmp/claude-0/s/767814286985/scratchpad/aschelande/fw.txt', s);
}, 100000);
