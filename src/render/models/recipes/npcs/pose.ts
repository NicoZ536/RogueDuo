/**
 * Standing poses of the people of the refuge. NPCs are seen idling almost all the time, so each has its own idle:
 * hands are placed by two-bone IK on real targets (a hammer shaft, a book, a lantern), then breathe and gesture.
 * Hands are counter-rotated to the model axes, so held things are authored upright in model space on `hand_L/R`.
 */
import { registerClipSet } from '../../../anim/clipsets';
import type { ClipSrc, Key } from '../../../anim/clip';
import type { Proportions } from '../../types';

export type V3 = [number, number, number];
type M3 = number[]; // row major

/** Skeleton of an ordinary grown-up (metres). */
export const ADULT: Proportions = { hipY: 0.95, spineY: 1.07, chestY: 1.25, neckY: 1.49, headY: 1.57, shoulderW: 0.2, shoulderY: 1.43, upperArm: 0.29, foreArm: 0.28, hipW: 0.1, thigh: 0.46, shin: 0.42 };
export const body = (o: Proportions): Proportions => ({ ...ADULT, ...o });

const D = 180 / Math.PI;
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const mul = (a: M3, b: M3): M3 => {
  const o: number[] = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o.push(a[r * 3]! * b[c]! + a[r * 3 + 1]! * b[c + 3]! + a[r * 3 + 2]! * b[c + 6]!);
  return o;
};
const transpose = (m: M3): M3 => [m[0]!, m[3]!, m[6]!, m[1]!, m[4]!, m[7]!, m[2]!, m[5]!, m[8]!];
/** Euler degrees (v' = Rz·Ry·Rx·v) → matrix and back. */
const fromEuler = (e: V3): M3 => {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(e[0] / D), Math.sin(e[0] / D), Math.cos(e[1] / D), Math.sin(e[1] / D), Math.cos(e[2] / D), Math.sin(e[2] / D)];
  return [cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx, sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx, -sy, cy * sx, cy * cx];
};
const toEuler = (m: M3): V3 => [Math.atan2(m[7]!, m[8]!) * D, Math.asin(Math.max(-1, Math.min(1, -m[6]!))) * D, Math.atan2(m[3]!, m[0]!) * D];

export interface Reach {
  /** Wrist target in model space (bind pose). */
  at: V3;
  /** Direction the elbow points to (default: down, a little outwards and back). */
  pole?: V3;
  /** Orientation of the hand and of everything it holds, in model axes. */
  hand?: V3;
}
interface ArmPose {
  upper: V3;
  fore: V3;
  hand: V3;
}
/** Two-bone IK for one arm. `lean` = forward bend of the upper body in degrees (the arm inherits it). */
export function reach(p: Proportions, side: 'L' | 'R', r: Reach, lean = 0): ArmPose {
  const s = side === 'L' ? 1 : -1;
  const S: V3 = [s * p.shoulderW!, p.shoulderY!, 0];
  // undo the lean: rotate the target around the hips against it
  const q = fromEuler([-lean, 0, 0]);
  const o: V3 = [0, p.spineY!, 0];
  const rel = sub(r.at, o);
  const T: V3 = [q[0]! * rel[0] + q[1]! * rel[1] + q[2]! * rel[2] + o[0], q[3]! * rel[0] + q[4]! * rel[1] + q[5]! * rel[2] + o[1], q[6]! * rel[0] + q[7]! * rel[1] + q[8]! * rel[2] + o[2]];
  const a = p.upperArm!;
  const b = p.foreArm!;
  const to = sub(T, S);
  const d = Math.max(0.05, Math.min(a + b - 0.004, Math.hypot(to[0], to[1], to[2])));
  const u = norm(to);
  const pole = r.pole ?? [s * 0.5, -1, -0.5];
  const pp = norm(sub(pole, [u[0] * dot(pole, u), u[1] * dot(pole, u), u[2] * dot(pole, u)]));
  const x = (a * a - b * b + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, a * a - x * x));
  const E: V3 = [u[0] * x + pp[0] * h, u[1] * x + pp[1] * h, u[2] * x + pp[2] * h];
  const d1 = norm(E);
  const d2 = norm(sub([u[0] * d, u[1] * d, u[2] * d], E));
  let X = cross(d2, d1);
  if (Math.hypot(X[0], X[1], X[2]) < 1e-4) X = [1, 0, 0];
  X = norm(X);
  const Y: V3 = [-d1[0], -d1[1], -d1[2]];
  const Z = cross(X, Y);
  const R1: M3 = [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]];
  const flex = -Math.acos(Math.max(-1, Math.min(1, dot(d1, d2)))) * D;
  const R2 = fromEuler([flex, 0, 0]);
  const RH = mul(transpose(mul(mul(fromEuler([lean, 0, 0]), R1), R2)), fromEuler(r.hand ?? [0, 0, 0]));
  return { upper: toEuler(R1), fore: [flex, 0, 0], hand: toEuler(RH) };
}

export interface Stance {
  dur?: number;
  /** Forward bend of spine + chest (degrees), hip shift to one side (m), stance width (degrees). */
  lean?: number;
  shift?: number;
  spread?: number;
  /** Turn of hips / chest / head in degrees: [hips, chest]. */
  twist?: [number, number];
  /** Head over time: [t 0..1, nod, turn, tilt]. */
  head?: [number, number, number, number][];
  /** Arm targets over time (0..1); the first key is repeated at the end. */
  L?: ({ t: number } & Reach)[];
  R?: ({ t: number } & Reach)[];
  /** Breathing depth multiplier. */
  breath?: number;
  extra?: Record<string, Key[]>;
}

/** Idle clip for the stance; everything else falls back to the humanoid set. */
export function registerStance(name: string, p: Proportions, s: Stance): void {
  const T = s.dur ?? 6;
  const lean = s.lean ?? 0;
  const k = s.breath ?? 1;
  const loop = (keys: [number, V3][]): Key[] => {
    const out: Key[] = keys.map(([t, v]) => [t * T, v[0], v[1], v[2], 'io']);
    const f = keys[0]![1];
    if (keys.length > 1 || out.length === 1) out.push([T, f[0], f[1], f[2], 'io']);
    return out;
  };
  const tw = s.twist ?? [0, 0];
  const sp = s.spread ?? 5;
  const sh = s.shift ?? 0.012;
  const tracks: Record<string, Key[]> = {
    'hips.p': loop([[0, [sh, -0.012, 0]], [0.5, [sh + 0.006, -0.017, 0]]]),
    hips: loop([[0, [0, tw[0], sh * -90]]]),
    spine: loop([[0, [lean * 0.55, tw[1] * 0.4, sh * 60]], [0.28, [lean * 0.55 - 0.7 * k, tw[1] * 0.4, sh * 60]], [0.55, [lean * 0.55, tw[1] * 0.4 + 1.4, sh * 60]], [0.8, [lean * 0.55 - 0.7 * k, tw[1] * 0.4, sh * 60]]]),
    chest: loop([[0, [lean * 0.45, tw[1] * 0.6, sh * 30]], [0.3, [lean * 0.45 - 1.3 * k, tw[1] * 0.6, sh * 30]], [0.55, [lean * 0.45, tw[1] * 0.6, sh * 30]], [0.82, [lean * 0.45 - 1.3 * k, tw[1] * 0.6, sh * 30]]]),
    neck: loop([[0, [-lean * 0.35, 0, 0]]]),
    head: loop((s.head ?? [[0, 0, 0, 0], [0.35, 2, 10, 2], [0.7, 1, -8, -1]]).map(([t, a, b, c]) => [t, [a - lean * 0.4, b, c]])),
    thigh_L: loop([[0, [-2, -tw[0] * 0.5, sp]]]),
    thigh_R: loop([[0, [1, -tw[0] * 0.5, -sp]]]),
    shin_L: loop([[0, [4, 0, 0]]]),
    shin_R: loop([[0, [2, 0, 0]]]),
    foot_L: loop([[0, [-2, 12, -sp]]]),
    foot_R: loop([[0, [-3, -14, sp]]]),
  };
  for (const side of ['L', 'R'] as const) {
    const arm = s[side] ?? [{ t: 0, at: [(side === 'L' ? 1 : -1) * (p.shoulderW! + 0.07), p.shoulderY! - p.upperArm! - p.foreArm! + 0.03, 0.05] as V3 }];
    const poses = arm.map((a) => ({ t: a.t, p: reach(p, side, a, lean) }));
    tracks['upperarm_' + side] = loop(poses.map((a) => [a.t, a.p.upper]));
    tracks['forearm_' + side] = loop(poses.map((a) => [a.t, a.p.fore]));
    tracks['hand_' + side] = loop(poses.map((a) => [a.t, a.p.hand]));
  }
  const idle: ClipSrc = { dur: T, loop: true, tracks: { ...tracks, ...(s.extra ?? {}) } };
  registerClipSet(name, { idle, interact: idle }, { base: 'humanoid' });
}
