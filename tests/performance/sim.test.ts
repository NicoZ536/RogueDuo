import { describe, expect, it } from 'vitest';
import { ENEMIES, fight, median } from './fight';

describe('simulation step', () => {
  it(`a fight of two against ${ENEMIES} leaves most of the 16.7 ms of a frame to the picture`, () => {
    const { sim, tick } = fight();
    for (let i = 0; i < 180; i++) tick();
    const ms: number[] = [];
    let busy = 0;
    for (let i = 0; i < 900; i++) {
      const t = performance.now();
      tick();
      ms.push(performance.now() - t);
      for (const a of sim.world.actors) if (a.team === 1 && a.alive && a.anim !== 0) busy++;
    }
    const enemies = sim.world.actors.filter((a) => a.alive && a.team === 1).length;
    console.log(`sim step: median ${median(ms).toFixed(3)} ms, ${enemies} enemies, node ${process.version}`);
    expect(enemies, 'the room is still full').toBeGreaterThanOrEqual(ENEMIES);
    expect(busy / 900, 'enemies in the middle of an attack').toBeGreaterThan(1);
    // the median survives a busy machine; a phone core is several times slower than this one
    expect(median(ms)).toBeLessThan(2);
  });
});
