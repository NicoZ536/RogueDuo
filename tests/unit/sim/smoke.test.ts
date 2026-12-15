import { describe, expect, it } from 'vitest';
import { Btn, drain, loadout, mkSim, setInput, stepSec } from './helpers';

describe('sim smoke', () => {
  it('runs an arena expedition with two players', () => {
    const sim = mkSim([loadout('vernichter'), loadout('arkanistin')]);
    sim.startExpedition({ regionId: 'fluesterwald', expeditionId: 'free', difficulty: 'wanderer', modifiers: [], seed: 7, ngPlus: false });
    for (let s = 0; s < 40; s++) {
      setInput(sim, 0, 0, -0.5, Btn.Attack | (s % 3 === 0 ? Btn.Skill1 : 0));
      setInput(sim, 1, 0.2, -0.3, Btn.Attack | (s % 2 === 0 ? Btn.Skill1 : 0));
      stepSec(sim, 0.5);
      setInput(sim, 0, 0, 0, 0);
      setInput(sim, 1, 0, 0, 0);
      stepSec(sim, 0.1);
    }
    const ev = drain(sim);
    const kinds = new Map<string, number>();
    for (const e of ev) kinds.set(e.t, (kinds.get(e.t) ?? 0) + 1);
    console.log(Object.fromEntries(kinds), sim.run.phase, sim.run.wave, sim.world.counters);
    expect(ev.length).toBeGreaterThan(10);
  });
});
