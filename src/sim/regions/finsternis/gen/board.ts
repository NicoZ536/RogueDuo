/**
 * Drawing board of the Finsternis. The primitives (whole cells, chamfers, strokes, discs) are those of the
 * Versunkenes Königreich; what a composition notes down for the later passes is this region's own: the rows of people
 * who wait, the places for a lantern, ground that may rot, crossings that draw at the soul.
 *
 * Every room is composed around a procession: something leads from where the players come in to the door.
 */
import { Tile } from '../../../api';
import type { RoomLayout } from '../../../api';
import type { Rng } from '../../../../shared/rng';
import type { Point } from '../../../world/grid';
import { Site, mirror } from '../../versunkenes_reich/gen/site';

export { Tile };
export const F = Tile.Floor;
export const PAVE = Tile.FloorAlt;
export const WALL = Tile.Wall;
export const PIT = Tile.Pit;
export const RIB = Tile.Bridge;
export const THIN = Tile.Cracked;
export const POOL = Tile.Water;
export const FRONT = Math.PI / 2;

/** A row of waiting people from its tail to its head; the head points towards a door. */
export interface Row {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
export interface Notes {
  rows: Row[];
  /** Places for a lantern in the order of their importance. */
  lanterns: Point[];
  /** Ground for corruption and crossings for a soul drain. */
  pools: Point[];
  drains: Point[];
  /** Walls that carry a house front (point on the open ground in front of the wall). */
  bread: Point | null;
}

export class Board extends Site {
  readonly n: Notes = { rows: [], lanterns: [], pools: [], drains: [], bread: null };
  constructor(l: RoomLayout, rng: Rng, doors: number, id: string) {
    super(l, rng, doors, id);
  }
  fix(def: string, x: number, y: number, rot?: number, scale?: number): void {
    this.c.fixtures.push({ def, x, y, rot, scale });
  }
  row(x0: number, y0: number, x1: number, y1: number): void {
    this.n.rows.push({ x0, y0, x1, y1 });
  }
  lamp(...at: readonly (readonly [number, number])[]): void {
    for (const [x, y] of at) this.n.lanterns.push({ x, y });
  }
  pool(...at: readonly (readonly [number, number])[]): void {
    for (const [x, y] of at) this.n.pools.push({ x, y });
  }
  drain(...at: readonly (readonly [number, number])[]): void {
    for (const [x, y] of at) this.n.drains.push({ x, y });
  }
  scene(x: number, y: number, r = 2.2): void {
    this.c.scenes.push({ x, y, r });
  }
  start(x: number, y: number): Point {
    this.c.spawn = { x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5 };
    return this.c.spawn;
  }
  /** Fill the frame with emptiness instead of rock (Schwelle). */
  void(): void {
    this.l.tiles.fill(PIT);
  }
  /** Regular polygon with `n` corners. */
  poly(x: number, y: number, r: number, n: number, tile: number, turn = 0, over?: readonly number[]): void {
    const k = Math.cos(Math.PI / n);
    for (let cy = Math.floor(y - r - 1); cy <= y + r + 1; cy++) {
      for (let cx = Math.floor(x - r - 1); cx <= x + r + 1; cx++) {
        const dx = cx + 0.5 - x;
        const dy = cy + 0.5 - y;
        const step = (Math.PI * 2) / n;
        const a = (((Math.atan2(dy, dx) - turn) % step) + step) % step;
        if (Math.hypot(dx, dy) * Math.cos(a - step / 2) <= r * k) this.set(cx, cy, tile, over);
      }
    }
  }
}

/** Mirror a finished drawing west–east together with the notes of the region. */
export function mirrorBoard(b: Board): void {
  const { l, n } = b;
  mirror(l, b.c);
  const m = (p: { x: number }): void => {
    p.x = l.w - p.x;
  };
  n.lanterns.forEach(m);
  n.pools.forEach(m);
  n.drains.forEach(m);
  if (n.bread) m(n.bread);
  for (const r of n.rows) {
    r.x0 = l.w - r.x0;
    r.x1 = l.w - r.x1;
  }
}
