/**
 * Collision / movement helpers on top of src/sim/movement.ts (shared with client prediction).
 * Everything here is allocation-free.
 */
import { clamp } from '../../shared/math';
import { circleBlocked, moveCircle, pushOutOfTiles, resolveProps, sweepPath } from '../movement';
import { CC, type Actor } from './entities';
import type { World } from './world';

const scratch: Actor[] = [];
/**
 * Knockback forces are authored so that `force / 9` is the distance in metres. The push itself is a short ease-out:
 * 90 % of the way within 0.13 s, at rest after about 0.25 s.
 */
export const KB_FORCE_PER_METRE = 9;
export const KB_DECAY = 17; // 1/s
/** Below this speed (m/s) a push has ended. */
const KB_REST = 0.35;

/** Move an actor by a displacement with wall sliding and prop collision. */
export function moveActor(w: World, a: Actor, dx: number, dy: number): void {
  if (dx === 0 && dy === 0) return;
  moveCircle(a, dx, dy, a.radius, w.layout, a.flying);
  if (w.layout.props.length > 0) {
    resolveProps(w.layout, a, a.radius, w.propRadius, w.deadProps);
    if (circleBlocked(w.layout, a.x, a.y, a.radius, a.flying)) pushOutOfTiles(a, a.radius, w.layout, a.flying);
  }
}

/**
 * Push an actor along a unit direction; `force / 9` = metres. Elites, wardens and bosses stand their ground unless
 * their stagger bar is broken. A push never weakens a stronger one that is already running in the same direction.
 */
export function pushDir(a: Actor, dx: number, dy: number, force: number): void {
  if (!a.alive || a.kbFactor <= 0 || force === 0 || (a.cc & CC.Unstoppable) !== 0) return;
  if ((a.elite || a.miniboss) && a.staggerT <= 0) return;
  let v = (force * a.kbFactor * KB_DECAY) / KB_FORCE_PER_METRE;
  const cur = a.kx * dx + a.ky * dy;
  if (v > 0 && cur > v) v = cur;
  a.kx = dx * v;
  a.ky = dy * v;
}

/** Push an actor away from a point (`force / 9` metres, see pushDir). */
export function knockback(a: Actor, fromX: number, fromY: number, force: number): void {
  let dx = a.x - fromX;
  let dy = a.y - fromY;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 1e-4) {
    dx = Math.cos(a.facing + Math.PI);
    dy = Math.sin(a.facing + Math.PI);
  } else {
    dx /= d;
    dy /= d;
  }
  pushDir(a, dx, dy, force);
}

/** Pull an actor towards a point (never past it). */
export function pullTowards(w: World, a: Actor, x: number, y: number, dist: number): void {
  if (!a.alive || a.kbFactor <= 0 || (a.cc & CC.Unstoppable) !== 0) return;
  const dx = x - a.x;
  const dy = y - a.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 0.3) return;
  const step = Math.min(dist * a.kbFactor, d - 0.25);
  moveActor(w, a, (dx / d) * step, (dy / d) * step);
}

/**
 * A running push was stopped by a wall, a rim or a prop (`vx`, `vy` = its speed at that moment). Region rules may
 * react (void edges carry the victim over). Called right before the push is cleared; must not allocate.
 */
export type PushStopHook = (w: World, a: Actor, vx: number, vy: number) => void;
const pushStop: PushStopHook[] = [];
export function registerPushStopHook(fn: PushStopHook): void {
  pushStop.push(fn);
}

/** Integrate and decay the knockback velocity. */
export function stepKnockback(w: World, a: Actor, dt: number): void {
  if (a.kx === 0 && a.ky === 0) return;
  const x0 = a.x;
  const y0 = a.y;
  const want = Math.sqrt(a.kx * a.kx + a.ky * a.ky) * dt;
  moveActor(w, a, a.kx * dt, a.ky * dt);
  const k = Math.max(0, 1 - KB_DECAY * dt);
  a.kx *= k;
  a.ky *= k;
  // ran into a wall, a pit edge or a prop: the push ends there instead of grinding along
  const moved = Math.sqrt((a.x - x0) * (a.x - x0) + (a.y - y0) * (a.y - y0));
  if (moved < want * 0.3) for (let i = 0; i < pushStop.length; i++) pushStop[i](w, a, a.kx, a.ky);
  if (a.kx * a.kx + a.ky * a.ky < KB_REST * KB_REST || moved < want * 0.3) {
    a.kx = 0;
    a.ky = 0;
  }
}

/** Soft separation between non-player actors of the same team so that crowds do not stack on one spot. */
export function separate(w: World, a: Actor, dt: number): void {
  const n = w.hash.query(a.x, a.y, a.radius, a.team, scratch);
  if (n <= 1) return;
  let px = 0;
  let py = 0;
  for (let i = 0; i < n; i++) {
    const o = scratch[i];
    if (o === a || o.kbFactor <= 0) continue;
    const dx = a.x - o.x;
    const dy = a.y - o.y;
    const min = a.radius + o.radius;
    const d2 = dx * dx + dy * dy;
    if (d2 >= min * min) continue;
    if (d2 < 1e-6) {
      // deterministic nudge based on ids
      const ang = ((a.id * 2654435761) >>> 0) / 4294967296 * Math.PI * 2;
      px += Math.cos(ang) * 0.5;
      py += Math.sin(ang) * 0.5;
      continue;
    }
    const d = Math.sqrt(d2);
    const push = (min - d) / d;
    px += dx * push;
    py += dy * push;
  }
  if (px !== 0 || py !== 0) {
    const s = clamp(dt * 6, 0, 0.5);
    moveActor(w, a, px * s, py * s);
  }
}

/** Is a circle position free of blocking tiles (and inside the room)? */
export function isFree(w: World, x: number, y: number, r: number, flying = false): boolean {
  return !circleBlocked(w.layout, x, y, r, flying);
}

const spot = { x: 0, y: 0 };
/**
 * Find a free spot near (x, y): tries the point itself, then rings of increasing radius.
 * Returns a shared scratch object (copy the values immediately).
 */
export function findFreeSpot(w: World, x: number, y: number, r: number, maxDist = 6, flying = false): { x: number; y: number } {
  spot.x = x;
  spot.y = y;
  if (isFree(w, x, y, r, flying)) return spot;
  for (let d = 0.5; d <= maxDist; d += 0.5) {
    for (let k = 0; k < 12; k++) {
      const ang = (k / 12) * Math.PI * 2 + d;
      const nx = x + Math.cos(ang) * d;
      const ny = y + Math.sin(ang) * d;
      if (isFree(w, nx, ny, r, flying)) {
        spot.x = nx;
        spot.y = ny;
        return spot;
      }
    }
  }
  spot.x = clamp(x, 1.5, w.layout.w - 1.5);
  spot.y = clamp(y, 1.5, w.layout.h - 1.5);
  return spot;
}

/** Teleport an actor to (or next to) a point. */
export function teleportActor(w: World, a: Actor, x: number, y: number): void {
  const s = findFreeSpot(w, x, y, a.radius, 6, a.flying);
  a.x = s.x;
  a.y = s.y;
  a.vx = a.vy = a.kx = a.ky = 0;
}

/** True if the straight segment is free of shot blockers (walls, tall props). */
export function hasLos(w: World, ax: number, ay: number, bx: number, by: number): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const steps = Math.max(1, Math.ceil(dist / 0.4));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (w.shotBlocked(ax + dx * t, ay + dy * t)) return false;
  }
  return true;
}

/**
 * Farthest free point when moving a circle from (x, y) along `dir` for up to `dist` metres (blink / leap targets).
 * Returns a shared scratch object.
 */
export function sweepFree(w: World, x: number, y: number, dir: number, dist: number, r: number, flying: boolean): { x: number; y: number } {
  return sweepPath(w.layout, x, y, dir, dist, r, flying, spot);
}
