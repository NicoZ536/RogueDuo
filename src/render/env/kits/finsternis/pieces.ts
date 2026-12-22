/**
 * Small vocabulary of the realm of darkness: bones to build with, blackened suns, candles, timber and iron.
 * All pieces are authored around the origin, +Y up, +Z = front (towards the camera), and seeded.
 */
import { femur, rod, skull } from '../../../models/recipes/finsternis/shared';
import type { ColorRef, SurfaceKind, Vec3Tuple } from '../../../models/types';
import { at, beam, pair } from '../shared/build';
import { hash, seq, stone } from '../versunkenes_reich/stone';
import type { P } from '../versunkenes_reich/stone';
import { FI } from './palette';

export const B = 'root';
export { at, beam, hash, pair, seq };
export type { P };
export type V = Vec3Tuple;

/** Cut stone in the violet grey of Auren. */
export const st = (size: V, pos: V, seed: number, o: { rot?: V; color?: ColorRef; round?: number; taper?: number | [number, number]; mat?: SurfaceKind; shade?: number } = {}): P => stone(size, pos, seed, { ...o, color: o.color ?? FI.stone });
/** Squared timber. */
export const post = (a: V, b: V, r: number, seed = 0, color: number = FI.wood): P => beam(a, b, r, seed, { color });
export const box = (size: V, pos: V, color: ColorRef, mat: SurfaceKind = 'wood', rot?: V, shade?: number): P => ({ shape: 'box', bone: B, size, pos, color, mat, ...(rot ? { rot } : {}), ...(shade ? { shade } : {}) });
export const turn = (profile: [number, number][], pos: V, color: ColorRef, mat: SurfaceKind = 'metal', sides = 10, o: { rot?: V; lobes?: number; lobeDepth?: number; emissive?: number; smooth?: number; shade?: number } = {}): P => ({ shape: 'lathe', bone: B, profile, sides, pos, color, mat, ...o });

/** Skull with a random look; `s` = height. */
export const head = (pos: V, s: number, yaw: number, seed: number, o: { pitch?: number; dark?: boolean } = {}): P[] =>
  skull(B, pos, s, [(o.pitch ?? 0) + (hash(seed) - 0.5) * 30, yaw, (hash(seed + 1) - 0.5) * 44], { color: o.dark ? FI.boneMid : hash(seed + 2) < 0.4 ? FI.boneMid : FI.bone, sides: 6, shade: 0.9 + hash(seed + 3) * 0.16 });
export const bone = (a: V, b: V, r: number, dark = false): P => femur(B, a, b, r, { color: dark ? FI.boneMid : FI.bone, sides: 4 });
export { rod };

/** One great rib: springs from the ground, sweeps out and in again. `side` −1 / +1. */
export function rib(side: number, foot: number, h: number, reach: number, r: number, z: number, o: { lean?: number; color?: number; tip?: number; seed?: number } = {}): P {
  const l = o.lean ?? 0;
  const pts: [number, number, number, number, number][] = [
    [side * foot, -0.3, z, r * 1.1, r * 0.9],
    [side * (foot + reach * 0.34), h * 0.24, z + l * 0.2, r * 1.15, r * 0.8],
    [side * (foot + reach * 0.3), h * 0.55, z + l * 0.55, r, r * 0.7],
    [side * (foot * 0.62), h * 0.84, z + l * 0.85, r * 0.78, r * 0.56],
    [side * (o.tip ?? 0.12), h, z + l, r * 0.3, r * 0.24],
  ];
  return { shape: 'loft', bone: B, path: pts, sides: 6, subdiv: 1, capStart: 'none', capEnd: 'flat', color: o.color ?? FI.bone, shade: 0.92 + hash((o.seed ?? 0) + 7) * 0.14, mat: 'bone' };
}

/** Relief of the blackened sun, facing +Z: dark disc, dull gold rim, straight and waved rays in turn. */
export function sunRelief(pos: V, r: number, o: { rays?: number; ray?: number; gold?: number; rim?: number; depth?: number; tilt?: number; glow?: number; sides?: number; disc?: number } = {}): P[] {
  const n = o.rays ?? 12;
  const l = o.ray ?? r * 0.55;
  const d = o.depth ?? 0.05;
  const gold = o.gold ?? FI.gold;
  const disc: [number, number][] = Array.from({ length: o.sides ?? 18 }, (_, i) => { const a = (i / (o.sides ?? 18)) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; });
  const out: P[] = [
    { shape: 'extrude', bone: B, outline: disc, depth: d, color: o.disc ?? FI.void, mat: 'metal', smooth: 0 },
    { shape: 'torus', bone: B, r, tube: o.rim ?? r * 0.09, segs: o.sides ?? 18, sides: 4, rot: [90, 0, 0], color: o.glow ? FI.corona : FI.goldLight, mat: 'metal', ...(o.glow ? { emissive: o.glow } : {}) } as P,
  ];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.PI / 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const q = l * (i % 2 === 0 ? 1 : 0.66);
    const b = Math.max(0.012, r * (i % 2 === 0 ? 0.15 : 0.1));
    const p = (e: number, w: number): [number, number] => [c * e - s * w, s * e + c * w];
    out.push({ shape: 'extrude', bone: B, outline: i % 2 === 0 ? [p(r * 1.05, -b), p(r + q, 0), p(r * 1.05, b)] : [p(r * 1.05, -b), p(r + q * 0.5, -b * 0.2), p(r + q, b * 0.5), p(r + q * 0.5, b), p(r * 1.05, b)], depth: d * 0.8, color: gold, mat: 'metal', smooth: 0 });
  }
  const tilted = o.tilt ?? 0;
  return out.map((p) => ({ ...p, pos: [(p.pos?.[0] ?? 0) + pos[0], (p.pos?.[1] ?? 0) + pos[1], (p.pos?.[2] ?? 0) + pos[2]], rot: [(p.rot?.[0] ?? 0) + tilted, p.rot?.[1] ?? 0, p.rot?.[2] ?? 0] }) as P);
}

/** Candle of bone wax with a run of wax at its foot. */
export function candle(x: number, z: number, h: number, seed: number, lit = true, y = 0): P[] {
  const r = 0.036 + hash(seed) * 0.022;
  const out: P[] = [turn([[r * 1.8, 0], [r * 1.05, 0.04], [r * 0.94, h], [0, h - 0.01]], [x, y, z], FI.wax, 'skin', 5, { shade: 0.88 + hash(seed + 4) * 0.2 })];
  if (lit) out.push({ shape: 'crystal', bone: B, r: 0.034, h: 0.14, sides: 4, mid: 0.3, pos: [x, y + h + 0.06, z], color: FI.corona, emissive: 0.85 });
  return out;
}

/** Links of a heavy chain from a to b with sag. */
export function links(a: V, b: V, sag: number, n: number, r: number, color: number, glow = 0, every = 0): P[] {
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]) || 0.01;
  const yaw = (Math.atan2(b[0] - a[0], b[2] - a[2]) * 180) / Math.PI;
  return Array.from({ length: n }, (_, i): P => {
    const t = (i + 0.5) / n;
    const slope = (b[1] - a[1] - sag * 4 * (1 - 2 * t)) / len;
    const lit = every > 0 && i % every === every - 1;
    return { shape: 'torus', bone: B, r, tube: r * 0.27, segs: 8, sides: 4, pos: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t], rot: [(-Math.atan(slope) * 180) / Math.PI, yaw, i % 2 === 0 ? 0 : 90], scale: [0.72, 1, 1.35], ...(lit && glow > 0 ? { color: FI.crimson, emissive: glow } : { color, mat: 'metal' }) } as P;
  });
}

/** Robed stone or living figure from the shoulders down: one pleated body. */
export const gown = (h: number, r: number, color: ColorRef, mat: SurfaceKind, o: { sides?: number; lobes?: number; depth?: number; lean?: number; shade?: number } = {}): P => ({
  shape: 'lathe', bone: B, sides: o.sides ?? 16, lobes: o.lobes ?? 8, lobeDepth: o.depth ?? 0.12, lobeFade: 0.85,
  profile: [[r, 0], [r * 0.92, h * 0.08], [r * 0.66, h * 0.4], [r * 0.58, h * 0.62], [r * 0.7, h * 0.82], [r * 0.62, h * 0.94], [r * 0.24, h]],
  rot: [o.lean ?? 0, 0, 0], color, mat, shade: o.shade,
});
/** Sleeve / arm through points. */
export const limb = (pts: [number, number, number, number, number?][], color: ColorRef, mat: SurfaceKind, sides = 6): P => ({ shape: 'loft', bone: B, path: pts, sides, subdiv: 1, capStart: 'flat', capEnd: 'flat', color, mat });

/** Plank with a worn edge. */
export const plank = (size: V, pos: V, seed: number, rot?: V, color: number = FI.wood): P => ({ shape: 'rbox', bone: B, segs: 0, size, pos, ...(rot ? { rot } : {}), round: 0.12, color, shade: 0.8 + hash(seed) * 0.36, mat: 'wood', smooth: 24 });

export const shift = (ps: readonly P[], x: number, y = 0, z = 0): P[] => ps.map((p) => ({ ...p, pos: [(p.pos?.[0] ?? 0) + x, (p.pos?.[1] ?? 0) + y, (p.pos?.[2] ?? 0) + z] }) as P);
