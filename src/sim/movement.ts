/**
 * Shared character movement — used by the authoritative simulation for players AND by the client for
 * prediction of the local player. Keep it free of any simulation state: it only depends on the room layout.
 *
 * Model: on normal ground the stick is the velocity (full speed on the first tick, short brake when it is released),
 * on ice the velocity follows sluggishly; then the circle is moved with axis-separated collision against blocking tiles and
 * blocking props (sliding along walls).
 */
import type { RoomLayout } from './api';
import { Tile } from './api';

export interface MoveState {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface MoveParams {
  /** Current maximum speed in m/s (already includes slows, haste, cast move factor). */
  speed: number;
  radius: number;
  /** Ignores pits (flying / dashing over gaps). */
  flying?: boolean;
  /** Inverts the stick (confuse). */
  inverted?: boolean;
  /** Grip override: 1 = slippery whatever the tile (zones of black ice), -1 = sure-footed on Tile.Ice. */
  slip?: number;
}

/** Collision radius per PropDef id, provided by whoever owns the data registry (sim / client). */
export type PropRadiusFn = (propDef: string) => number;

/** Braking on normal ground: from a run (6 m/s) to a stand in 0.05 s. Starting and turning are immediate. */
const BRAKE_GROUND = 125; // m/s²
const ACCEL_ICE = 7;
const SAND_FACTOR = 0.55;
const WATER_FACTOR = 0.82;

export function tileAt(layout: RoomLayout, x: number, y: number): number {
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  if (cx < 0 || cy < 0 || cx >= layout.w || cy >= layout.h) return Tile.Void;
  return layout.tiles[cy * layout.w + cx] as number;
}

export function tileBlocksMove(tile: number, flying: boolean): boolean {
  if (tile === Tile.Wall || tile === Tile.Void) return true;
  if (tile === Tile.Pit) return !flying;
  return false;
}

export function tileBlocksShot(tile: number): boolean {
  return tile === Tile.Wall || tile === Tile.Void;
}

/** True if a circle at (x, y) overlaps a blocking tile. */
export function circleBlocked(layout: RoomLayout, x: number, y: number, r: number, flying: boolean): boolean {
  const x0 = Math.floor(x - r);
  const x1 = Math.floor(x + r);
  const y0 = Math.floor(y - r);
  const y1 = Math.floor(y + r);
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      let t: number;
      if (cx < 0 || cy < 0 || cx >= layout.w || cy >= layout.h) t = Tile.Void;
      else t = layout.tiles[cy * layout.w + cx] as number;
      if (!tileBlocksMove(t, flying)) continue;
      // closest point on the cell to the circle centre
      const px = x < cx ? cx : x > cx + 1 ? cx + 1 : x;
      const py = y < cy ? cy : y > cy + 1 ? cy + 1 : y;
      const dx = x - px;
      const dy = y - py;
      if (dx * dx + dy * dy < r * r - 1e-9) return true;
    }
  }
  return false;
}

/**
 * Blocking props of a layout, extracted once: rooms carry a few hundred decorative props without collision and
 * every moving actor asks every tick. Rebuilt when the prop list grows or shrinks (props never change in place).
 */
interface PropBlockers {
  count: number;
  radius: PropRadiusFn;
  /** Indices into layout.props and their collision radii. */
  idx: number[];
  r: number[];
}
const blockerCache = new WeakMap<RoomLayout, PropBlockers>();

function propBlockers(layout: RoomLayout, propRadius: PropRadiusFn): PropBlockers {
  let c = blockerCache.get(layout);
  if (c && c.count === layout.props.length && c.radius === propRadius) return c;
  c = { count: layout.props.length, radius: propRadius, idx: [], r: [] };
  for (let i = 0; i < layout.props.length; i++) {
    const p = layout.props[i]!;
    const r = propRadius(p.def) * p.scale;
    if (r <= 0) continue;
    c.idx.push(i);
    c.r.push(r);
  }
  blockerCache.set(layout, c);
  return c;
}

/**
 * Push a circle out of blocking props (static circles). Mutates `s`. Destroyed props (ent != 0 and listed in
 * `deadProps`) are skipped.
 */
export function resolveProps(layout: RoomLayout, s: MoveState, r: number, propRadius: PropRadiusFn, deadProps?: ReadonlySet<number>): void {
  const props = layout.props;
  if (props.length === 0) return;
  const blockers = propBlockers(layout, propRadius);
  for (let k = 0; k < blockers.idx.length; k++) {
    const p = props[blockers.idx[k]!]!;
    const min = blockers.r[k]! + r;
    const dx = s.x - p.x;
    const dy = s.y - p.y;
    const d2 = dx * dx + dy * dy;
    if (d2 >= min * min) continue;
    if (p.ent !== 0 && deadProps && deadProps.has(p.ent)) continue;
    const d = Math.sqrt(d2);
    if (d < 1e-5) {
      s.x += min;
      continue;
    }
    const push = (min - d) / d;
    s.x += dx * push;
    s.y += dy * push;
  }
}

/**
 * Advance one movement step.
 * @param mx,my stick vector (length <= 1)
 */
export function stepMovement(
  s: MoveState,
  mx: number,
  my: number,
  p: MoveParams,
  layout: RoomLayout,
  dt: number,
  propRadius?: PropRadiusFn,
  deadProps?: ReadonlySet<number>,
): void {
  let ix = p.inverted ? -mx : mx;
  let iy = p.inverted ? -my : my;
  const il = Math.sqrt(ix * ix + iy * iy);
  if (il > 1) {
    ix /= il;
    iy /= il;
  }

  const ground = tileAt(layout, s.x, s.y);
  let speed = p.speed;
  if (!p.flying) {
    if (ground === Tile.Sand) speed *= SAND_FACTOR;
    else if (ground === Tile.Water) speed *= WATER_FACTOR;
  }
  const ice = !p.flying && (p.slip ? p.slip > 0 : ground === Tile.Ice);

  const tx = ix * speed;
  const ty = iy * speed;
  const dvx = tx - s.vx;
  const dvy = ty - s.vy;
  const dv = Math.sqrt(dvx * dvx + dvy * dvy);
  // direct control: any stick input is the velocity right away; only letting go brakes over a few frames
  const maxDv = ice ? ACCEL_ICE * dt : tx !== 0 || ty !== 0 ? Infinity : BRAKE_GROUND * dt;
  if (dv <= maxDv || dv < 1e-6) {
    s.vx = tx;
    s.vy = ty;
  } else {
    s.vx += (dvx / dv) * maxDv;
    s.vy += (dvy / dv) * maxDv;
  }

  moveCircle(s, s.vx * dt, s.vy * dt, p.radius, layout, !!p.flying);
  if (propRadius) {
    resolveProps(layout, s, p.radius, propRadius, deadProps);
    // props may have pushed us into a wall: undo by re-resolving against tiles
    if (circleBlocked(layout, s.x, s.y, p.radius, !!p.flying)) pushOutOfTiles(s, p.radius, layout, !!p.flying);
  }
}

/** Last free position on a straight path: walls block, pits only block the landing (unless `flying`). Writes to `out`. */
export function sweepPath<T extends { x: number; y: number }>(layout: RoomLayout, x: number, y: number, dir: number, dist: number, r: number, flying: boolean, out: T): T {
  const cx = Math.cos(dir);
  const cy = Math.sin(dir);
  out.x = x;
  out.y = y;
  const steps = Math.max(1, Math.ceil(dist / 0.25));
  for (let i = 1; i <= steps; i++) {
    const d = (dist * i) / steps;
    const nx = x + cx * d;
    const ny = y + cy * d;
    if (circleBlocked(layout, nx, ny, r, true)) break;
    if (!circleBlocked(layout, nx, ny, r, flying)) {
      out.x = nx;
      out.y = ny;
    }
  }
  return out;
}

/** Move a circle by (dx, dy) with axis-separated collision; zeroes the blocked velocity component. */
export function moveCircle(s: MoveState, dx: number, dy: number, r: number, layout: RoomLayout, flying: boolean): void {
  // sub-step so fast movement (dashes) cannot tunnel through 1 m walls
  const dist = Math.sqrt(dx * dx + dy * dy);
  const steps = dist > 0.4 ? Math.ceil(dist / 0.4) : 1;
  const sx = dx / steps;
  const sy = dy / steps;
  for (let i = 0; i < steps; i++) {
    if (sx !== 0) {
      const nx = s.x + sx;
      if (!circleBlocked(layout, nx, s.y, r, flying)) s.x = nx;
      else s.vx = 0;
    }
    if (sy !== 0) {
      const ny = s.y + sy;
      if (!circleBlocked(layout, s.x, ny, r, flying)) s.y = ny;
      else s.vy = 0;
    }
  }
}

/** Emergency un-stuck: search outward for the nearest free spot (used after knockbacks / prop pushes). */
export function pushOutOfTiles(s: MoveState, r: number, layout: RoomLayout, flying: boolean): void {
  if (!circleBlocked(layout, s.x, s.y, r, flying)) return;
  for (let ring = 1; ring <= 12; ring++) {
    const d = ring * 0.25;
    for (let a = 0; a < 16; a++) {
      const ang = (a / 16) * Math.PI * 2;
      const nx = s.x + Math.cos(ang) * d;
      const ny = s.y + Math.sin(ang) * d;
      if (!circleBlocked(layout, nx, ny, r, flying)) {
        s.x = nx;
        s.y = ny;
        return;
      }
    }
  }
}

/** Grid ray cast: true if the straight segment a→b is free of shot-blocking tiles. */
export function lineOfSight(layout: RoomLayout, ax: number, ay: number, bx: number, by: number): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const steps = Math.max(1, Math.ceil(dist / 0.35));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (tileBlocksShot(tileAt(layout, ax + dx * t, ay + dy * t))) return false;
  }
  return true;
}
