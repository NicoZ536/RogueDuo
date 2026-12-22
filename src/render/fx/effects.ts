/**
 * The effect recipes: every id of the grammar in render/api.ts plus the free names of scripts and cutscenes
 * (see resolve.ts), drawn in the engraving style. Each effect has three parts:
 *   shape  one clear sign (star, stroke, shock front, seal) that reads in a tenth of a second
 *   matter bodies of its element (matter.ts)
 *   trace  a mark on the ground that is gone after about a second
 *
 * `scale` of a 'vfx' event is the RADIUS IN METRES for everything that covers ground, and a plain factor for hits.
 */
import { DecalShape } from '../entities/decalShader';
import type { SimEvent } from '../../sim/api';
import type { ElementId } from '../visualIds';
import { Cell } from './atlas';
import type { FxKit } from './kit';
import { FillMode, LinkKind } from './marks';
import { TONES, clouds, fling, scatter, sparks, sprout, trace } from './matter';
import type { Blast } from './matter';
import { Orient } from './particles';
import { resolveFx } from './resolve';
import type { FxMatch, FxRecipe } from './resolve';
import { column, lowDust, rays, rising, shock, star } from './strokes';
import { clampRange, mixHex } from './util';

export type VfxEvent = Extract<SimEvent, { t: 'vfx' }>;

const S = DecalShape;
const PI = Math.PI;
const TAU = PI * 2;

interface Ctx {
  e: VfxEvent;
  m: FxMatch;
  el: ElementId;
  /** Radius in metres. */
  r: number;
  main: number;
  hot: number;
  light: number;
  dur: number;
  b: Blast;
}

/** Radius when an event does not say. */
const DEFAULT_R: Partial<Record<FxRecipe, number>> = {
  hit: 1, explosion: 1.8, nova: 2.4, burst: 1.1, shatter: 1.4, slash: 2.2, ground_crack: 1.6, slam: 2, thrust: 2.6, breath: 3, wave: 2.6, implode: 2, cast: 1, aura: 1.3, spawn: 1, death: 1, heal: 1, shield: 1, levelup: 1.6, pickup: 0.6, teleport: 1, pillar: 1, sign: 1.2, meteor: 1.8, motes: 1.4, bash: 0.8, snap: 1, weak: 0.8, darts: 2,
};

/** The matter a free name asks for on top of its element. */
function extra(k: FxKit, c: Ctx): void {
  const n = k.particles.amount(4 + c.r * 1.6);
  switch (c.m.matter) {
    case 'bone': fling(k, c.b, Cell.Bone, n, 0.15, 0xe8dcc0, 1, 1.6 + c.r, 4, 10, 0.8); break;
    case 'page': fling(k, c.b, Cell.Page, n, 0.16, 0xf0e2c0, 1.1, 1.4 + c.r, 3.4, 2, 1); break;
    case 'cog': fling(k, c.b, Cell.Cog, n, 0.13, 0xd8a24a, 1.1, 1.6 + c.r, 4, 10, 0.8); break;
    case 'link': fling(k, c.b, Cell.Link, n, 0.13, 0xa8a4b0, 1, 1.4 + c.r, 3.4, 10, 0.8); break;
    case 'glass': fling(k, c.b, Cell.Glass, n + 2, 0.14, c.hot, 1.4, 1.8 + c.r, 3.4, 8, 0.8); break;
    case 'petal': fling(k, c.b, Cell.Petal, n + 2, 0.12, c.main, 1.2, 1.2 + c.r, 3, 2, 1); break;
    case 'rock': fling(k, c.b, Cell.Rock, n, 0.16, 0x9a8c78, 0.95, 1.6 + c.r, 4.4, 12, 0.8); break;
    default: break;
  }
}

type Draw = (k: FxKit, c: Ctx) => void;

/** Implosion: things run inwards, then a snap. */
const implode: Draw = (k, c) => {
  scatter(k, 'void', { ...c.b, color: c.main, hot: c.hot });
  const m = k.mark(S.Shock, c.e.x, c.e.y, c.r, c.r * 0.15, 0.42, c.main, 1.5, 0.6);
  m.mode = FillMode.Hold;
  m.fill = 0.35;
  m.hold = 0.7;
  star(k, c.e.x, c.e.y, 0.6, 0.35 + 0.12 * c.r, c.hot, 2, 0.16, true, 0.4);
  k.light(c.e.x, c.e.y, 1, c.light, 1.5, 3 + c.r * 1.5, 0.45);
};

const DRAW: Record<FxRecipe, Draw> = {
  hit(k, c) {
    const f = clampRange(c.e.scale ?? 1, 0.4, 2.2) * c.m.size;
    const { x, y } = c.e;
    const dir = c.e.dir;
    const heavy = f >= 1.4;
    const z = 0.95;
    star(k, x, y, z, 0.36 * f + 0.16, c.el === 'physical' ? 0xffb040 : c.main, 1.8, heavy ? 0.15 : 0.11, !heavy);
    const b: Blast = { ...c.b, z: z - 0.1, r: 0.8 * f, dir: dir ?? 0, half: dir === undefined ? PI : 0.61, rich: 1 };
    sparks(k, b, k.particles.amount(4 + 4 * f, 2), 7 + 3.5 * f, c.el === 'physical' ? 0xffd58a : c.hot, 1.9, 0.15 + 0.06 * f);
    const P = k.particles;
    const n = P.amount(1.5 + 1.5 * f, 1);
    switch (c.el) {
      case 'fire': case 'lava': fling(k, b, Cell.Flame + 1, n, 0.2 * f, c.main, 1.5, 3, 1.6, -1, 0.24); fling(k, b, Cell.Ember, n, 0.05, c.hot, 1.9, 4, 2.6, 6, 0.45); break;
      case 'frost': fling(k, b, Cell.IceChip, n + 1, 0.09 * f, c.main, 1.2, 4.5, 2.6, 10, 0.45); fling(k, b, Cell.IceSplinter, n, 0.14 * f, c.hot, 1.2, 4, 2, 10, 0.4); break;
      case 'lightning': for (let i = 0; i < Math.min(3, n); i++) { const a = b.dir + P.range(-0.9, 0.9); const l = 0.55 * f * P.range(0.7, 1.2); k.marks.link(LinkKind.Bolt, x, y, z, x + Math.cos(a) * l * 1.9, y + Math.sin(a) * l * 1.9, P.range(0.1, 1.3), 0.12, c.main, 1.9, 0.18); } break;
      case 'poison': case 'water': case 'blood': fling(k, b, Cell.Droplet, n + 1, 0.08 * f, c.main, 1.2, 4, 2.6, 10, 0.4); break;
      case 'shadow': case 'void': { const q = P.spawn(Cell.Smoke, x, y, z, 0.3, 0.26 * f, c.main, 1.2); q.frames = 4; q.dark = 0.92; q.bias = 0.3; q.vx = Math.cos(b.dir) * 2; q.vy = Math.sin(b.dir) * 2; q.drag = 4; break; }
      case 'holy': fling(k, b, Cell.LeafGold, n + 2, 0.07 * f, c.main, 1.8, 3.4, 2.6, 2, 0.55); break;
      case 'soul': fling(k, b, Cell.Glint, n + 1, 0.12 * f, c.hot, 1.9, 3.4, 1.6, 0, 0.35); break;
      case 'arcane': fling(k, b, Cell.Glass, n + 1, 0.11 * f, c.main, 1.6, 4, 2, 5, 0.4); break;
      case 'nature': fling(k, b, Cell.Leaf, n + 1, 0.1 * f, c.main, 1.1, 3.6, 2.4, 3, 0.55); break;
      case 'sand': fling(k, b, Cell.RockB, n + 2, 0.05 * f, c.main, 1, 4, 2.2, 9, 0.45); break;
      default: fling(k, b, Cell.RockB, n, 0.05 * f, 0xb8a68c, 1, 3.6, 2.4, 10, 0.45);
    }
  },

  explosion(k, c) {
    trace(k, c.el, c.b);
    rays(k, c.e.x, c.e.y, c.r * 1.12, 0.2, c.hot, 1.7);
    shock(k, c, c.r, 0.42, 1.8);
    scatter(k, c.el, c.b);
    star(k, c.e.x, c.e.y, 0.7, 0.4 + 0.2 * c.r, c.el === 'physical' ? c.hot : c.main, 2, 0.14, false, 0.5);
    sparks(k, c.b, k.particles.amount(4 + c.r * 2), 5 + c.r * 2, c.hot, 2);
    k.light(c.e.x, c.e.y, 1.1, c.light, 2.4, 3 + c.r * 2, 0.4);
  },

  nova(k, c) {
    trace(k, c.el, c.b);
    shock(k, c, c.r, 0.46, 1.9);
    if (!k.lite) shock(k, c, c.r * 0.7, 0.4, 1.1, 0.09);
    scatter(k, c.el, c.b);
    k.light(c.e.x, c.e.y, 1.1, c.light, 1.8, 3 + c.r * 1.8, 0.4);
  },

  burst(k, c) {
    shock(k, c, c.r, 0.32, 1.5);
    scatter(k, c.el, { ...c.b, rich: c.b.rich * 0.75 });
    star(k, c.e.x, c.e.y, 0.6, 0.26 + 0.15 * c.r, c.main, 1.8, 0.12, c.r < 1.4, 0.3);
    if (c.r > 1.5) k.light(c.e.x, c.e.y, 1, c.light, 1.3, 2.5 + c.r * 1.5, 0.3);
  },

  shatter(k, c) {
    const cell = c.el === 'frost' ? Cell.IceSplinter : c.el === 'physical' || c.el === 'sand' ? Cell.Rock : Cell.Glass;
    const n = k.particles.amount(5 + c.r * 3);
    fling(k, c.b, cell, n, 0.13 + 0.03 * c.r, cell === Cell.Rock ? 0xa89880 : c.main, cell === Cell.Rock ? 0.95 : 1.3, 2.4 + c.r * 1.4, 4, 9, 0.7);
    fling(k, c.b, c.el === 'frost' ? Cell.IceChip : Cell.Glass, n, 0.08, c.hot, 1.3, 2 + c.r * 1.8, 3, 9, 0.6);
    const m = k.mark(S.Crack, c.e.x, c.e.y, c.r * 0.7, c.r, 0.9, c.main, 0.9, 0.8);
    m.mode = FillMode.Cool;
    m.grow = 0.15;
    rays(k, c.e.x, c.e.y, c.r, 0.17, c.hot, 1.6);
    if (c.m.element !== 'frost') scatter(k, c.el, { ...c.b, rich: 0.5 });
  },

  slash(k, c) {
    // R = reach; the stroke covers the arc the sim checks (about ±65°)
    const dir = c.e.dir ?? 0;
    const sign = k.particles.rand() > 0.5 ? 1 : -1;
    const big = c.r > 3;
    k.marks.arc(c.e.x, c.e.y, 0.85, dir, big ? 1.35 : 1.12, c.r, Math.min(1.15, c.r * 0.36), c.el === 'physical' ? 0xffb850 : c.main, 1.6, 0.26, sign, sign * 0.3);
    if (c.m.hasElement && c.el !== 'physical') {
      const P = k.particles;
      const n = P.amount(3 + c.r);
      for (let i = 0; i < n; i++) {
        const a = dir - sign * 1.1 + (i / n) * 2.2 * sign;
        const b: Blast = { ...c.b, x: c.e.x + Math.cos(a) * c.r * 0.86, y: c.e.y + Math.sin(a) * c.r * 0.86, z: 0.4, r: 0.4, dir: a, half: 0.5, delay: (i / n) * 0.09, rich: 0.3 };
        if (i % 2 === 0) scatter(k, c.el, b);
        else sparks(k, b, 1, 6, c.hot, 1.8);
      }
    }
  },

  thrust(k, c) {
    const dir = c.e.dir ?? (c.e.x2 !== undefined ? Math.atan2((c.e.y2 ?? c.e.y) - c.e.y, c.e.x2 - c.e.x) : 0);
    const len = c.e.x2 !== undefined ? Math.hypot(c.e.x2 - c.e.x, (c.e.y2 ?? c.e.y) - c.e.y) : c.r;
    const ex = c.e.x + Math.cos(dir) * len;
    const ey = c.e.y + Math.sin(dir) * len;
    k.marks.link(LinkKind.Thrust, c.e.x, c.e.y, 0.9, ex, ey, 0.8, 0.26 + 0.05 * Math.min(3, len), c.el === 'physical' ? 0xffb850 : c.main, 1.8, 0.24);
    const b: Blast = { ...c.b, x: ex, y: ey, z: 0.75, dir, half: 0.45, r: 0.7, rich: 0.6 };
    sparks(k, b, k.particles.amount(4), 8, c.hot, 1.9);
    if (c.el !== 'physical') scatter(k, c.el, { ...b, z: 0.3, delay: 0.05 });
  },

  breath(k, c) {
    const dir = c.e.dir ?? 0;
    const P = k.particles;
    const n = P.amount(7 + c.r * 2);
    const cell = c.el === 'fire' || c.el === 'lava' ? Cell.Flame : c.el === 'poison' || c.el === 'water' ? Cell.Splash : Cell.Smoke;
    const frames = cell === Cell.Splash ? 3 : 4;
    for (let i = 0; i < n; i++) {
      const a = dir + P.range(-0.34, 0.34);
      const life = P.range(0.32, 0.5);
      const v = (c.r / life) * P.range(0.75, 1.05);
      const p = P.spawn(cell, c.e.x + Math.cos(dir) * 0.4, c.e.y + Math.sin(dir) * 0.4, 0.8, life, 0.18, i % 3 ? c.main : c.hot, 1.3);
      p.frames = frames;
      p.orient = cell === Cell.Smoke ? Orient.Face : Orient.Fly;
      p.wide = cell === Cell.Flame ? 0.6 : 1;
      p.s1 = 0.3 + 0.13 * c.r;
      p.vx = Math.cos(a) * v;
      p.vy = Math.sin(a) * v;
      p.vz = -0.6;
      p.drag = 1.2;
      p.delay = (i / n) * 0.16;
      p.alpha = 0.85;
      p.dark = c.el === 'shadow' || c.el === 'void' ? 0.6 : 0;
      p.bias = 0.6;
    }
    scatter(k, c.el, { ...c.b, x: c.e.x + Math.cos(dir) * c.r * 0.6, y: c.e.y + Math.sin(dir) * c.r * 0.6, r: c.r * 0.45, rich: 0.5, dir, half: 0.5, delay: 0.1 });
  },

  wave(k, c) {
    const dir = c.e.dir;
    if (dir === undefined) {
      DRAW.nova(k, c);
      return;
    }
    // a front that runs away from the caster
    k.marks.arc(c.e.x - Math.cos(dir) * 0.3, c.e.y - Math.sin(dir) * 0.3, 0.35, dir, 0.75, c.r, c.r * 0.3, c.main, 1.5, 0.34, 1);
    scatter(k, c.el, { ...c.b, dir, half: 0.7, rich: 0.8 });
  },

  slam(k, c) {
    // weight: the floor breaks, dust rolls away low, stones jump
    const m = k.mark(S.Crack, c.e.x, c.e.y, c.r * 0.75, c.r * 1.02, 1.2, c.m.hasElement && c.el !== 'physical' ? c.main : 0xffb45a, c.el === 'physical' ? 0.22 : 1.3, 0.92);
    m.mode = FillMode.Cool;
    m.grow = 0.12;
    m.hold = 0.6;
    rays(k, c.e.x, c.e.y, c.r * 1.1, 0.16, c.hot, 1.5);
    shock(k, { ...c, main: c.el === 'physical' ? 0xe8d8b8 : c.main }, c.r * 1.05, 0.36, 1.2);
    const P = k.particles;
    lowDust(k, c.e.x, c.e.y, c.r * 0.5, P.amount(6 + c.r * 2.4), c.r * 2.2, 0.19 + 0.05 * c.r, 0, PI);
    fling(k, c.b, Cell.Rock, P.amount(4 + c.r * 1.6), 0.13, 0x9a8c78, 0.95, 1.6 + c.r, 4.6, 13, 0.75);
    if (c.el !== 'physical') scatter(k, c.el, { ...c.b, rich: 0.6 });
    k.light(c.e.x, c.e.y, 0.8, c.light, 1.2, 3 + c.r, 0.25);
  },

  bash(k, c) {
    star(k, c.e.x, c.e.y, 0.95, 0.36, 0xffe4b0, 2, 0.14, false);
    const b: Blast = { ...c.b, z: 0.8, dir: c.e.dir ?? 0, half: c.e.dir === undefined ? PI : 0.9 };
    sparks(k, b, k.particles.amount(7), 7, 0xffd58a, 1.9);
    clouds(k, { ...c.b, r: 0.5 }, 2, 0xb5a68c, 0.85, 0, 0.26, 0.5, 0.35, 0.8);
  },

  pillar(k, c) {
    const m = k.mark(S.Sun, c.e.x, c.e.y, c.r * 0.8, c.r * 1.15, c.dur || 0.7, c.main, 1.2, 0.75);
    m.mode = FillMode.Sweep;
    m.grow = 0.35;
    column(k, c, 0.28 * Math.max(0.6, Math.min(2, c.r)), 4.8, c.dur || 0.5);
    rising(k, c, k.particles.amount(6 + c.r * 3));
    extra(k, c);
    k.light(c.e.x, c.e.y, 1.6, c.light, 1.7, 4 + c.r, 0.5);
  },

  levelup(k, c) {
    const m = k.mark(S.Sun, c.e.x, c.e.y, c.r * 0.4, c.r * 1.2, 1.2, 0xffd58a, 1.6, 0.85);
    m.mode = FillMode.Sweep;
    m.grow = 0.3;
    m.hold = 0.65;
    column(k, { ...c, main: 0xffd58a, hot: 0xfff0c0 }, 0.34, 5.2, 0.65);
    shock(k, { ...c, main: 0xffd58a }, c.r * 1.6, 0.5, 1.6);
    scatter(k, 'holy', { ...c.b, color: 0xffcf70, hot: 0xfff0c0, r: c.r * 1.3, rich: 1.5 });
    rising(k, { ...c, el: 'holy', main: 0xffcf70, hot: 0xfff0c0 }, k.particles.amount(12));
    k.light(c.e.x, c.e.y, 1.6, 0xffd58a, 2.4, 8, 0.8);
  },

  beam(k, c) {
    const x2 = c.e.x2 ?? c.e.x + Math.cos(c.e.dir ?? 0) * 6;
    const y2 = c.e.y2 ?? c.e.y + Math.sin(c.e.dir ?? 0) * 6;
    const w = clampRange((c.e.scale ?? 1) * 0.24, 0.12, 0.8) * c.m.size;
    k.marks.link(LinkKind.Beam, c.e.x, c.e.y, 0.95, x2, y2, 0.85, w, c.main, 1.7, c.dur || 0.24);
    star(k, x2, y2, 0.85, 0.24 + w * 0.6, c.hot, 2, 0.12, false, 0);
    const dir = Math.atan2(y2 - c.e.y, x2 - c.e.x);
    sparks(k, { ...c.b, x: x2, y: y2, z: 0.75, dir: dir + PI, half: 1.2 }, k.particles.amount(3), 5, c.hot, 1.9);
    if (c.el !== 'physical' && c.el !== 'lightning' && !k.lite) scatter(k, c.el, { ...c.b, x: x2, y: y2, r: 0.45, rich: 0.25 });
  },

  chain(k, c) {
    const x2 = c.e.x2 ?? c.e.x;
    const y2 = c.e.y2 ?? c.e.y;
    if (c.el === 'soul' || c.el === 'blood' || c.el === 'shadow') {
      k.marks.link(LinkKind.Cord, c.e.x, c.e.y, 1, x2, y2, 0.95, 0.2, c.main, 1.6, c.dur || 0.4);
    } else {
      k.marks.link(LinkKind.Bolt, c.e.x, c.e.y, 1, x2, y2, 0.95, 0.17, c.main, 2, c.dur || 0.26);
      sparks(k, { ...c.b, x: x2, y: y2, z: 0.8 }, k.particles.amount(4), 5, c.hot, 2);
    }
    star(k, x2, y2, 0.95, 0.3, c.hot, 2, 0.13, false);
  },

  cord(k, c) {
    if (c.e.x2 === undefined) {
      DRAW.motes(k, c);
      return;
    }
    k.marks.link(LinkKind.Cord, c.e.x, c.e.y, 0.95, c.e.x2, c.e.y2 ?? c.e.y, 0.95, 0.19, c.main, 1.5, c.dur || 0.5);
  },

  cast(k, c) {
    // the sign of a caster: small seal under the feet, light gathering towards the hands
    const m = k.mark(c.el === 'holy' ? S.Sun : S.Rune, c.e.x, c.e.y, c.r * 0.7, c.r * 0.98, c.dur || 0.42, c.main, 1.3, 0.55);
    m.mode = c.el === 'holy' ? FillMode.Sweep : FillMode.Hold;
    m.grow = 0.3;
    const P = k.particles;
    const n = P.amount(5);
    for (let i = 0; i < n; i++) {
      const a = P.rand() * TAU;
      const life = P.range(0.18, 0.32);
      const d = c.r * P.range(0.6, 0.95);
      const p = P.spawn(Cell.Glint, c.e.x + Math.cos(a) * d, c.e.y + Math.sin(a) * d, P.range(0.2, 1.4), life, 0.1, i % 2 ? c.main : c.hot, 1.8);
      p.vx = (-Math.cos(a) * d * 0.8) / life;
      p.vy = (-Math.sin(a) * d * 0.8) / life;
      p.vz = 1;
      p.s1 = 0.05;
    }
  },

  aura(k, c) {
    const m = k.mark(c.el === 'holy' ? S.Sun : S.Rune, c.e.x, c.e.y, c.r * 0.6, c.r, c.dur || 0.7, c.main, 1.3, 0.6);
    m.mode = c.el === 'holy' ? FillMode.Sweep : FillMode.Hold;
    m.grow = 0.35;
    shock(k, c, c.r * 1.1, 0.4, 1.2);
    rising(k, c, k.particles.amount(5 + c.r * 2));
  },

  sign(k, c) {
    const m = k.mark(c.el === 'holy' || c.el === 'void' ? S.Sun : S.Rune, c.e.x, c.e.y, c.r * 1.2, c.r, c.dur || 0.9, c.main, 1.5, 0.7);
    m.mode = c.el === 'holy' || c.el === 'void' ? FillMode.Sweep : FillMode.Hold;
    m.grow = 0.25;
    m.hold = 0.7;
    rising(k, c, k.particles.amount(4));
    extra(k, c);
  },

  heal(k, c) {
    const col = c.m.hasElement || c.e.color !== undefined ? c.main : 0x8be05a;
    const hot = c.m.hasElement ? c.hot : 0xe0ffb0;
    const m = k.mark(S.Rune, c.e.x, c.e.y, c.r * 0.55, c.r * 1.05, c.dur || 0.7, col, 1.1, 0.5);
    m.grow = 0.35;
    const P = k.particles;
    const n = P.amount(5 + c.r * 2);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + P.range(-0.4, 0.4);
      const d = c.r * P.range(0.35, 0.75);
      const p = P.spawn(i % 2 ? Cell.Cross : Cell.Leaf, c.e.x + Math.cos(a) * d, c.e.y + Math.sin(a) * d, P.range(0.05, 0.5), P.range(0.55, 0.9), i % 2 ? P.range(0.13, 0.2) : 0.09, i % 3 ? col : hot, 1.4);
      p.vz = P.range(1.3, 2.4);
      p.drag = 0.9;
      p.mirror = 1;
      if (i % 2 === 0) p.spin = 3;
      p.delay = P.rand() * 0.16;
      p.pop = 0.12;
      p.bias = 0.25;
    }
  },

  shield(k, c) {
    const col = c.m.hasElement || c.e.color !== undefined ? c.main : 0x44e6cf;
    const P = k.particles;
    const n = Math.max(3, P.amount(6));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const d = 0.72 * c.r;
      // shield leaves fly in from outside and close around the figure
      const p = P.spawn(Cell.Shield, c.e.x + Math.cos(a) * d * 1.5, c.e.y + Math.sin(a) * d * 1.5, 0.95, 0.5, 0.3 * Math.min(1.6, c.r), col, 1.4);
      p.vx = -Math.cos(a) * d * 3.2 - Math.sin(a) * 1.6;
      p.vy = -Math.sin(a) * d * 3.2 + Math.cos(a) * 1.6;
      p.drag = 6;
      p.wide = 0.35 + 0.5 * Math.abs(Math.sin(a));
      p.mirror = 1;
      p.bias = Math.sin(a) < 0 ? 0.5 : -0.2;
      p.alpha = 0.95;
    }
    const m = k.mark(S.Ring, c.e.x, c.e.y, c.r * 1.2, c.r * 0.85, 0.5, col, 1.2, 0.4);
    m.p1 = 0.9;
    m.fill = 0;
    m.edge = 0.03;
  },

  spawn(k, c) {
    // something steps out of the ink
    const v = k.mark(S.Vortex, c.e.x, c.e.y, c.r * 0.5, c.r * 1.2, c.dur || 0.7, c.main, 1.4, 0.9);
    v.p1 = 0.7;
    v.grow = 0.4;
    clouds(k, { ...c.b, r: c.r * 0.9 }, k.particles.amount(2 + c.r), mixHex(c.main, 0x3a3048, c.el === 'physical' ? 0.7 : 0.45), 1, 0, 0.4, 1.2, 0.6);
    scatter(k, c.el, { ...c.b, rich: 0.6, delay: 0.08 });
    extra(k, c);
  },

  death(k, c) {
    // the body gives up its ink and one soul; (x2, y2) = where the thrown body comes to rest
    const m = k.mark(S.Splat, c.e.x, c.e.y, c.r * 0.5, c.r * 1.05, 0.9, 0x140c20, 0.4, 0.85);
    m.grow = 0.25;
    m.mode = FillMode.Age;
    if (c.el !== 'physical') {
      clouds(k, { ...c.b, r: c.r * 0.7 }, k.particles.amount(1 + c.r), mixHex(c.main, 0x3a3048, 0.45), 1, 0, 0.36, 1.1, 0.55);
      scatter(k, c.el, { ...c.b, rich: 0.7 });
    }
    extra(k, c);
    const P = k.particles;
    const n = Math.max(1, P.amount(c.r));
    for (let i = 0; i < n; i++) {
      const p = P.spawn(Cell.Wisp, (c.e.x2 ?? c.e.x) + P.range(-0.2, 0.2), c.e.y2 ?? c.e.y, 0.5, P.range(0.8, 1.1), 0.22, 0x3fe0ca, 1.4);
      p.orient = Orient.Fly;
      p.wide = -0.5;
      p.frames = 3;
      p.fps = 12;
      p.vz = 1.1;
      p.vx = P.range(-0.5, 0.5);
      p.vy = -0.6;
      p.grav = -2.4;
      p.curl = P.range(-2, 2);
      p.delay = 0.32 + i * 0.07;
    }
  },

  pickup(k, c) {
    star(k, c.e.x, c.e.y, 0.7, 0.24, c.hot, 2, 0.14, true);
    fling(k, { ...c.b, z: 0.4, r: 0.4 }, Cell.LeafGold, k.particles.amount(3), 0.05, c.m.hasElement ? c.main : 0xffcf70, 1.7, 1.4, 2.4, 3, 0.45);
  },

  teleport(k, c) {
    const P = k.particles;
    const t = P.spawn(Cell.Tear, c.e.x, c.e.y, 0.05, 0.34, 0.95 * Math.min(1.8, c.r), c.main, 2);
    t.orient = Orient.Stand;
    t.wide = 0.38;
    t.pop = 0.06;
    t.s1 = t.s0 * 1.15;
    t.bias = 0.3;
    const m = k.mark(S.Shock, c.e.x, c.e.y, c.r * 1.2, c.r * 0.2, 0.32, c.main, 1.5, 0.6);
    m.fill = 0.3;
    fling(k, { ...c.b, r: c.r }, Cell.Glass, P.amount(5), 0.12, c.main, 1.6, 2.6, 3, 4, 0.5);
    sparks(k, { ...c.b, z: 0.8 }, P.amount(4), 5, c.hot, 1.9);
    if (c.el !== 'physical' && c.el !== 'void') scatter(k, c.el, { ...c.b, r: c.r * 0.8, rich: 0.4 });
  },

  ground_crack(k, c) {
    const m = k.mark(S.Crack, c.e.x, c.e.y, c.r * 0.85, c.r, c.dur ? Math.min(1.4, c.dur) : 1.2, c.main, c.m.hasElement && c.el !== 'physical' ? 1.6 : 0.5, 1);
    m.dir = c.e.dir ?? 0;
    m.mode = FillMode.Cool;
    m.grow = 0.12;
    m.hold = 0.6;
    fling(k, c.b, Cell.Rock, k.particles.amount(3 + c.r * 1.5), 0.12, 0x9a8c78, 0.95, 1.2 + c.r, 4, 12, 0.7);
    if (c.el === 'fire' || c.el === 'lava' || c.el === 'frost' || c.el === 'nature') scatter(k, c.el, { ...c.b, rich: 0.6 });
    else clouds(k, c.b, k.particles.amount(1 + c.r), 0xb5a68c, 0.85, 0, 0.3, 0.6, 0.45, 0.8);
  },

  implode,

  meteor(k, c) {
    // the body falls during `dur`; the blast itself comes as its own explosion event
    const P = k.particles;
    const fall = clampRange(c.dur || 0.5, 0.2, 1.2);
    const t = Math.min(0.42, fall);
    const p = P.spawn(c.el === 'frost' ? Cell.IceSplinter : Cell.Comet, c.e.x - 3.2, c.e.y - 2.2, 8.5, t, 0.55 + 0.2 * Math.min(2.5, c.r), c.main, 2);
    p.orient = Orient.Fly;
    p.wide = 0.5;
    p.vx = 3.2 / t;
    p.vy = 2.2 / t;
    p.vz = -8.3 / t;
    p.delay = fall - t;
    p.pop = 0;
    // its shadow draws together on the ground: allies see where it lands
    const g = k.mark(S.Corona, c.e.x, c.e.y, Math.min(2.4, c.r), Math.min(2.4, c.r) * 0.45, fall, c.main, 1.1, 0.5);
    g.grow = 0.9;
    g.hold = 0.9;
    for (let i = 0; i < P.amount(4); i++) {
      const q = P.spawn(Cell.Flame, c.e.x - 3.2 * (1 - i / 5), c.e.y - 2.2 * (1 - i / 5), 8.3 * (1 - i / 5), 0.3, 0.3, c.main, 1.4);
      q.frames = 4;
      q.wide = 0.6;
      q.delay = fall - t + (t * i) / 5;
      if (c.el !== 'fire' && c.el !== 'lava') q.cell = Cell.Smoke;
    }
  },

  snap(k, c) {
    // a chain or rope is cut: a hard bright crack, both halves whip back and their links scatter
    const P = k.particles;
    const { x, y } = c.e;
    const dir = c.e.dir ?? 0;
    const soul = c.el === 'soul' || c.el === 'blood';
    const col = soul ? c.main : 0xffe2a0;
    const f = Math.min(2.2, Math.max(0.9, c.r));
    star(k, x, y, 0.95, 0.42 * f, 0xfff0c8, 2.4, 0.14, false);
    rays(k, x, y, 1.1 * f, 0.16, 0xfff0c8, 1.9);
    for (const side of [0, PI]) {
      const a = dir + side;
      // the loose end curls away
      k.marks.link(LinkKind.Cord, x + Math.cos(a) * 0.25, y + Math.sin(a) * 0.25, 1, x + Math.cos(a + 0.35) * 1.9 * f, y + Math.sin(a + 0.35) * 1.9 * f, 0.35, 0.13, col, 1.4, 0.32);
      const n = P.amount(5 * f, 3);
      for (let i = 0; i < n; i++) {
        const b = a + P.range(-0.5, 0.5);
        const p = P.spawn(i % 3 === 0 ? Cell.LinkHalf : Cell.Link, x + Math.cos(a) * 0.3 * i, y + Math.sin(a) * 0.3 * i, 0.95, P.range(0.55, 0.9), 0.17, soul ? c.main : 0xcfc6b4, 1.15);
        const v = P.range(3.5, 7.5) * (0.6 + 0.4 * f);
        p.vx = Math.cos(b) * v;
        p.vy = Math.sin(b) * v;
        p.vz = P.range(1.5, 4);
        p.grav = 12;
        p.drag = 1;
        p.rot = P.rand() * TAU;
        p.spin = P.range(-16, 16);
        p.rests = true;
        p.mirror = i % 2 ? 1 : -1;
      }
    }
    sparks(k, { ...c.b, z: 0.9, r: 0.6 }, P.amount(8), 8, 0xffe2a0, 2.1);
    k.light(x, y, 1.2, 0xffdca0, 1.8, 5, 0.2);
  },

  weak(k, c) {
    // the blow went into the open side: plate cracks in gold. Much louder than a hit, always on that side
    const P = k.particles;
    const dir = c.e.dir ?? PI / 2;
    const reach = clampRange(c.e.scale ?? 0.7, 0.4, 3.5);
    const x = c.e.x + Math.cos(dir) * reach * 0.9;
    const y = c.e.y + Math.sin(dir) * reach * 0.9;
    const s = 0.5 + 0.22 * Math.min(2.4, reach);
    const p = P.spawn(Cell.CrackStar, x, y, 1, 0.24, s, 0xffc23c, 2);
    p.pop = 0.03;
    p.s1 = s * 1.25;
    p.rot = P.range(-0.4, 0.4);
    p.bias = -0.8;
    const m = k.mark(S.Bracket, c.e.x, c.e.y, reach * 1.5, reach * 1.9, 0.34, 0xffc23c, 1.9, 0.85);
    m.dir = dir;
    m.p1 = 0.85;
    m.grow = 0.3;
    m.hold = 0.4;
    const b: Blast = { ...c.b, x, y, z: 0.95, r: 0.7, dir, half: 0.8, rich: 1, color: 0xffc23c, hot: 0xfff0c0 };
    fling(k, b, Cell.Glass, P.amount(5, 3), 0.15, 0xffd070, 1.7, 5, 3.4, 11, 0.5);
    fling(k, b, Cell.LeafGold, P.amount(5, 2), 0.08, 0xffd070, 1.8, 4, 3, 3, 0.6);
    sparks(k, b, P.amount(7, 3), 10, 0xfff0c0, 2.2);
  },

  darts(k, c) {
    // needles that leave the wall side by side, flat and fast
    const P = k.particles;
    const dir = c.e.dir ?? 0;
    const w = clampRange(c.e.scale ?? 2, 0.6, 5);
    const n = Math.max(3, Math.round(w / 0.42));
    for (let i = 0; i < n; i++) {
      const off = ((i + 0.5) / n - 0.5) * w;
      const v = P.range(19, 25);
      const p = P.spawn(Cell.Arrow, c.e.x - Math.sin(dir) * off, c.e.y + Math.cos(dir) * off, P.range(0.55, 0.85), P.range(0.32, 0.46), 0.42, 0xf0dcb0, 1.35);
      p.orient = Orient.Fly;
      p.wide = 0.2;
      p.vx = Math.cos(dir) * v;
      p.vy = Math.sin(dir) * v;
      p.vz = -0.4;
      p.delay = P.rand() * 0.05;
      p.pop = 0;
      k.marks.link(LinkKind.Thrust, p.x, p.y, 0.7, p.x + Math.cos(dir) * 3.4, p.y + Math.sin(dir) * 3.4, 0.65, 0.045, 0xffe2b0, 1.3, 0.2);
    }
    lowDust(k, c.e.x + Math.cos(dir) * 0.3, c.e.y + Math.sin(dir) * 0.3, w * 0.3, P.amount(4), 3, 0.2, dir, 0.5);
  },

  motes(k, c) {
    // quiet effects of places and cutscenes: a few drawn bits drifting, never a bang
    const P = k.particles;
    const n = P.amount(4 + c.r * 2.4);
    const page = c.m.matter === 'page';
    for (let i = 0; i < n; i++) {
      const a = P.rand() * TAU;
      const d = c.r * Math.sqrt(P.rand());
      const life = P.range(0.8, 1.5);
      let cell: number = Cell.Glint;
      switch (c.el) {
        case 'fire': case 'lava': cell = Cell.Ember; break;
        case 'frost': cell = Cell.IceChip; break;
        case 'holy': cell = i % 2 ? Cell.LeafGold : Cell.LeafGoldB; break;
        case 'soul': cell = Cell.Wisp; break;
        case 'nature': cell = Cell.Leaf; break;
        case 'water': cell = Cell.Bubble; break;
        case 'sand': cell = c.m.matter === 'cog' ? Cell.Cog : Cell.LeafGoldB; break;
        case 'shadow': case 'void': cell = Cell.Petal; break;
        case 'arcane': cell = page ? Cell.Page : Cell.Glyph + (i % 4); break;
        default: break;
      }
      const p = P.spawn(cell, c.e.x + Math.cos(a) * d, c.e.y + Math.sin(a) * d, P.range(0.1, 1.4), life, cell === Cell.Wisp ? 0.17 : cell === Cell.Page ? 0.15 : P.range(0.05, 0.1), i % 2 ? c.main : c.hot, 1.4);
      p.vz = P.range(0.2, 0.9);
      p.vx = P.range(-0.4, 0.4);
      p.vy = P.range(-0.3, 0.3);
      p.curl = P.range(-1.5, 1.5);
      if (cell === Cell.Wisp) {
        p.orient = Orient.Fly;
        p.wide = -0.5;
        p.frames = 3;
        p.fps = 10;
      } else p.spin = P.range(-2, 2);
      p.rot = P.rand() * TAU;
      p.delay = P.rand() * 0.4;
      p.pop = 0.25;
      p.bias = 0.2;
      p.dark = c.el === 'shadow' ? 0.8 : 0;
    }
    if (c.e.scale !== undefined || c.m.hasElement) {
      const m = k.mark(S.Rune, c.e.x, c.e.y, c.r * 0.7, c.r * 0.9, c.dur ? Math.min(1.5, c.dur) : 1, c.main, 0.8, 0.35);
      m.alpha = 0.6;
      m.grow = 0.5;
    }
  },
};

/** Play one 'vfx' event. */
export function playFx(k: FxKit, e: VfxEvent): void {
  const m = resolveFx(typeof e.fx === 'string' ? e.fx : '');
  const tone = TONES[m.element];
  const color = e.color ?? tone.main;
  const base = DEFAULT_R[m.recipe] ?? 1;
  const r = clampRange(e.scale && e.scale > 0 ? e.scale : base * m.size, 0.3, 14);
  const hot = e.color !== undefined ? color : tone.hot;
  const b: Blast = { x: e.x, y: e.y, z: 0, r, rich: m.size > 1.2 ? 1.35 : m.size < 0.8 ? 0.7 : 1, color, hot, dir: e.dir ?? 0, half: PI, delay: 0 };
  DRAW[m.recipe](k, { e, m, el: m.element, r, main: color, hot, light: e.color ?? tone.light, dur: e.dur && e.dur > 0 ? e.dur : 0, b });
}
