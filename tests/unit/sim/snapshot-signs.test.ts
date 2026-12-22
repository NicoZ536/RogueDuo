/** What the snapshot tells the picture: windows of weakness, armour, and how a prop was laid out. */
import { describe, expect, it } from 'vitest';
import { applyStatusId } from '../../../src/sim/combat/status';
import { EntFlag, EntKind, createSnapshot } from '../../../src/sim/api';
import type { SnapEntity } from '../../../src/sim/api';
import { writeSnapshot } from '../../../src/sim/snapshot';
import { mkLab, target } from './helpers';

describe('signs in the snapshot', () => {
  it('a broken bar and a named weakness are a window, the common curses are not', () => {
    const sim = mkLab();
    const w = sim.world;
    const e = target(w, 8, 8);
    const snap = createSnapshot();
    const flags = (): number => {
      writeSnapshot(w, snap);
      return (snap.ents.slice(0, snap.count).find((s) => s.id === e.id) as SnapEntity).flags;
    };
    expect(flags() & EntFlag.Exposed).toBe(0);
    for (const id of ['mark', 'vulnerable', 'curse'] as const) expect(applyStatusId(w, e, id, 1, 5), id).toBe(true);
    expect(flags() & EntFlag.Exposed).toBe(0);
    e.staggerT = 1;
    expect(flags() & EntFlag.Exposed).not.toBe(0);
    e.staggerT = 0;
    e.ai!.weakHalf = 1;
    e.ai!.weakDir = Math.PI;
    expect(flags() & EntFlag.WeakBack).not.toBe(0);
    e.ai!.weakDir = 0;
    expect(flags() & EntFlag.WeakFront).not.toBe(0);
  });
  it('destructible props arrive with angle, size and variant of the layout', () => {
    const w = mkLab().world;
    const snap = createSnapshot();
    writeSnapshot(w, snap);
    let n = 0;
    for (let i = 0; i < w.props.length; i++) {
      const p = w.props[i]!;
      const inst = p.propIndex >= 0 ? w.layout.props[p.propIndex] : undefined;
      const s = snap.ents.slice(0, snap.count).find((x) => x.kind === EntKind.Prop && x.id === p.id);
      if (!inst || !s) continue;
      n++;
      expect(s.scale).toBeCloseTo(inst.scale);
      expect(s.facing).toBeCloseTo(inst.rot);
      expect(s.extra).toBe(inst.variant & 255);
    }
    if (w.props.length > 0) expect(n).toBeGreaterThan(0);
  });
});
