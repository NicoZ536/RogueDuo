/**
 * Basalt floor for ground/plan.ts: the heads of hexagonal columns, irregular and fitted, some sunk. What
 * shows in the joints is the pattern's bed (ash, or the red of the rock below). Build-time code, deterministic.
 */
import type { Steps } from '../../core/steps';
import type { GroundStyle } from '../inkGround';
import { slab } from './paving';
import type { FloorPattern } from './plan';
import { Rand } from './strokes';
import type { Ctx } from './strokes';

const R = 0.56;
const DX = R * Math.sqrt(3);
const DY = R * 1.5;

/** Shared, seeded corner of the honeycomb: neighbouring stones agree about it, so the joints stay even. */
function corner(x: number, y: number): [number, number] {
  const ix = Math.round(x * 20);
  const iy = Math.round(y * 20);
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return [x + (((h & 255) / 255) - 0.5) * 0.2, y + ((((h >>> 8) & 255) / 255) - 0.5) * 0.2];
}

export function* layHexSteps(ctx: Ctx, st: GroundStyle, f: FloorPattern, S: number, W: number, H: number, near: (x: number, y: number) => number, light: [number, number]): Steps {
  const low: GroundStyle = { ...st, stone: f.stoneDark, stoneLight: f.stone };
  let n = 0;
  for (let j = -1; j * DY < H + R; j++) for (let i = -1; i * DX < W + DX; i++) {
    const cx = (i + (((j % 2) + 2) % 2) * 0.5) * DX;
    const cy = j * DY;
    if (near(cx, cy) === 0 && near(cx - 0.4, cy - 0.4) === 0 && near(cx + 0.4, cy - 0.4) === 0 && near(cx - 0.4, cy + 0.4) === 0 && near(cx + 0.4, cy + 0.4) === 0) continue;
    // every stone has its own dice: two patterns that meet draw the same stones across the seam
    const rng = new Rand((i + 7) * 7919 + (j + 7) * 104729);
    const sunk = rng.n() < 0.05;
    const worn = rng.n() < 0.16 ? 0.5 : 0;
    const p: number[] = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * 6.283 + 0.5236;
      const c = corner(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      const dx = cx - c[0];
      const dy = cy - c[1];
      const l = Math.hypot(dx, dy) || 1;
      p.push((c[0] + (dx / l) * 0.045) * S, (c[1] + (dy / l) * 0.045) * S);
    }
    slab(ctx, rng, p, sunk ? low : st, S, worn, light);
    // a cooled column head is dished: one broken ring inside its rim
    if (rng.n() < 0.3) {
      ctx.beginPath();
      const a0 = rng.r(0, 6.283);
      ctx.arc(cx * S, cy * S, R * 0.52 * S, a0, a0 + rng.r(1.4, 3.6));
      ctx.lineWidth = Math.max(0.8, S * 0.014);
      ctx.strokeStyle = f.stoneDark;
      ctx.globalAlpha = 0.8;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (++n % 12 === 0) yield;
  }
}
