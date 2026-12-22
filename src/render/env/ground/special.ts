/**
 * Tile classes with a drawing of their own: sand, ice, lava, bridges, cracked slabs. Drawn over the washes of the
 * ground plate; lava additionally feeds the warm glow channel of the light cookie (see inkGround.ts).
 */
import { Tile } from '../../../sim/api';
import { drainSteps } from '../../core/steps';
import type { Steps } from '../../core/steps';
import type { GroundStyle } from '../inkGround';
import { blob, cut, roundedPath, stroke, wander } from './strokes';
import type { Ctx, Rand } from './strokes';

export function drawSpecialTiles(...a: Parameters<typeof drawSpecialTilesSteps>): void {
  drainSteps(drawSpecialTilesSteps(...a));
}
/** The same in resumable pieces (a few tiles at a time). */
export function* drawSpecialTilesSteps(ctx: Ctx, rng: Rand, tiles: Uint8Array, W: number, H: number, S: number, st: GroundStyle): Steps {
  function* each(t: number, fn: (x: number, y: number) => void): Steps {
    let k = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (tiles[y * W + x] === t) {
      fn(x, y);
      if ((++k & 7) === 0) yield;
    }
    yield;
  }
  // quicksand: a pale basin with rings that lead inwards
  yield* each(Tile.Sand, (x, y) => blob(ctx, (x + 0.5) * S, (y + 0.5) * S, 1.1 * S, '#b79c6c', 0.8));
  yield* each(Tile.Sand, (x, y) => {
    for (let k = 0; k < 3; k++) {
      const px = (x + rng.n()) * S;
      const py = (y + rng.n()) * S;
      cut(ctx, px, py, px + rng.r(0.4, 0.8) * S, py + rng.r(-0.06, 0.06) * S, S * 0.05, S * 0.012, st.ink, 0.3);
    }
  });
  // ice: a cold sheet with long fractures
  yield* each(Tile.Ice, (x, y) => blob(ctx, (x + 0.5) * S, (y + 0.5) * S, 1.0 * S, '#b9d4e4', 0.85));
  yield* each(Tile.Ice, (x, y) => {
    if (rng.n() < 0.4) stroke(ctx, wander(rng, (x + rng.n()) * S, (y + rng.n()) * S, rng.r(0, 6.28), rng.r(0.7, 1.8) * S, 6, 0.5), S * 0.025, S * 0.006, '#f2fbff', 0.8);
    if (rng.n() < 0.3) stroke(ctx, wander(rng, (x + rng.n()) * S, (y + rng.n()) * S, rng.r(0, 6.28), rng.r(0.4, 1.0) * S, 5, 0.5), S * 0.018, S * 0.005, st.ink, 0.45);
  });
  // lava: a dark crust torn open by burning seams
  yield* each(Tile.Lava, (x, y) => blob(ctx, (x + 0.5) * S, (y + 0.5) * S, 1.0 * S, '#ff7a24', 1));
  yield* each(Tile.Lava, (x, y) => {
    for (let k = 0; k < 3; k++) {
      const cx = (x + rng.r(0.1, 0.9)) * S;
      const cy = (y + rng.r(0.1, 0.9)) * S;
      const p: number[] = [];
      const r = rng.r(0.16, 0.3) * S;
      for (let i = 0; i < 6; i++) p.push(cx + Math.cos((i / 6) * 6.283) * r * rng.r(0.75, 1.2), cy + Math.sin((i / 6) * 6.283) * r * rng.r(0.6, 1));
      ctx.fillStyle = '#2a1a1c';
      roundedPath(ctx, p, r * 0.3);
      ctx.fill();
      ctx.strokeStyle = '#ffc45e';
      ctx.lineWidth = S * 0.025;
      ctx.globalAlpha = 0.8;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  });
  // cracked slabs: the warning is in the drawing
  yield* each(Tile.Cracked, (x, y) => {
    blob(ctx, (x + 0.5) * S, (y + 0.5) * S, 0.8 * S, st.ink, 0.35);
    for (let k = 0; k < 4; k++) stroke(ctx, wander(rng, (x + 0.5) * S, (y + 0.5) * S, (k / 4) * 6.28 + rng.r(-0.5, 0.5), rng.r(0.35, 0.6) * S, 5, 0.6), S * 0.05, S * 0.012, st.ink, 0.9);
  });
  // bridges: planks across the shorter span
  yield* each(Tile.Bridge, (x, y) => {
    const isB = (tx: number, ty: number): boolean => tx >= 0 && ty >= 0 && tx < W && ty < H && tiles[ty * W + tx] === Tile.Bridge;
    const alongX = isB(x - 1, y) || isB(x + 1, y);
    ctx.fillStyle = st.bridge?.[2] ?? '#241a18';
    ctx.fillRect(x * S, y * S, S, S);
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = rng.n() < 0.5 ? (st.bridge?.[0] ?? '#8a6c4c') : (st.bridge?.[1] ?? '#765a40');
      const o = (k + 0.08) * 0.25 * S;
      if (alongX) ctx.fillRect(x * S + o, y * S, S * 0.21, S);
      else ctx.fillRect(x * S, y * S + o, S, S * 0.21);
      for (let g = 0; g < 2; g++) {
        const q = o + rng.r(0.04, 0.17) * S;
        if (alongX) cut(ctx, x * S + q, y * S + rng.r(0, 0.4) * S, x * S + q, y * S + rng.r(0.6, 1) * S, 0, S * 0.008, st.ink, 0.6);
        else cut(ctx, x * S + rng.r(0, 0.4) * S, y * S + q, x * S + rng.r(0.6, 1) * S, y * S + q, 0, S * 0.008, st.ink, 0.6);
      }
    }
  });
}
