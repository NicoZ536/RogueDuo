/** fi_schemen — a citizen's shadow that stepped out of the queue: smoke for legs, a bone mask, arms that are too long. */
import { torso, tufts } from '../../anatomy';
import type { ModelRecipe, Proportions } from '../../types';
import { FI_PALETTE, FM, claws, mask } from './shared';

export const SHADE: Proportions = { hipY: 0.84, hipW: 0.09, spineY: 0.95, chestY: 1.14, neckY: 1.36, headY: 1.4, headZ: 0.09, shoulderW: 0.21, shoulderY: 1.31, upperArm: 0.36, foreArm: 0.38, thigh: 0.4, shin: 0.36 };

export const schemen: ModelRecipe = {
  archetype: 'humanoid',
  proportions: SHADE,
  palette: { ...FI_PALETTE, base: 0x4f4560 },
  height: 1.68,
  scale: 1.02,
  glow: 1.9,
  shadowRadius: 0.4,
  anim: { set: 'fi_schemen', walkSpeed: 1.6, runSpeed: 4.6, lean: 7 },
  chains: [
    { name: 'smoke', bone: 'hips', pos: [0, -0.18, -0.1], dir: [0, -0.62, -1], segments: 4, segLen: 0.23, stiffness: 20, damping: 4.5, drag: 1.7, sway: 9 },
    { name: 'veil', bone: 'head', pos: [0, 0.16, -0.12], dir: [0, -1, -0.42], segments: 3, segLen: 0.2, stiffness: 26, damping: 5, drag: 1.5, sway: 5 },
  ],
  parts: [
    // one continuous shroud from the bowed neck to the hem; nothing under it
    torso([[0, -0.3, -0.01, 0.17, 0.16], [0, -0.06, 0, 0.13, 0.115], [0, 0.14, 0, 0.115, 0.1], [0, 0.32, -0.005, 0.185, 0.13], [0, 0.45, 0.0, 0.17, 0.115], [0, 0.55, 0.045, 0.07, 0.07]], ['hips', 'hips', 'spine', 'chest', 'chest', 'chest'], { color: 'base', mat: 'cloth', sides: 9 }),
    { shape: 'lathe', bone: 'hips', profile: [[0.21, -0.72], [0.25, -0.55], [0.2, -0.36], [0.155, -0.18]], sides: 12, lobes: 6, lobeDepth: 0.2, lobeFade: 0.8, squash: [1, 1], color: 'base', mat: 'cloth', shade: 0.8, legs: 0.75 },
    tufts('hips', [0, -0.6, -0.02], 0.22, 0.22, [{ y: 0, n: 9, len: 0.26, droop: 76, w: 0.32 }], { color: 'base', mat: 'cloth', shade: 0.66, seed: 4, vary: 0.4 }),
    { shape: 'ribbon', bone: '', chain: 'smoke', width: 0.34, width2: 0.12, cols: 5, folds: 1.5, foldDepth: 0.05, jag: 1, color: 'base', shade: 0.66 },
    // cloth drawn over the skull, the mask set into it like a plate into a wall
    { shape: 'loft', bone: 'head', path: [[0, -0.1, -0.05, 0.09, 0.09], [0, 0.03, -0.02, 0.145, 0.15], [0, 0.17, -0.03, 0.15, 0.16], [0, 0.29, -0.06, 0.08, 0.1]], sides: 8, subdiv: 0, capEnd: 'round', color: 'base', mat: 'cloth', shade: 0.78 },
    { shape: 'ribbon', bone: '', chain: 'veil', width: 0.26, width2: 0.4, cols: 5, folds: 1.5, foldDepth: 0.04, bow: 0.05, jag: 1, color: 'secondary', shade: 0.72 },
    ...mask('head', [0, 0.1, 0.09], 1.02, [-8, 0, 0], { slit: 1.25 }),
    // shoulders: torn collar
    tufts('chest', [0, 0.2, 0.02], 0.17, 0.12, [{ y: 0, n: 9, len: 0.24, droop: 52, w: 0.34 }], { color: 'secondary', mat: 'cloth', shade: 0.92, seed: 9, vary: 0.4 }),
    // arms: sleeves that thin out into bone
    { shape: 'loft', bone: 'upperarm_L', path: [[0, 0.03, 0, 0.075], [0, -0.16, 0, 0.066], [0, -0.33, 0, 0.055], [0, -0.39, 0, 0.056], [0, -0.52, 0, 0.076], [0.0, -0.6, -0.02, 0.05]], bones: ['upperarm_L', 'upperarm_L', 'upperarm_L', 'forearm_L', 'forearm_L', 'forearm_L'], sides: 6, subdiv: 0, capEnd: 'flat', color: 'base', mat: 'cloth', mirror: true },
    { shape: 'loft', bone: 'forearm_L', path: [[0, -0.18, 0, 0.026], [0, -0.38, 0, 0.034]], sides: 5, subdiv: 0, color: FM.boneMid, mat: 'bone', mirror: true },
    ...claws('hand_L', [0, 0.0, 0.01], 4, 0.25, 0.022, 0.17, { mirror: true, curl: 0.4 }),
  ],
  portrait: { yaw: 22, center: 0.76, zoom: 0.94 },
};
