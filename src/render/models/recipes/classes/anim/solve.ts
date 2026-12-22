/**
 * Small build-time math kit for the hero pose baker: 3×3 matrices (row-major), analytic two-bone IK in the bone
 * conventions of models/rig.ts (limbs hang along −Y, identity rest rotations). Allocations are fine here — nothing in
 * this file runs per frame.
 */
export type V3 = [number, number, number];
export type M3 = [number, number, number, number, number, number, number, number, number];

const DEG = Math.PI / 180;

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mulS = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export function norm(a: V3, fallback: V3 = [0, 1, 0]): V3 {
  const l = len(a);
  return l > 1e-6 ? [a[0] / l, a[1] / l, a[2] / l] : fallback;
}
/** Component of `a` perpendicular to the unit vector `n`. */
export const reject = (a: V3, n: V3): V3 => sub(a, mulS(n, dot(a, n)));

/** Direction from azimuth (0 = forward, + = the character's left) and elevation (+ = up), degrees. */
export function polar(az: number, el: number): V3 {
  const c = Math.cos(el * DEG);
  return [Math.sin(az * DEG) * c, Math.sin(el * DEG), Math.cos(az * DEG) * c];
}

/** Rz · Ry · Rx from Euler degrees. */
export function euler(rx: number, ry: number, rz: number): M3 {
  const cx = Math.cos(rx * DEG);
  const sx = Math.sin(rx * DEG);
  const cy = Math.cos(ry * DEG);
  const sy = Math.sin(ry * DEG);
  const cz = Math.cos(rz * DEG);
  const sz = Math.sin(rz * DEG);
  return [cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx, sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx, -sy, cy * sx, cy * cx];
}

export function toEuler(m: M3): V3 {
  const s = Math.max(-1, Math.min(1, -m[6]));
  const y = Math.asin(s);
  if (Math.abs(s) < 0.99999) return [Math.atan2(m[7], m[8]) / DEG, y / DEG, Math.atan2(m[3], m[0]) / DEG];
  return [Math.atan2(-m[5], m[4]) / DEG, y / DEG, 0];
}

export function mm(a: M3, b: M3): M3 {
  const o = new Array<number>(9);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3]! * b[c]! + a[r * 3 + 1]! * b[3 + c]! + a[r * 3 + 2]! * b[6 + c]!;
  return o as M3;
}
export const mT = (a: M3): M3 => [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]];
export const mv = (m: M3, v: V3): V3 => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
/** Matrix from its three column axes. */
export const axes = (x: V3, y: V3, z: V3): M3 => [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];

/**
 * Two-bone chain from `root` to `target`. Returns the world rotation of the upper bone and the hinge angle. The hinge
 * is the local X axis; `sign` −1 = elbow (bends forwards), +1 = knee (bends backwards). `pole` = where the joint points.
 */
export function twoBone(root: V3, target: V3, l1: number, l2: number, pole: V3, sign: -1 | 1): { upper: M3; lower: M3; end: V3 } {
  let d = sub(target, root);
  let dist = len(d);
  const max = (l1 + l2) * 0.995;
  const min = Math.abs(l1 - l2) + 0.02;
  const dir = norm(d, [0, -1, 0]);
  if (dist > max || dist < min) {
    dist = Math.min(max, Math.max(min, dist));
    d = mulS(dir, dist);
  }
  const cosA = Math.max(-1, Math.min(1, (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)));
  const sinA = Math.sqrt(1 - cosA * cosA);
  let side = reject(pole, dir);
  if (len(side) < 1e-3) side = reject([0.01, -0.3, 0.2], dir);
  side = norm(side);
  const joint = add(mulS(dir, cosA * l1), mulS(side, sinA * l1));
  const u = norm(joint);
  const f = norm(sub(d, joint));
  // Z of the upper bone: elbow → the forearm swings towards +Z; knee → the shin swings towards −Z
  const zr = mulS(reject(side, u), sign);
  const z = norm(zr, [0, 0, 1]);
  const y: V3 = [-u[0], -u[1], -u[2]];
  const x = cross(y, z);
  const upper = axes(x, y, z);
  const y2: V3 = [-f[0], -f[1], -f[2]];
  const z2 = norm(cross(x, y2), z);
  return { upper, lower: axes(x, y2, z2), end: add(root, d) };
}
