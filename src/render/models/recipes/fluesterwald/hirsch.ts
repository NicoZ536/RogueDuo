/**
 * fw_alter_hirsch — the Old Stag: big as a wagon, older than the paths. The wood has grown on its back; birds nest in
 * the antlers, lichen hangs from every tine. Bone face, one blind eye.
 */
import { tine, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef } from '../../types';
import { DEAD_LEAF, FW_PALETTE, HEARTWOOD } from './shared';

type P3 = [number, number, number];
const beam: P3[] = [[0.08, 0.13, -0.05], [0.3, 0.32, -0.2], [0.62, 0.5, -0.26], [0.88, 0.8, -0.12], [0.92, 1.16, 0.12], [0.8, 1.4, 0.26]];
const both = (points: P3[], r: number, sides = 6): PartDef => tine('head', points, r, { mirror: true, sides: Math.min(sides, 5), subdiv: 0 });
/** Hanging lichen at a point of the antlers; not mirrored, so both sides differ. */
const lichen = (x: number, y: number, z: number, len: number, seed: number): PartDef => tufts('head', [x, y, z], 0.045, 0.045, [{ y: 0, n: 5, len, droop: 84, w: 0.15 }], { color: 0x9aa886, mat: 'foliage', seed });
/** A bird's nest wedged into a fork. */
const nest = (x: number, y: number, z: number, k: number): PartDef[] => [
  { shape: 'lathe', bone: 'head', profile: [[0.02, -0.07], [0.12, -0.05], [0.17, 0.03], [0.14, 0.06], [0.1, 0.0], [0.02, -0.02]], sides: 10, lobes: 5, lobeDepth: 0.08, scale: k, pos: [x, y, z], rot: [6, 0, 8], color: HEARTWOOD, mat: 'wood', smooth: 30 },
  ...[20, 110, 200, 300].map((d, i): PartDef => tine('head', [[x + Math.sin(d) * 0.1 * k, y, z + Math.cos(d) * 0.1 * k], [x + Math.sin(d) * 0.24 * k, y + 0.03 + i * 0.01, z + Math.cos(d) * 0.24 * k]], 0.012, { color: 0x6a5644, mat: 'wood', sides: 3, subdiv: 0 })),
  ...([[0.045, 0.0], [-0.04, 0.03], [0.0, -0.05]] as const).map(([dx, dz]): PartDef => ({ shape: 'sphere', bone: 'head', r: 0.045 * k, detail: 0, squash: [0.8, 1.1, 0.8], pos: [x + dx * k, y + 0.035 * k, z + dz * k], color: 0xcfe2dc, mat: 'bone' })),
];

const shank = (k: 'F' | 'B'): PartDef[] => {
  const back = k === 'B';
  const b = `leg_${k}L_`;
  const u = 0.5;
  return [
    {
      shape: 'loft',
      bone: b + '0',
      path: [[0.0, 0.16, back ? 0.02 : 0.0, back ? 0.13 : 0.12, back ? 0.25 : 0.19], [0.01, -0.12, back ? 0.0 : -0.01, 0.12, back ? 0.18 : 0.135], [0, -u + 0.08, back ? -0.07 : -0.03, 0.07, 0.082], [0, -u - 0.03, back ? -0.09 : -0.03, 0.072, 0.082], [0, -u - 0.2, back ? -0.05 : -0.01, 0.046, 0.052], [0, -u - 0.42, back ? -0.02 : 0.015, 0.044, 0.05], [0, -u - 0.5, back ? -0.01 : 0.02, 0.058, 0.066]],
      bones: [b + '0', b + '0', b + '0', b + '1', b + '1', b + '1', b + '1'],
      sides: 8,
      subdiv: 0,
      color: 'base',
      mat: 'fur',
      mirror: true,
    },
    tufts(b + '1', [0, -0.4, 0.0], 0.05, 0.055, [{ y: 0, n: 7, len: 0.17, droop: 76, w: 0.26 }], { color: 'secondary', mat: 'fur', seed: back ? 4 : 5 }),
    { ...tufts(b + '1', [0, -0.4, 0.0], 0.05, 0.055, [{ y: 0, n: 7, len: 0.17, droop: 76, w: 0.26 }], { color: 'secondary', mat: 'fur', seed: 9 }), bone: b.replace('L_', 'R_') + '1' },
    // cloven hoof
    { shape: 'loft', bone: b + '2', path: [[0.012, 0.06, -0.02, 0.03, 0.06], [0.034, 0.0, 0.03, 0.042, 0.075], [0.03, -0.05, 0.075, 0.032, 0.05]], sides: 6, color: 'dark', mat: 'bone', mirror: true },
    { shape: 'loft', bone: b + '2', path: [[-0.012, 0.06, -0.02, 0.03, 0.06], [-0.034, 0.0, 0.03, 0.042, 0.075], [-0.03, -0.05, 0.075, 0.032, 0.05]], sides: 6, color: 'dark', mat: 'bone', mirror: true },
  ];
};

export const alterHirsch: ModelRecipe = {
  archetype: 'quadruped',
  proportions: { bodyY: 1.16, bodyLen: 1.26, legW: 0.19, upperLeg: 0.5, lowerLeg: 0.52, neckLen: 0.36, headRise: 0.42, tailSeg: 0.12 },
  palette: { ...FW_PALETTE, base: 0x453a3a, secondary: 0x6b594c, dark: 0x2a2226, bone: 0xded2b2, accent: 0x44e6cf },
  scale: 0.92,
  glow: 1.5,
  height: 2.6,
  shadowRadius: 1.0,
  anim: { tempo: 0.85, walkSpeed: 1.5, runSpeed: 5.0, lean: 3, idleScale: 1.2 },
  parts: [
    // body: deep chest, high withers, hollow flanks
    {
      shape: 'loft',
      bone: 'body',
      path: [[0, 0.02, -0.84, 0.09, 0.1], [0, 0.05, -0.7, 0.22, 0.25], [0, 0.03, -0.46, 0.25, 0.29], [0, -0.01, -0.12, 0.225, 0.26], [0, -0.03, 0.16, 0.275, 0.35], [0, 0.04, 0.42, 0.27, 0.38], [0, 0.14, 0.62, 0.17, 0.26]],
      bones: ['hips', 'hips', 'hips', 'body', 'chest', 'chest', 'chest'],
      side: [1, 0, 0],
      sides: 11,
      subdiv: 1,
      color: 'base',
      mat: 'fur',
    },
    // ribs show through the hide like the hull of a boat
    ...[-0.18, -0.02, 0.14].map((z, i): PartDef => ({ shape: 'loft', bone: 'chest', path: [[0.17, 0.16, z - 0.3, 0.018, 0.03], [0.268, -0.02, z - 0.28, 0.02, 0.032], [0.22 - i * 0.01, -0.24, z - 0.24, 0.012, 0.022]], side: [0, 0, 1], sides: 5, subdiv: 0, color: 'secondary', mat: 'fur', mirror: true })),
    // the wood on its back: moss saddle, ferns, a young birch, mushrooms
    { shape: 'shell', bone: 'body', r: [0.3, 0.3, 0.62], az: [0, 360], pol: [0, 62], thickness: 0, segs: [14, 4], pos: [0, 0.06, -0.1], noise: [0.06, 4, 5], color: 0x6f7d48, mat: 'foliage' },
    tufts('body', [0, 0.3, -0.16], 0.13, 0.4, [{ y: 0, n: 17, len: 0.3, droop: 34, w: 0.2 }], { color: 0x7f8f52, mat: 'foliage', seed: 3 }),
    tufts('chest', [0, 0.26, -0.06], 0.13, 0.2, [{ y: 0.02, n: 11, len: 0.32, droop: 14, w: 0.18 }], { color: 0x66803f, mat: 'foliage', seed: 13 }),
    { shape: 'loft', bone: 'hips', path: [[-0.06, 0.22, 0.12, 0.03], [-0.08, 0.5, 0.08, 0.024], [-0.03, 0.78, 0.02, 0.018], [-0.06, 1.0, -0.02, 0.006]], sides: 6, subdiv: 1, color: 0xcfc8b8, mat: 'wood' },
    ...([[-0.05, 0.66, 0.04, 0.3, 1], [-0.05, 0.86, 0.0, 0.27, 7], [-0.05, 1.02, -0.02, 0.2, 14]] as const).map(([x, y, z, l, s]): PartDef => tufts('hips', [x, y, z], 0.05, 0.05, [{ y: -0.04, k: 1.6, n: 11, len: l * 0.75, droop: 46, w: 0.24 }, { y: 0.03, n: 8, len: l * 0.7, droop: 6, w: 0.26 }], { color: 0x6f5a34, mat: 'foliage', seed: s })),
    ...([[0.15, 0.24, 0.05, 0.075], [0.2, 0.2, -0.06, 0.055], [-0.19, 0.22, -0.02, 0.06]] as const).flatMap(([x, y, z, r]): PartDef[] => [
      { shape: 'cyl', bone: 'hips', r: r * 0.26, h: 0.1, sides: 5, pos: [x, y + 0.03, z], color: 0xd8cbaa, mat: 'skin' },
      { shape: 'shell', bone: 'hips', r: [r, r * 0.75, r], az: [0, 360], pol: [0, 96], thickness: 0, segs: [8, 3], pos: [x, y + 0.07, z], color: 'accent', emissive: 0.55, mat: 'skin' },
    ]),
    // neck with a beard of moss and old leaves
    { shape: 'loft', bone: 'neck', path: [[0, -0.12, -0.18, 0.17, 0.27], [0, 0.06, 0.02, 0.13, 0.19], [0, 0.24, 0.2, 0.1, 0.13], [0, 0.34, 0.32, 0.09, 0.1]], bones: ['chest', 'neck', 'neck', 'head'], side: [1, 0, 0], sides: 9, subdiv: 1, color: 'base', mat: 'fur' },
    tufts('neck', [0, 0.0, 0.02], 0.13, 0.2, [{ y: -0.05, k: 1.1, n: 17, len: 0.42, droop: 66, w: 0.2 }, { y: 0.06, k: 0.9, n: 15, len: 0.34, droop: 52, w: 0.22 }, { y: 0.16, k: 0.72, n: 12, len: 0.28, droop: 40, w: 0.23 }], { color: 'secondary', mat: 'fur', seed: 8, vary: 0.3 }),
    tufts('neck', [0, 0.18, 0.12], 0.07, 0.1, [{ y: 0.05, n: 9, len: 0.24, droop: 20, w: 0.24 }], { color: DEAD_LEAF, mat: 'foliage', seed: 21 }),
    // head: bone face over dark fur
    { shape: 'loft', bone: 'head', path: [[0, 0.02, -0.12, 0.08, 0.09], [0, 0.03, 0.0, 0.105, 0.11], [0, -0.03, 0.16, 0.078, 0.085], [0, -0.1, 0.34, 0.052, 0.055]], side: [1, 0, 0], sides: 9, subdiv: 1, color: 'dark', mat: 'fur' },
    { shape: 'loft', bone: 'head', path: [[0, 0.13, -0.07, 0.07, 0.03], [0, 0.12, 0.04, 0.115, 0.05], [0, 0.055, 0.17, 0.08, 0.05], [0, -0.035, 0.34, 0.054, 0.046], [0, -0.09, 0.47, 0.05, 0.042], [0, -0.12, 0.53, 0.022, 0.02]], side: [1, 0, 0], sides: 10, subdiv: 1, power: 2.3, color: 'bone' },
    { shape: 'sphere', bone: 'head', r: 0.05, detail: 0, squash: [0.6, 0.9, 1.15], pos: [0.092, 0.08, 0.09], color: 'dark', mirror: true },
    { shape: 'sphere', bone: 'head', r: 0.031, detail: 0, pos: [0.108, 0.085, 0.1], color: 'accent', emissive: 1 },
    { shape: 'loft', bone: 'head', path: [[0.024, -0.05, 0.5, 0.01, 0.024], [0.034, -0.075, 0.47, 0.011, 0.026]], sides: 5, color: 'dark', mirror: true },
    { shape: 'loft', bone: 'jaw', path: [[0, 0.0, -0.05, 0.06, 0.035], [0, -0.05, 0.12, 0.05, 0.03], [0, -0.1, 0.36, 0.034, 0.022]], side: [1, 0, 0], sides: 7, subdiv: 1, color: 'bone', shade: 0.86 },
    tufts('jaw', [0, -0.06, 0.14], 0.03, 0.12, [{ y: 0, n: 7, len: 0.3, droop: 86, w: 0.15 }], { color: 0x9aa886, mat: 'foliage', seed: 31 }),
    { shape: 'loft', bone: 'head', path: [[0.09, 0.07, -0.06, 0.03, 0.02], [0.2, 0.09, -0.12, 0.06, 0.02], [0.32, 0.03, -0.18, 0.006]], side: [0, 1, 0], sides: 5, subdiv: 0, color: 'base', mat: 'fur', mirror: true },
    // antlers: a crown as wide as a door is high
    tine('head', beam, 0.075, { mirror: true, sides: 7, subdiv: 1, color: 'bone' }),
    both([[0.12, 0.17, -0.06], [0.2, 0.24, 0.12], [0.18, 0.38, 0.28]], 0.036),
    both([[0.34, 0.35, -0.21], [0.38, 0.56, -0.12], [0.32, 0.76, 0.02]], 0.044),
    both([[0.6, 0.49, -0.26], [0.84, 0.52, -0.38], [1.06, 0.68, -0.42]], 0.042),
    both([[0.72, 0.6, -0.22], [0.7, 0.86, -0.3], [0.58, 1.08, -0.3]], 0.042),
    both([[0.89, 0.86, -0.08], [1.12, 0.96, -0.06], [1.26, 1.18, 0.02]], 0.038),
    both([[0.92, 1.12, 0.09], [1.08, 1.3, 0.14], [1.12, 1.5, 0.22]], 0.03),
    ...nest(0.5, 0.6, -0.18, 1.25),
    ...nest(-0.86, 0.78, -0.22, 0.95),
    lichen(0.32, 0.31, -0.2, 0.34, 41),
    lichen(0.8, 0.62, -0.2, 0.5, 42),
    lichen(1.02, 0.66, -0.4, 0.36, 43),
    lichen(-0.46, 0.4, -0.23, 0.46, 44),
    lichen(-1.04, 0.66, -0.4, 0.3, 45),
    lichen(-0.94, 1.0, 0.0, 0.42, 46),
    ...shank('F'),
    ...shank('B'),
    tufts('tail_0', [0, 0.02, -0.02], 0.06, 0.06, [{ y: 0, n: 9, len: 0.3, droop: 40, w: 0.24 }], { color: 'secondary', mat: 'fur', seed: 17, arc: [90, 270] }),
  ],
  portrait: { yaw: 36, center: 0.6, zoom: 1.0 },
};
