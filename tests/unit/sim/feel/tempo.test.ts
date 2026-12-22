/** docs/GAME_FEEL.md §3: time to kill with starter gear at level 1–5 (numbers and method: docs/BALANCE.md §4.3). */
import { describe, expect, it } from 'vitest';
import { place } from '../helpers';
import { arena, fight, spawn, starter } from './kit';

function kill(cls: 'vernichter' | 'arkanistin', level: number, id: string, opts: { elite?: boolean; skills?: boolean } = {}): { ttk: number; hits: number } {
  let ttk = 0;
  let hits = 0;
  const N = 4;
  for (let s = 0; s < N; s++) {
    const sim = arena([starter(cls, level)], 100 + s * 7);
    place(sim, 0, 7, 9);
    spawn(sim, id, 13, 9, { elite: opts.elite });
    const r = fight(sim, { skills: opts.skills }, 60);
    expect(r.ttk, `${cls} ${level} ${id}`).toBeGreaterThanOrEqual(0);
    ttk += r.ttk / N;
    hits += r.hits / N;
  }
  return { ttk, hits };
}

describe('time to kill, level 1–5, starter gear', () => {
  for (const level of [1, 3, 5]) {
    it(`Vernichter level ${level}: swarm 1–2 blows, standard 3–4, a guarded giant falls in seconds`, () => {
      expect(kill('vernichter', level, 'fw_dornling').hits).toBeLessThanOrEqual(2.3);
      const wolf = kill('vernichter', level, 'fw_moderwolf');
      expect(wolf.hits).toBeLessThanOrEqual(4);
      expect(wolf.ttk).toBeLessThan(1.8);
      expect(kill('vernichter', level, 'fw_sporenschuetze').hits).toBeLessThanOrEqual(4);
      expect(kill('vernichter', level, 'fw_borkenwaechter').ttk).toBeLessThan(6);
    });
    it(`Arkanistin level ${level}: light bolts, the same pace`, () => {
      expect(kill('arkanistin', level, 'fw_dornling').ttk).toBeLessThan(1);
      expect(kill('arkanistin', level, 'fw_moderwolf').ttk).toBeLessThan(2.8);
      expect(kill('arkanistin', level, 'fw_borkenwaechter').ttk).toBeLessThan(5);
    });
  }
  it('elites stay a fight of their own', () => {
    for (const cls of ['vernichter', 'arkanistin'] as const) {
      const r = kill(cls, 3, 'fw_moderwolf', { elite: true, skills: true });
      expect(r.ttk, cls).toBeGreaterThan(8);
      expect(r.ttk, cls).toBeLessThan(20);
    }
  });
});
