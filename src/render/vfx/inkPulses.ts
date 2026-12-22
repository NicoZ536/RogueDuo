/**
 * Drawing of the default VFX pulses in the "Kupferstich" language: magic is burning gold leaf and glowing ink.
 * Matter (fire, ice, sparks) are small solid shapes that write depth, so the contour pass inks them like
 * everything else in the scene; light and strokes are ground / air decals. Immediate mode, no allocations.
 */
import { DecalShape, SolidShape } from '../entities/batches';
import type { VisualContext } from '../entities/registries';
import type { Pulse } from './system';

export const PulseKind = { Ring: 0, Pillar: 1, Slash: 2, Line: 3, Rune: 4, Flames: 5, Shards: 6, Petals: 7, Splat: 8, Crack: 9, Sparks: 10, Star: 11 } as const;

const INK = 0x120a1e;

function rnd(n: number): number {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
}
/** Mix a 0xRRGGBB colour towards warm white (k 0..1). */
function hotter(hex: number, k: number): number {
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  return (Math.round(r + (255 - r) * k) << 16) | (Math.round(g + (238 - g) * k) << 8) | Math.round(b + (190 - b) * k);
}
const easeOut = (u: number): number => 1 - (1 - u) * (1 - u) * (1 - u);

export function drawPulse(p: Pulse, ctx: VisualContext): void {
  const u = p.t / p.dur;
  const out = easeOut(u);
  const fade = (1 - u) * (1 - u);
  const r = p.r0 + (p.r1 - p.r0) * out;
  const lite = ctx.reducedEffects || ctx.quality.preset === 'low';
  switch (p.kind) {
    case PulseKind.Ring:
      ctx.decals.push(DecalShape.Ring, p.x, p.y, r, r, 0, p.color, p.intensity, fade, 0, 1 - 0.2 * (1 - u * 0.7), 0.03, 0.04, 0.4);
      if (p.z > 0.3) ctx.glows.push(p.x, p.y, p.z, r * 0.8 + 0.2, p.color, p.intensity * 0.35 * fade, 2);
      break;
    case PulseKind.Pillar:
      ctx.glows.pushBeam(p.x, p.y, 0, r * 0.5, 3.4 + out * 1.2, p.color, p.intensity * 0.5 * fade);
      ctx.decals.push(DecalShape.Blob, p.x, p.y, r * 1.6, r * 1.6, 0, p.color, p.intensity * 0.5, fade);
      break;
    case PulseKind.Slash: {
      // the stroke is swept in the first 45 % and dries out afterwards
      const sweep = Math.min(1, u / 0.45);
      const a = u < 0.45 ? 1 : 1 - (u - 0.45) / 0.55;
      ctx.decals.push(DecalShape.Slash, p.x, p.y, r, r, p.dir, p.color, p.intensity, a, sweep * 0.8 + u * 0.2, 1.35, 0.05, p.z, 0.75, p.seed);
      break;
    }
    case PulseKind.Line: {
      const n = 7;
      for (let k = 0; k <= n; k++) {
        const f = k / n;
        const j = (rnd(k + p.seed + Math.floor(p.t * 24)) - 0.5) * 0.5;
        ctx.glows.push(p.x + (p.x2 - p.x) * f + j * 0.4, p.y + (p.y2 - p.y) * f - j * 0.4, p.z, r * 1.9, p.color, p.intensity * 0.45 * fade, 2.4);
      }
      const len = Math.hypot(p.x2 - p.x, p.y2 - p.y);
      ctx.shapes.push(SolidShape.Octa, (p.x + p.x2) / 2, (p.y + p.y2) / 2, p.z, 0.16 * (1 - u), 0.16 * (1 - u), len, Math.atan2(p.y2 - p.y, p.x2 - p.x), 0, 0, hotter(p.color, 0.5), 1.8);
      break;
    }
    case PulseKind.Flames: {
      const n = lite ? 6 : 11;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + rnd(i + p.seed) * 0.7;
        const life = Math.min(1, u * (1.05 + rnd(i * 3 + p.seed) * 0.5));
        const grow = Math.sin(Math.min(1, life) * 3.1416) ** 0.7;
        if (!(grow > 0.02)) continue;
        const d = p.r1 * (0.16 + 0.62 * rnd(i * 7 + p.seed) * (0.5 + 0.5 * out));
        const h = p.r1 * (0.62 + 0.5 * rnd(i * 11 + p.seed)) * grow * (1 - 0.3 * (d / p.r1));
        const w = p.r1 * 0.46 * grow * (1 - life * 0.45);
        const x = p.x + Math.cos(a) * d;
        const y = p.y + Math.sin(a) * d;
        const tilt = 1.5708 - 0.5 * (d / p.r1);
        const lift = life * life * p.r1 * 0.35;
        ctx.shapes.push(SolidShape.Flame, x, y, lift, w, w, h, a, tilt, i, p.color, p.intensity);
        if (i % 2 === 0) ctx.shapes.push(SolidShape.Flame, x - Math.cos(a) * 0.05, y + w * 0.32, lift * 0.8, w * 0.55, w * 0.55, h * 0.62, a, tilt, i, 0xffd070, p.intensity * 1.5);
      }
      ctx.glows.push(p.x, p.y, 0.6, p.r1 * 1.25, p.color, 0.5 * fade, 2.2);
      ctx.decals.push(DecalShape.Blob, p.x, p.y, p.r1 * 1.7, p.r1 * 1.7, 0, p.color, 0.75, fade);
      break;
    }
    case PulseKind.Shards: {
      const n = lite ? 7 : 13;
      const rise = Math.min(1, u * 7);
      const pop = rise < 1 ? rise * (2 - rise) : 1;
      const melt = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1;
      for (let i = 0; i < n; i++) {
        const inner = i % 3 === 0;
        const a = (i / n) * 6.283 + rnd(i + p.seed) * 0.35;
        const d = p.r1 * (inner ? 0.38 : 0.66 + 0.2 * rnd(i * 5 + p.seed));
        const h = p.r1 * (inner ? 0.78 : 0.42 + 0.3 * rnd(i * 13 + p.seed)) * pop * melt;
        const w = p.r1 * (0.2 + 0.07 * rnd(i * 17 + p.seed)) * (0.4 + 0.6 * melt);
        ctx.shapes.push(SolidShape.Shard, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, -0.05, w, w, h, a, 1.5708 - (inner ? 0.28 : 0.62), i * 1.7, inner ? hotter(p.color, 0.45) : p.color, p.intensity);
      }
      ctx.decals.push(DecalShape.Splat, p.x, p.y, p.r1 * 1.25, p.r1 * 1.25, p.seed, hotter(p.color, 0.3), 0.75, 0.7 * melt * pop, 0, 0, 0.05, 0.025, 0.55, p.seed);
      ctx.glows.push(p.x, p.y, 0.4, p.r1 * 1.2, p.color, 0.3 * melt, 2.4);
      break;
    }
    case PulseKind.Petals:
      // a drawn blossom of light that tears open
      ctx.decals.push(DecalShape.Splat, p.x, p.y, r * 1.3, r * 1.3, p.seed, p.color, p.intensity * 0.8, Math.min(1, (1 - u) * 2.2), u * 0.95, 0, 0.05, 0.05 + p.z, 0.5, p.seed);
      ctx.glows.push(p.x, p.y, 0.6, r * 1.1, p.color, p.intensity * 0.35 * fade, 2);
      break;
    case PulseKind.Splat: {
      // ink first, light on top: the blast punches a black star into the plate, colour burns inside it
      ctx.decals.push(DecalShape.Splat, p.x, p.y, r * 1.18, r * 1.18, p.seed, INK, 0.3, Math.min(1, (1 - u) * 1.8), u * u * 0.5, 0, 0.05, 0.022, 1, p.seed);
      ctx.decals.push(DecalShape.Splat, p.x, p.y, r * 0.95, r * 0.95, p.seed + 0.5, p.color, p.intensity, Math.min(1, (1 - u) * 1.6), u * 0.9, 0, 0.05, 0.04, 0.9, p.seed + 2);
      break;
    }
    case PulseKind.Crack: {
      const a = u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4;
      ctx.decals.push(DecalShape.Crack, p.x, p.y, r, r, p.dir, p.color, p.intensity, a, Math.max(0, 1 - u * 1.15), 0, 0.05, 0.028, 1, p.seed);
      break;
    }
    case PulseKind.Sparks: {
      // splinters of gold leaf thrown along the blow, stretched by speed, falling
      const n = lite ? 4 : 9;
      const spread = p.dir !== 0 ? 1.5 : 6.283;
      for (let i = 0; i < n; i++) {
        const a = p.dir + (rnd(i * 3 + p.seed) - 0.5) * spread;
        const v = 0.45 + 0.55 * rnd(i * 5 + p.seed);
        const d = p.r0 + (p.r1 - p.r0) * out * v;
        const up = 0.9 * rnd(i * 9 + p.seed);
        const z = p.z + up * u * 1.6 - 2.2 * u * u;
        if (z < 0.02) continue;
        const len = (0.34 * (1 - u) + 0.06) * (0.6 + v);
        ctx.shapes.push(SolidShape.Octa, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, z, 0.07 * (1 - u * 0.6), 0.07 * (1 - u * 0.6), len, a, up - u * 1.5, 0, i % 3 === 0 ? 0xffe2a0 : hotter(p.color, 0.25), p.intensity * 1.1);
      }
      break;
    }
    case PulseKind.Star: {
      // impact star facing the sky: four long rays, four short ones
      const k = u < 0.3 ? u / 0.3 : 1 - (u - 0.3) / 0.7;
      const col = hotter(p.color, 0.7);
      for (let i = 0; i < 4; i++) {
        const a = p.seed + i * 0.7854;
        ctx.shapes.push(SolidShape.Octa, p.x, p.y, p.z, 0.13 * k, 0.05, (i % 2 === 0 ? 1.7 : 0.95) * p.r1 * k, a, 0, 0, col, p.intensity * 1.2);
      }
      ctx.glows.push(p.x, p.y, p.z, p.r1 * 1.1 * k, p.color, p.intensity * 0.4, 2);
      break;
    }
    default:
      ctx.decals.push(DecalShape.Rune, p.x, p.y, r, r, 0, p.color, p.intensity, Math.min(1, u * 8) * fade, 1, 0, 0.035, 0.035, 0.6, p.seed);
  }
}
