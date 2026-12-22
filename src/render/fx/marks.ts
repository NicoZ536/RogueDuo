/**
 * Pooled, short-lived drawings of the effect layer that are not particles:
 *   Marks  timed ground signs (shock fronts, scorch, cracks, seals) drawn through the shared DecalBatch
 *   Arcs   sword strokes: a brush ribbon swept around a point
 *   Links  beams, bolts and cords between two points
 * Fixed pools, the oldest entry is recycled.
 */
import { DecalShape } from '../entities/decalShader';
import type { DecalBatch } from '../entities/batches';
import { Cell } from './atlas';
import type { CardBatch } from './cards';
import { RibbonStyle } from './ribbons';
import type { RibbonBatch } from './ribbons';
import { easeOut3, hash01 } from './util';

/** How the shader's progress value follows the age of a mark. */
export const FillMode = { Hold: 0, Age: 1, Sweep: 2, Cool: 3 } as const;

export interface Mark {
  on: boolean;
  shape: number;
  x: number;
  y: number;
  z: number;
  dir: number;
  color: number;
  glow: number;
  alpha: number;
  cover: number;
  t: number;
  delay: number;
  dur: number;
  r0: number;
  r1: number;
  /** Share of the life in which it grows from r0 to r1. */
  grow: number;
  /** Share of the life after which it fades. */
  hold: number;
  p1: number;
  edge: number;
  fill: number;
  mode: number;
  spin: number;
  seed: number;
}

interface Arc {
  on: boolean;
  x: number;
  y: number;
  z: number;
  dir: number;
  half: number;
  r: number;
  width: number;
  /** +1 sweeps counter-clockwise (sim angle), -1 clockwise. */
  sign: number;
  /** Height difference between start and end (diagonal cuts). */
  tilt: number;
  color: number;
  glow: number;
  t: number;
  dur: number;
  seed: number;
}

export const LinkKind = { Beam: 0, Bolt: 1, Cord: 2, Thrust: 3 } as const;

interface Link {
  on: boolean;
  kind: number;
  x1: number;
  y1: number;
  z1: number;
  x2: number;
  y2: number;
  z2: number;
  half: number;
  color: number;
  glow: number;
  t: number;
  dur: number;
  seed: number;
}

const MAX_MARKS = 84;
const MAX_ARCS = 16;
const MAX_LINKS = 24;
const ARC_STEPS = 14;

export class Marks {
  private readonly marks: Mark[] = [];
  private readonly arcs: Arc[] = [];
  private readonly links: Link[] = [];
  private mc = 0;
  private ac = 0;
  private lc = 0;
  private serial = 0;
  private live = 0;

  constructor() {
    for (let i = 0; i < MAX_MARKS; i++) {
      this.marks.push({ on: false, shape: 0, x: 0, y: 0, z: 0, dir: 0, color: 0, glow: 1, alpha: 1, cover: 0.5, t: 0, delay: 0, dur: 1, r0: 0, r1: 1, grow: 1, hold: 0.5, p1: 0, edge: 0.05, fill: 1, mode: 0, spin: 0, seed: 0 });
    }
    for (let i = 0; i < MAX_ARCS; i++) this.arcs.push({ on: false, x: 0, y: 0, z: 0, dir: 0, half: 1, r: 1, width: 0.5, sign: 1, tilt: 0, color: 0, glow: 1, t: 0, dur: 1, seed: 0 });
    for (let i = 0; i < MAX_LINKS; i++) this.links.push({ on: false, kind: 0, x1: 0, y1: 0, z1: 0, x2: 0, y2: 0, z2: 0, half: 0.1, color: 0, glow: 1, t: 0, dur: 1, seed: 0 });
  }

  /** Take a mark with sensible defaults; tweak the returned object. */
  add(shape: number, x: number, y: number, r0: number, r1: number, dur: number, color: number, glow: number, cover: number): Mark {
    const m = this.marks[this.mc] as Mark;
    this.mc = (this.mc + 1) % MAX_MARKS;
    this.serial = (this.serial + 1) % 9973;
    m.on = true;
    m.shape = shape;
    m.x = x;
    m.y = y;
    m.z = 0.03 + (this.serial % 7) * 0.002;
    m.dir = 0;
    m.color = color;
    m.glow = glow;
    m.alpha = 1;
    m.cover = cover;
    m.t = 0;
    m.delay = 0;
    m.dur = Math.max(0.05, dur);
    m.r0 = r0;
    m.r1 = r1;
    m.grow = 1;
    m.hold = 0.45;
    m.p1 = 0;
    m.edge = 0.05;
    m.fill = 1;
    m.mode = FillMode.Hold;
    m.spin = 0;
    m.seed = this.serial * 0.618 + 0.37;
    return m;
  }

  arc(x: number, y: number, z: number, dir: number, half: number, r: number, width: number, color: number, glow: number, dur: number, sign: number, tilt = 0): void {
    const a = this.arcs[this.ac] as Arc;
    this.ac = (this.ac + 1) % MAX_ARCS;
    a.on = true;
    a.x = x;
    a.y = y;
    a.z = z;
    a.dir = dir;
    a.half = half;
    a.r = r;
    a.width = width;
    a.color = color;
    a.glow = glow;
    a.t = 0;
    a.dur = Math.max(0.08, dur);
    a.sign = sign;
    a.tilt = tilt;
    a.seed = hash01(++this.serial);
  }

  link(kind: number, x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, half: number, color: number, glow: number, dur: number): void {
    const l = this.links[this.lc] as Link;
    this.lc = (this.lc + 1) % MAX_LINKS;
    l.on = true;
    l.kind = kind;
    l.x1 = x1;
    l.y1 = y1;
    l.z1 = z1;
    l.x2 = x2;
    l.y2 = y2;
    l.z2 = z2;
    l.half = half;
    l.color = color;
    l.glow = glow;
    l.t = 0;
    l.dur = Math.max(0.05, dur);
    l.seed = hash01(++this.serial);
  }

  update(dt: number, decals: DecalBatch, cards: CardBatch, ribbons: RibbonBatch): void {
    let live = 0;
    for (let i = 0; i < MAX_MARKS; i++) {
      const m = this.marks[i] as Mark;
      if (!m.on) continue;
      live++;
      if (m.delay > 0) {
        m.delay -= dt;
        continue;
      }
      m.t += dt;
      const u = m.t / m.dur;
      if (u >= 1) {
        m.on = false;
        continue;
      }
      const r = m.r0 + (m.r1 - m.r0) * easeOut3(Math.min(1, u / Math.max(1e-3, m.grow)));
      const alpha = m.alpha * (u < m.hold ? 1 : 1 - (u - m.hold) / (1 - m.hold));
      const fill = m.mode === FillMode.Hold ? m.fill : m.mode === FillMode.Age ? u : m.mode === FillMode.Sweep ? Math.min(1, u / 0.35) * 0.8 + u * 0.2 : Math.max(0, 1 - u * 1.15);
      m.dir += m.spin * dt;
      decals.push(m.shape, m.x, m.y, r, r, m.dir, m.color, m.glow, alpha, fill, m.p1, m.edge, m.z, m.cover, m.seed);
    }
    for (let i = 0; i < MAX_ARCS; i++) {
      const a = this.arcs[i] as Arc;
      if (!a.on) continue;
      live++;
      a.t += dt;
      const u = a.t / a.dur;
      if (u >= 1) {
        a.on = false;
        continue;
      }
      // the head races through the cut in the first 40 %, the tail follows and the stroke dries
      const head = easeOut3(Math.min(1, u / 0.4));
      const tail = Math.max(0, (u - 0.22) / 0.78) ** 1.4;
      const alpha = u < 0.55 ? 1 : 1 - (u - 0.55) / 0.45;
      ribbons.begin(RibbonStyle.Brush, a.color, a.glow, a.seed);
      const from = a.dir - a.half * a.sign;
      for (let s = 0; s <= ARC_STEPS; s++) {
        const k = s / ARC_STEPS; // 0 = head
        const f = head + (tail - head) * k;
        const ang = from + f * 2 * a.half * a.sign;
        const swell = Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * (1 - k)) * 0.5) * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(0.96, Math.max(0.06, f))));
        const w = a.width * swell * (1 - 0.35 * u);
        const c = Math.cos(ang);
        const sn = Math.sin(ang);
        const z = a.z + a.tilt * (0.5 - f);
        const ro = a.r * (1 + 0.05 * u);
        ribbons.section(a.x + c * (ro - w), a.y + sn * (ro - w), z + 0.12 * w, a.x + c * ro, a.y + sn * ro, z - 0.08 * w, k, alpha);
      }
    }
    for (let i = 0; i < MAX_LINKS; i++) {
      const l = this.links[i] as Link;
      if (!l.on) continue;
      live++;
      l.t += dt;
      const u = l.t / l.dur;
      if (u >= 1) {
        l.on = false;
        continue;
      }
      switch (l.kind) {
        case LinkKind.Bolt:
          this.bolt(l, u, cards);
          break;
        case LinkKind.Cord:
          ribbons.line(RibbonStyle.Tether, l.x1, l.y1, l.z1, l.x2, l.y2, l.z2, l.half, l.color, l.glow, Math.min(1, u * 8, (1 - u) * 4), l.seed);
          break;
        case LinkKind.Thrust: {
          // a lunge drawn as one stroke: the head outruns the tail
          const h = easeOut3(Math.min(1, u / 0.45));
          const t = Math.max(0, (u - 0.2) / 0.8) ** 1.3;
          const dx = l.x2 - l.x1;
          const dy = l.y2 - l.y1;
          ribbons.line(RibbonStyle.Tail, l.x1 + dx * h, l.y1 + dy * h, l.z2, l.x1 + dx * t, l.y1 + dy * t, l.z1, l.half * (1 - 0.4 * u), l.color, l.glow, u < 0.5 ? 1 : 2 - 2 * u, l.seed, 1);
          break;
        }
        default: {
          const w = l.half * (u < 0.15 ? 0.6 + 2.7 * u : 1 - 0.5 * ((u - 0.15) / 0.85) ** 2);
          ribbons.line(RibbonStyle.Beam, l.x1, l.y1, l.z1, l.x2, l.y2, l.z2, w, l.color, l.glow, u < 0.7 ? 1 : (1 - u) / 0.3, l.seed);
        }
      }
    }
    this.live = live;
  }

  /** Drawn lightning: a chain of engraved segments that jumps on twos. */
  private bolt(l: Link, u: number, cards: CardBatch): void {
    const dx = l.x2 - l.x1;
    const dy = l.y2 - l.y1;
    const dz = l.z2 - l.z1;
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (len < 0.05) return;
    const n = Math.max(1, Math.min(7, Math.round(len / 1.5)));
    const beat = Math.floor(l.t * 16);
    const alpha = u > 0.6 && beat % 2 === 1 ? 0.35 : 1 - u * 0.4;
    const w = l.half * 2.6;
    for (let s = 0; s < n; s++) {
      const f = (s + 0.5) / n;
      const v = Math.floor(hash01(l.seed * 91 + s * 7 + beat * 3) * 4);
      cards.push(Cell.Bolt + v, l.x1 + dx * f, l.y1 + dy * f, l.z1 + dz * f, (dx / n) * 0.52, (dy / n) * 0.52, (dz / n) * 0.52, w, l.color, l.glow, alpha, 0.85, 0, 0, hash01(s + beat + l.seed * 13) > 0.5 ? 1 : -1);
    }
  }

  clear(): void {
    for (const m of this.marks) m.on = false;
    for (const a of this.arcs) a.on = false;
    for (const l of this.links) l.on = false;
    this.live = 0;
  }

  get used(): number {
    return this.live;
  }
}

export { DecalShape };
