/** Small parts every prop, wall and arena of the desert is put together from: drifts, gears, scrolls, books without titles. */
import { place } from '../../../models/compose';
import type { Vec3Tuple } from '../../../models/types';
import { at, sheet } from '../shared/build';
import { B, hash, seq, stone } from '../versunkenes_reich/stone';
import type { P } from '../versunkenes_reich/stone';
import { VW } from './palette';

export { B, hash, seq, stone };
export type { P };

// ── small parts ────────────────────────────────────────────────────────────────────────────────────────────

/** Drifted sand against something (radii rx / rz, height h): runs out flat at the rim, so no contour cuts it off. */
export function drift(x: number, z: number, rx: number, rz: number, h: number, seed: number, color: number = VW.sand): P {
  const n = 12;
  const rings: readonly (readonly [number, number])[] = [[1, 0], [0.8, 0.1], [0.56, 0.44], [0.3, 0.82], [0, 0.96]];
  const t: number[] = [];
  const p = (k: number, i: number): [number, number, number] => {
    const [r, y] = rings[k] as readonly [number, number];
    const a = (i / n) * Math.PI * 2;
    const w = 1 + (hash(seed * 31 + (i % n)) - 0.5) * 0.3;
    return [Math.sin(a) * r * w * rx * 1.25 + (1 - r) * rx * 0.16, y * h - 0.01, Math.cos(a) * r * w * rz * 1.25];
  };
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) {
    const [q0, q1, q2, q3] = [p(k, i), p(k, i + 1), p(k + 1, i + 1), p(k + 1, i)];
    t.push(...q0, ...q1, ...q2);
    if (k < rings.length - 2) t.push(...q0, ...q2, ...q3);
  }
  return { shape: 'tris', bone: B, tris: t, pos: [x, 0, z], color, mat: 'stone', smooth: 80 };
}

/** Gear wheel in the XZ plane: rim with cut teeth, spokes, hub. */
export function gear(r: number, teeth: number, h: number, pos: Vec3Tuple, rot: Vec3Tuple, o: { color?: number; spokes?: number } = {}): P[] {
  const color = o.color ?? VW.brass;
  const out: [number, number][] = [];
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const s = (Math.PI * 2) / teeth;
    for (const [k, q] of [[0.02, 0.86], [0.18, 1], [0.48, 1], [0.64, 0.86]] as const) out.push([Math.cos(a + s * k) * r * q, Math.sin(a + s * k) * r * q]);
  }
  const wheel: P[] = [
    { shape: 'torus', bone: B, r: r * 0.76, tube: h * 0.62, segs: Math.max(12, teeth), sides: 4, color, mat: 'metal', smooth: 20 },
    { shape: 'cyl', bone: B, r: r * 0.24, r2: r * 0.2, h: h * 2.2, sides: 8, color: VW.brassDark, mat: 'metal' },
  ];
  // teeth as one ring of wedges: cheaper than an extruded outline with a hole
  const t: number[] = [];
  const y = h * 0.5;
  for (let i = 0; i < out.length; i++) {
    const a = out[i] as [number, number];
    const b = out[(i + 1) % out.length] as [number, number];
    const ia: [number, number] = [(a[0] / Math.hypot(a[0], a[1])) * r * 0.7, (a[1] / Math.hypot(a[0], a[1])) * r * 0.7];
    const ib: [number, number] = [(b[0] / Math.hypot(b[0], b[1])) * r * 0.7, (b[1] / Math.hypot(b[0], b[1])) * r * 0.7];
    for (const s of [1, -1]) {
      const p = [ia, a, b, ib].map((q) => [q[0], y * s, q[1]]);
      const [p0, p1, p2, p3] = p as [number[], number[], number[], number[]];
      if (s > 0) t.push(...p0, ...p2, ...p1, ...p0, ...p3, ...p2);
      else t.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
    }
    t.push(a[0], y, a[1], b[0], y, b[1], b[0], -y, b[1], a[0], y, a[1], b[0], -y, b[1], a[0], -y, a[1]);
  }
  wheel.push({ shape: 'tris', bone: B, tris: t, color, mat: 'metal', smooth: 0 });
  const n = o.spokes ?? 5;
  for (let i = 0; i < n; i++) wheel.push({ shape: 'loft', bone: B, path: [[0, 0, 0, h * 0.6, h * 0.45], [Math.cos((i / n) * 6.283) * r * 0.74, 0, Math.sin((i / n) * 6.283) * r * 0.74, h * 0.42, h * 0.4]], sides: 4, subdiv: 0, capStart: 'none', capEnd: 'none', color, mat: 'metal' });
  return atRot(wheel, pos, rot);
}
export const atRot = (parts: P[], pos: Vec3Tuple, rot: Vec3Tuple, scale = 1): P[] => place(parts, { bone: B, pos, rot, scale });

/** Rolled scroll lying along X: two rods, paper between; `open` pulls a strip out of it. */
export function scroll(len: number, r: number, pos: Vec3Tuple, rot: Vec3Tuple, seed: number, open = 0): P[] {
  const c = hash(seed) < 0.5 ? VW.paper : hash(seed) < 0.8 ? VW.linen : VW.sandLight;
  const out: P[] = [
    { shape: 'cyl', bone: B, r, h: len, sides: 7, rot: [0, 0, 90], color: c, shade: 0.86 + hash(seed + 1) * 0.2, mat: 'cloth' },
    { shape: 'cyl', bone: B, r: r * 0.42, h: len * 1.24, sides: 5, rot: [0, 0, 90], color: hash(seed + 2) < 0.3 ? VW.gold : VW.woodDark, mat: 'wood' },
  ];
  if (hash(seed + 4) < 0.4) out.push({ shape: 'torus', bone: B, r: r * 1.06, tube: r * 0.16, segs: 7, sides: 3, rot: [0, 0, 90], color: VW.cloth, mat: 'cloth' });
  if (open > 0) out.push(sheet((u, v) => [(u - 0.5) * len * 0.94, -r + 0.02 + Math.sin(v * 5 + seed) * 0.03 * v + (v > 0.9 ? 0.04 : 0), r * 0.4 + v * open], 2, 5, c));
  return atRot(out, pos, rot);
}
/** Books that forgot their titles: a run along X with gaps and leaners. */
export function volumes(x0: number, x1: number, y: number, z: number, h: number, seed: number, fill = 0.7, d = 0.22): P[] {
  const cols = [VW.cloth, VW.stoneDark, VW.clothBlue, VW.brassDark, VW.linenDark, VW.woodLight];
  const out: P[] = [];
  let x = x0;
  let i = 0;
  while (x < x1 - 0.05) {
    const w = 0.05 + hash(seed + i * 3) * 0.06;
    if (hash(seed + i * 7 + 1) < fill) {
      const hh = h * (0.68 + hash(seed + i * 5) * 0.3);
      const lean = hash(seed + i * 11) < 0.16 ? (hash(seed + i) - 0.5) * 36 : 0;
      out.push({ shape: 'box', bone: B, size: [w * 0.92, hh, d * (0.85 + hash(seed + i * 13) * 0.2)], pos: [x + w / 2, y + hh / 2, z], rot: [0, 0, lean], color: cols[Math.floor(hash(seed + i * 17) * cols.length)] as number, shade: 0.9 + hash(seed + i * 19) * 0.3, mat: 'leather' });
      if (hash(seed + i * 23) < 0.3) out.push({ shape: 'box', bone: B, size: [w * 0.96, hh * 0.1, d * 1.02], pos: [x + w / 2, y + hh * 0.76, z + 0.004], rot: [0, 0, lean], color: VW.gold, mat: 'metal' });
    }
    x += w;
    i++;
  }
  return out;
}
/** Blank cartouche: a sunken oval frame with nothing in it. */
export const blank = (w: number, h: number, pos: Vec3Tuple, rot: Vec3Tuple, color: number = VW.stoneMid): P[] => [
  { shape: 'extrude', bone: B, outline: [[-w * 0.5, -h * 0.36], [-w * 0.36, -h * 0.5], [w * 0.36, -h * 0.5], [w * 0.5, -h * 0.36], [w * 0.5, h * 0.36], [w * 0.36, h * 0.5], [-w * 0.36, h * 0.5], [-w * 0.5, h * 0.36]], depth: 0.05, bevel: 0.012, pos, rot, color, mat: 'stone', smooth: 0 },
];
