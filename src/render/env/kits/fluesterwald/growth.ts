/**
 * Growing things of the Flüsterwald as generated triangle soups (PartDef shape 'tris'): gnarled trunks with
 * buttress roots, moss that hugs the bark, crowns of overlapping leaf cards, ferns, grass, thorn vines.
 * Everything is parametric on a seed; build-time code.
 */
import { leafCard } from '../../../models/sculpt';
import type { ColorRef, PartDef, Vec3Tuple } from '../../../models/types';

const B = 'root';

export function hash(n: number): number {
  let h = Math.imul(n | 0, 374761393) + 668265263;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Sequence of deterministic numbers. */
export function seq(seed: number): () => number {
  let i = Math.floor(seed * 7919) + 17;
  return () => hash(i++);
}

export type Tri = number[];
export function push(out: Tri, a: readonly number[], b: readonly number[], c: readonly number[]): void {
  out.push(a[0] as number, a[1] as number, a[2] as number, b[0] as number, b[1] as number, b[2] as number, c[0] as number, c[1] as number, c[2] as number);
}

// ── trunks ─────────────────────────────────────────────────────────────────────────────────────────────────

export interface TrunkSpec {
  seed: number;
  /** Radius at breast height and total height in metres. */
  r: number;
  h: number;
  lean?: [number, number];
  /** Number of buttresses that run out into roots. */
  lobes?: number;
  sides?: number;
  rings?: number;
  /** Length of the surface roots as a multiple of r. */
  rootLen?: number;
}

export interface TrunkSurface {
  point(theta: number, y: number, lift?: number): [number, number, number];
  lobeAngle(i: number): number;
  lobes: number;
}

export function trunkSurface(t: TrunkSpec): TrunkSurface {
  const lobes = t.lobes ?? 5;
  const ph = hash(t.seed + 1) * 6.283;
  const twist = (hash(t.seed + 2) - 0.5) * 1.6;
  const lx = t.lean ? t.lean[0] : (hash(t.seed + 3) - 0.5) * 0.18 * t.h;
  const lz = t.lean ? t.lean[1] : (hash(t.seed + 4) - 0.5) * 0.12 * t.h;
  const jag = Array.from({ length: lobes }, (_, i) => (hash(t.seed + 10 + i) - 0.5) * 0.55);
  const lobeAngle = (i: number): number => ph + ((i + (jag[i] as number)) / lobes) * 6.283;
  const w1 = hash(t.seed + 5) * 6.283;
  return {
    lobes,
    lobeAngle,
    point(theta, y, lift = 0) {
      const v = Math.max(0, y) / t.h;
      const low = Math.exp(-Math.max(0, y) / (t.r * 0.95));
      // buttress profile: distance to the nearest lobe direction
      let best = 9;
      const a = theta - twist * v;
      for (let i = 0; i < lobes; i++) {
        let d = Math.abs(((a - lobeAngle(i)) % 6.283) + 0);
        if (d > 3.1416) d = 6.283 - d;
        if (d < best) best = d;
      }
      const ridge = Math.pow(Math.max(0, Math.cos(Math.min(1.5708, best * lobes * 0.42))), 1.4);
      const bark = Math.sin(theta * 11 + Math.sin(v * 9 + w1) * 1.4) * 0.03 + Math.sin(theta * 5 + v * 7 + w1) * 0.05;
      const radius = t.r * (0.86 - 0.36 * v + low * (0.22 + 0.95 * ridge) + ridge * 0.16 * (1 - v) + bark) + lift;
      const bend = v * v * 0.6 + v * 0.4;
      const cx = lx * bend + Math.sin(v * 5 + w1) * 0.12 * t.r;
      const cz = lz * bend + Math.cos(v * 4 + w1) * 0.12 * t.r;
      return [cx + Math.sin(theta) * radius, y, cz + Math.cos(theta) * radius];
    },
  };
}

/** Trunk + roots (moss grows on 'bark' surfaces in the shader). */
export function trunkParts(t: TrunkSpec, bark: ColorRef, barkShade = 1): PartDef[] {
  const surf = trunkSurface(t);
  const sides = t.sides ?? 20;
  const rings = t.rings ?? 11;
  const tris: Tri = [];
  const ys: number[] = [];
  for (let j = 0; j <= rings; j++) ys.push(-0.08 + (t.h + 0.08) * Math.pow(j / rings, 1.7));
  const ring = (j: number): [number, number, number][] => Array.from({ length: sides }, (_, i) => surf.point((i / sides) * 6.283, ys[j] as number));
  let lo = ring(0);
  for (let j = 1; j <= rings; j++) {
    const hi = ring(j);
    for (let i = 0; i < sides; i++) {
      const k = (i + 1) % sides;
      push(tris, lo[i]!, lo[k]!, hi[k]!);
      push(tris, lo[i]!, hi[k]!, hi[i]!);
    }
    lo = hi;
  }
  const top = surf.point(0, t.h);
  const tc: [number, number, number] = [top[0], t.h + t.r * 0.2, top[2] - t.r * 0.4];
  for (let i = 0; i < sides; i++) push(tris, lo[i]!, lo[(i + 1) % sides]!, tc);
  const parts: PartDef[] = [{ shape: 'tris', bone: B, tris, color: bark, shade: barkShade, mat: 'bark', smooth: 48 }];

  // roots: every buttress runs on into the ground, snaking
  const rnd = seq(t.seed + 77);
  for (let i = 0; i < surf.lobes; i++) {
    const a = surf.lobeAngle(i);
    const len = t.r * (t.rootLen ?? 2.4) * (0.7 + rnd() * 0.6);
    const s0 = t.r * 1.25;
    const path: [number, number, number, number, number?][] = [];
    const steps = 6;
    let ang = a;
    let x = Math.sin(a) * s0 * 0.75;
    let z = Math.cos(a) * s0 * 0.75;
    for (let k = 0; k <= steps; k++) {
      const u = k / steps;
      const rr = t.r * 0.3 * Math.pow(1 - u, 0.8) + 0.02;
      path.push([x, Math.max(-0.05, t.r * 0.34 * Math.pow(1 - u, 2.2) + Math.sin(u * 6 + i) * 0.05 * t.r - u * 0.03), z, rr, rr * 0.8]);
      ang += (rnd() - 0.5) * 0.9;
      x += Math.sin(ang) * (len / steps);
      z += Math.cos(ang) * (len / steps);
    }
    parts.push({ shape: 'loft', bone: B, path, sides: 6, subdiv: 0, capStart: 'none', capEnd: 'none', color: bark, shade: barkShade * (0.92 + rnd() * 0.16), mat: 'bark', noise: [0.03 * t.r, 3 / t.r, i + t.seed] });
  }
  return parts;
}

/** Hollows that look like a face: the old trees of the Flüsterwald listen. Faces +Z. */
export function trunkFace(t: TrunkSpec, y: number, glow: number, dark: number, bark: ColorRef): PartDef[] {
  const surf = trunkSurface(t);
  const out: PartDef[] = [];
  const hollow = (theta: number, yy: number, w: number, h: number, tilt: number, eye: boolean): void => {
    const p = surf.point(theta, yy, -0.02);
    const deg = (theta * 180) / Math.PI;
    out.push({ shape: 'sphere', bone: B, r: 1, detail: 1, squash: [w, h, 0.09 * t.r + 0.03], pos: p, rot: [0, deg, tilt], color: dark, mat: 'wood', smooth: 80 });
    out.push({ shape: 'torus', bone: B, r: 1, tube: 0.24, segs: 12, sides: 5, pos: p, rot: [90, 0, 0], scale: [1, 1, 1], color: bark, shade: 1.18, mat: 'wood' });
    const last = out[out.length - 1] as PartDef;
    last.scale = [w * 1.02, 0.12 * t.r + 0.05, h * 1.05];
    // torus lies in XZ: stand it up, then turn it with the trunk
    last.rot = [90, 0, 0];
    (last as { pos?: Vec3Tuple }).pos = p;
    last.rot = eulerFacing(deg, tilt);
    if (eye) out.push({ shape: 'sphere', bone: B, r: 1, detail: 1, squash: [w * 0.34, h * 0.34, 0.05], pos: [p[0] + Math.sin(theta) * 0.09 * t.r, p[1] - h * 0.05, p[2] + Math.cos(theta) * 0.09 * t.r], rot: [0, deg, 0], color: glow, emissive: 0.85 });
  };
  hollow(-0.34, y + 0.36 * t.r, 0.17 * t.r, 0.13 * t.r, 22, true);
  hollow(0.34, y + 0.36 * t.r, 0.17 * t.r, 0.13 * t.r, -22, true);
  hollow(0.03, y - 0.22 * t.r, 0.15 * t.r, 0.27 * t.r, 4, false);
  return out;
}
/** Euler (X then Y then Z) that stands an XZ ring upright, rolls it by `roll` and turns it to face `yaw` degrees. */
function eulerFacing(yaw: number, roll: number): Vec3Tuple {
  const y = (yaw * Math.PI) / 180;
  const r = (roll * Math.PI) / 180;
  // M = Ry(yaw) · Rz(roll) · Rx(90°)
  const cy = Math.cos(y);
  const sy = Math.sin(y);
  const cr = Math.cos(r);
  const sr = Math.sin(r);
  // Rz(roll)·Rx(90): columns x' = (cr, sr, 0), y' = (0,0,1), z' = (sr, -cr, 0)
  const m = [cy * cr, sy, cy * sr, sr, 0, -cr, -sy * cr, cy, -sy * sr];
  const m20 = m[6] as number;
  const ey = Math.asin(Math.max(-1, Math.min(1, -m20)));
  const c = Math.cos(ey);
  const ex = Math.abs(c) > 1e-4 ? Math.atan2(m[7] as number, m[8] as number) : 0;
  const ez = Math.abs(c) > 1e-4 ? Math.atan2(m[3] as number, m[0] as number) : Math.atan2(-(m[1] as number), m[4] as number);
  return [(ex * 180) / Math.PI, (ey * 180) / Math.PI, (ez * 180) / Math.PI];
}

// ── leaves ─────────────────────────────────────────────────────────────────────────────────────────────────

export interface CrownSpec {
  seed: number;
  /** Centre and radii of the clump. */
  c: Vec3Tuple;
  r: Vec3Tuple;
  /** Number of sprigs (six triangles each). */
  leaves: number;
  /** Length of a sprig in metres. */
  size: number;
  /** Hanging habit 0..1 (willow, moss curtains). */
  droop?: number;
}

/**
 * One sprig: a pointed leaf at the tip and two pairs of side leaves, six triangles. Reads as burin-drawn foliage at
 * play distance, where a single big card would read as a paper square.
 */
function sprig(out: Tri, p: readonly number[], d: readonly number[], side: readonly number[], up: readonly number[], len: number, skew: number): void {
  const at = (f: number, s: number, u: number): number[] => [0, 1, 2].map((k) => (p[k] as number) + (d[k] as number) * f * len + (side[k] as number) * s * len + (up[k] as number) * u * len);
  const n1 = at(0.12, 0, 0.02);
  const n2 = at(0.42, 0, 0.09);
  const tip = at(1, skew * 0.2, -0.05);
  // tip leaf
  push(out, n2, at(0.66, -0.15, 0.03), tip);
  push(out, n2, tip, at(0.62, 0.15, 0.03));
  // side leaves, alternating so no two sprigs share a silhouette
  push(out, n1, at(0.36 + skew * 0.1, -0.5, -0.02), at(0.44, -0.12, 0.08));
  push(out, n1, at(0.42, 0.12, 0.08), at(0.32 - skew * 0.1, 0.5, -0.02));
  push(out, n2, at(0.76 - skew * 0.08, -0.42, -0.03), at(0.68, -0.08, 0.06));
  push(out, n2, at(0.66, 0.08, 0.06), at(0.72 + skew * 0.08, 0.42, -0.03));
}

/** A clump of foliage: a dark, lumpy core and overlapping sprigs that hang like shingles. */
export function crownParts(s: CrownSpec, tone: number, core: number): PartDef[] {
  const rnd = seq(s.seed);
  const tris: Tri = [];
  const normals: number[] = [];
  const tint: number[] = [];
  const golden = 2.39996;
  const droop = s.droop ?? 0;
  for (let i = 0; i < s.leaves; i++) {
    const v = (i + 0.5) / s.leaves;
    const cy = 1 - v * 1.7; // skip the underside
    const sr = Math.sqrt(Math.max(0, 1 - cy * cy));
    const a = i * golden + rnd() * 0.5;
    const n: Vec3Tuple = [Math.cos(a) * sr, cy, Math.sin(a) * sr];
    const k = 0.84 + rnd() * 0.24;
    const p = [s.c[0] + n[0] * s.r[0] * k, s.c[1] + n[1] * s.r[1] * k, s.c[2] + n[2] * s.r[2] * k];
    // shingles: lying flat around the top, hanging down along the sides
    const flat = Math.max(0, cy) * (1 - droop);
    let d = [Math.cos(a) + (rnd() - 0.5) * 0.9, -0.12 - (0.5 + 0.4 * rnd() + droop * 1.4) * (1 - flat), Math.sin(a) + (rnd() - 0.5) * 0.9];
    const dl = Math.hypot(d[0] as number, d[1] as number, d[2] as number) || 1;
    d = d.map((x) => x / dl);
    const dot = (d[0] as number) * n[0] + (d[1] as number) * n[1] + (d[2] as number) * n[2];
    let up = [0, 1, 2].map((q) => (n[q] as number) - (d[q] as number) * dot);
    const ul = Math.hypot(up[0] as number, up[1] as number, up[2] as number) || 1;
    up = up.map((x) => x / ul);
    const side = [(up[2] as number) * (d[1] as number) - (up[1] as number) * (d[2] as number), (up[0] as number) * (d[2] as number) - (up[2] as number) * (d[0] as number), (up[1] as number) * (d[0] as number) - (up[0] as number) * (d[1] as number)];
    const before = tris.length / 9;
    sprig(tris, p, d, side.map((x) => -x), up, s.size * (0.75 + rnd() * 0.5) * (1 + droop * 0.6), rnd() * 2 - 1);
    const f = 0.76 + rnd() * 0.44 + 0.14 * cy;
    for (let q = before; q < tris.length / 9; q++) {
      tint.push(f * (q % 2 === 0 ? 1.07 : 0.93));
      for (let c = 0; c < 3; c++) {
        // shaded like the crown, with a hint of the sprig's own plane
        const nx = n[0] * 0.78 + (up[0] as number) * 0.22;
        const ny = n[1] * 0.78 + (up[1] as number) * 0.22 + 0.1;
        const nz = n[2] * 0.78 + (up[2] as number) * 0.22;
        const l = Math.hypot(nx, ny, nz) || 1;
        normals.push(nx / l, ny / l, nz / l);
      }
    }
  }
  return [
    { shape: 'sphere', bone: B, r: 1, detail: 1, squash: [s.r[0] * 0.86, s.r[1] * 0.78, s.r[2] * 0.86], pos: s.c, noise: [0.14, 2.4, s.seed % 50], color: core, mat: 'foliage', smooth: 90 },
    { shape: 'tris', bone: B, tris, normals, tint, color: tone, mat: 'foliage' },
  ];
}

// ── undergrowth ────────────────────────────────────────────────────────────────────────────────────────────

/** Fern: arching fronds with paired leaflets. */
export function fernParts(seed: number, tones: readonly number[]): PartDef[] {
  const rnd = seq(seed + 300);
  const out: PartDef[] = [];
  const n = 6 + Math.floor(rnd() * 3);
  for (let set = 0; set < 2; set++) {
    const tris: Tri = [];
    const tint: number[] = [];
    for (let i = set; i < n; i += 2) {
      const a = (i / n) * 6.283 + (rnd() - 0.5) * 0.5;
      const len = 0.62 + rnd() * 0.36;
      const rise = 0.34 + rnd() * 0.2;
      const sa = Math.sin(a);
      const ca = Math.cos(a);
      const at = (u: number): [number, number, number] => {
        const d = len * (u - 0.12 * u * u);
        const y = 0.03 + rise * Math.sin(Math.min(1, u * 1.08) * 2.5) * (1 - 0.25 * u);
        return [sa * d, y, ca * d];
      };
      const pairs = 8;
      for (let k = 0; k < pairs; k++) {
        const u0 = 0.08 + (k / pairs) * 0.86;
        const u1 = u0 + 0.12;
        const p0 = at(u0);
        const p1 = at(u1);
        const w = 0.17 * Math.sin(Math.min(1, u0 * 1.15 + 0.16) * 3.0) + 0.02;
        for (const s of [-1, 1]) {
          const q = at(Math.min(1, u0 + 0.17));
          const tip = [q[0] + ca * w * s, q[1] - 0.05, q[2] - sa * w * s];
          if (s > 0) push(tris, p0, p1, tip);
          else push(tris, p0, tip, p1);
          tint.push(s > 0 ? 1.1 : 0.82);
        }
      }
      const e = at(0.94);
      const e2 = at(1.04);
      push(tris, [e[0] - ca * 0.03, e[1], e[2] + sa * 0.03], [e[0] + ca * 0.03, e[1], e[2] - sa * 0.03], e2);
      tint.push(1);
    }
    out.push({ shape: 'tris', bone: B, tris: upward(tris), tint, color: tones[set % tones.length] as number, mat: 'foliage', smooth: 0 });
  }
  return out;
}

/** Flip every triangle that looks down: thin ground plants are only ever seen from above. */
export function upward(tris: Tri): Tri {
  for (let t = 0; t < tris.length; t += 9) {
    const ux = (tris[t + 3] as number) - (tris[t] as number);
    const uz = (tris[t + 5] as number) - (tris[t + 2] as number);
    const vx = (tris[t + 6] as number) - (tris[t] as number);
    const vz = (tris[t + 8] as number) - (tris[t + 2] as number);
    if (uz * vx - ux * vz < 0) for (let k = 0; k < 3; k++) {
      const tmp = tris[t + 3 + k] as number;
      tris[t + 3 + k] = tris[t + 6 + k] as number;
      tris[t + 6 + k] = tmp;
    }
  }
  return tris;
}

/** Tall grass: a tuft of blades, each a bent double triangle facing the camera side. */
export function grassParts(seed: number, tones: readonly number[], count = 14, spread = 0.42, height = 0.5): PartDef[] {
  const rnd = seq(seed + 500);
  const tris: Tri = [];
  const tint: number[] = [];
  for (let i = 0; i < count; i++) {
    const a = rnd() * 6.283;
    const d = Math.sqrt(rnd()) * spread;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d * 0.7;
    const h = height * (0.55 + rnd() * 0.6);
    const lx = x * 0.7 + (rnd() - 0.5) * 0.3;
    const lz = (rnd() - 0.3) * 0.25;
    const w = 0.028 + rnd() * 0.018;
    const m = [x + lx * 0.4, h * 0.6, z + lz * 0.4];
    push(tris, [x - w, 0, z], [x + w, 0, z], [(m[0] as number) + w * 0.8, m[1] as number, m[2] as number]);
    push(tris, [x - w, 0, z], [(m[0] as number) + w * 0.8, m[1] as number, m[2] as number], [(m[0] as number) - w * 0.8, m[1] as number, m[2] as number]);
    push(tris, [(m[0] as number) - w * 0.8, m[1] as number, m[2] as number], [(m[0] as number) + w * 0.8, m[1] as number, m[2] as number], [x + lx, h, z + lz]);
    const f = 0.75 + rnd() * 0.5;
    tint.push(f * 0.7, f * 0.75, f * 1.15);
  }
  const normals: number[] = [];
  for (let i = 0; i < tris.length / 3; i++) normals.push(0, 0.8, 0.6);
  return [{ shape: 'tris', bone: B, tris, tint, normals, color: tones[0] as number, mat: 'foliage' }];
}

/** Bell flowers with a glowing heart. */
export function flowerParts(seed: number, stem: number, petal: number, glow: number): PartDef[] {
  const rnd = seq(seed + 700);
  const out: PartDef[] = [];
  const n = 3 + Math.floor(rnd() * 3);
  const petals: Tri = [];
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.283;
    const d = i === 0 ? 0 : 0.1 + rnd() * 0.24;
    const h = 0.32 + rnd() * 0.3;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const tx = x + (rnd() - 0.5) * 0.16;
    const tz = z + 0.06 + rnd() * 0.08;
    out.push({ shape: 'loft', bone: B, path: [[x, 0, z, 0.016], [x + (tx - x) * 0.3, h * 0.6, z, 0.012], [tx, h, tz, 0.009]], sides: 4, capStart: 'none', capEnd: 'none', color: stem, mat: 'foliage' });
    const r = 0.1 + rnd() * 0.05;
    for (let k = 0; k < 6; k++) {
      const b = (k / 6) * 6.283 + a;
      const c0 = Math.cos(b - 0.42);
      const s0 = Math.sin(b - 0.42);
      const c1 = Math.cos(b + 0.42);
      const s1 = Math.sin(b + 0.42);
      const c = Math.cos(b);
      const s = Math.sin(b);
      const p: [number, number, number] = [tx, h, tz];
      const l = [tx + c0 * r * 0.62, h + 0.05, tz + s0 * r * 0.62];
      const q = [tx + c1 * r * 0.62, h + 0.05, tz + s1 * r * 0.62];
      const tip = [tx + c * r * 1.25, h + 0.015, tz + s * r * 1.25];
      push(petals, p, q, l);
      push(petals, l, q, tip);
    }
    out.push({ shape: 'sphere', bone: B, r: 0.034, detail: 0, pos: [tx, h + 0.045, tz], color: glow, emissive: 1 });
  }
  out.push({ shape: 'tris', bone: B, tris: upward(petals), color: petal, mat: 'skin', smooth: 0 });
  return out;
}

/** Roots that surface and dive again. */
export function rootParts(seed: number, bark: number): PartDef[] {
  const rnd = seq(seed + 900);
  const out: PartDef[] = [];
  const n = 3;
  for (let i = 0; i < n; i++) {
    const a = rnd() * 6.283;
    let ang = a;
    let x = Math.sin(a) * 0.15;
    let z = Math.cos(a) * 0.15;
    const len = 1.1 + rnd() * 0.9;
    const path: [number, number, number, number][] = [];
    for (let k = 0; k <= 7; k++) {
      const u = k / 7;
      path.push([x, -0.05 + Math.max(0, Math.sin(u * 7 + rnd() * 0.6)) * 0.17 * (1 - u * 0.6), z, 0.085 * Math.pow(1 - u, 0.7) + 0.012]);
      ang += (rnd() - 0.5) * 0.9;
      x += (Math.sin(ang) * len) / 7;
      z += (Math.cos(ang) * len) / 7;
    }
    out.push({ shape: 'loft', bone: B, path, sides: 5, subdiv: 0, capStart: 'none', capEnd: 'none', color: bark, shade: 0.9 + rnd() * 0.3, mat: 'wood' });
  }
  return out;
}

/** Brambles: arching thorn vines that hook into the ground. */
export function brambleParts(seed: number, vine: number, thorn: number, leafTone: number): PartDef[] {
  const rnd = seq(seed + 1100);
  const out: PartDef[] = [];
  const thorns: Tri = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283 + rnd() * 0.8;
    const x0 = Math.cos(a) * 0.55 * rnd();
    const z0 = Math.sin(a) * 0.45 * rnd();
    const b = a + 2.2 + rnd() * 1.6;
    const len = 0.9 + rnd() * 0.7;
    const h = 0.45 + rnd() * 0.5;
    const path: [number, number, number, number][] = [];
    for (let k = 0; k <= 8; k++) {
      const u = k / 8;
      const x = x0 + Math.cos(b) * len * u + Math.sin(u * 5 + i) * 0.08;
      const z = z0 + Math.sin(b) * len * u;
      const y = Math.sin(u * 3.05) * h;
      path.push([x, y, z, 0.05 * (1 - u * 0.55)]);
      if (k > 0 && k < 8) {
        const s = k % 2 === 0 ? 1 : -1;
        const nx = -Math.sin(b) * s;
        const nz = Math.cos(b) * s;
        const c = Math.cos(b) * 0.03;
        const d = Math.sin(b) * 0.03;
        const tip = [x + nx * 0.15, y + 0.09, z + nz * 0.15];
        push(thorns, [x - c, y, z - d], [x + c, y, z + d], tip);
        push(thorns, [x + c, y, z + d], [x - c, y, z - d], tip);
      }
    }
    out.push({ shape: 'loft', bone: B, path, sides: 5, subdiv: 0, capStart: 'none', capEnd: 'none', color: vine, shade: 0.85 + rnd() * 0.3, mat: 'wood' });
  }
  out.push({ shape: 'tris', bone: B, tris: thorns, color: thorn, mat: 'bone', smooth: 0 });
  out.push(...crownParts({ seed: seed + 5, c: [0, 0.12, 0], r: [0.6, 0.2, 0.5], leaves: 16, size: 0.26 }, leafTone, leafTone).slice(1));
  return out;
}

/** Ivy: leaves scattered over a rough cylinder (columns, piers). */
export function ivyParts(seed: number, r: number, y0: number, y1: number, tone: number, leaves = 26, halfDepth = r): PartDef[] {
  const rnd = seq(seed + 1300);
  const tris: Tri = [];
  const tint: number[] = [];
  const normals: number[] = [];
  let a = rnd() * 6.283;
  for (let i = 0; i < leaves; i++) {
    const u = i / leaves;
    a += 0.28 + rnd() * 0.3;
    const y = y0 + (y1 - y0) * u + (rnd() - 0.5) * 0.3;
    const n = [Math.sin(a), 0.25, Math.cos(a)];
    const p = [Math.sin(a) * r * 1.03, y, Math.cos(a) * halfDepth * 1.03];
    const d = [Math.cos(a) * (rnd() - 0.5) * 0.8, -0.85, -Math.sin(a) * (rnd() - 0.5) * 0.8];
    const before = tris.length / 9;
    const len = 0.2 + rnd() * 0.12;
    leafCard(tris, p, d, [-Math.cos(a), 0, Math.sin(a)], [Math.sin(a), 0, Math.cos(a)], len, len * 0.36);
    const f = 0.75 + rnd() * 0.5;
    for (let q = before; q < tris.length / 9; q++) {
      tint.push(f);
      for (let c = 0; c < 3; c++) normals.push((n[0] as number) * 0.97, 0.2425, (n[2] as number) * 0.97);
    }
  }
  return [{ shape: 'tris', bone: B, tris, tint, normals, color: tone, mat: 'foliage' }];
}
