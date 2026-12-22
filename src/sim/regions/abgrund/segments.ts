/**
 * The Kanzel (docs/regions/abgrund.md, E-f13): sixteen wedges around a middle that never falls. Inner ring 5–11 m
 * (seg_i0 … seg_i7), outer ring 11–17 m, turned by half a wedge (seg_o0 … seg_o7). Counting starts in the east and
 * runs counterclockwise as seen by the camera (north = up).
 */
import type { World } from '../../core/world';
import { tileBlocksMove } from '../../movement';
import { fadeCells, playerOnCells, type Fade } from './floor';
import { abRoom, firmGround } from './room';
import { standing } from './util';

export const SEGMENTS = 16;
export const R_CORE = 5;
export const R_INNER = 11;
export const R_RIM = 17;
const WEDGE = Math.PI / 4;

/** Segment of a point relative to the middle: 0–7 inner, 8–15 outer, -1 the middle itself or outside. */
export function segmentAt(dx: number, dy: number): number {
  const r = Math.sqrt(dx * dx + dy * dy);
  if (r < R_CORE || r > R_RIM + 0.75) return -1;
  let a = Math.atan2(-dy, dx);
  if (r >= R_INNER) a -= WEDGE / 2;
  if (a < 0) a += Math.PI * 2;
  const k = Math.floor(a / WEDGE) % 8;
  return r < R_INNER ? k : 8 + k;
}
export function segmentCentre(k: number, out: { x: number; y: number }): void {
  const r = k < 8 ? (R_CORE + R_INNER) / 2 : (R_INNER + R_RIM) / 2 - 0.4;
  const a = ((k % 8) + 0.5) * WEDGE + (k < 8 ? 0 : WEDGE / 2);
  out.x = Math.cos(a) * r;
  out.y = -Math.sin(a) * r;
}
export function segmentTag(k: number): string {
  return k < 8 ? `seg_i${k}` : `seg_o${k - 8}`;
}

export class Kanzel {
  layout: unknown = null;
  cx = 0;
  cy = 0;
  total = 0;
  readonly cells: number[][] = [];
  /** 0 stands, 1 contour, 2 fallen. */
  readonly state = new Uint8Array(SEGMENTS);
  readonly fades: (Fade | null)[] = [];
  /** Crystals: segment they stand on (-1 none). */
  readonly crystalSeg = [-1, -1];
}
const all = new WeakMap<World, Kanzel>();
/** Segment bookkeeping of the running arena (rebuilt when the room changes). */
export function kanzel(w: World): Kanzel {
  let k = all.get(w);
  if (!k) all.set(w, (k = new Kanzel()));
  if (k.layout === w.layout) return k;
  const l = w.layout;
  k.layout = l;
  const mid = l.tags.center ?? { x: l.w / 2, y: l.h / 2 };
  k.cx = mid.x;
  k.cy = mid.y;
  k.total = 0;
  k.state.fill(0);
  k.crystalSeg[0] = k.crystalSeg[1] = -1;
  for (let i = 0; i < SEGMENTS; i++) {
    k.cells[i] = [];
    k.fades[i] = null;
  }
  for (let y = 0; y < l.h; y++) {
    for (let x = 0; x < l.w; x++) {
      if (tileBlocksMove(l.tiles[y * l.w + x], false)) continue;
      k.total++;
      const s = segmentAt(x + 0.5 - mid.x, y + 0.5 - mid.y);
      if (s >= 0) k.cells[s].push(y * l.w + x);
    }
  }
  return k;
}
/** Contours turn into gaps (called once per tick by the mechanic). */
export function stepSegments(w: World): void {
  const k = kanzel(w);
  for (let i = 0; i < SEGMENTS; i++) {
    const f = k.fades[i];
    if (k.state[i] === 1 && f && f.state === 2) {
      k.state[i] = 2;
      w.emit({ t: 'env', change: `ab_segment_fallen_${segmentTag(i)}`, hold: segmentTag(i) });
    }
  }
}
/** Share of the platform that is gone or about to go. */
export function fallenShare(w: World): number {
  const k = kanzel(w);
  let n = 0;
  for (let i = 0; i < SEGMENTS; i++) if (k.state[i] !== 0) n += k.cells[i].length;
  return k.total > 0 ? n / k.total : 0;
}
export function innerStanding(w: World): number {
  const k = kanzel(w);
  let n = 0;
  for (let i = 0; i < 8; i++) if (k.state[i] === 0) n++;
  return n;
}

const pick: number[] = [];
const at = { x: 0, y: 0 };
/**
 * Let up to `n` segments fall after `warn` seconds: outer ring first, at most one of them with a player on it, never
 * one with a crystal, never beyond `maxShare` of the platform and never below `minInner` inner segments.
 * Returns how many go.
 */
export function dropSegments(w: World, n: number, warn: number, maxShare: number, minInner: number): number {
  const k = kanzel(w);
  let gone = 0;
  let occupied = 0;
  for (let ring = 1; ring >= 0 && gone < n; ring--) {
    pick.length = 0;
    for (let i = 0; i < 8; i++) if (k.state[ring * 8 + i] === 0) pick.push(ring * 8 + i);
    while (pick.length > 0 && gone < n) {
      const j = w.rng.ai.int(0, pick.length - 1);
      const s = pick[j];
      pick[j] = pick[pick.length - 1];
      pick.length--;
      if (s === k.crystalSeg[0] || s === k.crystalSeg[1] || k.cells[s].length === 0) continue;
      if (ring === 0 && innerStanding(w) <= minInner) break;
      if (fallenShare(w) + k.cells[s].length / k.total > maxShare) continue;
      if (playerOnCells(w, k.cells[s])) {
        if (occupied >= 1) continue;
        occupied++;
      }
      const f = fadeCells(w, k.cells[s], warn, 0);
      if (!f) continue;
      k.fades[s] = f;
      k.state[s] = 1;
      gone++;
      mark(w, k, s, warn);
    }
  }
  return gone;
}
/** Contour of a wedge: a few circles that together cover it. */
function mark(w: World, k: Kanzel, s: number, warn: number): void {
  w.emit({ t: 'env', change: `ab_segment_warn_${segmentTag(s)}`, hold: segmentTag(s) });
  segmentCentre(s, at);
  const x = k.cx + at.x;
  const y = k.cy + at.y;
  if (s < 8) {
    w.telegraph({ k: 'circle', r: 3 }, x, y, 0, warn, true, undefined, 'hazard');
    return;
  }
  const a = Math.atan2(at.y, at.x);
  const r = Math.sqrt(at.x * at.x + at.y * at.y);
  for (let i = -1; i <= 1; i += 2) w.telegraph({ k: 'circle', r: 3 }, k.cx + Math.cos(a + i * 0.2) * r, k.cy + Math.sin(a + i * 0.2) * r, 0, warn, true, undefined, 'hazard');
}

/** Whoever fell comes back in the middle of the nearest standing segment. */
export function useSegmentReturn(w: World, iframes: number): void {
  const r = abRoom(w);
  r.comeBackIframes = iframes;
  r.comeBack ??= (w2, a) => {
    const k = kanzel(w2);
    let bx = k.cx;
    let by = k.cy;
    let bd = (a.x - k.cx) * (a.x - k.cx) + (a.y - k.cy) * (a.y - k.cy);
    for (let i = 0; i < SEGMENTS; i++) {
      if (k.state[i] !== 0) continue;
      segmentCentre(i, at);
      const d = (a.x - k.cx - at.x) * (a.x - k.cx - at.x) + (a.y - k.cy - at.y) * (a.y - k.cy - at.y);
      if (d < bd) {
        bd = d;
        bx = k.cx + at.x;
        by = k.cy + at.y;
      }
    }
    const g = firmGround(w2, bx, by, a.radius, 1);
    const rr = abRoom(w2);
    rr.spotX = g.x;
    rr.spotY = g.y;
    return true;
  };
}
/** Is anybody of the players on this segment? (tests) */
export function standsOn(w: World, i: number): number {
  const p = standing(w, i);
  const k = kanzel(w);
  return p ? segmentAt(p.x - k.cx, p.y - k.cy) : -1;
}
