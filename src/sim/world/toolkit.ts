/**
 * Shape grammars and placement helpers for room generators (pure functions on RoomLayout + Rng).
 * Region generators compose these: carve a shape, keep the main area, then place cover, props, hazards and lights.
 *
 * Conventions: players enter from the south (high y), exits lie on the north side (low y). Cell size is 1 m.
 */
import { DB } from '../../data/registry';
import type { Rng } from '../../shared/rng';
import { Tile, type RoomLayout } from '../api';
import { tileBlocksMove } from '../movement';
import { addHazard, addLight, addProp, carveCorridor, fillEllipse, fillRect, floodFill, inBounds, type Point } from './grid';

export interface Circle {
  x: number;
  y: number;
  r: number;
}

export const ROOM_MIN_W = 24;
export const ROOM_MIN_H = 16;
export const ROOM_MAX_W = 52;
export const ROOM_MAX_H = 40;

export function clampRoomSize(w: number, h: number): { w: number; h: number } {
  return {
    w: Math.max(ROOM_MIN_W, Math.min(ROOM_MAX_W, Math.round(w))),
    h: Math.max(ROOM_MIN_H, Math.min(ROOM_MAX_H, Math.round(h))),
  };
}

export function isWalkable(l: RoomLayout, cx: number, cy: number): boolean {
  return inBounds(l, cx, cy) && !tileBlocksMove(l.tiles[cy * l.w + cx], false);
}

// ─────────────────────────────────────────────────────────────────────────────
// Shapes
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Organic blob via cellular automata: the interior is seeded with random walls, smoothed `steps` times
 * (a cell becomes wall when ≥ 5 of its 8 neighbours are walls). A central ellipse is always kept open.
 * The layout must be wall-filled or will be overwritten inside the margin.
 */
export function carveBlob(l: RoomLayout, rng: Rng, opts?: { fill?: number; steps?: number; margin?: number; core?: number }): void {
  const fill = opts?.fill ?? 0.42;
  const steps = opts?.steps ?? 4;
  const m = opts?.margin ?? 2;
  const w = l.w;
  const h = l.h;
  const cx = w / 2;
  const cy = h / 2;
  const core = opts?.core ?? 0.45;
  let cur = new Uint8Array(w * h);
  let nxt = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (x < m || y < m || x >= w - m || y >= h - m) {
        cur[i] = 1;
        continue;
      }
      const dx = (x + 0.5 - cx) / (w / 2 - m);
      const dy = (y + 0.5 - cy) / (h / 2 - m);
      const d = dx * dx + dy * dy;
      // open core, increasingly solid towards the rim
      cur[i] = d < core * core ? 0 : rng.next() < fill + (d > 0.8 ? 0.25 : 0) ? 1 : 0;
    }
  }
  for (let s = 0; s < steps; s++) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (x < m || y < m || x >= w - m || y >= h - m) {
          nxt[i] = 1;
          continue;
        }
        let n = 0;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) if ((ox !== 0 || oy !== 0) && cur[(y + oy) * w + x + ox]) n++;
        nxt[i] = n >= 5 ? 1 : n <= 2 ? 0 : cur[i];
      }
    }
    const t = cur;
    cur = nxt;
    nxt = t;
  }
  for (let i = 0; i < w * h; i++) l.tiles[i] = cur[i] ? Tile.Wall : Tile.Floor;
}

/** Rectangular hall with optional chamfered corners and side alcoves. */
export function carveHall(l: RoomLayout, rng: Rng, opts?: { margin?: number; chamfer?: number; alcoves?: number }): void {
  const m = opts?.margin ?? 2;
  l.tiles.fill(Tile.Wall);
  fillRect(l, m, m, l.w - m * 2, l.h - m * 2, Tile.Floor);
  const ch = opts?.chamfer ?? 0;
  if (ch > 0) {
    for (let k = 0; k < ch; k++) {
      const len = ch - k;
      fillRect(l, m, m + k, len, 1, Tile.Wall);
      fillRect(l, l.w - m - len, m + k, len, 1, Tile.Wall);
      fillRect(l, m, l.h - m - 1 - k, len, 1, Tile.Wall);
      fillRect(l, l.w - m - len, l.h - m - 1 - k, len, 1, Tile.Wall);
    }
  }
  const alcoves = opts?.alcoves ?? 0;
  for (let i = 0; i < alcoves; i++) {
    // shallow wall niches that break up the long sides
    const left = rng.chance(0.5);
    const y = rng.int(m + 3, l.h - m - 6);
    fillRect(l, left ? m : l.w - m - 2, y, 2, 3, Tile.Wall);
  }
}

/** Ellipse arena (rim cells stay walls). */
export function carveArena(l: RoomLayout, rx: number, ry: number): void {
  l.tiles.fill(Tile.Wall);
  fillEllipse(l, l.w / 2, l.h / 2, rx, ry, Tile.Floor);
}

/**
 * Islands on a non-walkable sea (Pit by default) joined by bridges: one island per waypoint, consecutive
 * waypoints are connected. Returns the island centres.
 */
export function carveIslands(l: RoomLayout, rng: Rng, points: readonly Point[], opts?: { sea?: number; radius?: [number, number]; bridge?: number; bridgeTile?: number }): Circle[] {
  const sea = opts?.sea ?? Tile.Pit;
  const m = 1;
  l.tiles.fill(Tile.Wall);
  fillRect(l, m, m, l.w - m * 2, l.h - m * 2, sea);
  const out: Circle[] = [];
  const rr = opts?.radius ?? [3.5, 5.5];
  for (const p of points) {
    const r = rng.range(rr[0], rr[1]);
    out.push({ x: p.x, y: p.y, r });
  }
  const bw = opts?.bridge ?? 3;
  const bt = opts?.bridgeTile ?? Tile.Bridge;
  for (let i = 1; i < out.length; i++) carveCorridor(l, out[i - 1].x, out[i - 1].y, out[i].x, out[i].y, bw, bt);
  for (const c of out) fillEllipse(l, c.x, c.y, c.r, c.r * rng.range(0.8, 1), Tile.Floor);
  // keep the outermost ring solid
  for (let y = 0; y < l.h; y++) {
    for (let x = 0; x < l.w; x++) if (x < m || y < m || x >= l.w - m || y >= l.h - m) l.tiles[y * l.w + x] = Tile.Wall;
  }
  return out;
}

/**
 * Winding path from south to north through `nodes` clearings. Returns the clearing circles (south first).
 */
export function carvePath(l: RoomLayout, rng: Rng, opts?: { nodes?: number; width?: number; clearing?: [number, number] }): Circle[] {
  const nodes = Math.max(2, opts?.nodes ?? 4);
  const width = opts?.width ?? 5;
  const cr = opts?.clearing ?? [3.5, 5.5];
  l.tiles.fill(Tile.Wall);
  const out: Circle[] = [];
  const m = 3;
  for (let i = 0; i < nodes; i++) {
    const t = i / (nodes - 1);
    const y = l.h - m - 3 - t * (l.h - m * 2 - 6);
    const r = rng.range(cr[0], cr[1]);
    const lo = m + r;
    const hi = l.w - m - r;
    const x = i === 0 ? l.w / 2 : lo + rng.next() * Math.max(0, hi - lo);
    out.push({ x, y, r: Math.min(r, y - 1.5, l.h - y - 1.5) });
  }
  for (let i = 1; i < out.length; i++) carveWobble(l, rng, out[i - 1], out[i], width);
  for (const c of out) fillEllipse(l, c.x, c.y, c.r, c.r * 0.85, Tile.Floor);
  frame(l, 1);
  return out;
}

/** Corridor made of overlapping discs between two points (organic, never thinner than `width`). */
export function carveWobble(l: RoomLayout, rng: Rng, a: Point, b: Point, width: number, tile: number = Tile.Floor): void {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  const steps = Math.max(1, Math.ceil(d / 0.8));
  const r = width / 2;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const wob = Math.sin(t * Math.PI) * rng.range(-0.6, 0.6);
    const x = a.x + dx * t + (-dy / (d || 1)) * wob;
    const y = a.y + dy * t + (dx / (d || 1)) * wob;
    fillEllipse(l, x, y, r, r, tile);
  }
}

/** Force a solid wall frame of the given thickness. */
export function frame(l: RoomLayout, thickness = 1): void {
  for (let y = 0; y < l.h; y++) {
    for (let x = 0; x < l.w; x++) {
      if (x < thickness || y < thickness || x >= l.w - thickness || y >= l.h - thickness) l.tiles[y * l.w + x] = Tile.Wall;
    }
  }
}

/** Fill every walkable cell that is not reachable from (sx, sy) with `tile`. Returns the reachable mask. */
export function keepReachable(l: RoomLayout, sx: number, sy: number, tile: number = Tile.Wall): Uint8Array {
  const { mask } = floodFill(l, sx, sy);
  for (let i = 0; i < l.tiles.length; i++) {
    if (!mask[i] && !tileBlocksMove(l.tiles[i], false)) l.tiles[i] = tile;
  }
  return mask;
}

/** Nearest walkable cell centre to a point (spiral search), or null. */
export function nearestWalkable(l: RoomLayout, x: number, y: number, maxR = 12): Point | null {
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  if (isWalkable(l, cx, cy)) return { x: cx + 0.5, y: cy + 0.5 };
  for (let r = 1; r <= maxR; r++) {
    let best: Point | null = null;
    let bd = Infinity;
    for (let oy = -r; oy <= r; oy++) {
      for (let ox = -r; ox <= r; ox++) {
        if (Math.max(Math.abs(ox), Math.abs(oy)) !== r) continue;
        if (!isWalkable(l, cx + ox, cy + oy)) continue;
        const d = ox * ox + oy * oy;
        if (d < bd) {
          bd = d;
          best = { x: cx + ox + 0.5, y: cy + oy + 0.5 };
        }
      }
    }
    if (best) return best;
  }
  return null;
}

/**
 * Make `b` reachable from `a` on foot: when they are not connected, an L-shaped corridor is cut through walls
 * (pits and void become bridges). Returns true if something was carved.
 */
export function connect(l: RoomLayout, a: Point, b: Point, width = 3): boolean {
  const { mask } = floodFill(l, a.x, a.y);
  const bi = Math.floor(b.y) * l.w + Math.floor(b.x);
  if (mask[bi]) return false;
  const hw = width / 2;
  cut(l, Math.min(a.x, b.x) - hw, a.y - hw, Math.abs(b.x - a.x) + width, width);
  cut(l, b.x - hw, Math.min(a.y, b.y) - hw, width, Math.abs(b.y - a.y) + width);
  return true;
}

function cut(l: RoomLayout, x0: number, y0: number, w: number, h: number): void {
  const xa = Math.max(1, Math.floor(x0));
  const ya = Math.max(1, Math.floor(y0));
  const xb = Math.min(l.w - 1, Math.floor(x0 + w));
  const yb = Math.min(l.h - 1, Math.floor(y0 + h));
  for (let y = ya; y < yb; y++) {
    for (let x = xa; x < xb; x++) {
      const i = y * l.w + x;
      const t = l.tiles[i];
      if (t === Tile.Wall) l.tiles[i] = Tile.Floor;
      else if (t === Tile.Pit || t === Tile.Void) l.tiles[i] = Tile.Bridge;
    }
  }
}

/** Open a round pad of plain floor (used around spawns, exits and staging anchors). */
export function clearPad(l: RoomLayout, x: number, y: number, r: number, tile: number = Tile.Floor): void {
  const xa = Math.max(1, Math.floor(x - r));
  const xb = Math.min(l.w - 2, Math.ceil(x + r));
  const ya = Math.max(1, Math.floor(y - r));
  const yb = Math.min(l.h - 2, Math.ceil(y + r));
  for (let cy = ya; cy <= yb; cy++) {
    for (let cx = xa; cx <= xb; cx++) {
      const dx = cx + 0.5 - x;
      const dy = cy + 0.5 - y;
      if (dx * dx + dy * dy <= r * r) l.tiles[cy * l.w + cx] = tile;
    }
  }
}

/** Replace `from` tiles inside an ellipse by `to` (pools, moss patches, floor patterns). */
export function paintEllipse(l: RoomLayout, cx: number, cy: number, rx: number, ry: number, from: number, to: number): number {
  let n = 0;
  const xa = Math.max(1, Math.floor(cx - rx));
  const xb = Math.min(l.w - 2, Math.ceil(cx + rx));
  const ya = Math.max(1, Math.floor(cy - ry));
  const yb = Math.min(l.h - 2, Math.ceil(cy + ry));
  for (let y = ya; y <= yb; y++) {
    for (let x = xa; x <= xb; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy > 1) continue;
      const i = y * l.w + x;
      if (l.tiles[i] === from) {
        l.tiles[i] = to;
        n++;
      }
    }
  }
  return n;
}

/** Random organic patches of `to` on `from` tiles (water pools, alt floor, ice, sand …). */
export function paintPatches(l: RoomLayout, rng: Rng, count: number, from: number, to: number, size: [number, number], keepOut: readonly Circle[]): void {
  for (let i = 0; i < count; i++) {
    const x = rng.range(3, l.w - 3);
    const y = rng.range(3, l.h - 3);
    const rx = rng.range(size[0], size[1]);
    const ry = rx * rng.range(0.6, 1);
    if (hitsAny(keepOut, x, y, Math.max(rx, ry))) continue;
    paintEllipse(l, x, y, rx, ry, from, to);
  }
}

export function hitsAny(circles: readonly Circle[], x: number, y: number, r: number): boolean {
  for (let i = 0; i < circles.length; i++) {
    const c = circles[i];
    const dx = x - c.x;
    const dy = y - c.y;
    const rr = r + c.r;
    if (dx * dx + dy * dy < rr * rr) return true;
  }
  return false;
}

// ─────────────────────────────────────────────────────────────────────────────
// Placement
// ─────────────────────────────────────────────────────────────────────────────

const PLAIN: readonly number[] = [Tile.Floor, Tile.FloorAlt];

export interface PlaceOpts {
  /** Circles that must stay free (spawns, exits, anchors, earlier placements). */
  keepOut: Circle[];
  /** Minimum distance between the placed things themselves. */
  spacing?: number;
  /** Distance to the nearest blocking tile required around the point. */
  clearance?: number;
  /** Allowed ground tiles (default Floor / FloorAlt). */
  tiles?: readonly number[];
  /** Only inside this mask (flood fill of the main area). */
  mask?: Uint8Array;
  tries?: number;
  /** Add each placed point (with `spacing`) to keepOut so later passes avoid it (default true). */
  reserve?: boolean;
  /** Restrict to a rectangle in world units. */
  area?: { x: number; y: number; w: number; h: number };
}

/** Find up to `count` free points honouring keep-out circles, spacing and clearance. */
export function pickPoints(l: RoomLayout, rng: Rng, count: number, o: PlaceOpts): Point[] {
  const out: Point[] = [];
  const tiles = o.tiles ?? PLAIN;
  const clearance = o.clearance ?? 0.6;
  const spacing = o.spacing ?? 2;
  const tries = o.tries ?? 24;
  const ax = o.area ? o.area.x : 1.5;
  const ay = o.area ? o.area.y : 1.5;
  const aw = o.area ? o.area.w : l.w - 3;
  const ah = o.area ? o.area.h : l.h - 3;
  for (let n = 0; n < count; n++) {
    for (let t = 0; t < tries; t++) {
      const x = ax + rng.next() * aw;
      const y = ay + rng.next() * ah;
      const cx = Math.floor(x);
      const cy = Math.floor(y);
      if (!inBounds(l, cx, cy)) continue;
      const i = cy * l.w + cx;
      if (!tiles.includes(l.tiles[i])) continue;
      if (o.mask && !o.mask[i]) continue;
      if (clearance > 0 && !clearOfWalls(l, x, y, clearance)) continue;
      if (hitsAny(o.keepOut, x, y, 0)) continue;
      let ok = true;
      for (let k = 0; k < out.length; k++) {
        const dx = out[k].x - x;
        const dy = out[k].y - y;
        if (dx * dx + dy * dy < spacing * spacing) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      out.push({ x, y });
      break;
    }
  }
  if (o.reserve !== false) for (const p of out) o.keepOut.push({ x: p.x, y: p.y, r: spacing * 0.5 });
  return out;
}

/** True if no blocking tile lies within `r` of the point. */
export function clearOfWalls(l: RoomLayout, x: number, y: number, r: number): boolean {
  const x0 = Math.floor(x - r);
  const x1 = Math.floor(x + r);
  const y0 = Math.floor(y - r);
  const y1 = Math.floor(y + r);
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      if (!inBounds(l, cx, cy)) return false;
      if (!tileBlocksMove(l.tiles[cy * l.w + cx], false)) continue;
      const px = x < cx ? cx : x > cx + 1 ? cx + 1 : x;
      const py = y < cy ? cy : y > cy + 1 ? cy + 1 : y;
      if ((x - px) * (x - px) + (y - py) * (y - py) < r * r) return false;
    }
  }
  return true;
}

export interface ScatterSpec {
  /** PropDef ids (uniform pick). */
  defs: readonly string[];
  /** Props per 100 m² of walkable floor. */
  density: number;
  spacing: number;
  /** Collision radius used for the keep-out reservation (0 for decoration). */
  radius?: number;
  clearance?: number;
  scale?: [number, number];
  tiles?: readonly number[];
  /** Hard cap. */
  max?: number;
}

/** Scatter props by density (per 100 m² walkable area) with spacing. Returns the number placed. */
export function scatterByDensity(l: RoomLayout, rng: Rng, spec: ScatterSpec, keepOut: Circle[], walkableArea: number, mask?: Uint8Array): number {
  let count = Math.round((walkableArea / 100) * spec.density);
  if (spec.max !== undefined && count > spec.max) count = spec.max;
  if (count <= 0) return 0;
  const blocking = (spec.radius ?? 0) > 0;
  const pts = pickPoints(l, rng, count, {
    keepOut,
    spacing: spec.spacing,
    clearance: spec.clearance ?? (blocking ? (spec.radius ?? 0) + 1.2 : 0.3),
    tiles: spec.tiles,
    mask,
    reserve: false,
    tries: 14,
  });
  for (const p of pts) {
    const scale = spec.scale ? rng.range(spec.scale[0], spec.scale[1]) : 1;
    addProp(l, rng.pick(spec.defs), p.x, p.y, { rot: rng.range(0, Math.PI * 2), scale, variant: rng.int(0, 255) });
    // blocking props reserve room for a 0.45 m circle to pass between them
    if (blocking) keepOut.push({ x: p.x, y: p.y, r: (spec.radius ?? 0) * scale + 1.3 });
  }
  return pts.length;
}

/** Largest collision radius of a rim prop (keeps it clear of the 0.45 m walk mask of the neighbouring cells). */
export const RIM_MAX_RADIUS = 1.2;

/** Props standing in the wall ring right next to walkable cells (tree lines, cliffs): purely visual. */
export function decorateRim(l: RoomLayout, rng: Rng, defs: readonly string[], chance: number, scale: [number, number] = [0.9, 1.3]): number {
  let n = 0;
  for (let y = 1; y < l.h - 1; y++) {
    for (let x = 1; x < l.w - 1; x++) {
      const i = y * l.w + x;
      if (l.tiles[i] !== Tile.Wall) continue;
      // wall cell with a walkable neighbour two cells away but none adjacent → the prop stands fully inside the wall mass
      if (isWalkable(l, x - 1, y) || isWalkable(l, x + 1, y) || isWalkable(l, x, y - 1) || isWalkable(l, x, y + 1)) continue;
      if (!(isWalkable(l, x - 2, y) || isWalkable(l, x + 2, y) || isWalkable(l, x, y - 2) || isWalkable(l, x, y + 2))) continue;
      if (!rng.chance(chance)) continue;
      const def = rng.pick(defs);
      // the trunk must stay inside the wall mass: nearest walkable cell edge is 1.5 m away
      const radius = DB.props.find(def)?.radius ?? 0;
      let sc = rng.range(scale[0], scale[1]);
      if (radius * sc > RIM_MAX_RADIUS) sc = RIM_MAX_RADIUS / radius;
      addProp(l, def, x + 0.5, y + 0.5, { rot: rng.range(0, Math.PI * 2), scale: sc, variant: rng.int(0, 255) });
      n++;
    }
  }
  return n;
}

/** Solid pillars (wall cells) on a symmetric grid inside a rectangle; cells near keep-out circles are skipped. */
export function placePillars(l: RoomLayout, x0: number, y0: number, w: number, h: number, stepX: number, stepY: number, keepOut: Circle[], size = 1, prop?: string): Point[] {
  const out: Point[] = [];
  for (let y = y0; y <= y0 + h; y += stepY) {
    for (let x = x0; x <= x0 + w; x += stepX) {
      const cx = Math.floor(x);
      const cy = Math.floor(y);
      const px = cx + size / 2;
      const py = cy + size / 2;
      if (hitsAny(keepOut, px, py, size)) continue;
      let ok = true;
      for (let oy = -1; oy <= size && ok; oy++) for (let ox = -1; ox <= size; ox++) if (!isWalkable(l, cx + ox, cy + oy)) ok = false;
      if (!ok) continue;
      fillRect(l, cx, cy, size, size, Tile.Wall);
      if (prop) addProp(l, prop, px, py, { variant: (cx * 31 + cy * 17) & 255 });
      keepOut.push({ x: px, y: py, r: size * 0.75 + 1.2 });
      out.push({ x: px, y: py });
    }
  }
  return out;
}

export interface HazardSpec {
  def: string;
  count: number;
  radius: [number, number];
  /** Extra distance kept from spawns / exits / anchors on top of the radius (fairness margin, default 2). */
  margin?: number;
  spacing?: number;
  tiles?: readonly number[];
  shape?: 'circle' | 'rect';
}

/**
 * Place hazards with fairness margins: never on top of (or within `margin` of) the keep-out circles, which
 * must contain the spawns, exits and staging anchors. Phases are randomised so hazards do not pulse in sync.
 */
export function placeHazards(l: RoomLayout, rng: Rng, spec: HazardSpec, keepOut: readonly Circle[], mask?: Uint8Array): number {
  const margin = spec.margin ?? 2;
  const fair: Circle[] = [];
  for (const c of keepOut) fair.push({ x: c.x, y: c.y, r: c.r + margin });
  for (const h of l.hazards) fair.push({ x: h.x, y: h.y, r: h.r + 0.5 });
  let n = 0;
  for (let i = 0; i < spec.count; i++) {
    const r = rng.range(spec.radius[0], spec.radius[1]);
    const local: Circle[] = [];
    for (const c of fair) local.push({ x: c.x, y: c.y, r: c.r + r });
    const p = pickPoints(l, rng, 1, { keepOut: local, spacing: spec.spacing ?? r * 2 + 1, clearance: 0.5, tiles: spec.tiles, mask, reserve: false, tries: 18 })[0];
    if (!p) continue;
    addHazard(l, spec.def, spec.shape ?? 'circle', p.x, p.y, r, { phase: rng.range(0, 4), h: spec.shape === 'rect' ? r * rng.range(0.5, 1) : undefined });
    fair.push({ x: p.x, y: p.y, r: r + 0.5 });
    n++;
  }
  return n;
}

/** Light sources on random free cells (optionally with a prop such as a lantern under each light). */
export function placeLights(l: RoomLayout, rng: Rng, count: number, color: number, intensity: number, radius: number, keepOut: Circle[], opts?: { prop?: string; propRadius?: number; spacing?: number; flicker?: number; z?: number; mask?: Uint8Array }): Point[] {
  const blocking = (opts?.propRadius ?? 0) > 0;
  const pts = pickPoints(l, rng, count, { keepOut, spacing: opts?.spacing ?? radius * 0.9, clearance: blocking ? 1.6 : 0.4, mask: opts?.mask, reserve: false });
  for (const p of pts) {
    addLight(l, p.x, p.y, color, intensity, radius, opts?.z ?? 2.2, opts?.flicker);
    if (opts?.prop) addProp(l, opts.prop, p.x, p.y, { variant: rng.int(0, 255) });
    if (blocking) keepOut.push({ x: p.x, y: p.y, r: (opts?.propRadius ?? 0) + 1.3 });
  }
  return pts;
}

/** Number of walkable cells (= m²). */
export function walkableArea(l: RoomLayout): number {
  let n = 0;
  for (let i = 0; i < l.tiles.length; i++) if (!tileBlocksMove(l.tiles[i], false)) n++;
  return n;
}
