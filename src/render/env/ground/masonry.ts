/**
 * Masonry of floors with built outlines (plan.ts, `smooth`): the rim of an upper floor with its shade and kerb, and
 * two calm pavings that stay behind the figures. Build-time code, deterministic.
 */
import type { Steps } from '../../core/steps';
import type { GroundStyle } from '../inkGround';
import { inset } from './contour';
import type { Outline } from './contour';
import { slab } from './paving';
import type { FloorPattern } from './plan';
import type { Ctx, Rand } from './strokes';

export function rimPath(ctx: Ctx, rims: readonly Outline[], S: number): void {
  ctx.beginPath();
  for (const p of rims) {
    for (let i = 0; i < p.length; i += 2) {
      if (i === 0) ctx.moveTo((p[0] as number) * S, (p[1] as number) * S);
      else ctx.lineTo((p[i] as number) * S, (p[i + 1] as number) * S);
    }
    ctx.closePath();
  }
}

/** Shade the upper floor throws on the lower one: two flat steps away from the light instead of a black frame. */
export function shadeRim(ctx: Ctx, rims: readonly Outline[], ink: string, S: number, light: [number, number]): void {
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  ctx.lineJoin = 'round';
  for (const [far, alpha] of [[0.3, 0.2], [0.14, 0.34]] as const) {
    ctx.save();
    ctx.translate(-light[0] * far * S, -light[1] * far * S);
    rimPath(ctx, rims, S);
    ctx.globalAlpha = alpha;
    ctx.lineWidth = far * S;
    ctx.fill('evenodd');
    ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

/** Cut stones along the rim, wherever the ground beyond it is lower or open water (`cell` looks at a point in metres). */
export function* kerbSteps(ctx: Ctx, rng: Rand, st: GroundStyle, f: FloorPattern, quay: FloorPattern, rims: readonly Outline[], cell: (x: number, y: number) => 'lower' | 'open' | 'none', S: number, light: [number, number]): Steps {
  const step = f.edging ?? 0.3;
  const over = Math.max(step, 0.3);
  const ofFloor = (q: FloorPattern): GroundStyle => ({ ...st, stone: q.stoneLight, stoneLight: q.stoneLight, stoneDark: q.stone, moss: q.stain });
  const own = ofFloor(f);
  const sea = ofFloor(quay);
  for (const p of rims) {
    const n = p.length / 2;
    const thin = inset(p, step);
    const wide = inset(p, over);
    for (let i = 0; i < n; i++) {
      const a = i * 2;
      const b = ((i + 1) % n) * 2;
      const ex = (p[b] as number) - (p[a] as number);
      const ey = (p[b + 1] as number) - (p[a + 1] as number);
      const len = Math.hypot(ex, ey);
      if (len < 0.05) continue;
      const m = Math.max(1, Math.round(len / 0.95));
      const cuts = [0];
      for (let k = 1; k < m; k++) cuts.push((k + rng.r(-0.14, 0.14)) / m);
      cuts.push(1);
      for (let k = 0; k < m; k++) {
        const t0 = cuts[k] as number;
        const t1 = cuts[k + 1] as number;
        const t = (t0 + t1) / 2;
        const mx = (p[a] as number) + ex * t;
        const my = (p[a + 1] as number) + ey * t;
        // to the left of the outline lies the outside; a slant runs half through its tiles, so look twice
        const ox = ey / len;
        const oy = -ex / len;
        let beyond = cell(mx + ox * 0.2, my + oy * 0.2);
        if (beyond === 'none') beyond = cell(mx + ox * 0.55, my + oy * 0.55);
        if (beyond === 'none' || (beyond === 'lower' && step <= 0)) continue;
        const q = beyond === 'open' ? wide : thin;
        const g = 0.014 / len;
        const pt = (o: Outline, s: number): [number, number] => [((o[a] as number) + ((o[b] as number) - (o[a] as number)) * s) * S, ((o[a + 1] as number) + ((o[b + 1] as number) - (o[a + 1] as number)) * s) * S];
        slab(ctx, rng, [...pt(p, t0 + g), ...pt(p, t1 - g), ...pt(q, t1 - g), ...pt(q, t0 + g)], beyond === 'open' ? sea : own, S, rng.n() < 0.16 ? 0.4 : 0, light);
      }
      yield;
    }
  }
}

/** Worn street stones: rows of short, broad setts in one quiet tone, every tenth sunk. */
export function* laySettsSteps(ctx: Ctx, rng: Rand, st: GroundStyle, S: number, W: number, H: number, near: (x: number, y: number) => number, light: [number, number]): Steps {
  const rowH = 0.5;
  let n = 0;
  for (let j = -1; j * rowH < H; j++) {
    let x = -rng.r(0, 0.6);
    // the rows sag a little, as a street does
    const sag = (u: number): number => Math.sin(u * 0.42 + j * 0.31) * 0.05;
    while (x < W) {
      const len = rng.r(0.46, 0.82);
      const y = j * rowH;
      if (near(x + len / 2, y + rowH / 2) > 0) {
        const g = 0.026;
        const p = [x + g, y + g + sag(x), x + len - g, y + g + sag(x + len), x + len - g, y + rowH - g + sag(x + len), x + g, y + rowH - g + sag(x)];
        slab(ctx, rng, p.map((v) => v * S), st, S, rng.n() < 0.1 ? 0.5 : 0, light);
        if (++n % 6 === 0) yield;
      }
      x += len;
    }
  }
}

/** Large polished slabs set on the corner: a faint chequer, one vein, no comb of cuts. */
export function* layDiagonalSteps(ctx: Ctx, rng: Rand, st: GroundStyle, S: number, W: number, H: number, near: (x: number, y: number) => number, light: [number, number]): Steps {
  const r = 1.0; // half diagonal
  for (let j = 0; j * r < H + r; j++) for (let i = j & 1; i * r < W + r; i += 2) {
    const cx = i * r;
    const cy = j * r;
    if (near(cx, cy) + near(cx - 0.6, cy) + near(cx + 0.6, cy) + near(cx, cy - 0.6) + near(cx, cy + 0.6) === 0) continue;
    const g = r - 0.022;
    ctx.beginPath();
    ctx.moveTo(cx * S, (cy - g) * S);
    ctx.lineTo((cx + g) * S, cy * S);
    ctx.lineTo(cx * S, (cy + g) * S);
    ctx.lineTo((cx - g) * S, cy * S);
    ctx.closePath();
    const t = rng.n();
    ctx.fillStyle = (j & 1) !== 0 ? st.stoneDark : t > 0.7 ? st.stoneLight : st.stone;
    ctx.fill();
    ctx.lineWidth = Math.max(1, S * 0.02);
    ctx.strokeStyle = st.ink;
    ctx.globalAlpha = 0.7;
    ctx.stroke();
    // the polished edge towards the light
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = st.stoneLight;
    ctx.lineWidth = Math.max(1, S * 0.03);
    ctx.beginPath();
    ctx.moveTo((cx + Math.sign(light[0] || -1) * (g - 0.05)) * S, cy * S);
    ctx.lineTo(cx * S, (cy - g + 0.05) * S);
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (rng.n() < 0.3) {
      ctx.beginPath();
      const a = rng.r(0, 6.283);
      const l = rng.r(0.3, 0.6);
      ctx.moveTo((cx - Math.cos(a) * l) * S, (cy - Math.sin(a) * l) * S);
      ctx.quadraticCurveTo((cx + rng.r(-0.2, 0.2)) * S, (cy + rng.r(-0.2, 0.2)) * S, (cx + Math.cos(a) * l) * S, (cy + Math.sin(a) * l) * S);
      ctx.strokeStyle = st.stoneDark;
      ctx.lineWidth = Math.max(0.8, S * 0.016);
      ctx.globalAlpha = 0.6;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    yield;
  }
}
