/**
 * Built outlines for laid floors: turns the staircase of tile edges into the slanted, chamfered edge a mason would
 * have cut. A flight of steps becomes one straight slant through the middle of its treads, long runs stay exactly
 * where the tiles are and only lose their corners, so what one sees and where one can walk never differ by more
 * than half a tile. Edges that lean against masonry keep their square corners. Pure functions, deterministic.
 */

/** One closed outline in metres (flat xy); the enclosed ground lies on the right hand (clockwise on screen). */
export type Outline = number[];

/** Longest run (tiles) that still counts as a step of a staircase. */
const STEP = 3;
/** How far a corner is cut back (metres). */
const CHAMFER = 0.5;

interface Run {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  soft: boolean;
  /** Turn at the end of the run: > 0 right (convex), < 0 left. */
  turn: number;
}

/**
 * Outlines of all cells with `inside`. `soft(inner, outer)` (cell indices, outer -1 beyond the grid) says whether an
 * edge is open ground on both sides and may be smoothed; default: every edge.
 */
export function outlines(w: number, h: number, inside: (i: number) => boolean, soft?: (inner: number, outer: number) => boolean): Outline[] {
  const at = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && inside(y * w + x);
  // directed unit edges around every cell, clockwise on screen (y down): top →, right ↓, bottom ←, left ↑
  const stride = w + 1;
  const DX = [1, 0, -1, 0];
  const DY = [0, 1, 0, -1];
  const next = new Uint8Array(stride * (h + 1)); // bit d: an edge leaves this corner in direction d
  const softBits = new Uint8Array(stride * (h + 1));
  const add = (x: number, y: number, d: number, inner: number, ox: number, oy: number): void => {
    const c = y * stride + x;
    next[c] = (next[c] as number) | (1 << d);
    const outer = ox < 0 || oy < 0 || ox >= w || oy >= h ? -1 : oy * w + ox;
    if (!soft || soft(inner, outer)) softBits[c] = (softBits[c] as number) | (1 << d);
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!at(x, y)) continue;
    const i = y * w + x;
    if (!at(x, y - 1)) add(x, y, 0, i, x, y - 1);
    if (!at(x + 1, y)) add(x + 1, y, 1, i, x + 1, y);
    if (!at(x, y + 1)) add(x + 1, y + 1, 2, i, x, y + 1);
    if (!at(x - 1, y)) add(x, y + 1, 3, i, x - 1, y);
  }
  const out: Outline[] = [];
  for (let c0 = 0; c0 < next.length; c0++) for (let d0 = 0; d0 < 4; d0++) {
    if (!((next[c0] as number) & (1 << d0))) continue;
    // walk one loop; where two cells only touch at a corner the walk turns right and keeps them apart
    const dirs: number[] = [];
    const softs: boolean[] = [];
    let c = c0;
    let d = d0;
    while ((next[c] as number) & (1 << d)) {
      next[c] = (next[c] as number) & ~(1 << d);
      dirs.push(d);
      softs.push(((softBits[c] as number) & (1 << d)) !== 0);
      c += (DX[d] as number) + (DY[d] as number) * stride;
      const n = next[c] as number;
      const right = (d + 1) & 3;
      const left = (d + 3) & 3;
      d = n & (1 << right) ? right : n & (1 << d) ? d : left;
    }
    out.push(smooth(c0 % stride, Math.floor(c0 / stride), dirs, softs));
  }
  return out;
}

function smooth(sx: number, sy: number, dirs: number[], softs: boolean[]): Outline {
  const DX = [1, 0, -1, 0];
  const DY = [0, 1, 0, -1];
  const n = dirs.length;
  // begin at a corner, so that no run is cut in two
  let from = 0;
  while (from < n && dirs[from] === dirs[(from + n - 1) % n] && softs[from] === softs[(from + n - 1) % n]) from++;
  let x = sx;
  let y = sy;
  for (let i = 0; i < from; i++) {
    x += DX[dirs[i] as number] as number;
    y += DY[dirs[i] as number] as number;
  }
  const runs: Run[] = [];
  for (let k = 0; k < n; ) {
    const d = dirs[(from + k) % n] as number;
    const s = softs[(from + k) % n] as boolean;
    const x0 = x;
    const y0 = y;
    while (k < n && dirs[(from + k) % n] === d && softs[(from + k) % n] === s) {
      x += DX[d] as number;
      y += DY[d] as number;
      k++;
    }
    const e = dirs[(from + k) % n] as number;
    runs.push({ x0, y0, x1: x, y1: y, soft: s, turn: e === d ? 0 : ((e - d + 4) & 3) === 1 ? 1 : -1 });
  }
  const pts: Outline = [];
  const m = runs.length;
  for (let i = 0; i < m; i++) {
    const r = runs[i] as Run;
    const p = runs[(i + m - 1) % m] as Run;
    const q = runs[(i + 1) % m] as Run;
    const len = Math.abs(r.x1 - r.x0) + Math.abs(r.y1 - r.y0);
    if (!r.soft) {
      pts.push(r.x0, r.y0);
      if (q.soft) pts.push(r.x1, r.y1);
      continue;
    }
    // a tread: the outline turns one way before it and the other way after it
    if (p.soft && q.soft && len <= STEP && p.turn * r.turn < 0) {
      pts.push((r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2);
      continue;
    }
    const cut = Math.min(CHAMFER, len * 0.3);
    const ux = (r.x1 - r.x0) / len;
    const uy = (r.y1 - r.y0) / len;
    if (p.soft && p.turn !== 0) pts.push(r.x0 + ux * cut, r.y0 + uy * cut);
    if (q.soft && r.turn !== 0) pts.push(r.x1 - ux * cut, r.y1 - uy * cut);
  }
  return clean(pts);
}

/** Drop doubled points and points on a straight line. */
function clean(p: Outline): Outline {
  let cur = p;
  for (let pass = 0; pass < 2; pass++) {
    const n = cur.length / 2;
    const out: Outline = [];
    for (let i = 0; i < n; i++) {
      const o = out.length;
      const ax = o ? (out[o - 2] as number) : (cur[(n - 1) * 2] as number);
      const ay = o ? (out[o - 1] as number) : (cur[(n - 1) * 2 + 1] as number);
      const bx = cur[i * 2] as number;
      const by = cur[i * 2 + 1] as number;
      const cx = cur[((i + 1) % n) * 2] as number;
      const cy = cur[((i + 1) % n) * 2 + 1] as number;
      if (Math.abs(ax - bx) + Math.abs(ay - by) < 1e-4) continue;
      if (Math.abs((bx - ax) * (cy - by) - (by - ay) * (cx - bx)) < 1e-4 && (bx - ax) * (cx - bx) + (by - ay) * (cy - by) > 0) continue;
      out.push(bx, by);
    }
    cur = out;
  }
  return cur;
}

/** Twice the signed area: > 0 for an outer edge, < 0 for the edge of a hole. */
export function windingOf(p: Outline): number {
  let a = 0;
  const n = p.length / 2;
  for (let i = 0; i < n; i++) {
    const k = ((i + 1) % n) * 2;
    a += (p[i * 2] as number) * (p[k + 1] as number) - (p[k] as number) * (p[i * 2 + 1] as number);
  }
  return a;
}

export function contains(p: Outline, x: number, y: number): boolean {
  let c = false;
  const n = p.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = p[i * 2] as number;
    const yi = p[i * 2 + 1] as number;
    const xj = p[j * 2] as number;
    const yj = p[j * 2 + 1] as number;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** The outline moved to the inside by `d` metres (mitred, corner for corner). */
export function inset(p: Outline, d: number): Outline {
  const n = p.length / 2;
  const out: Outline = [];
  const nrm = (i: number): [number, number] => {
    const a = (((i % n) + n) % n) * 2;
    const b = ((((i + 1) % n) + n) % n) * 2;
    const ex = (p[b] as number) - (p[a] as number);
    const ey = (p[b + 1] as number) - (p[a + 1] as number);
    const l = Math.hypot(ex, ey) || 1;
    return [-ey / l, ex / l];
  };
  for (let i = 0; i < n; i++) {
    const a = nrm(i - 1);
    const b = nrm(i);
    const k = 1 + a[0] * b[0] + a[1] * b[1];
    const m = d / Math.max(0.6, k);
    out.push((p[i * 2] as number) + (a[0] + b[0]) * m, (p[i * 2 + 1] as number) + (a[1] + b[1]) * m);
  }
  return out;
}
