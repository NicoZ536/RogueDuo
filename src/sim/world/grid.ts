/**
 * Room layout builder utilities (pure functions on RoomLayout). Generators for regions, arenas, the hub and
 * the training hall are composed from these. Cell size is 1 m; cell (cx, cy) covers [cx, cx+1) × [cy, cy+1).
 */
import type { RoomType, SceneId } from '../../shared/ids';
import type { Rng } from '../../shared/rng';
import { Tile, type HazardInst, type LightInst, type PropInst, type RoomLayout } from '../api';
import { tileBlocksMove } from '../movement';

export interface LayoutOpts {
  roomId?: number;
  theme?: string;
  seed?: number;
  /** Initial tile for every cell (default Floor). */
  fill?: number;
  weather?: string;
  darkness?: number;
}

export interface Point {
  x: number;
  y: number;
}

export function createLayout(w: number, h: number, scene: SceneId, roomType: RoomType, opts?: LayoutOpts): RoomLayout {
  const tiles = new Uint8Array(w * h);
  if (opts?.fill) tiles.fill(opts.fill);
  return {
    roomId: opts?.roomId ?? 0,
    scene,
    roomType,
    theme: opts?.theme ?? 'default',
    seed: opts?.seed ?? 0,
    w,
    h,
    tiles,
    props: [],
    hazards: [],
    lights: [],
    spawns: [
      { x: w / 2 - 0.8, y: h / 2 },
      { x: w / 2 + 0.8, y: h / 2 },
    ],
    weather: opts?.weather ?? 'none',
    darkness: opts?.darkness ?? 0,
    tags: { center: { x: w / 2, y: h / 2 } },
  };
}

export function inBounds(l: RoomLayout, cx: number, cy: number): boolean {
  return cx >= 0 && cy >= 0 && cx < l.w && cy < l.h;
}
export function getTile(l: RoomLayout, cx: number, cy: number): number {
  return inBounds(l, cx, cy) ? l.tiles[cy * l.w + cx] : Tile.Void;
}
export function setTile(l: RoomLayout, cx: number, cy: number, tile: number): void {
  if (inBounds(l, cx, cy)) l.tiles[cy * l.w + cx] = tile;
}

/** Fill the rectangle of cells [x0, x0+w) × [y0, y0+h). */
export function fillRect(l: RoomLayout, x0: number, y0: number, w: number, h: number, tile: number): void {
  const xa = Math.max(0, Math.floor(x0));
  const ya = Math.max(0, Math.floor(y0));
  const xb = Math.min(l.w, Math.floor(x0 + w));
  const yb = Math.min(l.h, Math.floor(y0 + h));
  for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) l.tiles[y * l.w + x] = tile;
}
/** Carve floor (or another walkable tile) into a rectangle. */
export function carveRect(l: RoomLayout, x0: number, y0: number, w: number, h: number, tile: number = Tile.Floor): void {
  fillRect(l, x0, y0, w, h, tile);
}
/** Fill all cells whose centre lies within the ellipse. */
export function fillEllipse(l: RoomLayout, cx: number, cy: number, rx: number, ry: number, tile: number): void {
  const xa = Math.max(0, Math.floor(cx - rx));
  const xb = Math.min(l.w - 1, Math.ceil(cx + rx));
  const ya = Math.max(0, Math.floor(cy - ry));
  const yb = Math.min(l.h - 1, Math.ceil(cy + ry));
  for (let y = ya; y <= yb; y++) {
    for (let x = xa; x <= xb; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) l.tiles[y * l.w + x] = tile;
    }
  }
}
export function fillCircle(l: RoomLayout, cx: number, cy: number, r: number, tile: number): void {
  fillEllipse(l, cx, cy, r, r, tile);
}
export function carveCircle(l: RoomLayout, cx: number, cy: number, r: number, tile: number = Tile.Floor): void {
  fillEllipse(l, cx, cy, r, r, tile);
}
export function carveEllipse(l: RoomLayout, cx: number, cy: number, rx: number, ry: number, tile: number = Tile.Floor): void {
  fillEllipse(l, cx, cy, rx, ry, tile);
}

/** Surround the room with a wall border of the given thickness. */
export function borderWalls(l: RoomLayout, thickness = 1, tile: number = Tile.Wall): void {
  for (let y = 0; y < l.h; y++) {
    for (let x = 0; x < l.w; x++) {
      if (x < thickness || y < thickness || x >= l.w - thickness || y >= l.h - thickness) l.tiles[y * l.w + x] = tile;
    }
  }
}

/** Replace every `from` tile that touches a walkable cell (4-neighbourhood) by `to` — e.g. Void → Wall outlines. */
export function outline(l: RoomLayout, from: number, to: number): void {
  const src = l.tiles.slice();
  for (let y = 0; y < l.h; y++) {
    for (let x = 0; x < l.w; x++) {
      if (src[y * l.w + x] !== from) continue;
      let touch = false;
      for (let oy = -1; oy <= 1 && !touch; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          if (ox === 0 && oy === 0) continue;
          const nx = x + ox;
          const ny = y + oy;
          if (nx < 0 || ny < 0 || nx >= l.w || ny >= l.h) continue;
          if (!tileBlocksMove(src[ny * l.w + nx], false)) {
            touch = true;
            break;
          }
        }
      }
      if (touch) l.tiles[y * l.w + x] = to;
    }
  }
}

/** Carve a straight corridor of the given width between two points (L-shaped when not axis aligned). */
export function carveCorridor(l: RoomLayout, x0: number, y0: number, x1: number, y1: number, width = 3, tile: number = Tile.Floor): void {
  const hw = width / 2;
  const xa = Math.min(x0, x1);
  const xb = Math.max(x0, x1);
  fillRect(l, xa - hw, y0 - hw, xb - xa + width, width, tile);
  const ya = Math.min(y0, y1);
  const yb = Math.max(y0, y1);
  fillRect(l, x1 - hw, ya - hw, width, yb - ya + width, tile);
}

/**
 * Flood fill over walkable cells starting at world position (sx, sy).
 * Returns a mask (1 = reached) and the number of reached cells.
 */
export function floodFill(l: RoomLayout, sx: number, sy: number, flying = false): { mask: Uint8Array; count: number } {
  const mask = new Uint8Array(l.w * l.h);
  const cx = Math.floor(sx);
  const cy = Math.floor(sy);
  if (!inBounds(l, cx, cy) || tileBlocksMove(l.tiles[cy * l.w + cx], flying)) return { mask, count: 0 };
  const queue = new Int32Array(l.w * l.h);
  let head = 0;
  let tail = 0;
  queue[tail++] = cy * l.w + cx;
  mask[cy * l.w + cx] = 1;
  while (head < tail) {
    const c = queue[head++];
    const x = c % l.w;
    const y = (c / l.w) | 0;
    if (x > 0) visit(c - 1);
    if (x < l.w - 1) visit(c + 1);
    if (y > 0) visit(c - l.w);
    if (y < l.h - 1) visit(c + l.w);
  }
  return { mask, count: tail };

  function visit(n: number): void {
    if (mask[n] || tileBlocksMove(l.tiles[n], flying)) return;
    mask[n] = 1;
    queue[tail++] = n;
  }
}

/** True if every point can be reached from the first one on foot. */
export function isConnected(l: RoomLayout, points: readonly Point[], flying = false): boolean {
  if (points.length < 2) return true;
  const { mask } = floodFill(l, points[0].x, points[0].y, flying);
  for (let i = 1; i < points.length; i++) {
    const cx = Math.floor(points[i].x);
    const cy = Math.floor(points[i].y);
    if (!inBounds(l, cx, cy) || !mask[cy * l.w + cx]) return false;
  }
  return true;
}

/** Carve corridors so that every point becomes reachable from the first one. Returns the number of corridors carved. */
export function ensureConnected(l: RoomLayout, points: readonly Point[], width = 3): number {
  let carved = 0;
  for (let i = 1; i < points.length; i++) {
    if (isConnected(l, [points[0], points[i]])) continue;
    carveCorridor(l, points[0].x, points[0].y, points[i].x, points[i].y, width);
    carved++;
  }
  return carved;
}

/** Fraction of walkable cells that are reachable from (sx, sy). */
export function reachableFraction(l: RoomLayout, sx: number, sy: number): number {
  let walk = 0;
  for (let i = 0; i < l.tiles.length; i++) if (!tileBlocksMove(l.tiles[i], false)) walk++;
  return walk === 0 ? 0 : floodFill(l, sx, sy).count / walk;
}

export function countTiles(l: RoomLayout, tile: number): number {
  let n = 0;
  for (let i = 0; i < l.tiles.length; i++) if (l.tiles[i] === tile) n++;
  return n;
}

/** Is a circle of radius `clearance` around the world point free of blocking tiles? */
export function isFreePoint(l: RoomLayout, x: number, y: number, clearance = 0.5): boolean {
  const x0 = Math.floor(x - clearance);
  const x1 = Math.floor(x + clearance);
  const y0 = Math.floor(y - clearance);
  const y1 = Math.floor(y + clearance);
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      if (!inBounds(l, cx, cy) || tileBlocksMove(l.tiles[cy * l.w + cx], false)) return false;
    }
  }
  return true;
}

export interface FreeCellOpts {
  /** Keep this far from the room border (default 1). */
  margin?: number;
  /** Required free radius around the point (default 0.6). */
  clearance?: number;
  /** Circles to stay out of (spawns, doors, other placements). */
  avoid?: readonly { x: number; y: number; r: number }[];
  /** Only accept points on these tiles (default: any walkable non-hazard tile: Floor, FloorAlt, Bridge). */
  tiles?: readonly number[];
  /** Restrict to a rectangle in world units. */
  area?: { x: number; y: number; w: number; h: number };
  /** Only accept points reachable according to this flood-fill mask. */
  mask?: Uint8Array;
  tries?: number;
}

const DEFAULT_TILES: readonly number[] = [Tile.Floor, Tile.FloorAlt, Tile.Bridge];

/** Random free point (cell centre with jitter), or null if none was found within `tries`. */
export function randomFreeCell(l: RoomLayout, rng: Rng, opts?: FreeCellOpts): Point | null {
  const margin = opts?.margin ?? 1;
  const clearance = opts?.clearance ?? 0.6;
  const tiles = opts?.tiles ?? DEFAULT_TILES;
  const ax = opts?.area ? opts.area.x : margin;
  const ay = opts?.area ? opts.area.y : margin;
  const aw = opts?.area ? opts.area.w : l.w - margin * 2;
  const ah = opts?.area ? opts.area.h : l.h - margin * 2;
  const tries = opts?.tries ?? 60;
  for (let t = 0; t < tries; t++) {
    const x = ax + rng.next() * aw;
    const y = ay + rng.next() * ah;
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    if (!inBounds(l, cx, cy)) continue;
    if (!tiles.includes(l.tiles[cy * l.w + cx])) continue;
    if (opts?.mask && !opts.mask[cy * l.w + cx]) continue;
    if (!isFreePoint(l, x, y, clearance)) continue;
    let ok = true;
    if (opts?.avoid) {
      for (const a of opts.avoid) {
        const dx = x - a.x;
        const dy = y - a.y;
        if (dx * dx + dy * dy < a.r * a.r) {
          ok = false;
          break;
        }
      }
    }
    if (ok) return { x, y };
  }
  return null;
}

/** Up to `count` random free points that keep at least `spacing` metres from each other. */
export function randomFreeCells(l: RoomLayout, rng: Rng, count: number, spacing: number, opts?: FreeCellOpts): Point[] {
  const out: Point[] = [];
  const avoid: { x: number; y: number; r: number }[] = opts?.avoid ? opts.avoid.slice() : [];
  for (let i = 0; i < count; i++) {
    const p = randomFreeCell(l, rng, { ...opts, avoid });
    if (!p) break;
    out.push(p);
    avoid.push({ x: p.x, y: p.y, r: spacing });
  }
  return out;
}

export function addProp(l: RoomLayout, def: string, x: number, y: number, opts?: { rot?: number; scale?: number; variant?: number }): PropInst {
  const p: PropInst = { def, x, y, rot: opts?.rot ?? 0, scale: opts?.scale ?? 1, variant: opts?.variant ?? 0, ent: 0 };
  l.props.push(p);
  return p;
}

export interface ScatterOpts extends FreeCellOpts {
  /** Minimum distance between scattered props (default 2). */
  spacing?: number;
  scale?: [number, number];
  /** Random rotation (default true). */
  rotate?: boolean;
}

/** Scatter `count` props (ids picked uniformly from `defs`) on free cells. Returns the placed props. */
export function scatterProps(l: RoomLayout, rng: Rng, defs: string | readonly string[], count: number, opts?: ScatterOpts): PropInst[] {
  const list = typeof defs === 'string' ? [defs] : defs;
  const avoid: { x: number; y: number; r: number }[] = opts?.avoid ? opts.avoid.slice() : [];
  for (const s of l.spawns) avoid.push({ x: s.x, y: s.y, r: 2.5 });
  const spacing = opts?.spacing ?? 2;
  const out: PropInst[] = [];
  for (let i = 0; i < count; i++) {
    const p = randomFreeCell(l, rng, { ...opts, avoid });
    if (!p) break;
    const scale = opts?.scale ? rng.range(opts.scale[0], opts.scale[1]) : 1;
    out.push(addProp(l, rng.pick(list), p.x, p.y, { rot: opts?.rotate === false ? 0 : rng.range(0, Math.PI * 2), scale, variant: rng.int(0, 255) }));
    avoid.push({ x: p.x, y: p.y, r: spacing });
  }
  return out;
}

export function addLight(l: RoomLayout, x: number, y: number, color: number, intensity = 1, radius = 6, z = 2.5, flicker?: number): LightInst {
  const light: LightInst = { x, y, z, color, intensity, radius, flicker };
  l.lights.push(light);
  return light;
}

/** Add a hazard instance with an automatically assigned id (stable within the room). */
export function addHazard(l: RoomLayout, def: string, shape: 'circle' | 'rect', x: number, y: number, r: number, opts?: { h?: number; rot?: number; dir?: number; phase?: number }): HazardInst {
  let id = 1;
  for (const h of l.hazards) if (h.id >= id) id = h.id + 1;
  const hz: HazardInst = { id, def, shape, x, y, r, h: opts?.h, rot: opts?.rot, dir: opts?.dir, phase: opts?.phase };
  l.hazards.push(hz);
  return hz;
}

export function setTag(l: RoomLayout, name: string, x: number, y: number): void {
  l.tags[name] = { x, y };
}
export function setSpawns(l: RoomLayout, p0: Point, p1?: Point): void {
  l.spawns = [
    { x: p0.x, y: p0.y },
    p1 ? { x: p1.x, y: p1.y } : { x: p0.x + 1.4, y: p0.y },
  ];
}

/** ASCII dump for tests / debugging ('#' wall, '.' floor, ' ' void, 'o' pit, '~' water, digits for other tiles). */
export function layoutToAscii(l: RoomLayout): string {
  const ch: Record<number, string> = { [Tile.Floor]: '.', [Tile.Wall]: '#', [Tile.Pit]: 'o', [Tile.Water]: '~', [Tile.Void]: ' ', [Tile.FloorAlt]: ',' };
  let s = '';
  for (let y = 0; y < l.h; y++) {
    for (let x = 0; x < l.w; x++) {
      const t = l.tiles[y * l.w + x];
      s += ch[t] ?? String(t % 10);
    }
    s += '\n';
  }
  return s;
}

/** A plain walled rectangular room — the simplest possible layout. */
export function simpleRoom(w: number, h: number, scene: SceneId, roomType: RoomType, opts?: LayoutOpts): RoomLayout {
  const l = createLayout(w, h, scene, roomType, opts);
  borderWalls(l, 1);
  l.spawns = [
    { x: w / 2 - 0.9, y: h - 3.5 },
    { x: w / 2 + 0.9, y: h - 3.5 },
  ];
  return l;
}
