/**
 * Cheap navigation: one BFS distance field per player on the room grid (rooms are at most 52×40 cells),
 * refreshed a few times per second. Enemies use the straight line when it is walkable and fall back to the
 * field's gradient otherwise. Other agents can create additional FlowFields for custom goals.
 */
import { tileBlocksMove } from '../movement';
import type { RoomLayout } from '../api';
import type { World } from './world';

const UNREACHED = 0xffff;

export class FlowField {
  private dist = new Uint16Array(0);
  private queue = new Int32Array(0);
  private w = 0;
  private h = 0;
  /** Cell the field was computed for (-1 = never). */
  cell = -1;
  serial = -1;

  compute(layout: RoomLayout, tx: number, ty: number, flying = false): void {
    const w = layout.w;
    const h = layout.h;
    const n = w * h;
    if (this.dist.length < n) {
      this.dist = new Uint16Array(n);
      this.queue = new Int32Array(n);
    }
    this.w = w;
    this.h = h;
    const dist = this.dist;
    const q = this.queue;
    dist.fill(UNREACHED, 0, n);
    const cx = Math.min(w - 1, Math.max(0, Math.floor(tx)));
    const cy = Math.min(h - 1, Math.max(0, Math.floor(ty)));
    const start = cy * w + cx;
    this.cell = start;
    let head = 0;
    let tail = 0;
    dist[start] = 0;
    q[tail++] = start;
    const tiles = layout.tiles;
    while (head < tail) {
      const c = q[head++];
      const d = dist[c] + 1;
      const x = c % w;
      const y = (c / w) | 0;
      if (x > 0 && dist[c - 1] === UNREACHED && !tileBlocksMove(tiles[c - 1], flying)) {
        dist[c - 1] = d;
        q[tail++] = c - 1;
      }
      if (x < w - 1 && dist[c + 1] === UNREACHED && !tileBlocksMove(tiles[c + 1], flying)) {
        dist[c + 1] = d;
        q[tail++] = c + 1;
      }
      if (y > 0 && dist[c - w] === UNREACHED && !tileBlocksMove(tiles[c - w], flying)) {
        dist[c - w] = d;
        q[tail++] = c - w;
      }
      if (y < h - 1 && dist[c + w] === UNREACHED && !tileBlocksMove(tiles[c + w], flying)) {
        dist[c + w] = d;
        q[tail++] = c + w;
      }
    }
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
   * Direction (unit vector written to `out`) to walk from (x, y) towards the goal. Returns false when the
   * goal is unreachable or already reached.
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
    // aim at the centre of the chosen neighbour cell
    const tx = cx + bx + 0.5 - x;
    const ty = cy + by + 0.5 - y;
    const l = Math.sqrt(tx * tx + ty * ty) || 1;
    out.x = tx / l;
    out.y = ty / l;
    return true;
  }
}

/** Per-world navigation data: flow fields towards both players (ground and flying). */
export class Nav {
  readonly toPlayer: [FlowField, FlowField] = [new FlowField(), new FlowField()];
  private turn = 0;

  /** Refresh at most one field per call when its player changed cell or the room changed. */
  update(w: World): void {
    if (w.tick % 6 !== 0) return;
    for (let k = 0; k < 2; k++) {
      const i = (this.turn + k) & 1;
      const p = w.players[i];
      if (!p) continue;
      const f = this.toPlayer[i];
      const cell = Math.floor(p.actor.y) * w.layout.w + Math.floor(p.actor.x);
      if (f.cell === cell && f.serial === w.roomSerial) continue;
      f.compute(w.layout, p.actor.x, p.actor.y, false);
      f.serial = w.roomSerial;
      this.turn = i + 1;
      return;
    }
  }
}

function lineFree(layout: RoomLayout, ax: number, ay: number, bx: number, by: number, flying: boolean): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const steps = Math.max(1, Math.ceil(dist / 0.45));
  const w = layout.w;
  const h = layout.h;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const cx = Math.floor(ax + dx * t);
    const cy = Math.floor(ay + dy * t);
    if (cx < 0 || cy < 0 || cx >= w || cy >= h) return false;
    if (tileBlocksMove(layout.tiles[cy * w + cx], flying)) return false;
  }
  return true;
}

/**
 * True if a circle of the given radius can walk the straight line a→b (tiles only): the centre line and both
 * edges of the swept corridor must be free, so actors do not get caught on wall corners.
 */
export function walkable(layout: RoomLayout, ax: number, ay: number, bx: number, by: number, flying: boolean, radius = 0): boolean {
  if (!lineFree(layout, ax, ay, bx, by, flying)) return false;
  if (radius <= 0) return true;
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 1e-4) return true;
  const ox = (-dy / d) * radius;
  const oy = (dx / d) * radius;
  return lineFree(layout, ax + ox, ay + oy, bx + ox, by + oy, flying) && lineFree(layout, ax - ox, ay - oy, bx - ox, by - oy, flying);
}
