/**
 * Drawing board of the Frostkrone. The primitives (discs, strokes, curves, doors) are those of the shared `Site`; this
 * file adds what only exists here: sheets of black ice, thin plates over crevasses, ribs and snow bridges, the drop
 * beside a ridge, freezing fields, bowls of fire and the frozen people. Compositions live in ./nordpass … ./story.
 */
import type { Rng } from '../../../../shared/rng';
import { Tile, type RoomLayout } from '../../../api';
import type { Point } from '../../../world/grid';
import { Site, mirror } from '../../versunkenes_reich/gen/site';

export interface Sheet {
  x: number;
  y: number;
  r: number;
}
export interface Field {
  shape: 'circle' | 'rect';
  x: number;
  y: number;
  /** Radius or half width. */
  r: number;
  /** Half height (rect). */
  h?: number;
  /** Offset in the seven-second beat. */
  phase?: number;
}
export interface Fire extends Point {
  lit: boolean;
}
export type DoorFr = { one: number; two: readonly [number, number]; three: readonly [number, number, number] };

const F = Tile.Floor;
const PATH = Tile.FloorAlt;
const PIT = Tile.Pit;

export class FkSite extends Site {
  readonly sheets: Sheet[] = [];
  /** Thin plates and snow bridges, one circle each. */
  readonly thin: Sheet[] = [];
  readonly fields: Field[] = [];
  readonly fires: Fire[] = [];
  /** Way of the trail (painted after the doors are known). */
  readonly trail: Point[] = [];
  /** Roofed rooms never get weather from outside. */
  roofed = false;

  constructor(l: RoomLayout, rng: Rng, doors: number, id: string, readonly cave = false) {
    super(l, rng, doors, id);
  }

  /** The whole board becomes a drop: the composition builds its ground into the air. */
  air(): void {
    this.l.tiles.fill(Tile.Void);
    this.each(() => PIT);
  }
  /** Black ice on plain ground. */
  ice(x: number, y: number, r: number, squash = 0.8, rough = 1.4): void {
    this.disc(x, y, r, r * squash, Tile.Ice, { rough, over: [F] });
    this.sheets.push({ x, y, r });
  }
  /** A plate that breaks under load: 6–12 cells near an edge. */
  crack(x: number, y: number, r = 1.8): void {
    this.disc(x, y, r, r * 0.85, Tile.Cracked, { rough: 0.5, over: [F, Tile.Ice] });
    this.thin.push({ x, y, r: r + 0.8 });
  }
  fire(x: number, y: number, lit = true): void {
    this.fires.push({ x, y, lit });
  }
  figure(x: number, y: number, rot: number, scale = 1): void {
    this.c.fixtures.push({ def: 'fk_frozen_figure', x, y, rot, scale });
  }
  put(def: string, x: number, y: number, rot?: number, scale?: number): void {
    this.c.fixtures.push({ def, x, y, rot, scale });
  }
  /** Rock that stands in the way: a clump of 3–8 cells. */
  rock(x: number, y: number, r = 1.3, over: readonly number[] = [F, PIT]): void {
    this.disc(x, y, r, r * 0.8, Tile.Wall, { rough: 0.7, over });
  }

  /**
   * Doors at fractions of the width, each on its own landing at height `y(x)` that a neck joins to the nearest point
   * of `line`.
   */
  landings(fr: DoorFr, y: (x: number) => number, line: readonly Point[], over: readonly number[], neck = 4.2): void {
    const n = Math.max(0, Math.min(3, this.doors));
    const at = n === 1 ? [fr.one] : n === 2 ? fr.two : n === 3 ? fr.three : [];
    for (const u of at) {
      const x = Math.floor(this.w * u) + 0.5;
      const yy = Math.max(4, y(x));
      this.disc(x, yy, 3.3, 2.5, F, { rough: 0.8, over });
      let best = line[0];
      for (const p of line) if (Math.hypot(p.x - x, p.y - yy) < Math.hypot(best.x - x, best.y - yy)) best = p;
      this.stroke([{ x, y: yy }, { x: (x + best.x) / 2, y: (yy + best.y) / 2 + this.rng.range(-0.6, 0.6) }, best], neck, F, { over, wobble: 0.8 });
      this.c.exits.push({ x, y: Math.max(2, this.northRow(x)) + 0.5 });
    }
  }
  /** Beaten track from the spawn over the way points to every door. */
  track(via: readonly Point[], width = 2.4): void {
    const { spawn, exits } = this.c;
    const over = [F, Tile.Ice];
    const main = this.curve([spawn, ...via], 6);
    this.stroke(main, width, PATH, { over, wobble: 0.7 });
    for (const e of exits) {
      let best = main[0];
      for (const p of main) if (Math.hypot(p.x - e.x, p.y - e.y) < Math.hypot(best.x - e.x, best.y - e.y)) best = p;
      this.stroke([best, { x: e.x, y: e.y + 2 }, e], width, PATH, { over, wobble: 0.5 });
    }
  }
  /** Beyond the edge the slope is visible for a few cells, then there is nothing. */
  abyss(min = 2, max = 5): void {
    const { w, h, l } = this;
    const near = new Uint8Array(w * h);
    const at = (x: number, y: number): boolean => {
      const t = this.get(x, y);
      return t !== PIT && t !== Tile.Void;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (at(x, y)) continue;
        const reach = min + (this.noise.at(x * 0.17 + 5, y * 0.17) * 0.5 + 0.5) * (max - min);
        const r = Math.ceil(reach);
        for (let oy = -r; oy <= r && !near[y * w + x]; oy++) for (let ox = -r; ox <= r; ox++) if (ox * ox + oy * oy <= reach * reach && at(x + ox, y + oy)) {
          near[y * w + x] = 1;
          break;
        }
      }
    }
    for (let i = 0; i < near.length; i++) if (l.tiles[i] === PIT || l.tiles[i] === Tile.Void) l.tiles[i] = near[i] ? PIT : Tile.Void;
  }

  /** Mirror tiles and every note west–east. */
  flip(): void {
    mirror(this.l, this.c);
    for (const list of [this.sheets, this.thin, this.fields, this.fires, this.trail] as { x: number }[][]) for (const p of list) p.x = this.w - p.x;
  }
}

/** Point and direction at fraction `t` of a polyline. */
export function along(pts: readonly Point[], t: number): { x: number; y: number; dir: number } {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  let left = Math.max(0, Math.min(1, t)) * total;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (left <= d || i === pts.length - 1) {
      const k = d > 0 ? Math.min(1, left / d) : 0;
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, dir: Math.atan2(b.y - a.y, b.x - a.x) };
    }
    left -= d;
  }
  return { x: pts[0].x, y: pts[0].y, dir: 0 };
}
export function lengthOf(pts: readonly Point[]): number {
  let n = 0;
  for (let i = 1; i < pts.length; i++) n += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return n;
}
