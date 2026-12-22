/** Shape vocabulary of the Frostkrone kit: hexagonal ice, floes, icicles, snow, riveted steel, frozen people. */
import type { PartDef, SurfaceKind } from '../../../models/types';
import { hash } from '../fluesterwald/growth';
import { FK } from './palette';

export { hash };
export type P = PartDef;
export type V3 = [number, number, number];
export const B = 'root';
/** Clean surface: keeps settled snow off things that are polished, sheltered or drawn as snow already (uMoss). */
export const CLEAN = 0.06;
/** Surface kind of snow: the one kind the shader never hatches. */
export const SNOW: SurfaceKind = 'crystal';

/** Prism of clear ice; `y` = foot. A chamfered head catches the light. */
export function prism(x: number, z: number, r: number, h: number, seed: number, o: { y?: number; color?: number; tilt?: V3; sides?: number; blunt?: boolean } = {}): P {
  return {
    shape: 'lathe', bone: B, sides: o.sides ?? 6, smooth: 0,
    profile: o.blunt ? [[r * 1.05, 0], [r, h * 0.3], [r * 0.98, h]] : [[r * 1.05, 0], [r, h * 0.35], [r * 0.95, h - r * 0.55], [r * 0.5, h - r * 0.1], [0, h]],
    pos: [x, o.y ?? -0.1, z],
    rot: o.tilt ?? [(hash(seed + 5) - 0.5) * 5, hash(seed + 6) * 60, (hash(seed + 7) - 0.5) * 5],
    color: o.color ?? (hash(seed) < 0.5 ? FK.ice : FK.iceDeep), shade: 0.95 + hash(seed + 2) * 0.12, mat: 'crystal', gloss: 0.4,
  };
}
/** Needle of ice between two points, faceted. */
export function shard(foot: V3, tip: V3, r: number, color: number = FK.ice, o: { sides?: number; mat?: SurfaceKind; emissive?: number; mid?: number } = {}): P {
  const m = o.mid ?? 0.4;
  return {
    shape: 'loft', bone: B, sides: o.sides ?? 5, subdiv: 0, smooth: 0, color, mat: o.mat ?? 'crystal', gloss: 0.4, emissive: o.emissive,
    path: [[...foot, r], [foot[0] + (tip[0] - foot[0]) * m, foot[1] + (tip[1] - foot[1]) * m, foot[2] + (tip[2] - foot[2]) * m, r * 0.86, r * 0.7], [...tip, r * 0.04]],
  };
}
/** Icicle hanging from `top`. */
export const icicle = (top: V3, len: number, r: number, color: number = FK.iceLight, sway = 0): P => ({
  shape: 'loft', bone: B, sides: 5, subdiv: 0, smooth: 0, color, mat: 'crystal', gloss: 0.5,
  path: [[top[0], top[1] + r * 0.6, top[2], r * 1.25], [top[0] + sway * 0.3, top[1] - len * 0.3, top[2], r * 0.7], [top[0] + sway, top[1] - len, top[2], 0.006]],
});
/** Row of icicles of uneven length along X. */
export function fringe(x0: number, x1: number, y: number, z: number, n: number, len: number, seed: number, r = 0.05): P[] {
  return Array.from({ length: n }, (_, i): P => icicle([x0 + ((i + 0.2 + hash(seed + i) * 0.6) / n) * (x1 - x0), y, z], len * (0.35 + hash(seed * 3 + i) * 0.75), r * (0.7 + hash(seed + i * 7) * 0.5), i % 3 ? FK.iceLight : FK.ice));
}
/** Broken slab of ice (flat facets). `pos` = centre. */
export const floe = (size: V3, pos: V3, seed: number, o: { color?: number; rot?: V3; amp?: number; taper?: number | [number, number]; gloss?: number } = {}): P => ({
  shape: 'rbox', bone: B, segs: 0, size, pos, rot: o.rot ?? [(hash(seed + 1) - 0.5) * 8, (hash(seed + 2) - 0.5) * 12, (hash(seed + 3) - 0.5) * 8], round: 0.22, taper: o.taper,
  noise: [Math.min(...size) * (o.amp ?? 0.22), 1.6 / Math.max(...size), seed % 53], smooth: 0,
  color: o.color ?? (hash(seed) < 0.45 ? FK.ice : hash(seed) < 0.8 ? FK.iceDeep : FK.iceLight), shade: 0.94 + hash(seed + 4) * 0.14, mat: 'crystal', gloss: o.gloss ?? 0.35,
});
/** Cushion of snow: paper white with one flat shade and no strokes, so that it always reads as snow. */
export const snow = (pos: V3, size: V3, seed: number, o: { rot?: V3; color?: number; detail?: number } = {}): P => ({
  shape: 'sphere', bone: B, r: 1, detail: o.detail ?? 1, squash: size, noise: [Math.min(...size) * 0.22, 1.3 / Math.max(...size), seed % 47], smooth: 80,
  pos, rot: o.rot ?? [0, hash(seed) * 360, 0], color: o.color ?? FK.snow, mat: SNOW, gloss: 0,
});
/**
 * Clear prism with bevelled faces: pale frame, deep blue behind it, light that fades towards the foot. Corners lie at
 * 30° + 60° · i from +Z, so the faces look along 0°, 60°, …
 */
export function clearPrism(r: number, h: number, seed: number, o: { deep?: number; light?: number; pos?: V3; lean?: [number, number]; head?: number } = {}): P[] {
  const c = o.pos ?? [0, 0, 0];
  const lean = o.lean ?? [0, 0];
  const head = o.head ?? 0.5;
  const pale: number[] = [];
  const paleT: number[] = [];
  const deep: number[] = [];
  const deepT: number[] = [];
  const rad = (u: number): number => r * (1.07 - 0.1 * Math.min(1, u * 3) + 0.03 * Math.sin(u * 5 + seed));
  const at = (a: number, u: number, k = 1): V3 => [c[0] + Math.sin(a) * rad(u) * k + lean[0] * u, c[1] + h * u, c[2] + Math.cos(a) * rad(u) * k + lean[1] * u];
  const mix = (p: V3, q: V3, t: number): V3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  const quad = (out: number[], tone: number[], a: V3, b: V3, d: V3, e: V3, t: number): void => {
    out.push(...a, ...b, ...d, ...a, ...d, ...e);
    tone.push(t, t);
  };
  const levels = [0, 0.2, 0.52, 0.8, 1] as const;
  for (let i = 0; i < 6; i++) {
    const a0 = ((i - 0.5) / 6) * Math.PI * 2;
    const a1 = ((i + 0.5) / 6) * Math.PI * 2;
    for (let j = 0; j < 4; j++) {
      const u0 = levels[j] as number;
      const u1 = levels[j + 1] as number;
      const p00 = at(a0, u0);
      const p10 = at(a1, u0);
      const p11 = at(a1, u1);
      const p01 = at(a0, u1);
      const e = 0.13 + hash(seed + i * 3) * 0.05;
      const t = 0.78 + u1 * 0.3;
      quad(pale, paleT, p00, mix(p00, p10, e), mix(p01, p11, e), p01, t);
      quad(pale, paleT, mix(p00, p10, 1 - e), p10, p11, mix(p01, p11, 1 - e), t);
      const k = 0.62 + u1 * 0.5 + (hash(seed * 3 + i * 5 + j) - 0.5) * 0.22;
      // each pane is split along a cleft
      const A = mix(p00, p10, e);
      const Bb = mix(p00, p10, 1 - e);
      const C = mix(p01, p11, 1 - e);
      const D = mix(p01, p11, e);
      deep.push(...A, ...Bb, ...C, ...A, ...C, ...D);
      deepT.push(k, k * (0.84 + hash(seed + i * 7 + j * 3) * 0.3));
    }
    // cut head
    const top: V3 = [c[0] + lean[0] + (hash(seed) - 0.5) * r * 0.5, c[1] + h + r * head, c[2] + lean[1] + (hash(seed + 2) - 0.5) * r * 0.5];
    const m0 = mix(at(a0, 1), top, 0.4);
    const m1 = mix(at(a1, 1), top, 0.4);
    quad(pale, paleT, at(a0, 1), at(a1, 1), m1, m0, 1.12);
    pale.push(...m0, ...m1, ...top);
    paleT.push(1.2);
  }
  return [
    { shape: 'tris', bone: B, tris: pale, tint: paleT, color: o.light ?? FK.iceLight, mat: 'crystal', gloss: 0.45, smooth: 0 },
    { shape: 'tris', bone: B, tris: deep, tint: deepT, color: o.deep ?? FK.iceDeep, mat: 'crystal', gloss: 0.3, smooth: 0 },
  ];
}
/** Dressed block, `at` = middle of its foot. */
export function cut(size: V3, at: V3, seed: number, o: { color?: number; rot?: V3; round?: number; taper?: number | [number, number]; gloss?: number; mat?: SurfaceKind; tones?: readonly [number, number, number] } = {}): P {
  const t = hash(seed * 5 + 2);
  const c = o.tones ?? [FK.tombDark, FK.tomb, FK.tombLight];
  const r = o.rot ?? [0, 0, 0];
  return {
    shape: 'rbox', bone: B, segs: 0, size: [size[0] * (0.975 + hash(seed) * 0.03), size[1], size[2] * (0.96 + hash(seed + 2) * 0.06)],
    pos: [at[0], at[1] + size[1] / 2, at[2]], rot: [r[0], r[1] + (hash(seed + 3) - 0.5) * 1.6, r[2]], round: o.round ?? 0.12, taper: o.taper, noise: [0.01, 3, seed % 47], smooth: 20,
    color: o.color ?? (t < 0.3 ? c[0] : t < 0.76 ? c[1] : c[2]), shade: 0.93 + hash(seed + 6) * 0.13, mat: o.mat ?? 'stone', gloss: o.gloss,
  };
}
export const bar = (a: V3, b: V3, r: number, color: number = FK.steel, o: { sides?: number; mat?: SurfaceKind; r1?: number; emissive?: number } = {}): P => ({
  shape: 'loft', bone: B, path: [[...a, r], [...b, o.r1 ?? r]], sides: o.sides ?? 5, capStart: 'flat', capEnd: 'flat', color, mat: o.mat ?? 'metal', emissive: o.emissive,
});
export const box = (size: V3, pos: V3, color: number, o: { rot?: V3; mat?: SurfaceKind; shade?: number; gloss?: number; emissive?: number } = {}): P => ({ shape: 'box', bone: B, size, pos, rot: o.rot, color, mat: o.mat ?? 'metal', shade: o.shade, gloss: o.gloss, emissive: o.emissive });
export const plate = (outline: readonly (readonly [number, number])[], depth: number, pos: V3, color: number, o: { rot?: V3; mat?: SurfaceKind; bevel?: number; gloss?: number; emissive?: number } = {}): P => ({
  shape: 'extrude', bone: B, outline: outline.map(([x, y]): [number, number] => [x, y]), depth, bevel: o.bevel, pos, rot: o.rot, color, mat: o.mat ?? 'metal', gloss: o.gloss, emissive: o.emissive, smooth: 0,
});
/** Heads of rivets along a line. */
export const rivets = (a: V3, b: V3, n: number, r = 0.035, color: number = FK.steelLight): P[] => Array.from({ length: n }, (_, i): P => {
  const u = n === 1 ? 0.5 : i / (n - 1);
  return { shape: 'sphere', bone: B, r, detail: 0, pos: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u], color, mat: 'metal' };
});
/** Pale hairline (crack, edge of a block). */
export const vein = (pts: readonly V3[], r: number, color: number = FK.snowLight, emissive = 0): P => ({
  shape: 'loft', bone: B, sides: 3, subdiv: 0, path: pts.map((p, i): [number, number, number, number] => [...p, i === 0 || i === pts.length - 1 ? r * 0.3 : r]), color, mat: 'crystal', emissive: emissive || undefined,
});

/** Crest of Hochfirn, a crown over a peak, in the XY plane (about 1 unit high at s = 1). */
export function crest(pos: V3, rot: V3, s: number, color: number, depth = 0.03, mat: SurfaceKind = 'metal'): P[] {
  const e = (o: [number, number][]): P => plate(o.map(([x, y]): [number, number] => [x * s, y * s]), depth, pos, color, { rot, mat });
  return [
    // the peak, cut by its own ridge
    e([[-0.5, -0.5], [-0.06, -0.5], [-0.12, -0.18], [0.02, -0.06], [-0.03, 0.14], [-0.2, -0.12]]),
    e([[0.04, -0.5], [0.5, -0.5], [0.24, -0.06], [0.02, 0.14], [0.08, -0.08], [-0.03, -0.2]]),
    e([[-0.34, 0.26], [0.34, 0.26], [0.42, 0.62], [0.2, 0.42], [0.0, 0.72], [-0.2, 0.42], [-0.42, 0.62]]),
  ];
}
