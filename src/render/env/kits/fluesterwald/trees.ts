/**
 * The woods of the Flüsterwald: ancients with faces, one tree habit per theme, dead trees, the Herzbaum of the boss
 * arena, root arches, stumps and logs. Trunks come from growth.ts; crowns are dark hearts with sprigs of leaves.
 */
import { tine } from '../../../models/anatomy';
import type { PartDef } from '../../../models/types';
import { crownParts, grassParts, hash, push, seq, trunkFace, trunkParts, trunkSurface } from './growth';
import type { Tri, TrunkSpec } from './growth';
import { FW, TONES } from './palette';
import type { Tones } from './palette';

const B = 'root';
type V3 = [number, number, number];

export const branch = (from: V3, az: number, len: number, rise: number, r: number, color: number, sides = 6): PartDef => {
  const s = Math.sin(az);
  const c = Math.cos(az);
  return { ...tine(B, [[0, 0, 0], [s * len * 0.35, rise * 0.25, c * len * 0.35], [s * len * 0.75 + c * len * 0.1, rise * 0.7, c * len * 0.75 - s * len * 0.1], [s * len, rise, c * len]], r, { color, mat: 'wood', sides, subdiv: 1, tip: r * 0.2 }), pos: from };
};

/** Shelf fungi climbing a trunk of radius r around angle a. */
function shelves(r: number, a0: number, y0: number, n: number): PartDef[] {
  const out: PartDef[] = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + i * 0.17;
    const y = y0 + i * 0.36;
    const k = 1 - i * 0.12;
    const p: V3 = [Math.sin(a) * (r - i * 0.05), y, Math.cos(a) * (r - i * 0.05)];
    out.push({ shape: 'shell', bone: B, r: [0.24 * k, 0.07, 0.2 * k], az: [0, 360], pol: [0, 100], thickness: 0, segs: [9, 2], pos: p, color: 0x4c7c7c, mat: 'skin' });
    out.push({ shape: 'lathe', bone: B, profile: [[0.2 * k, -0.02], [0.236 * k, 0.004]], sides: 11, squash: [1, 0.84], pos: [p[0], y - 0.004, p[2]], color: FW.cyan, emissive: 1 });
  }
  return out;
}

/** The ancients: massive buttressed trunks that carry the scene; their crowns stay above the camera frustum. */
export const giant = (tones: Tones) => (v: number): PartDef[] => {
  const t: TrunkSpec = { seed: v * 13 + 5, r: 0.92, h: 6.4, lobes: 6 + (v % 2), sides: 26, rings: 11, rootLen: 3.0, lean: [(hash(v + 3) - 0.5) * 1.6, -0.5] };
  const lean = t.lean as [number, number];
  const parts = trunkParts(t, tones.bark);
  for (let i = 0; i < 4; i++) parts.push(branch([lean[0] * 0.55, 3.9 + i * 0.55, -0.2], i * 1.7 + hash(v + i) * 0.8, 1.8 + hash(v + 9 + i), 1.2, 0.24 - i * 0.03, tones.bark));
  // only every second one is awake: a face is a discovery, not a pattern
  if (v % 3 !== 2) parts.push(...trunkFace(t, 1.45, FW.cyan, 0x17121c, tones.bark));
  parts.push(...shelves(1.06, 1.0 + hash(v + 60) * 0.5, 0.75, 4));
  return parts;
};

export type Habit = 'round' | 'tiered' | 'willow';

/** Forest tree: slim forked trunk and a layered crown; the habit differs per wood. */
export const tree = (tones: Tones, habit: Habit = 'round') => (v: number): PartDef[] => {
  const h = (habit === 'willow' ? 3.6 : habit === 'tiered' ? 5.0 : 4.3) + hash(v + 2) * 1.2;
  const lean: [number, number] = [(hash(v + 5) - 0.5) * (habit === 'willow' ? 1.8 : 1.0), (hash(v + 6) - 0.5) * 0.5];
  const t: TrunkSpec = { seed: v * 7 + 3, r: 0.34 + hash(v) * 0.12, h, lobes: 4 + (v % 2), sides: 14, rings: 8, rootLen: 2.6, lean };
  const parts = trunkParts(t, tones.bark);
  for (let i = 0; i < 2; i++) parts.push(branch([lean[0] * 0.5, h * (0.55 + i * 0.14), lean[1] * 0.5], hash(v + 20 + i) * 6.28, 1.2, 0.9, 0.12, tones.bark, 5));
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + hash(v + 31) * 6;
    const top = i === 0;
    const ring = top ? 0 : 1.0 + hash(v + 40 + i) * 0.35;
    const r = top ? 1.25 : 0.85 + hash(v + 50 + i) * 0.3;
    const tier = habit === 'tiered' ? -0.5 - i * 0.34 : (hash(v + 60 + i) - 0.4) * 0.8;
    const flat = habit === 'tiered' ? 0.42 : habit === 'willow' ? 0.8 : 0.66;
    parts.push(
      ...crownParts(
        { seed: v * 17 + i, c: [lean[0] + Math.cos(a) * ring, h + (top ? 0.5 : tier), lean[1] + Math.sin(a) * ring], r: [r, r * flat, r], leaves: top ? 72 : 39, size: habit === 'willow' ? 0.44 : 0.46, droop: habit === 'willow' ? 0.8 : 0 },
        tones.leaf[i % 3] as number,
        tones.core,
      ),
    );
  }
  return parts;
};

export const deadTree = (bark: number, moss = 0) => (v: number): PartDef[] => {
  const h = 3.4;
  const lean: [number, number] = [(hash(v) - 0.5) * 1.2, (hash(v + 1) - 0.5) * 0.6];
  const t: TrunkSpec = { seed: v * 19 + 2, r: 0.36, h, lobes: 4, sides: 14, rings: 8, rootLen: 2.8, lean };
  const parts = trunkParts(t, bark, 1.1);
  for (let i = 0; i < 5; i++) {
    const u = 0.45 + i * 0.13;
    const az = i * 2.1 + hash(v + i) * 1.2;
    const len = 1.5 - i * 0.12;
    const rise = 0.9 + hash(v + 8 + i) * 0.7;
    const from: V3 = [lean[0] * u * u, h * u, lean[1] * u * u];
    parts.push(branch(from, az, len, rise, 0.13 - i * 0.012, bark));
    // a fork near the end of every limb: the claw silhouette
    parts.push(branch([from[0] + Math.sin(az) * len * 0.7, from[1] + rise * 0.62, from[2] + Math.cos(az) * len * 0.7], az + (i % 2 === 0 ? 0.9 : -0.9), 0.62, 0.42, 0.05, bark, 4));
    // beard moss hangs from the limbs
    if (moss && i < 4) parts.push(...beard([from[0] + Math.sin(az) * len * 0.5, from[1] + rise * 0.42, from[2] + Math.cos(az) * len * 0.5], az, 0.75, 0.7 + hash(v + i * 3) * 0.6, moss, v * 5 + i));
  }
  return parts;
};

/** A ragged curtain of hanging moss, `w` metres along azimuth `az`, up to `len` metres long. */
export function beard(p: V3, az: number, w: number, len: number, color: number, seed: number): PartDef[] {
  const rnd = seq(seed + 1700);
  const tris: Tri = [];
  const tint: number[] = [];
  const normals: number[] = [];
  const s = Math.sin(az);
  const c = Math.cos(az);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const o = ((i + 0.5) / n - 0.5) * w;
    const l = len * (0.5 + rnd() * 0.6);
    const hw = (w / n) * 0.85;
    const x = p[0] + s * o;
    const z = p[2] + c * o;
    const tip = [x + (rnd() - 0.5) * 0.12, p[1] - l, z + (rnd() - 0.5) * 0.12];
    for (const f of [1, -1]) {
      push(tris, [x - s * hw * f, p[1] + 0.04, z - c * hw * f], [x + s * hw * f, p[1] + 0.04, z + c * hw * f], tip);
      tint.push((0.75 + rnd() * 0.5) * (f > 0 ? 1 : 0.8));
      for (let k = 0; k < 3; k++) normals.push(c * 0.6 * f, 0.5, -s * 0.6 * f);
    }
  }
  return [{ shape: 'tris', bone: B, tris, tint, normals, color, mat: 'foliage' }];
}

export const bush = (tones: Tones) => (v: number): PartDef[] => [
  ...crownParts({ seed: v + 401, c: [0, 0.3, 0], r: [0.56, 0.42, 0.5], leaves: 34, size: 0.27 }, tones.leaf[1], tones.core),
  ...crownParts({ seed: v + 431, c: [0.42, 0.2, 0.2], r: [0.36, 0.28, 0.34], leaves: 18, size: 0.22 }, tones.leaf[v % 2 === 0 ? 0 : 2], tones.core),
  ...crownParts({ seed: v + 461, c: [-0.36, 0.18, 0.12], r: [0.32, 0.25, 0.3], leaves: 15, size: 0.21 }, tones.leaf[2], tones.core),
];

/** Crown without a trunk: the roof of the wood behind the first row, and dark leaves close to the camera. */
export const canopy = (tones: Tones) => (v: number): PartDef[] => [
  ...crownParts({ seed: v * 9 + 1, c: [0, 0.4, 0], r: [1.5, 0.85, 1.4], leaves: 122, size: 0.5 }, tones.leaf[v % 3] as number, tones.core),
  ...crownParts({ seed: v * 9 + 5, c: [1.15, 0.1, 0.5], r: [0.9, 0.55, 0.85], leaves: 46, size: 0.44 }, tones.leaf[(v + 1) % 3] as number, tones.core),
];

/** A felled ancient: buttressed foot, splintered rim, growth rings as shallow steps, a rotten heart. */
export const stump = (v: number): PartDef[] => {
  const t: TrunkSpec = { seed: 71 + v * 5, r: 0.4, h: 0.55, lobes: 5 + (v % 2), sides: 20, rings: 4, rootLen: 2.0, lean: [0, 0] };
  const surf = trunkSurface(t);
  const n = 20;
  const rim = Array.from({ length: n }, (_, i) => surf.point((i / n) * 6.283, 0.55));
  // the break: one side is torn high, the saw cut lies lower
  const high = (i: number): number => {
    const d = Math.abs((((i / n) * 6.283 - 2.4 - v) % 6.283) + 0);
    const near = Math.max(0, 1 - Math.min(d, 6.283 - d) / 1.25);
    return near * (0.1 + 0.2 * hash(i * 7 + v)) + (i % 2) * 0.02;
  };
  const tris: Tri = [];
  const tint: number[] = [];
  const steps = [1, 0.8, 0.66, 0.5, 0.35, 0.16];
  const at = (i: number, k: number): V3 => {
    const p = rim[i % n] as V3;
    const f = steps[k] as number;
    const wob = k > 0 ? 1 + (hash(i * 3 + k * 40 + v) - 0.5) * 0.05 : 1;
    const y = k === 0 ? 0.55 + high(i % n) : 0.545 + high(i % n) * 0.25 * (k === 1 ? 1 : 0) - (k === 5 ? 0.12 : k * 0.006);
    return [p[0] * f * wob, y, p[2] * f * wob];
  };
  for (let k = 0; k < 5; k++) for (let i = 0; i < n; i++) {
    push(tris, at(i, k), at(i + 1, k), at(i + 1, k + 1));
    push(tris, at(i, k), at(i + 1, k + 1), at(i, k + 1));
    // rings: early wood / late wood, darkening into the rot; radial cracks
    const crack = hash(i * 13 + v) < 0.14 ? 0.55 : 1;
    const f = (k % 2 === 0 ? 1.08 : 0.78) * (k === 4 ? 0.4 : 1) * crack * (0.93 + hash(i + k * 9) * 0.14);
    tint.push(f, f * 0.96);
  }
  for (let i = 0; i < n; i++) {
    push(tris, at(i, 5), at(i + 1, 5), [0, 0.4, 0]);
    tint.push(0.16);
    // torn bark standing above the cut
    const o = rim[i] as V3;
    const o2 = rim[(i + 1) % n] as V3;
    const a = at(i, 0);
    const b = at(i + 1, 0);
    push(tris, [o[0] * 1.02, 0.5, o[2] * 1.02], [o2[0] * 1.02, 0.5, o2[2] * 1.02], [b[0] * 1.02, b[1], b[2] * 1.02]);
    push(tris, [o[0] * 1.02, 0.5, o[2] * 1.02], [b[0] * 1.02, b[1], b[2] * 1.02], [a[0] * 1.02, a[1], a[2] * 1.02]);
    tint.push(0.62, 0.6);
  }
  return [
    ...trunkParts(t, FW.bark, 0.68).map((p): PartDef => ({ ...p, mat: 'wood' })),
    { shape: 'tris', bone: B, tris, tint, color: 0xa88e68, mat: 'wood', smooth: 24 },
    ...shelves(0.47, 2.2 + v, 0.16, 3).map((p): PartDef => ({ ...p, scale: 0.6 })),
    ...grassParts(12 + v, [FW.leaf], 8, 0.7, 0.3),
  ];
};

/** Fallen trunk: bark tube with a splintered end, broken limbs, moss saddle, shelf fungi. */
export const log = (v: number): PartDef[] => {
  const spl: PartDef[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283 + hash(v + i);
    spl.push({ shape: 'cone', bone: B, r: 0.07, h: 0.2 + hash(v + i * 3) * 0.22, sides: 4, pos: [0.92, 0.23 + Math.cos(a) * 0.14, Math.sin(a) * 0.14], rot: [0, 0, -90], color: 0x9c8260, mat: 'wood', smooth: 0 });
  }
  return [
    { shape: 'loft', bone: B, path: [[-0.98, 0.22, 0.02, 0.27], [-0.6, 0.24, 0.05, 0.24], [0, 0.25, 0.0, 0.235], [0.5, 0.24, -0.03, 0.22], [0.95, 0.22, 0.02, 0.19]], sides: 11, capStart: 'flat', capEnd: 'flat', noise: [0.045, 4, 2 + v], color: FW.bark, mat: 'bark' },
    { shape: 'lathe', bone: B, profile: [[0.02, 0.01], [0.1, 0.012], [0.11, 0.0], [0.19, 0.004], [0.2, -0.01]], sides: 12, pos: [-0.985, 0.22, 0.02], rot: [0, 0, 90], color: 0xa88e68, mat: 'wood', smooth: 20 },
    ...spl,
    branch([0.15, 0.4, 0], 0.5, 0.34, 0.42, 0.065, FW.barkDark, 5),
    branch([-0.45, 0.4, 0.05], 3.6, 0.26, 0.3, 0.05, FW.barkDark, 5),
    { shape: 'shell', bone: B, r: [0.52, 0.12, 0.23], az: [0, 360], pol: [0, 88], thickness: 0, segs: [9, 2], pos: [-0.3, 0.4, 0], noise: [0.05, 4, 6 + v], color: FW.moss, mat: 'foliage' },
    ...grassParts(v + 77, [FW.leaf], 7, 0.8, 0.26),
  ];
};

/** One arm of a root: rises out of the ground at `a`, dives back at `b`, `h` metres high in between. */
export function rootBow(a: V3, b: V3, h: number, r: number, color: number, seed: number): PartDef {
  const rnd = seq(seed + 2100);
  const path: [number, number, number, number, number?][] = [];
  const n = 7;
  const dx = b[0] - a[0];
  const dz = b[2] - a[2];
  const l = Math.hypot(dx, dz) || 1;
  const w1 = rnd() * 6.28;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const k = Math.sin(u * Math.PI);
    const off = Math.sin(u * 7 + w1) * 0.16 * k + (rnd() - 0.5) * 0.14 * k;
    path.push([a[0] + dx * u - (dz / l) * off, a[1] + (b[1] - a[1]) * u + Math.pow(k, 0.72) * h + (rnd() - 0.5) * 0.1 * h * k - 0.15, a[2] + dz * u + (dx / l) * off, r * (1.1 - 0.42 * k + (i === 0 || i === n ? 0.35 : 0)), r * (0.92 - 0.3 * k + (i === 0 || i === n ? 0.3 : 0))]);
  }
  return { shape: 'loft', bone: B, path, sides: 7, subdiv: 1, capStart: 'none', capEnd: 'none', color, mat: 'bark', noise: [0.05 * r * 4, 1.6, seed % 40] };
}

/** Two old roots leaning over a path like a gate (span 6 m along X, walkable below). */
export const rootArch = (tones: Tones) => (v: number): PartDef[] => {
  const out: PartDef[] = [
    rootBow([-3.1, 0, 0.1], [3.0, 0, -0.25], 3.5 + hash(v) * 0.5, 0.34, tones.bark, v * 3 + 1),
    rootBow([-3.4, 0, -0.5], [2.6, 0, 0.5], 2.9 + hash(v + 1) * 0.5, 0.2, tones.bark, v * 3 + 2),
    rootBow([-2.5, 0, 0.6], [3.5, 0, 0.1], 4.0, 0.13, tones.bark, v * 3 + 3),
  ];
  for (let i = 0; i < 5; i++) {
    const x = -2.0 + i * 0.95 + (hash(v * 9 + i) - 0.5) * 0.4;
    const y = 3.35 * Math.pow(Math.sin(((x + 3.1) / 6.1) * Math.PI), 0.72) - 0.05;
    out.push(...beard([x, y, -0.05 + (i % 2) * 0.12], 1.57, 0.8, 0.5 + hash(v + i * 7) * 0.75, i % 2 === 0 ? tones.moss : tones.leaf[1], v * 11 + i));
  }
  return out;
};

/**
 * The Herzbaum: the oldest tree of the wood, wide as a tower. Asleep; the caught sun burns behind the crack in its
 * chest. Real size (use scale 1), faces +Z.
 */
export const heartTree = (): PartDef[] => {
  const t: TrunkSpec = { seed: 407, r: 2.35, h: 12.5, lobes: 9, sides: 44, rings: 14, rootLen: 3.1, lean: [0.9, -1.2] };
  const bark = 0x7a6654;
  const surf = trunkSurface(t);
  const parts = trunkParts(t, bark);
  // second generation of roots, thinner, snaking between the buttresses
  const rnd = seq(733);
  for (let i = 0; i < 9; i++) {
    const a = surf.lobeAngle(i) + 0.36;
    const s = Math.sin(a);
    const c = Math.cos(a);
    const r0 = 2.6;
    const l = 3.4 + rnd() * 2.6;
    parts.push(rootBow([s * r0, 0.5, c * r0], [s * (r0 + l) + c * 0.9, 0, c * (r0 + l) - s * 0.9], 0.35 + rnd() * 0.5, 0.2 + rnd() * 0.1, bark, 40 + i));
  }
  // limbs, each as thick as a tree
  for (let i = 0; i < 6; i++) parts.push(branch([0.5, 6.4 + i * 0.8, -0.6], i * 1.13 + 0.4, 5.2 - i * 0.3, 2.6, 0.62 - i * 0.06, bark, 8));
  // the heart: a tall torn crack, rimmed by curling bark, gold light deep inside
  const y = 2.7;
  const p = surf.point(0, y, -0.12);
  const z = p[2];
  const crack: [number, number][] = [[-0.06, -1.5], [0.16, -1.05], [0.12, -0.5], [0.42, -0.1], [0.3, 0.45], [0.46, 0.85], [0.12, 1.75], [-0.14, 1.05], [-0.42, 0.7], [-0.26, 0.2], [-0.4, -0.35], [-0.14, -0.8]];
  parts.push(
    { shape: 'extrude', bone: B, outline: crack.map(([a, b]) => [a * 1.5, b * 1.14] as [number, number]), depth: 0.34, pos: [p[0], y, z], rot: [-3, 0, 0], color: 0x1b1317, mat: 'wood', smooth: 0 },
    { shape: 'extrude', bone: B, outline: crack, depth: 0.4, pos: [p[0], y, z + 0.03], rot: [-3, 0, 0], color: 0xffa53a, emissive: 0.75, smooth: 0 },
    { shape: 'extrude', bone: B, outline: crack.map(([a, b]) => [a * 0.45, b * 0.7] as [number, number]), depth: 0.44, pos: [p[0], y, z + 0.05], rot: [-3, 0, 0], color: 0xffe0a0, emissive: 1, smooth: 0 },
  );
  for (const s of [-1, 1]) parts.push({ shape: 'loft', bone: B, path: [[p[0] + s * 0.2, y - 1.9, z + 0.2, 0.16], [p[0] + s * 0.62, y - 0.7, z + 0.22, 0.24], [p[0] + s * 0.78, y + 0.4, z + 0.12, 0.26], [p[0] + s * 0.5, y + 1.6, z + 0.0, 0.2], [p[0] + s * 0.05, y + 2.5, z - 0.1, 0.1]], sides: 7, subdiv: 1, color: bark, shade: 1.12, mat: 'bark' });
  // closed eyes above it: two heavy lids of bark, asleep
  for (const s of [-1, 1]) {
    const e = surf.point(s * 0.42, y + 2.9, 0);
    parts.push({ shape: 'loft', bone: B, path: [[e[0] - 0.62, e[1] + 0.1 * s + 0.1, e[2] - 0.1, 0.07], [e[0], e[1] - 0.14, e[2] + 0.14, 0.17], [e[0] + 0.62, e[1] - 0.1 * s + 0.1, e[2] - 0.1, 0.07]], sides: 6, subdiv: 2, color: bark, shade: 1.2, mat: 'wood' });
  }
  parts.push(...shelves(3.5, -1.0, 0.9, 5), ...shelves(3.4, 0.85, 1.2, 4));
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + 0.3;
    parts.push(...beard([0.5 + Math.sin(a) * 3.1, 7.6 + (i % 3) * 0.7, Math.cos(a) * 3.1 - 0.8], a, 1.8, 2.6, i % 2 === 0 ? FW.moss : TONES.clearing.leaf[2], 900 + i));
  }
  return parts;
};

/** Living frame of a way out: two trunks that grew towards each other, moss hanging from the knot. */
export const livingGate = (tones: Tones) => (v: number): PartDef[] => {
  const out: PartDef[] = [
    rootBow([-2.5, 0, 0.1], [2.45, 0, -0.1], 4.3, 0.42, tones.bark, v + 61),
    rootBow([-2.0, 0, -0.45], [2.9, 0, -0.3], 3.7, 0.26, tones.bark, v + 62),
    rootBow([-3.0, 0, 0.3], [2.0, 0, 0.35], 4.0, 0.17, tones.bark, v + 63),
  ];
  // buttress roots at the feet
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const a = s * (0.5 + i * 0.75);
    out.push(rootBow([s * 2.4, 0.5, 0], [s * 2.4 + Math.sin(a) * 1.5, 0, Math.cos(a) * 1.3], 0.12, 0.17, tones.bark, v + 70 + i + s * 4));
  }
  for (let i = 0; i < 6; i++) {
    const x = -1.7 + i * 0.68;
    const y = 4.05 * Math.pow(Math.sin(((x + 2.5) / 5) * Math.PI), 0.72) - 0.1;
    out.push(...beard([x, y, 0.1 + (i % 2) * 0.2], 1.57, 0.6, 0.35 + hash(v + i * 7) * 0.5, i % 2 === 0 ? tones.moss : tones.leaf[1], v * 7 + i));
  }
  return out;
};
