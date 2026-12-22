/** al_zundertraeger — sapper bent under a powder keg that lies across his shoulders; the fuse is already lit. */
import { arm, boot, leg, torso, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef } from '../../types';
import { AL, AL_PALETTE, band, flames, tag } from './shared';

const KEG = 0x5e4335;
/** Keg across the shoulders (axis along X). */
const keg: PartDef[] = [
  { shape: 'lathe', bone: 'chest', profile: [[0.0, -0.62], [0.2, -0.62], [0.215, -0.6], [0.265, -0.3], [0.285, 0], [0.265, 0.3], [0.215, 0.6], [0.2, 0.62], [0.0, 0.62]], sides: 14, lobes: 14, lobeDepth: 0.025, pos: [0, 0.34, -0.2], rot: [0, 0, 90], color: KEG, mat: 'wood' },
  ...[-0.52, -0.24, 0.24, 0.52].map((x): PartDef => ({ shape: 'lathe', bone: 'chest', profile: [[1, -0.03], [1.02, 0], [1, 0.03]], sides: 14, squash: [Math.abs(x) > 0.4 ? 0.245 : 0.29, Math.abs(x) > 0.4 ? 0.245 : 0.29], pos: [x, 0.34, -0.2], rot: [0, 0, 90], color: AL.iron, mat: 'metal' })),
  { shape: 'torus', bone: 'chest', r: 0.292, tube: 0.02, segs: 14, sides: 3, pos: [0, 0.34, -0.2], rot: [0, 0, 90], color: 0xa8433f, mat: 'cloth' },
  // bung and lashings
  { shape: 'lathe', bone: 'chest', profile: [[0.07, 0], [0.06, 0.05], [0.03, 0.07]], sides: 8, pos: [0.08, 0.6, -0.27], rot: [-16, 0, 0], color: AL.soot, mat: 'metal' },
  ...[-0.15, 0.15].map((x): PartDef => ({ shape: 'loft', bone: 'chest', path: [[x, 0.08, 0.16, 0.022], [x * 1.05, 0.3, 0.12, 0.022], [x, 0.62, -0.06, 0.02], [x, 0.64, -0.28, 0.02], [x * 0.9, 0.3, -0.5, 0.02], [x * 0.7, -0.02, -0.17, 0.02]], sides: 4, subdiv: 1, color: AL.leather, mat: 'leather' })),
];

export const zundertraeger: ModelRecipe = {
  archetype: 'humanoid',
  proportions: { hipY: 0.86, hipW: 0.13, spineY: 0.98, chestY: 1.16, chestZ: 0.08, neckY: 1.36, headY: 1.38, headZ: 0.24, shoulderW: 0.28, shoulderY: 1.3, upperArm: 0.3, foreArm: 0.29, thigh: 0.41, shin: 0.37 },
  palette: { ...AL_PALETTE, base: AL.leather },
  scale: 1.0,
  glow: 2.0,
  height: 1.8,
  shadowRadius: 0.62,
  anim: { set: 'al_zunder', walkSpeed: 1.6, runSpeed: 3.6, lean: 6 },
  chains: [
    { name: 'fuse', bone: 'chest', pos: [0.08, 0.66, -0.3], dir: [0.12, 0.25, -1], segments: 5, segLen: 0.15, stiffness: 20, damping: 5, drag: 1.5, sway: 7, sag: 30 },
    { name: 'apron', bone: 'hips', pos: [0, 0.03, 0.14], dir: [0, -1, 0.08], segments: 3, segLen: 0.2, stiffness: 50, damping: 8, sway: 2 },
  ],
  parts: [
    torso([[0, -0.12, 0, 0.14, 0.13], [0, 0.03, 0.01, 0.17, 0.155], [0, 0.16, 0.03, 0.165, 0.145], [0, 0.32, 0.07, 0.22, 0.16], [0, 0.48, 0.1, 0.1, 0.1]], ['hips', 'hips', 'spine', 'chest', 'chest'], { color: AL.leather, mat: 'leather', sides: 9 }),
    ...keg,
    { shape: 'chain', bone: '', chain: 'fuse', link: { shape: 'loft', bone: '', path: [[0, 0, 0, 0.017], [0.018, 0.02, -0.08, 0.017], [0.02, 0.037, -0.15, 0.015]], sides: 4, color: AL.ash, mat: 'cloth' } },
    { shape: 'sphere', bone: 'fuse_4', r: 0.05, detail: 0, pos: [0.02, 0.04, -0.16], color: 'accent', emissive: 0.75 },
    ...[0, 72, 144, 216, 288].map((a, i): PartDef => ({ shape: 'crystal', bone: 'fuse_4', r: 0.013, h: 0.24 - (i % 2) * 0.07, pos: [0.02 + Math.sin(a / 57.3) * 0.07, 0.04 + Math.cos(a / 57.3) * 0.07, -0.18], rot: [0, 0, -a], color: 'accent', emissive: 0.75 })),
    // sapper's apron, tools in the belt
    { shape: 'ribbon', bone: '', chain: 'apron', width: 0.34, width2: 0.42, cols: 6, folds: 1, foldDepth: 0.02, bow: -0.05, rows: 1, jag: 0.35, color: AL.leatherDark, mat: 'leather' },
    { shape: 'loft', bone: 'chest', path: [[0, -0.24, 0.12, 0.15, 0.05], [0, -0.05, 0.16, 0.13, 0.05], [0, 0.08, 0.15, 0.09, 0.04]], sides: 8, color: AL.leatherDark, mat: 'leather' },
    band('hips', [0, 0.05, 0.01], 0.18, 0.165, 0.035, AL.soot),
    { shape: 'loft', bone: 'hips', path: [[-0.2, 0.05, 0.05, 0.018], [-0.22, -0.2, 0.06, 0.018]], sides: 5, color: AL.leather, mat: 'wood' },
    { shape: 'rbox', bone: 'hips', size: [0.06, 0.07, 0.15], round: 0.4, segs: 0, pos: [-0.2, 0.08, 0.05], color: AL.iron, mat: 'metal' },
    { shape: 'lathe', bone: 'hips', profile: [[0.045, -0.07], [0.06, 0], [0.04, 0.06]], sides: 7, pos: [0.19, -0.02, 0.06], color: AL.leatherDark, mat: 'leather' },
    { ...tufts('hips', [0, 0.02, 0], 0.16, 0.15, [{ y: 0, n: 10, len: 0.3, droop: 78, w: 0.36 }], { color: AL.leather, mat: 'cloth', seed: 11, arc: [80, 280] }), legs: 0.7 },
    // head pushed forward under the load: skull cap and goggles of black glass
    { shape: 'loft', bone: 'neck', path: [[0, -0.05, -0.12, 0.075], [0, 0.0, 0.0, 0.065], [0, 0.03, 0.03, 0.06]], sides: 7, bones: ['chest', 'neck', 'head'], color: 'skin', mat: 'skin' },
    { shape: 'loft', bone: 'head', path: [[0, -0.09, 0.03, 0.06, 0.06], [0, -0.02, 0.02, 0.092, 0.105], [0, 0.07, 0.0, 0.098, 0.115], [0, 0.14, -0.02, 0.055, 0.065]], sides: 9, color: 'skin', mat: 'skin' },
    { shape: 'shell', bone: 'head', r: [0.11, 0.125, 0.125], az: [0, 360], pol: [0, 76], thickness: 0.012, segs: [11, 3], pos: [0, 0.03, -0.01], rot: [-10, 0, 0], color: AL.leatherDark, mat: 'leather' },
    { shape: 'lathe', bone: 'head', profile: [[0.042, -0.02], [0.044, 0.02], [0.03, 0.028]], sides: 9, pos: [0.045, 0.02, 0.11], rot: [84, 14, 0], color: AL.brass, mat: 'metal', mirror: true },
    { shape: 'lathe', bone: 'head', profile: [[0.03, 0.02], [0.0, 0.024]], sides: 9, pos: [0.045, 0.02, 0.114], rot: [84, 14, 0], color: AL.black, gloss: 0.8, mat: 'metal', mirror: true },
    band('neck', [0, -0.01, -0.02], 0.1, 0.095, 0.045, AL.ashDark, { mat: 'cloth', rot: [30, 0, 0] }),
    tag('chest', [-0.1, -0.03, 0.2], [-10, -12, 4], 1),
    arm(0.3, 0.29, [0.07, 0.07, 0.052, 0.064, 0.046], { color: AL.leather, mat: 'leather', sides: 6 }),
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.052, -0.27], [0.075, -0.1]], sides: 8, color: AL.leatherDark, mat: 'leather', mirror: true },
    { shape: 'rbox', bone: 'hand_L', size: [0.085, 0.1, 0.09], round: 0.6, segs: 0, pos: [0, -0.05, 0.01], color: AL.soot, mat: 'leather', mirror: true },
    leg(0.41, 0.37, [0.1, 0.095, 0.068, 0.08, 0.056], { color: AL.leatherDark, mat: 'cloth', sides: 7, fwd: 0.03 }),
    { shape: 'lathe', bone: 'shin_L', profile: [[0.062, -0.32], [0.085, -0.12], [0.074, -0.02]], sides: 8, color: AL.leather, mat: 'leather', mirror: true },
    boot(0.3, 0.064, 0.105, { color: AL.soot, mat: 'leather', sides: 6 }),
    ...flames('fuse_4', [0.02, 0.05, -0.16], 0.03, 0.12, 1, 1),
  ],
  portrait: { yaw: 34, center: 0.6, zoom: 1.05 },
};
