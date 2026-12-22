/**
 * FxKit: the toolbox every effect recipe draws with. One instance per renderer, reachable as `ctx.fx`.
 *
 *   cards      drawn sprites (one draw call)      ribbons   strokes, beams, tails (one draw call)
 *   particles  pooled moving cards                marks     timed ground signs, arcs, links
 *
 * Immediate-mode visuals (projectiles, zones) push into `cards` / `ribbons` during the entity pass; `update` advances
 * the pools and `commit` uploads everything and starts the next frame.
 */
import type { VisualContext } from '../entities/registries';
import { CardBatch } from './cards';
import { Marks } from './marks';
import type { Mark } from './marks';
import { Particles } from './particles';
import { RibbonBatch } from './ribbons';

export const MAX_CARDS = 640;
export const MAX_PARTICLES = 420;
export const MAX_RIBBON_VERTS = 1400;

export class FxKit {
  readonly cards = new CardBatch(MAX_CARDS, 5);
  readonly ribbons = new RibbonBatch(MAX_RIBBON_VERTS, 4);
  readonly particles = new Particles(MAX_PARTICLES);
  readonly marks = new Marks();
  /** Camera right / up in sim axes (refreshed every frame, used by billboards). */
  readonly right = { x: 1, y: 0, z: 0 };
  readonly up = { x: 0, y: 0, z: 1 };

  constructor(readonly ctx: VisualContext) {}

  /** Few, calm effects: low preset or the "reduce effects" option. */
  get lite(): boolean {
    return this.ctx.reducedEffects || this.ctx.quality.preset === 'low';
  }

  mark(shape: number, x: number, y: number, r0: number, r1: number, dur: number, color: number, glow: number, cover: number): Mark {
    return this.marks.add(shape, x, y, r0, r1, dur, color, glow, cover);
  }

  /** Short light on the figures around an effect. Subject to the pool cap; off with reduced effects. */
  light(x: number, y: number, z: number, color: number, intensity: number, radius: number, dur: number): void {
    if (this.ctx.reducedEffects) return;
    this.ctx.lights.addTransient(x, y, z, color, intensity, radius, dur);
  }

  /** Camera-facing card at a point (rot 0 = drawing upright). */
  face(cell: number, x: number, y: number, z: number, size: number, rot: number, color: number, glow: number, alpha = 1, cover = 1, dark = 0, bias = 0, wide = 1): void {
    const c = Math.cos(rot) * size;
    const s = Math.sin(rot) * size;
    const r = this.right;
    const u = this.up;
    this.cards.push(cell, x, y, z, r.x * s + u.x * c, r.y * s + u.y * c, r.z * s + u.z * c, size * wide, color, glow, alpha, cover, dark, bias);
  }

  update(dt: number): void {
    const e = this.ctx.camera.camera.matrixWorld.elements;
    this.right.x = e[0] as number;
    this.right.y = e[2] as number;
    this.right.z = e[1] as number;
    this.up.x = e[4] as number;
    this.up.y = e[6] as number;
    this.up.z = e[5] as number;
    this.particles.density = Math.max(0.3, Math.min(1.2, this.ctx.quality.particles)) * (this.ctx.reducedEffects ? 0.5 : 1);
    this.marks.update(dt, this.ctx.decals, this.cards, this.ribbons);
    this.particles.update(dt, this.cards, this.right.x, this.right.y, this.right.z, this.up.x, this.up.y, this.up.z);
  }

  commit(time: number): void {
    this.cards.end();
    this.ribbons.end(time);
  }

  clear(): void {
    this.particles.clear();
    this.marks.clear();
  }

  dispose(): void {
    this.cards.dispose();
    this.ribbons.dispose();
  }
}
