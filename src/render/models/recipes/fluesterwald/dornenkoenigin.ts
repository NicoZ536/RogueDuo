/**
 * fw_mb_dornenkoenigin — the Queen of Thorns: a figure turned from rosewood that never stopped growing. The crown
 * breaks out of her brow, the gown is one great black rose, the whip is a living tendril.
 */
import { arm, tine, torso, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef } from '../../types';
import { FW_PALETTE } from './shared';

const VINE = 0x3f2d34;
const ROSE = 0x661f31;
const rad = (d: number): number => (d * Math.PI) / 180;

/** Vine winding up the gown (relative to hips). */
const winding = (a0: number, turns: number, k: number, seed: number): PartDef[] => {
  const path: [number, number, number, number][] = [];
  const out: PartDef[] = [];
  const n = 9;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const a = a0 + u * turns * 6.283;
    const y = -0.98 + u * 0.95;
    const r = 0.17 + 0.44 * (1 - u) ** 1.6 + 0.03;
    path.push([Math.sin(a) * r, y, Math.cos(a) * r, k * (1 - u * 0.55)]);
    if (i % 2 === 1) out.push(tine('hips', [[Math.sin(a) * r, y, Math.cos(a) * r], [Math.sin(a) * (r + 0.09), y + 0.06, Math.cos(a) * (r + 0.09)]], 0.024, { sides: 4, subdiv: 0, color: 0xc9b49a }));
  }
  out.push({ shape: 'loft', bone: 'hips', path, sides: 5, subdiv: 1, noise: [0.01, 8, seed], color: VINE, mat: 'wood' });
  return out;
};
/** A full-blown rose: three rings of petals. */
const rose = (bone: string, p: [number, number, number], r: number, seed: number, color = ROSE): PartDef[] => [
  tufts(bone, p, r * 0.35, r * 0.35, [{ y: 0, n: 6, len: r, droop: 4, w: 0.52 }, { y: r * 0.2, k: 0.8, n: 5, len: r * 0.8, droop: -26, w: 0.55 }, { y: r * 0.3, k: 0.5, n: 4, len: r * 0.6, droop: -56, w: 0.6 }], { color, mat: 'cloth', seed, vary: 0.34 }),
];
/** Thorns on every joint of the whip. */
const barbs = (i: number): PartDef[] => [
  tine('whip_' + i, [[0, 0.01, 0.04], [0.05, 0.08, 0.09]], 0.018 - i * 0.0014, { sides: 4, subdiv: 0, color: 0xc9b49a }),
  tine('whip_' + i, [[0, -0.01, 0.16], [-0.06, 0.03, 0.22]], 0.017 - i * 0.0014, { sides: 4, subdiv: 0, color: 0xc9b49a }),
];

export const dornenkoenigin: ModelRecipe = {
  archetype: 'humanoid',
  proportions: { hipY: 1.06, hipW: 0.09, spineY: 1.18, chestY: 1.38, neckY: 1.64, headY: 1.74, headZ: 0.02, shoulderW: 0.19, shoulderY: 1.58, upperArm: 0.34, foreArm: 0.34, thigh: 0.52, shin: 0.46 },
  palette: { ...FW_PALETTE, base: 0x4c2433, secondary: ROSE, skin: 0x93574c, accent: 0xff6088, dark: 0x2a1822, bone: 0xeadfc6, metal: 0xb08a5a },
  scale: 0.98,
  glow: 1.5,
  height: 2.35,
  shadowRadius: 0.8,
  anim: { tempo: 0.9, walkSpeed: 1.1, runSpeed: 2.8, lean: 4, idleScale: 1.2 },
  chains: [
    { name: 'train', bone: 'hips', pos: [0, -0.42, -0.3], dir: [0, -0.75, -1], segments: 5, segLen: 0.26, stiffness: 40, damping: 9, drag: 1.1, sway: 1 },
    { name: 'hair', bone: 'head', pos: [0, 0.04, -0.12], dir: [0, -1, -0.4], segments: 5, segLen: 0.2, stiffness: 30, damping: 6, drag: 1.2, sway: 4 },
    { name: 'whip', bone: 'hand_R', pos: [0, -0.06, 0.12], dir: [-0.25, -0.62, 1], segments: 7, segLen: 0.27, stiffness: 22, damping: 5, drag: 1.7, sag: 24, sway: 9 },
  ],
  parts: [
    // turned from one piece: waist like a chair leg, grain running through
    torso([[0, -0.06, 0, 0.14, 0.12], [0, 0.06, 0, 0.115, 0.1], [0, 0.16, 0.0, 0.092, 0.082], [0, 0.34, 0.01, 0.135, 0.11], [0, 0.46, 0.015, 0.14, 0.1], [0, 0.54, 0.0, 0.075, 0.065], [0, 0.62, 0.0, 0.048, 0.048], [0, 0.7, 0.01, 0.046, 0.046]], ['hips', 'hips', 'spine', 'chest', 'chest', 'chest', 'neck', 'neck'], { color: 'skin', mat: 'wood', sides: 12, subdiv: 1, power: 2 }),
    { shape: 'loft', bone: 'chest', path: [[0, -0.22, 0.0, 0.108, 0.098], [0, -0.06, 0.008, 0.138, 0.118], [0, 0.06, 0.012, 0.146, 0.116], [0, 0.1, 0.012, 0.142, 0.112]], sides: 14, subdiv: 1, capStart: 'none', capEnd: 'none', color: 'base', mat: 'cloth' },
    { shape: 'crystal', bone: 'chest', r: 0.034, h: 0.12, pos: [0, 0.03, 0.128], color: 'accent', emissive: 1 },
    // gown: folded like a bud from the hips to the ground
    { shape: 'lathe', bone: 'hips', profile: [[0.62, -1.02], [0.55, -0.84], [0.38, -0.5], [0.22, -0.16], [0.14, 0.03], [0.125, 0.07]], sides: 44, subdiv: 1, lobes: 11, lobeDepth: 0.17, lobeFade: 0.75, lobeTwist: 24, color: 'base', mat: 'cloth' },
    tufts('hips', [0, -0.02, 0], 0.13, 0.12, [{ y: -0.3, k: 1.9, n: 9, len: 0.6, droop: 64, w: 0.44 }, { y: -0.12, k: 1.35, n: 8, len: 0.5, droop: 58, w: 0.46 }, { y: 0.03, k: 1.0, n: 7, len: 0.36, droop: 50, w: 0.48 }], { color: 'secondary', mat: 'cloth', seed: 5, vary: 0.4, arc: [20, 340] }),
    tufts('hips', [0, -0.98, 0], 0.55, 0.55, [{ y: 0.05, n: 24, len: 0.24, droop: 22, w: 0.3 }], { color: 'dark', mat: 'cloth', seed: 9, vary: 0.4 }),
    ...winding(0.6, 1.15, 0.034, 1),
    ...winding(3.4, 0.9, 0.026, 2),
    { shape: 'ribbon', bone: '', chain: 'train', width: 0.6, width2: 1.25, cols: 14, folds: 5, foldDepth: 0.06, bow: 0.12, rows: 1, jag: 0.8, color: 'base', shade: 0.86 },
    ...([0, 1, 2, 3] as const).map((i): PartDef => tufts('train_' + i, [0, 0.04, -0.12], 0.2 + i * 0.05, 0.08, [{ y: 0, n: 6, len: 0.3, droop: 34, w: 0.46 }], { color: 'secondary', mat: 'cloth', seed: 40 + i, vary: 0.4, arc: [100, 260], shade: 1 - i * 0.1 })),
    // collar: a fan of thorns and one ring of petals
    ...[-74, -50, -26, 0, 26, 50, 74].map((d, i): PartDef => {
      const s = Math.sin(rad(d));
      const c = Math.cos(rad(d));
      const l = 0.52 + 0.14 * c + (i % 2) * 0.07;
      return tine('chest', [[s * 0.1, 0.12, -0.08], [s * 0.3, 0.2 + c * 0.2, -0.24], [s * l * 1.05, 0.22 + c * l, -0.26 + c * 0.05]], 0.034, { sides: 5, subdiv: 1, color: VINE, mat: 'wood' });
    }),
    tufts('chest', [0, 0.16, -0.02], 0.15, 0.11, [{ y: 0.0, n: 11, len: 0.27, droop: 26, w: 0.42 }, { y: 0.05, k: 0.8, n: 8, len: 0.22, droop: -10, w: 0.44 }], { color: 'secondary', mat: 'cloth', seed: 15, vary: 0.36, arc: [50, 310] }),
    // face: polished bone, closed smile, thorns out of the brow
    { shape: 'sphere', bone: 'head', r: 0.115, detail: 2, squash: [0.92, 1.12, 1], pos: [0, 0.05, -0.01], color: 'dark', mat: 'wood' },
    { shape: 'loft', bone: 'head', path: [[0, 0.17, 0.05, 0.055, 0.03], [0, 0.1, 0.083, 0.092, 0.05], [0, 0.01, 0.092, 0.082, 0.05], [0, -0.07, 0.078, 0.046, 0.036], [0, -0.115, 0.06, 0.015, 0.016]], side: [1, 0, 0], sides: 11, subdiv: 1, color: 'bone' },
    { shape: 'loft', bone: 'head', path: [[0.016, 0.042, 0.14, 0.004, 0.004], [0.042, 0.05, 0.132, 0.013, 0.009], [0.075, 0.07, 0.102, 0.004, 0.004]], sides: 6, subdiv: 1, color: 'accent', emissive: 1, mirror: true },
    { shape: 'loft', bone: 'head', path: [[0.045, 0.03, 0.138, 0.007], [0.05, -0.02, 0.122, 0.005], [0.046, -0.07, 0.098, 0.002]], sides: 4, subdiv: 0, color: ROSE },
    { shape: 'extrude', bone: 'head', outline: [[-0.026, 0.004], [0, -0.01], [0.026, 0.004], [0, 0.006]], depth: 0.012, pos: [0, -0.052, 0.112], color: ROSE, smooth: 0 },
    ...[-66, -42, -18, 6, 30, 54, 78].map((d, i): PartDef => {
      const s = Math.sin(rad(d));
      const c = Math.cos(rad(d));
      const l = [0.22, 0.32, 0.4, 0.46, 0.38, 0.33, 0.2][i] as number;
      return tine('head', [[s * 0.085, 0.14, 0.03 + c * 0.05], [s * (0.13 + l * 0.22), 0.16 + l * 0.55, 0.05 + c * 0.05], [s * (0.13 + l * 0.42), 0.16 + l * 1.15, -0.02 - c * 0.06]], 0.026, { sides: 5, subdiv: 1, color: i % 2 === 0 ? 0x6b3a3c : VINE, mat: 'wood' });
    }),
    ...rose('head', [0.1, 0.17, 0.0], 0.12, 71),
    ...rose('head', [-0.09, 0.19, -0.05], 0.09, 72, 0x9a3a4c),
    // hair of tendrils
    { shape: 'ribbon', bone: '', chain: 'hair', width: 0.2, width2: 0.3, cols: 9, folds: 4, foldDepth: 0.035, bow: 0.05, jag: 0.95, color: VINE, mat: 'wood' },
    // arms: slender, a vine around the left, roses at the shoulders
    arm(0.34, 0.34, [0.052, 0.05, 0.034, 0.038, 0.026], { color: 'skin', mat: 'wood', sides: 8, subdiv: 1 }),
    ...rose('upperarm_L', [0.03, 0.05, 0], 0.15, 81),
    ...rose('upperarm_R', [-0.03, 0.05, 0], 0.18, 82, 0x9a3a4c),
    tufts('forearm_L', [0, -0.04, 0], 0.045, 0.045, [{ y: 0, n: 7, len: 0.26, droop: 72, w: 0.24 }], { color: 'base', mat: 'cloth', seed: 6 }),
    tufts('forearm_R', [0, -0.04, 0], 0.045, 0.045, [{ y: 0, n: 7, len: 0.26, droop: 72, w: 0.24 }], { color: 'base', mat: 'cloth', seed: 7 }),
    ...[-0.028, -0.008, 0.014, 0.034].map((x, i): PartDef => tine('hand_L', [[x * 0.7, 0.01, 0], [x * 1.5, -0.1, 0.03], [x * 1.9, -0.2 - (i % 2) * 0.03, 0.02]], 0.014, { color: 'skin', mat: 'wood', sides: 4, subdiv: 0, mirror: true })),
  ],
  held: {
    grip: 'onehand',
    parts: [
      { shape: 'loft', bone: 'hand_R', path: [[0, -0.06, -0.12, 0.022], [0, -0.06, 0.02, 0.026], [0, -0.06, 0.13, 0.032]], sides: 7, color: 'dark', mat: 'wood' },
      {
        shape: 'loft',
        bone: 'whip_0',
        path: Array.from({ length: 8 }, (_, i): [number, number, number, number] => {
          const l = Math.hypot(0.25, 0.62, 1);
          const d = (i * 0.27) / l;
          return [-0.25 * d + (i % 2 === 0 ? 0.015 : -0.015), -0.62 * d, d, 0.03 * (1 - i / 7.6)];
        }),
        bones: ['whip_0', 'whip_0', 'whip_1', 'whip_2', 'whip_3', 'whip_4', 'whip_5', 'whip_6'],
        sides: 6,
        subdiv: 1,
        color: VINE,
        mat: 'wood',
      },
      ...[0, 1, 2, 3, 4, 5].flatMap(barbs),
      ...rose('whip_6', [0, 0, 0.16], 0.09, 91),
    ],
  },
  portrait: { yaw: 22, center: 0.66, zoom: 1.0 },
};
