/**
 * World steps: per-tick code of a region that belongs to no single entity (lanterns, waiting queues, zone tags).
 * Runs once per tick after the hazards and tiles, in registration order. A step has to leave early when the
 * current room has nothing to do with it.
 */
import type { World } from '../core/world';

export type WorldStep = (w: World, dt: number) => void;
const steps: WorldStep[] = [];
export function registerWorldStep(fn: WorldStep): void {
  if (!steps.includes(fn)) steps.push(fn);
}
export function stepWorldSteps(w: World, dt: number): void {
  for (let i = 0; i < steps.length; i++) steps[i](w, dt);
}
