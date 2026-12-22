/** fi_rippenschuetze — a wiry archer behind a bow made of two mismatched ribs, taller than himself. */
import { arm, boot, leg, torso, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef, Proportions } from '../../types';
import { inHand } from '../../weapons';
import { FI_PALETTE, FM, band, femur, hood, ribs, rng } from './shared';

export const ARCHER: Proportions = { hipY: 0.9, hipW: 0.12, spineY: 1.0, chestY: 1.18, neckY: 1.42, headY: 1.47, headZ: 0.05, shoulderW: 0.23, shoulderY: 1.36, upperArm: 0.31, foreArm: 0.32, thigh: 0.44, shin: 0.4 };

/**
 * Bow in weapon space: +Y up along the hand's axis, the belly towards −X (the archer), string on that side.
 * The upper rib is long and strongly bent, the lower one short and thick.
 */
const bow: PartDef[] = [
  { shape: 'loft', bone: '', path: [[0, 0.02, 0, 0.042], [0.1, 0.32, 0, 0.044], [0.13, 0.66, 0, 0.038], [0.04, 1.0, 0, 0.03], [-0.16, 1.24, 0, 0.018], [-0.3, 1.3, 0, 0.008]], sides: 5, subdiv: 1, color: 'bone', mat: 'bone' },
  { shape: 'loft', bone: '', path: [[0, -0.02, 0, 0.05], [0.1, -0.24, 0, 0.056], [0.1, -0.5, 0, 0.046], [-0.05, -0.76, 0, 0.026], [-0.2, -0.82, 0, 0.012]], sides: 5, subdiv: 1, color: FM.boneMid, mat: 'bone' },
  { shape: 'lathe', bone: '', profile: [[0.05, -0.12], [0.06, -0.05], [0.06, 0.05], [0.05, 0.12]], sides: 6, color: FM.leather, mat: 'leather' },
  band('', [0.035, 0.12, 0], 0.05, 0.014, [0, 0, -14], FM.goldLight, 7),
  band('', [0.035, -0.13, 0], 0.055, 0.014, [0, 0, 14], FM.goldLight, 7),
];

/** Finger bones in the quiver. */
const shafts = (): PartDef[] => {
  const q = rng(8);
  return Array.from({ length: 6 }, (_, i): PartDef => {
    const x = (q() - 0.5) * 0.1;
    const z = (q() - 0.5) * 0.08;
    return femur('quiver_0', [x, -0.06, z], [x * 1.9, 0.18 + q() * 0.1, z * 1.9 - 0.02], 0.014, { sides: 4, color: i % 3 === 0 ? FM.boneMid : 'bone' });
  });
};

export const rippenschuetze: ModelRecipe = {
  archetype: 'humanoid',
  proportions: ARCHER,
  palette: FI_PALETTE,
  height: 1.8,
  glow: 1.9,
  shadowRadius: 0.5,
  anim: { set: 'fi_schuetze', walkSpeed: 1.6, runSpeed: 3.8, lean: 4 },
  chains: [
    { name: 'cloak', bone: 'chest', pos: [0.02, 0.2, -0.13], dir: [0, -1, -0.24], segments: 4, segLen: 0.2, stiffness: 30, damping: 5.5, drag: 1.3, sway: 4, hang: 0.4 },
    { name: 'quiver', bone: 'thigh_R', pos: [-0.13, 0.04, -0.04], dir: [-0.12, -1, -0.24], segments: 1, segLen: 0.3, stiffness: 60, damping: 8, drag: 0.6, sway: 1 },
  ],
  parts: [
    torso([[0, -0.12, 0, 0.125, 0.105], [0, 0.02, 0, 0.135, 0.11], [0, 0.17, 0, 0.1, 0.085], [0, 0.34, 0, 0.165, 0.12], [0, 0.48, 0, 0.13, 0.09], [0, 0.56, 0.02, 0.06, 0.06]], ['hips', 'hips', 'spine', 'chest', 'chest', 'chest'], { color: 'dark', mat: 'cloth', sides: 8 }),
    ...ribs('chest', 4, 0.12, 0.085, 0.185, 0.135, 0.017, { gap: 0.2, color: 'bone', widest: 1 }),
    { shape: 'loft', bone: 'chest', path: [[0, 0.15, 0.125, 0.022, 0.014], [0, -0.05, 0.15, 0.024, 0.014], [0, -0.16, 0.13, 0.01, 0.01]], sides: 4, subdiv: 0, color: 'bone', mat: 'bone' },
    { shape: 'lathe', bone: 'hips', profile: [[0.23, -0.3], [0.2, -0.14], [0.14, 0.05]], sides: 12, lobes: 6, lobeDepth: 0.16, lobeFade: 0.8, squash: [1, 0.85], color: 'base', mat: 'cloth', shade: 0.92, legs: 0.7 },
    tufts('hips', [0, -0.27, 0], 0.21, 0.18, [{ y: 0, n: 9, len: 0.13, droop: 72, w: 0.4 }], { color: 'base', mat: 'cloth', shade: 0.8, seed: 3 }),
    band('hips', [0, 0.04, 0], 0.142, 0.022, [0, 0, 6], FM.leather, 9),
    ...hood('head', 0.135, { color: 'secondary', peak: 0.3 }),
    { shape: 'loft', bone: 'head', path: [[0, -0.05, 0.07, 0.045, 0.04], [0, 0.03, 0.075, 0.07, 0.05], [0, 0.11, 0.06, 0.07, 0.045]], sides: 6, subdiv: 0, color: 'bone', mat: 'bone' },
    { shape: 'loft', bone: 'head', path: [[-0.06, 0.07, 0.1, 0.006], [-0.03, 0.063, 0.125, 0.015, 0.012], [0.0, 0.06, 0.13, 0.004], [0.03, 0.063, 0.125, 0.015, 0.012], [0.06, 0.07, 0.1, 0.006]], sides: 4, subdiv: 0, color: 'accent', emissive: 1 },
    tufts('chest', [0, 0.19, 0], 0.17, 0.12, [{ y: 0, n: 10, len: 0.2, droop: 58, w: 0.36 }], { color: 'secondary', mat: 'cloth', seed: 14, vary: 0.35 }),
    { shape: 'ribbon', bone: '', chain: 'cloak', width: 0.34, width2: 0.5, cols: 6, folds: 2, foldDepth: 0.045, bow: 0.06, jag: 1, color: 'secondary', shade: 0.82 },
    // quiver on the right thigh
    { shape: 'loft', bone: 'quiver_0', path: [[0.03, -0.34, -0.02, 0.05], [0, -0.1, 0, 0.066], [-0.012, 0.02, 0.008, 0.074]], sides: 6, subdiv: 0, capEnd: 'none', color: FM.leather, mat: 'leather' },
    ...shafts(),
    arm(0.31, 0.32, [0.06, 0.058, 0.043, 0.05, 0.036], { color: FM.clothLight, mat: 'cloth', sides: 6 }),
    { shape: 'loft', bone: 'forearm_L', path: [[0, -0.05, -0.012, 0.055], [0, -0.18, -0.016, 0.066, 0.06], [0, -0.3, 0, 0.044]], sides: 6, subdiv: 0, color: 'bone', mat: 'bone' },
    { shape: 'rbox', bone: 'hand_L', size: [0.07, 0.1, 0.08], round: 0.6, segs: 0, pos: [0, -0.04, 0.01], color: FM.leather, mat: 'leather', mirror: true },
    leg(0.44, 0.4, [0.085, 0.082, 0.058, 0.066, 0.045], { color: 'dark', mat: 'cloth', sides: 6, fwd: 0.03 }),
    { shape: 'loft', bone: 'shin_L', path: [[0, 0.05, 0.03, 0.062, 0.05], [0, -0.1, 0.01, 0.075], [0, -0.34, 0.0, 0.055]], sides: 6, subdiv: 0, color: FM.leather, mat: 'leather', mirror: true },
    boot(0.3, 0.06, 0.09, { color: FM.leather, mat: 'leather', sides: 5 }),
    ...inHand(bow, 'L', 1),
    // the string: a straight crimson line between the tips
    ...inHand([{ shape: 'loft', bone: '', path: [[-0.29, 1.29, 0, 0.011], [-0.26, 0.2, 0, 0.011], [-0.2, -0.81, 0, 0.011]], sides: 3, subdiv: 0, capStart: 'none', capEnd: 'none', color: 'accent', emissive: 1 }], 'L', 1),
  ],
  portrait: { yaw: 26, center: 0.76, zoom: 0.96 },
};
