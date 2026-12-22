/**
 * Drawing board of the desert's room generator. The Vergessene Wüste is shaped by one wind and one flood of sand:
 * crescent dunes whose horns all point down-wind with a hollow in their lee, streets that end where the sand came
 * in, tombs hewn on an axis, reading halls crossed by rails, and glass that split along straight lines from one
 * impact. The shared primitives come from `Site`; this class adds the shapes only this region uses and notes down
 * where sand, rails, traps and shards belong.
 */
import type { Rng } from '../../../../shared/rng';
import { Tile, type RoomLayout } from '../../../api';
import type { Point } from '../../../world/grid';
import { Site, mirror, type Composition } from '../../versunkenes_reich/gen/site';

export interface Disc extends Point {
  r: number;
}
/** Track of an hz_shifting_room: rectangle (half sizes) and the direction of travel. */
export interface Rail extends Point {
  hw: number;
  hh: number;
  dir: number;
  /** Shelves riding on it, offsets from the centre. */
  shelves: Point[];
}
export interface TrapSpot extends Point {
  /** Direction the volley or the blade comes from (along the corridor). */
  dir: number;
}
export interface Notes {
  /** Quicksand: every disc is drawn as Tile.Sand and gets a hazard of the same size. */
  sand: Disc[];
  rails: Rail[];
  traps: TrapSpot[];
  shards: Disc[];
  /** Places for the disarm lever, best first. */
  levers: Point[];
  devils: Point[];
  /** Down-wind direction of the whole room. */
  wind: number;
}
export type Draw = (s: Board) => void;

const F = Tile.Floor;
const ALT = Tile.FloorAlt;
const WALL = Tile.Wall;

export class Board extends Site {
  readonly n: Notes;

  constructor(l: RoomLayout, rng: Rng, doors: number, id: string) {
    super(l, rng, doors, id);
    this.n = { sand: [], rails: [], traps: [], shards: [], levers: [], devils: [], wind: rng.range(-0.35, 0.35) };
  }

  // ── dunes ────────────────────────────────────────────────────────────────
  /** Crescent dune: thick back up-wind, horns down-wind. `lee` puts a quicksand hollow between the horns. */
  barchan(x: number, y: number, r: number, dir: number, lee = 0): void {
    const cx = Math.cos(dir);
    const cy = Math.sin(dir);
    const bite = r * 1.04;
    const bx = x + cx * r * 0.62;
    const by = y + cy * r * 0.62;
    for (let iy = Math.floor(y - r - 1); iy <= Math.ceil(y + r + 1); iy++) {
      for (let ix = Math.floor(x - r - 1); ix <= Math.ceil(x + r + 1); ix++) {
        const px = ix + 0.5;
        const py = iy + 0.5;
        const wob = this.noise.fbm(px * 0.33, py * 0.33) * 0.5;
        if (Math.hypot(px - x, py - y) < r + wob && Math.hypot(px - bx, py - by) > bite + wob) this.set(ix, iy, WALL);
      }
    }
    if (lee > 0) this.quicksand(x + cx * r * 0.62, y + cy * r * 0.62, lee);
  }
  /** Long wandering dune (seif) that tapers towards both ends. */
  seif(pts: readonly Point[], width: number): void {
    const c = this.curve(pts, 10);
    for (let i = 1; i < c.length; i++) {
      const u = i / c.length;
      const w = width * (0.35 + 0.65 * Math.sin(Math.PI * u)) + this.noise.at(u * 7, width) * 0.8;
      this.stroke([c[i - 1], c[i]], Math.max(1.2, w), WALL);
    }
  }
  quicksand(x: number, y: number, r: number): void {
    this.n.sand.push({ x, y, r });
    this.disc(x, y, r, r, Tile.Sand, { over: [F, ALT] });
  }
  /** The caravan way: a trodden strip that winds from door to door. */
  caravan(pts: readonly Point[], width: number): void {
    this.stroke(this.curve(pts), width, ALT, { over: [F, Tile.Sand], wobble: 0.5 });
  }
  // ── town ─────────────────────────────────────────────────────────────────
  /** Turned block with straight sides (house, plinth, slab). */
  block(x: number, y: number, hw: number, hh: number, ang: number, tile: number, over?: readonly number[]): void {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const r = Math.hypot(hw, hh);
    for (let iy = Math.floor(y - r); iy <= y + r; iy++) {
      for (let ix = Math.floor(x - r); ix <= x + r; ix++) {
        const dx = ix + 0.5 - x;
        const dy = iy + 0.5 - y;
        if (Math.abs(dx * c + dy * s) <= hw && Math.abs(-dx * s + dy * c) <= hh) this.set(ix, iy, tile, over);
      }
    }
  }
  // ── glass ────────────────────────────────────────────────────────────────
  poly(pts: readonly Point[], tile: number, over?: readonly number[]): void {
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const p of pts) {
      x0 = Math.min(x0, p.x);
      x1 = Math.max(x1, p.x);
      y0 = Math.min(y0, p.y);
      y1 = Math.max(y1, p.y);
    }
    for (let iy = Math.floor(y0); iy <= y1; iy++) {
      for (let ix = Math.floor(x0); ix <= x1; ix++) {
        const px = ix + 0.5;
        const py = iy + 0.5;
        let inside = false;
        for (let i = 0, k = pts.length - 1; i < pts.length; k = i++) {
          const a = pts[i];
          const b = pts[k];
          if (a.y > py !== b.y > py && px < ((b.x - a.x) * (py - a.y)) / (b.y - a.y) + a.x) inside = !inside;
        }
        if (inside) this.set(ix, iy, tile, over);
      }
    }
  }
  /** Irregular polygon with straight edges around an ellipse: corners at random angles and depths. */
  shard(x: number, y: number, rx: number, ry: number, corners: number, tile: number, depth = 0.22, over?: readonly number[]): Point[] {
    const pts: Point[] = [];
    const a0 = this.rng.range(0, 6.28);
    for (let i = 0; i < corners; i++) {
      const a = a0 + ((i + this.rng.range(-0.28, 0.28)) / corners) * Math.PI * 2;
      const k = 1 - this.rng.range(0, depth);
      pts.push({ x: x + Math.cos(a) * rx * k, y: y + Math.sin(a) * ry * k });
    }
    this.poly(pts, tile, over);
    return pts;
  }
  /** Straight split that opens like a wedge: narrow at `a`, `width` wide at `b`. */
  split(a: Point, b: Point, width: number, tile: number, over?: readonly number[]): void {
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = -(b.y - a.y) / len;
    const ny = (b.x - a.x) / len;
    const m = this.rng.range(0.35, 0.65);
    const j = this.rng.range(-0.9, 0.9);
    const q = { x: a.x + (b.x - a.x) * m + nx * j, y: a.y + (b.y - a.y) * m + ny * j };
    const h = width / 2;
    this.poly([{ x: a.x - nx * 0.6, y: a.y - ny * 0.6 }, { x: q.x - nx * h * 0.8, y: q.y - ny * h * 0.8 }, { x: b.x - nx * h, y: b.y - ny * h }, { x: b.x + nx * h, y: b.y + ny * h }, { x: q.x + nx * h * 0.8, y: q.y + ny * h * 0.8 }, { x: a.x + nx * 0.6, y: a.y + ny * 0.6 }], tile, over);
  }
  // ── rails ────────────────────────────────────────────────────────────────
  /** Track with `count` shelves standing at its start; dir 0 = east … (whole quarter turns). */
  rail(x: number, y: number, hw: number, hh: number, dir: number, count: number): void {
    const along = Math.abs(Math.cos(dir)) > 0.5;
    // the strip lies on whole cells, and the hazard lies exactly on the strip
    const strip = this.rect(x - hw, y - hh, x + hw - 1, y + hh - 1, ALT, { over: [F, ALT] });
    x = (strip.x0 + strip.x1 + 1) / 2;
    y = (strip.y0 + strip.y1 + 1) / 2;
    hw = (strip.x1 + 1 - strip.x0) / 2;
    hh = (strip.y1 + 1 - strip.y0) / 2;
    const shelves: Point[] = [];
    const lead = Math.sign(along ? Math.cos(dir) : Math.sin(dir));
    const half = along ? hw : hh;
    for (let k = 0; k < count; k++) {
      const o = lead * (-half + 1.4 + k * 2.6);
      shelves.push(along ? { x: o, y: 0 } : { x: 0, y: o });
    }
    this.n.rails.push({ x, y, hw, hh, dir, shelves });
  }
  trap(x: number, y: number, dir: number): void {
    this.n.traps.push({ x, y, dir });
  }
  fix(def: string, x: number, y: number, rot?: number, scale?: number): void {
    this.c.fixtures.push({ def, x, y, rot, scale });
  }
}

/** Mirror drawing and notes west–east. */
export function mirrorBoard(l: RoomLayout, c: Composition, n: Notes): void {
  mirror(l, c);
  const w = l.w;
  for (const list of [n.sand, n.shards, n.levers, n.devils] as Point[][]) for (const p of list) p.x = w - p.x;
  for (const r of n.rails) {
    r.x = w - r.x;
    r.dir = Math.PI - r.dir;
    for (const s of r.shelves) s.x = -s.x;
  }
  for (const t of n.traps) {
    t.x = w - t.x;
    t.dir = Math.PI - t.dir;
  }
  n.wind = Math.PI - n.wind;
}
