/** Small clip vocabulary shared by the creatures of the abyss. */
import type { Key } from '../../../../anim/clip';
import { sink, turn, type V3 } from '../../versunkenes_reich/clips/kit';

export type Tracks = Record<string, Key[]>;
type Ez = 'in' | 'out' | 'lin' | 'back';
export type K = [number, number, Ez?];

/** Standing legs: feet apart by `w` degrees, knees soft by `knee`, left foot a little ahead. */
export const stand = (w = 4, knee = 3): Tracks => ({ thigh_L: turn([[0, -knee * 2.4, 6, w]]), thigh_R: turn([[0, knee * 0.6, -10, -w]]), shin_L: turn([[0, knee * 3, 0, 0]]), shin_R: turn([[0, knee * 1.6, 0, 0]]), foot_L: turn([[0, -knee * 0.6, 8, -w]]), foot_R: turn([[0, -knee * 2.2, -12, w]]) });

/** Falls to the knees and forward / sideways: `d` = how far the hips drop. */
export const fall = (t0: number, t1: number, d: number, end: number, z = 0): Tracks => ({
  'hips.p': sink([[0, 0, 0], [t0, 0.03, -0.05, 'out'], [t1, -d, z, 'in'], [t1 + 0.12, -d + 0.03, z], [end, -d, z]]),
  thigh_L: turn([[0, -3, 0, 4], [t1, -86, 0, 8, 'in'], [end, -86, 0, 8]]), shin_L: turn([[0, 6, 0, 0], [t1, 100, 0, 0, 'in'], [end, 100, 0, 0]]),
  thigh_R: turn([[0, -3, 0, -4], [t1, 10, 0, -8, 'in'], [end, 10, 0, -8]]), shin_R: turn([[0, 6, 0, 0], [t1, 88, 0, 0, 'in'], [end, 88, 0, 0]]), foot_R: turn([[0, 0, 0, 0], [t1, 40, 0, 0], [end, 40, 0, 0]]),
});

/** Everything down here arrives through a slit: a thin upright line that is pulled open, then steps out. */
export const slit = (dur = 1.1): Tracks => ({
  'root.s': turn([[0, 0.02, 0.1, 0.02], [dur * 0.32, 0.06, 1.16, 0.06, 'out'], [dur * 0.62, 1.12, 0.96, 1.12, 'in'], [dur * 0.8, 0.98, 1.01, 0.98], [dur, 1, 1, 1]]),
  'root.p': sink([[0, 0.5, -0.1], [dur * 0.32, 0.12, -0.1, 'out'], [dur * 0.62, 0, 0.04, 'in'], [dur, 0, 0]]),
});

/** Knees over time, `k` 0..1 = depth; `drop` metres of the hips at k = 1; optional hip offset forward. */
export const squat = (keys: K[], z: [number, number][] = [], drop = 0.2, w = 8): Tracks => {
  const T = (f: (k: number) => V3): Key[] => keys.map(([t, k, e]) => { const v = f(k); return [t, v[0], v[1], v[2], e ?? 'io']; });
  const zAt = (t: number): number => z.find((v) => v[0] === t)?.[1] ?? 0;
  return {
    'hips.p': sink(keys.map(([t, k, e]) => [t, -0.02 - drop * k, zAt(t), e] as [number, number, number, Ez?])),
    thigh_L: T((k) => [-6 - 44 * k, 0, w + 5 * k]), shin_L: T((k) => [10 + 72 * k, 0, 0]), foot_L: T((k) => [-4 - 28 * k, 0, -w - 5 * k]),
    thigh_R: T((k) => [-6 - 44 * k, 0, -w - 5 * k]), shin_R: T((k) => [10 + 72 * k, 0, 0]), foot_R: T((k) => [-4 - 28 * k, 0, w + 5 * k]),
  };
};
/** Shivers between t0 and t1. */
export const shake = (t0: number, t1: number, n: number, base: V3, amp: V3): [number, number, number, number, 'lin'][] => Array.from({ length: n + 1 }, (_, i) => { const s = i % 2 ? 1 : -1; return [t0 + ((t1 - t0) * i) / n, base[0] + amp[0] * s, base[1] + amp[1] * s, base[2] + amp[2] * s, 'lin']; });
