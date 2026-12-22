/**
 * Paving of the "Kupferstich" ground: fitted, irregular flagstones (a clipped Voronoi pattern in running bond, so
 * seams interlock like real crazy paving) and the eclipse medallion with rings of cut voussoir slabs.
 */
import { drainSteps } from '../../core/steps';
import type { Steps } from '../../core/steps';
import type { GroundStyle } from '../inkGround';
import { blob, cut, roundedPath, stroke, wander } from './strokes';
import type { Ctx, Rand } from './strokes';

/** Clip a convex polygon (flat xy) by the half plane n·p <= d. */
function clip(poly: number[], nx: number, ny: number, d: number): number[] {
  const out: number[] = [];
  const n = poly.length / 2;
  for (let i = 0; i < n; i++) {
    const ax = poly[i * 2] as number;
    const ay = poly[i * 2 + 1] as number;
    const bx = poly[((i + 1) % n) * 2] as number;
    const by = poly[((i + 1) % n) * 2 + 1] as number;
    const da = nx * ax + ny * ay - d;
    const db = nx * bx + ny * by - d;
    if (da <= 0) out.push(ax, ay);
    if (da < 0 !== db < 0 && da !== db) {
      const t = da / (da - db);
      out.push(ax + (bx - ax) * t, ay + (by - ay) * t);
    }
  }
  return out;
}

/**
 * One cut slab: body tone, an engraved shade along the edges that face away from the eclipse, a worn light edge on
 * the others, seam contour. `p` = polygon in px.
 */
export function slab(ctx: Ctx, rng: Rand, p: number[], st: GroundStyle, ppm: number, worn: number, light: [number, number]): void {
  const n = p.length / 2;
  if (n < 3) return;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < n; i++) {
    cx += p[i * 2] as number;
    cy += p[i * 2 + 1] as number;
  }
  cx /= n;
  cy /= n;
  const round = ppm * 0.07;
  const tone = rng.n();
  ctx.fillStyle = tone < 0.28 ? st.stoneDark : tone > 0.78 ? st.stoneLight : st.stone;
  roundedPath(ctx, p, round);
  ctx.fill();
  ctx.save();
  roundedPath(ctx, p, round);
  ctx.clip();
  // large, soft tonal variation inside the slab
  blob(ctx, cx + rng.r(-0.2, 0.2) * ppm, cy + rng.r(-0.2, 0.2) * ppm, ppm * rng.r(0.25, 0.45), rng.n() < 0.5 ? st.stoneLight : st.stoneDark, 0.35);
  if (worn > 0.2) blob(ctx, cx + rng.r(-0.3, 0.3) * ppm, cy + rng.r(-0.3, 0.3) * ppm, ppm * 0.45, st.moss, worn * 0.75);
  for (let i = 0; i < n; i++) {
    const ax = p[i * 2] as number;
    const ay = p[i * 2 + 1] as number;
    const bx = p[((i + 1) % n) * 2] as number;
    const by = p[((i + 1) % n) * 2 + 1] as number;
    const ex = bx - ax;
    const ey = by - ay;
    const l = Math.hypot(ex, ey) || 1;
    // outward normal
    let nx = ey / l;
    let ny = -ex / l;
    if (nx * ((ax + bx) / 2 - cx) + ny * ((ay + by) / 2 - cy) < 0) {
      nx = -nx;
      ny = -ny;
    }
    const facing = nx * light[0] + ny * light[1];
    if (facing > 0.15) {
      ctx.strokeStyle = st.stoneLight;
      ctx.globalAlpha = 0.35 + 0.5 * facing;
      ctx.lineWidth = ppm * 0.055;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (facing < -0.2) {
      // a comb of short cuts from the edge inwards: the engraver's half tone
      const step = ppm * 0.05;
      const k = Math.floor(l / step);
      for (let j = 1; j < k; j++) {
        const t = j / k;
        const px = ax + ex * t;
        const py = ay + ey * t;
        const len = ppm * rng.r(0.05, 0.13) * (0.6 - facing * 0.6);
        cut(ctx, px, py, px - nx * len - light[0] * len * 0.25, py - ny * len - light[1] * len * 0.25, 0, ppm * 0.008, st.ink, 0.5);
      }
    }
  }
  if (rng.n() < 0.22) stroke(ctx, wander(rng, cx + rng.r(-0.2, 0.2) * ppm, cy + rng.r(-0.2, 0.2) * ppm, rng.r(0, 6.28), ppm * rng.r(0.3, 0.6), 5, 0.55), ppm * 0.02, ppm * 0.005, st.ink, 0.55);
  ctx.restore();
  ctx.strokeStyle = st.ink;
  ctx.lineWidth = Math.max(1, ppm * 0.026);
  ctx.globalAlpha = 0.9;
  roundedPath(ctx, p, round);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/**
 * Lay flagstones where `cover(x, y)` (metres, 0..1) says so; stones go missing and sink into moss where the cover
 * fades. `skip` (optional) keeps an area free (the medallion).
 */
export function layFlagstones(...a: Parameters<typeof layFlagstonesSteps>): void {
  drainSteps(layFlagstonesSteps(...a));
}
/** The same in resumable pieces (one stone at a time). */
export function* layFlagstonesSteps(ctx: Ctx, rng: Rand, st: GroundStyle, ppm: number, w: number, h: number, cover: (x: number, y: number) => number, light: [number, number], skip?: (x: number, y: number) => boolean): Steps {
  const s = 0.68;
  const nx = Math.ceil(w / s) + 2;
  const ny = Math.ceil(h / (s * 0.86)) + 2;
  const sx = new Float32Array(nx * ny);
  const sy = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    sx[j * nx + i] = (i - 0.5 + (j % 2) * 0.5 + rng.r(-0.24, 0.24)) * s;
    sy[j * nx + i] = (j - 0.5 + rng.r(-0.2, 0.2)) * s * 0.86;
  }
  for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    if (i % 24 === 0) yield;
    const px = sx[j * nx + i] as number;
    const py = sy[j * nx + i] as number;
    const c = cover(px, py);
    if (c < 0.3 || (skip && skip(px, py))) continue;
    if (rng.n() > (c - 0.3) * 2.6 + 0.12) continue;
    let poly = [px - s, py - s, px + s, py - s, px + s, py + s, px - s, py + s];
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
      if (di === 0 && dj === 0) continue;
      const qi = i + di;
      const qj = j + dj;
      if (qi < 0 || qj < 0 || qi >= nx || qj >= ny) continue;
      const ox = (sx[qj * nx + qi] as number) - px;
      const oy = (sy[qj * nx + qi] as number) - py;
      const l = Math.hypot(ox, oy);
      if (l > s * 2.2 || l < 1e-4) continue;
      const ux = ox / l;
      const uy = oy / l;
      poly = clip(poly, ux, uy, ux * px + uy * py + l / 2 - 0.028);
      if (poly.length < 6) break;
    }
    if (poly.length < 6) continue;
    slab(ctx, rng, poly.map((v) => v * ppm), st, ppm, Math.max(0, 0.85 - c) * rng.r(0.4, 1.4), light);
    yield;
  }
}

/** Laid slabs of a temple hall: courses of near rectangular stones of uneven length, sunk and broken towards the edge. */
export function layAshlar(...a: Parameters<typeof layAshlarSteps>): void {
  drainSteps(layAshlarSteps(...a));
}
/** The same in resumable pieces (one slab at a time). */
export function* layAshlarSteps(ctx: Ctx, rng: Rand, st: GroundStyle, ppm: number, w: number, h: number, cover: (x: number, y: number) => number, light: [number, number], skip?: (x: number, y: number) => boolean): Steps {
  let y = -0.2;
  while (y < h) {
    const rowH = rng.r(0.66, 0.92);
    let x = -rng.r(0, 1.2);
    while (x < w) {
      const len = rng.r(0.7, 1.45);
      const cx = x + len / 2;
      const cy = y + rowH / 2;
      const c = cover(cx, cy);
      if (c > 0.3 && !(skip && skip(cx, cy)) && rng.n() < (c - 0.3) * 2.6 + 0.12) {
        const g = 0.03;
        const j = (): number => rng.r(-0.018, 0.018);
        const p = [x + g + j(), y + g + j(), x + len - g + j(), y + g + j(), x + len - g + j(), y + rowH - g + j(), x + g + j(), y + rowH - g + j()];
        slab(ctx, rng, p.map((v) => v * ppm), st, ppm, Math.max(0, 0.85 - c) * rng.r(0.4, 1.4) + (rng.n() < 0.12 ? 0.4 : 0), light);
      }
      x += len;
      yield;
    }
    y += rowH;
  }
}

/** Outer radius (m) of the eclipse medallion. */
export const MEDALLION_RADIUS = 3.55;

/** The eclipse medallion: black inlaid disc, burning ring, engraved rays, three rings of voussoir slabs. */
export function layMedallion(...a: Parameters<typeof layMedallionSteps>): void {
  drainSteps(layMedallionSteps(...a));
}
/** The same in resumable pieces. */
export function* layMedallionSteps(ctx: Ctx, rng: Rand, st: GroundStyle, ppm: number, mx: number, my: number, light: [number, number]): Steps {
  const cx = mx * ppm;
  const cy = my * ppm;
  blob(ctx, cx, cy, MEDALLION_RADIUS * 1.15 * ppm, st.earthDark, 0.7);
  const arcSlab = (r0: number, r1: number, a0: number, a1: number, worn: number): void => {
    const p: number[] = [];
    const seg = Math.max(2, Math.round((a1 - a0) * r1 * 2.6));
    for (let i = 0; i <= seg; i++) p.push(cx + Math.cos(a0 + ((a1 - a0) * i) / seg) * r1 * ppm, cy + Math.sin(a0 + ((a1 - a0) * i) / seg) * r1 * ppm);
    for (let i = seg; i >= 0; i--) p.push(cx + Math.cos(a0 + ((a1 - a0) * i) / seg) * r0 * ppm, cy + Math.sin(a0 + ((a1 - a0) * i) / seg) * r0 * ppm);
    slab(ctx, rng, p, st, ppm, worn, light);
  };
  const rings: [number, number, number, number][] = [[1.5, 2.12, 12, 0], [2.17, 2.84, 18, 0.12], [2.89, 3.5, 24, 0.24]];
  for (const [r0, r1, n, gone] of rings) {
    const off = rng.r(0, 1);
    for (let i = 0; i < n; i++) {
      if (rng.n() < gone) continue;
      const pad = 0.028 / r1;
      arcSlab(r0, r1, ((i + off) / n) * Math.PI * 2 + pad, ((i + 1 + off) / n) * Math.PI * 2 - pad, rng.n() < 0.3 ? rng.r(0.2, 0.7) : 0);
      yield;
    }
  }
  yield;
  // inlay bed with rays
  ctx.fillStyle = st.stoneDark;
  ctx.beginPath();
  ctx.arc(cx, cy, 1.46 * ppm, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = st.ink;
  ctx.lineWidth = Math.max(1, ppm * 0.03);
  ctx.stroke();
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const long = i % 4 === 0 ? 0.4 : i % 2 === 0 ? 0.3 : 0.17;
    const half = (i % 4 === 0 ? 0.06 : 0.042) * rng.r(0.85, 1.1);
    const r0 = 1.01;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a - half) * r0 * ppm, cy + Math.sin(a - half) * r0 * ppm);
    ctx.lineTo(cx + Math.cos(a) * (r0 + long) * ppm, cy + Math.sin(a) * (r0 + long) * ppm);
    ctx.lineTo(cx + Math.cos(a + half) * r0 * ppm, cy + Math.sin(a + half) * r0 * ppm);
    ctx.closePath();
    ctx.fillStyle = st.gold;
    ctx.fill();
    ctx.lineWidth = Math.max(0.7, ppm * 0.01);
    ctx.stroke();
  }
  yield;
  // the disc: polished black stone with turned rings
  const g = ctx.createRadialGradient(cx - 0.35 * ppm, cy - 0.45 * ppm, 0.1 * ppm, cx, cy, 0.95 * ppm);
  g.addColorStop(0, '#473f58');
  g.addColorStop(0.5, '#2b2538');
  g.addColorStop(1, '#191424');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 0.93 * ppm, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6a6080';
  ctx.lineWidth = Math.max(0.8, ppm * 0.012);
  for (let r = 0.14; r < 0.9; r += 0.085) {
    ctx.globalAlpha = 0.5;
    const a0 = rng.r(0, 6.28);
    ctx.beginPath();
    ctx.arc(cx, cy, r * ppm, a0, a0 + rng.r(2.6, 5.4));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // burning rim, brightest towards the light (the "diamond ring")
  ctx.strokeStyle = st.gold;
  ctx.lineWidth = ppm * 0.085;
  ctx.beginPath();
  ctx.arc(cx, cy, 0.965 * ppm, 0, Math.PI * 2);
  ctx.stroke();
  const la = Math.atan2(light[1], light[0]);
  ctx.strokeStyle = '#fff0c4';
  ctx.lineCap = 'round';
  ctx.lineWidth = ppm * 0.05;
  ctx.beginPath();
  ctx.arc(cx, cy, 0.965 * ppm, la - 0.9, la + 0.9);
  ctx.stroke();
  // age: one long crack through everything, moss in the joints
  stroke(ctx, wander(rng, cx - 2.6 * ppm, cy + 1.2 * ppm, -0.35, 5.4 * ppm, 14, 0.35), ppm * 0.03, ppm * 0.012, st.ink, 0.8);
  for (let i = 0; i < 12; i++) {
    const a = rng.r(0, 6.28);
    const d = rng.r(2.2, 3.5);
    blob(ctx, cx + Math.cos(a) * d * ppm, cy + Math.sin(a) * d * ppm, rng.r(0.25, 0.6) * ppm, rng.n() < 0.6 ? st.moss : st.mossDark, rng.r(0.3, 0.65));
  }
}
