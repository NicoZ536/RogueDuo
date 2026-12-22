/** al_russklinge — a blade fighter burnt down to his smoke: crouched, torn into rags of soot, two splinters of obsidian. */
import { arm, tine, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef } from '../../types';
import { inHand } from '../../weapons';
import { AL, AL_PALETTE, band, seam } from './shared';

const splinter: PartDef[] = [
  { shape: 'loft', bone: '', path: [[0, -0.1, 0, 0.022], [0, 0.05, 0, 0.026]], sides: 5, color: AL.leatherDark, mat: 'leather' },
  { shape: 'extrude', bone: '', outline: [[-0.05, 0.04], [0.045, 0.05], [0.07, 0.2], [0.05, 0.44], [0.0, 0.66], [-0.035, 0.36], [-0.065, 0.22]], depth: 0.034, bevel: 0.012, color: AL.obsidianLight, mat: 'stone', gloss: 0.7, smooth: 0 },
  { shape: 'extrude', bone: '', outline: [[0.042, 0.08], [0.072, 0.2], [0.053, 0.44], [0.0, 0.68], [0.028, 0.42], [0.042, 0.2]], depth: 0.044, color: 'accent', emissive: 0.75, smooth: 0 },
];
const SMOKE = 0x6a6268;
/** Rags of smoke around a body segment, streaming backwards. */
const rags = (bone: string, y: number, rx: number, rz: number, n: number, len: number, droop: number, seed: number, color: number = SMOKE): PartDef => tufts(bone, [0, y, -0.02], rx, rz, [{ y: 0, n, len, droop, w: 0.2 }], { color, mat: 'fur', seed, vary: 0.5 });

export const russklinge: ModelRecipe = {
  archetype: 'humanoid',
  proportions: { hipY: 0.72, hipW: 0.12, spineY: 0.85, chestY: 1.06, chestZ: 0.06, neckY: 1.28, headY: 1.33, headZ: 0.14, shoulderW: 0.24, shoulderY: 1.22, upperArm: 0.32, foreArm: 0.32, thigh: 0.4, shin: 0.38 },
  palette: { ...AL_PALETTE, base: SMOKE, secondary: AL.soot },
  scale: 1.0,
  glow: 1.7,
  height: 1.6,
  shadowRadius: 0.5,
  anim: { set: 'al_russ', walkSpeed: 1.8, runSpeed: 4.6, lean: 16, idleScale: 1.6 },
  chains: [
    { name: 'smoke', bone: 'hips', pos: [0, 0.02, -0.1], dir: [0, -0.72, -0.7], segments: 4, segLen: 0.23, stiffness: 18, damping: 4, drag: 1.8, sway: 8 },
    { name: 'scarf_l', bone: 'neck', pos: [0.07, 0.03, -0.1], dir: [0.5, -1, -0.5], segments: 4, segLen: 0.17, stiffness: 16, damping: 4, drag: 1.9, sway: 9 },
    { name: 'scarf_r', bone: 'neck', pos: [-0.06, 0.05, -0.1], dir: [-0.4, -1, -0.7], segments: 5, segLen: 0.17, stiffness: 14, damping: 4, drag: 2, sway: 11 },
  ],
  parts: [
    // segments with air between them: hips, waist, chest — held together by nothing but anger
    { shape: 'loft', bone: 'hips', path: [[0, -0.1, 0.0, 0.05, 0.05], [0, 0.0, 0.0, 0.135, 0.11], [0, 0.07, 0.01, 0.06, 0.06]], sides: 8, subdiv: 0, noise: [0.02, 9, 2], color: AL.soot, mat: 'cloth' },
    { shape: 'loft', bone: 'spine', path: [[0, -0.02, 0.01, 0.045, 0.045], [0, 0.06, 0.02, 0.105, 0.09], [0, 0.13, 0.03, 0.05, 0.05]], sides: 8, subdiv: 0, noise: [0.02, 9, 4], color: SMOKE, mat: 'cloth' },
    { shape: 'loft', bone: 'chest', path: [[0, -0.13, 0.0, 0.07, 0.06], [0, 0.0, 0.01, 0.18, 0.135], [0, 0.12, 0.0, 0.2, 0.13], [0, 0.2, 0.02, 0.09, 0.08]], sides: 9, subdiv: 0, noise: [0.02, 8, 6], color: AL.soot, mat: 'cloth' },
    { shape: 'loft', bone: 'chest', path: [[0.17, 0.12, 0.06, 0.018, 0.03], [0.0, 0.0, 0.155, 0.018, 0.034], [-0.15, -0.1, 0.07, 0.014, 0.028]], sides: 5, subdiv: 1, color: AL.leather, mat: 'leather' },
    // he is still burning inside: ember seams over chest and back, two eyes in the cowl
    seam('chest', [[-0.13, 0.14, 0.1], [-0.03, 0.06, 0.16], [0.02, -0.05, 0.155], [0.12, -0.1, 0.1]], 0.02),
    seam('chest', [[0.12, 0.16, -0.08], [0.04, 0.1, -0.15], [-0.05, 0.02, -0.15], [-0.1, -0.1, -0.09]], 0.024),
    seam('spine', [[-0.09, 0.05, 0.06], [0, 0.07, 0.12], [0.09, 0.04, 0.06]], 0.016),
    { shape: 'sphere', bone: 'head', r: 0.02, detail: 0, squash: [1.3, 0.8, 0.8], pos: [0.036, 0.012, 0.128], color: 'accent', emissive: 1, mirror: true },
    rags('chest', 0.06, 0.19, 0.13, 14, 0.3, 52, 3),
    rags('chest', 0.16, 0.13, 0.1, 10, 0.24, 18, 8, AL.soot),
    rags('spine', 0.05, 0.1, 0.09, 9, 0.24, 60, 5, AL.soot),
    rags('hips', 0.0, 0.13, 0.11, 13, 0.4, 70, 6, 0x857b7d),
    rags('hips', -0.05, 0.1, 0.09, 9, 0.46, 82, 16, AL.soot),
    // cowl drawn into a point, darkness inside
    { shape: 'loft', bone: 'head', path: [[0, -0.09, 0.0, 0.08, 0.08], [0, 0.0, 0.0, 0.118, 0.125], [0, 0.09, -0.03, 0.1, 0.115], [0, 0.14, -0.12, 0.05, 0.05], [0, 0.13, -0.26, 0.012, 0.012]], sides: 9, subdiv: 1, color: SMOKE, mat: 'cloth' },
    { shape: 'loft', bone: 'head', path: [[0, -0.07, 0.07, 0.03, 0.02], [0, 0.0, 0.08, 0.075, 0.05], [0, 0.065, 0.055, 0.05, 0.04]], sides: 7, color: AL.black, mat: 'cloth' },
    band('neck', [0, 0.0, 0.0], 0.115, 0.105, 0.045, AL.ashDark, { mat: 'cloth', rot: [12, 0, 6] }),
    { shape: 'ribbon', bone: '', chain: 'scarf_l', width: 0.12, width2: 0.16, cols: 4, folds: 1.5, foldDepth: 0.03, jag: 1, color: AL.ashDark },
    { shape: 'ribbon', bone: '', chain: 'scarf_r', width: 0.12, width2: 0.2, cols: 4, folds: 1.5, foldDepth: 0.03, jag: 1, color: AL.ashDark, shade: 0.85 },
    { shape: 'ribbon', bone: '', chain: 'smoke', width: 0.3, width2: 0.5, cols: 7, folds: 3, foldDepth: 0.06, rows: 1, jag: 1, color: SMOKE, mat: 'fur' },
    // arms: sinew under strips of cloth
    arm(0.32, 0.32, [0.055, 0.052, 0.038, 0.05, 0.036], { color: AL.soot, mat: 'cloth', sides: 6 }),
    ...[-0.1, -0.17, -0.24].map((y, i): PartDef => ({ shape: 'torus', bone: 'forearm_L', r: 0.046 - i * 0.003, tube: 0.014, segs: 7, sides: 3, pos: [0, y, 0], rot: [i * 8, 0, 9], color: AL.ashDark, mat: 'cloth', mirror: true })),
    ...(['upperarm_L', 'upperarm_R'] as const).map((b, i): PartDef => rags(b, -0.02, 0.06, 0.06, 6, 0.24, 40, 20 + i)),
    { shape: 'rbox', bone: 'hand_L', size: [0.065, 0.09, 0.075], round: 0.6, segs: 0, pos: [0, -0.05, 0.01], color: AL.leatherDark, mat: 'leather', mirror: true },
    // legs thin out into smoke below the knee
    { shape: 'loft', bone: 'thigh_L', path: [[0, 0.04, 0, 0.085], [0, -0.18, 0.02, 0.075], [0, -0.36, 0.03, 0.05], [0, -0.44, 0.03, 0.05], [0, -0.6, -0.01, 0.045], [0, -0.76, 0.0, 0.02]], bones: ['thigh_L', 'thigh_L', 'thigh_L', 'shin_L', 'shin_L', 'foot_L'], sides: 6, color: AL.soot, mat: 'cloth', mirror: true },
    ...(['shin_L', 'shin_R'] as const).map((b, i): PartDef => rags(b, -0.08, 0.045, 0.045, 7, 0.3, 66, 30 + i)),
    tine('foot_L', [[0, 0.04, -0.03], [0, 0.0, 0.06], [0, -0.03, 0.2]], 0.045, { color: AL.leatherDark, mat: 'leather', sides: 5, subdiv: 0, mirror: true }),
  ],
  held: { grip: 'none', parts: [...inHand(splinter, 'R', 1.05), ...inHand(splinter, 'L', 1.05)] },
  portrait: { yaw: 32, center: 0.6, zoom: 1.0 },
};
