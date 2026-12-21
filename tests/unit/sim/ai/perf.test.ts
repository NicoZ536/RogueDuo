/** Performance budget: 60 mixed enemies (all library archetypes, elites included) stay cheap. */
import { describe, expect, it } from 'vitest';
import { brainOf } from '../../../../src/sim/ai/brain';
import { attack, enemy, loadout, mkRoom, obstacleRoom, put, spawn, sturdy, walkTo } from './kit';
import { FW_ENEMIES } from '../../../../src/data/content/enemies/fluesterwald';

enemy('t_perf_turret', 'turret', [attack('t_perf_turret_shot', 'shot', { range: [0, 14], cooldown: 1.5, proj: 'enemy_arrow' })], { speed: 0 });
enemy('t_perf_bomber', 'bomber', [attack('t_perf_bomber_boom', 'slam', { range: [0, 1.4], cooldown: 3, windup: 0.9, params: { radius: 2.4, moveFactor: 0.9, suicide: 1 } })], { speed: 4.6, hp: 1e6 });
enemy('t_perf_burrower', 'burrower', [attack('t_perf_burrower_e', 'slam', { range: [0, 3], cooldown: 2, windup: 0.7, params: { radius: 2.2, emerge: 1 } }), attack('t_perf_burrower_h', 'melee_arc', { range: [0, 1.4] })]);

describe('AI performance', () => {
  it('60 mixed enemies: a sim step stays under 1.5 ms on average', () => {
    const sim = mkRoom([loadout('vernichter'), loadout('arkanistin')], obstacleRoom(), { level: 5 });
    const w = sim.world;
    sturdy(sim, 0);
    sturdy(sim, 1);
    put(sim, 0, 26, 6);
    put(sim, 1, 27, 12);
    const ids = [...FW_ENEMIES.map((e) => e.id), 't_perf_turret', 't_perf_bomber', 't_perf_burrower'];
    const archetypes = new Set<string>();
    for (let i = 0; i < 60; i++) {
      const id = ids[i % ids.length];
      const x = i % 2 === 0 ? 3 + (i % 12) : 19 + (i % 13);
      const y = 3 + ((i * 7) % 16);
      // sturdy enemies so that the population stays at 60 for the whole measurement; every tenth is an elite
      const e = spawn(w, id, x, y, { hpMul: 1e4, spawnDelay: 0.2, affixes: i % 10 === 0 ? ['brennend'] : undefined });
      archetypes.add(e.enemyDef!.ai.archetype);
    }
    expect(archetypes.size).toBeGreaterThanOrEqual(11);
    const way = [
      { x: 26, y: 5 },
      { x: 30, y: 11 },
      { x: 24, y: 12 },
      { x: 8, y: 18 },
    ];
    let leg = 0;
    const drive = (): void => {
      if (walkTo(sim, 0, way[leg].x, way[leg].y, 0.6)) leg = (leg + 1) % way.length;
      walkTo(sim, 1, way[(leg + 2) % way.length].x, way[(leg + 2) % way.length].y, 0.6);
    };
    const sink: unknown[] = [];
    // warm-up (JIT, pools)
    for (let i = 0; i < 240; i++) {
      drive();
      sim.step();
      sink.length = 0;
      sim.drainEvents(sink as never[]);
    }
    // CPU time of this process, median of 15 batches: wall time would measure the other jobs on a busy machine
    const batches: number[] = [];
    for (let k = 0; k < 15; k++) {
      const t0 = process.cpuUsage();
      for (let i = 0; i < 60; i++) {
        drive();
        sim.step();
        sink.length = 0;
        sim.drainEvents(sink as never[]);
      }
      const u = process.cpuUsage(t0);
      batches.push((u.user + u.system) / 1000 / 60);
    }
    batches.sort((a, b) => a - b);
    const ms = batches[7];
    const alive = w.actors.filter((a) => a.alive && a.enemyDef && a.ai && brainOf(a.ai)).length;
    const attacks = w.actors.reduce((n, a) => n + (a.ai && brainOf(a.ai) ? brainOf(a.ai)!.attacks : 0), 0);
    // eslint-disable-next-line no-console
    console.log(`[perf] ${alive} enemies with brains, ${attacks} attacks started, ${ms.toFixed(3)} ms / step`);
    expect(alive).toBeGreaterThanOrEqual(60);
    expect(attacks).toBeGreaterThan(200);
    expect(ms).toBeLessThan(1.5);
  });
});
