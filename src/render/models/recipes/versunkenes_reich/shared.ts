/**
 * Material language of the drowned court: verdigris bronze over dark bronze, shell lime, coral and kelp. Everything
 * that is hollow or lives in the water carries one pale sea light; only what really holds sunglass glows gold.
 */
import { tine } from '../../anatomy';
import type { Palette, PartDef, Vec3Tuple } from '../../types';

export const VM = {
  verdi: 0x73897a,
  verdiLight: 0xa6b9a0,
  verdiDark: 0x4b5e55,
  bronze: 0x7a5c3c,
  bronzeLight: 0xa88652,
  bronzeDark: 0x463729,
  rust: 0x8f4f38,
  shell: 0xd8cfb9,
  shellMid: 0xb3a88f,
  shellDark: 0x8d8470,
  coral: 0xc56e5b,
  coralLight: 0xe2a792,
  coralDark: 0x8a4a45,
  kelp: 0x56663f,
  kelpDark: 0x3c4a35,
  silt: 0x3b4d46,
  siltDark: 0x26342f,
  petrol: 0x3c5058,
  petrolDark: 0x2b3a42,
  cloth: 0xa59d89,
  clothDark: 0x6f6b5e,
  veil: 0xdfe6e4,
  ermine: 0xc9c5b4,
  crest: 0xc9a05a,
  sea: 0x5ccdf2,
  sunglass: 0xffab36,
  void: 0x101519,
} as const;

export const VR_PALETTE: Palette = { base: VM.verdi, secondary: VM.kelp, metal: VM.verdi, skin: 0x9a9a8c, accent: VM.sea, dark: VM.bronzeDark, bone: VM.shell };

/** Deterministic scatter for barnacles and rivets. */
export function rng(seed: number): () => number {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

const D = 180 / Math.PI;

/**
 * Barnacles on an ellipsoid patch around `c` (radii `r`): little open volcanoes that stand on the surface.
 * `az` = sector in degrees (0 = front, 90 = +X), `el` = elevation band.
 */
export function barnacles(bone: string, c: Vec3Tuple, r: Vec3Tuple, n: number, seed: number, az: [number, number] = [-180, 180], el: [number, number] = [-20, 60], size = 0.034): PartDef[] {
  const q = rng(seed);
  const out: PartDef[] = [];
  for (let i = 0; i < n; i++) {
    const a = (az[0] + (az[1] - az[0]) * q()) / D;
    const e = (el[0] + (el[1] - el[0]) * q()) / D;
    const d: Vec3Tuple = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
    const s = size * (0.6 + q() * 0.75);
    // tilt +Y onto the outward direction: around Z, then around X
    const rz = -Math.asin(Math.max(-1, Math.min(1, d[0]))) * D;
    const rx = Math.atan2(d[2], d[1]) * D;
    out.push({ shape: 'cyl', bone, r: s, r2: s * 0.48, h: s * 1.2, sides: 5, open: true, pos: [c[0] + d[0] * r[0], c[1] + d[1] * r[1], c[2] + d[2] * r[2]], rot: [rx, 0, rz], color: i % 3 === 0 ? VM.shellMid : VM.shell, mat: 'bone', smooth: 0 });
  }
  return out;
}

/** Coral antler: a thick trunk that forks, blunt swollen tips. `dir` = lean of the trunk, `h` = height. */
export function coral(bone: string, at: Vec3Tuple, h: number, dir: [number, number], seed: number, o: { r?: number; color?: number; twigs?: number; sides?: number } = {}): PartDef[] {
  const q = rng(seed);
  const r = o.r ?? h * 0.11;
  const col = o.color ?? VM.coral;
  const p = (t: number): Vec3Tuple => [at[0] + dir[0] * t * t * h + Math.sin(t * 5 + seed) * h * 0.05, at[1] + t * h, at[2] + dir[1] * t * t * h + Math.cos(t * 4 + seed) * h * 0.04];
  const branch = (pts: Vec3Tuple[], r0: number, c: number): PartDef => ({ shape: 'loft', bone, path: pts.map((v, i) => [v[0], v[1], v[2], i === pts.length - 1 ? r0 * 0.62 : r0 * (1 - i * 0.16)]), sides: o.sides ?? 5, subdiv: 0, capStart: 'none', color: c, mat: 'bone' });
  const out: PartDef[] = [branch([p(0), p(0.34), p(0.68), p(1)], r, col)];
  const n = o.twigs ?? 3;
  for (let i = 0; i < n; i++) {
    const t = 0.3 + (0.52 * i) / Math.max(1, n - 1 || 1);
    const b = p(t);
    const a = (i * 137 + seed * 50) / D;
    const l = h * (0.42 - 0.18 * t) * (0.8 + q() * 0.4);
    const ox = Math.sin(a) * l * 0.62;
    const oz = Math.cos(a) * l * 0.62;
    out.push(branch([b, [b[0] + ox * 0.6, b[1] + l * 0.3, b[2] + oz * 0.6], [b[0] + ox, b[1] + l * 0.95, b[2] + oz]], r * 0.66, i % 2 === 0 ? VM.coralLight : col));
  }
  return out;
}

/** One lame of a pauldron / tasset over the left limb, mirrored. */
export const lame = (bone: string, pos: Vec3Tuple, r: Vec3Tuple, rot: Vec3Tuple, color: number = VM.verdi, mirror = true): PartDef => ({ shape: 'shell', bone, r, az: [-20, 200], pol: [8, 84], thickness: 0.022, segs: [6, 1], pos, rot, color, mat: 'metal', mirror });

/** Spoked sluice wheel in the XZ plane of its bone (axis +Y). */
export function wheel(bone: string, r: number, o: { spokes?: number; tube?: number; color?: number; hub?: number; knobs?: boolean; segs?: number; at?: Vec3Tuple } = {}): PartDef[] {
  const n = o.spokes ?? 6;
  const tube = o.tube ?? r * 0.09;
  const [x, y, z] = o.at ?? [0, 0, 0];
  const c = o.color ?? VM.verdi;
  const out: PartDef[] = [
    { shape: 'torus', bone, r, tube, segs: o.segs ?? 20, sides: 5, pos: [x, y, z], color: c, mat: 'metal' },
    { shape: 'cyl', bone, r: o.hub ?? r * 0.2, r2: (o.hub ?? r * 0.2) * 0.8, h: tube * 3, sides: 8, pos: [x, y, z], color: VM.bronze, mat: 'metal' },
  ];
  for (let i = 0; i < n; i++) {
    const a = (i * Math.PI * 2) / n;
    const s = Math.sin(a);
    const k = Math.cos(a);
    out.push({ shape: 'loft', bone, path: [[x + s * r * 0.12, y, z + k * r * 0.12, tube * 0.9, tube * 0.6], [x + s * r * 0.55, y, z + k * r * 0.55, tube * 0.55, tube * 0.45], [x + s * r * 0.97, y, z + k * r * 0.97, tube * 0.85, tube * 0.6]], sides: 5, subdiv: 0, capStart: 'none', capEnd: 'none', color: c, mat: 'metal', shade: 0.92 });
    if (o.knobs) out.push(tine(bone, [[x + s * r, y, z + k * r], [x + s * r * 1.24, y, z + k * r * 1.24]], tube * 0.62, { color: VM.bronzeLight, mat: 'metal', sides: 5, subdiv: 0, tip: tube * 0.5 }));
  }
  return out;
}

/** Ring of a pipe or limb. */
export const ring = (bone: string, pos: Vec3Tuple, r: number, tube: number, rot: Vec3Tuple = [0, 0, 0], color: number = VM.bronze, segs = 12): PartDef => ({ shape: 'torus', bone, r, tube, segs, sides: 3, pos, rot, color, mat: 'metal' });

/** Bent pipe. */
export const pipe = (bone: string, pts: Vec3Tuple[], r: number, color: number = VM.bronze, sides = 5): PartDef => ({ shape: 'loft', bone, path: pts.map((p) => [p[0], p[1], p[2], r]), sides, subdiv: 1, capStart: 'flat', capEnd: 'flat', color, mat: 'metal' });

/** The crest of Elar: a sun half sunk in waves, for cloth or metal, facing +Z. */
export function elar(bone: string, pos: Vec3Tuple, s: number, rot: Vec3Tuple = [0, 0, 0], color: number = VM.crest): PartDef[] {
  const sun: [number, number][] = [[-0.5, 0]];
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI - (i * Math.PI) / 8;
    const r = i % 2 === 0 ? 0.95 : 0.52;
    if (i > 0 && i < 8) sun.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  sun.push([0.5, 0]);
  const wave = (y: number): [number, number][] => [[-0.8, y], [-0.4, y - 0.14], [0, y], [0.4, y - 0.14], [0.8, y], [0.8, y + 0.12], [0.4, y - 0.02], [0, y + 0.12], [-0.4, y - 0.02], [-0.8, y + 0.12]];
  const k = (o: [number, number][]): PartDef => ({ shape: 'extrude', bone, outline: o.map(([x, y]) => [x * s, y * s]), depth: 0.018, pos, rot, color, mat: 'metal', smooth: 0 });
  // counter clockwise outlines
  return [k(sun.reverse()), k(wave(-0.2)), k(wave(-0.5))];
}

/**
 * Half of a giant scallop, hinge at the origin, fanned upwards along +Y, convex towards +Z.
 * Returned as shell (outside + inside) and as the thin lit rim behind the edge.
 */
export function scallop(bone: string, w: number, h: number, depth: number, ribs: number, o: { color?: number; inside?: number; rim?: boolean } = {}): PartDef[] {
  const U = ribs * 2;
  const V = 6;
  const half = 74 / D;
  const pt = (i: number, j: number, off: number): Vec3Tuple => {
    const u = i / U;
    const v = j / V;
    const a = -half + 2 * half * u;
    const ridge = i % 2 === 1 ? 1 : 0;
    const rim = 1 + (ridge ? 0.045 : -0.045) * v;
    const rr = (0.06 + 0.94 * v) * rim * (0.86 + 0.14 * Math.cos(a));
    const bulge = depth * Math.sin(Math.min(1, 0.12 + v * 0.8) * Math.PI) * (0.55 + 0.45 * Math.cos(a)) + ridge * 0.055 * w * (0.3 + v);
    return [(Math.sin(a) * rr * w) / 2 / Math.sin(half) , Math.cos(a * 0.92) * rr * h * 0.98, bulge - off];
  };
  const tris: number[] = [];
  const tint: number[] = [];
  const inner: number[] = [];
  const rimT: number[] = [];
  const quad = (out: number[], a: Vec3Tuple, b: Vec3Tuple, c: Vec3Tuple, d: Vec3Tuple): void => { out.push(...a, ...b, ...c, ...a, ...c, ...d); };
  for (let i = 0; i < U; i++) {
    for (let j = 0; j < V; j++) {
      quad(tris, pt(i, j, 0), pt(i + 1, j, 0), pt(i + 1, j + 1, 0), pt(i, j + 1, 0));
      const f = (j % 2 === 0 ? 1 : 0.84) * (i % 2 === 0 ? 0.96 : 1.04) * (0.78 + 0.24 * (j / V));
      tint.push(f, f);
      if (j % 2 === 0) quad(inner, pt(i + 1, j, 0.045), pt(i, j, 0.045), pt(i, Math.min(V, j + 2), 0.045), pt(i + 1, Math.min(V, j + 2), 0.045));
    }
    quad(tris, pt(i, V, 0), pt(i + 1, V, 0), pt(i + 1, V, 0.05), pt(i, V, 0.05));
    tint.push(1.08, 1.08);
    // the lit inner edge: a band that stands just behind and above the rim
    const top = (p: Vec3Tuple): Vec3Tuple => [p[0] * 1.03, p[1] * 1.03, p[2]];
    if (i > 0 && i < U - 1) {
      const [e, f] = [pt(i, V, 0.03), pt(i + 1, V, 0.03)];
      const [g, k] = [pt(i, V, 0.07), pt(i + 1, V, 0.07)];
      quad(rimT, e, f, top(f), top(e));
      quad(rimT, top(e), top(f), top(k), top(g));
      quad(rimT, k, g, top(g), top(k));
    }
  }
  const out: PartDef[] = [
    { shape: 'tris', bone, tris, tint, color: o.color ?? VM.shell, mat: 'bone' },
    { shape: 'tris', bone, tris: inner, color: o.inside ?? VM.coralLight, mat: 'bone', shade: 0.86 },
    // the ears of the hinge
    { shape: 'extrude', bone, outline: [[-0.13 * w, 0.0], [-0.05 * w, -0.03 * h], [0.05 * w, -0.03 * h], [0.13 * w, 0.0], [0.09 * w, 0.075 * h], [-0.09 * w, 0.075 * h]], depth: 0.07, bevel: 0.02, pos: [0, 0, depth * 0.34], color: VM.shellMid, mat: 'bone' },
  ];
  if (o.rim !== false) out.push({ shape: 'tris', bone, tris: rimT, color: 'accent', emissive: 0.9 });
  return out;
}

/** Narrow lit eye, mirrored. */
export const eye = (bone: string, x: number, y: number, z: number, len: number, tilt = 0.012): PartDef => ({ shape: 'loft', bone, path: [[x - len / 2, y, z, 0.006, 0.006], [x, y + tilt * 0.4, z + 0.004, len * 0.3, len * 0.2], [x + len / 2, y + tilt, z - len * 0.35, 0.005, 0.005]], sides: 4, subdiv: 0, color: 'accent', emissive: 1, mirror: true });

/** Heraldic ermine tails: small dark drops lying on an ellipsoid of fur, hanging down. `at` = [azimuth, elevation]. */
export function tails(bone: string, c: Vec3Tuple, r: Vec3Tuple, at: readonly [number, number][], len = 0.075): PartDef[] {
  return at.map(([az, el]): PartDef => {
    const p = (e: number, k: number): Vec3Tuple => [c[0] + Math.sin(az / D) * Math.cos(e / D) * r[0] * k, c[1] + Math.sin(e / D) * r[1] * k, c[2] + Math.cos(az / D) * Math.cos(e / D) * r[2] * k];
    const span = (len / ((r[0] + r[2]) / 2)) * D;
    const [a, b] = [p(el, 1.0), p(el - span, 1.02)];
    const side: Vec3Tuple = [Math.cos(az / D), 0, -Math.sin(az / D)];
    return { shape: 'loft', bone, path: [[a[0], a[1], a[2], 0.006, 0.006], [(a[0] * 2 + b[0]) / 3, (a[1] * 2 + b[1]) / 3, (a[2] * 2 + b[2]) / 3, 0.016, 0.01], [b[0], b[1], b[2], 0.003, 0.003]], side, sides: 4, subdiv: 0, capStart: 'none', capEnd: 'none', color: 0x2f2c33, mat: 'fur' };
  });
}
