/**
 * AI navigation: one flow field (BFS distance field on the tile grid) per player and movement class
 * (ground / flying). All enemies share the fields; a field is recomputed lazily when somebody asks for it,
 * at most every NAV_INTERVAL seconds and only if the player changed cell or the room changed.
 * Unlike core/nav.ts the fields also treat large blocking props (trees, pillars) as obstacles and exist in a
 * flying variant that ignores pits. Large bodies (radius ≥ WIDE_RADIUS: stags, wardens, bosses) use a 'wide'
 * ground field that keeps a cell of clearance to walls and props; where only a narrow way exists they fall back
 * to the normal field.
 */
import type { RoomLayout } from '../api';
import type { World } from '../core/world';
import { walkable } from '../core/nav';
import { circleBlocked, tileBlocksMove } from '../movement';

export const NAV_INTERVAL = 0.25;
const UNREACHED = 0xffff;
/** Props with a collision radius below this are walked around by plain circle push-out. */
const PROP_MIN_RADIUS = 0.2;
/**
 * A cell counts as blocked if a normal body (radius ≈ 0.45) does not fit between its centre and a prop. This is
 * the rule the room generators validate reachability with (world/validate.ts), so every room is connected in it.
 */
const PROP_PAD = 0.4;
/** Bodies from this radius on prefer the wide field. */
export const WIDE_RADIUS = 0.7;
/** Extra clearance around props in the wide field. */
const WIDE_PROP_PAD = 0.7;

export class NavField {
  private dist = new Uint16Array(0);
  private queue = new Int32Array(0);
  private blocked = new Uint8Array(0);
  private tight = new Uint8Array(0);
  private w = 0;
  private h = 0;
  /** Goal cell of the last computation (-1 = never). */
  cell = -1;
  serial = -1;
  layout: RoomLayout | null = null;
  /** Sim time of the last computation. */
  stamp = -100;
  /** Number of computations (tests / profiling). */
  computes = 0;

  compute(world: World, tx: number, ty: number, flying: boolean, wide = false): void {
    // a goal squeezed in between props may be cut off by the clearance rule: then ignore the padding
    if (this.flood(world, tx, ty, flying, wide, wide ? WIDE_PROP_PAD : PROP_PAD) < 12 && !wide) this.flood(world, tx, ty, flying, false, 0);
    this.computes++;
  }

  /** Breadth-first flood from the goal. Returns the number of cells reached. */
  private flood(world: World, tx: number, ty: number, flying: boolean, wide: boolean, pad: number): number {
    const layout = world.layout;
    const w = layout.w;
    const h = layout.h;
    const n = w * h;
    if (this.dist.length < n) {
      this.dist = new Uint16Array(n);
      this.queue = new Int32Array(n);
      this.blocked = new Uint8Array(n);
      if (wide) this.tight = new Uint8Array(n);
    }
    this.w = w;
    this.h = h;
    const dist = this.dist;
    const q = this.queue;
    const blocked = this.blocked;
    const tiles = layout.tiles;
    for (let i = 0; i < n; i++) {
      dist[i] = UNREACHED;
      blocked[i] = tileBlocksMove(tiles[i], flying) ? 1 : 0;
    }
    // large props block cells whose centre they cover
    const props = layout.props;
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      const pr = world.propRadius(p.def) * p.scale;
      if (pr < PROP_MIN_RADIUS) continue;
      const r = pr + pad;
      if (p.ent !== 0 && world.deadProps.has(p.ent)) continue;
      const x0 = Math.max(0, Math.floor(p.x - r));
      const x1 = Math.min(w - 1, Math.floor(p.x + r));
      const y0 = Math.max(0, Math.floor(p.y - r));
      const y1 = Math.min(h - 1, Math.floor(p.y + r));
      for (let cy = y0; cy <= y1; cy++) {
        for (let cx = x0; cx <= x1; cx++) {
          const dx = cx + 0.5 - p.x;
          const dy = cy + 0.5 - p.y;
          if (dx * dx + dy * dy <= r * r) blocked[cy * w + cx] = 1;
        }
      }
    }
    if (wide) this.widen(world, flying);
    const cx = Math.min(w - 1, Math.max(0, Math.floor(tx)));
    const cy = Math.min(h - 1, Math.max(0, Math.floor(ty)));
    const start = cy * w + cx;
    this.cell = start;
    this.serial = world.roomSerial;
    this.layout = layout;
    this.stamp = world.time;
    let head = 0;
    let tail = 0;
    dist[start] = 0;
    q[tail++] = start;
    while (head < tail) {
      const c = q[head++];
      const d = dist[c] + 1;
      const x = c % w;
      const y = (c / w) | 0;
      if (x > 0 && dist[c - 1] === UNREACHED && blocked[c - 1] === 0) {
        dist[c - 1] = d;
        q[tail++] = c - 1;
      }
      if (x < w - 1 && dist[c + 1] === UNREACHED && blocked[c + 1] === 0) {
        dist[c + 1] = d;
        q[tail++] = c + 1;
      }
      if (y > 0 && dist[c - w] === UNREACHED && blocked[c - w] === 0) {
        dist[c - w] = d;
        q[tail++] = c - w;
      }
      if (y < h - 1 && dist[c + w] === UNREACHED && blocked[c + w] === 0) {
        dist[c + w] = d;
        q[tail++] = c + w;
      }
    }
    return tail;
  }

  /** Block every cell that has a blocking tile among its eight neighbours. */
  private widen(world: World, flying: boolean): void {
    const w = this.w;
    const h = this.h;
    const tiles = world.layout.tiles;
    const blocked = this.blocked;
    const tight = this.tight;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let t = 0;
        for (let oy = -1; oy <= 1 && t === 0; oy++) {
          const ny = y + oy;
          if (ny < 0 || ny >= h) {
            t = 1;
            break;
          }
          for (let ox = -1; ox <= 1; ox++) {
            const nx = x + ox;
            if (nx < 0 || nx >= w || tileBlocksMove(tiles[ny * w + nx], flying)) {
              t = 1;
              break;
            }
          }
        }
        tight[y * w + x] = t;
      }
    }
    for (let i = 0; i < w * h; i++) if (tight[i] !== 0) blocked[i] = 1;
  }

  /** Path distance in cells from (x, y) to the goal, or -1 if unreachable. */
  distance(x: number, y: number): number {
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    if (cx < 0 || cy < 0 || cx >= this.w || cy >= this.h) return -1;
    const d = this.dist[cy * this.w + cx];
    return d === UNREACHED ? -1 : d;
  }

  /**
   * Unit direction (written to `out`) to walk from (x, y) towards the goal. Returns false when the goal is
   * unreachable from here or already reached.
   */
  direction(x: number, y: number, out: { x: number; y: number }): boolean {
    const w = this.w;
    const h = this.h;
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    if (cx < 0 || cy < 0 || cx >= w || cy >= h) return false;
    const dist = this.dist;
    const here = dist[cy * w + cx];
    if (here === 0) return false;
    let best = here;
    let bx = 0;
    let by = 0;
    for (let oy = -1; oy <= 1; oy++) {
      const ny = cy + oy;
      if (ny < 0 || ny >= h) continue;
      for (let ox = -1; ox <= 1; ox++) {
        if (ox === 0 && oy === 0) continue;
        const nx = cx + ox;
        if (nx < 0 || nx >= w) continue;
        const d = dist[ny * w + nx];
        if (d >= best) continue;
        // no diagonal corner cutting
        if (ox !== 0 && oy !== 0 && (dist[cy * w + nx] === UNREACHED || dist[ny * w + cx] === UNREACHED)) continue;
        best = d;
        bx = ox;
        by = oy;
      }
    }
    if (bx === 0 && by === 0) return false;
    const tx = cx + bx + 0.5 - x;
    const ty = cy + by + 0.5 - y;
    const l = Math.sqrt(tx * tx + ty * ty) || 1;
    out.x = tx / l;
    out.y = ty / l;
    return true;
  }
}

class AiNav {
  readonly ground: [NavField, NavField] = [new NavField(), new NavField()];
  readonly air: [NavField, NavField] = [new NavField(), new NavField()];
  readonly wide: [NavField, NavField] = [new NavField(), new NavField()];
}

const navs = new WeakMap<World, AiNav>();

/**
 * Flow field towards player `index` for ground or flying movers, refreshed on demand (throttled).
 * `wide` selects the ground field with clearance for large bodies. Returns null when the player does not exist.
 */
export function navField(w: World, index: number, flying: boolean, wide = false): NavField | null {
  const p = w.players[index];
  if (!p) return null;
  let nav = navs.get(w);
  if (!nav) {
    nav = new AiNav();
    navs.set(w, nav);
  }
  const f = (flying ? nav.air : wide ? nav.wide : nav.ground)[index];
  const spacious = wide && !flying;
  const a = p.actor;
  const layout = w.layout;
  if (f.layout !== layout) f.compute(w, a.x, a.y, flying, spacious);
  else if (w.time - f.stamp >= NAV_INTERVAL) {
    const cell = Math.min(layout.h - 1, Math.max(0, Math.floor(a.y))) * layout.w + Math.min(layout.w - 1, Math.max(0, Math.floor(a.x)));
    if (cell !== f.cell || f.serial !== w.roomSerial) f.compute(w, a.x, a.y, flying, spacious);
  }
  return f;
}

/**
 * Path direction towards player `index` for a mover of radius `r` at (x, y): large bodies follow the wide field
 * and fall back to the normal one where it does not reach. Returns false when there is no way (or already there).
 */
export function pathDirection(w: World, index: number, x: number, y: number, r: number, flying: boolean, out: { x: number; y: number }): boolean {
  if (r >= WIDE_RADIUS && !flying) {
    const wide = navField(w, index, false, true);
    if (wide && wide.direction(x, y, out)) return true;
  }
  const f = navField(w, index, flying);
  return !!f && f.direction(x, y, out);
}

/**
 * Can a circle of radius `r` walk straight from a to b? Tiles like core `walkable`, plus the blocking props:
 * running head-on into a tree and sliding around it is what wedges bodies between two trunks.
 */
export function clearPath(w: World, ax: number, ay: number, bx: number, by: number, r: number, flying: boolean): boolean {
  if (!walkable(w.layout, ax, ay, bx, by, flying, r + 0.05)) return false;
  const props = w.layout.props;
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  if (l2 < 1e-6) return true;
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    const px = p.x - ax;
    const py = p.y - ay;
    const along = px * dx + py * dy;
    if (along <= 0) continue; // behind the walker
    const pr = w.propRadius(p.def) * p.scale;
    if (pr < 0.2) continue;
    if (p.ent !== 0 && w.deadProps.has(p.ent)) continue;
    const k = along > l2 ? 1 : along / l2;
    const ox = px - dx * k;
    const oy = py - dy * k;
    // brushing past is fine (the push-out slides along), a head-on collision is not
    const min = pr + r * 0.7;
    if (ox * ox + oy * oy < min * min) return false;
  }
  return true;
}

/** Is a circle clear of blocking tiles and props? */
export function standsFree(w: World, x: number, y: number, r: number, flying: boolean): boolean {
  if (circleBlocked(w.layout, x, y, r, flying)) return false;
  const props = w.layout.props;
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    const pr = w.propRadius(p.def) * p.scale;
    if (pr <= 0 || (p.ent !== 0 && w.deadProps.has(p.ent))) continue;
    const dx = x - p.x;
    const dy = y - p.y;
    if (dx * dx + dy * dy < (pr + r) * (pr + r)) return false;
  }
  return true;
}
