/**
 * Cosmetic aura of a hero: a slow torn ring on the ground and a few sparks that climb around the figure. Quiet on
 * purpose — it must never compete with telegraphs — and drawn from the shared batches (no extra draw calls).
 */
import { DecalShape } from './decalShader';
import type { VisualContext } from './registries';

const WISPS = 7;
const TURN = 1.1;
const RISE = 0.42;
const TOP = 1.9;

export function drawAura(ctx: VisualContext, x: number, y: number, z: number, r: number, color: number, presence: number, seed: number): void {
  const t = ctx.time;
  const ring = r * (1.75 + 0.06 * Math.sin(t * 1.3 + seed));
  ctx.decals.push(DecalShape.Pool, x, y, ring, ring, t * 0.12, color, 0.9, 0.34 * presence, 1, 0.5, 0.03, 0.028, 0.12, seed);
  const n = ctx.reducedEffects ? 3 : WISPS;
  for (let i = 0; i < n; i++) {
    const u = (t * RISE * (0.8 + 0.08 * i) + i / n + seed * 0.37) % 1;
    const a = t * TURN + (i * 6.2832 * 2.4) / n + u * 2.2;
    const rad = r * (1.35 - 0.5 * u);
    // born small, bright in the middle, gone at head height
    const life = Math.sin(3.1416 * u);
    ctx.glows.push(x + Math.cos(a) * rad, y + Math.sin(a) * rad, z + 0.1 + u * TOP, 0.03 + 0.03 * life, color, 2.2 * life * presence, 1.1);
  }
}
