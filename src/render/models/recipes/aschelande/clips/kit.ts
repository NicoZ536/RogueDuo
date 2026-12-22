/**
 * Authoring helpers for the Aschelande clip sets: arms are placed by two-bone IK on wrist targets in model space
 * (bind pose), so weapons, shields, drums and chains land where the eye expects them. Weapons made with inHand()
 * point along the hand's +Z: hand [0,0,0] = straight ahead, [-90,0,0] = upright, [90,0,0] = point down.
 */
import '../../../../anim';
import type { ClipSrc, Ease, Key } from '../../../../anim/clip';
import { getClipSrc } from '../../../../anim/clipsets';
import type { AnimId } from '../../../../../data/types';
import type { Proportions } from '../../../types';
import { reach, type Reach, type V3 } from '../../npcs/pose';

export type { V3 };
/** One arm key: time, wrist target, orientation of the hand, options (ease into the key, forward bend of the body, elbow). */
export type ArmKey = [number, V3, V3?, { e?: Ease; lean?: number; pole?: V3 }?];
export interface Figure {
  p: Proportions;
  /** Standing arms, used by legs-only clips and as the end pose of attacks. */
  R: ArmKey;
  L: ArmKey;
}

const near = (a: number, ref: number): number => {
  let v = a;
  while (v - ref > 180) v -= 360;
  while (v - ref < -180) v += 360;
  return v;
};
/** The Euler representation closest to the previous key, so that interpolation takes the short way round. */
function closest(v: V3, ref: V3): V3 {
  const a: V3 = [near(v[0], ref[0]), near(v[1], ref[1]), near(v[2], ref[2])];
  const b: V3 = [near(v[0] + 180, ref[0]), near(180 - v[1], ref[1]), near(v[2] + 180, ref[2])];
  const d = (q: V3): number => Math.abs(q[0] - ref[0]) + Math.abs(q[1] - ref[1]) + Math.abs(q[2] - ref[2]);
  return d(b) < d(a) - 1 ? b : a;
}

function arm(p: Proportions, side: 'L' | 'R', keys: ArmKey[]): Record<string, Key[]> {
  const up: Key[] = [];
  const fo: Key[] = [];
  const ha: Key[] = [];
  let pu: V3 = [0, 0, 0];
  let ph: V3 = [0, 0, 0];
  for (const [t, at, hand, o] of keys) {
    const r: Reach = { at, hand: hand ?? [0, 0, 0] };
    if (o?.pole) r.pole = o.pole;
    const a = reach(p, side, r, o?.lean ?? 0);
    pu = closest(a.upper, pu);
    ph = closest(a.hand, ph);
    const e = o?.e ?? 'io';
    up.push([t, pu[0], pu[1], pu[2], e]);
    fo.push([t, a.fore[0], a.fore[1], a.fore[2], e]);
    ha.push([t, ph[0], ph[1], ph[2], e]);
  }
  return { ['upperarm_' + side]: up, ['forearm_' + side]: fo, ['hand_' + side]: ha };
}

/** Tracks of both arms. */
export const arms = (f: Figure, R: ArmKey[] | null, L: ArmKey[] | null): Record<string, Key[]> => ({ ...(R ? arm(f.p, 'R', R) : {}), ...(L ? arm(f.p, 'L', L) : {}) });
/** The standing pose at another time. */
export const rest = (k: ArmKey, t: number, lean?: number): ArmKey => [t, k[1], k[2], { ...k[3], ...(lean !== undefined ? { lean } : {}) }];

/** Clip whose arms start and end in the figure's standing pose. */
export function strike(f: Figure, dur: number, impact: number, R: ArmKey[], L: ArmKey[], tracks: Record<string, Key[]>, extra: Partial<ClipSrc> = {}): ClipSrc {
  return { dur, impact, ...extra, tracks: { ...tracks, ...arms(f, [rest(f.R, 0), ...R, ...(extra.hold ? [] : [rest(f.R, dur)])], [rest(f.L, 0), ...L, ...(extra.hold ? [] : [rest(f.L, dur)])]) } };
}

/** Existing clip with some tracks replaced. */
export function patch(set: string, anim: AnimId, tracks: Record<string, Key[]>, o: Partial<ClipSrc> = {}): ClipSrc {
  const src = getClipSrc(set, anim);
  return { ...src, ...o, tracks: { ...src.tracks, ...tracks } };
}

/** Legs of a wide lunge / brace over time: [t, front knee bend 0..1, side of the front leg]. */
export function brace(keys: [number, number, Ease?][], front: 'L' | 'R' = 'L'): Record<string, Key[]> {
  const b = front === 'L' ? 'R' : 'L';
  const s = front === 'L' ? 1 : -1;
  const T = (f: (k: number) => V3): Key[] => keys.map(([t, k, e]) => { const v = f(k); return [t, v[0], v[1], v[2], e ?? 'io']; });
  return {
    ['thigh_' + front]: T((k) => [-4 - 46 * k, 0, 5 * s]),
    ['shin_' + front]: T((k) => [6 + 54 * k, 0, 0]),
    ['foot_' + front]: T((k) => [-8 * k, 0, 0]),
    ['thigh_' + b]: T((k) => [4 + 24 * k, 0, -6 * s]),
    ['shin_' + b]: T((k) => [4 + 24 * k, 0, 0]),
    ['foot_' + b]: T((k) => [4 + 10 * k, 0, 0]),
  };
}
/** Hip offset track matching `brace`: forward step and drop. */
export const sink = (keys: [number, number, number, Ease?][]): Key[] => keys.map(([t, y, z, e]) => [t, 0, y, z, e ?? 'io']);
export const turn = (keys: [number, number, number, number, Ease?][]): Key[] => keys.map(([t, x, y, z, e]) => [t, x, y, z, e ?? 'io']);
