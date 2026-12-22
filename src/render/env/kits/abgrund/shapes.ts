/**
 * Shape vocabulary of the abyss kit: broken crystal, palace masonry torn out of its wall with light on its underside,
 * chain links thick as towers, and wedges — flat above, tapering into crystal below. The wedge is the signature form.
 */
import { place } from '../../../models/compose';
import { crystal, seam, shard } from '../../../models/recipes/abgrund/shared';
import type { CrystalLook } from '../../../models/recipes/abgrund/shared';
import type { PartDef, Vec3Tuple } from '../../../models/types';
import { AB } from './palette';

export type P = PartDef;
export type V3 = Vec3Tuple;
export const B = 'root';

/** 0..1 from an integer or a fraction. */
export function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
export const grp = (parts: P[], pos: V3, rot: V3 = [0, 0, 0], scale = 1): P[] => place(parts, { bone: B, pos, rot, scale });

/** Dressed block of palace stone with worn corners. `pos` = centre. */
export const block = (size: V3, pos: V3, seed: number, o: { color?: number; rot?: V3; amp?: number; taper?: number | [number, number]; round?: number } = {}): P => ({
  shape: 'rbox', bone: B, segs: 0, size, pos, rot: o.rot ?? [0, 0, 0], round: o.round ?? 0.12, taper: o.taper,
  noise: [Math.min(...size) * (o.amp ?? 0.08), 1.4 / Math.max(...size), seed % 53], smooth: 0,
  color: o.color ?? (hash(seed) < 0.3 ? AB.stoneLight : hash(seed) < 0.78 ? AB.stone : AB.stoneDark), shade: 0.94 + hash(seed + 4) * 0.13, mat: 'stone',
});
/** Fragment with flat broken faces. */
export const chunk = (r: number, pos: V3, seed: number, o: { color?: number; squash?: V3; rot?: V3 } = {}): P => ({
  shape: 'sphere', bone: B, r, detail: 0, squash: o.squash ?? [1.15, 0.8, 0.95], noise: [r * 0.3, 1.1 / r, seed % 41], smooth: 0,
  pos, rot: o.rot ?? [hash(seed) * 90, hash(seed + 1) * 360, hash(seed + 2) * 60], color: o.color ?? AB.stone, mat: 'stone', shade: 0.92 + hash(seed + 5) * 0.2,
});

/** Irregular polygon outline (x, z), counter-clockwise, `n` corners. */
export function outline(rx: number, rz: number, n: number, seed: number, jag = 0.22): [number, number][] {
  return Array.from({ length: n }, (_, i): [number, number] => {
    const a = ((i + (hash(seed + i * 3) - 0.5) * 0.7) / n) * Math.PI * 2;
    const k = 1 - jag * 0.5 + hash(seed + i * 7 + 1) * jag;
    return [Math.cos(a) * rx * k, Math.sin(a) * rz * k];
  });
}

/**
 * Floating wedge: paved top, a course of masonry, below it crystal that tapers to hanging points. The lower half is
 * tinted by the light of the drop. `top` = height of its surface.
 */
export function wedge(rx: number, rz: number, top: number, deep: number, seed: number, o: { far?: boolean; paved?: boolean; n?: number } = {}): P[] {
  const n = o.n ?? 8;
  const ring = outline(rx, rz, n, seed);
  const c = o.far ? { top: AB.farLight, stone: AB.far, crystal: AB.farDark, under: 0x6e5748 } : { top: AB.stone, stone: AB.stoneDark, crystal: AB.crystal, under: AB.under };
  const rock: number[] = [];
  const tint: number[] = [];
  const low: number[] = [];
  const lowT: number[] = [];
  const cap: number[] = [];
  const capT: number[] = [];
  const course = 0.16 * deep;
  const at = (i: number, k: number, y: number, sx = 0): V3 => {
    const p = ring[((i % n) + n) % n] as [number, number];
    return [p[0] * k + sx, y, p[1] * k];
  };
  const tri = (to: number[], t: number[], a: V3, b: V3, d: V3, s: number): void => {
    to.push(...a, ...b, ...d);
    t.push(s);
  };
  const tip: V3 = [(hash(seed) - 0.5) * rx * 0.6, top - deep, (hash(seed + 1) - 0.5) * rz * 0.5];
  for (let i = 0; i < n; i++) {
    const s = 0.82 + hash(seed + i * 5) * 0.36;
    tri(cap, capT, [0, top, 0], at(i + 1, 1, top), at(i, 1, top), 0.94 + hash(seed + i) * 0.12);
    // (corners run counter-clockwise seen from above with z down, so the outside is a → next)
    const y1 = top - course;
    tri(rock, tint, at(i, 1, top), at(i + 1, 1, top), at(i + 1, 0.95, y1), s);
    tri(rock, tint, at(i, 1, top), at(i + 1, 0.95, y1), at(i, 0.95, y1), s * 0.94);
    // crystal: every corner hangs down a different way
    const d0 = y1 - deep * (0.16 + hash(seed + (i % n) * 11) * 0.3);
    const d1 = y1 - deep * (0.16 + hash(seed + ((i + 1) % n) * 11) * 0.3);
    const a = at(i, 0.95, y1);
    const b = at(i + 1, 0.95, y1);
    const e = at(i, 0.62, d0, tip[0] * 0.3);
    const f = at(i + 1, 0.62, d1, tip[0] * 0.3);
    tri(low, lowT, a, b, f, 0.7 + hash(seed + i * 13) * 0.5);
    tri(low, lowT, a, f, e, 0.7 + hash(seed + i * 17) * 0.5);
    tri(low, lowT, e, f, tip, 0.8 + hash(seed + i * 19) * 0.6);
  }
  const out: P[] = [
    { shape: 'tris', bone: B, tris: cap, tint: capT, color: c.top, mat: 'stone', smooth: 0 },
    { shape: 'tris', bone: B, tris: rock, tint, color: c.stone, mat: 'stone', smooth: 0 },
    { shape: 'tris', bone: B, tris: low, tint: lowT, color: c.crystal, mat: 'crystal', gloss: 0.35, smooth: 0 },
  ];
  // columns that hang beside the main point; what looks down is lit
  const m = o.far ? 3 : 4;
  for (let i = 0; i < m; i++) {
    const p = ring[Math.floor(hash(seed + i * 23) * n)] as [number, number];
    const k = 0.35 + hash(seed + i * 29) * 0.4;
    const y = top - course * 1.4;
    const l = deep * (0.35 + hash(seed + i * 31) * 0.4);
    out.push(shard(B, [p[0] * k, y, p[1] * k], [p[0] * k * 0.8, y - l, p[1] * k * 0.8], Math.min(rx, rz) * 0.2, seed + i, { mid: 0.2, color: i % 2 ? c.under : c.crystal }));
  }
  return out;
}

/** One link of a chain, thick, with a flat worn inner edge. Length runs along Y. */
export function thickLink(len: number, wide: number, tube: number, o: { color?: number; sides?: number; steps?: number; gap?: number; noise?: number } = {}): P {
  const n = o.steps ?? 14;
  const gap = o.gap ?? 0;
  const path: [number, number, number, number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = gap / 2 + (i / n) * (Math.PI * 2 - gap);
    const straight = len / 2 - wide / 2;
    path.push([Math.sin(a) * (wide / 2 - tube), Math.sign(Math.cos(a)) * straight * Math.min(1, Math.abs(Math.cos(a)) * 4) + Math.cos(a) * (wide / 2 - tube), 0, tube, tube * 0.86]);
  }
  return { shape: 'loft', bone: B, path, sides: o.sides ?? 6, subdiv: 0, capStart: gap ? 'flat' : 'none', capEnd: gap ? 'flat' : 'none', side: [0, 0, 1], color: o.color ?? AB.steel, mat: 'metal', gloss: 0.3, smooth: 30, noise: o.noise ? [o.noise, 0.9, 7] : undefined };
}
/** Bands of rust and bare metal around a link at angle `deg` (0 = top). */
export const band = (len: number, wide: number, tube: number, deg: number, color: number, w = 0.5, k = 1.06): P => {
  const at = (a: number): [number, number, number, number, number] => {
    const straight = len / 2 - wide / 2;
    return [Math.sin(a) * (wide / 2 - tube), Math.sign(Math.cos(a)) * straight * Math.min(1, Math.abs(Math.cos(a)) * 4) + Math.cos(a) * (wide / 2 - tube), 0, tube * k, tube * 0.86 * k];
  };
  const a = (deg / 180) * Math.PI;
  return { shape: 'loft', bone: B, path: [at(a - w / 2), at(a), at(a + w / 2)], sides: 6, subdiv: 0, side: [0, 0, 1], color, mat: 'metal', smooth: 30 };
};
/** Chain of alternating links along a polyline of link centres. */
export function chainRun(pts: readonly V3[], len: number, wide: number, tube: number, o: { color?: number; steps?: number; sides?: number } = {}): P[] {
  const out: P[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i] as V3;
    const b = pts[i + 1] as V3;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dz = b[2] - a[2];
    const yaw = (Math.atan2(dx, dz) * 180) / Math.PI;
    const pitch = (Math.atan2(Math.hypot(dx, dz), dy) * 180) / Math.PI;
    // turn around its own length first (odd links stand on edge), then lean along the run
    const l = grp([thickLink(len, wide, tube, { color: o.color ?? (i % 3 === 1 ? AB.steelDark : AB.steel), steps: o.steps ?? 10, sides: o.sides ?? 5 })], [0, 0, 0], [0, i % 2 ? 90 : 0, 0]);
    out.push(...grp(grp(l, [0, 0, 0], [pitch, 0, 0]), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [0, yaw, 0]));
  }
  return out;
}
/** Points along a parabola from a to b that sags by `sag`, `n` links. */
export const sagging = (a: V3, b: V3, n: number, sag: number): V3[] => Array.from({ length: n + 1 }, (_, i): V3 => {
  const t = i / n;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
});

/** Needle of crystal with a bend and a broken cross section. */
export const spike = (a: V3, b: V3, r: number, seed: number, o: CrystalLook & { bend?: V3 } = {}): P => {
  const m = 0.42;
  const k = o.bend ?? [0, 0, 0];
  const at = (t: number): V3 => [a[0] + (b[0] - a[0]) * t + k[0] * 4 * t * (1 - t), a[1] + (b[1] - a[1]) * t + k[1] * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t + k[2] * 4 * t * (1 - t)];
  return crystal(B, [[...at(0), r * 0.96], [...at(m * 0.5), r], [...at(m + 0.24), r * 0.66], [...b, 0]], seed, { sides: 5, vary: 0.5, ...o });
};
export { crystal, seam, shard };
/** Plate standing in the XY plane from points (x, y). */
export const pane = (pts: readonly (readonly [number, number])[], depth: number, pos: V3, color: number, o: { rot?: V3; bevel?: number; emissive?: number; mat?: P['mat']; gloss?: number; shade?: number } = {}): P => {
  let s = 0;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length] as readonly [number, number];
    s += p[0] * q[1] - q[0] * p[1];
  });
  const list = pts.map(([x, y]): [number, number] => [x, y]);
  return { shape: 'extrude', bone: B, outline: s < 0 ? list.reverse() : list, depth, bevel: o.bevel, pos, rot: o.rot, color, mat: o.mat ?? 'crystal', gloss: o.gloss ?? 0.4, emissive: o.emissive, shade: o.shade, smooth: 0 };
};
/** Glowing line along points (magenta by default). */
export const vein = (pts: readonly V3[], r: number, emissive = 0.9, color: number = AB.magenta): P => seam(B, pts, r, emissive, { color });
/** Dull bright edge. */
export const rimLine = (pts: readonly V3[], r: number, color: number = AB.edge): P => ({ shape: 'loft', bone: B, sides: 3, subdiv: 0, capStart: 'none', capEnd: 'none', color, mat: 'crystal', path: pts.map((p): [number, number, number, number] => [p[0], p[1], p[2], r]) });
