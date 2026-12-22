/**
 * Sculpting primitives of the ModelKit ("Kupferstich" look: no visible box construction).
 *
 *   rbox    box with rounded edges, taper and belly bulge
 *   loft    tube swept along a spline of stations with elliptical / super-elliptical cross-sections — torsos,
 *           limbs (one ring per bone = bending joints with rigid skinning), necks, snouts, trunks, roots, antlers
 *   shell   partial ellipsoid with thickness — pauldrons, helmets, hoods, breast plates, masks, carapaces
 *   smoothNormals()  weighted vertex normals with a crease angle for any triangle soup
 *
 * All generators append flat triangles (9 numbers each, counter clockwise seen from outside) like primitives.ts;
 * `loft` additionally reports the station every vertex belongs to (for per-ring bone binding).
 * Build-time code — allocations are fine.
 */
import type { Tris } from './primitives';

type P3 = [number, number, number];

function pushTri(out: Tris, a: P3, b: P3, c: P3): boolean {
  const ux = b[0] - a[0];
  const uy = b[1] - a[1];
  const uz = b[2] - a[2];
  const vx = c[0] - a[0];
  const vy = c[1] - a[1];
  const vz = c[2] - a[2];
  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  if (nx * nx + ny * ny + nz * nz < 1e-16) return false;
  out.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  return true;
}

// ── rounded box ────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Box with rounded edges. `round` = edge radius as a fraction of the smallest half extent (0..1), `taper`
 * scales the top face in x/z, `bulge` pushes the middle of the height outwards (barrel / belly). `segs` = 0 gives a
 * plain chamfered block (44 triangles instead of 108) for masonry and other mass props.
 */
export function rbox(out: Tris, sx: number, sy: number, sz: number, round = 0.3, taper: number | [number, number] = 1, bulge = 0, segs = 1): void {
  const hx = sx / 2;
  const hy = sy / 2;
  const hz = sz / 2;
  const r = Math.max(0, Math.min(0.98, round)) * Math.min(hx, hy, hz);
  const tx = typeof taper === 'number' ? taper : taper[0];
  const tz = typeof taper === 'number' ? taper : taper[1];
  if (segs <= 0) {
    chamferBox(out, hx, hy, hz, r, tx, tz);
    return;
  }
  const n = Math.max(1, Math.round(segs));
  // parameter lines per axis: -1 … edge zone … flat zone … edge zone … 1 (in unit cube space)
  const line = (h: number): number[] => {
    const e = h > 1e-6 ? 1 - r / h : 1;
    const ts: number[] = [];
    for (let i = 0; i <= n; i++) ts.push(-1 + ((1 - e) * i) / n);
    if (bulge !== 0) ts.push(-e * 0.5, 0, e * 0.5);
    for (let i = 0; i <= n; i++) ts.push(e + ((1 - e) * i) / n);
    return ts.filter((v, i, a) => i === 0 || Math.abs(v - (a[i - 1] as number)) > 1e-6);
  };
  const lx = line(hx);
  const ly = line(hy);
  const lz = line(hz);
  const map = (ux: number, uy: number, uz: number): P3 => {
    const px = ux * hx;
    const py = uy * hy;
    const pz = uz * hz;
    const ix = Math.max(-(hx - r), Math.min(hx - r, px));
    const iy = Math.max(-(hy - r), Math.min(hy - r, py));
    const iz = Math.max(-(hz - r), Math.min(hz - r, pz));
    let dx = px - ix;
    let dy = py - iy;
    let dz = pz - iz;
    const l = Math.hypot(dx, dy, dz);
    if (l > 1e-9) {
      dx = (dx / l) * r;
      dy = (dy / l) * r;
      dz = (dz / l) * r;
    }
    let x = ix + dx;
    const y = iy + dy;
    let z = iz + dz;
    const v = hy > 1e-6 ? (y + hy) / (2 * hy) : 0.5;
    const b = 1 + bulge * Math.sin(Math.PI * Math.max(0, Math.min(1, v)));
    x *= (1 + (tx - 1) * v) * b;
    z *= (1 + (tz - 1) * v) * b;
    return [x, y, z];
  };
  const face = (as: number[], bs: number[], f: (a: number, b: number) => P3, flip: boolean): void => {
    for (let i = 0; i < as.length - 1; i++) {
      for (let j = 0; j < bs.length - 1; j++) {
        const p00 = f(as[i] as number, bs[j] as number);
        const p10 = f(as[i + 1] as number, bs[j] as number);
        const p11 = f(as[i + 1] as number, bs[j + 1] as number);
        const p01 = f(as[i] as number, bs[j + 1] as number);
        if (flip) {
          pushTri(out, p00, p11, p10);
          pushTri(out, p00, p01, p11);
        } else {
          pushTri(out, p00, p10, p11);
          pushTri(out, p00, p11, p01);
        }
      }
    }
  };
  face(lx, ly, (a, b) => map(a, b, 1), false); // +z
  face(lx, ly, (a, b) => map(a, b, -1), true); // −z
  face(lz, ly, (a, b) => map(1, b, a), true); // +x
  face(lz, ly, (a, b) => map(-1, b, a), false); // −x
  face(lx, lz, (a, b) => map(a, 1, b), true); // +y
  face(lx, lz, (a, b) => map(a, -1, b), false); // −y
}

/** Box with every edge and corner cut once: 6 faces, 12 bevels, 8 corner triangles. */
function chamferBox(out: Tris, hx: number, hy: number, hz: number, r: number, tx: number, tz: number): void {
  const map = (x: number, y: number, z: number): P3 => {
    const v = hy > 1e-6 ? (y + hy) / (2 * hy) : 0.5;
    return [x * (1 + (tx - 1) * v), y, z * (1 + (tz - 1) * v)];
  };
  // three points per corner, one on each adjoining face
  const X = (sx: number, sy: number, sz: number): P3 => map(sx * hx, sy * (hy - r), sz * (hz - r));
  const Y = (sx: number, sy: number, sz: number): P3 => map(sx * (hx - r), sy * hy, sz * (hz - r));
  const Z = (sx: number, sy: number, sz: number): P3 => map(sx * (hx - r), sy * (hy - r), sz * hz);
  // the block is convex around the origin: orient every triangle outwards
  const tri = (a: P3, b: P3, c: P3): void => {
    const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
    const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    const nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (nx * (a[0] + b[0] + c[0]) + ny * (a[1] + b[1] + c[1]) + nz * (a[2] + b[2] + c[2]) >= 0) pushTri(out, a, b, c);
    else pushTri(out, a, c, b);
  };
  const quad = (a: P3, b: P3, c: P3, d: P3): void => {
    tri(a, b, c);
    tri(a, c, d);
  };
  for (const s of [-1, 1]) {
    quad(X(s, -1, -1), X(s, -1, 1), X(s, 1, 1), X(s, 1, -1));
    quad(Y(-1, s, -1), Y(-1, s, 1), Y(1, s, 1), Y(1, s, -1));
    quad(Z(-1, -1, s), Z(-1, 1, s), Z(1, 1, s), Z(1, -1, s));
    for (const t of [-1, 1]) {
      quad(X(s, t, -1), X(s, t, 1), Y(s, t, 1), Y(s, t, -1));
      quad(X(s, -1, t), X(s, 1, t), Z(s, 1, t), Z(s, -1, t));
      quad(Y(-1, s, t), Y(1, s, t), Z(1, s, t), Z(-1, s, t));
      for (const u of [-1, 1]) tri(X(s, t, u), Y(s, t, u), Z(s, t, u));
    }
  }
}

// ── loft ───────────────────────────────────────────────────────────────────────────────────────────────────

/** [x, y, z, rx, rz?, twistDeg?]: centre of the cross-section, its two radii (rz defaults to rx), twist. */
export type LoftStation = [number, number, number, number, number?, number?];

export interface LoftOptions {
  sides?: number;
  /** Extra rings per span (Catmull-Rom through the stations). */
  subdiv?: number;
  /** Super-ellipse exponent of the cross-section: 2 = ellipse, 3..6 = rounded rectangle. */
  power?: number;
  /** End treatment: 'round' closes with a dome, 'flat' with a disc, 'none' leaves it open. */
  capStart?: 'round' | 'flat' | 'none';
  capEnd?: 'round' | 'flat' | 'none';
  /** Model-space hint for the cross-section's local X axis (default +X, or +Z when the path runs along X). */
  side?: [number, number, number];
}

function catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

/**
 * Sweep a cross-section along the stations. Returns the triangles in `out` and, per emitted VERTEX, the index of
 * the original station it belongs to in `stationOf` (rings between two stations belong to the earlier one, the
 * end caps to their end station).
 */
export function loft(out: Tris, stations: readonly LoftStation[], opts: LoftOptions = {}, stationOf?: number[]): void {
  const count = stations.length;
  if (count < 2) return;
  const sides = Math.max(3, Math.round(opts.sides ?? 8));
  const sub = Math.max(0, Math.round(opts.subdiv ?? 0));
  const power = opts.power ?? 2;
  interface Ring {
    c: P3;
    rx: number;
    rz: number;
    tw: number;
    st: number;
  }
  const rings: Ring[] = [];
  const at = (i: number): LoftStation => stations[Math.max(0, Math.min(count - 1, i))] as LoftStation;
  for (let i = 0; i < count; i++) {
    const s = at(i);
    rings.push({ c: [s[0], s[1], s[2]], rx: s[3], rz: s[4] ?? s[3], tw: s[5] ?? 0, st: i });
    if (i < count - 1 && sub > 0) {
      const a = at(i - 1);
      const b = s;
      const c = at(i + 1);
      const d = at(i + 2);
      for (let k = 1; k <= sub; k++) {
        const t = k / (sub + 1);
        rings.push({
          c: [catmull(a[0], b[0], c[0], d[0], t), catmull(a[1], b[1], c[1], d[1], t), catmull(a[2], b[2], c[2], d[2], t)],
          rx: Math.max(0, catmull(a[3], b[3], c[3], d[3], t)),
          rz: Math.max(0, catmull(a[4] ?? a[3], b[4] ?? b[3], c[4] ?? c[3], d[4] ?? d[3], t)),
          tw: (b[5] ?? 0) + ((c[5] ?? 0) - (b[5] ?? 0)) * t,
          st: t < 0.5 ? i : i + 1,
        });
      }
    }
  }
  const m = rings.length;
  // tangents + a parallel-transported frame (no sudden flips along bent paths)
  const tangents: P3[] = [];
  for (let i = 0; i < m; i++) {
    const a = (rings[Math.max(0, i - 1)] as Ring).c;
    const b = (rings[Math.min(m - 1, i + 1)] as Ring).c;
    let tx = b[0] - a[0];
    let ty = b[1] - a[1];
    let tz = b[2] - a[2];
    const l = Math.hypot(tx, ty, tz) || 1;
    tx /= l;
    ty /= l;
    tz /= l;
    tangents.push([tx, ty, tz]);
  }
  const t0 = tangents[0] as P3;
  let sx: number;
  let sy: number;
  let sz: number;
  if (opts.side) [sx, sy, sz] = opts.side;
  else if (Math.abs(t0[0]) > 0.9) [sx, sy, sz] = [0, 0, 1];
  else [sx, sy, sz] = [1, 0, 0];
  const pts: P3[][] = [];
  for (let i = 0; i < m; i++) {
    const t = tangents[i] as P3;
    // re-orthogonalise the side vector against the tangent
    const d = sx * t[0] + sy * t[1] + sz * t[2];
    sx -= t[0] * d;
    sy -= t[1] * d;
    sz -= t[2] * d;
    const l = Math.hypot(sx, sy, sz) || 1;
    sx /= l;
    sy /= l;
    sz /= l;
    // u = t × s
    const ux = t[1] * sz - t[2] * sy;
    const uy = t[2] * sx - t[0] * sz;
    const uz = t[0] * sy - t[1] * sx;
    const r = rings[i] as Ring;
    const ring: P3[] = [];
    const tw = (r.tw * Math.PI) / 180;
    for (let k = 0; k < sides; k++) {
      const a = tw + (k / sides) * Math.PI * 2;
      let cx = Math.cos(a);
      let cz = Math.sin(a);
      if (power !== 2) {
        const e = 2 / power;
        cx = Math.sign(cx) * Math.pow(Math.abs(cx), e);
        cz = Math.sign(cz) * Math.pow(Math.abs(cz), e);
      }
      ring.push([r.c[0] + sx * cx * r.rx + ux * cz * r.rz, r.c[1] + sy * cx * r.rx + uy * cz * r.rz, r.c[2] + sz * cx * r.rx + uz * cz * r.rz]);
    }
    pts.push(ring);
  }
  const emit = (a: P3, b: P3, c: P3, st: number): void => {
    if (pushTri(out, a, b, c) && stationOf) stationOf.push(st, st, st);
  };
  const quad = (a: P3, b: P3, c: P3, d: P3, sa: number, sc: number): void => {
    // a, b on the lower ring (station sa), c, d on the upper ring (station sc)
    const before = out.length;
    if (pushTri(out, a, b, c) && stationOf) stationOf.push(sa, sa, sc);
    void before;
    if (pushTri(out, a, c, d) && stationOf) stationOf.push(sa, sc, sc);
  };
  for (let i = 0; i < m - 1; i++) {
    const lo = pts[i] as P3[];
    const hi = pts[i + 1] as P3[];
    const sa = (rings[i] as Ring).st;
    const sc = (rings[i + 1] as Ring).st;
    for (let k = 0; k < sides; k++) {
      const j = (k + 1) % sides;
      quad(lo[k] as P3, lo[j] as P3, hi[j] as P3, hi[k] as P3, sa, sc);
    }
  }
  const cap = (index: number, mode: 'round' | 'flat' | 'none', end: boolean): void => {
    if (mode === 'none') return;
    const r = rings[index] as Ring;
    if (r.rx < 1e-5 && r.rz < 1e-5) return;
    const t = tangents[index] as P3;
    const dir = end ? 1 : -1;
    const ring = pts[index] as P3[];
    const st = r.st;
    let prev = ring;
    if (mode === 'round') {
      const bulge = Math.min(r.rx, r.rz);
      const steps = sides >= 10 ? 2 : 1;
      for (let s = 1; s <= steps; s++) {
        const a = (s / (steps + 0.35)) * (Math.PI / 2);
        const shrink = Math.cos(a);
        const push = Math.sin(a) * bulge * dir;
        const next: P3[] = ring.map((p) => [r.c[0] + (p[0] - r.c[0]) * shrink + t[0] * push, r.c[1] + (p[1] - r.c[1]) * shrink + t[1] * push, r.c[2] + (p[2] - r.c[2]) * shrink + t[2] * push]);
        for (let k = 0; k < sides; k++) {
          const j = (k + 1) % sides;
          if (end) {
            emit(prev[k] as P3, prev[j] as P3, next[j] as P3, st);
            emit(prev[k] as P3, next[j] as P3, next[k] as P3, st);
          } else {
            emit(prev[k] as P3, next[j] as P3, prev[j] as P3, st);
            emit(prev[k] as P3, next[k] as P3, next[j] as P3, st);
          }
        }
        prev = next;
      }
    }
    // close the remaining opening with a fan around its centre
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (const p of prev) {
      cx += p[0];
      cy += p[1];
      cz += p[2];
    }
    const centre: P3 = [cx / sides, cy / sides, cz / sides];
    if (mode === 'round') {
      const extra = Math.min(r.rx, r.rz) * 0.06 * dir;
      centre[0] += t[0] * extra;
      centre[1] += t[1] * extra;
      centre[2] += t[2] * extra;
    }
    for (let k = 0; k < sides; k++) {
      const j = (k + 1) % sides;
      if (end) emit(prev[k] as P3, prev[j] as P3, centre, st);
      else emit(prev[k] as P3, centre, prev[j] as P3, st);
    }
  };
  cap(0, opts.capStart ?? 'round', false);
  cap(m - 1, opts.capEnd ?? 'round', true);
}

// ── shell ──────────────────────────────────────────────────────────────────────────────────────────────────

export interface ShellOptions {
  /** Ellipsoid radii. */
  rx: number;
  ry: number;
  rz: number;
  /** Azimuth range in degrees around +Y (0 = +Z / front, 90 = +X). */
  az0: number;
  az1: number;
  /** Polar range in degrees from the +Y pole (0 = top, 90 = equator, 180 = bottom). */
  pol0: number;
  pol1: number;
  thickness?: number;
  segsAz?: number;
  segsPol?: number;
  /** Flare of the lower rim: radius multiplier at pol1 (1 = none) — skirts of helmets, bell shapes. */
  flare?: number;
}

/** Partial ellipsoid shell with thickness (outer face, inner face, rim). */
export function shell(out: Tris, o: ShellOptions): void {
  const na = Math.max(2, Math.round(o.segsAz ?? 8));
  const np = Math.max(2, Math.round(o.segsPol ?? 5));
  const th = o.thickness ?? 0.02;
  const full = Math.abs(o.az1 - o.az0) >= 359.9;
  const flare = o.flare ?? 1;
  const point = (ia: number, ip: number, inner: boolean): P3 => {
    const az = ((o.az0 + ((o.az1 - o.az0) * ia) / na) * Math.PI) / 180;
    const v = ip / np;
    const pol = ((o.pol0 + (o.pol1 - o.pol0) * v) * Math.PI) / 180;
    const f = 1 + (flare - 1) * v * v;
    const k = inner ? th : 0;
    const sx = Math.sin(pol) * Math.sin(az);
    const sy = Math.cos(pol);
    const sz = Math.sin(pol) * Math.cos(az);
    return [sx * (o.rx - k) * f, sy * (o.ry - k), sz * (o.rz - k) * f];
  };
  for (let ia = 0; ia < na; ia++) {
    for (let ip = 0; ip < np; ip++) {
      const a = point(ia, ip, false);
      const b = point(ia + 1, ip, false);
      const c = point(ia + 1, ip + 1, false);
      const d = point(ia, ip + 1, false);
      // outer: counter clockwise seen from outside
      pushTri(out, a, d, c);
      pushTri(out, a, c, b);
      if (th > 0) {
        const ai = point(ia, ip, true);
        const bi = point(ia + 1, ip, true);
        const ci = point(ia + 1, ip + 1, true);
        const di = point(ia, ip + 1, true);
        pushTri(out, ai, ci, di);
        pushTri(out, ai, bi, ci);
      }
    }
  }
  if (th <= 0) return;
  // rims
  for (let ia = 0; ia < na; ia++) {
    if (o.pol0 > 0.5) {
      const a = point(ia, 0, false);
      const b = point(ia + 1, 0, false);
      const ai = point(ia, 0, true);
      const bi = point(ia + 1, 0, true);
      pushTri(out, a, b, bi);
      pushTri(out, a, bi, ai);
    }
    if (o.pol1 < 179.5) {
      const a = point(ia, np, false);
      const b = point(ia + 1, np, false);
      const ai = point(ia, np, true);
      const bi = point(ia + 1, np, true);
      pushTri(out, a, bi, b);
      pushTri(out, a, ai, bi);
    }
  }
  if (!full) {
    for (let ip = 0; ip < np; ip++) {
      const a = point(0, ip, false);
      const d = point(0, ip + 1, false);
      const ai = point(0, ip, true);
      const di = point(0, ip + 1, true);
      pushTri(out, a, ai, di);
      pushTri(out, a, di, d);
      const b = point(na, ip, false);
      const c = point(na, ip + 1, false);
      const bi = point(na, ip, true);
      const ci = point(na, ip + 1, true);
      pushTri(out, b, ci, bi);
      pushTri(out, b, c, ci);
    }
  }
}

// ── cards ──────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * One folded, pointed card (4 triangles): leaves, fur tufts, feathers. Starts at `p`, runs along unit `dir`; `side`
 * is the unit width axis, `up` the direction the fold is raised to (side × dir must point along `up`).
 */
export function leafCard(out: Tris, p: readonly number[], dir: readonly number[], side: readonly number[], up: readonly number[], len: number, w: number): void {
  const at = (d: number, s: number, u: number): P3 => {
    const q: P3 = [0, 0, 0];
    for (let k = 0; k < 3; k++) q[k] = (p[k] as number) + (dir[k] as number) * d + (side[k] as number) * s + (up[k] as number) * u;
    return q;
  };
  const base = at(0, 0, 0);
  const tip = at(len, 0, -0.06 * len);
  const mid = at(len * 0.42, 0, 0.13 * len);
  const l = at(len * 0.4, -w, 0);
  const r = at(len * 0.4, w, 0);
  pushTri(out, base, r, mid);
  pushTri(out, r, tip, mid);
  pushTri(out, mid, tip, l);
  pushTri(out, base, mid, l);
}

// ── normals ────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Weighted vertex normals for a triangle soup: vertices at the same position share a normal with every face whose
 * own normal lies within `creaseDeg` (area × corner-angle weighted, so big flat faces stay flat next to bevels).
 * Returns one unit normal per vertex (9 numbers per triangle). creaseDeg <= 0 gives flat face normals.
 */
export function smoothNormals(tris: readonly number[], creaseDeg: number, curvature?: Float32Array): Float32Array {
  const triCount = tris.length / 9;
  const out = new Float32Array(triCount * 9);
  const fn = new Float32Array(triCount * 3);
  const area = new Float32Array(triCount);
  for (let t = 0; t < triCount; t++) {
    const o = t * 9;
    const ux = (tris[o + 3] as number) - (tris[o] as number);
    const uy = (tris[o + 4] as number) - (tris[o + 1] as number);
    const uz = (tris[o + 5] as number) - (tris[o + 2] as number);
    const vx = (tris[o + 6] as number) - (tris[o] as number);
    const vy = (tris[o + 7] as number) - (tris[o + 1] as number);
    const vz = (tris[o + 8] as number) - (tris[o + 2] as number);
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    area[t] = l * 0.5;
    if (l > 1e-20) {
      nx /= l;
      ny /= l;
      nz /= l;
    } else {
      nx = 0;
      ny = 1;
      nz = 0;
    }
    fn[t * 3] = nx;
    fn[t * 3 + 1] = ny;
    fn[t * 3 + 2] = nz;
  }
  if (creaseDeg <= 0) {
    for (let t = 0; t < triCount; t++) {
      for (let v = 0; v < 3; v++) {
        out[t * 9 + v * 3] = fn[t * 3] as number;
        out[t * 9 + v * 3 + 1] = fn[t * 3 + 1] as number;
        out[t * 9 + v * 3 + 2] = fn[t * 3 + 2] as number;
      }
    }
    return out;
  }
  // bounding size → weld tolerance
  let minX = Infinity;
  let maxX = -Infinity;
  for (let i = 0; i < tris.length; i += 3) {
    const x = tris[i] as number;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
  }
  const q = 1 / Math.max(1e-5, Math.min(2e-4, (maxX - minX) * 1e-4 + 1e-5));
  const buckets = new Map<string, number[]>();
  const keyOf = (i: number): string => Math.round((tris[i] as number) * q) + ',' + Math.round((tris[i + 1] as number) * q) + ',' + Math.round((tris[i + 2] as number) * q);
  const cornerAngle = (t: number, v: number): number => {
    const o = t * 9;
    const a = o + v * 3;
    const b = o + ((v + 1) % 3) * 3;
    const c = o + ((v + 2) % 3) * 3;
    const ux = (tris[b] as number) - (tris[a] as number);
    const uy = (tris[b + 1] as number) - (tris[a + 1] as number);
    const uz = (tris[b + 2] as number) - (tris[a + 2] as number);
    const vx = (tris[c] as number) - (tris[a] as number);
    const vy = (tris[c + 1] as number) - (tris[a + 1] as number);
    const vz = (tris[c + 2] as number) - (tris[a + 2] as number);
    const lu = Math.hypot(ux, uy, uz);
    const lv = Math.hypot(vx, vy, vz);
    if (lu < 1e-12 || lv < 1e-12) return 0;
    return Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy + uz * vz) / (lu * lv))));
  };
  const weight = new Float32Array(triCount * 3);
  for (let t = 0; t < triCount; t++) {
    for (let v = 0; v < 3; v++) {
      const k = keyOf(t * 9 + v * 3);
      let list = buckets.get(k);
      if (!list) {
        list = [];
        buckets.set(k, list);
      }
      list.push(t * 3 + v);
      weight[t * 3 + v] = (area[t] as number) * cornerAngle(t, v);
    }
  }
  const cosCrease = Math.cos((Math.min(179, creaseDeg) * Math.PI) / 180);
  if (curvature) {
    // signed curvature per welded vertex: > 0 in valleys (folds, gaps between plates), < 0 on ridges and edges
    for (const list of buckets.values()) {
      let nx = 0;
      let ny = 0;
      let nz = 0;
      let mx = 0;
      let my = 0;
      let mz = 0;
      let len = 0;
      let cnt = 0;
      const first = list[0] as number;
      const px = tris[first * 3] as number;
      const py = tris[first * 3 + 1] as number;
      const pz = tris[first * 3 + 2] as number;
      for (const corner of list) {
        const t = Math.floor(corner / 3);
        const w = (weight[corner] as number) + 1e-12;
        nx += (fn[t * 3] as number) * w;
        ny += (fn[t * 3 + 1] as number) * w;
        nz += (fn[t * 3 + 2] as number) * w;
        for (let k = 0; k < 3; k++) {
          const o = t * 9 + k * 3;
          const dx = (tris[o] as number) - px;
          const dy = (tris[o + 1] as number) - py;
          const dz = (tris[o + 2] as number) - pz;
          const d = Math.hypot(dx, dy, dz);
          if (d < 1e-7) continue;
          mx += dx;
          my += dy;
          mz += dz;
          len += d;
          cnt++;
        }
      }
      const nl = Math.hypot(nx, ny, nz);
      let c = 0;
      if (nl > 1e-12 && cnt > 0 && len > 1e-9) c = ((nx * mx + ny * my + nz * mz) / nl / cnt) / (len / cnt);
      for (const corner of list) curvature[corner] = c;
    }
  }
  for (const list of buckets.values()) {
    for (const corner of list) {
      const t = Math.floor(corner / 3);
      const nx0 = fn[t * 3] as number;
      const ny0 = fn[t * 3 + 1] as number;
      const nz0 = fn[t * 3 + 2] as number;
      let nx = 0;
      let ny = 0;
      let nz = 0;
      for (const other of list) {
        const ot = Math.floor(other / 3);
        const ox = fn[ot * 3] as number;
        const oy = fn[ot * 3 + 1] as number;
        const oz = fn[ot * 3 + 2] as number;
        if (ot !== t && nx0 * ox + ny0 * oy + nz0 * oz < cosCrease) continue;
        const w = (weight[other] as number) + 1e-12;
        nx += ox * w;
        ny += oy * w;
        nz += oz * w;
      }
      const l = Math.hypot(nx, ny, nz);
      const o = corner * 3;
      if (l > 1e-12) {
        out[o] = nx / l;
        out[o + 1] = ny / l;
        out[o + 2] = nz / l;
      } else {
        out[o] = nx0;
        out[o + 1] = ny0;
        out[o + 2] = nz0;
      }
    }
  }
  return out;
}
