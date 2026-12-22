/** Two-handed weapons on top of the shared IK authoring kit: the off hand follows the shaft of the main hand. */
import { strike, type ArmKey, type Figure, type V3 } from '../../aschelande/clips/kit';
import type { ClipSrc, Ease, Key } from '../../../../anim/clip';

export { arms, brace, patch, rest, sink, strike, turn } from '../../aschelande/clips/kit';
export type { ArmKey, Figure, V3 };

const D = Math.PI / 180;
/** Direction of a weapon (model axes) for a hand rotation in degrees. */
export function aim(r: V3): V3 {
  const [x, y, z] = [r[0] * D, r[1] * D, r[2] * D];
  // Rz · Ry · Rx · (0, 0, 1)
  const a: V3 = [Math.sin(y) * Math.cos(x), -Math.sin(x), Math.cos(y) * Math.cos(x)];
  return [a[0] * Math.cos(z) - a[1] * Math.sin(z), a[0] * Math.sin(z) + a[1] * Math.cos(z), a[2]];
}

/** Time, right wrist, orientation, options; `s` = metres from the right to the left hand along the shaft. */
export type ShaftKey = [number, V3, V3, { e?: Ease; lean?: number; s?: number }?];
export function shaft(keys: ShaftKey[], span = 0.5): { R: ArmKey[]; L: ArmKey[] } {
  const R: ArmKey[] = [];
  const L: ArmKey[] = [];
  for (const [t, at, rot, o] of keys) {
    const d = aim(rot);
    const s = o?.s ?? span;
    const k = { ...(o?.e ? { e: o.e } : {}), ...(o?.lean !== undefined ? { lean: o.lean } : {}) };
    R.push([t, at, rot, k]);
    L.push([t, [at[0] + d[0] * s, at[1] + d[1] * s, at[2] + d[2] * s], rot, k]);
  }
  return { R, L };
}
export function swing(f: Figure, dur: number, impact: number, keys: ShaftKey[], tracks: Record<string, Key[]>, extra: Partial<ClipSrc> = {}, span = 0.5): ClipSrc {
  const { R, L } = shaft(keys, span);
  return strike(f, dur, impact, R, L, tracks, extra);
}
