/**
 * The wall mass of the drowned kingdom on built outlines (ground/contour.ts): a flight of tile steps becomes one
 * slanted rampart, corners are cut, the crown is one calm surface of laid stone behind a row of capstones. Fronts of
 * tall walls that run straight for a while carry an ornamented bay (walls.ts, masonry.ts); everything else is plain.
 *
 * Walls towards the camera are low, and they are the largest things in front of the fight: no holes, no boxes, one
 * tone below the floor.
 */
import { Color } from 'three';
import type { RoomLayout } from '../../../../sim/api';
import type { Steps } from '../../../core/steps';
import { InkMat } from '../../../ink/glsl';
import type { ChunkedMesh } from '../../ink/chunks';
import { inset, outlines } from '../../ground/contour';
import type { Outline } from '../../ground/contour';
import { triangles } from '../../ink/terrain';
import { hash } from '../fluesterwald/growth';
import type { VrTheme } from './palette';
import type { Edge, Site } from './site';

/** Foot of the masonry: below the surface of the lake. */
export const MASS_FOOT = -0.9;
/** What stays of high walls and of what stands on them where they would hide the fight (ink/glsl.ts, INK_CUT). */
export const STUMP = 0.6;

/** Colours of crown, capstones and front per theme; all darker than the floor, which stays the lightest stone. */
const TONES: Record<VrTheme, readonly [crown: number, cap: number, front: number]> = {
  schleusen: [0x6f726a, 0x86857a, 0x74796f],
  gassen: [0x5f6d78, 0x7b8488, 0x6c7577],
  gaerten: [0x6f7663, 0x87877a, 0x727a6c],
  kanal: [0x67756f, 0x7a897f, 0x6a7069],
  thron: [0x647077, 0x7a8588, 0x717b7f],
};
const CAP_W = 0.36;
const CAP_H = 0.16;
const LIP = 0.05;

type V = [number, number, number];

/** Straight pieces of tall front that are long enough for ornamented bays: [run, first metre, metres]. */
export function bayRuns(runs: readonly Edge[]): [Edge, number, number][] {
  const out: [Edge, number, number][] = [];
  // the outermost metre on both sides belongs to the cut corner
  for (const r of runs) if (r.cls > 1 && r.face !== 'n' && r.len >= 4) out.push([r, 1, r.len - 2]);
  return out;
}

/** Which unit edges of the grid are covered by a bay (key: x * 2 + (upright edge ? 1 : 0), y). */
function covered(s: Site, bays: readonly [Edge, number, number][]): Uint8Array {
  const W = (s.w + 1) * 2;
  const out = new Uint8Array(W * (s.h + 1));
  for (const [r, k0, n] of bays) for (let k = k0; k < k0 + n; k++) {
    if (r.face === 's') out[(r.y + 1) * W + (r.x + k) * 2] = 1;
    else out[(r.y + k) * W + (r.x + (r.face === 'e' ? 1 : 0)) * 2 + 1] = 1;
  }
  return out;
}

/** Part of a convex polygon (flat xy) inside a rectangle. */
function clip(poly: number[], x0: number, y0: number, x1: number, y1: number): number[] {
  let cur = poly;
  for (const [axis, lim, sign] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]] as const) {
    const out: number[] = [];
    const n = cur.length / 2;
    for (let i = 0; i < n; i++) {
      const a = i * 2;
      const b = ((i + 1) % n) * 2;
      const da = ((cur[a + axis] as number) - lim) * sign;
      const db = ((cur[b + axis] as number) - lim) * sign;
      if (da >= 0) out.push(cur[a] as number, cur[a + 1] as number);
      if (da >= 0 !== db >= 0) {
        const t = da / (da - db);
        out.push((cur[a] as number) + ((cur[b] as number) - (cur[a] as number)) * t, (cur[a + 1] as number) + ((cur[b + 1] as number) - (cur[a + 1] as number)) * t);
      }
    }
    cur = out;
    if (cur.length < 6) return [];
  }
  return cur;
}

export function* ramparts(out: ChunkedMesh, l: RoomLayout, s: Site, theme: VrTheme, H: Float32Array, bays: readonly [Edge, number, number][]): Steps {
  const [crownC, capC, frontC] = TONES[theme];
  const crown = new Color(crownC);
  const cap = new Color(capC);
  const front = new Color(frontC);
  const mat = InkMat.Stone;
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= s.w || y >= s.h ? 0 : (H[Math.floor(y) * s.w + Math.floor(x)] as number));
  const dressed = covered(s, bays);
  const W = (s.w + 1) * 2;
  const col = new Array<number>(9).fill(0);
  const nn = new Array<number>(9).fill(0);
  const quad = (a: V, b: V, c: V, d: V, n: V, base: Color, k0: number, k1: number, stump?: number): void => {
    for (let i = 0; i < 9; i++) nn[i] = n[i % 3] as number;
    const tone = (i: number, k: number): void => {
      col[i * 3] = Math.min(1, base.r * k);
      col[i * 3 + 1] = Math.min(1, base.g * k);
      col[i * 3 + 2] = Math.min(1, base.b * k);
    };
    tone(0, k0);
    tone(1, k0);
    tone(2, k1);
    out.tri([...a, ...b, ...c], nn, col, mat, 1, stump);
    tone(1, k1);
    out.tri([...a, ...c, ...d], nn, col, mat, 1, stump);
  };

  const heights = [...new Set(H)].filter((h) => h > 0).sort((a, b) => a - b);
  for (const h of heights) {
    const tall = h > 1;
    const cut = tall ? STUMP : undefined;
    const rims = outlines(s.w, s.h, (i) => H[i] === h, (_, o) => o >= 0 && H[o] === 0);
    // ── crown: slates on the houses, elsewhere large slabs in running bond, told apart by tone alone ──
    const slates = theme === 'gassen' && tall;
    const [cw, ch] = slates ? [0.5, 1 / 3] : [1, 0.5];
    // (a hand's breadth below the capstones, so that these read as a kerb)
    const y = h - 0.1;
    const pts = [...triangles(rims)];
    for (let i = 0; i < pts.length; i += 3) {
      const tri = [pts[i], pts[i + 1], pts[i + 2]] as [[number, number], [number, number], [number, number]];
      const poly = tri.flat();
      const [ax, bx] = [Math.min(tri[0][0], tri[1][0], tri[2][0]), Math.max(tri[0][0], tri[1][0], tri[2][0])];
      const [ay, by] = [Math.min(tri[0][1], tri[1][1], tri[2][1]), Math.max(tri[0][1], tri[1][1], tri[2][1])];
      for (let r = Math.floor(ay / ch); r * ch < by; r++) {
        const off = (r & 1) * cw * 0.5;
        for (let q = Math.floor((ax - off) / cw); q * cw + off < bx; q++) {
          const p = clip(poly, q * cw + off, r * ch, (q + 1) * cw + off, (r + 1) * ch);
          const m = p.length / 2;
          if (m < 3) continue;
          const t = slates ? 0.8 + hash(q * 31 + r * 17 + l.seed) * 0.34 : 0.92 + hash(q * 31 + r * 17 + l.seed) * 0.14;
          const n: V = slates ? [0, 0.98, 0.17] : [0, 1, 0];
          for (let k = 1; k + 1 < m; k++) {
            for (let v = 0; v < 9; v++) nn[v] = n[v % 3] as number;
            for (let v = 0; v < 9; v += 3) {
              col[v] = crown.r * t;
              col[v + 1] = crown.g * t;
              col[v + 2] = crown.b * t;
            }
            out.tri([p[0] as number, y, p[1] as number, p[k * 2] as number, y, p[k * 2 + 1] as number, p[k * 2 + 2] as number, y, p[k * 2 + 3] as number], nn, col, mat, 1, cut);
          }
        }
      }
      if (i % 60 === 0) yield;
    }
    // ── fronts and capstones along the outline ──
    for (const p of rims) yield* rim(p, h, cut);
  }

  function* rim(p: Outline, h: number, cut: number | undefined): Steps {
    const n = p.length / 2;
    const inner = inset(p, CAP_W);
    for (let i = 0; i < n; i++) {
      const a = i * 2;
      const b = ((i + 1) % n) * 2;
      const ax = p[a] as number;
      const ay = p[a + 1] as number;
      const ex = (p[b] as number) - ax;
      const ey = (p[b + 1] as number) - ay;
      const len = Math.hypot(ex, ey);
      if (len < 0.02) continue;
      // the mass lies on the right hand of its outline
      const nx = ey / len;
      const ny = -ex / len;
      const flat = Math.abs(nx) < 0.02 || Math.abs(ny) < 0.02;
      // (metre by metre on the tile lines, so that every stone knows its neighbour)
      const m = Math.max(1, Math.round(len));
      for (let k = 0; k < m; k++) {
        const t0 = k / m;
        const t1 = (k + 1) / m;
        const mx = ax + ex * (t0 + t1) * 0.5;
        const my = ay + ey * (t0 + t1) * 0.5;
        const o = at(mx + nx * 0.3, my + ny * 0.3);
        if (o >= h - 0.01) continue;
        const seed = Math.round(mx * 53 + my * 97) + l.seed;
        const x0 = ax + ex * t0;
        const z0 = ay + ey * t0;
        const x1 = ax + ex * t1;
        const z1 = ay + ey * t1;
        const bay = flat && h > 1 && dressed[Math.floor(Math.abs(ny) > 0.5 ? Math.round(my) : my) * W + Math.floor(Math.abs(ny) > 0.5 ? mx : Math.round(mx)) * 2 + (Math.abs(ny) > 0.5 ? 0 : 1)] === 1;
        if (bay) continue;
        // courses of the front (nobody ever sees the far side)
        if (ny > -0.75) {
          const foot = o > 0 ? o - 0.05 : MASS_FOOT;
          const top = h - CAP_H + 0.02;
          const dry = Math.max(foot, -0.05);
          const rows = Math.max(1, Math.round((top - dry) / 0.46));
          for (let r = -1; r < rows; r++) {
            const y0 = r < 0 ? foot : dry + ((top - dry) * r) / rows;
            const y1 = r < 0 ? dry : dry + ((top - dry) * (r + 1)) / rows;
            if (y1 - y0 < 0.02) continue;
            // two stones per metre and course, bonded; the lowest dark with old water
            const joint = r % 2 === 0 ? 0.38 + hash(seed + r) * 0.2 : 0.62 + hash(seed + r) * 0.16;
            const wet = r < 0 ? 0.6 : r === 0 && o === 0 ? 0.8 : 1;
            for (const [u0, u1, q] of [[0, joint, 0], [joint, 1, 1]] as const) {
              const tone = (0.8 + hash(seed * 3 + r * 7 + q) * 0.32) * wet;
              quad([x1 + (x0 - x1) * u0, y0, z1 + (z0 - z1) * u0], [x1 + (x0 - x1) * u1, y0, z1 + (z0 - z1) * u1], [x1 + (x0 - x1) * u1, y1, z1 + (z0 - z1) * u1], [x1 + (x0 - x1) * u0, y1, z1 + (z0 - z1) * u0], [nx, 0, ny], front, tone * 0.86, tone * 1.06, cut);
            }
          }
        }
        // capstone: a worn front edge over a small lip, open joints at both ends
        const ix = (t: number): number => (inner[a] as number) + ((inner[b] as number) - (inner[a] as number)) * t;
        const iy = (t: number): number => (inner[a + 1] as number) + ((inner[b + 1] as number) - (inner[a + 1] as number)) * t;
        const g = Math.min(0.032 / len, 0.1 / m);
        const y1 = h + 0.02 + (hash(seed + 5) - 0.5) * 0.03;
        const y0 = h - CAP_H;
        const tone = 0.86 + hash(seed * 7 + 1) * 0.26;
        const [fx0, fz0, fx1, fz1] = [x0 + ex * g + nx * LIP, z0 + ey * g + ny * LIP, x1 - ex * g + nx * LIP, z1 - ey * g + ny * LIP];
        const w = 0.06;
        quad([fx1, y0, fz1], [fx0, y0, fz0], [fx0, y1 - w, fz0], [fx1, y1 - w, fz1], [nx, 0, ny], cap, tone * 0.8, tone * 0.9, cut);
        quad([fx1, y1 - w, fz1], [fx0, y1 - w, fz0], [fx0 - nx * w, y1, fz0 - ny * w], [fx1 - nx * w, y1, fz1 - ny * w], [nx * 0.7, 0.7, ny * 0.7], cap, tone * 1.1, tone * 1.1, cut);
        quad([fx1 - nx * w, y1, fz1 - ny * w], [fx0 - nx * w, y1, fz0 - ny * w], [ix(t0 + g), y1, iy(t0 + g)], [ix(t1 - g), y1, iy(t1 - g)], [0, 1, 0], cap, tone, tone, cut);
        quad([ix(t0 + g), y0, iy(t0 + g)], [ix(t1 - g), y0, iy(t1 - g)], [ix(t1 - g), y1, iy(t1 - g)], [ix(t0 + g), y1, iy(t0 + g)], [-nx, 0, -ny], cap, tone * 0.7, tone * 0.8, cut);
      }
      yield;
    }
  }
}
