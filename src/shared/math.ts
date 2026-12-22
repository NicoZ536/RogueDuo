/** Small allocation-free math helpers. The simulation lives on a 2D plane (x, y) in metres; render maps y -> z. */

export interface Vec2 {
  x: number;
  y: number;
}

export const TAU = Math.PI * 2;

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
export function invLerp(a: number, b: number, v: number): number {
  return a === b ? 0 : (v - a) / (b - a);
}
export function smoothstep(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}
/** Frame-rate independent exponential approach: returns the new value moving from a to b. */
export function damp(a: number, b: number, lambda: number, dt: number): number {
  return lerp(a, b, 1 - Math.exp(-lambda * dt));
}
export function dist(ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}
export function dist2(ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}
export function len(x: number, y: number): number {
  return Math.sqrt(x * x + y * y);
}
/** Wrap an angle to (-PI, PI]. */
export function wrapAngle(a: number): number {
  let r = a % TAU;
  if (r > Math.PI) r -= TAU;
  else if (r <= -Math.PI) r += TAU;
  return r;
}
export function angleDiff(from: number, to: number): number {
  return wrapAngle(to - from);
}
export function lerpAngle(a: number, b: number, t: number): number {
  return a + angleDiff(a, b) * t;
}
/** Rotate `current` towards `target` by at most `maxStep` radians. */
export function turnTowards(current: number, target: number, maxStep: number): number {
  const d = angleDiff(current, target);
  if (Math.abs(d) <= maxStep) return target;
  return current + Math.sign(d) * maxStep;
}
export function angleOf(x: number, y: number): number {
  return Math.atan2(y, x);
}
/** True if point p lies within the cone starting at o, facing `dir`, half-angle `half`, radius `r`. */
export function inCone(ox: number, oy: number, dir: number, half: number, r: number, px: number, py: number, pad = 0): boolean {
  const dx = px - ox;
  const dy = py - oy;
  const d2 = dx * dx + dy * dy;
  const rr = r + pad;
  if (d2 > rr * rr) return false;
  if (d2 < 1e-6) return true;
  return Math.abs(angleDiff(dir, Math.atan2(dy, dx))) <= half + (pad > 0 ? Math.atan2(pad, Math.sqrt(d2)) : 0);
}
/** Distance from point p to segment a-b. */
export function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const abx = bx - ax;
  const aby = by - ay;
  const l2 = abx * abx + aby * aby;
  let t = l2 > 0 ? ((px - ax) * abx + (py - ay) * aby) / l2 : 0;
  t = clamp01(t);
  return dist(px, py, ax + abx * t, ay + aby * t);
}
export function easeOutCubic(t: number): number {
  const c = 1 - clamp01(t);
  return 1 - c * c * c;
}
export function easeInCubic(t: number): number {
  const c = clamp01(t);
  return c * c * c;
}
export function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}
export function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const c = clamp01(t) - 1;
  return 1 + c3 * c * c * c + c1 * c * c;
}
export function approach(current: number, target: number, maxDelta: number): number {
  if (current < target) return Math.min(current + maxDelta, target);
  return Math.max(current - maxDelta, target);
}

/**
 * Seconds a countdown of the simulation moves in one display frame of `dt` seconds. `last` / `now` = FrameView.simTime of
 * the frame before (-1: none yet) and of this one. The world stands still while a partner builds the room and falls
 * behind on a slow device; a sign that counts display time would be gone before the force it stands for. A leap (first
 * snapshots, a new stream) is no time that passed.
 */
export function simAdvance(last: number, now: number | undefined, dt: number): number {
  if (now === undefined || last < 0) return dt;
  const d = now - last;
  return d <= 0 ? 0 : d > 5 ? dt : d;
}
