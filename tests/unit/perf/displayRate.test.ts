import { describe, expect, it } from 'vitest';
import { DisplayRate } from '../../../src/perf/displayRate';

function feed(d: DisplayRate, n: number, idle: boolean, ms: (i: number) => number): void {
  for (let i = 0; i < n; i++) d.observe(ms(i), idle);
}

describe('DisplayRate', () => {
  it('idle frames establish the rate, frames under load only prove a lower bound', () => {
    for (const hz of [60, 90, 120, 144]) {
      const idle = new DisplayRate();
      feed(idle, 90, true, () => 1000 / hz);
      expect(idle).toMatchObject({ hz, seenHz: hz });
      const loaded = new DisplayRate();
      feed(loaded, 90, false, () => 1000 / hz);
      expect(loaded).toMatchObject({ hz: 0, seenHz: hz });
    }
  });

  it('never takes 30 Hz for a display, not even in the menu', () => {
    const d = new DisplayRate();
    feed(d, 300, true, () => 1000 / 30);
    d.accept(30);
    expect(d).toMatchObject({ hz: 0, seenHz: 0 });
  });

  it('sees through dropped frames and 1 ms time stamps', () => {
    const d = new DisplayRate();
    feed(d, 90, true, (i) => (i % 3 === 0 ? 17 : i % 3 === 1 ? 8 : 9));
    expect(d.hz).toBe(120);
  });

  it('does not mistake late and early frames in turn for a fast display', () => {
    const d = new DisplayRate();
    feed(d, 300, true, (i) => (i % 2 ? 25 : 8.33));
    feed(d, 300, false, (i) => (i % 5 ? 16.67 : 8.33));
    expect(d).toMatchObject({ hz: 0, seenHz: 0 });
  });

  it('a known rate rises with better evidence and never falls', () => {
    const d = new DisplayRate();
    d.accept(60);
    feed(d, 90, false, () => 1000 / 120);
    expect(d.hz).toBe(120);
    feed(d, 300, true, () => 1000 / 60);
    expect(d.hz).toBe(120);
  });

  it('accepting a rate cannot go below what was already seen', () => {
    const d = new DisplayRate();
    feed(d, 90, false, () => 1000 / 90);
    d.accept(60);
    expect(d.hz).toBe(90);
  });
});
