/**
 * Drawing board of the region's room generator. The rooms of the Versunkenes Königreich are cut out of a drowned
 * city, not grown: quays, canals, locks, house blocks, parterres and halls. A composition draws them with the
 * primitives below (whole cells, straight edges, chamfers, arcs) and notes down what the later passes need to know:
 * where the water flows, which pools can be charged, where a raft runs, where something is hidden.
 *
 * Compositions are drawn for one handedness and mirrored at random afterwards (`mirror`).
 */
import type { Rng } from '../../../../shared/rng';
import { Tile, type RoomLayout } from '../../../api';
import type { Area, AreaRole } from '../../../world/compose';
import type { Point } from '../../../world/grid';
import { Noise } from '../../../world/noise';

/** Rectangle in cells, inclusive. */
export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
/** Strip of flowing water; `dir` in radians. */
export interface Lane extends Rect {
  dir: number;
}
export interface RaftSpot {
  /** Centre of the first stop. */
  x: number;
  y: number;
  /** 0, π/2, π or −π/2. */
  dir: number;
  /** Rail length and half edge in metres. */
  len: number;
  r: number;
}

/** What a composition leaves behind besides the tiles. */
export interface Composition {
  id: string;
  spawn: Point;
  /** Doors in the north, west to east. */
  exits: Point[];
  areas: Area[];
  lanes: Lane[];
  basins: Rect[];
  rafts: RaftSpot[];
  /** Places for a sluice wheel (only used in rooms with a current). */
  sluices: Point[];
  landmark: Point | null;
  /** Structural columns: placed before everything else. */
  columns: Point[];
  /** Benches, statues … that belong to the drawing: prop id, position, rotation, scale. */
  fixtures: { def: string; x: number; y: number; rot?: number; scale?: number }[];
  /** Spots worth a small scene (dead ends, court yards) with their radius. */
  scenes: { x: number; y: number; r: number }[];
  /** Small islands that only a raft reaches: they keep their coffer and are never filled up. */
  islands: { x: number; y: number; r: number }[];
  /** Stations and camera marks of calm rooms by tag ('chest', 'altar', 'npc' …). */
  spots: Record<string, Point>;
}

export class Site {
  readonly w: number;
  readonly h: number;
  readonly noise: Noise;
  readonly c: Composition;

  constructor(
    readonly l: RoomLayout,
    readonly rng: Rng,
    /** Number of doors. */
    readonly doors: number,
    id: string,
  ) {
    this.w = l.w;
    this.h = l.h;
    this.noise = new Noise(l.seed | 0);
    this.c = { id, spawn: { x: l.w / 2, y: l.h - 4.5 }, exits: [], areas: [], lanes: [], basins: [], rafts: [], sluices: [], landmark: null, columns: [], fixtures: [], scenes: [], islands: [], spots: {} };
    l.tiles.fill(Tile.Wall);
  }

  // ── cells ────────────────────────────────────────────────────────────────
  get(x: number, y: number): number {
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? Tile.Void : this.l.tiles[y * this.w + x];
  }
  /** Set one cell inside the frame; `over` restricts which tiles may be replaced. */
  set(x: number, y: number, tile: number, over?: readonly number[]): void {
    if (x < 2 || y < 2 || x >= this.w - 2 || y >= this.h - 2) return;
    const i = y * this.w + x;
    if (over && !over.includes(this.l.tiles[i])) return;
    this.l.tiles[i] = tile;
  }

  // ── primitives ───────────────────────────────────────────────────────────
  /** Rectangle with cut corners (`cut` cells). Coordinates are inclusive and may be fractional. */
  rect(x0: number, y0: number, x1: number, y1: number, tile: number, o?: { cut?: number; over?: readonly number[] }): Rect {
    const r = { x0: Math.round(Math.min(x0, x1)), y0: Math.round(Math.min(y0, y1)), x1: Math.round(Math.max(x0, x1)), y1: Math.round(Math.max(y0, y1)) };
    const cut = o?.cut ?? 0;
    for (let y = r.y0; y <= r.y1; y++) {
      for (let x = r.x0; x <= r.x1; x++) {
        const dx = Math.min(x - r.x0, r.x1 - x);
        const dy = Math.min(y - r.y0, r.y1 - y);
        if (dx + dy < cut) continue;
        this.set(x, y, tile, o?.over);
      }
    }
    return r;
  }
  /** Ellipse; `rough` metres of displacement for grown edges. */
  disc(x: number, y: number, rx: number, ry: number, tile: number, o?: { rough?: number; over?: readonly number[] }): void {
    const rough = o?.rough ?? 0;
    const small = Math.min(rx, ry);
    for (let cy = Math.floor(y - ry - rough - 1); cy <= Math.ceil(y + ry + rough + 1); cy++) {
      for (let cx = Math.floor(x - rx - rough - 1); cx <= Math.ceil(x + rx + rough + 1); cx++) {
        const dx = (cx + 0.5 - x) / rx;
        const dy = (cy + 0.5 - y) / ry;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < 1 + (rough > 0 ? (this.noise.fbm(cx * 0.21, cy * 0.21) * rough) / small : 0)) this.set(cx, cy, tile, o?.over);
      }
    }
  }
  /** Ring between two ellipses; `from`/`arc` in radians limit it to a sector. */
  ring(x: number, y: number, rx: number, ry: number, width: number, tile: number, o?: { from?: number; arc?: number; over?: readonly number[] }): void {
    for (let cy = Math.floor(y - ry - width); cy <= Math.ceil(y + ry + width); cy++) {
      for (let cx = Math.floor(x - rx - width); cx <= Math.ceil(x + rx + width); cx++) {
        const dx = cx + 0.5 - x;
        const dy = cy + 0.5 - y;
        const outer = Math.hypot(dx / (rx + width / 2), dy / (ry + width / 2));
        const inner = Math.hypot(dx / Math.max(0.1, rx - width / 2), dy / Math.max(0.1, ry - width / 2));
        if (outer > 1 || inner < 1) continue;
        if (o?.arc !== undefined) {
          let a = (Math.atan2(dy, dx) - (o.from ?? 0)) % (Math.PI * 2);
          if (a < 0) a += Math.PI * 2;
          if (a > o.arc) continue;
        }
        this.set(cx, cy, tile, o?.over);
      }
    }
  }
  /** Straight-edged stroke along a polyline (round joints). */
  stroke(pts: readonly Point[], width: number, tile: number, o?: { over?: readonly number[]; wobble?: number }): void {
    const r = width / 2;
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1];
      const b = pts[k];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.max(1, Math.ceil(len * 2.5));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t;
        const rr = r + (o?.wobble ? this.noise.at(x * 0.31 + 17, y * 0.31) * o.wobble : 0);
        for (let cy = Math.floor(y - rr); cy <= Math.floor(y + rr); cy++) {
          for (let cx = Math.floor(x - rr); cx <= Math.floor(x + rr); cx++) {
            const dx = cx + 0.5 - x;
            const dy = cy + 0.5 - y;
            if (dx * dx + dy * dy <= rr * rr) this.set(cx, cy, tile, o?.over);
          }
        }
      }
    }
  }
  /** Smooth curve through the points (Catmull-Rom), sampled for `stroke`. */
  curve(pts: readonly Point[], per = 8): Point[] {
    const out: Point[] = [];
    const n = pts.length - 1;
    for (let i = 0; i < n; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(n, i + 2)];
      for (let k = 0; k < per; k++) {
        const t = k / per;
        const f = (a: number, b: number, c: number, d: number): number => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
        out.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) });
      }
    }
    out.push(pts[n]);
    return out;
  }
  /** Replace tiles cell by cell. */
  each(fn: (x: number, y: number, tile: number) => number): void {
    for (let y = 2; y < this.h - 2; y++) for (let x = 2; x < this.w - 2; x++) this.l.tiles[y * this.w + x] = fn(x, y, this.l.tiles[y * this.w + x]);
  }

  // ── notes ────────────────────────────────────────────────────────────────
  area(role: AreaRole, x: number, y: number, rx: number, ry: number): Point {
    this.c.areas.push({ role, x, y, rx, ry });
    return { x, y };
  }
  spot(tag: string, x: number, y: number): Point {
    return (this.c.spots[tag] = { x, y });
  }
  nook(x: number, y: number, r = 2.6): void {
    this.area('nook', x, y, r, r);
  }
  /** Doors at fractions of the width (depends on their number), standing on row `row(x)` against solid wall. */
  exitsAt(fr: { one: number; two: readonly [number, number]; three: readonly [number, number, number] }, row: (x: number) => number): void {
    const n = Math.max(0, Math.min(3, this.doors));
    const at = n === 1 ? [fr.one] : n === 2 ? fr.two : n === 3 ? fr.three : [];
    for (const u of at) {
      const x = Math.floor(this.w * u) + 0.5;
      this.c.exits.push({ x, y: Math.max(2, Math.floor(row(x))) + 0.5 });
    }
  }
  /** First walkable row from the north in the three columns around x (for doors in an irregular wall). */
  northRow(x: number): number {
    const cx = Math.floor(x);
    for (let y = 2; y < this.h - 3; y++) {
      let open = true;
      for (let o = -1; o <= 1; o++) {
        const t = this.get(cx + o, y);
        if (t === Tile.Wall || t === Tile.Void || t === Tile.Pit) open = false;
      }
      if (open) return y;
    }
    return 2;
  }

  /**
   * House fronts, buttresses and culverts instead of straight outer walls: bands of the west and east rim step
   * inwards by one to four cells where at least four cells stay open beside them. Marked canals stay as they are.
   */
  rim(): void {
    const { rng, c } = this;
    const taken = (x: number, y: number): boolean => {
      for (const a of c.areas) if (a.role === 'nook' && Math.abs(a.x - x) < a.rx + 1.5 && Math.abs(a.y - y) < a.ry + 1.5) return true;
      for (const q of c.scenes) if (Math.abs(q.x - x) < q.r + 1 && Math.abs(q.y - y) < q.r + 1) return true;
      for (const e of c.exits) if (Math.abs(e.x - x) < 3.5 && Math.abs(e.y - y) < 4) return true;
      return Math.abs(c.spawn.x - x) < 4.5 && Math.abs(c.spawn.y - y) < 4;
    };
    const flows = (x: number, y: number): boolean => {
      for (const list of [c.lanes, c.basins]) for (const q of list) if (x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1) return true;
      return false;
    };
    for (const side of [0, 1]) {
      const dx = side === 0 ? 1 : -1;
      const deck: number[] = [];
      for (let y = 3; y < this.h - 3; ) {
        const rows = rng.int(2, 4);
        if (deck.length === 0) deck.push(...rng.shuffle([0, 1, 2, 3, 4]));
        const depth = deck.pop() as number;
        for (let r = y; r < Math.min(y + rows, this.h - 3); r++) {
          let x = side === 0 ? 2 : this.w - 3;
          while (x > 1 && x < this.w - 2 && this.get(x, r) === Tile.Wall) x += dx;
          for (let k = 0; k < depth; k++) {
            const cx = x + dx * k;
            const own = this.get(cx, r);
            let room = own !== Tile.Bridge && !(own === Tile.Water && flows(cx, r));
            for (let q = 0; q <= 4 && room; q++) {
              const t = this.get(cx + dx * q, r);
              room = own === Tile.Pit ? t === Tile.Pit || q > 3 : t === Tile.Floor || t === Tile.FloorAlt || t === Tile.Water || (q > 1 && t === Tile.Bridge);
            }
            if (!room || taken(cx + 0.5, r + 0.5)) break;
            this.set(cx, r, Tile.Wall);
          }
        }
        y += rows;
      }
    }
  }

  /** Remove single stray cells: lonely walls in the open, notches of one cell in a wall. */
  tidy(): void {
    const src = this.l.tiles.slice();
    const wall = (x: number, y: number): boolean => src[y * this.w + x] === Tile.Wall;
    for (let y = 2; y < this.h - 2; y++) {
      for (let x = 2; x < this.w - 2; x++) {
        const i = y * this.w + x;
        const n = (wall(x - 1, y) ? 1 : 0) + (wall(x + 1, y) ? 1 : 0) + (wall(x, y - 1) ? 1 : 0) + (wall(x, y + 1) ? 1 : 0);
        if (src[i] === Tile.Wall && n === 0) this.l.tiles[i] = src[i + 1];
        else if (src[i] !== Tile.Wall && n >= 3) this.l.tiles[i] = Tile.Wall;
      }
    }
  }
}

/** Mirror a finished drawing west–east (tiles and notes). */
export function mirror(l: RoomLayout, c: Composition): void {
  const w = l.w;
  for (let y = 0; y < l.h; y++) l.tiles.subarray(y * w, (y + 1) * w).reverse();
  const mx = (p: { x: number }): void => {
    p.x = w - p.x;
  };
  mx(c.spawn);
  c.exits.forEach(mx);
  c.exits.reverse();
  c.areas.forEach(mx);
  c.sluices.forEach(mx);
  c.columns.forEach(mx);
  c.scenes.forEach(mx);
  c.islands.forEach(mx);
  Object.values(c.spots).forEach(mx);
  if (c.landmark) mx(c.landmark);
  for (const f of c.fixtures) {
    mx(f);
    if (f.rot !== undefined) f.rot = Math.PI - f.rot;
  }
  for (const r of [...c.lanes, ...c.basins]) {
    const x0 = w - 1 - r.x1;
    r.x1 = w - 1 - r.x0;
    r.x0 = x0;
  }
  for (const r of c.lanes) r.dir = Math.PI - r.dir;
  for (const r of c.rafts) {
    mx(r);
    if (Math.abs(Math.cos(r.dir)) > 0.5) r.dir = Math.PI - r.dir;
  }
}
