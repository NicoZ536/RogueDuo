import { describe, expect, it } from 'vitest';
import { BASE_TOKENS, START_GAP } from '../../../../src/sim/ai/director';
import { brainOf } from '../../../../src/sim/ai/brain';
import type { Actor } from '../../../../src/sim/core/entities';
import { Recorder, attack, enemy, loadout, mkRoom, openRoom, put, spawn, sturdy } from './kit';

enemy('t_dir_melee', 'chaser', [attack('t_dir_melee_hit', 'melee_arc', { range: [0, 1.4], cooldown: 0.8, windup: 0.5 })], { hp: 1e6, speed: 5, radius: 0.32, ai: { archetype: 'chaser', params: { surround: 1 } } });
enemy('t_dir_shot', 'kiter', [attack('t_dir_shot_hit', 'shot', { range: [0, 14], cooldown: 0.8, windup: 0.6, proj: 'enemy_bolt' })], { hp: 1e6 });

/** Enemies in the middle of an attack (windup / active) out of a list. */
const busy = (list: Actor[]): number => list.filter((e) => e.ai!.state === 1 || e.ai!.state === 2).length;

describe('attack director', () => {
  it('limits simultaneous attackers per kind and spreads their starts, but nobody starves', () => {
    const sim = mkRoom([loadout('vernichter')], openRoom());
    const w = sim.world;
    sturdy(sim, 0);
    put(sim, 0, 20, 15);
    const melee: Actor[] = [];
    const ranged: Actor[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      melee.push(spawn(w, 't_dir_melee', 20 + Math.cos(a) * 4, 15 + Math.sin(a) * 4));
      ranged.push(spawn(w, 't_dir_shot', 20 + Math.cos(a + 0.3) * 7, 15 + Math.sin(a + 0.3) * 7));
    }
    // sixteen enemies count as a crowd: one extra slot
    const limit = BASE_TOKENS + 1;
    let maxMelee = 0;
    let maxRanged = 0;
    let lastStart = -100;
    let minGap = Infinity;
    const state = new Map<Actor, number>();
    const rec = new Recorder(sim);
    for (let i = 0; i < 60 * 14; i++) {
      put(sim, 0, 20, 15); // hits must not carry the player away
      rec.run(1 / 60);
      maxMelee = Math.max(maxMelee, busy(melee));
      maxRanged = Math.max(maxRanged, busy(ranged));
      for (const e of [...melee, ...ranged]) {
        const n = brainOf(e.ai!)!.attacks;
        if (n !== (state.get(e) ?? 0)) {
          minGap = Math.min(minGap, sim.time - lastStart);
          lastStart = sim.time;
          state.set(e, n);
        }
      }
    }
    expect(maxMelee).toBeLessThanOrEqual(limit);
    expect(maxRanged).toBeLessThanOrEqual(limit);
    // the pack still presses: slots are used and every single enemy gets its turn
    expect(maxMelee).toBeGreaterThanOrEqual(3);
    expect(maxRanged).toBeGreaterThanOrEqual(3);
    expect(minGap).toBeGreaterThanOrEqual(START_GAP - 1 / 60 - 1e-6);
    for (const e of [...melee, ...ranged]) expect(brainOf(e.ai!)!.attacks).toBeGreaterThanOrEqual(2);
  });

  it('elites do not wait for a slot, and each player has their own slots', () => {
    const sim = mkRoom([loadout('vernichter'), loadout('arkanistin')], openRoom());
    const w = sim.world;
    sturdy(sim, 0);
    sturdy(sim, 1);
    const near: Actor[] = [];
    for (let k = 0; k < 2; k++) {
      put(sim, k, 10 + k * 20, 15);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        near.push(spawn(w, 't_dir_melee', 10 + k * 20 + Math.cos(a) * 3, 15 + Math.sin(a) * 3));
      }
    }
    const elites: Actor[] = [];
    for (let i = 0; i < 4; i++) elites.push(spawn(w, 't_dir_melee', 8.5 + i, 13.6, { elite: true }));
    let both = 0;
    let withElites = 0;
    for (let i = 0; i < 60 * 8; i++) {
      put(sim, 0, 10, 15);
      put(sim, 1, 30, 15);
      sim.step();
      both = Math.max(both, busy(near));
      withElites = Math.max(withElites, busy(near.slice(0, 6)) + busy(elites));
    }
    expect(both).toBeGreaterThan(BASE_TOKENS + 1);
    expect(withElites).toBeGreaterThan(BASE_TOKENS + 1);
  });
});
