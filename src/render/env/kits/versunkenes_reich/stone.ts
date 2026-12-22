/**
 * Building blocks of the drowned kingdom: laid walls with drawn joints, arches, gates, rails, barnacles and weed as
 * plain PartDefs around the origin (+Y up, +Z = the face that is looked at). Seeded, so no two stones are alike.
 */
import { tine } from '../../../models/anatomy';
import type { ColorRef, PartDef, SurfaceKind, Vec3Tuple } from '../../../models/types';
import { hash, push, seq } from '../fluesterwald/growth';
import type { Tri } from '../fluesterwald/growth';
import { VR } from './palette';

export type P = PartDef;
export const B = 'root';
export { hash, seq };

type Rect = readonly [x0: number, y0: number, x1: number, y1: number];
type V = [number, number, number];

/** Quad a b c d (counter clockwise seen from outside). */
export function quad(out: Tri, a: V, b: V, c: V, d: V): void {
  push(out, a, b, c);
  push(out, a, c, d);
}

export interface PanelOpt {
  w: number;
  y0?: number;
  y1: number;
  /** Front plane (+Z) and how far the stones stand out of it. */
  z?: number;
  relief?: number;
  course?: number;
  bond?: number;
  seed: number;
  color?: ColorRef;
  mat?: SurfaceKind;
  /** Openings that stay free of stones. */
  holes?: readonly Rect[];
  /** Height below which the stones are dark with old water, and its factor. */
  tide?: number;
  tideTone?: number;
  joint?: number;
  bevel?: number;
  /** Stones above this line may be missing (ragged crown). */
  ragged?: number;
}

/**
 * Laid masonry as one skin of bevelled fronts (10 triangles per stone): staggered courses, uneven stones, every one
 * with its own tone, joints deep enough for the engraver's line. Stones at the ends turn the corner.
 */
export function panel(o: PanelOpt): P {
  const tris: Tri = [];
  const tint: number[] = [];
  const y0 = o.y0 ?? 0;
  const z = o.z ?? 0.1;
  const course = o.course ?? 0.42;
  const bond = o.bond ?? 0.78;
  const g = (o.joint ?? 0.03) / 2;
  const bv = o.bevel ?? 0.045;
  const rel = o.relief ?? 0.05;
  const rows = Math.max(1, Math.round((o.y1 - y0) / course));
  const ch = (o.y1 - y0) / rows;
  const x0 = -o.w / 2;
  for (let r = 0; r < rows; r++) {
    let x = x0;
    let i = 0;
    while (x < -x0 - 0.02) {
      let w = bond * (0.72 + hash(o.seed * 13 + r * 17 + i * 5) * 0.62);
      if (i === 0 && r % 2 === 1) w *= 0.55;
      if (-x0 - x - w < bond * 0.42) w = -x0 - x;
      const cx = x + w / 2;
      const cy = y0 + (r + 0.5) * ch;
      const id = o.seed * 7 + r * 31 + i * 3;
      const inHole = o.holes?.some((h) => cx > h[0] - w * 0.25 && cx < h[2] + w * 0.25 && cy > h[1] && cy < h[3]);
      const gone = o.ragged !== undefined && cy > o.ragged && hash(id + 91) < 0.55;
      if (!inHole && !gone) {
        const a = x + g;
        const b = x + w - g;
        const c = y0 + r * ch + g;
        const d = y0 + (r + 1) * ch - g;
        const f = z + (hash(id + 2) - 0.35) * rel;
        const k = z - 0.09;
        const s = bv * (0.7 + hash(id + 4) * 0.7);
        const n0 = tris.length / 9;
        quad(tris, [a + s, c + s, f], [b - s, c + s, f], [b - s, d - s, f], [a + s, d - s, f]);
        quad(tris, [a, c, k], [b, c, k], [b - s, c + s, f], [a + s, c + s, f]);
        quad(tris, [a + s, d - s, f], [b - s, d - s, f], [b, d, k], [a, d, k]);
        quad(tris, [a, c, k], [a + s, c + s, f], [a + s, d - s, f], [a, d, k]);
        quad(tris, [b - s, c + s, f], [b, c, k], [b, d, k], [b - s, d - s, f]);
        const wet = o.tide !== undefined && cy < o.tide + (hash(id + 8) - 0.5) * 0.3 ? (o.tideTone ?? 0.62) : 1;
        const t = (0.84 + hash(id + 6) * 0.3) * wet;
        for (let q = n0; q < tris.length / 9; q++) tint.push(t);
      }
      x += w;
      i++;
    }
  }
  return { shape: 'tris', bone: B, tris, tint, color: o.color ?? VR.lime, mat: o.mat ?? 'stone', smooth: 0 };
}

/** Plain facing plane behind an opening or a panel. */
export const plane = (w: number, y0: number, y1: number, z: number, color: ColorRef, mat: SurfaceKind = 'stone', x = 0): P => {
  const t: Tri = [];
  quad(t, [x - w / 2, y0, z], [x + w / 2, y0, z], [x + w / 2, y1, z], [x - w / 2, y1, z]);
  return { shape: 'tris', bone: B, tris: t, color, mat, smooth: 0 };
};

/** One cut stone with rounded edges. */
export function stone(size: Vec3Tuple, pos: Vec3Tuple, seed: number, o: { rot?: Vec3Tuple; color?: ColorRef; round?: number; taper?: number | [number, number]; mat?: SurfaceKind; shade?: number } = {}): P {
  return {
    shape: 'rbox',
    bone: B,
    segs: 0,
    size,
    pos,
    rot: [(o.rot?.[0] ?? 0) + (hash(seed + 5) - 0.5), (o.rot?.[1] ?? 0) + (hash(seed + 3) - 0.5) * 2, (o.rot?.[2] ?? 0) + (hash(seed + 6) - 0.5)],
    round: o.round ?? 0.2,
    taper: o.taper,
    color: o.color ?? VR.lime,
    shade: (o.shade ?? 1) * (0.92 + hash(seed + 4) * 0.16),
    mat: o.mat ?? 'stone',
    smooth: 24,
  };
}

/** Continuous coping / string course: a profiled bar along X. */
export function coping(w: number, y: number, z: number, h: number, d: number, color: ColorRef = VR.limeLight, mat: SurfaceKind = 'stone', x = 0): P {
  const t: Tri = [];
  const a = x - w / 2;
  const b = x + w / 2;
  const k = Math.min(h, d) * 0.28;
  const zf = z + d / 2;
  const zb = z - d / 2;
  // under side chamfer, front, top chamfer, top
  quad(t, [a, y, zf - k * 2], [b, y, zf - k * 2], [b, y + k, zf], [a, y + k, zf]);
  quad(t, [a, y + k, zf], [b, y + k, zf], [b, y + h - k, zf], [a, y + h - k, zf]);
  quad(t, [a, y + h - k, zf], [b, y + h - k, zf], [b, y + h, zf - k], [a, y + h, zf - k]);
  quad(t, [a, y + h, zf - k], [b, y + h, zf - k], [b, y + h, zb], [a, y + h, zb]);
  quad(t, [b, y, zf - k], [b, y, zb], [b, y + h, zb], [b, y + h, zf - k]);
  quad(t, [a, y, zb], [a, y, zf - k], [a, y + h, zf - k], [a, y + h, zb]);
  quad(t, [b, y, zb], [a, y, zb], [a, y + h, zb], [b, y + h, zb]);
  return { shape: 'tris', bone: B, tris: t, color, mat, smooth: 0 };
}

/** Row of single capstones along X, each with its own tone, height and a worn joint to the next. */
export function capstones(w: number, y: number, z: number, h: number, d: number, seed: number, color: ColorRef = VR.limeCap, len = 0.72, mat: SurfaceKind = 'stone'): P {
  const t: Tri = [];
  const tint: number[] = [];
  const n = Math.max(1, Math.round(w / len));
  const k = Math.min(h, d) * 0.3;
  for (let i = 0; i < n; i++) {
    const a = -w / 2 + (i / n) * w + 0.014;
    const b = -w / 2 + ((i + 1) / n) * w - 0.014;
    const top = y + h + (hash(seed * 3 + i) - 0.5) * 0.05;
    const zf = z + d / 2 + (hash(seed * 5 + i) - 0.5) * 0.04;
    const zb = z - d / 2;
    const from = t.length / 9;
    quad(t, [a, y, zf], [b, y, zf], [b, top - k, zf], [a, top - k, zf]);
    quad(t, [a, top - k, zf], [b, top - k, zf], [b - k, top, zf - k], [a + k, top, zf - k]);
    quad(t, [a + k, top, zf - k], [b - k, top, zf - k], [b - k, top, zb + k], [a + k, top, zb + k]);
    quad(t, [b - k, top, zb + k], [b, top - k, zb], [a, top - k, zb], [a + k, top, zb + k]);
    quad(t, [b, y, zb], [a, y, zb], [a, top - k, zb], [b, top - k, zb]);
    quad(t, [b, top - k, zf], [b, top - k, zb], [b - k, top, zb + k], [b - k, top, zf - k]);
    quad(t, [a, top - k, zb], [a, top - k, zf], [a + k, top, zf - k], [a + k, top, zb + k]);
    const tone = 0.84 + hash(seed * 7 + i * 3) * 0.28;
    for (let q = from; q < t.length / 9; q++) tint.push(tone);
  }
  return { shape: 'tris', bone: B, tris: t, tint, color, mat, smooth: 0 };
}

/** Hipped cap of a pier: a plinth and a flat pyramid, so that from above it is a cut stone and not an empty square. */
export function hipCap(s: number, y: number, h: number, seed: number, color: ColorRef = VR.limeCap, mat: SurfaceKind = 'stone'): P[] {
  return [stone([s, h * 0.4, s], [0, y + h * 0.2, 0], seed, { color, round: 0.2, mat }), stone([s * 0.9, h * 0.7, s * 0.9], [0, y + h * 0.7, 0], seed + 1, { color, round: 0.1, taper: 0.28, mat })];
}

/** Voussoirs of a round arch in the XY plane: thin cut wedges standing out of the wall. */
export function archRing(cx: number, y: number, z: number, r: number, t: number, depth: number, n: number, seed: number, color: ColorRef = VR.limeLight, a0 = 0, a1 = 180, mat: SurfaceKind = 'stone'): P {
  const out: Tri = [];
  const tint: number[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = ((a0 + ((i + 0.05) / n) * (a1 - a0)) * Math.PI) / 180;
    const p1 = ((a0 + ((i + 0.95) / n) * (a1 - a0)) * Math.PI) / 180;
    const key = i === (n - 1) / 2 ? 1.35 : 1;
    const R = r + t * key;
    const f = z + depth * (0.92 + hash(seed + i) * 0.16) * (key > 1 ? 1.2 : 1);
    const at = (a: number, rr: number, zz: number): V => [cx + Math.cos(a) * rr, y + Math.sin(a) * rr, zz];
    const n0 = out.length / 9;
    const s = 0.02;
    quad(out, at(p0, r + s, f), at(p0, R - s, f), at(p1, R - s, f), at(p1, r + s, f));
    quad(out, at(p0, R - s, f), at(p0, R, z), at(p1, R, z), at(p1, R - s, f));
    quad(out, at(p0, r, z - 0.2), at(p0, r + s, f), at(p1, r + s, f), at(p1, r, z - 0.2));
    quad(out, at(p0, r, z), at(p0, R, z), at(p0, R - s, f), at(p0, r + s, f));
    const tone = 0.86 + hash(seed + i * 3) * 0.24;
    for (let q = n0; q < out.length / 9; q++) tint.push(tone);
  }
  return { shape: 'tris', bone: B, tris: out, tint, color, mat, smooth: 0 };
}

/** Half disc (window tympanum, blind arch) in the XY plane. */
export function lunette(cx: number, y0: number, y1: number, r: number, z: number, color: ColorRef, mat: SurfaceKind = 'stone', emissive = 0, n = 8): P {
  const t: Tri = [];
  quad(t, [cx - r, y0, z], [cx + r, y0, z], [cx + r, y1, z], [cx - r, y1, z]);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI;
    const b = ((i + 1) / n) * Math.PI;
    push(t, [cx, y1, z], [cx + Math.cos(a) * r, y1 + Math.sin(a) * r, z], [cx + Math.cos(b) * r, y1 + Math.sin(b) * r, z]);
  }
  return { shape: 'tris', bone: B, tris: t, color, mat, emissive: emissive || undefined, smooth: 0 };
}

/** Engaged column (half round) against a wall. */
export function pilaster(x: number, z: number, y0: number, h: number, r: number, color: ColorRef = VR.limeLight, cap: ColorRef = VR.verdi): P[] {
  return [
    { shape: 'box', bone: B, size: [r * 2.7, 0.24, r * 2.7], taper: 0.9, pos: [x, y0 + 0.12, z], color: VR.limeDark, mat: 'stone' },
    { shape: 'lathe', bone: B, profile: [[r * 1.04, y0 + 0.2], [r, y0 + h * 0.5], [r * 0.88, y0 + h - 0.2]], sides: 12, lobes: 6, lobeDepth: -0.1, pos: [x, 0, z], color, mat: 'stone', smooth: 40 },
    { shape: 'lathe', bone: B, profile: [[r * 1.02, y0 + h - 0.24], [r * 1.06, y0 + h - 0.13], [r * 1.6, y0 + h]], sides: 8, pos: [x, 0, z], color: cap, mat: 'metal', smooth: 30 },
  ];
}

/** Pipe along points with flanges at both ends. */
export function pipe(points: [number, number, number][], r: number, o: { color?: ColorRef; flange?: boolean; sides?: number; subdiv?: number; every?: number } = {}): P[] {
  const color = o.color ?? VR.bronze;
  const out: P[] = [{ shape: 'loft', bone: B, path: points.map((p) => [p[0], p[1], p[2], r] as [number, number, number, number]), sides: o.sides ?? 8, subdiv: o.subdiv ?? 2, capStart: 'flat', capEnd: 'flat', color, mat: 'metal', smooth: 60 }];
  if (o.flange !== false) {
    const ends = [points[0]!, points[points.length - 1]!];
    ends.forEach((p, i) => {
      const q = i === 0 ? points[1]! : points[points.length - 2]!;
      const l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) || 1;
      const d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l, (q[2] - p[2]) / l];
      out.push({ shape: 'loft', bone: B, path: [[p[0], p[1], p[2], r * 1.5], [p[0] + (d[0] as number) * 0.07, p[1] + (d[1] as number) * 0.07, p[2] + (d[2] as number) * 0.07, r * 1.5]], sides: 8, subdiv: 0, capStart: 'flat', capEnd: 'flat', color: VR.verdiDark, mat: 'metal', smooth: 20 });
    });
  }
  return out;
}

/** Barnacles and small shells grown on a surface: a handful of cones. */
export function barnacles(c: Vec3Tuple, spread: Vec3Tuple, n: number, seed: number, size = 0.06, normal: Vec3Tuple = [90, 0, 0]): P[] {
  const r = seq(seed);
  return Array.from({ length: n }, (): P => {
    const s = size * (0.6 + r() * 0.9);
    return { shape: 'cone', bone: B, r: s, h: s * 1.1, sides: 5, pos: [c[0] + (r() - 0.5) * spread[0], c[1] + (r() - 0.5) * spread[1], c[2] + (r() - 0.5) * spread[2]], rot: [normal[0] + (r() - 0.5) * 30, normal[1], normal[2] + (r() - 0.5) * 30], color: r() < 0.3 ? VR.coralLight : VR.limeLight, shade: 0.8 + r() * 0.3, mat: 'bone', smooth: 20 };
  });
}

/** Weed: bands that rise (or hang, with negative length) and curl, two-sided thin blades. */
export function weed(x: number, y: number, z: number, n: number, len: number, seed: number, o: { spread?: number; w?: number; color?: number; hang?: boolean } = {}): P {
  const r = seq(seed);
  const tris: Tri = [];
  const normals: number[] = [];
  const tint: number[] = [];
  const spread = o.spread ?? 0.25;
  const seg = len < 0.7 ? 3 : 4;
  for (let i = 0; i < n; i++) {
    const bx = x + (r() - 0.5) * spread * 2;
    const bz = z + (o.hang ? 0 : (r() - 0.5) * spread * 1.4);
    const L = len * (0.6 + r() * 0.6);
    const w = (o.w ?? 0.055) * (0.8 + r() * 0.5);
    const a = r() * 6.283;
    const lean = 0.18 + r() * 0.5;
    const ph = r() * 6.283;
    const side: V = [Math.cos(a), 0, -Math.sin(a) * (o.hang ? 0.2 : 1)];
    const at = (t: number, s: number): V => {
      const sw = Math.sin(t * 5 + ph) * 0.09 * L * t;
      const wd = w * (0.55 + Math.sin(Math.min(1, t * 1.15) * 3.1416) * 0.9) * (t >= 1 ? 0 : 1);
      const yy = o.hang ? y - L * t : y + L * (t - t * t * 0.22);
      return [bx + Math.sin(a) * (lean * L * t * t + sw) * (o.hang ? 0.3 : 1) + side[0] * s * wd, yy, bz + (o.hang ? 0.05 + 0.05 * Math.sin(t * 6 + ph) : Math.cos(a) * (lean * L * t * t + sw)) + side[2] * s * wd];
    };
    const tone = 0.74 + r() * 0.5;
    // leaves are lit as a tuft, not as single blades
    const long = Math.hypot(Math.sin(a) * 0.45, 0.72, Math.cos(a) * 0.3 + 0.3);
    const up: V = [(Math.sin(a) * 0.45) / long, 0.72 / long, (Math.cos(a) * 0.3 + 0.3) / long];
    for (let k = 0; k < seg; k++) {
      const t0 = k / seg;
      const t1 = (k + 1) / seg;
      const p = [at(t0, -1), at(t0, 1), at(t1, 1), at(t1, -1)] as const;
      for (const f of k === seg - 1 ? [[p[0], p[1], p[2]], [p[1], p[0], p[2]]] : [[p[0], p[1], p[2]], [p[0], p[2], p[3]], [p[1], p[0], p[2]], [p[2], p[0], p[3]]]) {
        push(tris, f[0] as V, f[1] as V, f[2] as V);
        for (let v = 0; v < 3; v++) normals.push(...up);
        tint.push(tone * (0.8 + t1 * 0.35));
      }
    }
  }
  return { shape: 'tris', bone: B, tris, normals, tint, color: o.color ?? VR.kelp, mat: 'foliage' };
}

/** Coral: a bush of forking, knobbed branches. */
export function coral(x: number, y: number, z: number, h: number, seed: number, o: { arms?: number; r?: number; color?: ColorRef; fork?: number; spread?: number; sides?: number } = {}): P[] {
  const r = seq(seed);
  const out: P[] = [];
  const arms = o.arms ?? 5;
  const col = o.color ?? VR.coral;
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * 6.283 + r() * 0.8;
    const l = h * (0.7 + r() * 0.5);
    const out0 = (o.spread ?? 0.5) * l * (0.35 + r() * 0.5);
    const bend = (r() - 0.5) * 1.6;
    const at = (t: number): V => [x + Math.sin(a + bend * t) * (0.05 + out0 * t), y - 0.05 + (l + 0.05) * t * (1.12 - 0.12 * t), z + Math.cos(a + bend * t) * (0.05 + out0 * t)];
    const r0 = (o.r ?? 0.07) * (0.85 + r() * 0.4) * (h / 0.9) ** 0.5;
    const tone = 0.84 + r() * 0.3;
    // thick rounded arms that swell at the tip, like the antlers of staghorn coral
    out.push({ shape: 'loft', bone: B, path: [[...at(0), r0 * 1.25], [...at(0.35), r0 * 0.95], [...at(0.72), r0 * 0.82], [...at(1), r0 * 0.7]], sides: o.sides ?? (h < 0.9 ? 4 : 5), subdiv: 0, capStart: 'none', capEnd: 'round', color: col, shade: tone, mat: 'bone' });
    for (let k = 0; k < (o.fork ?? 2); k++) {
      const b = a + (k % 2 === 0 ? 1 : -1) * (0.8 + r() * 0.7);
      const s = at(0.3 + r() * 0.4);
      const q = l * (0.2 + r() * 0.16);
      out.push({ shape: 'loft', bone: B, path: [[...s, r0 * 0.7], [s[0] + Math.sin(b) * q * 0.8, s[1] + q * 0.35, s[2] + Math.cos(b) * q * 0.8, r0 * 0.6], [s[0] + Math.sin(b) * q, s[1] + q * 1.2, s[2] + Math.cos(b) * q, r0 * 0.52]], sides: 4, subdiv: 0, capStart: 'none', capEnd: 'flat', color: r() < 0.35 ? VR.coralLight : col, shade: tone, mat: 'bone' });
    }
  }
  return out;
}

/** Scallop shell standing on its hinge (radius r), facing +Z; `back` = also seen from behind. */
export function shell(r: number, pos: Vec3Tuple, rot: Vec3Tuple, color: ColorRef = VR.limeLight, seed = 1, n = 12, back = true): P {
  const t: Tri = [];
  const tint: number[] = [];
  const at = (i: number, k: number): V => {
    const a = (-68 + (i / n) * 136) * (Math.PI / 180);
    const rr = r * k * (1 - Math.abs(i / n - 0.5) * 0.18);
    return [Math.sin(a) * rr, Math.cos(a) * rr * 1.05, (i % 2 === 0 ? 0.075 : 0) * r * k + Math.sin(k * 3.1416) * r * 0.26];
  };
  for (let i = 0; i < n; i++) for (const [k0, k1] of [[0.04, 0.55], [0.55, 1]] as const) {
    quad(t, at(i, k0), at(i + 1, k0), at(i + 1, k1), at(i, k1));
    if (back) quad(t, at(i + 1, k0), at(i, k0), at(i, k1), at(i + 1, k1));
    for (let q = 0; q < (back ? 4 : 2); q++) tint.push((i % 2 === 0 ? 1.05 : 0.86) * (0.94 + hash(seed + i) * 0.12));
  }
  return { shape: 'tris', bone: B, tris: t, tint, pos, rot, color, mat: 'bone', smooth: 0 };
}

/** Link chain from a to b with sag. */
export function chainLinks(a: Vec3Tuple, b: Vec3Tuple, sag: number, n: number, r: number, color: ColorRef = VR.bronzeDark): P[] {
  return Array.from({ length: n }, (_, i): P => {
    const t = (i + 0.5) / n;
    const y = a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t);
    const slope = (b[1] - a[1] - sag * 4 * (1 - 2 * t)) / (Math.hypot(b[0] - a[0], b[2] - a[2]) || 0.01);
    const yaw = (Math.atan2(b[0] - a[0], b[2] - a[2]) * 180) / Math.PI;
    return { shape: 'torus', bone: B, r, tube: r * 0.3, segs: 7, sides: 3, pos: [a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t], rot: [(-Math.atan(slope) * 180) / Math.PI, yaw, i % 2 === 0 ? 0 : 90], scale: [0.7, 1, 1.25], color, mat: 'metal' };
  });
}
