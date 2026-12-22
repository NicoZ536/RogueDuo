/** al_glutsoldat — hollow line infantry: plate skirt, great helm, a short sword whose edge still glows from the forge. */
import { arm, boot, leg, torso } from '../../anatomy';
import { place } from '../../compose';
import type { ModelRecipe, PartDef } from '../../types';
import { inHand } from '../../weapons';
import { AL, AL_PALETTE, band, greatHelm, lame, slab, tag } from './shared';

/** Infantry sword in weapon space: broad, clipped point, one glowing edge. */
export const emberSword = (len: number, w: number): PartDef[] => [
  { shape: 'loft', bone: '', path: [[0, -0.13, 0, 0.03], [0, -0.1, 0, 0.034], [0, -0.08, 0, 0.02], [0, 0.07, 0, 0.022]], sides: 6, color: AL.leatherDark, mat: 'leather' },
  { shape: 'extrude', bone: '', outline: [[-0.13, 0.05], [0, 0.075], [0.13, 0.05], [0.14, 0.09], [0, 0.12], [-0.14, 0.09]], depth: 0.045, color: AL.brass, mat: 'metal', smooth: 0 },
  { shape: 'extrude', bone: '', outline: [[-w, 0.1], [w * 0.55, 0.1], [w * 0.62, len * 0.8], [-w * 0.2, len], [-w * 1.05, len * 0.86]], depth: 0.03, bevel: 0.01, color: AL.obsidianLight, mat: 'metal', smooth: 0 },
  { shape: 'extrude', bone: '', outline: [[w * 0.5, 0.12], [w * 0.92, 0.13], [w * 1.0, len * 0.8], [-w * 0.18, len * 1.015], [w * 0.52, len * 0.78]], depth: 0.02, color: 'accent', emissive: 0.75, smooth: 0 },
];

/** Skirt of riveted plates to the knee, follows the thighs. */
export const plateSkirt = (r: number, len: number, color: number, n = 9): PartDef[] => [
  { shape: 'lathe', bone: 'hips', profile: [[r * 1.42, -len], [r * 1.3, -len * 0.62], [r * 1.08, -len * 0.2], [r * 0.92, 0.04]], sides: n * 2, lobes: n, lobeDepth: 0.07, squash: [1, 0.86], legs: 0.75, color, mat: 'metal' },
  { shape: 'lathe', bone: 'hips', profile: [[r * 1.24, -len * 0.5], [r * 1.12, -len * 0.18], [r * 0.98, 0.05]], sides: n * 2, lobes: n, lobeDepth: 0.09, squash: [1.03, 0.9], rot: [0, 20, 0], legs: 0.4, color, shade: 1.14, mat: 'metal' },
];

/** Square shoulder shield with the hammer of the marshal. */
const targe: PartDef[] = [
  slab('', [[-0.15, -0.2], [0.13, -0.24], [0.18, 0.02], [0.14, 0.2], [-0.02, 0.24], [-0.17, 0.18]], 0.045, [0, 0, 0], [0, 0, 0], 'metal', { mat: 'metal' }),
  { shape: 'extrude', bone: '', outline: [[-0.02, -0.16], [0.025, -0.16], [0.02, 0.04], [0.09, 0.05], [0.09, 0.13], [-0.085, 0.13], [-0.085, 0.05], [-0.02, 0.04]], depth: 0.02, pos: [0, 0, 0.028], color: AL.brass, mat: 'metal', smooth: 0 },
];

export const glutsoldat: ModelRecipe = {
  archetype: 'humanoid',
  proportions: { hipY: 0.92, hipW: 0.115, spineY: 1.04, chestY: 1.24, neckY: 1.48, headY: 1.55, shoulderW: 0.25, shoulderY: 1.42, upperArm: 0.29, foreArm: 0.28, thigh: 0.43, shin: 0.4 },
  palette: AL_PALETTE,
  scale: 1.0,
  glow: 1.5,
  height: 1.86,
  shadowRadius: 0.48,
  anim: { set: 'al_soldat', walkSpeed: 1.3, runSpeed: 3.4, lean: 4, idleScale: 0.5 },
  chains: [{ name: 'rag', bone: 'chest', pos: [0, 0.14, -0.17], dir: [0, -1, -0.16], segments: 3, segLen: 0.24, stiffness: 46, damping: 8, drag: 1, sway: 2 }],
  parts: [
    torso([[0, -0.1, 0, 0.13, 0.12], [0, 0.04, 0, 0.15, 0.13], [0, 0.18, 0.0, 0.145, 0.125], [0, 0.36, 0, 0.2, 0.15], [0, 0.55, 0, 0.1, 0.1]], ['hips', 'hips', 'spine', 'chest', 'chest'], { color: AL.leatherDark, mat: 'leather', sides: 8 }),
    // cuirass, straight as a post, dented on the left
    { shape: 'loft', bone: 'chest', path: [[0, -0.22, 0.0, 0.158, 0.135], [0, -0.1, 0.015, 0.19, 0.165], [0, 0.05, 0.018, 0.225, 0.18], [0, 0.17, 0.004, 0.19, 0.145], [0, 0.23, 0.0, 0.115, 0.105]], sides: 10, subdiv: 0, power: 2.4, capStart: 'none', color: 'metal', mat: 'metal' },
    slab('chest', [[-0.02, -0.23], [0.02, -0.23], [0.026, 0.0], [0.014, 0.18], [-0.014, 0.18], [-0.026, 0.0]], 0.03, [0, 0, 0.19], [-3, 0, 0], AL.ironLight, { mat: 'metal' }),
    band('hips', [0, 0.06, 0], 0.165, 0.145, 0.03, AL.leatherDark),
    ...plateSkirt(0.175, 0.46, AL.soot),
    // tabard in the marshal's faded red
    { shape: 'extrude', bone: 'hips', outline: [[-0.085, 0.06], [0.085, 0.06], [0.1, -0.38], [0.05, -0.44], [0.015, -0.4], [-0.045, -0.47], [-0.1, -0.41]], depth: 0.016, pos: [0, 0, 0.215], rot: [-13, 0, 0], color: AL.rust, mat: 'cloth', smooth: 0 },
    tag('chest', [0.09, 0.02, 0.196], [-6, 22, 0], 1.0),
    ...greatHelm(),
    lame('upperarm_L', [-0.02, -0.01, 0], [0.145, 0.13, 0.15], [0, 0, -18]),
    lame('upperarm_L', [0.0, -0.075, 0], [0.12, 0.11, 0.125], [0, 0, -24], AL.ironLight),
    ...place(targe, { bone: 'upperarm_L', pos: [0.13, -0.04, 0.02], rot: [0, 74, -6], scale: 0.92 }),
    arm(0.29, 0.28, [0.066, 0.066, 0.05, 0.058, 0.044], { color: AL.leatherDark, mat: 'leather', sides: 6 }),
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.052, -0.25], [0.06, -0.18], [0.08, -0.07]], sides: 8, color: 'metal', mat: 'metal', mirror: true },
    { shape: 'rbox', bone: 'hand_L', size: [0.085, 0.1, 0.1], round: 0.5, segs: 0, pos: [0, -0.05, 0.015], color: 'metal', mat: 'metal', mirror: true },
    leg(0.43, 0.4, [0.088, 0.086, 0.064, 0.074, 0.052], { color: AL.leatherDark, mat: 'leather', sides: 6 }),
    { shape: 'lathe', bone: 'shin_L', profile: [[0.06, -0.34], [0.082, -0.14], [0.078, -0.02]], sides: 8, color: 'metal', mat: 'metal', mirror: true },
    boot(0.28, 0.058, 0.095, { color: AL.soot, mat: 'metal', sides: 6 }),
    { shape: 'ribbon', bone: '', chain: 'rag', width: 0.32, width2: 0.4, cols: 6, folds: 2, foldDepth: 0.03, bow: 0.06, rows: 1, jag: 0.9, color: AL.rust },
  ],
  held: { grip: 'none', parts: inHand(emberSword(0.72, 0.062), 'R', 1) },
  portrait: { yaw: 24, center: 0.68, zoom: 1.0 },
};
