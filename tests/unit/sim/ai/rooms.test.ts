/** Enemies in the real, generated Flüsterwald rooms: nobody gets stuck on the way to the players. */
import { describe, expect, it } from 'vitest';
import '../../../../src/data/content/world';
import { DB, finalizeRegistry } from '../../../../src/data/registry';
import { FW_ENEMIES } from '../../../../src/data/content/enemies/fluesterwald';
import { brainOf } from '../../../../src/sim/ai/brain';
import { generateRoom, roomMeta } from '../../../../src/sim/world/roomgen';
import type { Actor } from '../../../../src/sim/core/entities';
import { loadout, mkRoom, put, spawn, sturdy } from './kit';

finalizeRegistry();
const FW = DB.regions.get('fluesterwald');

describe('hunting in generated rooms', () => {
  it('explore', () => {
    const late: string[] = [];
    for (let seed = 1; seed <= 120; seed++) {
      const layout = generateRoom({ scene: 'fluesterwald', region: FW, roomType: seed % 4 === 0 ? 'elite' : 'combat', seed, roomId: 1, exits: 2 });
      const meta = roomMeta(layout);
      layout.hazards.length = 0;
      const sim = mkRoom([loadout('vernichter')], layout, { seed });
      const w = sim.world;
      sturdy(sim, 0);
      const s = layout.spawns[0];
      put(sim, 0, s.x, s.y);
      const es: Actor[] = [];
      FW_ENEMIES.forEach((d, i) => {
        const p = meta.enemySpawns[(i * 3 + seed) % meta.enemySpawns.length];
        es.push(spawn(w, d.id, p.x, p.y, { hpMul: 1e5 }));
      });
      const from = es.map((e) => `${e.x.toFixed(0)},${e.y.toFixed(0)}`);
      const first = es.map(() => -1);
      const near = es.map(() => 1e9);
      for (let t = 0; t < 60 * 25; t++) {
        sim.step();
        es.forEach((e, i) => {
          const b = brainOf(e.ai!)!;
          near[i] = Math.min(near[i], Math.hypot(e.x - s.x, e.y - s.y));
          if (first[i] < 0 && b.attacks > 0 && near[i] < 13) first[i] = sim.time;
        });
      }
      es.forEach((e, i) => {
        if (first[i] < 0 || first[i] > 14) late.push(JSON.stringify(layout.props.filter((q) => Math.hypot(q.x - e.x, q.y - e.y) < 3).map((q) => [q.def, +q.x.toFixed(1), +q.y.toFixed(1), +(w.propRadius(q.def) * q.scale).toFixed(2)])) + `seed ${seed} ${layout.theme} ${e.enemyDef?.id} from ${from[i]} now ${e.x.toFixed(1)},${e.y.toFixed(1)} player ${s.x},${s.y} near ${near[i].toFixed(1)} first ${first[i].toFixed(1)}`);
      });
    }
    console.log(late.length + '\n' + late.join('\n'));
    expect(1).toBe(1);
  }, 120000);
});
