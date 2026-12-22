/**
 * What each element is made of. `scatter(kit, element, …)` throws out its matter: tongues of fire, splinters of ice,
 * drops of ink — drawn bodies with a contour, never soft glow. Radii are metres.
 */
import { DecalShape } from '../entities/decalShader';
import type { ElementId } from '../visualIds';
import { Cell } from './atlas';
import type { FxKit } from './kit';
import { FillMode } from './marks';
import { Orient } from './particles';
import type { Particle } from './particles';

export interface Tone {
  /** Main colour and the colour of its brightest bits. */
  main: number;
  hot: number;
  /** Light it throws on figures. */
  light: number;
}

export const TONES: Record<ElementId, Tone> = {
  physical: { main: 0xe6d6b4, hot: 0xffd58a, light: 0xffd9a0 },
  fire: { main: 0xff6420, hot: 0xffc04a, light: 0xff8a3c },
  frost: { main: 0x86d2ff, hot: 0xd8f4ff, light: 0x8fd8ff },
  lightning: { main: 0xffdf4a, hot: 0xfff2b0, light: 0xffe98a },
  poison: { main: 0x93d630, hot: 0xd6ff7a, light: 0x9be04a },
  shadow: { main: 0x8a4ee6, hot: 0xc79aff, light: 0x7a4ad0 },
  holy: { main: 0xffcf70, hot: 0xfff0c0, light: 0xffdf9a },
  soul: { main: 0x3fe0ca, hot: 0xb4fff2, light: 0x44e6cf },
  arcane: { main: 0xd05cff, hot: 0xf4b8ff, light: 0xc060ff },
  nature: { main: 0x62bf4a, hot: 0xc4f07a, light: 0x7fd060 },
  blood: { main: 0xc8202e, hot: 0xff6a58, light: 0xd03038 },
  void: { main: 0x6a34f0, hot: 0xa88cff, light: 0x6a40e0 },
  sand: { main: 0xdcae5c, hot: 0xffe0a0, light: 0xe0b870 },
  water: { main: 0x3fa6e0, hot: 0xb8ecff, light: 0x5ab8e8 },
  lava: { main: 0xff4a10, hot: 0xffb030, light: 0xff6a20 },
};

/** Where and how a body of matter breaks out. */
export interface Blast {
  x: number;
  y: number;
  z: number;
  /** Radius in metres. */
  r: number;
  /** 0.5 sparse … 1 normal … 1.5 rich. */
  rich: number;
  color: number;
  hot: number;
  /** Direction and half angle of the throw; half ≥ π = all around. */
  dir: number;
  half: number;
  /** Extra start delay in seconds. */
  delay: number;
}

const TAU = Math.PI * 2;

/** Size of single bodies grows slower than the blast: big blasts have MORE matter, not giant clip-art. */
const body = (r: number): number => 0.3 + 0.17 * Math.min(3.2, r);
const angle = (k: FxKit, b: Blast): number => (b.half >= Math.PI ? k.particles.rand() * TAU : b.dir + (k.particles.rand() * 2 - 1) * b.half);
const count = (k: FxKit, b: Blast, base: number, perMetre: number): number => k.particles.amount((base + perMetre * Math.min(4.5, b.r)) * b.rich);

/** Something thrown out of the blast on a ballistic path. */
export function fling(k: FxKit, b: Blast, cell: number, n: number, size: number, color: number, glow: number, speed: number, up: number, grav: number, life: number): void {
  const P = k.particles;
  for (let i = 0; i < n; i++) {
    const a = angle(k, b);
    const v = speed * P.range(0.45, 1.1);
    const p = P.spawn(cell, b.x + Math.cos(a) * b.r * 0.12, b.y + Math.sin(a) * b.r * 0.12, b.z + 0.25, life * P.range(0.7, 1.2), size * P.range(0.7, 1.3), color, glow);
    p.vx = Math.cos(a) * v;
    p.vy = Math.sin(a) * v;
    p.vz = up * P.range(0.4, 1.1);
    p.grav = grav;
    p.drag = 1.4;
    p.rot = P.rand() * TAU;
    p.spin = P.range(-9, 9);
    p.delay = b.delay;
    p.bias = 0.2;
  }
}

/** Sparks: needles stretched along their flight. */
export function sparks(k: FxKit, b: Blast, n: number, speed: number, color: number, glow = 1.7, size = 0.17): void {
  const P = k.particles;
  for (let i = 0; i < n; i++) {
    const a = angle(k, b);
    const v = speed * P.range(0.35, 1.1);
    const p = P.spawn(Cell.Needle, b.x, b.y, b.z + 0.1, P.range(0.14, 0.32), size * P.range(0.6, 1.4), color, glow);
    p.orient = Orient.Fly;
    p.wide = 0.24;
    p.vx = Math.cos(a) * v;
    p.vy = Math.sin(a) * v;
    p.vz = P.range(-0.2, 0.55) * speed * 0.55;
    p.drag = 3.4;
    p.grav = 7;
    p.s1 = p.s0 * 0.45;
    p.pop = 0;
    p.delay = b.delay;
    p.cover = 0.9;
  }
}

/** Drawn clouds rolling out and up. */
export function clouds(k: FxKit, b: Blast, n: number, color: number, glow: number, dark: number, size: number, rise: number, life: number, alpha = 0.92): void {
  const P = k.particles;
  for (let i = 0; i < n; i++) {
    const a = angle(k, b);
    const d = b.r * P.range(0.2, 0.75);
    const p = P.spawn(Cell.Smoke, b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, b.z + size * 0.5, life * P.range(0.8, 1.2), size * P.range(0.8, 1.2), color, glow);
    p.frames = 4;
    p.s1 = p.s0 * 1.45;
    p.vx = Math.cos(a) * b.r * 0.7;
    p.vy = Math.sin(a) * b.r * 0.7;
    p.vz = rise;
    p.drag = 2.2;
    p.rot = P.range(-0.5, 0.5);
    p.dark = dark;
    p.alpha = alpha;
    p.cover = 0.9;
    p.delay = b.delay + P.rand() * 0.07;
    p.bias = 0.6 + b.r * 0.5;
  }
}

/** Bodies that stand on the ground and grow out of it: flames, crystals, thorns. */
export function sprout(k: FxKit, b: Blast, cell: number, frames: number, n: number, size: number, wide: number, color: number, glow: number, life: number, lean: number, dark = 0): void {
  const P = k.particles;
  const off = P.rand() * TAU;
  for (let i = 0; i < n; i++) {
    const inner = i % 3 === 0;
    const a = b.half >= Math.PI ? off + (i / n) * TAU + P.range(-0.3, 0.3) : b.dir + (P.rand() * 2 - 1) * b.half;
    const d = b.half >= Math.PI ? b.r * (inner ? P.range(0.08, 0.4) : P.range(0.5, 0.86)) : b.r * (i + 0.6) / n;
    const s = size * (inner ? 1.25 : 0.9) * P.range(0.8, 1.2);
    const p = P.spawn(cell, b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, 0, life * P.range(0.75, 1.2), s, color, glow);
    p.orient = Orient.Stand;
    p.frames = frames;
    p.wide = wide;
    p.rot = Math.cos(a) * lean * (d / Math.max(0.3, b.r));
    p.delay = b.delay + (d / Math.max(0.3, b.r)) * 0.1;
    p.pop = 0.07;
    p.bias = 0.5 + b.r * 0.45;
    p.dark = dark;
    if (frames > 1) p.s1 = s * 1.2;
  }
}

const chip = (p: Particle): void => {
  p.rests = true;
  p.drag = 0.6;
};

type Recipe = (k: FxKit, b: Blast) => void;

const fire: Recipe = (k, b) => {
  const s = body(b.r);
  clouds(k, { ...b, delay: b.delay + 0.12 }, count(k, b, 1, 1.1), 0x5b4550, 0.8, 0.15, s * 0.9, 1.5, 0.55, 0.85);
  sprout(k, b, Cell.Flame, 4, count(k, b, 4, 2.6), s * 1.15, 0.72, b.color, 1.35, 0.42, 0.5);
  fling(k, b, Cell.Ember, count(k, b, 3, 2), 0.05, b.hot, 1.9, 1.6 + b.r * 1.1, 4.2, 4.5, 0.7);
};

const RECIPES: Record<ElementId, Recipe> = {
  fire,
  lava(k, b) {
    const s = body(b.r);
    sprout(k, b, Cell.Splash, 3, count(k, b, 1, 0.8), s * 1.1, 1.1, b.color, 1.3, 0.42, 0.3);
    sprout(k, b, Cell.Flame, 4, count(k, b, 2, 1.3), s, 0.72, b.color, 1.35, 0.4, 0.4);
    const P = k.particles;
    const n = count(k, b, 3, 1.6);
    for (let i = 0; i < n; i++) {
      const a = angle(k, b);
      const v = (1.4 + b.r) * P.range(0.5, 1.2);
      const p = P.spawn(Cell.Droplet, b.x, b.y, 0.3, P.range(0.5, 0.85), P.range(0.1, 0.17), i % 2 ? b.color : b.hot, 1.5);
      p.orient = Orient.Fly;
      p.wide = 0.62;
      p.mirror = 1;
      p.vx = Math.cos(a) * v;
      p.vy = Math.sin(a) * v;
      p.vz = P.range(3, 5.5);
      p.grav = 11;
      p.delay = b.delay;
    }
  },
  frost(k, b) {
    const s = body(b.r);
    clouds(k, b, count(k, b, 1, 0.8), 0xd6efff, 0.85, 0, s * 0.75, 0.3, 0.6, 0.6);
    sprout(k, b, Cell.IceSplinter, 1, count(k, b, 5, 2.4), s * 0.95, 0.42, b.color, 1.15, 0.72, 0.85);
    const P = k.particles;
    const n = count(k, b, 4, 1.8);
    for (let i = 0; i < n; i++) {
      const a = angle(k, b);
      const v = (1.8 + b.r) * P.range(0.5, 1.1);
      const p = P.spawn(i % 3 ? Cell.IceChip : Cell.IceSplinter, b.x, b.y, 0.4, P.range(0.5, 0.9), P.range(0.06, 0.13), i % 2 ? b.hot : b.color, 1.2);
      p.vx = Math.cos(a) * v;
      p.vy = Math.sin(a) * v;
      p.vz = P.range(1.5, 4);
      p.grav = 10;
      p.rot = P.rand() * TAU;
      p.spin = P.range(-10, 10);
      p.delay = b.delay;
      chip(p);
    }
  },
  lightning(k, b) {
    const P = k.particles;
    const n = count(k, b, 3, 1.2);
    const off = P.rand() * TAU;
    for (let i = 0; i < n; i++) {
      const a = b.half >= Math.PI ? off + (i / n) * TAU + P.range(-0.4, 0.4) : angle(k, b);
      const l = b.r * P.range(0.36, 0.52);
      const p = P.spawn(Cell.Bolt, b.x + Math.cos(a) * l, b.y + Math.sin(a) * l, 0.12, P.range(0.16, 0.3), l, i % 2 ? b.hot : b.color, 1.9);
      p.orient = Orient.Flat;
      p.rot = a;
      p.frames = 4;
      p.fps = 18;
      p.wide = Math.min(0.55, 0.42 / l + 0.12);
      p.pop = 0.03;
      p.delay = b.delay + P.rand() * 0.06;
      p.bias = 0.05;
    }
    // one standing discharge
    const p = P.spawn(Cell.Bolt, b.x, b.y, 0, 0.22, 0.8 + 0.25 * b.r, b.hot, 2);
    p.orient = Orient.Stand;
    p.frames = 4;
    p.fps = 18;
    p.wide = 0.34;
    p.bias = 0.8;
    p.delay = b.delay;
    sparks(k, b, count(k, b, 3, 1.5), 3 + b.r * 1.6, b.hot, 2, 0.14);
  },
  poison(k, b) {
    const s = body(b.r);
    clouds(k, b, count(k, b, 1, 1), 0x8aa83c, 0.8, 0.1, s * 0.8, 0.6, 0.75, 0.75);
    sprout(k, b, Cell.Splash, 3, count(k, b, 2, 0.8), s, 1.1, b.color, 1.1, 0.4, 0.3);
    const P = k.particles;
    const n = count(k, b, 3, 1.7);
    for (let i = 0; i < n; i++) {
      const a = angle(k, b);
      const d = b.r * P.range(0.1, 0.85);
      const p = P.spawn(Cell.Bubble, b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, 0.1, P.range(0.5, 1), P.range(0.06, 0.14), i % 3 ? b.color : b.hot, 1.1);
      p.vz = P.range(0.7, 1.7);
      p.drag = 0.6;
      p.pop = 0.2;
      p.delay = b.delay + P.rand() * 0.2;
      p.bias = 0.3;
    }
  },
  shadow(k, b) {
    // black fire: tongues of ink with violet hearts, thin smoke, torn petals
    const s = body(b.r);
    sprout(k, b, Cell.Flame, 4, count(k, b, 4, 2.4), s * 1.1, 0.75, b.color, 1.5, 0.46, 0.7, 0.8);
    clouds(k, { ...b, delay: b.delay + 0.1 }, count(k, b, 1, 0.8), 0x4a3270, 0.9, 0, s, 1.2, 0.6, 0.85);
    fling(k, b, Cell.Petal, count(k, b, 2, 1.2), 0.11, b.color, 1.4, 1.6 + b.r, 2.6, 1.5, 0.75);
    sparks(k, b, count(k, b, 2, 1), 3 + b.r, b.hot, 1.6);
  },
  void(k, b) {
    // everything is dragged INTO the tear, then it snaps shut
    const P = k.particles;
    const n = count(k, b, 6, 3);
    for (let i = 0; i < n; i++) {
      const a = P.rand() * TAU;
      const d = b.r * P.range(0.6, 1);
      const life = P.range(0.26, 0.46);
      const p = P.spawn(i % 3 === 0 ? Cell.Glass : Cell.IceChip, b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, P.range(0.1, 1), life, P.range(0.08, 0.17), i % 2 ? b.color : b.hot, 1.5);
      p.vx = (-Math.cos(a) * d) / life;
      p.vy = (-Math.sin(a) * d) / life;
      p.vz = 0.5;
      p.curl = 1.6;
      p.rot = P.rand() * TAU;
      p.spin = P.range(-12, 12);
      p.s1 = p.s0 * 0.4;
      p.dark = i % 2 ? 0.9 : 0;
      p.delay = b.delay;
      p.bias = 0.3;
    }
    const t = P.spawn(Cell.Tear, b.x, b.y, 0.1, 0.5, 0.55 + 0.22 * Math.min(3, b.r), b.color, 1.9);
    t.orient = Orient.Stand;
    t.wide = 0.45;
    t.pop = 0.1;
    t.bias = 0.7;
    t.delay = b.delay;
    k.mark(DecalShape.Vortex, b.x, b.y, b.r, b.r * 0.8, 0.6, b.color, 1.4, 0.8).p1 = 0.6;
  },
  holy(k, b) {
    const P = k.particles;
    const n = count(k, b, 6, 3);
    for (let i = 0; i < n; i++) {
      const a = angle(k, b);
      const v = (0.8 + b.r * 0.9) * P.range(0.4, 1.2);
      const feather = i % 5 === 4;
      const p = P.spawn(feather ? Cell.Feather : i % 2 ? Cell.LeafGold : Cell.LeafGoldB, b.x, b.y, 0.5, P.range(0.7, 1.25), feather ? 0.2 : P.range(0.05, 0.1), i % 3 ? b.color : b.hot, feather ? 1.1 : 1.7);
      p.vx = Math.cos(a) * v;
      p.vy = Math.sin(a) * v;
      p.vz = P.range(2, 4.4);
      p.drag = 2.6;
      p.grav = 1.6;
      p.curl = P.range(-1.5, 1.5);
      p.rot = P.rand() * TAU;
      p.spin = P.range(-5, 5);
      p.delay = b.delay;
      p.bias = 0.2;
    }
  },
  soul(k, b) {
    const P = k.particles;
    const n = count(k, b, 3, 1.7);
    const off = P.rand() * TAU;
    for (let i = 0; i < n; i++) {
      const a = b.half >= Math.PI ? off + (i / n) * TAU : angle(k, b);
      const v = (1 + b.r * 1.5) * P.range(0.6, 1.1);
      const p = P.spawn(Cell.Wisp, b.x + Math.cos(a) * 0.2, b.y + Math.sin(a) * 0.2, 0.5, P.range(0.5, 0.85), P.range(0.17, 0.27), i % 3 ? b.color : b.hot, 1.5);
      // the bead leads, the tail follows: the drawing points backwards
      p.orient = Orient.Fly;
      p.wide = -0.5;
      p.frames = 3;
      p.fps = 12;
      p.vx = Math.cos(a) * v;
      p.vy = Math.sin(a) * v;
      p.vz = P.range(0.6, 2);
      p.drag = 1.8;
      p.grav = -1.6;
      p.curl = 2.4;
      p.delay = b.delay;
      p.bias = 0.2;
    }
    fling(k, b, Cell.Glint, count(k, b, 2, 1), 0.09, b.hot, 1.8, 1.5 + b.r, 2.5, 0.5, 0.6);
  },
  arcane(k, b) {
    const P = k.particles;
    const n = count(k, b, 2, 0.8);
    for (let i = 0; i < n; i++) {
      const a = angle(k, b);
      const d = b.r * P.range(0.25, 0.7);
      const p = P.spawn(Cell.Glyph + (i % 4), b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, P.range(0.4, 0.9), P.range(0.4, 0.65), P.range(0.17, 0.25), i % 2 ? b.color : b.hot, 1.6);
      p.vz = 1.4;
      p.drag = 1.5;
      p.wide = 0.8;
      p.mirror = 1;
      p.rot = P.range(-0.3, 0.3);
      p.delay = b.delay + P.rand() * 0.06;
      p.bias = 0.2;
    }
    fling(k, b, Cell.Glass, count(k, b, 4, 2), 0.11, b.color, 1.5, 2 + b.r * 1.3, 2.4, 3, 0.55);
    sparks(k, b, count(k, b, 2, 1), 3 + b.r, b.hot, 1.7);
  },
  nature(k, b) {
    const s = body(b.r);
    sprout(k, b, Cell.Thorn, 1, count(k, b, 3, 1.6), s * 0.95, 0.55, 0x7a8f4a, 1, 0.62, 0.9);
    const P = k.particles;
    const n = count(k, b, 5, 2.4);
    for (let i = 0; i < n; i++) {
      const a = angle(k, b);
      const v = (1.2 + b.r) * P.range(0.4, 1.2);
      const p = P.spawn(Cell.Leaf, b.x, b.y, 0.4, P.range(0.6, 1.1), P.range(0.08, 0.15), i % 3 ? b.color : b.hot, 1.1);
      p.vx = Math.cos(a) * v;
      p.vy = Math.sin(a) * v;
      p.vz = P.range(1.5, 3.6);
      p.drag = 2.2;
      p.grav = 2.4;
      p.curl = P.range(-3, 3);
      p.wide = 0.6;
      p.rot = P.rand() * TAU;
      p.spin = P.range(-7, 7);
      p.delay = b.delay;
      p.bias = 0.2;
    }
  },
  blood(k, b) {
    const P = k.particles;
    const n = count(k, b, 5, 2.4);
    for (let i = 0; i < n; i++) {
      const a = angle(k, b);
      const v = (1.6 + b.r * 1.2) * P.range(0.4, 1.2);
      const p = P.spawn(Cell.Droplet, b.x, b.y, b.z + 0.5, P.range(0.35, 0.65), P.range(0.07, 0.15), i % 4 ? b.color : b.hot, 1.1);
      p.orient = Orient.Fly;
      p.wide = 0.5;
      p.vx = Math.cos(a) * v;
      p.vy = Math.sin(a) * v;
      p.vz = P.range(0.8, 3.2);
      p.grav = 10;
      p.delay = b.delay;
    }
    const m = k.mark(DecalShape.Splat, b.x, b.y, b.r * 0.4, b.r * 0.75, 1, 0x7a0f1c, 0.7, 0.85);
    m.grow = 0.2;
    m.hold = 0.6;
    m.fill = 0.1;
  },
  sand(k, b) {
    const s = body(b.r);
    clouds(k, b, count(k, b, 2, 1.4), b.color, 0.85, 0, s * 0.85, 0.5, 0.65, 0.85);
    const P = k.particles;
    const n = count(k, b, 2, 1);
    for (let i = 0; i < n; i++) {
      const a = P.rand() * TAU;
      const d = b.r * 0.6;
      const p = P.spawn(Cell.Swirl, b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, P.range(0.3, 0.9), P.range(0.35, 0.55), P.range(0.3, 0.5), b.hot, 1.1);
      p.vx = -Math.sin(a) * 3;
      p.vy = Math.cos(a) * 3;
      p.curl = 3;
      p.rot = -Math.PI / 2 + Math.PI / 2;
      p.mirror = -Math.sin(a) > 0 ? 1 : -1;
      p.delay = b.delay;
      p.bias = 0.3;
    }
    fling(k, b, Cell.RockB, count(k, b, 3, 1.5), 0.05, b.hot, 1, 1.6 + b.r, 3.4, 9, 0.6);
  },
  water(k, b) {
    const s = body(b.r);
    sprout(k, b, Cell.Splash, 3, count(k, b, 3, 1.2), s * 1.05, 1.1, b.color, 1.15, 0.42, 0.35);
    const P = k.particles;
    const n = count(k, b, 4, 2);
    for (let i = 0; i < n; i++) {
      const a = angle(k, b);
      const v = (1.2 + b.r) * P.range(0.5, 1.2);
      const p = P.spawn(Cell.Droplet, b.x, b.y, 0.3, P.range(0.45, 0.75), P.range(0.06, 0.12), i % 2 ? b.hot : b.color, 1.2);
      p.orient = Orient.Fly;
      p.wide = 0.55;
      p.vx = Math.cos(a) * v;
      p.vy = Math.sin(a) * v;
      p.vz = P.range(2.4, 4.6);
      p.grav = 10;
      p.delay = b.delay;
    }
    for (let i = 0; i < 2; i++) {
      const m = k.mark(DecalShape.Ring, b.x, b.y, b.r * 0.2, b.r * (0.8 + 0.25 * i), 0.7, b.hot, 0.8, 0.3);
      m.delay = b.delay + i * 0.14;
      m.p1 = 0.94;
      m.fill = 0;
      m.hold = 0.2;
      m.edge = 0.02;
    }
  },
  physical(k, b) {
    const s = body(b.r);
    clouds(k, b, count(k, b, 2, 1.8), 0xc2b194, 0.9, 0, s * 0.8, 0.5, 0.55, 0.9);
    const P = k.particles;
    const n = count(k, b, 3, 1.8);
    for (let i = 0; i < n; i++) {
      const a = angle(k, b);
      const v = (1.6 + b.r) * P.range(0.5, 1.2);
      const p = P.spawn(i % 2 ? Cell.Rock : Cell.RockB, b.x, b.y, 0.25, P.range(0.5, 0.85), P.range(0.06, 0.14), 0x9a8c78, 0.95);
      p.vx = Math.cos(a) * v;
      p.vy = Math.sin(a) * v;
      p.vz = P.range(2, 4.6);
      p.grav = 12;
      p.rot = P.rand() * TAU;
      p.spin = P.range(-12, 12);
      p.delay = b.delay;
      chip(p);
    }
    sparks(k, b, count(k, b, 3, 1), 3.5 + b.r, b.hot, 1.7);
  },
};

export function scatter(k: FxKit, el: ElementId, b: Blast): void {
  RECIPES[el](k, b);
}

/** The trace an element leaves on the ground (at most 1.2 s). */
export function trace(k: FxKit, el: ElementId, b: Blast): void {
  const S = DecalShape;
  let m;
  switch (el) {
    case 'frost':
      m = k.mark(S.Crack, b.x, b.y, b.r * 0.6, b.r * 0.95, 1.1, b.color, 1, 0.8);
      m.mode = FillMode.Cool;
      m.grow = 0.2;
      break;
    case 'poison':
    case 'blood':
    case 'water':
      m = k.mark(S.Pool, b.x, b.y, b.r * 0.3, b.r * 0.72, 1, b.color, 0.8, 0.7);
      m.grow = 0.3;
      m.p1 = 0.6;
      break;
    case 'holy':
    case 'soul':
      m = k.mark(S.Sun, b.x, b.y, b.r * 0.55, b.r * 0.85, 0.75, b.color, 1.1, 0.75);
      m.grow = 0.35;
      m.mode = FillMode.Sweep;
      break;
    case 'arcane':
      m = k.mark(S.Rune, b.x, b.y, b.r * 0.5, b.r * 0.8, 0.7, b.color, 1.3, 0.6);
      m.grow = 0.3;
      break;
    case 'nature':
    case 'sand':
      m = k.mark(S.Crack, b.x, b.y, b.r * 0.5, b.r * 0.85, 1, b.color, 0.4, 0.8);
      m.mode = FillMode.Cool;
      m.grow = 0.2;
      break;
    default:
      m = k.mark(S.Scorch, b.x, b.y, b.r * 0.8, b.r * 0.95, 1.2, b.color, 1.6, 0.85);
      m.mode = FillMode.Age;
      m.grow = 0.1;
  }
  m.hold = 0.5;
  m.delay = b.delay;
}
