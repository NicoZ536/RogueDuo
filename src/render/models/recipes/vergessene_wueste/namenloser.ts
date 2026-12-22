/** vw_namenloser — smooth as something rubbed out: a pale tube with an oval for a head, holding an open, empty book. */
import { arm } from '../../anatomy';
import type { ModelRecipe, PartDef, Proportions } from '../../types';
import { ring, sheet, VW_PALETTE, WM } from './shared';

export const BLANK: Proportions = { hipY: 0.92, hipW: 0.09, spineY: 1.04, chestY: 1.24, neckY: 1.46, headY: 1.52, headZ: 0.03, shoulderW: 0.19, shoulderY: 1.38, upperArm: 0.3, foreArm: 0.3, thigh: 0.44, shin: 0.4 };

/** Open book, 0.62 m wide, lying on both hands (bone hand_L is counter rotated to the model axes by the clips). */
const book = (b: string): PartDef[] => {
  const half = (s: number): PartDef[] => [
    { shape: 'rbox', bone: b, segs: 0, size: [0.32, 0.03, 0.42], round: 0.3, pos: [-0.2 + s * 0.165, 0.0, 0.1], rot: [0, 0, s * 9], color: WM.clothDark, mat: 'leather', smooth: 20 },
    sheet(b, (u, v) => { const x = s * u; return [-0.2 + x * 0.29, 0.03 + Math.sin(Math.min(1, u * 1.6) * 1.57) * 0.075 - u * 0.035, 0.1 + (v - 0.5) * 0.38]; }, 6, 1, WM.paper, { mat: 'cloth' }),
    { shape: 'box', bone: b, size: [0.27, 0.04, 0.37], pos: [-0.2 + s * 0.15, 0.035, 0.1], rot: [0, 0, s * 9], color: WM.paperDark, mat: 'cloth' },
  ];
  return [
    ...half(1), ...half(-1),
    // light from the gutter; the lines are ruled, nothing is written
    { shape: 'loft', bone: b, path: [[-0.2, 0.07, -0.08, 0.01], [-0.2, 0.09, 0.1, 0.022], [-0.2, 0.07, 0.28, 0.01]], sides: 5, subdiv: 0, color: 'accent', emissive: 1 },
    ...[-0.08, 0.0, 0.08, 0.16, 0.24].flatMap((z): PartDef[] => [1, -1].map((s): PartDef => ({ shape: 'box', bone: b, size: [0.18, 0.008, 0.011], pos: [-0.2 + s * 0.16, 0.103, z + 0.02], rot: [0, 0, -s * 5], color: 'accent', emissive: 0.85 }))),
  ];
};

export const namenloser: ModelRecipe = {
  archetype: 'humanoid',
  proportions: BLANK,
  palette: { ...VW_PALETTE, base: 0xd6cfc4, secondary: 0x7d7378 },
  scale: 1.0,
  glow: 1.9,
  height: 1.8,
  shadowRadius: 0.42,
  anim: { set: 'vw_namenlos', walkSpeed: 1.3, runSpeed: 3.8, lean: 2, idleScale: 0.6 },
  chains: [{ name: 'train', bone: 'hips', pos: [0, -0.3, -0.16], dir: [0, -1, -0.7], segments: 4, segLen: 0.2, stiffness: 30, damping: 6, drag: 1.2, sway: 2 }],
  parts: [
    // one uninterrupted form from hem to shoulders, folds that spiral like something wrung out
    { shape: 'loft', bone: 'hips', path: [[0, -0.9, 0, 0.3, 0.27], [0, -0.62, 0, 0.23, 0.21], [0, -0.3, 0, 0.185, 0.165], [0, 0.02, 0, 0.165, 0.145], [0, 0.2, 0, 0.155, 0.13], [0, 0.38, 0, 0.185, 0.14], [0, 0.48, 0.0, 0.16, 0.12], [0, 0.56, 0.01, 0.075, 0.075]], bones: ['hips', 'hips', 'hips', 'hips', 'spine', 'chest', 'chest', 'chest'], sides: 13, subdiv: 1, color: 'base', mat: 'cloth', legs: 0.7 },
    ...[0, 1, 2, 3].map((i): PartDef => ({ shape: 'loft', bone: 'hips', path: [0, 1, 2, 3, 4, 5].map((k) => { const t = k / 5; const a = i * 1.57 + t * 2.1; const y = -0.88 + t * 0.98; const r = 0.29 - 0.125 * Math.min(1, t * 1.4); return [Math.sin(a) * r, y, Math.cos(a) * r * 0.9, k === 5 ? 0.008 : 0.02 + (1 - t) * 0.016] as [number, number, number, number]; }), sides: 5, subdiv: 0, color: 'secondary', mat: 'cloth', legs: 0.7 })),
    { shape: 'ribbon', bone: '', chain: 'train', width: 0.34, width2: 0.5, cols: 7, folds: 2, foldDepth: 0.03, bow: 0.06, jag: 0.3, color: 'secondary' },
    // bands that bind it: twice around the chest, once around the brow
    ring('chest', [0, -0.1, 0], 0.165, 0.022, [8, 0, 10], WM.clothDark, 20), ring('chest', [0, 0.0, 0], 0.178, 0.022, [-4, 0, -9], WM.clothDark, 20),
    { shape: 'loft', bone: 'head', path: [[0, -0.1, -0.01, 0.06], [0, -0.03, 0.01, 0.1, 0.11], [0, 0.1, 0.015, 0.125, 0.14], [0, 0.22, 0.0, 0.11, 0.125], [0, 0.31, -0.02, 0.045, 0.055]], sides: 13, subdiv: 1, color: 'base', mat: 'bone', gloss: 0.35 },
    // where a face was: two shallow dents, no more
    ...[1, -1].map((s): PartDef => ({ shape: 'sphere', bone: 'head', r: 0.034, detail: 1, squash: [1.1, 0.7, 0.4], pos: [s * 0.046, 0.12, 0.138], color: 'secondary', shade: 0.86, mat: 'bone' })),
    { shape: 'loft', bone: 'head', path: [[-0.02, 0.19, 0.142, 0.004], [0.0, 0.05, 0.158, 0.007], [0.012, -0.03, 0.125, 0.004]], sides: 4, subdiv: 1, color: WM.linenDark, mat: 'bone' },
    arm(0.3, 0.3, [0.062, 0.06, 0.052, 0.055, 0.046], { color: 'base', mat: 'cloth', sides: 7 }),
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.085, -0.3], [0.08, -0.26], [0.055, -0.12]], sides: 9, color: 'secondary', mat: 'cloth', mirror: true },
    { shape: 'loft', bone: 'hand_L', path: [[0, 0, 0, 0.034, 0.026], [0, -0.03, 0.05, 0.042, 0.022], [0, -0.03, 0.12, 0.024, 0.014]], side: [1, 0, 0], sides: 7, color: 'base', mat: 'bone', mirror: true },
    ...book('hand_L'),
  ],
  portrait: { yaw: 16, center: 0.74, zoom: 1.05 },
};
