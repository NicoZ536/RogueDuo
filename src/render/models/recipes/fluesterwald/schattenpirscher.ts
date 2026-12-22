/**
 * fw_schattenpirscher — a hunter the shadow never gave back: lean, hooded, wrapped in torn cloth the colour of dusk.
 * Narrow antelope mask, two sickles. From above: a black arrow head with one pale stroke in it.
 */
import { arm, boot, leg, tine, torso, tufts } from '../../anatomy';
import { place } from '../../compose';
import type { ModelRecipe, PartDef } from '../../types';
import { FW_PALETTE } from './shared';
import { inHand } from '../../weapons';

/** Sickle in weapon space: grip at the origin, blade sweeping forward from +Y. */
const sickle: PartDef[] = [
  { shape: 'loft', bone: '', path: [[0, -0.16, 0, 0.018], [0, 0.02, 0, 0.022], [0, 0.2, -0.01, 0.02]], sides: 6, color: 'dark', mat: 'wood' },
  { shape: 'torus', bone: '', r: 0.026, tube: 0.011, segs: 6, sides: 3, pos: [0, 0.18, 0], color: 'metal' },
  // blade in the YZ plane, edge towards +Z
  { shape: 'extrude', bone: '', outline: [[0.03, 0.16], [0.02, 0.36], [-0.05, 0.56], [-0.19, 0.72], [-0.38, 0.8], [-0.58, 0.77], [-0.4, 0.73], [-0.24, 0.63], [-0.13, 0.48], [-0.07, 0.32], [-0.045, 0.16]], depth: 0.026, bevel: 0.01, rot: [0, 90, 0], color: 'metal', gloss: 0.8 },
  { shape: 'extrude', bone: '', outline: [[-0.075, 0.33], [-0.135, 0.48], [-0.245, 0.62], [-0.4, 0.722], [-0.26, 0.6], [-0.155, 0.47], [-0.1, 0.33]], depth: 0.012, rot: [0, 90, 0], color: 'accent', emissive: 0.7, smooth: 0 },
];

export const schattenpirscher: ModelRecipe = {
  archetype: 'humanoid',
  proportions: { hipY: 0.98, hipW: 0.1, spineY: 1.1, chestY: 1.29, neckY: 1.53, headY: 1.59, headZ: 0.07, shoulderW: 0.21, shoulderY: 1.48, upperArm: 0.33, foreArm: 0.32, thigh: 0.48, shin: 0.44 },
  palette: { ...FW_PALETTE, base: 0x37344a, secondary: 0x4d4260, metal: 0xa3a6ae, skin: 0x4a4650, accent: 0x44e6cf, dark: 0x201c2a },
  scale: 1.0,
  glow: 1.5,
  height: 2.0,
  shadowRadius: 0.46,
  anim: { walkSpeed: 1.7, runSpeed: 5.0, lean: 20, idleScale: 0.8 },
  chains: [
    { name: 'cloak', bone: 'chest', pos: [0, 0.16, -0.13], dir: [0, -1, -0.32], segments: 5, segLen: 0.25, stiffness: 26, damping: 5, drag: 1.5, sway: 5 },
    { name: 'scarf', bone: 'neck', pos: [0.07, 0.0, -0.09], dir: [0.25, -0.35, -1], segments: 4, segLen: 0.2, stiffness: 18, damping: 4, drag: 1.8, sway: 9 },
  ],
  parts: [
    torso([[0, -0.1, 0, 0.115, 0.095], [0, 0.04, 0, 0.115, 0.095], [0, 0.18, 0, 0.1, 0.085], [0, 0.36, 0.01, 0.155, 0.115], [0, 0.5, 0.02, 0.13, 0.1], [0, 0.57, 0.04, 0.06, 0.06]], ['hips', 'hips', 'spine', 'chest', 'chest', 'chest'], { color: 'dark', mat: 'leather', sides: 8, subdiv: 1 }),
    // crossed straps, belt with trophies
    { shape: 'loft', bone: 'chest', path: [[-0.13, 0.15, 0.08, 0.022, 0.012], [-0.03, 0.04, 0.128, 0.024, 0.012], [0.08, -0.1, 0.105, 0.024, 0.012], [0.115, -0.2, 0.03, 0.022, 0.012]], side: [0.7, 0.7, 0], sides: 5, subdiv: 1, color: 0x6a5140, mat: 'leather' },
    { shape: 'torus', bone: 'hips', r: 0.122, tube: 0.02, segs: 12, sides: 3, scale: [1, 1.3, 0.86], pos: [0, 0.04, 0], color: 0x6a5140, mat: 'leather' },
    ...[24, -30, 66].map((d, i): PartDef => tine('hips', [[Math.sin((d * Math.PI) / 180) * 0.125, 0.03, Math.cos((d * Math.PI) / 180) * 0.11], [Math.sin((d * Math.PI) / 180) * 0.145, -0.06, Math.cos((d * Math.PI) / 180) * 0.13], [Math.sin((d * Math.PI) / 180) * 0.135, -0.13 - i * 0.02, Math.cos((d * Math.PI) / 180) * 0.125]], 0.018, { sides: 4, subdiv: 0 })),
    // tattered skirts
    tufts('hips', [0, 0.02, 0], 0.13, 0.11, [{ y: -0.03, n: 10, len: 0.42, droop: 80, w: 0.16 }, { y: 0.02, k: 1.04, n: 9, len: 0.28, droop: 72, w: 0.2 }], { color: 'base', mat: 'cloth', seed: 6, vary: 0.3 }),
    // mantle of dead feathers, hood drawn to a beak at the back
    tufts('chest', [0, 0.14, 0.0], 0.2, 0.14, [{ y: 0.0, n: 13, len: 0.27, droop: 58, w: 0.24 }, { y: 0.06, k: 0.82, n: 12, len: 0.24, droop: 38, w: 0.25 }], { color: 'secondary', mat: 'cloth', seed: 3, vary: 0.32 }),
    { shape: 'loft', bone: 'head', path: [[0, 0.03, 0.12, 0.125, 0.15], [0, 0.06, 0.03, 0.155, 0.175], [0, 0.05, -0.09, 0.14, 0.155], [0, 0.03, -0.2, 0.085, 0.09], [0.01, 0.0, -0.33, 0.035, 0.035], [0.02, -0.07, -0.43, 0.004]], side: [1, 0, 0], sides: 9, subdiv: 1, capStart: 'flat', color: 'base', mat: 'cloth' },
    { shape: 'extrude', bone: 'head', outline: [[0.1, -0.09], [0.118, 0.06], [0.07, 0.17], [0, 0.205], [-0.07, 0.17], [-0.118, 0.06], [-0.1, -0.09]], depth: 0.02, pos: [0, 0.01, 0.12], color: 'dark', mat: 'cloth', smooth: 0 },
    // mask: long, cold, two slits
    { shape: 'loft', bone: 'head', path: [[0, 0.15, 0.115, 0.055, 0.025], [0, 0.07, 0.15, 0.085, 0.04], [0, -0.04, 0.185, 0.058, 0.04], [0, -0.16, 0.2, 0.036, 0.03], [0, -0.22, 0.19, 0.012, 0.014]], side: [1, 0, 0], sides: 8, subdiv: 1, color: 'bone' },
    { shape: 'loft', bone: 'head', path: [[0.02, 0.045, 0.192, 0.006, 0.005], [0.046, 0.068, 0.182, 0.015, 0.011], [0.078, 0.1, 0.15, 0.005, 0.004]], sides: 4, subdiv: 0, color: 'accent', emissive: 1, mirror: true },
    { shape: 'extrude', bone: 'head', outline: [[-0.012, -0.1], [0.012, -0.1], [0.018, 0.02], [0, 0.07], [-0.018, 0.02]], depth: 0.014, pos: [0, -0.03, 0.222], rot: [-6, 0, 0], color: 0x9c3036, smooth: 0 },
    tine('head', [[0.055, 0.16, 0.09], [0.1, 0.31, 0.02], [0.12, 0.43, -0.13], [0.1, 0.5, -0.31]], 0.026, { mirror: true, sides: 6, subdiv: 1 }),
    // cloth that has forgotten which way is down
    { shape: 'ribbon', bone: '', chain: 'cloak', width: 0.4, width2: 0.78, cols: 9, folds: 3, foldDepth: 0.05, bow: 0.1, rows: 1, jag: 0.95, color: 'base', shade: 0.9 },
    { shape: 'ribbon', bone: '', chain: 'scarf', width: 0.13, width2: 0.07, cols: 4, folds: 1.5, foldDepth: 0.02, jag: 0.8, color: 0x7c2f3a },
    { shape: 'torus', bone: 'neck', r: 0.105, tube: 0.045, segs: 10, sides: 4, pos: [0, 0.0, 0.02], rot: [12, 0, 0], color: 0x7c2f3a, mat: 'cloth' },
    // limbs: wrapped, thin, too long
    arm(0.33, 0.32, [0.062, 0.058, 0.04, 0.05, 0.034], { color: 'dark', mat: 'leather', sides: 7 }),
    ...[-0.07, -0.15, -0.23].map((y, i): PartDef => ({ shape: 'torus', bone: 'forearm_L', r: 0.046 - i * 0.003, tube: 0.014, segs: 6, sides: 3, pos: [0, y, 0], rot: [i % 2 === 0 ? 14 : -10, 0, 12], color: 0x8a7a68, mat: 'cloth', mirror: true })),
    { shape: 'sphere', bone: 'hand_L', r: 0.048, detail: 0, squash: [0.9, 1.1, 1], pos: [0, -0.04, 0.01], color: 'dark', mat: 'leather', mirror: true },
    leg(0.48, 0.44, [0.085, 0.082, 0.055, 0.062, 0.04], { color: 'base', mat: 'cloth', sides: 8, fwd: 0.02 }),
    ...[-0.1, -0.18, -0.26].map((y, i): PartDef => ({ shape: 'torus', bone: 'shin_L', r: 0.062 - i * 0.005, tube: 0.015, segs: 6, sides: 3, pos: [0, y, 0], rot: [i % 2 === 0 ? 10 : -12, 0, 8], color: 0x8a7a68, mat: 'cloth', mirror: true })),
    boot(0.27, 0.05, 0.085, { color: 'dark', mat: 'leather' }),
    { shape: 'loft', bone: 'shin_L', path: [[0, 0.06, 0.05, 0.02, 0.02], [0, 0.02, 0.075, 0.048, 0.03], [0, -0.09, 0.066, 0.03, 0.02], [0, -0.15, 0.05, 0.006]], side: [1, 0, 0], sides: 6, color: 'bone', mirror: true },
  ],
  held: { grip: 'dual', parts: [...inHand(sickle, 'R', 1.05), ...place(sickle, { bone: 'hand_L', pos: [0, -0.07, 0.03], rot: [90, 0, 0], scale: 0.95 })] },
  portrait: { yaw: -28, center: 0.62, zoom: 1.05 },
};
