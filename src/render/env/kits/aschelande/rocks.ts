/** Volcanic stone: obsidian needles, hexagonal basalt, slag, crusts, geyser vents, ash that the wind has laid down. */
import { tufts } from '../../../models/anatomy';
import { crust } from '../../../models/recipes/aschelande/crust';
import { AK } from './palette';
import { B, CLEAN, coals, ember, fire, hash, hex, hexBundle, lump, shard } from './shapes';
import type { P, V3 } from './shapes';

/** Ash at the foot of the rocks: as dark as the closed ground it lies on, so that no pale sliver of it sticks out there. */
const FOOT = 0x504a50;

/** Needle of obsidian with two or three daughters: sharp, leaning, never symmetrical. */
export const spire = (v: number): P[] => {
  const h = 4 + (v % 4) * 0.6;
  const s = v % 2 ? 1 : -1;
  return [
    shard([0, -0.2, 0], [0.5 * s, h, -0.4], 0.56, AK.obsidian, 6),
    shard([0.5 * s, -0.2, 0.22], [1.0 * s, h * 0.58, 0.1], 0.36, AK.obsidianLight, 5),
    shard([-0.42 * s, -0.2, 0.18], [-0.86 * s, h * 0.42, 0.42], 0.34, AK.obsidian, 5),
    ...(v % 3 !== 1 ? [shard([-0.12, -0.2, -0.46], [-0.42 * s, h * 0.7, -0.92], 0.32, AK.obsidianLight, 5)] : []),
    shard([0.18 * s, -0.1, 0.52], [0.3 * s, 0.86, 0.9], 0.2, AK.obsidian, 5),
    lump([0.1, 0.02, 0], [0.92, 0.2, 0.78], v + 3, FOOT, { detail: 1, smooth: 40 }),
    ...[0, 1, 2].map((i): P => ({ shape: 'crystal', bone: B, r: 0.1 + hash(v + i) * 0.07, h: 0.34, sides: 4, pos: [Math.cos(i * 2.3 + v) * 1.05, 0.08, Math.sin(i * 2.3 + v) * 0.95], rot: [60 + i * 20, i * 80, 20], color: AK.obsidian, mat: 'stone', gloss: 0.5 })),
  ];
};

export const basaltColumn = (v: number): P[] => [
  ...hexBundle(0.82, 0.72, 0.27, v * 13 + 5, (d, i) => 3.5 * (1 - d * 0.32) * (0.72 + hash(v * 7 + i) * 0.34)),
  lump([0, -0.02, 0.1], [1.05, 0.22, 0.9], v + 9, FOOT, { smooth: 40 }),
];
export const basaltBroken = (v: number): P[] => [
  ...hexBundle(0.8, 0.7, 0.27, v * 17 + 2, (d, i) => (0.5 + hash(v * 5 + i) * 0.75) * (1.1 - d * 0.5)),
  // drums that rolled away
  ...[0, 1, 2].map((i): P => ({ ...hex(0, 0, 0.25, 0.62 + hash(v + i) * 0.3, v + i * 9), pos: [(i - 1) * 0.72 + 0.1, 0.16 + (i === 1 ? 0.1 : 0), 0.82 + hash(v + i * 3) * 0.24], rot: [90 + i * 7, 40 + i * 63 + v * 20, 0] }) as P),
  lump([0, -0.02, 0.2], [1.1, 0.2, 1.0], v + 4, FOOT, { smooth: 40 }),
];
/** Wall of columns for the lava gorge: 2 m wide, face towards +Z, uneven like organ pipes. */
export const basaltWall = (v: number): P[] => {
  const out: P[] = [];
  const r = 0.25;
  for (let j = 0; j < 2; j++) for (let k = 0; k < 5; k++) {
    const i = j * 5 + k;
    const wave = Math.sin((k + v * 1.7) * 1.1) * 0.5;
    const h = (j === 0 ? 2.2 : 3.1) + wave + (hash(v * 31 + i) - 0.5) * 1.1;
    out.push(hex(-0.88 + k * 0.44 + (j % 2) * 0.22, 0.16 - j * 0.42, r, Math.max(0.7, h), v * 53 + i * 7));
  }
  if (v % 3 === 0) out.push(hex(0.5, 0.52, 0.23, 0.55, v + 77), hex(0.1, 0.56, 0.2, 0.3, v + 78));
  return out;
};
export const basaltCurb = (v: number): P[] => [0, 1, 2, 3, 4].map((k): P => hex(-0.86 + k * 0.43, (hash(v + k) - 0.5) * 0.26, 0.24, 0.24 + hash(v * 9 + k) * 0.34, v * 23 + k * 5));

/** One tile of a free-standing row of broken columns (see fortBlock). */
export const basaltBlock = (v: number): P[] => [[-0.26, -0.25], [0.26, -0.28], [0.0, 0.06], [-0.34, 0.3], [0.34, 0.27]].map(([x, z], k): P => hex(x as number, z as number, 0.3, 0.55 + hash(v * 9 + k) * 0.5, v * 23 + k * 5));

/** Low cliff of cracked basalt plates with ash lying on every step. */
export const cliff = (v: number): P[] => [
  lump([0, 0.25, 0], [1.25, 0.66, 0.82], v + 1, AK.basalt, { smooth: 14, amp: 0.5 }),
  lump([0.75, 0.12, 0.34], [0.7, 0.42, 0.55], v + 5, AK.basaltDark, { smooth: 14, amp: 0.5 }),
  lump([-0.7, 0.34, -0.12], [0.66, 0.72, 0.58], v + 8, AK.basaltDark, { smooth: 14, amp: 0.5 }),
  hex(-0.2, 0.42, 0.26, 0.5 + hash(v) * 0.3, v + 11),
  hex(0.26, 0.5, 0.24, 0.34, v + 12),
  { shape: 'shell', bone: B, r: [1.02, 0.34, 0.66], az: [0, 360], pol: [0, 74], thickness: 0, segs: [9, 2], pos: [0, 0.62, -0.05], noise: [0.07, 2, v], color: FOOT, mat: 'stone' },
];
export const stones = (v: number): P[] => [0, 1, 2, 3].map((i): P => lump([(hash(v + i * 3) - 0.5) * 1.1, 0.04, (hash(v + i * 7) - 0.5) * 0.8], [0.12 + hash(v + i) * 0.2, 0.1 + hash(v + i * 5) * 0.12, 0.12 + hash(v + i * 2) * 0.15], v * 3 + i, i % 2 ? AK.basaltDark : AK.basalt, { detail: 0 }));

/**
 * Barchan of ash as a small height field: long windward slope, a crisp crescent crest, thin horns. Normals are
 * flattened towards the sky, so it is drawn as ground with one shaded lee side instead of a body lying on it.
 */
const drift = (color: number) => (v: number): P[] => {
  const nx = 16;
  const nz = 9;
  const s = v % 2 ? 1 : -1;
  const H = 0.17 + hash(v) * 0.05;
  const at = (i: number, j: number): V3 => {
    const u = (i / nx) * 2 - 1;
    const w = (j / nz) * 2 - 1;
    // the outline bends around the horns; w = −1 windward rim, +1 foot of the lee side
    const half = Math.sqrt(Math.max(0, 1 - u * u));
    const x = u * 1.5 * s * (1 + 0.06 * Math.sin(v + w * 3));
    const bow = 0.62 * u * u;
    const z = (w < 0.35 ? w * 0.75 : 0.26 + (w - 0.35) * 0.32) * half + bow - 0.1 + 0.05 * Math.sin(u * 5 + v) * half;
    const rise = w < 0.35 ? (w + 1) / 1.35 : 1 - (w - 0.35) / 0.65;
    return [x, H * half * Math.max(0, rise) ** 1.3 - 0.012 * (1 - half * rise), z];
  };
  const tris: number[] = [];
  const normals: number[] = [];
  const quad = (p: V3[]): void => {
    const e = [p[1]![0] - p[0]![0], p[1]![1] - p[0]![1], p[1]![2] - p[0]![2]] as const;
    const g = [p[2]![0] - p[0]![0], p[2]![1] - p[0]![1], p[2]![2] - p[0]![2]] as const;
    const n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]] as const;
    if (n[1] < 0) p = [p[0]!, p[2]!, p[1]!];
    const k = n[1] < 0 ? -1 : 1;
    const l = Math.hypot(n[0], n[1] * 4, n[2]) || 1;
    for (const q of p) {
      tris.push(...q);
      normals.push((n[0] * k) / l, (n[1] * k * 4) / l, (n[2] * k) / l);
    }
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = at(i, j);
    const b = at(i + 1, j);
    const c = at(i + 1, j + 1);
    const d = at(i, j + 1);
    quad([a, d, c]);
    quad([a, c, b]);
  }
  return [{ shape: 'tris', bone: B, tris, normals, color, mat: 'stone', gloss: CLEAN, smooth: 60 }];
};
export const dune = drift(0x8a827c);
export const soot = drift(0x584c48);

/** Heap of tapped slag: it set from outside in, so the floes are cold and the cracks towards the room still burn. */
export const slagHeap = (v: number): P[] => {
  const tones = [0x433d42, AK.basaltDark, AK.obsidian] as const;
  const s = v % 2 ? 1 : -1;
  const out: P[] = [
    ...crust(B, [0, 0.12, 0], [0.86, 0.98, 0.8], { n: 34, seed: v * 7 + 3, colors: tones, gap: 0.045, lift: 0.07, floor: -0.12, rough: 0.12, gloss: 0.14, hot: [{ d: [0.15 * s, 0.5, 0.85], a: 54 }, { d: [-0.5 * s, 0.7, -0.5], a: 40 }], fire: { color: AK.ember, emissive: 0.9 } }),
    ...crust(B, [0.62 * s, 0.05, 0.36], [0.46, 0.44, 0.44], { n: 18, seed: v * 5 + 11, colors: tones, gap: 0.035, lift: 0.05, floor: -0.12, gloss: 0.14, hot: [{ d: [0.4 * s, 0.6, 0.7], a: 48 }], fire: { color: AK.ember, emissive: 0.9 } }),
  ];
  // clinker that rolled off, ash that settled in the lee
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + v;
    const k = 0.1 + hash(v + i) * 0.1;
    out.push(lump([Math.cos(a) * 1.08, 0.05, Math.sin(a) * 1.0], [k * 1.3, k * 0.8, k], v * 5 + i, i % 2 ? AK.slagDark : AK.basaltDark, { detail: 0, gloss: 0.12 }));
  }
  out.push(lump([-0.3 * s, -0.02, -0.1], [1.25, 0.14, 1.12], v + 6, FOOT, { smooth: 40 }));
  return out;
};

/** Crust of a cooled lava eye: broken plates on a last patch of glow. */
export const lavaCrust = (v: number): P[] => [
  { shape: 'sphere', bone: B, r: 0.52, detail: 1, squash: [1, 0.06, 1], noise: [0.12, 1.6, v], pos: [0, 0, 0], color: 0x7a3318, emissive: 0.4 },
  ...Array.from({ length: 8 }, (_, i): P => {
    const a = i * 2.4 + v;
    const d = i < 3 ? 0.3 : 0.74 + (i % 3) * 0.14;
    const k = i < 3 ? 1.25 : 1.55 - (i % 4) * 0.2;
    return { shape: 'extrude', bone: B, outline: [[-0.26 * k, -0.15 * k], [0.02, -0.22 * k], [0.25 * k, -0.12 * k], [0.24 * k, 0.12 * k], [-0.02, 0.21 * k], [-0.24 * k, 0.13 * k]], depth: 0.09, pos: [Math.cos(a) * d, 0.06 + hash(v + i * 3) * 0.04, Math.sin(a) * d], rot: [-90 + (hash(v + i) - 0.5) * 20, hash(v * 3 + i) * 360, 0], color: i % 3 === 0 ? AK.basaltDark : AK.slagDark, mat: 'stone', gloss: 0.15, smooth: 0 };
  }),
];

/** Mouth of a geyser: a collar of sinter terraces, black inside. */
export const vent = (v: number): P[] => [
  { shape: 'lathe', bone: B, profile: [[1.55, -0.03], [1.32, 0.05], [1.12, 0.06], [0.98, 0.12], [0.8, 0.13], [0.7, 0.18], [0.52, 0.15], [0.46, 0.02]], sides: 18, lobes: 5, lobeDepth: 0.07, noise: [0.06, 2.4, v + 1], color: AK.ashDark, mat: 'stone', smooth: 26 },
  { shape: 'cyl', bone: B, r: 0.5, h: 0.04, sides: 12, pos: [0, 0.03, 0], color: AK.black, mat: 'cloth' },
  { shape: 'torus', bone: B, r: 0.44, tube: 0.035, segs: 12, sides: 4, pos: [0, 0.06, 0], color: AK.ember, emissive: 1 },
  ...[0, 1, 2, 3].map((i): P => ember([[Math.cos(i * 1.6 + v) * 0.6, 0.18, Math.sin(i * 1.6 + v) * 0.6], [Math.cos(i * 1.6 + v + 0.12) * 0.95, 0.13, Math.sin(i * 1.6 + v + 0.12) * 0.95], [Math.cos(i * 1.6 + v - 0.05) * 1.4, 0.05, Math.sin(i * 1.6 + v - 0.05) * 1.4]], 0.03)),
];

/** Tree that burnt standing: forked, clawed, veins of fire that will not go out. */
export const charredTree = (v: number): P[] => {
  const s = v % 2 ? 1 : -1;
  const h = 3.4 + hash(v) * 0.9;
  const lean = 0.35 * s;
  const branch = (y: number, a: number, len: number, up: number, r: number): P => {
    const c = Math.cos(a);
    const n = Math.sin(a);
    const x = lean * (y / h);
    return { shape: 'loft', bone: B, path: [[x, y, 0, r], [x + c * len * 0.42, y + up * 0.35, n * len * 0.42, r * 0.66], [x + c * len * 0.72, y + up * 0.95, n * len * 0.66, r * 0.4], [x + c * len, y + up * 0.85 + 0.2, n * len, 0.01]], sides: 5, subdiv: 1, color: AK.char, mat: 'bark' };
  };
  return [
    { shape: 'loft', bone: B, path: [[-0.06, -0.15, 0, 0.42], [0, 0.5, 0, 0.27], [lean * 0.5, h * 0.5, 0.05, 0.2], [lean, h, -0.1, 0.09]], sides: 7, subdiv: 1, noise: [0.05, 3, v], color: AK.char, mat: 'bark' },
    branch(h * 0.52, 0.3 + v, 1.35, 0.9, 0.13),
    branch(h * 0.62, 2.5 + v, 1.2, 1.1, 0.12),
    branch(h * 0.74, 4.2 + v, 1.05, 0.8, 0.1),
    branch(h * 0.88, 1.4 + v, 0.8, 0.85, 0.07),
    ...[0, 1, 2, 3].map((i): P => ({ shape: 'loft', bone: B, path: [[0, 0.18, 0, 0.13], [Math.cos(i * 1.57 + v) * 0.5, 0.02, Math.sin(i * 1.57 + v) * 0.5, 0.08], [Math.cos(i * 1.57 + v) * 0.92, -0.08, Math.sin(i * 1.57 + v) * 0.92, 0.02]], sides: 5, color: AK.char, mat: 'bark' })),
    ember([[0.1, 0.35, 0.28], [0.02, 0.8, 0.27], [0.14 * s, 1.2, 0.23], [0.05 * s, h * 0.48, 0.24]], 0.03),
    ember([[-0.14, 0.7, 0.21], [-0.1, 1.05, 0.2], [-0.02, 1.4, 0.21]], 0.02),
  ];
};

/** Dead grass turned to ash: falls apart when touched. */
export const ashGrass = (v: number): P[] => [tufts(B, [0, 0.02, 0], 0.16, 0.14, [{ y: 0, n: 9, len: 0.34, droop: -48, w: 0.1 }], { color: v % 2 ? AK.ash : AK.ashDark, mat: 'foliage', seed: v + 3, vary: 0.5 })];

/** Pool of embers in the ash with a small flame (dressing of the ash field). */
export const emberNest = (v: number): P[] => [
  ...coals([0, 0.0, 0], 0.42, v, 7),
  ...Array.from({ length: 6 }, (_, i): P => lump([Math.cos(i * 1.05 + v) * 0.56, 0.03, Math.sin(i * 1.05 + v) * 0.5], [0.16, 0.1, 0.13], v + i, AK.basaltDark, { detail: 0 })),
  ...fire([0, 0.06, 0], 0.16, 0.34, 3, v + 2),
];
