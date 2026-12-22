/**
 * Anatomy helpers for recipes in the "Kupferstich" look: continuous, tapering body forms instead of boxes.
 * Every helper returns plain PartDefs (lofts bound ring-by-ring to the limb's bones), so recipes stay pure data.
 *
 * Conventions: limbs hang along −Y from their first bone; all radii in metres; `mirror` copies to the other side.
 */
import { leafCard } from './sculpt';
import type { ColorRef, PartDef, SurfaceKind, Vec3Tuple } from './types';

type Station = [number, number, number, number, number?, number?];

interface Look {
  color?: ColorRef;
  mat?: SurfaceKind;
  shade?: number;
  sides?: number;
  /** Super-ellipse exponent of the cross-section (2 = round, 3+ = plated / boxy). */
  power?: number;
  /** Extra rings per span (default 0 for limbs: the joints carry the form). */
  subdiv?: number;
}

/**
 * One continuous arm from shoulder to wrist (bones upperarm_L → forearm_L, mirrored). `r` = radii at shoulder,
 * biceps, elbow, forearm, wrist; `upper` / `fore` = bone lengths of the rig.
 */
export function arm(upper: number, fore: number, r: [number, number, number, number, number], look: Look = {}): PartDef {
  const path: Station[] = [
    [0, 0.03, 0, r[0] * 0.9],
    [0, -upper * 0.35, 0, r[1]],
    [0, -upper + 0.035, 0, r[2]],
    [0, -upper - 0.035, 0, r[2] * 1.02],
    [0, -upper - fore * 0.38, 0, r[3]],
    [0, -upper - fore + 0.01, 0, r[4]],
  ];
  return {
    shape: 'loft',
    bone: 'upperarm_L',
    path,
    bones: ['upperarm_L', 'upperarm_L', 'upperarm_L', 'forearm_L', 'forearm_L', 'forearm_L'],
    sides: look.sides ?? 8,
    subdiv: look.subdiv ?? 0,
    power: look.power ?? 2,
    capEnd: 'flat',
    color: look.color ?? 'base',
    mat: look.mat,
    shade: look.shade,
    mirror: true,
  };
}

/**
 * One continuous leg from hip to ankle (bones thigh_L → shin_L, mirrored). `r` = radii at hip, mid thigh, knee,
 * calf, ankle. `fwd` pushes the knee forward a little (a relaxed, weighted stance instead of a straight peg).
 */
export function leg(thigh: number, shin: number, r: [number, number, number, number, number], look: Look & { fwd?: number } = {}): PartDef {
  const f = look.fwd ?? 0.015;
  const path: Station[] = [
    [0, 0.04, 0, r[0]],
    [0, -thigh * 0.4, f * 0.6, r[1]],
    [0, -thigh + 0.04, f, r[2]],
    [0, -thigh - 0.04, f, r[2] * 1.02],
    [0, -thigh - shin * 0.35, -f * 0.4, r[3]],
    [0, -thigh - shin + 0.03, 0, r[4]],
  ];
  return {
    shape: 'loft',
    bone: 'thigh_L',
    path,
    bones: ['thigh_L', 'thigh_L', 'thigh_L', 'shin_L', 'shin_L', 'shin_L'],
    sides: look.sides ?? 8,
    subdiv: look.subdiv ?? 0,
    power: look.power ?? 2,
    capEnd: 'flat',
    color: look.color ?? 'base',
    mat: look.mat,
    shade: look.shade,
    mirror: true,
  };
}

/** Boot / sabaton on foot_L (mirrored): heel, instep, toe. `len` = sole length, `w` = half width, `h` = instep height. */
export function boot(len: number, w: number, h: number, look: Look = {}): PartDef {
  const path: Station[] = [
    [0, h * 0.55, -len * 0.3, w * 0.8, h * 0.9],
    [0, h * 0.42, -len * 0.05, w, h],
    [0, h * 0.1, len * 0.32, w * 1.05, h * 0.62],
    [0, -h * 0.1, len * 0.62, w * 0.8, h * 0.4],
  ];
  return {
    shape: 'loft',
    bone: 'foot_L',
    path,
    side: [1, 0, 0],
    sides: look.sides ?? 7,
    subdiv: look.subdiv ?? 0,
    power: look.power ?? 2.4,
    color: look.color ?? 'dark',
    mat: look.mat,
    shade: look.shade,
    mirror: true,
  };
}

/**
 * A curved, tapering horn / antler tine / claw as a loft through the given centre line. `r0` = base radius;
 * the tip closes to a point. Points are relative to `bone`.
 */
export function tine(bone: string, points: [number, number, number][], r0: number, look: Look & { mirror?: boolean; tip?: number } = {}): PartDef {
  const n = points.length;
  const path: Station[] = points.map((p, i) => {
    const t = n > 1 ? i / (n - 1) : 0;
    const r = r0 * (1 - t) ** 0.8 + (look.tip ?? 0.004) * t;
    return [p[0], p[1], p[2], r];
  });
  return {
    shape: 'loft',
    bone,
    path,
    sides: look.sides ?? 6,
    subdiv: look.subdiv ?? 1,
    capStart: 'flat',
    capEnd: 'flat',
    color: look.color ?? 'bone',
    mat: look.mat ?? 'bone',
    shade: look.shade,
    mirror: look.mirror,
  };
}

/** Torso as one loft over hips → spine → chest. Stations are relative to the hips bone; `bones` per station. */
export function torso(stations: Station[], bones: string[], look: Look = {}): PartDef {
  return {
    shape: 'loft',
    bone: 'hips',
    path: stations,
    bones,
    sides: look.sides ?? 10,
    subdiv: look.subdiv ?? 0,
    power: look.power ?? 2.5,
    capStart: 'round',
    capEnd: 'round',
    color: look.color ?? 'base',
    mat: look.mat,
    shade: look.shade,
  };
}

export interface TuftRow {
  /** Height offset and radius multiplier of the row. */
  y: number;
  k?: number;
  n: number;
  len: number;
  /** Degrees the tufts hang below the horizontal (90 = straight down, negative = stand up). */
  droop: number;
  /** Tuft half width as a fraction of its length (default 0.3). */
  w?: number;
}

/**
 * Rows of overlapping pointed cards around an oval: fur mantles, manes, leaf collars, feather skirts. Shaded like
 * the volume they cover (normals follow the oval), each tuft with its own brightness, so the ink contour runs along
 * a lively, jagged edge. `arc` limits the ring to a sector (degrees, 0 = front).
 */
export function tufts(bone: string, c: Vec3Tuple, rx: number, rz: number, rows: readonly TuftRow[], look: Look & { seed?: number; arc?: [number, number]; vary?: number } = {}): PartDef {
  const tris: number[] = [];
  const normals: number[] = [];
  const tint: number[] = [];
  let s = (look.seed ?? 1) * 9301 + 49297;
  const rnd = (): number => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  const [a0, a1] = look.arc ?? [0, 360];
  const full = a1 - a0 >= 359;
  const vary = look.vary ?? 0.35;
  rows.forEach((row, ri) => {
    const k = row.k ?? 1;
    for (let i = 0; i < row.n; i++) {
      const u = full ? (i + (ri % 2) * 0.5) / row.n : row.n > 1 ? i / (row.n - 1) : 0.5;
      const a = ((a0 + (a1 - a0) * u + (rnd() - 0.5) * 6) * Math.PI) / 180;
      const o: Vec3Tuple = [Math.sin(a), 0, Math.cos(a)];
      const p = [c[0] + (o[0] as number) * rx * k, c[1] + row.y, c[2] + (o[2] as number) * rz * k];
      const dr = ((row.droop + (rnd() - 0.5) * 14) * Math.PI) / 180;
      const swing = (rnd() - 0.5) * 0.35;
      const d = [(o[0] as number) * Math.cos(dr) + (o[2] as number) * swing, -Math.sin(dr), (o[2] as number) * Math.cos(dr) - (o[0] as number) * swing];
      const dl = Math.hypot(d[0] as number, d[1] as number, d[2] as number) || 1;
      for (let q = 0; q < 3; q++) d[q] = (d[q] as number) / dl;
      const up = [(o[0] as number) * Math.sin(dr), Math.cos(dr), (o[2] as number) * Math.sin(dr)];
      const side = [(d[1] as number) * (up[2] as number) - (d[2] as number) * (up[1] as number), (d[2] as number) * (up[0] as number) - (d[0] as number) * (up[2] as number), (d[0] as number) * (up[1] as number) - (d[1] as number) * (up[0] as number)];
      const len = row.len * (0.8 + rnd() * 0.4);
      const before = tris.length / 9;
      leafCard(tris, p, d, side.map((v) => v), up, len, len * (row.w ?? 0.3));
      const f = 1 - vary / 2 + rnd() * vary;
      const n = [(o[0] as number) * 0.7 + (up[0] as number) * 0.3, 0.45 + (up[1] as number) * 0.4, (o[2] as number) * 0.7 + (up[2] as number) * 0.3];
      const nl = Math.hypot(n[0] as number, n[1] as number, n[2] as number);
      for (let q = before; q < tris.length / 9; q++) {
        tint.push(f * (q % 2 === 0 ? 1.05 : 0.93));
        for (let v = 0; v < 3; v++) normals.push((n[0] as number) / nl, (n[1] as number) / nl, (n[2] as number) / nl);
      }
    }
  });
  return { shape: 'tris', bone, tris, normals, tint, color: look.color ?? 'secondary', mat: look.mat ?? 'fur', shade: look.shade };
}

/** Points of a circular arc in the XY plane (extrude outlines): centre, radius, start / end angle in degrees. */
export function arcPoints(cx: number, cy: number, r: number, a0: number, a1: number, n: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return out;
}
