/**
 * The outline of a room as smooth curves: marching squares over the blurred wall field, chained and resampled into
 * pieces of equal length. Walls are set along these curves, so a round yard is round and a hall keeps its corners.
 * (Straight, chamfered edges of laid floors: contour.ts.)
 */
import type { RoomLayout } from '../../../sim/api';
import { TileField, isMass } from './field';

export interface WallSpot {
  x: number;
  y: number;
  /** Unit vector towards the open ground. */
  nx: number;
  ny: number;
  /** Index within its curve and the number of pieces on it. */
  i: number;
  of: number;
}
export interface Outline {
  spots: WallSpot[];
  /** Length in metres and centre; short outlines are free-standing blocks. */
  length: number;
  cx: number;
  cy: number;
}

const S = 0.5;

/** All outlines of the wall mass at field value `iso` (0.5 = tile edge, more = further inside the wall). */
export function outlines(l: RoomLayout, piece: number, iso = 0.62): Outline[] {
  const field = new TileField(l.tiles, l.w, l.h, isMass, 1);
  const nx = l.w / S + 1;
  const ny = l.h / S + 1;
  const v = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[j * nx + i] = i === 0 || j === 0 || i === nx - 1 || j === ny - 1 ? 1 : field.at(i * S, j * S);
  // segments with the wall on the left, keyed by the lattice edge they start on
  const next = new Map<number, number>();
  const point = new Map<number, [number, number]>();
  const edge = (i: number, j: number, down: boolean): number => {
    const key = (j * nx + i) * 2 + (down ? 1 : 0);
    if (!point.has(key)) {
      const a = v[j * nx + i] as number;
      const b = (down ? v[(j + 1) * nx + i] : v[j * nx + i + 1]) as number;
      const t = Math.min(1, Math.max(0, (iso - a) / (b - a || 1)));
      point.set(key, down ? [i * S, (j + t) * S] : [(i + t) * S, j * S]);
    }
    return key;
  };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const m = ((v[j * nx + i] as number) > iso ? 1 : 0) | ((v[j * nx + i + 1] as number) > iso ? 2 : 0) | ((v[(j + 1) * nx + i + 1] as number) > iso ? 4 : 0) | ((v[(j + 1) * nx + i] as number) > iso ? 8 : 0);
    if (m === 0 || m === 15) continue;
    const T = (): number => edge(i, j, false);
    const R = (): number => edge(i + 1, j, true);
    const B = (): number => edge(i, j + 1, false);
    const L = (): number => edge(i, j, true);
    const seg = (a: number, b: number): void => void next.set(a, b);
    switch (m) {
      case 1: seg(L(), T()); break;
      case 2: seg(T(), R()); break;
      case 3: seg(L(), R()); break;
      case 4: seg(R(), B()); break;
      case 5: seg(L(), T()); seg(R(), B()); break;
      case 6: seg(T(), B()); break;
      case 7: seg(L(), B()); break;
      case 8: seg(B(), L()); break;
      case 9: seg(B(), T()); break;
      case 10: seg(T(), R()); seg(B(), L()); break;
      case 11: seg(B(), R()); break;
      case 12: seg(R(), L()); break;
      case 13: seg(R(), T()); break;
      default: seg(T(), L()); break;
    }
  }
  const out: Outline[] = [];
  for (const start of Array.from(next.keys())) {
    if (!next.has(start)) continue;
    const pts: [number, number][] = [];
    let k: number | undefined = start;
    while (k !== undefined && next.has(k)) {
      pts.push(point.get(k) as [number, number]);
      const n: number = next.get(k) as number;
      next.delete(k);
      k = n;
    }
    if (pts.length < 3) continue;
    const at = [0];
    let cx = 0;
    let cy = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i] as [number, number];
      const b = pts[(i + 1) % pts.length] as [number, number];
      at.push((at[i] as number) + Math.hypot(b[0] - a[0], b[1] - a[1]));
      cx += a[0] / pts.length;
      cy += a[1] / pts.length;
    }
    const length = at[pts.length] as number;
    const sample = (s: number): [number, number] => {
      const u = ((s % length) + length) % length;
      let i = 0;
      while (i < pts.length - 1 && (at[i + 1] as number) < u) i++;
      const a = pts[i] as [number, number];
      const b = pts[(i + 1) % pts.length] as [number, number];
      const t = (u - (at[i] as number)) / Math.max(1e-6, (at[i + 1] as number) - (at[i] as number));
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    };
    const n = Math.max(1, Math.round(length / piece));
    const spots: WallSpot[] = [];
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) * (length / n);
      const a = sample(s - piece * 0.5);
      const b = sample(s + piece * 0.5);
      const c = sample(s);
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const d = Math.hypot(dx, dy) || 1;
      let ox = -dy / d;
      let oy = dx / d;
      const g = field.grad(c[0], c[1]);
      if (ox * g[0] + oy * g[1] > 0) {
        ox = -ox;
        oy = -oy;
      }
      spots.push({ x: (a[0] + b[0] + c[0] * 2) / 4, y: (a[1] + b[1] + c[1] * 2) / 4, nx: ox, ny: oy, i, of: n });
    }
    out.push({ spots, length, cx, cy });
  }
  return out;
}
