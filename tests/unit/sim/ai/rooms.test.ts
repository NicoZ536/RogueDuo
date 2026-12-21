/** Enemies in the real, generated Flüsterwald rooms: nobody waits forever or gets stuck on the way to the players. */
import { describe, expect, it } from 'vitest';
import '../../../../src/data/content/world';
import { DB, finalizeRegistry } from '../../../../src/data/registry';
import { FW_ENEMIES } from '../../../../src/data/content/enemies/fluesterwald';
import { brainOf } from '../../../../src/sim/ai/brain';
import { generateRoom, roomMeta } from '../../../../src/sim/world/roomgen';
import type { Actor } from '../../../../src/sim/core/entities';
import { loadout, mkRoom, put, spawn, sturdy } from './kit';

finalizeRegistry();
const SEEDS = 40;

describe('hunting in generated rooms', () => {
  it(`every roster enemy finds and attacks the player from any spawn point (${SEEDS} rooms)`, () => {
    const region = DB.regions.get('fluesterwald');
    const late: string[] = [];
    for (let seed = 1; seed <= SEEDS; seed++) {
      const layout = generateRoom({ scene: 'fluesterwald', region, roomType: seed % 4 === 0 ? 'elite' : 'combat', seed, roomId: 1, exits: 2 });
      const points = roomMeta(layout).enemySpawns;
      layout.hazards.length = 0;
      const sim = mkRoom([loadout('vernichter')], layout, { seed });
      sturdy(sim, 0);
      const s = layout.spawns[0];
      put(sim, 0, s.x, s.y);
      const pack: Actor[] = FW_ENEMIES.map((d, i) => {
        const p = points[(i * 3 + seed) % points.length];
        return spawn(sim.world, d.id, p.x, p.y, { hpMul: 1e5 });
      });
      // the first attack within reach of the player; the slowest walker needs ≈ 15 s for the longest way
      const first = pack.map(() => -1);
      for (let t = 0; t < 60 * 20; t++) {
        sim.step();
        for (let i = 0; i < pack.length; i++) {
          if (first[i] < 0 && brainOf(pack[i].ai!)!.attacks > 0 && Math.hypot(pack[i].x - s.x, pack[i].y - s.y) < 13) first[i] = sim.time;
        }
      }
      for (let i = 0; i < pack.length; i++) if (first[i] < 0) late.push(`seed ${seed} ${layout.theme}: ${pack[i].enemyDef!.id} at ${pack[i].x.toFixed(1)},${pack[i].y.toFixed(1)}`);
    }
    // the generators evolve independently of the AI: one straggler in a hundred is tolerated, a pattern is not
    expect(late.length, late.join('\n')).toBeLessThanOrEqual(Math.floor((SEEDS * FW_ENEMIES.length) / 100));
  }, 90000);
});
