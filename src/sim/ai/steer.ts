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
 */
import { circleBlocked } from '../movement';
import { walkable } from '../core/nav';
import type { AiCtx } from '../enemies/types';
import { Brain, brainOf } from './brain';
import { navField } from './nav';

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
  if (t && t.player && !walkable(c.w.layout, e.x, e.y, x, y, e.flying, e.radius + 0.05)) {
    // the goal is (near) the hunted player: follow the shared flow field
    const gx = x - t.x;
    const gy = y - t.y;
    if (gx * gx + gy * gy < 36) {
      const field = navField(c.w, t.player.index, e.flying);
      if (field && field.direction(e.x, e.y, navDir)) {
        ai.moveX = navDir.x;
        ai.moveY = navDir.y;
        sideStep(c);
        return;
      }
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
  if (!c.los && c.dist > radius) {
    steerTo(c, t.x, t.y, speedMul);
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

/** Keep between `min` and `max` metres from the target (retreat / approach / strafe). */
export function steerBand(c: AiCtx, min: number, max: number, speedMul = 1): void {
  const t = c.target;
  if (!t) {
    c.ai.moveX = c.ai.moveY = 0;
    return;
  }
  if (c.dist < min) {
    if (!steerAway(c, t.x, t.y, speedMul)) steerOrbit(c, min, speedMul);
  } else if (c.dist > max || !c.los) steerTo(c, t.x, t.y, speedMul);
  else steerOrbit(c, (min + max) / 2, speedMul * 0.55);
}
