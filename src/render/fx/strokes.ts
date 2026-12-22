/**
 * Strokes shared by all effects: shock front, rays, the star of a blow, a shaft of light, rising bits, low dust.
 */
import { DecalShape } from '../entities/decalShader';
import type { ElementId } from '../visualIds';
import { Cell } from './atlas';
import type { FxKit } from './kit';
import { FillMode } from './marks';
import { Orient } from './particles';

const S = DecalShape;
const PI = Math.PI;
const TAU = PI * 2;

/** Where and in which colours an effect happens. */
export interface Spot {
  e: { x: number; y: number };
  el: ElementId;
  /** Radius in metres. */
  r: number;
  main: number;
  hot: number;
}

export function shock(k: FxKit, c: Spot, r: number, dur: number, glow = 1.6, delay = 0): void {
  const m = k.mark(S.Shock, c.e.x, c.e.y, r * 0.3, r, dur, c.main, glow, 0.7);
  m.mode = FillMode.Age;
  m.delay = delay;
  m.hold = 0.5;
  m.grow = 0.85;
}
export function rays(k: FxKit, x: number, y: number, r: number, dur: number, color: number, glow: number): void {
  const m = k.mark(S.Rays, x, y, r * 0.8, r, dur, color, glow, 0.5);
  m.mode = FillMode.Age;
  m.p1 = 0.2;
  m.hold = 0.6;
}
/** The hard white star of a blow, facing the camera. */
export function star(k: FxKit, x: number, y: number, z: number, size: number, color: number, glow: number, dur: number, thin: boolean, bias = -0.4): void {
  const P = k.particles;
  const p = P.spawn(thin ? Cell.StarThin : Cell.Star, x, y, z, dur, size, color, glow);
  p.rot = P.range(-0.6, 0.6);
  p.s1 = size * 0.55;
  p.pop = 0.035;
  p.bias = bias;
}
/** Upright shaft of light between two ink lines. */
export function column(k: FxKit, c: Spot, half: number, height: number, dur: number): void {
  const P = k.particles;
  const p = P.spawn(Cell.Needle, c.e.x, c.e.y, 0, dur, height * 0.5, c.main, 1.05);
  p.orient = Orient.Stand;
  p.wide = half / (height * 0.5);
  p.s1 = height * 0.62;
  p.pop = 0.08;
  p.cover = 0.55;
  p.alpha = 0.9;
  p.bias = 0.5;
}
/** Bits of the element carried upwards around a figure. */
export function rising(k: FxKit, c: Spot, n: number): void {
  const P = k.particles;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + P.range(-0.3, 0.3);
    const d = c.r * P.range(0.45, 0.95);
    let cell: number = Cell.Glint;
    let size = 0.11;
    switch (c.el) {
      case 'fire': case 'lava': cell = Cell.Ember; size = 0.06; break;
      case 'frost': cell = Cell.IceChip; size = 0.09; break;
      case 'soul': cell = Cell.Wisp; size = 0.18; break;
      case 'nature': cell = Cell.Leaf; break;
      case 'arcane': cell = Cell.Glyph + (i % 4); size = 0.14; break;
      case 'blood': case 'poison': cell = Cell.Bubble; size = 0.08; break;
      case 'shadow': case 'void': cell = Cell.Petal; break;
      case 'physical': case 'holy': cell = i % 2 ? Cell.LeafGold : Cell.LeafGoldB; size = 0.08; break;
      default: break;
    }
    const p = P.spawn(cell, c.e.x + Math.cos(a) * d, c.e.y + Math.sin(a) * d, P.range(0, 0.5), P.range(0.45, 0.85), size * P.range(0.75, 1.25), i % 2 ? c.main : c.hot, 1.6);
    p.vz = P.range(1.6, 3.4);
    p.vx = -Math.sin(a) * 1.2;
    p.vy = Math.cos(a) * 1.2;
    p.curl = 2;
    p.drag = 0.8;
    p.delay = P.rand() * 0.15;
    p.bias = Math.sin(a) < 0 ? 0.4 : 0;
    p.dark = c.el === 'shadow' ? 0.8 : 0;
    if (cell === Cell.Wisp) {
      p.orient = Orient.Fly;
      p.wide = -0.5;
      p.frames = 3;
      p.fps = 12;
    } else p.spin = P.range(-4, 4);
  }
}

/** Dust rolling away low over the floor. */
export function lowDust(k: FxKit, x: number, y: number, d: number, n: number, speed: number, size: number, dir: number, half: number): void {
  const P = k.particles;
  const off = P.rand() * TAU;
  for (let i = 0; i < n; i++) {
    const a = half >= PI ? off + (i / n) * TAU : dir + P.range(-half, half);
    const p = P.spawn(Cell.Smoke, x + Math.cos(a) * d * P.range(0.6, 1.3), y + Math.sin(a) * d * P.range(0.6, 1.3), size * 0.7, P.range(0.26, 0.5), size * P.range(0.55, 1.35), 0xc9b999, 0.95);
    p.frames = 4;
    p.vx = Math.cos(a) * speed;
    p.vy = Math.sin(a) * speed;
    p.vz = 0.35;
    p.drag = 4.5;
    p.rot = P.range(-0.6, 0.6);
    p.s1 = p.s0 * 1.5;
    p.alpha = 0.9;
    p.cover = 0.85;
    p.bias = 0.5;
  }
}
