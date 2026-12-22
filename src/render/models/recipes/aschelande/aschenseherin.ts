/** al_aschenseherin — ash seer: a hood without a face, a veil fraying into smoke, a censer swinging on three chains. */
import { arm, tine, torso, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef } from '../../types';
import { AL, AL_PALETTE, band, flames, ring } from './shared';

/** Censer hanging from the last bone of its chain: pierced bowl, spire lid, embers inside. */
const censer = (b: string): PartDef[] => [
  { shape: 'lathe', bone: b, profile: [[0.02, -0.2], [0.05, -0.17], [0.15, -0.08], [0.165, 0.0], [0.14, 0.035]], sides: 12, subdiv: 0, lobes: 6, lobeDepth: 0.05, pos: [0, -0.2, 0], color: AL.brass, mat: 'metal' },
  { shape: 'lathe', bone: b, profile: [[0.15, 0.02], [0.144, 0.05], [0.15, 0.095]], sides: 12, pos: [0, -0.2, 0], color: AL.brass, shade: 0.72, mat: 'metal' },
  ...[30, 90, 150, 210, 270, 330].map((a): PartDef => ({ shape: 'loft', bone: b, path: [[Math.sin(a / 57.3) * 0.12, -0.31, Math.cos(a / 57.3) * 0.12, 0.007], [Math.sin(a / 57.3) * 0.166, -0.2, Math.cos(a / 57.3) * 0.166, 0.016], [Math.sin(a / 57.3) * 0.15, -0.12, Math.cos(a / 57.3) * 0.15, 0.005]], sides: 4, subdiv: 0, color: 'accent', emissive: 0.75 })),
  ...[0, 60, 120, 180, 240, 300].map((a): PartDef => ({ shape: 'loft', bone: b, path: [[Math.sin((a * Math.PI) / 180) * 0.152, -0.175, Math.cos((a * Math.PI) / 180) * 0.152, 0.012], [Math.sin((a * Math.PI) / 180) * 0.15, -0.1, Math.cos((a * Math.PI) / 180) * 0.15, 0.012]], sides: 4, color: AL.brass, mat: 'metal' })),
  { shape: 'lathe', bone: b, profile: [[0.16, 0.085], [0.12, 0.13], [0.05, 0.16], [0.035, 0.22], [0.0, 0.27]], sides: 12, lobes: 6, lobeDepth: 0.08, pos: [0, -0.2, 0], color: AL.brass, mat: 'metal', shade: 0.9 },
  ...flames(b, [0, 0.03, 0], 0.045, 0.15, 2, 5),
];

export const aschenseherin: ModelRecipe = {
  archetype: 'floater',
  proportions: { hipY: 1.02, chestY: 1.3, neckY: 1.52, headY: 1.6, shoulderW: 0.19, shoulderY: 1.46, upperArm: 0.29, foreArm: 0.28, tailSeg: 0.28 },
  palette: { ...AL_PALETTE, base: AL.ash, secondary: AL.ashDark },
  scale: 1.0,
  glow: 1.6,
  height: 2.0,
  shadowRadius: 0.56,
  anim: { set: 'al_seherin', walkSpeed: 1.0, runSpeed: 2.6, hover: 0.12, bob: 0.05, lean: 8 },
  chains: [
    { name: 'veil', bone: 'head', pos: [0, 0.1, -0.13], dir: [0, -1, -0.32], segments: 5, segLen: 0.27, stiffness: 24, damping: 5, drag: 1.4, sway: 5 },
    { name: 'wisp_l', bone: 'head', pos: [0.13, 0.04, -0.06], dir: [0.28, -1, -0.2], segments: 4, segLen: 0.27, stiffness: 20, damping: 5, drag: 1.5, sway: 6 },
    { name: 'wisp_r', bone: 'head', pos: [-0.13, 0.04, -0.06], dir: [-0.28, -1, -0.2], segments: 4, segLen: 0.27, stiffness: 20, damping: 5, drag: 1.5, sway: 6 },
    { name: 'censer', bone: 'hand_R', pos: [0.06, -0.08, 0.05], dir: [0, -1, 0], segments: 3, segLen: 0.17, stiffness: 14, damping: 2.2, drag: 1.6, sway: 5, hang: 0.95 },
  ],
  parts: [
    torso([[0, -0.1, 0, 0.12, 0.1], [0, 0.04, 0, 0.115, 0.1], [0, 0.26, 0.0, 0.16, 0.12], [0, 0.46, 0, 0.07, 0.07]], ['hips', 'hips', 'chest', 'chest'], { color: AL.ashDark, mat: 'cloth', sides: 8 }),
    // robe: pleats that spiral down and tear into strips over nothing
    { shape: 'lathe', bone: 'hips', profile: [[0.36, -0.62], [0.27, -0.36], [0.18, -0.1], [0.13, 0.08]], sides: 24, subdiv: 1, lobes: 8, lobeDepth: 0.16, lobeTwist: 40, lobeFade: 0.6, color: AL.ashDark, mat: 'cloth' },
    tufts('hips', [0, -0.5, 0], 0.27, 0.25, [{ y: 0.12, k: 0.9, n: 13, len: 0.4, droop: 78, w: 0.2 }, { y: 0.0, k: 1.05, n: 15, len: 0.5, droop: 82, w: 0.16 }], { color: AL.ashDeep, mat: 'cloth', seed: 4 }),
    tufts('tail_0', [0, -0.06, 0], 0.16, 0.15, [{ y: 0, n: 9, len: 0.6, droop: 84, w: 0.12 }], { color: AL.ashDark, mat: 'cloth', seed: 9 }),
    band('hips', [0, 0.05, 0], 0.128, 0.11, 0.03, AL.soot, { mat: 'cloth' }),
    // hood: deep, peaked, black inside
    { shape: 'loft', bone: 'head', path: [[0, -0.12, 0.0, 0.13, 0.12], [0, -0.02, 0.0, 0.165, 0.165], [0, 0.1, -0.02, 0.155, 0.165], [0, 0.2, -0.07, 0.09, 0.11], [0, 0.27, -0.15, 0.025, 0.03]], sides: 11, subdiv: 1, color: AL.ash, mat: 'cloth' },
    { shape: 'loft', bone: 'head', path: [[0, -0.12, 0.09, 0.03, 0.03], [0, -0.03, 0.115, 0.095, 0.07], [0, 0.07, 0.105, 0.09, 0.07], [0, 0.135, 0.06, 0.03, 0.03]], sides: 9, subdiv: 0, color: AL.black, mat: 'cloth' },
    { shape: 'loft', bone: 'head', path: [[0.03, -0.17, 0.11, 0.018, 0.02], [0.125, -0.03, 0.13, 0.026, 0.026], [0.105, 0.08, 0.135, 0.026, 0.026], [0, 0.175, 0.12, 0.024, 0.026]], sides: 5, subdiv: 1, color: AL.ash, shade: 1.12, mat: 'cloth', mirror: true },
    ...[-24, 0, 24].map((a, i): PartDef => tine('head', [[Math.sin(a / 57.3) * 0.1, 0.17, 0.02], [Math.sin(a / 57.3) * 0.2, 0.32 + (i === 1 ? 0.05 : 0), -0.06], [Math.sin(a / 57.3) * 0.2, 0.44 + (i === 1 ? 0.08 : 0), -0.18]], 0.022, { color: AL.soot, mat: 'metal', sides: 5 })),
    { shape: 'ribbon', bone: '', chain: 'veil', width: 0.34, width2: 0.72, cols: 9, folds: 3, foldDepth: 0.06, bow: 0.1, rows: 1, jag: 1, color: AL.ash, mat: 'cloth' },
    { shape: 'ribbon', bone: '', chain: 'wisp_l', width: 0.16, width2: 0.24, across: 'z', cols: 4, folds: 1.5, foldDepth: 0.04, jag: 1, color: AL.ash, shade: 0.88, mat: 'cloth' },
    { shape: 'ribbon', bone: '', chain: 'wisp_r', width: 0.16, width2: 0.24, across: 'z', cols: 4, folds: 1.5, foldDepth: 0.04, jag: 1, color: AL.ash, shade: 0.88, mat: 'cloth' },
    // sleeves like bells, thin soot hands
    arm(0.29, 0.28, [0.06, 0.062, 0.055, 0.075, 0.1], { color: AL.ash, mat: 'cloth', sides: 7 }),
    tufts('forearm_L', [0, -0.22, 0], 0.08, 0.08, [{ y: 0, n: 7, len: 0.24, droop: 80, w: 0.24 }], { color: AL.ashDark, mat: 'cloth', seed: 14 }),
    tufts('forearm_R', [0, -0.22, 0], 0.08, 0.08, [{ y: 0, n: 7, len: 0.24, droop: 80, w: 0.24 }], { color: AL.ashDark, mat: 'cloth', seed: 15 }),
    { shape: 'rbox', bone: 'hand_L', size: [0.05, 0.09, 0.05], round: 0.6, segs: 0, pos: [0, -0.05, 0], color: AL.soot, mat: 'skin', mirror: true },
    ...[-0.018, 0.004, 0.024].map((x): PartDef => tine('hand_L', [[x, -0.09, 0.01], [x * 1.8, -0.15, 0.03], [x * 1.8, -0.2, 0.02]], 0.011, { color: AL.soot, mat: 'skin', sides: 4, subdiv: 0, mirror: true })),
    // three chains, one censer
    ...[-1, 0, 1].map((k): PartDef => ({ shape: 'chain', bone: '', chain: 'censer', link: { shape: 'loft', bone: '', path: [[k * 0.03, 0, k === 0 ? 0.04 : -0.02, 0.008], [k * 0.045, -0.085, k === 0 ? 0.05 : -0.03, 0.012], [k * 0.055, -0.17, k === 0 ? 0.06 : -0.035, 0.008]], sides: 4, color: AL.iron, mat: 'metal' } })),
    ring('hand_R', [0.06, -0.09, 0.05], [0, 0, 0], 0.035, { long: 1 }),
    ...censer('censer_2'),
  ],
  portrait: { yaw: 18, center: 0.62, zoom: 1.0 },
};
