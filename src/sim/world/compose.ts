/**
 * Room composition: a room is a PLAN of connected sub-areas — never a filled rectangle.
 *
 *   areas   glades / halls with a role: 'entry', 'heart' (the fighting space), 'glade' (secondary space on a
 *           flanking route), 'nook' (small dead end off the main path: something to discover), 'exit'
 *   links   organic corridors between areas (chokepoints, flanks); over pits they become bridges
 *   masses  things the fight flows around: rock islands, lakes, sink holes — and the landmark's footprint
 *   bands   ravines / rivers across the room with a few crossings
 *   walls   ruined wall runs with breaches (courtyards)
 *
 * `carvePlan` turns a plan into tiles. The outline follows a noise field, so edges are irregular but the clear
 * inner space of every area is guaranteed. Blueprints (./blueprints.ts) build plans; the dressing
 * (./dressing.ts) reads them again to place landmarks, cover, vignettes, trails and lights with intent.
 */
import { Tile, type RoomLayout } from '../api';
import type { Point } from './grid';
import { Noise } from './noise';

export type AreaRole = 'entry' | 'heart' | 'glade' | 'nook' | 'exit';

export interface Area {
  role: AreaRole;
  x: number;
  y: number;
  rx: number;
  ry: number;
  /** Built space (hall, court): straight edges with worn corners. Default: organic. */
  square?: boolean;
  /** Carved after masses and bands (an island in a lake). */
  late?: boolean;
}

export interface Link {
  a: Point;
  b: Point;
  width: number;
  /** Sideways bulge in metres (curved path). */
  bend?: number;
  /** Straight, clean corridor (halls). */
  square?: boolean;
  late?: boolean;
}

export interface Mass {
  x: number;
  y: number;
  rx: number;
  ry: number;
  tile: number;
  /** The room's landmark stands on / in this mass. */
  landmark?: boolean;
}

export interface Band {
  pts: Point[];
  width: number;
  tile: number;
  /** Crossings at the relative position t (0..1) along the band. */
  crossings: { t: number; width: number; tile: number }[];
}

export interface WallRun {
  a: Point;
  b: Point;
  /** Openings as [from, to] in metres from `a`. */
  gaps: [number, number][];
}

export interface RoomPlan {
  blueprint: string;
  /** Tile the whole room starts with: Wall (carved into rock / forest) or Pit … (islands). */
  ground: number;
  areas: Area[];
  links: Link[];
  masses: Mass[];
  bands: Band[];
  walls: WallRun[];
  /** Floor of the area enclosed by `walls` (paved court). */
  court?: { x: number; y: number; rx: number; ry: number };
  spawn: Point;
  /** Door positions, west to east. */
  exits: Point[];
}

export function emptyPlan(blueprint: string, ground: number = Tile.Wall): RoomPlan {
  return { blueprint, ground, areas: [], links: [], masses: [], bands: [], walls: [], spawn: { x: 0, y: 0 }, exits: [] };
}

/** First area with a role (or null). */
export function areaOf(plan: RoomPlan | null, role: AreaRole): Area | null {
  if (plan) for (const a of plan.areas) if (a.role === role) return a;
  return null;
}

export interface CarveOpts {
  /** Outline displacement in metres (organic areas). Default 1.7. */
  rough?: number;
  seed: number;
  /** Cells that must not be touched. */
  protect?: Uint8Array;
}

/** Margin of solid cells around the room (doors may cut closer to the north wall). */
const M = 2;

function solid(t: number): boolean {
  return t === Tile.Wall || t === Tile.Void;
}

export function carvePlan(l: RoomLayout, plan: RoomPlan, o: CarveOpts): void {
  const noise = new Noise(o.seed);
  const w = l.w;
  const h = l.h;
  l.tiles.fill(Tile.Wall);
  if (plan.ground !== Tile.Wall) {
    // an abyss with an irregular rock frame
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const d = Math.min(x, y, w - 1 - x, h - 1 - y);
        if (d > 1.2 + noise.fbm(x * 0.21, y * 0.21) * 1.6) l.tiles[y * w + x] = plan.ground;
      }
    }
  }
  const rough = o.rough ?? 1.7;
  for (const a of plan.areas) if (!a.late) carveArea(l, a, noise, rough);
  for (const k of plan.links) if (!k.late) carveLink(l, k, noise);
  for (const b of plan.bands) carveBand(l, b, noise);
  for (const m of plan.masses) carveMass(l, m, noise);
  if (plan.court) paveCourt(l, plan.court, noise);
  for (const r of plan.walls) carveWallRun(l, r, noise);
  for (const a of plan.areas) if (a.late) carveArea(l, a, noise, rough * 0.4);
  for (const k of plan.links) if (k.late) carveLink(l, k, noise);
  tidy(l);
  if (o.protect) for (let i = 0; i < o.protect.length; i++) if (o.protect[i]) l.tiles[i] = Tile.Wall;
}

function carveArea(l: RoomLayout, a: Area, noise: Noise, rough: number): void {
  const pad = rough + 1;
  const x0 = Math.max(M, Math.floor(a.x - a.rx - pad));
  const x1 = Math.min(l.w - 1 - M, Math.ceil(a.x + a.rx + pad));
  const y0 = Math.max(M, Math.floor(a.y - a.ry - pad));
  const y1 = Math.min(l.h - 1 - M, Math.ceil(a.y + a.ry + pad));
  const small = Math.min(a.rx, a.ry);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = Math.abs(x + 0.5 - a.x) / a.rx;
      const dy = Math.abs(y + 0.5 - a.y) / a.ry;
      let open: boolean;
      if (a.square) {
        // straight walls; corners crumble away
        const corner = dx * dx * dx * dx + dy * dy * dy * dy;
        open = dx <= 1 && dy <= 1 && corner < 1.55 + noise.at(x * 0.45, y * 0.45) * 0.35;
      } else {
        const d = Math.sqrt(dx * dx + dy * dy);
        open = d < 1 + (noise.fbm(x * 0.19, y * 0.19) * rough) / small;
      }
      if (open) l.tiles[y * l.w + x] = Tile.Floor;
    }
  }
}

function paintDisc(l: RoomLayout, x: number, y: number, r: number, fn: (i: number) => void): void {
  const xa = Math.max(1, Math.floor(x - r));
  const xb = Math.min(l.w - 2, Math.ceil(x + r));
  const ya = Math.max(1, Math.floor(y - r));
  const yb = Math.min(l.h - 2, Math.ceil(y + r));
  for (let cy = ya; cy <= yb; cy++) {
    for (let cx = xa; cx <= xb; cx++) {
      const dx = cx + 0.5 - x;
      const dy = cy + 0.5 - y;
      if (dx * dx + dy * dy <= r * r) fn(cy * l.w + cx);
    }
  }
}

/** Turn a cell into ground: rock becomes floor, holes get a bridge, lava a causeway. */
export function openCell(l: RoomLayout, i: number): void {
  const t = l.tiles[i];
  if (solid(t)) l.tiles[i] = Tile.Floor;
  else if (t === Tile.Pit) l.tiles[i] = Tile.Bridge;
  else if (t === Tile.Lava) l.tiles[i] = Tile.FloorAlt;
}

export function carveLink(l: RoomLayout, k: Link, noise: Noise): void {
  const dx = k.b.x - k.a.x;
  const dy = k.b.y - k.a.y;
  const d = Math.sqrt(dx * dx + dy * dy) || 1;
  // control point of the curve, pushed sideways
  const mx = (k.a.x + k.b.x) / 2 + (-dy / d) * (k.bend ?? 0) * 2;
  const my = (k.a.y + k.b.y) / 2 + (dx / d) * (k.bend ?? 0) * 2;
  const steps = Math.max(2, Math.ceil(d * 2));
  const open = (i: number): void => openCell(l, i);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const s = 1 - t;
    const x = s * s * k.a.x + 2 * s * t * mx + t * t * k.b.x;
    const y = s * s * k.a.y + 2 * s * t * my + t * t * k.b.y;
    const r = k.width / 2 + (k.square ? 0 : Math.max(-0.25, noise.at(x * 0.35 + 40, y * 0.35)) * 0.7);
    paintDisc(l, x, y, r, open);
  }
}

function carveMass(l: RoomLayout, m: Mass, noise: Noise): void {
  const x0 = Math.max(M, Math.floor(m.x - m.rx - 2));
  const x1 = Math.min(l.w - 1 - M, Math.ceil(m.x + m.rx + 2));
  const y0 = Math.max(M, Math.floor(m.y - m.ry - 2));
  const y1 = Math.min(l.h - 1 - M, Math.ceil(m.y + m.ry + 2));
  const small = Math.min(m.rx, m.ry);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = y * l.w + x;
      if (solid(l.tiles[i])) continue;
      const dx = (x + 0.5 - m.x) / m.rx;
      const dy = (y + 0.5 - m.y) / m.ry;
      if (Math.sqrt(dx * dx + dy * dy) < 1 + (noise.fbm(x * 0.3 + 70, y * 0.3) * Math.min(1, small * 0.3)) / small) l.tiles[i] = m.tile;
    }
  }
}

function polyAt(pts: readonly Point[], t: number, out: { x: number; y: number; nx: number; ny: number }): void {
  const n = pts.length - 1;
  const f = Math.max(0, Math.min(0.9999, t)) * n;
  const i = Math.floor(f);
  const k = f - i;
  // smooth interpolation (Catmull-Rom through the points)
  const p0 = pts[Math.max(0, i - 1)];
  const p1 = pts[i];
  const p2 = pts[i + 1];
  const p3 = pts[Math.min(n, i + 2)];
  const k2 = k * k;
  const k3 = k2 * k;
  const c = (a: number, b: number, d: number, e: number): number => 0.5 * (2 * b + (d - a) * k + (2 * a - 5 * b + 4 * d - e) * k2 + (3 * b - a - 3 * d + e) * k3);
  const g = (a: number, b: number, d: number, e: number): number => 0.5 * (d - a + 2 * (2 * a - 5 * b + 4 * d - e) * k + 3 * (3 * b - a - 3 * d + e) * k2);
  out.x = c(p0.x, p1.x, p2.x, p3.x);
  out.y = c(p0.y, p1.y, p2.y, p3.y);
  const tx = g(p0.x, p1.x, p2.x, p3.x);
  const ty = g(p0.y, p1.y, p2.y, p3.y);
  const len = Math.sqrt(tx * tx + ty * ty) || 1;
  out.nx = -ty / len;
  out.ny = tx / len;
}

function carveBand(l: RoomLayout, b: Band, noise: Noise): void {
  const at = { x: 0, y: 0, nx: 0, ny: 0 };
  let len = 0;
  for (let i = 1; i < b.pts.length; i++) len += Math.hypot(b.pts[i].x - b.pts[i - 1].x, b.pts[i].y - b.pts[i - 1].y);
  const steps = Math.ceil(len * 2);
  for (let i = 0; i <= steps; i++) {
    polyAt(b.pts, i / steps, at);
    const r = b.width / 2 + noise.at(at.x * 0.28 + 9, at.y * 0.28) * 0.6;
    paintDisc(l, at.x, at.y, r, (c) => {
      if (!solid(l.tiles[c])) l.tiles[c] = b.tile;
    });
  }
  for (const c of b.crossings) {
    polyAt(b.pts, c.t, at);
    // snap to the dominant axis: bridges read best when they are straight
    const vertical = Math.abs(at.ny) >= Math.abs(at.nx);
    const half = c.width / 2;
    const reach = b.width / 2 + 2.4;
    const x0 = Math.floor(at.x - (vertical ? half : reach) + 0.5);
    const y0 = Math.floor(at.y - (vertical ? reach : half) + 0.5);
    const cw = Math.round(vertical ? c.width : reach * 2);
    const ch = Math.round(vertical ? reach * 2 : c.width);
    for (let y = y0; y < y0 + ch; y++) {
      for (let x = x0; x < x0 + cw; x++) {
        if (x < M || y < M || x >= l.w - M || y >= l.h - M) continue;
        const i = y * l.w + x;
        if (l.tiles[i] === b.tile) l.tiles[i] = c.tile;
        else if (solid(l.tiles[i])) l.tiles[i] = Tile.Floor;
      }
    }
  }
}

function paveCourt(l: RoomLayout, c: { x: number; y: number; rx: number; ry: number }, noise: Noise): void {
  for (let y = Math.floor(c.y - c.ry); y <= Math.floor(c.y + c.ry); y++) {
    for (let x = Math.floor(c.x - c.rx); x <= Math.floor(c.x + c.rx); x++) {
      if (x < 1 || y < 1 || x >= l.w - 1 || y >= l.h - 1) continue;
      const i = y * l.w + x;
      if (l.tiles[i] === Tile.Floor && noise.fbm(x * 0.33 - 20, y * 0.33) > -0.42) l.tiles[i] = Tile.FloorAlt;
    }
  }
}

/** Cells of a wall run (without its gaps), in order. */
export function wallCells(l: RoomLayout, r: WallRun): Point[] {
  const out: Point[] = [];
  const dx = r.b.x - r.a.x;
  const dy = r.b.y - r.a.y;
  const d = Math.sqrt(dx * dx + dy * dy) || 1;
  for (let s = 0; s <= d; s += 1) {
    if (r.gaps.some((g) => s >= g[0] && s <= g[1])) continue;
    const x = Math.floor(r.a.x + (dx / d) * s);
    const y = Math.floor(r.a.y + (dy / d) * s);
    if (x < M || y < M || x >= l.w - M || y >= l.h - M) continue;
    out.push({ x: x + 0.5, y: y + 0.5 });
  }
  return out;
}

function carveWallRun(l: RoomLayout, r: WallRun, noise: Noise): void {
  for (const p of wallCells(l, r)) {
    if (noise.at(p.x * 0.6 + 5, p.y * 0.6) < -0.72) continue; // a stone has fallen out
    l.tiles[Math.floor(p.y) * l.w + Math.floor(p.x)] = Tile.Wall;
  }
}

/** Remove one-cell spikes and pimples so that outlines read as drawn, not as noise. */
function tidy(l: RoomLayout): void {
  const w = l.w;
  const src = l.tiles.slice();
  for (let y = 1; y < l.h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const s = solid(src[i]);
      let n = 0;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) if ((ox !== 0 || oy !== 0) && solid(src[i + oy * w + ox])) n++;
      if (!s && n >= 6 && src[i] === Tile.Floor) l.tiles[i] = Tile.Wall;
      else if (s && n <= 1 && x >= M && y >= M && x < w - M && y < l.h - M && n === 0) l.tiles[i] = Tile.Floor;
    }
  }
}
