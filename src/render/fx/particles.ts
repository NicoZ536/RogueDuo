/**
 * Pooled drawn particles. Fixed budget: the pool never grows; when it is full the oldest particle is recycled, and the
 * number a caller may ask for is scaled by `QualitySettings.particles` and "reduced effects" (see `amount`).
 * Everything is presentation-only and seeded by a counter, never by Math.random.
 */
import type { CardBatch } from './cards';
import { hash01 } from './util';

/** How a particle's card is spanned. */
export const Orient = {
  /** Faces the camera, turned by `rot`. */
  Face: 0,
  /** Long axis follows the velocity (sparks, splinters, drops). */
  Fly: 1,
  /** Stands upright on its spot (flames, wisps, crowns). */
  Stand: 2,
  /** Lies on the ground plane, turned by `rot` (sim angle of its forward axis). */
  Flat: 3,
} as const;

export interface Particle {
  on: boolean;
  t: number;
  /** Seconds before it appears. */
  delay: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  drag: number;
  /** Downward acceleration in m/s² (negative = rises). */
  grav: number;
  /** Half length at birth / at death. */
  s0: number;
  s1: number;
  /** Width relative to the length. */
  wide: number;
  rot: number;
  spin: number;
  orient: number;
  cell: number;
  frames: number;
  /** Plates per second; 0 = spread over the life. */
  fps: number;
  color: number;
  glow: number;
  alpha: number;
  cover: number;
  dark: number;
  bias: number;
  mirror: number;
  /** Seconds to pop to full size. */
  pop: number;
  /** Settle on the floor instead of falling through. */
  rests: boolean;
  /** Turn rate of the flight path (rad/s). */
  curl: number;
  seed: number;
}

function blank(): Particle {
  return { on: false, t: 0, delay: 0, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, drag: 0, grav: 0, s0: 0.1, s1: 0.1, wide: 1, rot: 0, spin: 0, orient: 0, cell: 0, frames: 1, fps: 0, color: 0xffffff, glow: 1, alpha: 1, cover: 1, dark: 0, bias: 0, mirror: 1, pop: 0.05, rests: false, curl: 0, seed: 0 };
}

export class Particles {
  private readonly pool: Particle[] = [];
  private cursor = 0;
  private serial = 0;
  private live = 0;
  /** 0..1.2 density (quality preset × reduced effects). */
  density = 1;

  constructor(readonly capacity: number) {
    for (let i = 0; i < capacity; i++) this.pool.push(blank());
  }

  /** Deterministic random number 0..1 (advances the counter). */
  rand(): number {
    this.serial = (this.serial + 1) % 100000;
    return hash01(this.serial * 1.2345 + 0.71);
  }
  range(a: number, b: number): number {
    return a + (b - a) * this.rand();
  }
  /** Scale a wanted count by the density; at least `min`. Under pressure (pool nearly full) counts are halved. */
  amount(n: number, min = 1): number {
    const load = this.live > this.capacity * 0.75 ? 0.5 : 1;
    return Math.max(min, Math.round(n * this.density * load));
  }

  /** Take a particle with neutral defaults; the caller fills in the rest. */
  spawn(cell: number, x: number, y: number, z: number, life: number, size: number, color: number, glow: number): Particle {
    const p = this.pool[this.cursor] as Particle;
    this.cursor = (this.cursor + 1) % this.capacity;
    p.on = true;
    p.t = 0;
    p.delay = 0;
    p.life = life;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = p.vy = p.vz = 0;
    p.drag = 0;
    p.grav = 0;
    p.s0 = size;
    p.s1 = size;
    p.wide = 1;
    p.rot = 0;
    p.spin = 0;
    p.orient = Orient.Face;
    p.cell = cell;
    p.frames = 1;
    p.fps = 0;
    p.color = color;
    p.glow = glow;
    p.alpha = 1;
    p.cover = 1;
    p.dark = 0;
    p.bias = 0;
    p.mirror = this.rand() > 0.5 ? 1 : -1;
    p.pop = 0.05;
    p.rests = false;
    p.curl = 0;
    p.seed = this.rand();
    return p;
  }

  clear(): void {
    for (const p of this.pool) p.on = false;
    this.live = 0;
  }

  /** `rx, ry, rz` / `ux, uy, uz` = camera right / up vectors in sim axes (for camera-facing cards). */
  update(dt: number, cards: CardBatch, rx: number, ry: number, rz: number, ux: number, uy: number, uz: number): void {
    let live = 0;
    for (let i = 0; i < this.capacity; i++) {
      const p = this.pool[i] as Particle;
      if (!p.on) continue;
      live++;
      if (p.delay > 0) {
        p.delay -= dt;
        continue;
      }
      p.t += dt;
      const u = p.t / p.life;
      if (u >= 1) {
        p.on = false;
        continue;
      }
      if (p.drag > 0) {
        const k = Math.exp(-p.drag * dt);
        p.vx *= k;
        p.vy *= k;
        p.vz *= k;
      }
      if (p.curl !== 0) {
        const c = Math.cos(p.curl * dt);
        const s = Math.sin(p.curl * dt);
        const vx = p.vx * c - p.vy * s;
        p.vy = p.vx * s + p.vy * c;
        p.vx = vx;
      }
      p.vz -= p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rot += p.spin * dt;
      if (p.rests && p.z < 0.06) {
        p.z = 0.06;
        p.vz = p.vz < -1.5 ? -p.vz * 0.3 : 0;
        p.vx *= 0.55;
        p.vy *= 0.55;
        p.spin *= 0.5;
      } else if (p.z < -0.2 && p.vz < 0) {
        p.on = false;
        continue;
      }
      // size: pops in, drifts to s1, closes at the end instead of fading like smoke in a movie
      const grow = p.pop > 0 && p.t < p.pop ? 0.35 + 0.65 * (p.t / p.pop) : 1;
      const close = p.frames > 1 || u < 0.75 ? 1 : 1 - (u - 0.75) * 2.6;
      const size = (p.s0 + (p.s1 - p.s0) * u) * grow * close;
      const alpha = p.alpha * (u > 0.82 ? 1 - (u - 0.82) / 0.18 * 0.7 : 1);
      const f = p.frames > 1 ? Math.min(p.frames - 1, p.fps > 0 ? Math.floor(p.t * p.fps + p.seed * p.frames) % p.frames : Math.floor(u * p.frames)) : 0;
      const w = size * p.wide;
      switch (p.orient) {
        case Orient.Fly: {
          const v = Math.sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz);
          const k = v > 1e-3 ? size / v : 0;
          cards.push(p.cell + f, p.x, p.y, p.z, p.vx * k, p.vy * k, p.vz * k + (k === 0 ? size : 0), w, p.color, p.glow, alpha, p.cover, p.dark, p.bias, p.mirror);
          break;
        }
        case Orient.Stand:
          // the drawing stands on its spot: the pivot is the foot. Leaning back a little shows its full height from above
          cards.push(p.cell + f, p.x, p.y - size * 0.34, p.z + size * 0.92, Math.sin(p.rot) * size, -size * 0.36, size * 0.92, w, p.color, p.glow, alpha, p.cover, p.dark, p.bias, p.mirror);
          break;
        case Orient.Flat:
          cards.push(p.cell + f, p.x, p.y, Math.max(0.05, p.z), Math.cos(p.rot) * size, Math.sin(p.rot) * size, 0, -w, p.color, p.glow, alpha, p.cover, p.dark, p.bias, p.mirror);
          break;
        default: {
          const c = Math.cos(p.rot) * size;
          const s = Math.sin(p.rot) * size;
          cards.push(p.cell + f, p.x, p.y, p.z, rx * s + ux * c, ry * s + uy * c, rz * s + uz * c, w, p.color, p.glow, alpha, p.cover, p.dark, p.bias, p.mirror);
        }
      }
    }
    this.live = live;
  }

  get used(): number {
    return this.live;
  }
}
