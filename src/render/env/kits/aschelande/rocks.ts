/** Volcanic stone: obsidian needles, hexagonal basalt, slag, crusts, geyser vents, ash that the wind has laid down. */
import { tufts } from '../../../models/anatomy';
import { AK } from './palette';
import { B, CLEAN, coals, ember, fire, hash, hex, hexBundle, lump, shard } from './shapes';
import type { P } from './shapes';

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
    lump([0.1, 0.02, 0], [0.92, 0.2, 0.78], v + 3, AK.ashDark, { detail: 1, smooth: 40 }),
    ...[0, 1, 2].map((i): P => ({ shape: 'crystal', bone: B, r: 0.1 + hash(v + i) * 0.07, h: 0.34, sides: 4, pos: [Math.cos(i * 2.3 + v) * 1.05, 0.08, Math.sin(i * 2.3 + v) * 0.95], rot: [60 + i * 20, i * 80, 20], color: AK.obsidian, mat: 'stone', gloss: 0.5 })),
  ];
};

export const basaltColumn = (v: number): P[] => [
  ...hexBundle(0.82, 0.72, 0.27, v * 13 + 5, (d, i) => 3.5 * (1 - d * 0.32) * (0.72 + hash(v * 7 + i) * 0.34)),
  lump([0, -0.02, 0.1], [1.05, 0.22, 0.9], v + 9, AK.ashDark, { smooth: 40 }),
];
export const basaltBroken = (v: number): P[] => [
  ...hexBundle(0.8, 0.7, 0.27, v * 17 + 2, (d, i) => (0.5 + hash(v * 5 + i) * 0.75) * (1.1 - d * 0.5)),
  // drums that rolled away
  ...[0, 1, 2].map((i): P => ({ ...hex(0, 0, 0.25, 0.62 + hash(v + i) * 0.3, v + i * 9), pos: [(i - 1) * 0.72 + 0.1, 0.16 + (i === 1 ? 0.1 : 0), 0.82 + hash(v + i * 3) * 0.24], rot: [90 + i * 7, 40 + i * 63 + v * 20, 0] }) as P),
  lump([0, -0.02, 0.2], [1.1, 0.2, 1.0], v + 4, AK.ashDark, { smooth: 40 }),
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

/** Low cliff of cracked basalt plates with ash lying on every step. */
export const cliff = (v: number): P[] => [
  lump([0, 0.25, 0], [1.25, 0.66, 0.82], v + 1, AK.basalt, { smooth: 14, amp: 0.5 }),
  lump([0.75, 0.12, 0.34], [0.7, 0.42, 0.55], v + 5, AK.basaltDark, { smooth: 14, amp: 0.5 }),
  lump([-0.7, 0.34, -0.12], [0.66, 0.72, 0.58], v + 8, AK.basaltDark, { smooth: 14, amp: 0.5 }),
  hex(-0.2, 0.42, 0.26, 0.5 + hash(v) * 0.3, v + 11),
  hex(0.26, 0.5, 0.24, 0.34, v + 12),
  { shape: 'shell', bone: B, r: [1.02, 0.34, 0.66], az: [0, 360], pol: [0, 74], thickness: 0, segs: [9, 2], pos: [0, 0.62, -0.05], noise: [0.07, 2, v], color: AK.ash, mat: 'stone' },
];
export const stones = (v: number): P[] => [0, 1, 2, 3].map((i): P => lump([(hash(v + i * 3) - 0.5) * 1.1, 0.04, (hash(v + i * 7) - 0.5) * 0.8], [0.12 + hash(v + i) * 0.2, 0.1 + hash(v + i * 5) * 0.12, 0.12 + hash(v + i * 2) * 0.15], v * 3 + i, i % 2 ? AK.basaltDark : AK.basalt, { detail: 0 }));

/** Drift of ash: a flat, lee-sided crescent with wind lines on it. */
export const dune = (v: number): P[] => {
  const s = v % 2 ? 1 : -1;
  return [
    { shape: 'shell', bone: B, r: [1.55, 0.3, 0.92], az: [0, 360], pol: [0, 90], thickness: 0, segs: [16, 4], noise: [0.06, 1.3, v + 2], color: AK.ash, mat: 'stone', gloss: CLEAN, smooth: 60 },
    { shape: 'shell', bone: B, r: [0.82, 0.2, 0.55], az: [0, 360], pol: [0, 90], thickness: 0, segs: [12, 3], pos: [1.05 * s, 0, 0.5], rot: [0, 30 * s, 0], noise: [0.04, 2, v + 7], color: AK.ashLight, mat: 'stone', gloss: CLEAN, smooth: 60 },
    ...[0, 1, 2].map((i): P => ({ shape: 'loft', bone: B, path: [[-1.05 + i * 0.12, 0.13 + i * 0.03, 0.55 - i * 0.3, 0.012], [-0.3, 0.24 + i * 0.03, 0.42 - i * 0.32, 0.026], [0.6, 0.2 + i * 0.03, 0.46 - i * 0.3, 0.02], [1.1 - i * 0.1, 0.1, 0.4 - i * 0.24, 0.008]], sides: 3, subdiv: 1, color: AK.ashDark, mat: 'stone', gloss: CLEAN })),
  ];
};

/** Heap of tapped slag with a few embers still alive in it. */
export const slagHeap = (v: number): P[] => [
  lump([0, 0.34, 0], [0.86, 0.72, 0.8], v + 2, AK.slag, { gloss: 0.12, amp: 0.5 }),
  lump([0.55, 0.18, 0.34], [0.5, 0.4, 0.46], v + 6, AK.slagDark, { gloss: 0.12, amp: 0.5 }),
  lump([-0.52, 0.16, 0.36], [0.46, 0.36, 0.5], v + 9, AK.slag, { gloss: 0.12, amp: 0.5 }),
  lump([-0.18, 0.88, -0.08], [0.36, 0.3, 0.32], v + 12, AK.slagDark, { gloss: 0.12, amp: 0.5 }),
  ember([[-0.3, 0.62, 0.62], [-0.02, 0.5, 0.8], [0.2, 0.34, 0.86]], 0.04),
  ember([[0.36, 0.5, 0.56], [0.52, 0.36, 0.78], [0.76, 0.22, 0.72]], 0.034),
  { shape: 'sphere', bone: B, r: 0.07, detail: 0, pos: [-0.42, 0.94, 0.16], color: AK.emberHot, emissive: 1 },
];

/** Crust of a cooled lava eye: broken plates around a glowing rim. */
export const lavaCrust = (v: number): P[] => [
  { shape: 'torus', bone: B, r: 0.62, tube: 0.05, segs: 14, sides: 4, scale: [1, 0.6, 1], pos: [0, 0.01, 0], noise: [0.05, 3, v], color: AK.ember, emissive: 1 },
  ...Array.from({ length: 7 }, (_, i): P => {
    const a = (i / 7) * 6.283 + hash(v + i) * 0.5;
    return { shape: 'extrude', bone: B, outline: [[-0.24, -0.14], [0.2, -0.17], [0.27, 0.06], [0.02, 0.18], [-0.22, 0.12]], depth: 0.09, pos: [Math.cos(a) * 0.86, 0.07 + hash(v + i * 3) * 0.05, Math.sin(a) * 0.86], rot: [-90 + (hash(v + i) - 0.5) * 26, (a * 180) / Math.PI, 0], color: i % 2 ? AK.basaltDark : AK.basalt, mat: 'stone', gloss: 0.2, smooth: 0 };
  }),
  { shape: 'extrude', bone: B, outline: [[-0.34, -0.2], [0.1, -0.34], [0.36, -0.06], [0.22, 0.28], [-0.2, 0.3]], depth: 0.07, pos: [0.02, 0.05, 0], rot: [-90, v * 40, 0], color: AK.basaltDark, mat: 'stone', gloss: 0.2, smooth: 0 },
];

/** Mouth of a geyser: a collar of sinter terraces, black inside. */
export const vent = (v: number): P[] => [
  { shape: 'lathe', bone: B, profile: [[1.55, -0.05], [1.32, 0.12], [1.12, 0.14], [0.98, 0.3], [0.8, 0.33], [0.7, 0.42], [0.52, 0.36], [0.46, 0.08]], sides: 18, lobes: 5, lobeDepth: 0.07, noise: [0.06, 2.4, v + 1], color: AK.ashDark, mat: 'stone', smooth: 26 },
  { shape: 'cyl', bone: B, r: 0.5, h: 0.06, sides: 12, pos: [0, 0.1, 0], color: AK.black, mat: 'cloth' },
  { shape: 'torus', bone: B, r: 0.44, tube: 0.035, segs: 12, sides: 4, pos: [0, 0.15, 0], color: AK.ember, emissive: 1 },
  ...[0, 1, 2, 3].map((i): P => ember([[Math.cos(i * 1.6 + v) * 0.6, 0.43, Math.sin(i * 1.6 + v) * 0.6], [Math.cos(i * 1.6 + v + 0.12) * 0.95, 0.31, Math.sin(i * 1.6 + v + 0.12) * 0.95], [Math.cos(i * 1.6 + v - 0.05) * 1.4, 0.1, Math.sin(i * 1.6 + v - 0.05) * 1.4]], 0.03)),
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
