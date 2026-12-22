/**
 * Big bodies of the region (wardens, halves of the colossus, brutes) can be pressed into a pocket between a wall and a
 * prop that is too narrow for them to leave. Whoever wants to walk and does not get anywhere for two seconds
 * is set on the nearest free ground on the way to his target.
 */
import { findFreeSpot, teleportActor } from '../../core/collision';
import type { Actor } from '../../core/entities';
import type { World } from '../../core/world';
import { registerWorldStep } from '../../world/steps';
import { FI, centerOf, dist2 } from './util';

const BIG = 0.7;
const CHECK = 0.5;
const STEPS = 4;
interface Track {
  id: number;
  x: number;
  y: number;
  stuck: number;
}
const tracks = new WeakMap<Actor, Track>();

function check(w: World, e: Actor): void {
  const ai = e.ai;
  if (!ai) return;
  let t = tracks.get(e);
  if (!t) tracks.set(e, (t = { id: 0, x: 0, y: 0, stuck: 0 }));
  const goal = w.getAlive(ai.targetId) ?? centerOf(w);
  const size = e.enemyDef?.radius ?? e.radius; // the engine makes a squeezed body smaller for a while
  const wants = ai.state === 0 && ai.moveX * ai.moveX + ai.moveY * ai.moveY > 0.09 && e.cc === 0;
  const moved = t.id !== e.id || dist2(t.x, t.y, e.x, e.y) > 0.09;
  if (moved || t.id !== e.id) t.stuck = 0;
  // walking on the spot next to its victim is no trap
  else if (wants && dist2(goal.x, goal.y, e.x, e.y) > (size + 3) * (size + 3)) t.stuck++;
  t.id = e.id;
  t.x = e.x;
  t.y = e.y;
  if (t.stuck < STEPS) return;
  t.stuck = 0;
  const d = Math.sqrt(dist2(goal.x, goal.y, e.x, e.y)) || 1;
  const step = Math.min(d, size + 1.6);
  const f = findFreeSpot(w, e.x + ((goal.x - e.x) / d) * step, e.y + ((goal.y - e.y) / d) * step, size + 0.1, 5, e.flying);
  w.vfx('burst_shadow', e.x, e.y, 0, e.radius);
  teleportActor(w, e, f.x, f.y);
}
registerWorldStep((w) => {
  if (w.layout.scene !== FI) return;
  if (w.tick % Math.round(CHECK * 60) !== 0) return;
  for (let i = 0; i < w.actors.length; i++) {
    const e = w.actors[i];
    if (e.alive && e.enemyDef && e.enemyDef.radius >= BIG && e.baseSpeed > 0 && !e.passive) check(w, e);
  }
});
