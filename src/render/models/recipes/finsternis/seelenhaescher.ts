/** fi_seelenhaescher — reaper of souls: all arms and shins, low as a spider, two sickles folded back like wings. */
import { arm, boot, leg, tine, torso, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef, Proportions } from '../../types';
import { inHand } from '../../weapons';
import { FI_PALETTE, FM, band, mask, ribs, rod } from './shared';

export const REAPER: Proportions = { hipY: 0.86, hipZ: -0.08, hipW: 0.12, spineY: 0.98, chestY: 1.16, chestZ: 0.08, neckY: 1.32, headY: 1.33, headZ: 0.22, shoulderW: 0.24, shoulderY: 1.28, upperArm: 0.42, foreArm: 0.44, thigh: 0.5, shin: 0.48 };

/** Sickle: grip along +Y, the blade a hook of 0.85 m that bites towards +Z. */
export const sickle: PartDef[] = [
  rod('', [[0, -0.2, 0], [0, 0.08, 0.01], [0, 0.32, 0]], 0.024, { color: FM.wood }),
  band('', [0, 0.3, 0], 0.036, 0.014, [0, 0, 0], FM.goldLight, 7),
  { shape: 'loft', bone: '', path: [[0, 0.3, -0.05, 0.02, 0.05], [0, 0.46, -0.04, 0.018, 0.075], [0, 0.64, 0.07, 0.016, 0.078], [0, 0.73, 0.26, 0.014, 0.066], [0, 0.68, 0.45, 0.011, 0.045], [0, 0.56, 0.56, 0.006, 0.012]], side: [1, 0, 0], sides: 4, subdiv: 1, capStart: 'flat', color: 0xd8d2cc, mat: 'metal' },
  // the edge holds what it took
  { shape: 'loft', bone: '', path: [[0, 0.42, 0.03, 0.008], [0, 0.565, 0.115, 0.009], [0, 0.645, 0.26, 0.009], [0, 0.61, 0.43, 0.006]], sides: 3, subdiv: 1, color: 'accent', emissive: 0.9 },
];

export const seelenhaescher: ModelRecipe = {
  archetype: 'humanoid',
  proportions: REAPER,
  palette: { ...FI_PALETTE, base: 0x3f3650, secondary: 0x5a4c6a },
  height: 1.75,
  scale: 1,
  glow: 1.6,
  shadowRadius: 0.5,
  anim: { set: 'fi_haescher', walkSpeed: 1.4, runSpeed: 5.4, lean: 9, tempo: 1.1 },
  chains: [
    { name: 'tail_l', bone: 'chest', pos: [0.1, 0.12, -0.16], dir: [0.12, -1, -0.5], segments: 4, segLen: 0.24, stiffness: 20, damping: 4, drag: 1.3, sway: 8, hang: 0.5 },
    { name: 'tail_r', bone: 'chest', pos: [-0.1, 0.12, -0.16], dir: [-0.16, -1, -0.42], segments: 4, segLen: 0.21, stiffness: 20, damping: 4, drag: 1.3, sway: 8, hang: 0.5 },
  ],
  parts: [
    torso([[0, -0.08, -0.08, 0.12, 0.1], [0, 0.12, -0.05, 0.095, 0.085], [0, 0.3, 0.03, 0.16, 0.13], [0, 0.42, 0.08, 0.17, 0.11], [0, 0.47, 0.13, 0.06, 0.06]], ['hips', 'hips', 'spine', 'chest', 'chest'], { color: 'base', mat: 'leather', sides: 8 }),
    ...ribs('chest', 3, 0.06, 0.095, 0.19, 0.15, 0.02, { z: 0.02, gap: 0.5, color: FM.boneMid }),
    // the seam: torn from the left shoulder to the hip and stitched with light
    { shape: 'loft', bone: 'chest', path: [[0.17, 0.12, 0.12, 0.012], [0.07, 0.03, 0.185, 0.02], [-0.02, -0.07, 0.17, 0.018], [-0.1, -0.17, 0.12, 0.01]], sides: 4, subdiv: 1, color: 'accent', emissive: 1 },
    { shape: 'loft', bone: 'chest', path: [[0.24, 0.13, 0.0, 0.05, 0.09], [0.0, 0.2, -0.1, 0.07, 0.07], [-0.24, 0.13, 0.0, 0.05, 0.09]], sides: 6, subdiv: 1, color: 'secondary', mat: 'cloth' },
    { shape: 'ribbon', bone: '', chain: 'tail_l', width: 0.24, width2: 0.16, cols: 4, folds: 1.3, foldDepth: 0.05, jag: 1, color: 'secondary' },
    { shape: 'ribbon', bone: '', chain: 'tail_r', width: 0.24, width2: 0.13, cols: 4, folds: 1.3, foldDepth: 0.05, jag: 1, color: 'base' },
    tufts('hips', [0, 0.0, 0], 0.14, 0.12, [{ y: 0, n: 9, len: 0.34, droop: 78, w: 0.22 }], { color: 'secondary', mat: 'cloth', seed: 4, vary: 0.6 }),
    band('hips', [0, 0.03, 0.0], 0.135, 0.02, [6, 0, 0], FM.goldDark, 10),
    // narrow hooked mask, swept back like a bird skull, a comb of quills down the neck
    { shape: 'loft', bone: 'head', path: [[0, -0.02, -0.12, 0.06, 0.06], [0, 0.05, -0.02, 0.1, 0.11], [0, 0.04, 0.08, 0.075, 0.085]], sides: 7, subdiv: 0, color: FM.clothDark, mat: 'cloth' },
    ...mask('head', [0, 0.01, 0.06], 0.92, [16, 0, 0], { slit: 1.25 }),
    { shape: 'loft', bone: 'head', path: [[0, -0.02, 0.13, 0.05, 0.05], [0, -0.1, 0.2, 0.034, 0.04], [0, -0.22, 0.2, 0.01, 0.014]], sides: 5, subdiv: 0, color: 'bone', mat: 'bone' },
    ...[0, 1, 2, 3].map((i): PartDef => tine('head', [[0, 0.13 - i * 0.035, 0.02 - i * 0.05], [0, 0.24 - i * 0.05, -0.12 - i * 0.05], [0, 0.26 - i * 0.075, -0.27 - i * 0.03]], 0.026, { sides: 4, subdiv: 0, color: i % 2 === 0 ? 'bone' : FM.boneMid })),
    arm(0.42, 0.44, [0.062, 0.058, 0.038, 0.046, 0.03], { color: 'base', mat: 'leather', sides: 6 }),
    ...[-0.06, -0.17, -0.28].map((y): PartDef => band('forearm_L', [0, y, 0], 0.047, 0.012, [0, 0, 8], FM.rag, 6)),
    ...[-0.06, -0.17, -0.28].map((y): PartDef => band('forearm_R', [0, y, 0], 0.047, 0.012, [0, 0, -8], FM.rag, 6)),
    tine('forearm_L', [[0.02, 0.0, -0.03], [0.04, 0.07, -0.12], [0.03, 0.18, -0.17]], 0.03, { mirror: true, sides: 4, subdiv: 0 }),
    { shape: 'rbox', bone: 'hand_L', segs: 0, size: [0.075, 0.12, 0.08], round: 0.5, pos: [0, -0.06, 0.02], color: 'bone', mat: 'bone', mirror: true },
    leg(0.5, 0.48, [0.085, 0.08, 0.046, 0.058, 0.032], { color: FM.clothDark, sides: 6, fwd: 0.03 }),
    { shape: 'loft', bone: 'shin_L', path: [[0, 0.1, 0.05, 0.04, 0.03], [0, 0.0, 0.08, 0.062, 0.035], [0, -0.22, 0.045, 0.03, 0.025]], sides: 5, subdiv: 0, color: 'bone', mat: 'bone', mirror: true },
    boot(0.29, 0.06, 0.1, { color: FM.leather, mat: 'leather', sides: 6 }),
    ...inHand(sickle, 'R', 1),
    ...inHand(sickle, 'L', 1),
  ],
  portrait: { yaw: 34, center: 0.7, zoom: 1.05 },
};
