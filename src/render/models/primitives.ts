/**
 * Low-poly primitive generators for the ModelKit. Every generator appends flat triangles (9 numbers each, counter
 * clockwise seen from outside) in the part's local space to a plain number array. Build-time code: allocations
 * are fine here, nothing in this file runs per frame.
 */
import { rbox, shell } from './sculpt';
import type { PartDef } from './types';

export type Tris = number[];
type P3 = [number, number, number];

function tri(out: Tris, a: P3, b: P3, c: P3): void {
  // skip degenerate triangles (apex rings, zero-radius profiles)
  const ux = b[0] - a[0];
  const uy = b[1] - a[1];
  const uz = b[2] - a[2];
  const vx = c[0] - a[0];
  const vy = c[1] - a[1];
  const vz = c[2] - a[2];
  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  if (nx * nx + ny * ny + nz * nz < 1e-14) return;
  out.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
}
function quad(out: Tris, a: P3, b: P3, c: P3, d: P3): void {
  tri(out, a, b, c);
  tri(out, a, c, d);
}

/**
 * Connect two rings with the same vertex count. Rings must run counter clockwise when seen from the end of the
 * axis (i.e. from the `top` side looking back at `bottom`).
 */
function loft(out: Tris, bottom: P3[], top: P3[]): void {
  const n = bottom.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    quad(out, bottom[i] as P3, bottom[j] as P3, top[j] as P3, top[i] as P3);
  }
}
function capTop(out: Tris, ring: P3[]): void {
  for (let i = 1; i < ring.length - 1; i++) tri(out, ring[0] as P3, ring[i] as P3, ring[i + 1] as P3);
}
function capBottom(out: Tris, ring: P3[]): void {
  for (let i = 1; i < ring.length - 1; i++) tri(out, ring[0] as P3, ring[i + 1] as P3, ring[i] as P3);
}

/** Ring in the XZ plane at height y, counter clockwise seen from +Y. */
function ringXZ(n: number, rx: number, rz: number, y: number, phase = 0): P3[] {
  const ring: P3[] = [];
  for (let i = 0; i < n; i++) {
    const a = phase - (i / n) * Math.PI * 2;
    ring.push([Math.cos(a) * rx, y, Math.sin(a) * rz]);
  }
  return ring;
}

export function box(out: Tris, sx: number, sy: number, sz: number, taper: number | [number, number] = 1, bevel = 0): void {
  const tx = typeof taper === 'number' ? taper : taper[0];
  const tz = typeof taper === 'number' ? taper : taper[1];
  const hx = sx / 2;
  const hy = sy / 2;
  const hz = sz / 2;
  const mk = (kx: number, kz: number, y: number): P3[] => {
    const x = hx * kx;
    const z = hz * kz;
    if (bevel <= 0) {
      // counter clockwise seen from +Y: (+x,+z) → (+x,−z) → (−x,−z) → (−x,+z)
      return [
        [x, y, z],
        [x, y, -z],
        [-x, y, -z],
        [-x, y, z],
      ];
    }
    const b = Math.min(0.49, bevel) * 2 * Math.min(x, z);
    return [
      [x, y, z - b],
      [x, y, -z + b],
      [x - b, y, -z],
      [-x + b, y, -z],
      [-x, y, -z + b],
      [-x, y, z - b],
      [-x + b, y, z],
      [x - b, y, z],
    ];
  };
  const bottom = mk(1, 1, -hy);
  const top = mk(tx, tz, hy);
  loft(out, bottom, top);
  capTop(out, top);
  capBottom(out, bottom);
}

export function cyl(out: Tris, r: number, r2: number, h: number, sides = 6, open = false): void {
  const n = Math.max(3, Math.round(sides));
  const bottom = ringXZ(n, r, r, -h / 2);
  const top = ringXZ(n, r2, r2, h / 2);
  loft(out, bottom, top);
  if (!open) {
    if (r2 > 1e-5) capTop(out, top);
    if (r > 1e-5) capBottom(out, bottom);
  }
}

export function cone(out: Tris, r: number, h: number, sides = 6): void {
  const n = Math.max(3, Math.round(sides));
  const bottom = ringXZ(n, r, r, 0);
  const apex = ringXZ(n, 0, 0, h);
  loft(out, bottom, apex);
  capBottom(out, bottom);
}

export function crystal(out: Tris, r: number, h: number, sides = 4, mid = 0.38): void {
  const n = Math.max(3, Math.round(sides));
  const y = -h / 2 + h * mid;
  const ring = ringXZ(n, r, r, y, Math.PI / n);
  loft(out, ringXZ(n, 0, 0, -h / 2), ring);
  loft(out, ring, ringXZ(n, 0, 0, h / 2));
}

const ICO_T = (1 + Math.sqrt(5)) / 2;
const ICO_V: P3[] = [
  [-1, ICO_T, 0],
  [1, ICO_T, 0],
  [-1, -ICO_T, 0],
  [1, -ICO_T, 0],
  [0, -1, ICO_T],
  [0, 1, ICO_T],
  [0, -1, -ICO_T],
  [0, 1, -ICO_T],
  [ICO_T, 0, -1],
  [ICO_T, 0, 1],
  [-ICO_T, 0, -1],
  [-ICO_T, 0, 1],
];
const ICO_F = [
  0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10,
  8, 6, 7, 9, 8, 1,
];

export function sphere(out: Tris, r: number, detail = 0, squash: readonly number[] = [1, 1, 1]): void {
  const norm = (p: P3): P3 => {
    const l = Math.hypot(p[0], p[1], p[2]) || 1;
    return [p[0] / l, p[1] / l, p[2] / l];
  };
  let faces: P3[][] = [];
  for (let i = 0; i < ICO_F.length; i += 3) {
    faces.push([norm(ICO_V[ICO_F[i] as number] as P3), norm(ICO_V[ICO_F[i + 1] as number] as P3), norm(ICO_V[ICO_F[i + 2] as number] as P3)]);
  }
  const d = Math.max(0, Math.min(2, Math.round(detail)));
  for (let k = 0; k < d; k++) {
    const next: P3[][] = [];
    for (const f of faces) {
      const a = f[0] as P3;
      const b = f[1] as P3;
      const c = f[2] as P3;
      const ab = norm([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
      const bc = norm([(b[0] + c[0]) / 2, (b[1] + c[1]) / 2, (b[2] + c[2]) / 2]);
      const ca = norm([(c[0] + a[0]) / 2, (c[1] + a[1]) / 2, (c[2] + a[2]) / 2]);
      next.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
    }
    faces = next;
  }
  const sx = r * (squash[0] ?? 1);
  const sy = r * (squash[1] ?? 1);
  const sz = r * (squash[2] ?? 1);
  for (const f of faces) {
    const a = f[0] as P3;
    const b = f[1] as P3;
    const c = f[2] as P3;
    tri(out, [a[0] * sx, a[1] * sy, a[2] * sz], [b[0] * sx, b[1] * sy, b[2] * sz], [c[0] * sx, c[1] * sy, c[2] * sz]);
  }
}

/** Curved, tapering horn: from the origin along +Y, bending towards +Z by `curve` degrees in total. */
export function horn(out: Tris, r: number, len: number, curve: number, segs = 4, sides = 5, tip = 0): void {
  const n = Math.max(3, Math.round(sides));
  const s = Math.max(1, Math.round(segs));
  const step = len / s;
  let cy = 0;
  let cz = 0;
  let prev: P3[] | null = null;
  for (let i = 0; i <= s; i++) {
    const t = i / s;
    const a = (curve * Math.PI * t) / 180;
    const rad = r * (1 + (tip - 1) * t);
    // ring basis: X and N = (0, −sin a, cos a); tangent T = (0, cos a, sin a)
    const ring: P3[] = [];
    for (let k = 0; k < n; k++) {
      const phi = -(k / n) * Math.PI * 2;
      const cx = Math.cos(phi) * rad;
      const cn = Math.sin(phi) * rad;
      ring.push([cx, cy - Math.sin(a) * cn, cz + Math.cos(a) * cn]);
    }
    if (prev) loft(out, prev, ring);
    else capBottom(out, ring);
    prev = ring;
    if (i < s) {
      const am = (curve * Math.PI * (t + 0.5 / s)) / 180;
      cy += Math.cos(am) * step;
      cz += Math.sin(am) * step;
    }
  }
  if (prev && tip > 1e-3) capTop(out, prev);
}

export interface LatheOptions {
  subdiv?: number;
  lobes?: number;
  lobeDepth?: number;
  lobeTwist?: number;
  lobeFade?: number;
  squash?: readonly [number, number];
}

export function lathe(out: Tris, profile: readonly [number, number][], sides = 6, opts: LatheOptions = {}): void {
  const n = Math.max(3, Math.round(sides));
  // round the profile with a Catmull-Rom pass
  let prof = profile as readonly [number, number][];
  const sub = Math.max(0, Math.round(opts.subdiv ?? 0));
  if (sub > 0 && profile.length > 2) {
    const cr = (a: number, b: number, c: number, d: number, t: number): number => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
    const res: [number, number][] = [];
    const at = (i: number): [number, number] => profile[Math.max(0, Math.min(profile.length - 1, i))] as [number, number];
    for (let i = 0; i < profile.length - 1; i++) {
      const a = at(i - 1);
      const b = at(i);
      const c = at(i + 1);
      const d = at(i + 2);
      res.push([b[0], b[1]]);
      for (let k = 1; k <= sub; k++) {
        const t = k / (sub + 1);
        res.push([Math.max(0, cr(a[0], b[0], c[0], d[0], t)), cr(a[1], b[1], c[1], d[1], t)]);
      }
    }
    res.push(at(profile.length - 1));
    prof = res;
  }
  const lobes = Math.max(0, Math.round(opts.lobes ?? 0));
  const depth = opts.lobeDepth ?? 0;
  const twist = ((opts.lobeTwist ?? 0) * Math.PI) / 180;
  const fade = opts.lobeFade ?? 0;
  const qx = opts.squash ? opts.squash[0] : 1;
  const qz = opts.squash ? opts.squash[1] : 1;
  const y0 = (prof[0] as [number, number])[1];
  const y1 = (prof[prof.length - 1] as [number, number])[1];
  const mk = (r: number, y: number): P3[] => {
    const v = Math.abs(y1 - y0) > 1e-6 ? (y - y0) / (y1 - y0) : 0;
    const ring: P3[] = [];
    for (let i = 0; i < n; i++) {
      const a = -(i / n) * Math.PI * 2;
      let rr = Math.max(0, r);
      if (lobes > 0 && depth !== 0) rr *= 1 + depth * (1 - fade * v) * Math.cos(a * lobes + twist * v);
      ring.push([Math.cos(a) * rr * qx, y, Math.sin(a) * rr * qz]);
    }
    return ring;
  };
  let prev: P3[] | null = null;
  let prevR = 0;
  for (let i = 0; i < prof.length; i++) {
    const p = prof[i] as [number, number];
    const ring = mk(p[0], p[1]);
    if (prev) loft(out, prev, ring);
    else if (p[0] > 1e-5) capBottom(out, ring);
    prev = ring;
    prevR = p[0];
  }
  if (prev && prevR > 1e-5) capTop(out, prev);
}

function polygonArea(pts: readonly [number, number][]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i] as [number, number];
    const q = pts[(i + 1) % pts.length] as [number, number];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

/** Ear clipping for simple polygons (counter clockwise). Returns index triples. */
export function triangulate(pts: readonly [number, number][]): number[] {
  const n = pts.length;
  const idx: number[] = [];
  for (let i = 0; i < n; i++) idx.push(i);
  const result: number[] = [];
  const cross = (a: number, b: number, c: number): number => {
    const A = pts[a] as [number, number];
    const B = pts[b] as [number, number];
    const C = pts[c] as [number, number];
    return (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
  };
  const inside = (a: number, b: number, c: number, p: number): boolean => cross(a, b, p) >= -1e-12 && cross(b, c, p) >= -1e-12 && cross(c, a, p) >= -1e-12;
  let guard = n * n + 8;
  while (idx.length > 3 && guard-- > 0) {
    let clipped = false;
    for (let i = 0; i < idx.length; i++) {
      const a = idx[(i + idx.length - 1) % idx.length] as number;
      const b = idx[i] as number;
      const c = idx[(i + 1) % idx.length] as number;
      if (cross(a, b, c) <= 1e-12) continue; // reflex or degenerate
      let ear = true;
      for (const p of idx) {
        if (p === a || p === b || p === c) continue;
        if (inside(a, b, c, p)) {
          ear = false;
          break;
        }
      }
      if (!ear) continue;
      result.push(a, b, c);
      idx.splice(i, 1);
      clipped = true;
      break;
    }
    if (!clipped) idx.splice(0, 1); // numerically stuck: drop a vertex rather than loop forever
  }
  if (idx.length === 3) result.push(idx[0] as number, idx[1] as number, idx[2] as number);
  return result;
}

/** Offset a counter-clockwise polygon inwards by `d` (mitred, no self-intersection handling). */
function insetPolygon(pts: readonly [number, number][], d: number): [number, number][] {
  const n = pts.length;
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const p = pts[(i + n - 1) % n] as [number, number];
    const c = pts[i] as [number, number];
    const q = pts[(i + 1) % n] as [number, number];
    let e1x = c[0] - p[0];
    let e1y = c[1] - p[1];
    let e2x = q[0] - c[0];
    let e2y = q[1] - c[1];
    const l1 = Math.hypot(e1x, e1y) || 1;
    const l2 = Math.hypot(e2x, e2y) || 1;
    e1x /= l1;
    e1y /= l1;
    e2x /= l2;
    e2y /= l2;
    // inward normals of a CCW polygon: (−ey, ex)
    let nx = -e1y - e2y;
    let ny = e1x + e2x;
    const nl = Math.hypot(nx, ny);
    if (nl < 1e-6) {
      nx = -e1y;
      ny = e1x;
    } else {
      nx /= nl;
      ny /= nl;
    }
    const cosHalf = Math.max(0.35, nx * -e1y + ny * e1x);
    out.push([c[0] + (nx * d) / cosHalf, c[1] + (ny * d) / cosHalf]);
  }
  return out;
}

/**
 * Extrude a 2D outline (XY plane) along Z, centred. With `bevel` > 0 the front/back faces are inset by that
 * distance, giving blades a diamond cross-section and shields a chamfer.
 */
export function extrude(out: Tris, outline: readonly [number, number][], depth: number, bevel = 0): void {
  let pts = outline.slice() as [number, number][];
  if (pts.length < 3) return;
  if (polygonArea(pts) < 0) pts = pts.reverse();
  const hz = depth / 2;
  const face = bevel > 0 ? insetPolygon(pts, bevel) : pts;
  const tris = triangulate(face);
  const f = (p: [number, number], z: number): P3 => [p[0], p[1], z];
  for (let i = 0; i < tris.length; i += 3) {
    const a = face[tris[i] as number] as [number, number];
    const b = face[tris[i + 1] as number] as [number, number];
    const c = face[tris[i + 2] as number] as [number, number];
    tri(out, f(a, hz), f(b, hz), f(c, hz));
    tri(out, f(a, -hz), f(c, -hz), f(b, -hz));
  }
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const a = pts[i] as [number, number];
    const b = pts[j] as [number, number];
    if (bevel > 0) {
      const fa = face[i] as [number, number];
      const fb = face[j] as [number, number];
      // outline sits on the mid plane; slopes run to the inset faces
      quad(out, f(a, 0), f(b, 0), f(fb, hz), f(fa, hz));
      quad(out, f(b, 0), f(a, 0), f(fa, -hz), f(fb, -hz));
    } else {
      quad(out, f(a, -hz), f(b, -hz), f(b, hz), f(a, hz));
    }
  }
}

export function torus(out: Tris, r: number, tube: number, segs = 10, sides = 4, arc = 360): void {
  const n = Math.max(3, Math.round(segs));
  const m = Math.max(3, Math.round(sides));
  const full = arc >= 359.9;
  const total = (arc * Math.PI) / 180;
  const rings: P3[][] = [];
  const count = full ? n : n + 1;
  for (let i = 0; i < count; i++) {
    const a = (i / n) * total;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const ring: P3[] = [];
    for (let k = 0; k < m; k++) {
      const phi = (k / m) * Math.PI * 2 + Math.PI / m;
      const rr = r + Math.cos(phi) * tube;
      ring.push([ca * rr, Math.sin(phi) * tube, -sa * rr]);
    }
    rings.push(ring);
  }
  // rings run clockwise seen from the direction of travel → loft in reverse order
  for (let i = 0; i < n; i++) {
    if (!full && i + 1 >= rings.length) break;
    const a = rings[i] as P3[];
    const b = rings[(i + 1) % rings.length] as P3[];
    loft(out, b, a);
  }
  if (!full) {
    capTop(out, rings[0] as P3[]);
    capBottom(out, rings[rings.length - 1] as P3[]);
  }
}

/** Dispatch a rigid (single-bone) part to its generator. Ribbon / chain parts are handled by the builder. */
export function buildPartTris(part: PartDef, out: Tris): void {
  switch (part.shape) {
    case 'box':
      box(out, part.size[0], part.size[1], part.size[2], part.taper ?? 1, part.bevel ?? 0);
      break;
    case 'cyl':
      cyl(out, part.r, part.r2 ?? part.r, part.h, part.sides ?? 8, part.open ?? false);
      break;
    case 'sphere':
      sphere(out, part.r, part.detail ?? 1, part.squash ?? [1, 1, 1]);
      break;
    case 'crystal':
      crystal(out, part.r, part.h, part.sides ?? 4, part.mid ?? 0.38);
      break;
    case 'cone':
      cone(out, part.r, part.h, part.sides ?? 8);
      break;
    case 'horn':
      horn(out, part.r, part.len, part.curve, part.segs ?? 5, part.sides ?? 6, part.tip ?? 0);
      break;
    case 'lathe':
      lathe(out, part.profile, part.sides ?? 8, part);
      break;
    case 'rbox':
      rbox(out, part.size[0], part.size[1], part.size[2], part.round ?? 0.3, part.taper ?? 1, part.bulge ?? 0, part.segs ?? 1);
      break;
    case 'shell':
      shell(out, {
        rx: part.r[0],
        ry: part.r[1],
        rz: part.r[2],
        az0: part.az ? part.az[0] : 0,
        az1: part.az ? part.az[1] : 360,
        pol0: part.pol ? part.pol[0] : 0,
        pol1: part.pol ? part.pol[1] : 90,
        thickness: part.thickness,
        segsAz: part.segs ? part.segs[0] : undefined,
        segsPol: part.segs ? part.segs[1] : undefined,
        flare: part.flare,
      });
      break;
    case 'extrude':
      extrude(out, part.outline, part.depth, part.bevel ?? 0);
      break;
    case 'torus':
      torus(out, part.r, part.tube, part.segs ?? 12, part.sides ?? 5, part.arc ?? 360);
      break;
    default:
      break;
  }
}
