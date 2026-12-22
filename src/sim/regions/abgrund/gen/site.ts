/**
 * Drawing board of the Abgrund. Nothing here grew and nothing was cut out of rock: the ground consists of pieces that
 * broke off something larger and now hang in the void. Its grammar:
 *
 *   shard    a fractured plate with straight, sharp edges
 *   link     a chain link of the size of a house: an oval ring around a hole
 *   pulpit   an octagonal platform with a paved rim, hung on chains
 *   plaza    a piece of palace floor: rectangle with broken corners and bites taken out of its edge
 *   span     a chain bridge; the only floor that was built after the fall
 *   panels   the mirrored grid of the halls, whose fields come and go
 *
 * The primitives of the shared `Site` (cells, discs, strokes) are used underneath.
 */
import type { Rng } from '../../../../shared/rng';
import { Tile, type RoomLayout } from '../../../api';
import type { Point } from '../../../world/grid';
import { Site, mirror } from '../../versunkenes_reich/gen/site';

export const F = Tile.Floor;
export const PAVE = Tile.FloorAlt;
export const PIT = Tile.Pit;
export const WALL = Tile.Wall;
export const SPAN = Tile.Bridge;
export const CRACK = Tile.Cracked;
export const ICE = Tile.Ice;
export const TAU = Math.PI * 2;

export interface Disc extends Point {
  r: number;
}
export interface Panel extends Point {
  /** Half width / half height. */
  r: number;
  h: number;
}
export interface SpanLine {
  a: Point;
  b: Point;
  w: number;
}
export interface Prop extends Point {
  def: string;
  rot?: number;
  scale?: number;
}
/** A piece of ground the later passes know about. */
export interface Piece extends Disc {
  kind: 'shard' | 'link' | 'pulpit' | 'plaza' | 'hall';
}

export class AbSite extends Site {
  readonly pieces: Piece[] = [];
  readonly spans: SpanLine[] = [];
  /** Teleport fields, always in pairs: [0,1], [2,3] … */
  readonly fields: Point[] = [];
  readonly bubbles: Disc[] = [];
  readonly bells: Disc[] = [];
  readonly pylons: Point[] = [];
  readonly panels: Panel[] = [];
  readonly slabs: { x: number; y: number; rot: number }[] = [];
  readonly rails: { x: number; y: number; rot: number }[] = [];
  /** Things that hang in the void or belong to the drawing. */
  readonly hung: Prop[] = [];

  constructor(l: RoomLayout, rng: Rng, doors: number, id: string) {
    super(l, rng, doors, id);
    l.tiles.fill(PIT);
  }

  // ── pieces ───────────────────────────────────────────────────────────────
  /** Fractured plate: `n` corners at uneven distances, straight edges. Returns the corner points. */
  shard(x: number, y: number, rx: number, ry: number, o: { n?: number; rough?: number; tile?: number; over?: readonly number[]; turn?: number } = {}): Point[] {
    const n = o.n ?? this.rng.int(7, 10);
    const rough = o.rough ?? 0.22;
    const turn = o.turn ?? this.rng.range(0, TAU);
    const pts: Point[] = [];
    for (let i = 0; i < n; i++) {
      const a = turn + ((i + this.rng.range(-0.28, 0.28)) / n) * TAU;
      const k = 1 - rough * this.rng.next();
      pts.push({ x: x + Math.cos(a) * rx * k, y: y + Math.sin(a) * ry * k });
    }
    this.poly(pts, o.tile ?? F, o.over);
    this.pieces.push({ kind: 'shard', x, y, r: Math.min(rx, ry) });
    return pts;
  }
  /** Filled polygon. */
  poly(pts: readonly Point[], tile: number, over?: readonly number[]): void {
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const p of pts) {
      y0 = Math.min(y0, p.y);
      y1 = Math.max(y1, p.y);
    }
    for (let cy = Math.floor(y0); cy <= Math.ceil(y1); cy++) {
      const y = cy + 0.5;
      const xs: number[] = [];
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const a = pts[i];
        const b = pts[j];
        if (a.y > y === b.y > y) continue;
        xs.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let cx = Math.ceil(xs[k] - 0.5); cx + 0.5 <= xs[k + 1]; cx++) this.set(cx, cy, tile, over);
    }
  }
  /** Chain link: oval ring of chain steel, `a`/`b` half axes outside, a hole in the middle. */
  link(x: number, y: number, rot: number, a = 6, b = 3.6, band = 2.6): void {
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const ia = a - band;
    const ib = Math.max(0.9, b - band);
    const r = Math.ceil(a + 1);
    for (let cy = Math.floor(y - r); cy <= y + r; cy++) {
      for (let cx = Math.floor(x - r); cx <= x + r; cx++) {
        const dx = cx + 0.5 - x;
        const dy = cy + 0.5 - y;
        const u = Math.abs(dx * c + dy * s);
        const v = Math.abs(-dx * s + dy * c);
        if (stadium(u, v, a, b) && !stadium(u, v, ia, ib)) this.set(cx, cy, PAVE);
      }
    }
    this.pieces.push({ kind: 'link', x, y, r: Math.min(a, b) });
  }
  /** Octagonal platform with a paved rim. */
  pulpit(x: number, y: number, r: number, rim = 1.6): void {
    const oct = (rr: number): Point[] => Array.from({ length: 8 }, (_, i) => ({ x: x + Math.cos(((i + 0.5) / 8) * TAU) * rr, y: y + Math.sin(((i + 0.5) / 8) * TAU) * rr }));
    this.poly(oct(r * 1.04), PAVE);
    this.poly(oct(Math.max(1, (r - rim) * 1.04)), F);
    this.pieces.push({ kind: 'pulpit', x, y, r });
  }
  /** Piece of palace floor: paved rectangle, corners broken off, bites out of the edge. */
  plaza(x0: number, y0: number, x1: number, y1: number, bites = 3, cut = 3): void {
    this.rect(x0, y0, x1, y1, PAVE, { cut: Math.max(1, cut) });
    for (let i = 0; i < bites; i++) {
      const side = this.rng.int(0, 3);
      const u = this.rng.range(0.15, 0.85);
      const x = side < 2 ? x0 + (x1 - x0) * u : side === 2 ? x0 : x1;
      const y = side < 2 ? (side === 0 ? y0 : y1) : y0 + (y1 - y0) * u;
      this.shard(x, y, this.rng.range(1.6, 3), this.rng.range(1.4, 2.4), { n: 5, tile: PIT, over: [PAVE, F] });
      this.pieces.pop();
    }
    this.pieces.push({ kind: 'plaza', x: (x0 + x1) / 2, y: (y0 + y1) / 2, r: Math.min(x1 - x0, y1 - y0) / 2 });
  }
  /** Chain bridge from ground to ground: only the void between the ends becomes planks. */
  span(a: Point, b: Point, width = 2.6): void {
    this.stroke([a, b], width, SPAN, { over: [PIT] });
    this.spans.push({ a, b, w: width });
  }
  /** Solid neck between two pieces. */
  neck(pts: readonly Point[], width: number, tile: number = F): void {
    this.stroke(pts, width, tile, { over: [PIT] });
  }
  /** Bands of paving that follow a line (terraces). */
  band(pts: readonly Point[], width: number): void {
    this.stroke(pts, width, PAVE, { over: [F] });
  }
  /** Brittle rim: part of the cells along the void. */
  crumble(share: number, keep: readonly Point[] = []): void {
    const { l, w, h, rng } = this;
    const src = l.tiles.slice();
    for (let y = 3; y < h - 3; y++) {
      for (let x = 3; x < w - 3; x++) {
        const i = y * w + x;
        if (src[i] !== F && src[i] !== PAVE) continue;
        if (src[i - 1] !== PIT && src[i + 1] !== PIT && src[i - w] !== PIT && src[i + w] !== PIT) continue;
        // in clumps, not as noise
        if (this.noise.at(x * 0.22 + 40, y * 0.22) < 0.55 - share * 5 || keep.some((p) => Math.hypot(p.x - x, p.y - y) < 4.5) || rng.next() < 0.12) continue;
        l.tiles[i] = CRACK;
      }
    }
  }
  /** Island for something precious; never filled up. */
  isle(x: number, y: number, r: number, n = 7): void {
    this.shard(x, y, r, r * 0.86, { n, rough: 0.14 });
  }

  // ── notes ────────────────────────────────────────────────────────────────
  pair(a: Point, b: Point): void {
    this.fields.push(a, b);
  }
  hang(def: string, x: number, y: number, scale = 1, rot?: number): void {
    this.hung.push({ def, x, y, scale, rot });
  }
  put(def: string, x: number, y: number, rot?: number, scale?: number): void {
    this.c.fixtures.push({ def, x, y, rot, scale });
  }
  /**
   * Doors at fractions of the width. Each stands on a small landing at height `y(x)`; a bridge (or a neck) leads from
   * it to the nearest of the points `to`.
   */
  doorways(fr: { one: number; two: readonly [number, number]; three: readonly [number, number, number] }, y: (x: number) => number, to: readonly Point[], bridge = 2.8): void {
    const n = Math.max(0, Math.min(3, this.doors));
    const at = n === 1 ? [fr.one] : n === 2 ? fr.two : n === 3 ? fr.three : [];
    for (const u of at) {
      const x = Math.floor(this.w * u) + 0.5;
      const yy = Math.max(4.5, y(x));
      this.rect(x - 3, yy - 2, x + 3, yy + 1.5, PAVE, { cut: 1 });
      let best = to[0];
      for (const p of to) if (Math.hypot(p.x - x, p.y - yy) < Math.hypot(best.x - x, best.y - yy)) best = p;
      this.span({ x, y: yy + 1 }, best, bridge);
      this.c.exits.push({ x, y: Math.max(2, this.northRow(x)) + 0.5 });
    }
  }
  /** Beyond a few cells of visible depth there is nothing at all (keeps the tile map small and the rim readable). */
  abyss(depth = 9): void {
    const { l, w, h } = this;
    const near = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const t = l.tiles[y * w + x];
        if (t === PIT || t === Tile.Void) continue;
        for (let oy = -depth; oy <= depth; oy++) for (let ox = -depth; ox <= depth; ox++) {
          const nx = x + ox;
          const ny = y + oy;
          if (nx >= 0 && ny >= 0 && nx < w && ny < h && ox * ox + oy * oy <= depth * depth) near[ny * w + nx] = 1;
        }
      }
    }
    for (let i = 0; i < near.length; i++) if (!near[i]) l.tiles[i] = Tile.Void;
  }
  /** Mirror tiles and every note west–east. */
  flip(): void {
    mirror(this.l, this.c);
    const mx = (p: { x: number }): void => {
      p.x = this.w - p.x;
    };
    for (const list of [this.pieces, this.fields, this.bubbles, this.bells, this.pylons, this.panels] as { x: number }[][]) list.forEach(mx);
    for (const s of this.spans) {
      s.a = { x: this.w - s.a.x, y: s.a.y };
      s.b = { x: this.w - s.b.x, y: s.b.y };
    }
    for (const list of [this.slabs, this.rails, this.hung] as { x: number; rot?: number }[][]) for (const p of list) {
      mx(p);
      if (p.rot !== undefined) p.rot = Math.PI - p.rot;
    }
  }
}

function stadium(u: number, v: number, a: number, b: number): boolean {
  const flat = a - b;
  const du = Math.max(0, u - flat);
  return du * du + v * v <= b * b;
}
export const at = (x: number, y: number): Point => ({ x, y });
/** Point on the way from a to b. */
export const mix = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
