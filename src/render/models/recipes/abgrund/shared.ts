/**
 * Material language of the abyss: black crystal that broke along flat faces, bleached palace stone, chain steel, court
 * cloth without colour — and one magenta light that always sits inside, behind a crack. The facets are the signature:
 * every face carries its own brightness, so a crystal reads as crystal without a single gradient.
 */
import type { ColorRef, Palette, PartDef, SurfaceKind, Vec3Tuple } from '../../types';

export const AM = {
  crystal: 0x4a3f63,
  crystalLight: 0x74668f,
  crystalDark: 0x30273f,
  edge: 0xa79bc4,
  stone: 0x817b8c,
  stoneLight: 0xa29cad,
  stoneDark: 0x575161,
  steel: 0x5f6476,
  steelLight: 0x858b9e,
  steelDark: 0x3f424f,
  rust: 0x6b5147,
  cloth: 0x4a4159,
  clothLight: 0x8d839c,
  clothDark: 0x2f283c,
  skin: 0x9d95a6,
  void: 0x0c0913,
  bronze: 0x8a6a3a,
  gold: 0xd9b36a,
  goldLight: 0xf0d592,
  magenta: 0xc04fd0,
  core: 0xe07af0,
  cyan: 0x6fe3e1,
} as const;

export const AB_PALETTE: Palette = { base: AM.stone, secondary: AM.cloth, metal: AM.steel, skin: AM.skin, accent: AM.magenta, dark: AM.clothDark, bone: AM.stoneLight };

const D = 180 / Math.PI;

/** Deterministic scatter. */
export function rng(seed: number): () => number {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

/** Station of a crystal: centre, half width, half depth. */
export type Station = [number, number, number, number, number?];
export interface CrystalLook {
  sides?: number;
  color?: ColorRef;
  mat?: SurfaceKind;
  /** Difference in brightness between the faces (default 0.42). */
  vary?: number;
  /** Irregularity of the corners (default 0.16). */
  jitter?: number;
  /** Direction the depth axis (`rz`) of every ring looks to; default +Z, for shards along Z it is +Y. */
  front?: Vec3Tuple;
  shade?: number;
  gloss?: number;
  mirror?: boolean;
  /** Turn of the cross section in degrees. */
  roll?: number;
}

/**
 * A piece of broken crystal: hard faces along a centre line, each with a tone of its own. The last station closes to
 * a point when its radius is small, otherwise it is cut flat.
 */
export function crystal(bone: string, path: readonly Station[], seed: number, o: CrystalLook = {}): PartDef {
  const n = o.sides ?? 5;
  const q = rng(seed + 3);
  const vary = o.vary ?? 0.42;
  const jit = o.jitter ?? 0.16;
  const ang = Array.from({ length: n }, (_, i) => ((i + (q() - 0.5) * jit * 2.4) / n) * Math.PI * 2 + (o.roll ?? 0) / D);
  const rad = Array.from({ length: n }, () => 1 + (q() - 0.5) * jit * 2);
  const rings: Vec3Tuple[][] = path.map((p, j) => {
    const a = path[Math.max(0, j - 1)] as Station;
    const b = path[Math.min(path.length - 1, j + 1)] as Station;
    const t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const f = o.front ?? (Math.abs(t[2]) > 0.8 ? ([0, 1, 0] as Vec3Tuple) : ([0, 0, 1] as Vec3Tuple));
    const u = unit(cross(f, t));
    const v = cross(t, u);
    const rx = p[3];
    const rz = p[4] ?? p[3];
    return ang.map((w, i): Vec3Tuple => {
      const k = rad[i] as number;
      const c = Math.cos(w) * rx * k;
      const s = Math.sin(w) * rz * k;
      return [p[0] + u[0] * c + v[0] * s, p[1] + u[1] * c + v[1] * s, p[2] + u[2] * c + v[2] * s];
    });
  });
  const tris: number[] = [];
  const tint: number[] = [];
  const face = (a: Vec3Tuple, b: Vec3Tuple, c: Vec3Tuple, k: number): void => {
    tris.push(...a, ...b, ...c);
    tint.push(k);
  };
  const tone = (): number => 1 - vary * 0.5 + q() * vary;
  for (let j = 0; j < rings.length - 1; j++) {
    const lo = rings[j] as Vec3Tuple[];
    const hi = rings[j + 1] as Vec3Tuple[];
    const point = ((path[j + 1] as Station)[3] ?? 0) < 0.012;
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      const t = tone();
      if (point) face(lo[i]!, lo[k]!, (path[j + 1] as Station).slice(0, 3) as Vec3Tuple, t);
      else if (((path[j] as Station)[3] ?? 0) < 0.012) face((path[j] as Station).slice(0, 3) as Vec3Tuple, hi[k]!, hi[i]!, t);
      else {
        face(lo[i]!, lo[k]!, hi[k]!, t);
        face(lo[i]!, hi[k]!, hi[i]!, t * (0.92 + q() * 0.16));
      }
    }
  }
  for (const end of [0, rings.length - 1]) {
    const p = path[end] as Station;
    if (p[3] < 0.012) continue;
    const r = rings[end] as Vec3Tuple[];
    const c: Vec3Tuple = [p[0], p[1], p[2]];
    const t = end === 0 ? 0.8 : 1.14;
    for (let i = 0; i < n; i++) if (end === 0) face(c, r[(i + 1) % n]!, r[i]!, t);
    else face(c, r[i]!, r[(i + 1) % n]!, t * (0.94 + q() * 0.12));
  }
  return { shape: 'tris', bone, tris, tint, color: o.color ?? AM.crystal, mat: o.mat ?? 'crystal', gloss: o.gloss ?? 0.35, smooth: 0, shade: o.shade, mirror: o.mirror };
}

/** Shard from foot to tip: thickest a third of the way up, chisel point. `flat` = depth / width. */
export function shard(bone: string, foot: Vec3Tuple, tip: Vec3Tuple, r: number, seed: number, o: CrystalLook & { mid?: number; flat?: number } = {}): PartDef {
  const m = o.mid ?? 0.34;
  const f = o.flat ?? 1;
  const at = (k: number, w: number): Station => [foot[0] + (tip[0] - foot[0]) * k, foot[1] + (tip[1] - foot[1]) * k, foot[2] + (tip[2] - foot[2]) * k, w, w * f];
  return crystal(bone, [at(0, r * 0.72), at(m, r), at(1, 0)], seed, { sides: 4, ...o });
}

/** Shard with one bend (claws, legs, horns of crystal). */
export const bent = (bone: string, a: Vec3Tuple, b: Vec3Tuple, c: Vec3Tuple, r: number, seed: number, o: CrystalLook & { flat?: number } = {}): PartDef => {
  const f = o.flat ?? 1;
  return crystal(bone, [[...a, r * 0.7, r * 0.7 * f], [...b, r, r * f], [...c, 0]], seed, { sides: 4, ...o });
};

/** Light behind a crack: a thin glowing seam along points, pointed at both ends. */
export const seam = (bone: string, pts: readonly Vec3Tuple[], r: number, emissive = 1, o: { mirror?: boolean; sides?: number; color?: ColorRef } = {}): PartDef => ({
  shape: 'loft', bone, sides: o.sides ?? 3, subdiv: 0, capStart: 'none', capEnd: 'none', color: o.color ?? 'accent', emissive, mat: 'crystal', mirror: o.mirror,
  path: pts.map((p, i): [number, number, number, number] => [p[0], p[1], p[2], i === 0 || i === pts.length - 1 ? Math.max(0.004, r * 0.3) : Math.max(0.0145, r * 1.25)]),
});
/** The same as a dull, unlit hairline: the edge of a facet that catches the rim light. */
export const edge = (bone: string, pts: readonly Vec3Tuple[], r: number, color: number = AM.edge, mirror = false): PartDef => ({
  shape: 'loft', bone, sides: 3, subdiv: 0, capStart: 'none', capEnd: 'none', color, mat: 'crystal', mirror,
  path: pts.map((p, i): [number, number, number, number] => [p[0], p[1], p[2], i === 0 || i === pts.length - 1 ? r * 0.3 : r]),
});

/** A tuft of crystals growing out of a surface: `n` shards leaning away from `dir`. */
export function growth(bone: string, at: Vec3Tuple, dir: Vec3Tuple, n: number, len: number, seed: number, o: CrystalLook & { spread?: number; r?: number } = {}): PartDef[] {
  const q = rng(seed);
  const d = unit(dir);
  const u = unit(cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], d));
  const v = cross(d, u);
  const out: PartDef[] = [];
  const { spread = 0.6, r = len * 0.17, ...look } = o;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + q() * 0.9;
    const k = i === 0 ? 0.08 : spread * (0.6 + q() * 0.6);
    const l = len * (i === 0 ? 1 : 0.45 + q() * 0.4);
    const e = unit([d[0] + (u[0] * Math.cos(a) + v[0] * Math.sin(a)) * k, d[1] + (u[1] * Math.cos(a) + v[1] * Math.sin(a)) * k, d[2] + (u[2] * Math.cos(a) + v[2] * Math.sin(a)) * k]);
    const f = i === 0 ? 0 : r * 0.55;
    const s: Vec3Tuple = [at[0] + (u[0] * Math.cos(a) + v[0] * Math.sin(a)) * f, at[1] + (u[1] * Math.cos(a) + v[1] * Math.sin(a)) * f, at[2] + (u[2] * Math.cos(a) + v[2] * Math.sin(a)) * f];
    out.push(shard(bone, s, [s[0] + e[0] * l, s[1] + e[1] * l, s[2] + e[2] * l], r * (i === 0 ? 1 : 0.62 + q() * 0.3), seed * 7 + i, { color: i % 3 === 1 ? AM.crystalLight : AM.crystal, ...look }));
  }
  return out;
}

/** Oval chain link, `len` along Y before `rot`; `edgeOn` turns it a quarter around its own length. */
export const link = (bone: string, pos: Vec3Tuple, rot: Vec3Tuple, len: number, wide: number, tube: number, color: number = AM.steel, sides = 4, edgeOn = false): PartDef => ({
  shape: 'loft', bone, sides, subdiv: 0, capStart: 'none', capEnd: 'none', color, mat: 'metal', gloss: 0.35, pos, rot, side: edgeOn ? [1, 0, 0] : [0, 0, 1],
  path: Array.from({ length: 11 }, (_, i): [number, number, number, number] => {
    const a = (i / 10) * Math.PI * 2;
    const w = Math.sin(a) * (wide / 2 - tube);
    return [edgeOn ? 0 : w, Math.sign(Math.cos(a)) * (len / 2 - wide / 2) + Math.cos(a) * (wide / 2 - tube), edgeOn ? w : 0, tube];
  }),
});

export const ring = (bone: string, pos: Vec3Tuple, r: number, tube: number, rot: Vec3Tuple = [0, 0, 0], color: number = AM.steel, segs = 12, sides = 3): PartDef => ({ shape: 'torus', bone, r, tube, segs, sides, pos, rot, color, mat: 'metal' });

/** Plate of armour or a paper-thin silhouette in the XY plane. */
export const plate = (bone: string, outline: readonly (readonly [number, number])[], depth: number, pos: Vec3Tuple, color: ColorRef, o: { rot?: Vec3Tuple; mat?: SurfaceKind; bevel?: number; gloss?: number; emissive?: number; mirror?: boolean; shade?: number } = {}): PartDef => ({
  shape: 'extrude', bone, outline: ccw(outline), depth, bevel: o.bevel, pos, rot: o.rot, color, mat: o.mat ?? 'crystal', gloss: o.gloss, emissive: o.emissive, mirror: o.mirror, shade: o.shade, smooth: 0,
});
function ccw(p: readonly (readonly [number, number])[]): [number, number][] {
  let a = 0;
  p.forEach((v, i) => {
    const w = p[(i + 1) % p.length]!;
    a += v[0] * w[1] - w[0] * v[1];
  });
  const c = p.map(([x, y]): [number, number] => [x, y]);
  return a < 0 ? c.reverse() : c;
}

/** Narrow lit eye, mirrored. */
export const eye = (bone: string, x: number, y: number, z: number, len: number, tilt = 0.014): PartDef => ({
  shape: 'loft', bone, sides: 4, subdiv: 0, color: 'accent', emissive: 1, mirror: true,
  path: [[x - len / 2, y, z, 0.006, 0.006], [x, y + tilt * 0.4, z + 0.004, len * 0.24, len * 0.18], [x + len / 2, y + tilt, z - len * 0.35, 0.005, 0.005]],
});

export function cross(a: Vec3Tuple, b: Vec3Tuple): Vec3Tuple {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
export function unit(a: Vec3Tuple): Vec3Tuple {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}
