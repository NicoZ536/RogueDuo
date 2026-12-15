/**
 * Authoring helpers for recipes: group transforms and small shape generators. Pure data in, pure data out.
 */
import type { PartDef, Vec3Tuple } from './types';

const DEG = Math.PI / 180;

function eulerToMatrix(rot: Vec3Tuple | undefined): number[] {
  const x = (rot ? rot[0] : 0) * DEG;
  const y = (rot ? rot[1] : 0) * DEG;
  const z = (rot ? rot[2] : 0) * DEG;
  const cx = Math.cos(x);
  const sx = Math.sin(x);
  const cy = Math.cos(y);
  const sy = Math.sin(y);
  const cz = Math.cos(z);
  const sz = Math.sin(z);
  // Rz · Ry · Rx (row-major)
  return [cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx, sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx, -sy, cy * sx, cy * cx];
}

function matrixToEuler(m: number[]): Vec3Tuple {
  const sy = Math.max(-1, Math.min(1, -(m[6] as number)));
  const y = Math.asin(sy);
  let x: number;
  let z: number;
  if (Math.abs(sy) < 0.99999) {
    x = Math.atan2(m[7] as number, m[8] as number);
    z = Math.atan2(m[3] as number, m[0] as number);
  } else {
    // gimbal lock: fold everything into x
    x = Math.atan2(-(m[5] as number), m[4] as number);
    z = 0;
  }
  return [x / DEG, y / DEG, z / DEG];
}

function mul(a: number[], b: number[]): number[] {
  const o: number[] = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o.push((a[r * 3] as number) * (b[c] as number) + (a[r * 3 + 1] as number) * (b[3 + c] as number) + (a[r * 3 + 2] as number) * (b[6 + c] as number));
  return o;
}

/**
 * Place a group of parts (authored in their own local space) onto a bone with a common offset, rotation and
 * uniform scale. Each part's own pos / rot is composed with the group transform.
 */
export function place(parts: readonly PartDef[], at: { bone: string; pos?: Vec3Tuple; rot?: Vec3Tuple; scale?: number; mirror?: boolean }): PartDef[] {
  const G = eulerToMatrix(at.rot);
  const gs = at.scale ?? 1;
  const gp = at.pos ?? [0, 0, 0];
  return parts.map((p) => {
    const lp = p.pos ?? [0, 0, 0];
    const pos: Vec3Tuple = [
      gp[0] + ((G[0] as number) * lp[0] + (G[1] as number) * lp[1] + (G[2] as number) * lp[2]) * gs,
      gp[1] + ((G[3] as number) * lp[0] + (G[4] as number) * lp[1] + (G[5] as number) * lp[2]) * gs,
      gp[2] + ((G[6] as number) * lp[0] + (G[7] as number) * lp[1] + (G[8] as number) * lp[2]) * gs,
    ];
    const rot = matrixToEuler(mul(G, eulerToMatrix(p.rot)));
    const ps = p.scale;
    const scale: number | Vec3Tuple = ps === undefined ? gs : typeof ps === 'number' ? ps * gs : [ps[0] * gs, ps[1] * gs, ps[2] * gs];
    const out = { ...p, bone: at.bone, pos, rot, scale } as PartDef;
    if (at.mirror) out.mirror = true;
    return out;
  });
}

/** Repeat a part `n` times around the Y axis of its bone (crowns of thorns, collars, petals). */
export function radial(part: PartDef, n: number, radius: number, opts?: { y?: number; startDeg?: number; arcDeg?: number; tiltDeg?: number }): PartDef[] {
  const out: PartDef[] = [];
  const arc = opts?.arcDeg ?? 360;
  const start = opts?.startDeg ?? 0;
  const base = part.pos ?? [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const a = start + (arc >= 360 ? (i / n) * arc : n > 1 ? (i / (n - 1)) * arc : 0);
    const rad = a * DEG;
    // angle 0 = +Z (front), positive towards +X (left)
    const dx = Math.sin(rad) * radius;
    const dz = Math.cos(rad) * radius;
    const R = mul(eulerToMatrix([0, a, 0]), mul(eulerToMatrix([opts?.tiltDeg ?? 0, 0, 0]), eulerToMatrix(part.rot)));
    out.push({ ...part, pos: [base[0] + dx, base[1] + (opts?.y ?? 0), base[2] + dz], rot: matrixToEuler(R) } as PartDef);
  }
  return out;
}

/** Symmetric blade outline (tip up, base at y = 0): [halfWidthBase, halfWidthMid, length, tipLength]. */
export function bladeOutline(halfBase: number, halfMid: number, length: number, tip: number): [number, number][] {
  return [
    [-halfBase, 0],
    [halfBase, 0],
    [halfMid, length - tip],
    [0, length],
    [-halfMid, length - tip],
  ];
}

/** Pointed leaf / feather outline along +Y. */
export function leafOutline(halfWidth: number, length: number): [number, number][] {
  return [
    [0, 0],
    [halfWidth * 0.8, length * 0.25],
    [halfWidth, length * 0.55],
    [halfWidth * 0.45, length * 0.86],
    [0, length],
    [-halfWidth * 0.45, length * 0.86],
    [-halfWidth, length * 0.55],
    [-halfWidth * 0.8, length * 0.25],
  ];
}
