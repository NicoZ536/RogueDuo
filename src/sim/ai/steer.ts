/**
 * Shared steering for library archetypes. All functions only set the movement intent of the current tick
 * (AiState.moveX / moveY / moveMul); the engine integrates it with wall sliding, prop push-out and separation.
 *
 *   steerTo        walk to a point: straight when the line is walkable, otherwise along the flow field of the
 *                  targeted player (ground or flying variant); side-steps when stuck
 *   steerApproach  close in on the target until within a centre distance
 *   steerSurround  like approach, but each enemy aims for its own spot on a ring around the target
 *   steerAway      retreat from a point, probing for walls and sliding sideways instead of running into them
 *   steerOrbit     circle the target at a radius (strafing); flips direction at walls
 *   steerBand      keep a distance band: retreat when too close, approach when too far or without line of sight
 *   steerHide      stay behind the own pack as seen from the target (summoners, supports)
 */
import { circleBlocked } from '../movement';
import { TEAM_ENEMY, type Actor } from '../core/entities';
import type { AiCtx } from '../enemies/types';
import { Brain, brainOf } from './brain';
import { clearPath, pathDirection } from './nav';

const navDir = { x: 0, y: 0 };

function mark(c: AiCtx): void {
  const b = c.ai.data;
  if (b instanceof Brain) b.wantMove = true;
}

/** Apply the stuck side-step (rotate the intent by 80° to one side for a moment). */
function sideStep(c: AiCtx): void {
  const b = brainOf(c.ai);
  if (!b || c.w.time >= b.sideUntil) return;
  const ai = c.ai;
  const x = ai.moveX;
  const y = ai.moveY;
  // cos 80° ≈ 0.17, sin 80° ≈ 0.98
  ai.moveX = x * 0.17 - y * 0.98 * b.side;
  ai.moveY = y * 0.17 + x * 0.98 * b.side;
}

/** Walk towards a point. */
export function steerTo(c: AiCtx, x: number, y: number, speedMul = 1): void {
  const e = c.e;
  const ai = c.ai;
  const dx = x - e.x;
  const dy = y - e.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 0.08) {
    ai.moveX = ai.moveY = 0;
    return;
  }
  ai.moveMul = speedMul;
  mark(c);
  const t = c.target;
  if (t && t.ownerPlayer >= 0 && !clearPath(c.w, e.x, e.y, x, y, e.radius, e.flying)) {
    // the goal is (near) the hunted player: follow the shared flow field. Summons have no field of their own —
    // the one of their owner leads into the same part of the room
    const gx = x - t.x;
    const gy = y - t.y;
    if (gx * gx + gy * gy < 36 && pathDirection(c.w, t.ownerPlayer, e.x, e.y, e.radius, e.flying, navDir)) {
      ai.moveX = navDir.x;
      ai.moveY = navDir.y;
      sideStep(c);
      return;
    }
  }
  ai.moveX = dx / d;
  ai.moveY = dy / d;
  sideStep(c);
}

/** Close in on the target until the centre distance is at most `stopDist`. */
export function steerApproach(c: AiCtx, stopDist: number, speedMul = 1): void {
  const t = c.target;
  if (!t || c.dist <= stopDist) {
    c.ai.moveX = c.ai.moveY = 0;
    return;
  }
  steerTo(c, t.x, t.y, speedMul);
}

/**
 * Approach, but aim for an individual spot on a ring of radius `ring` around the target once close, so that a
 * pack surrounds its prey instead of queueing up on one side.
 */
export function steerSurround(c: AiCtx, stopDist: number, ring: number, speedMul = 1): void {
  const t = c.target;
  if (!t || c.dist <= stopDist) {
    c.ai.moveX = c.ai.moveY = 0;
    return;
  }
  if (c.dist > ring + 2.5 || !c.los) {
    steerTo(c, t.x, t.y, speedMul);
    return;
  }
  // golden-angle slot from the entity id, blended with the current bearing so nobody runs through the target
  const slot = c.e.id * 2.39996;
  const bearing = c.dir + Math.PI;
  const off = Math.sin(slot - bearing) * 0.9;
  const ang = bearing + off;
  steerTo(c, t.x + Math.cos(ang) * ring, t.y + Math.sin(ang) * ring, speedMul);
}

/** True if the enemy could stand `dist` metres ahead in direction (dx, dy). */
function free(c: AiCtx, dx: number, dy: number, dist: number): boolean {
  const e = c.e;
  return !circleBlocked(c.w.layout, e.x + dx * dist, e.y + dy * dist, e.radius, e.flying);
}

/** Retreat from a point. Tries the direct escape first, then ±50° and ±100° around it. Returns false if cornered. */
export function steerAway(c: AiCtx, fromX: number, fromY: number, speedMul = 1): boolean {
  const e = c.e;
  const ai = c.ai;
  let dx = e.x - fromX;
  let dy = e.y - fromY;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 1e-4) {
    dx = Math.cos(e.facing + Math.PI);
    dy = Math.sin(e.facing + Math.PI);
  } else {
    dx /= d;
    dy /= d;
  }
  const b = brainOf(c.ai);
  const side = b ? b.side : 1;
  ai.moveMul = speedMul;
  mark(c);
  if (free(c, dx, dy, 1.4)) {
    ai.moveX = dx;
    ai.moveY = dy;
    return true;
  }
  // cos/sin of 50° and 100°
  for (let k = 0; k < 4; k++) {
    const cs = k < 2 ? 0.643 : -0.174;
    const sn = (k < 2 ? 0.766 : 0.985) * ((k & 1) === 0 ? side : -side);
    const rx = dx * cs - dy * sn;
    const ry = dy * cs + dx * sn;
    if (free(c, rx, ry, 1.4)) {
      ai.moveX = rx;
      ai.moveY = ry;
      return true;
    }
  }
  ai.moveX = ai.moveY = 0;
  return false;
}

/** Circle the target at `radius` metres. The direction (AiState.strafe) flips at walls and now and then. */
export function steerOrbit(c: AiCtx, radius: number, speedMul = 0.7): void {
  const t = c.target;
  const ai = c.ai;
  if (!t) {
    ai.moveX = ai.moveY = 0;
    return;
  }
  if (c.dist > radius + 1.5 || !c.los) {
    // still far away, or behind cover: walk towards the target until it is in sight. Circling without line of sight
    // could go on forever just inside the radius, where nobody can attack
    steerTo(c, t.x, t.y, speedMul < 1 ? Math.min(1, speedMul + 0.2) : speedMul);
    return;
  }
  if (c.w.rng.ai.next() < c.dt * 0.25) ai.strafe = -ai.strafe;
  const cx = Math.cos(c.dir);
  const cy = Math.sin(c.dir);
  // tangent plus a radial correction towards the desired radius
  const err = Math.max(-1, Math.min(1, (c.dist - radius) * 0.6));
  let mx = -cy * ai.strafe + cx * err;
  let my = cx * ai.strafe + cy * err;
  const l = Math.sqrt(mx * mx + my * my) || 1;
  mx /= l;
  my /= l;
  if (!free(c, mx, my, 1.2)) {
    ai.strafe = -ai.strafe;
    mx = cy * -ai.strafe + cx * err;
    my = cx * ai.strafe + cy * err;
    const l2 = Math.sqrt(mx * mx + my * my) || 1;
    mx /= l2;
    my /= l2;
  }
  ai.moveMul = speedMul;
  ai.moveX = mx;
  ai.moveY = my;
  mark(c);
}

/**
 * Minimum distance a ranged enemy insists on. Behind cover the target is no threat: without line of sight the
 * enemy comes closer to find a firing position instead of dithering on the far side of a tree.
 */
export function minGap(c: AiCtx, min: number): number {
  return c.los || min < 3.5 ? min : 3.5;
}

/** Keep between `min` and `max` metres from the target (retreat / approach / strafe). */
export function steerBand(c: AiCtx, min: number, max: number, speedMul = 1): void {
  const t = c.target;
  if (!t) {
    c.ai.moveX = c.ai.moveY = 0;
    return;
  }
  if (c.dist < minGap(c, min)) {
    if (!steerAway(c, t.x, t.y, speedMul)) steerOrbit(c, min, speedMul);
  } else if (c.dist > max || !c.los) steerTo(c, t.x, t.y, speedMul);
  else steerOrbit(c, (min + max) / 2, speedMul * 0.55);
}

const pack: Actor[] = [];
/** Result of the last allyCentroid call. */
export const centroid = { x: 0, y: 0, n: 0 };

/** Centroid of the living allies (enemy team, not the actor itself, not burrowed) within `radius`. */
export function allyCentroid(c: AiCtx, radius: number): number {
  const n = c.w.hash.query(c.e.x, c.e.y, radius, TEAM_ENEMY, pack);
  let sx = 0;
  let sy = 0;
  let k = 0;
  for (let i = 0; i < n; i++) {
    const a = pack[i];
    if (a === c.e || !a.enemyDef || !a.targetable || a.passive) continue;
    sx += a.x;
    sy += a.y;
    k++;
  }
  centroid.n = k;
  if (k > 0) {
    centroid.x = sx / k;
    centroid.y = sy / k;
  }
  return k;
}

/** Seconds a cached pack centroid stays valid. */
const CENTROID_TTL = 0.4;
/**
 * Like allyCentroid, but recomputed at most every 0.4 s per enemy (cached in its brain: goalX / goalY, n[6], n[7]).
 * Falls back to a fresh query for enemies without a library brain.
 */
export function packCentroid(c: AiCtx, radius: number): number {
  const b = brainOf(c.ai);
  if (!b) return allyCentroid(c, radius);
  if (c.w.time >= b.n[7]) {
    b.n[7] = c.w.time + CENTROID_TTL;
    b.n[6] = allyCentroid(c, radius);
    if (b.n[6] > 0) {
      b.goalX = centroid.x;
      b.goalY = centroid.y;
    }
    return b.n[6];
  }
  centroid.n = b.n[6];
  centroid.x = b.goalX;
  centroid.y = b.goalY;
  return b.n[6];
}

/**
 * Hide behind the pack: walk to the point `depth` metres behind the allies' centroid as seen from the target,
 * but never closer than `min` to the target. Without allies the enemy keeps the band [min, max].
 */
export function steerHide(c: AiCtx, min: number, max: number, depth = 3, speedMul = 1): void {
  const t = c.target;
  if (!t) {
    c.ai.moveX = c.ai.moveY = 0;
    return;
  }
  if (c.dist < minGap(c, min)) {
    if (!steerAway(c, t.x, t.y, speedMul)) steerOrbit(c, min, speedMul);
    return;
  }
  if (packCentroid(c, 15) === 0) {
    steerBand(c, min, max, speedMul);
    return;
  }
  let dx = centroid.x - t.x;
  let dy = centroid.y - t.y;
  let d = Math.sqrt(dx * dx + dy * dy);
  if (d < 0.5) {
    dx = c.e.x - t.x;
    dy = c.e.y - t.y;
    d = Math.sqrt(dx * dx + dy * dy) || 1;
  }
  let reach = d + depth;
  if (reach < min + 0.5) reach = min + 0.5;
  if (reach > max + depth) reach = max + depth;
  const gx = t.x + (dx / d) * reach;
  const gy = t.y + (dy / d) * reach;
  const ex = gx - c.e.x;
  const ey = gy - c.e.y;
  if (ex * ex + ey * ey < 1.2) {
    c.ai.moveX = c.ai.moveY = 0;
    return;
  }
  // no straight way to the hiding place (the flow fields only lead to the players): keep the distance band instead
  if (clearPath(c.w, c.e.x, c.e.y, gx, gy, c.e.radius, c.e.flying)) steerTo(c, gx, gy, speedMul);
  else steerBand(c, min, max, speedMul);
}
