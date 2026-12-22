/** Presentation against the real simulation: the contact time the renderer uses is the tick on which damage lands. */
import { describe, expect, it } from 'vitest';
import type { ClassId } from '../../../src/shared/ids';
import { ImpactClock, castRecover } from '../../../src/render/entities/impact';
import { EntKind } from '../../../src/sim/api';
import { Btn, drain, loadout, mkLab, place, setInput, target } from '../sim/helpers';

const DT = 1 / 60;

describe('contact of hero attacks', () => {
  it.each(['vernichter', 'schatten', 'paladin', 'nekromant'] as ClassId[])('%s: hits land on the impact of the clip, step after step', (cls) => {
    const sim = mkLab([loadout(cls)]);
    const a = place(sim, 0, 10, 10, 0);
    const e = target(sim.world, 11.6, 10, 'core_husk', {});
    e.hp = e.maxHp = 1e6;
    drain(sim);
    const clock = new ImpactClock();
    clock.reset();
    let seq = -1;
    let since = 0;
    let done = true;
    const steps = new Set<number>();
    let checked = 0;
    for (let i = 0; i < 240; i++) {
      setInput(sim, 0, 0, 0, Btn.Attack);
      sim.step();
      const evs = drain(sim);
      if (a.animSeq !== seq) {
        seq = a.animSeq;
        since = 0;
        done = false;
      } else since += DT;
      for (const ev of evs) if (ev.t === 'cast' && ev.ent === a.id) clock.cast(ev.windup, castRecover(ev.ability, ev.windup));
      const impact = clock.step(DT, EntKind.Player, 0, a.anim, a.animSeq, a.animDur);
      if (!done && evs.some((ev) => ev.t === 'damage' && ev.target === e.id && !ev.dot)) {
        done = true;
        checked++;
        steps.add(a.anim);
        expect(Math.abs(since - impact), `${cls} anim ${a.anim}: hit at ${since.toFixed(3)}, impact ${impact.toFixed(3)}`).toBeLessThan(0.04);
      }
    }
    expect(checked).toBeGreaterThan(4);
    expect(steps.size).toBeGreaterThanOrEqual(2);
  });
});
