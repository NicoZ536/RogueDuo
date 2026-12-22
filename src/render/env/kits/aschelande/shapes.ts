/** Shape vocabulary of the Aschelande kit: hexagonal basalt, slag lumps, cut blocks, forged links, tongues of fire. */
import type { PartDef, SurfaceKind } from '../../../models/types';
import { hash } from '../fluesterwald/growth';
import { AK } from './palette';

export { hash };
export type P = PartDef;
export type V3 = [number, number, number];
export const B = 'root';
/** Clean surface: keeps settled ash off things that are hot, wet or freshly made (see ink shader, uMoss). */
export const CLEAN = 0.06;

/** Hexagonal basalt column (24 triangles + bevelled top); `y` = foot. */
export function hex(x: number, z: number, r: number, h: number, seed: number, o: { y?: number; color?: number; tilt?: V3 } = {}): P {
  const t = hash(seed * 3 + 1);
  return {
    shape: 'lathe',
    bone: B,
    profile: [[r, 0], [r * 0.985, h - r * 0.18], [r * 0.84, h - 0.02], [0, h + (hash(seed + 4) - 0.5) * r * 0.16]],
    sides: 6,
    pos: [x, o.y ?? -0.15, z],
    rot: o.tilt ?? [(hash(seed + 5) - 0.5) * 3, 30 + (hash(seed + 6) - 0.5) * 10, (hash(seed + 7) - 0.5) * 3],
    color: o.color ?? (t < 0.32 ? AK.basaltDark : t < 0.78 ? AK.basalt : AK.basaltLight),
    shade: 0.92 + hash(seed + 2) * 0.16,
    mat: 'stone',
    smooth: 0,
  };
}

/** Honeycomb of columns within an ellipse; `height(d, i)` gives the height at normalised distance d. */
export function hexBundle(rx: number, rz: number, r: number, seed: number, height: (d: number, i: number) => number, z0 = 0): P[] {
  const out: P[] = [];
  const dx = r * 1.76;
  const dz = r * 1.52;
  let i = 0;
  for (let j = -Math.ceil(rz / dz); j <= Math.ceil(rz / dz); j++) for (let k = -Math.ceil(rx / dx); k <= Math.ceil(rx / dx); k++) {
    const x = (k + (((j % 2) + 2) % 2) * 0.5) * dx;
    const z = j * dz;
    const d = Math.hypot(x / rx, z / rz);
    i++;
    if (d > 1) continue;
    const h = height(d, i);
    if (h > 0.05) out.push(hex(x, z + z0, r * (0.94 + hash(seed + i) * 0.08), h, seed + i * 7));
  }
  return out;
}

/** Lump of slag, ash or lava stone. */
export const lump = (pos: V3, size: V3, seed: number, color: number, o: { rot?: V3; gloss?: number; detail?: number; smooth?: number; amp?: number; mat?: SurfaceKind } = {}): P => ({
  shape: 'sphere', bone: B, r: 1, detail: o.detail ?? 1, squash: size, noise: [Math.min(size[0], size[1], size[2]) * (o.amp ?? 0.4), 0.95 / Math.max(size[0], size[1], size[2]), seed % 61], smooth: o.smooth ?? 18, pos, rot: o.rot ?? [0, hash(seed) * 360, 0], color, shade: 0.92 + hash(seed + 1) * 0.16, mat: o.mat ?? 'stone', gloss: o.gloss,
});

/** Shard of obsidian: a faceted, slightly bent needle. */
export function shard(foot: V3, tip: V3, r: number, color: number, sides = 5): P {
  const m: V3 = [foot[0] + (tip[0] - foot[0]) * 0.42, foot[1] + (tip[1] - foot[1]) * 0.5, foot[2] + (tip[2] - foot[2]) * 0.42];
  return { shape: 'loft', bone: B, path: [[foot[0], foot[1], foot[2], r], [m[0], m[1], m[2], r * 0.78, r * 0.6], [tip[0], tip[1], tip[2], r * 0.05]], sides, subdiv: 0, color, mat: 'stone', gloss: 0.5, smooth: 0 };
}

/** Dressed block (44 triangles), `y` = foot. */
export function cut(size: V3, at: V3, seed: number, o: { color?: number; rot?: V3; round?: number; taper?: number | [number, number]; gloss?: number; mat?: SurfaceKind; tones?: readonly [number, number, number] } = {}): P {
  const t = hash(seed * 5 + 2);
  const c = o.tones ?? [AK.fortDark, AK.fort, AK.fortLight];
  const r = o.rot ?? [0, 0, 0];
  return {
    shape: 'rbox', bone: B, segs: 0,
    size: [size[0] * (0.97 + hash(seed) * 0.04), size[1], size[2] * (0.95 + hash(seed + 2) * 0.08)],
    pos: [at[0], at[1] + size[1] / 2, at[2]],
    rot: [r[0], r[1] + (hash(seed + 3) - 0.5) * 2.4, r[2] + (hash(seed + 4) - 0.5) * 1.2],
    round: o.round ?? 0.14, taper: o.taper, noise: [0.014, 3, seed % 47],
    color: o.color ?? (t < 0.3 ? c[0] : t < 0.76 ? c[1] : c[2]), shade: 0.92 + hash(seed + 6) * 0.15, mat: o.mat ?? 'stone', gloss: o.gloss, smooth: 20,
  };
}

/** Plain iron bar between two points. */
export const bar = (a: V3, b: V3, r: number, color: number = AK.iron, o: { sides?: number; mat?: SurfaceKind; r1?: number } = {}): P => ({ shape: 'loft', bone: B, path: [[a[0], a[1], a[2], r], [b[0], b[1], b[2], o.r1 ?? r]], sides: o.sides ?? 5, capStart: 'flat', capEnd: 'flat', color, mat: o.mat ?? 'metal', smooth: 24 });
export const box = (size: V3, pos: V3, color: number, o: { rot?: V3; mat?: SurfaceKind; shade?: number; gloss?: number; emissive?: number } = {}): P => ({ shape: 'box', bone: B, size, pos, rot: o.rot, color, mat: o.mat ?? 'metal', shade: o.shade, gloss: o.gloss, emissive: o.emissive });

/** Forged link lying or standing: long axis X before `rot`, in the XZ plane. */
export const link = (pos: V3, rot: V3, r: number, tube: number, color: number, o: { long?: number; segs?: number; sides?: number; gloss?: number } = {}): P => ({ shape: 'torus', bone: B, r, tube, segs: o.segs ?? 12, sides: o.sides ?? 5, scale: [o.long ?? 1.45, 1, 1], pos, rot, color, mat: 'metal', gloss: o.gloss });

/** Sagging chain of alternating links between two points. */
export function chainRun(a: V3, b: V3, sag: number, r: number, color: number = AK.iron): P[] {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) + sag;
  const n = Math.max(2, Math.round(len / (r * 2.5)));
  const yaw = (Math.atan2(-(b[2] - a[2]), b[0] - a[0]) * 180) / Math.PI;
  const flat = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const out: P[] = [];
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const y = a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * sag;
    const slope = ((b[1] - a[1]) - Math.cos(u * Math.PI) * Math.PI * sag) / Math.max(0.001, flat);
    const pitch = flat < 0.01 ? 90 : (Math.atan(slope) * 180) / Math.PI;
    out.push({ shape: 'torus', bone: B, r, tube: r * 0.27, segs: 8, sides: 3, scale: [1.5, 1, 1], pos: [a[0] + (b[0] - a[0]) * u, y, a[2] + (b[2] - a[2]) * u], rot: [i % 2 ? 90 : 12, yaw, pitch], color, mat: 'metal' });
  }
  return out;
}

/** Tongues of fire around a point. */
export function fire(c: V3, r: number, h: number, n: number, seed = 1): P[] {
  const out: P[] = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + seed;
    const d = i === 0 ? 0 : r * (0.35 + 0.5 * hash(seed + i * 3));
    const k = i === 0 ? 1 : 0.42 + 0.45 * hash(seed * 7 + i);
    const x = c[0] + Math.cos(a) * d;
    const z = c[2] + Math.sin(a) * d;
    const w = r * (i === 0 ? 0.5 : 0.34);
    const s = i % 2 ? 1 : -1;
    out.push({ shape: 'loft', bone: B, path: [[x, c[1], z, w * 0.7], [x + s * w * 0.3, c[1] + h * k * 0.3, z, w], [x - s * w * 0.4, c[1] + h * k * 0.64, z + w * 0.2, w * 0.5], [x + s * w * 0.25, c[1] + h * k, z, 0.005]], sides: 5, subdiv: 1, color: i === 0 ? 0xff7a24 : 0xe8481c, emissive: i === 0 ? 0.55 : 0.5 });
  }
  return out;
}
/** Bed of coals: a heap of black lumps, the fire shows only in the gaps between them. */
export function coals(c: V3, r: number, seed = 1, n = 6): P[] {
  const out: P[] = [{ shape: 'sphere', bone: B, r: r * 0.96, detail: 1, squash: [1, 0.22, 1], noise: [r * 0.1, 2, seed], smooth: 12, pos: [c[0], c[1] - r * 0.12, c[2]], color: 0xc83c18, emissive: 0.4 }];
  const m = n * 2 + 1;
  for (let i = 0; i < m; i++) {
    const d = r * 0.82 * Math.sqrt((i + 0.4) / m);
    const k = r * (0.2 + hash(seed + i * 3) * 0.1);
    out.push({ shape: 'sphere', bone: B, r: 1, detail: 0, squash: [k * 1.2, k * 0.8, k], pos: [c[0] + Math.cos(i * 2.4 + seed) * d, c[1] + r * 0.1 * (1 - d / r) + k * 0.2, c[2] + Math.sin(i * 2.4 + seed) * d], rot: [i * 50, i * 71, i * 13], color: i % 4 === 0 ? AK.slagDark : AK.black, mat: 'stone', gloss: CLEAN });
  }
  return out;
}
/** Crooked glowing seam. */
export const ember = (pts: readonly V3[], r: number, color: number = AK.ember): P => ({ shape: 'loft', bone: B, path: pts.map((p, i): [number, number, number, number] => [p[0], p[1], p[2], i === 0 || i === pts.length - 1 ? r * 0.2 : r]), sides: 4, subdiv: 0, color, emissive: 1 });

/** Hammer standing in two tongues of fire: the marshal's crest in the XY plane. */
export function crest(pos: V3, rot: V3, s: number, color: number, depth = 0.03): P[] {
  const e = (outline: [number, number][]): P => ({ shape: 'extrude', bone: B, outline: outline.map(([x, y]): [number, number] => [x * s, y * s]), depth, pos, rot, color, mat: 'metal', smooth: 0 });
  const tongue = (k: number): [number, number][] => {
    const o: [number, number][] = [[0.1, -0.56], [0.4, -0.42], [0.52, -0.14], [0.42, 0.18], [0.36, -0.08], [0.26, 0.04], [0.26, -0.22], [0.12, -0.3]];
    return (k > 0 ? o : o.reverse()).map(([x, y]): [number, number] => [x * k, y]);
  };
  return [
    e([[-0.055, -0.62], [0.055, -0.62], [0.055, 0.24], [0.3, 0.24], [0.36, 0.3], [0.36, 0.5], [0.3, 0.56], [-0.3, 0.56], [-0.36, 0.5], [-0.36, 0.3], [-0.3, 0.24], [-0.055, 0.24]]),
    e(tongue(1)),
    e(tongue(-1)),
  ];
}
/** Tally marks: groups of four strokes with a slash. */
export function tally(n: number, x0: number, y: number, z: number, s: number, color: number, o: { rot?: V3; per?: number } = {}): P[] {
  const out: P[] = [];
  const per = o.per ?? 20;
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / per);
    const col = i % per;
    const g = Math.floor(col / 5);
    const slash = col % 5 === 4;
    const x = x0 + g * s * 1.35 + (slash ? 1.5 : col % 5) * s * 0.24;
    out.push({ shape: 'box', bone: B, size: [s * 0.075, s * (slash ? 1.15 : 0.9), 0.03], pos: [x, y - row * s * 1.35, z], rot: [o.rot?.[0] ?? 0, o.rot?.[1] ?? 0, slash ? 62 : (hash(i) - 0.5) * 9], color, mat: 'stone', gloss: CLEAN });
  }
  return out;
}
