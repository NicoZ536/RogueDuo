/** Presentation clock of the combat feel (docs/GAME_FEEL.md §7.3): hit stop, slow motion, catching up, stagger bars. */
import { describe, expect, it } from 'vitest';
import { ActorClock, CATCH_UP, CombatFeel, MAX_HITSTOP, throwArc } from '../../../src/render/fx/feel';

const DT = 1 / 60;

describe('hit stop', () => {
  it('freezes only the attacker and the targets', () => {
    const f = new CombatFeel();
    f.handle({ t: 'hitstop', ms: 60, ent: 1, targets: [7, 8], player: 0 }, 0);
    expect(f.rateOf(1)).toBe(0);
    expect(f.rateOf(7)).toBe(0);
    expect(f.rateOf(8)).toBe(0);
    expect(f.rateOf(9)).toBe(1);
    for (let i = 0; i < 4; i++) f.step(DT);
    expect(f.rateOf(7)).toBe(1);
  });

  it('stays on the device of the player who struck', () => {
    const f = new CombatFeel();
    f.handle({ t: 'hitstop', ms: 60, ent: 1, targets: [7], player: 1 }, 0);
    expect(f.rateOf(7)).toBe(1);
  });

  it('overlaps as a maximum, never as a sum, and is capped', () => {
    const f = new CombatFeel();
    f.handle({ t: 'hitstop', ms: 50, ent: 1, targets: [7], player: 0 }, 0);
    f.handle({ t: 'hitstop', ms: 50, ent: 1, targets: [7], player: 0 }, 0);
    f.step(0.051);
    expect(f.rateOf(7)).toBe(1);
    f.handle({ t: 'hitstop', ms: 5000, ent: 1, targets: [7], player: 0 }, 0);
    f.step(MAX_HITSTOP + 0.001);
    expect(f.rateOf(7)).toBe(1);
  });

  it('a stop without entities (old sender) freezes everyone, "reduce effects" nobody', () => {
    const f = new CombatFeel();
    f.handle({ t: 'hitstop', ms: 40 } as never, 0);
    expect(f.rateOf(99)).toBe(0);
    const r = new CombatFeel();
    r.reduced = true;
    r.handle({ t: 'hitstop', ms: 40, ent: 1, targets: [7], player: 0 }, 0);
    r.handle({ t: 'slowmo', dur: 0.15, scale: 0.25, reason: 'elite', ent: 7, x: 0, y: 0 }, 0);
    r.step(DT);
    expect(r.rateOf(7)).toBe(1);
    expect(r.worldRate).toBe(1);
  });
});

describe('slow motion', () => {
  it('runs for its real duration and returns to real time', () => {
    const f = new CombatFeel();
    f.handle({ t: 'slowmo', dur: 0.15, scale: 0.25, reason: 'lastEnemy', ent: 7, x: 0, y: 0 }, 0);
    let slow = 0;
    for (let i = 0; i < 60; i++) {
      f.step(DT);
      if (f.worldRate < 1) slow++;
    }
    expect(slow).toBeGreaterThanOrEqual(9);
    expect(slow).toBeLessThanOrEqual(10);
    expect(f.worldRate).toBe(1);
  });
});

describe('actor clock', () => {
  it('holds the drawn place during a stop and closes the gap in about 80 ms', () => {
    const c = new ActorClock();
    let x = 0;
    c.step(1, x, 0, 1, DT);
    for (let i = 0; i < 4; i++) {
      x += 0.2;
      c.step(0, x, 0, 1, DT);
      expect(x + c.offX).toBeCloseTo(0, 6);
    }
    for (let i = 0; i < 5; i++) c.step(1, x, 0, 1, DT);
    expect(Math.abs(c.offX)).toBeLessThan(0.06);
  });

  it('catches up at no more than 1.5x and ends exactly in sync', () => {
    const c = new ActorClock();
    c.step(1, 0, 0, 1, DT);
    for (let i = 0; i < 5; i++) c.step(0, 0, 0, 1, DT);
    expect(c.lag).toBeCloseTo(5 * DT, 6);
    let max = 0;
    for (let i = 0; i < 30; i++) {
      c.step(1, 0, 0, 1, DT);
      max = Math.max(max, c.rate);
    }
    expect(max).toBeCloseTo(1 + CATCH_UP, 6);
    expect(c.lag).toBe(0);
    expect(c.rate).toBe(1);
  });

  it('a new action drops the backlog, a teleport drops the offset', () => {
    const c = new ActorClock();
    c.step(1, 0, 0, 1, DT);
    c.step(0, 0.3, 0, 1, DT);
    expect(c.lag).toBeGreaterThan(0);
    c.step(1, 0.3, 0, 2, DT);
    expect(c.lag).toBe(0);
    c.step(0, 0.6, 0, 2, DT);
    c.step(1, 12, 0, 2, DT);
    expect(c.offX).toBe(0);
  });
});

describe('thrown bodies', () => {
  it('fly a quarter of the force high and land after 0.3 s', () => {
    expect(throwArc(0.15, 1.2)).toBeCloseTo(0.3, 6);
    expect(throwArc(0, 1.2)).toBe(0);
    expect(throwArc(0.31, 1.2)).toBe(0);
  });
});

describe('stagger bars', () => {
  it('fill, break open and close', () => {
    const f = new CombatFeel();
    f.handle({ t: 'stagger', ent: 5, state: 'fill', value: 0.4 }, 0);
    expect(f.staggerOf(5)?.value).toBeCloseTo(0.4);
    f.handle({ t: 'stagger', ent: 5, state: 'break', value: 1, dur: 1.5 }, 0);
    f.step(0.5);
    expect(f.staggerOf(5)?.open).toBeCloseTo(1);
    f.handle({ t: 'stagger', ent: 5, state: 'end', value: 0 }, 0);
    expect(f.staggerOf(5)).toBeNull();
  });
  it('disappear with the enemy and after a lost end event', () => {
    const f = new CombatFeel();
    f.handle({ t: 'stagger', ent: 5, state: 'break', value: 1, dur: 0.2 }, 0);
    for (let i = 0; i < 60; i++) f.step(DT);
    expect(f.staggerOf(5)).toBeNull();
    f.handle({ t: 'stagger', ent: 6, state: 'fill', value: 0.6 }, 0);
    f.handle({ t: 'death', ent: 6, x: 0, y: 0 } as never, 0);
    expect(f.staggerOf(6)).toBeNull();
  });
});
