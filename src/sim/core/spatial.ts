/**
 * Uniform-grid spatial hash for actors. Rebuilt once per tick (cheap: one pass over the actor list),
 * queried by projectiles, AoE hits, targeting and AI. No allocations after warm-up.
 */
import type { Actor } from './entities';

const CELL = 2;
const INV = 1 / CELL;

export class SpatialHash {
  private cols = 1;
  private rows = 1;
  private head = new Int32Array(1);
  private next = new Int32Array(256);
  private items: Actor[] = [];
  private count = 0;

  resize(w: number, h: number): void {
    this.cols = Math.max(1, Math.ceil(w * INV) + 1);
    this.rows = Math.max(1, Math.ceil(h * INV) + 1);
    const n = this.cols * this.rows;
    if (this.head.length < n) this.head = new Int32Array(n);
    this.head.fill(-1);
    this.count = 0;
  }

  /** Rebuild from the given list; only `alive` actors are inserted. */
  rebuild(actors: readonly Actor[]): void {
    const n = this.cols * this.rows;
    const head = this.head;
    for (let i = 0; i < n; i++) head[i] = -1;
    if (this.next.length < actors.length) this.next = new Int32Array(Math.max(actors.length, this.next.length * 2));
    const items = this.items;
    let c = 0;
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      if (!a.alive) continue;
      let cx = (a.x * INV) | 0;
      let cy = (a.y * INV) | 0;
      if (cx < 0) cx = 0;
      else if (cx >= this.cols) cx = this.cols - 1;
      if (cy < 0) cy = 0;
      else if (cy >= this.rows) cy = this.rows - 1;
      const cell = cy * this.cols + cx;
      items[c] = a;
      this.next[c] = head[cell];
      head[cell] = c;
      c++;
    }
    this.count = c;
  }

  /**
   * Collect alive actors whose circle overlaps the query circle. `team` < 0 matches every team.
   * Appends to `out` starting at index 0 and returns the number found (out.length is set).
   */
  query(x: number, y: number, r: number, team: number, out: Actor[]): number {
    let n = 0;
    // actors are inserted by centre: pad by the largest plausible radius
    const pad = r + 2.5;
    let x0 = ((x - pad) * INV) | 0;
    let x1 = ((x + pad) * INV) | 0;
    let y0 = ((y - pad) * INV) | 0;
    let y1 = ((y + pad) * INV) | 0;
    if (x0 < 0) x0 = 0;
    if (y0 < 0) y0 = 0;
    if (x1 >= this.cols) x1 = this.cols - 1;
    if (y1 >= this.rows) y1 = this.rows - 1;
    const head = this.head;
    const next = this.next;
    const items = this.items;
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        let i = head[cy * this.cols + cx];
        while (i >= 0) {
          const a = items[i];
          i = next[i];
          if (team >= 0 && a.team !== team) continue;
          if (!a.alive) continue;
          const dx = a.x - x;
          const dy = a.y - y;
          const rr = r + a.radius;
          if (dx * dx + dy * dy <= rr * rr) out[n++] = a;
        }
      }
    }
    out.length = n;
    return n;
  }
}
