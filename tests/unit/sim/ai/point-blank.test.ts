/** An enemy whose body overlaps the hero is in reach, not "too close". */
import { describe, expect, it } from 'vitest';
import { attack, enemy, loadout, mkRoom, openRoom, put, spawn, sturdy } from './kit';

enemy('t_pb_turret', 'turret', [attack('t_pb_hit', 'slam', { range: [0, 2], cooldown: 1, windup: 0.5, params: { radius: 2 } })], { speed: 0, radius: 1 });

describe('point blank', () => {
  it('attacks a hero standing inside its body', () => {
    const sim = mkRoom([loadout('vernichter')], openRoom());
    const hero = sturdy(sim, 0);
    put(sim, 0, 20, 15);
    const e = spawn(sim.world, 't_pb_turret', 20.2, 15);
    const hp = hero.hp;
    for (let i = 0; i < 60 * 6; i++) {
      e.x = hero.x + 0.2;
      e.y = hero.y;
      sim.step();
    }
    expect(hero.hp).toBeLessThan(hp);
  });
});
