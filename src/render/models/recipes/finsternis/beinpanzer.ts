/** fi_beinpanzer — a wall on short legs: a whole ribcage for a tower shield, a hip bone for a helmet. */
import { arm, boot, leg, tine, torso, tufts } from '../../anatomy';
import { place } from '../../compose';
import type { ModelRecipe, PartDef, Proportions } from '../../types';
import { inHand } from '../../weapons';
import { FI_PALETTE, FM, band, femur, lame, ribs } from './shared';

export const PANZER: Proportions = { hipY: 0.78, hipW: 0.19, spineY: 0.96, chestY: 1.2, chestZ: 0.0, neckY: 1.5, headY: 1.54, headZ: 0.08, shoulderW: 0.42, shoulderY: 1.42, upperArm: 0.36, foreArm: 0.35, thigh: 0.37, shin: 0.33 };

/** The shield, upright in its own space: centre at the grip, front +Z, 1.75 m high, 1.15 m wide. */
export const cage: PartDef[] = [
  // plates of hide behind the ribs: the dark that lets them stand out
  { shape: 'loft', bone: '', path: [[0, -0.84, 0.0, 0.2, 0.04], [0, -0.5, 0.05, 0.42, 0.09], [0, 0.1, 0.07, 0.5, 0.11], [0, 0.56, 0.03, 0.42, 0.08], [0, 0.74, 0.0, 0.24, 0.04]], sides: 8, subdiv: 0, power: 2.6, color: FM.leather, mat: 'leather', shade: 0.75 },
  // glimmer of what is kept inside
  { shape: 'loft', bone: '', path: [[0, -0.46, 0.13, 0.05, 0.03], [0, -0.08, 0.17, 0.19, 0.05], [0, 0.3, 0.16, 0.16, 0.05], [0, 0.5, 0.11, 0.05, 0.03]], sides: 6, subdiv: 0, color: 'accent', emissive: 1 },
  // breastbone / keel
  { shape: 'loft', bone: '', path: [[0, 0.86, 0.09, 0.07, 0.05], [0, 0.6, 0.2, 0.09, 0.05], [0, 0.0, 0.29, 0.065, 0.045], [0, -0.5, 0.23, 0.05, 0.04], [0, -0.96, 0.08, 0.02, 0.02]], sides: 6, subdiv: 0, color: 'bone', mat: 'bone' },
  ...Array.from({ length: 6 }, (_, i): PartDef => {
    const y = 0.62 - i * 0.24;
    const w = [0.47, 0.57, 0.6, 0.57, 0.49, 0.36][i] as number;
    return { shape: 'loft', bone: '', path: [[0.02, y + 0.06, 0.26 - Math.abs(i - 2) * 0.02, 0.036], [w * 0.55, y + 0.1, 0.25, 0.046], [w * 0.93, y + 0.03, 0.12, 0.05], [w, y - 0.06, -0.05, 0.042], [w * 0.82, y - 0.12, -0.13, 0.022]], sides: 5, subdiv: 0, capStart: 'none', capEnd: 'flat', color: 'bone', mat: 'bone', mirror: true, shade: 1 - (i % 2) * 0.09 };
  }),
  // collar bones reach over the rim like a cornice
  { shape: 'loft', bone: '', path: [[0.03, 0.8, 0.12, 0.05], [0.3, 0.88, 0.12, 0.042], [0.54, 0.98, 0.02, 0.05], [0.64, 1.08, -0.04, 0.018]], sides: 5, subdiv: 0, capStart: 'none', color: FM.boneMid, mat: 'bone', mirror: true },
];

/** A pelvis worn as a helmet: two flaring wings, the holes are the eyes. */
const pelvis: PartDef[] = [
  { shape: 'loft', bone: 'head', path: [[0, -0.12, 0.05, 0.11, 0.1], [0, 0.0, 0.05, 0.15, 0.16], [0, 0.14, 0.02, 0.16, 0.18], [0, 0.26, -0.03, 0.09, 0.11]], sides: 8, subdiv: 0, color: FM.void },
  // wings
  { shape: 'loft', bone: 'head', path: [[0.03, 0.02, 0.2, 0.05, 0.035], [0.14, 0.13, 0.17, 0.1, 0.035], [0.27, 0.25, 0.07, 0.15, 0.035], [0.37, 0.38, -0.05, 0.13, 0.026], [0.41, 0.49, -0.13, 0.04, 0.016]], side: [0, 1, 0], sides: 6, subdiv: 0, color: 'bone', mat: 'bone', mirror: true },
  // sacrum over the crown, pubic arch below the eyes
  { shape: 'loft', bone: 'head', path: [[0, 0.02, 0.23, 0.035, 0.03], [0, 0.17, 0.2, 0.09, 0.05], [0, 0.31, 0.05, 0.12, 0.05], [0, 0.32, -0.12, 0.07, 0.04]], sides: 6, subdiv: 0, color: FM.boneMid, mat: 'bone' },
  { shape: 'loft', bone: 'head', path: [[0.03, -0.03, 0.22, 0.04, 0.03], [0.13, -0.07, 0.19, 0.035, 0.03], [0.21, -0.02, 0.1, 0.04, 0.03], [0.22, 0.1, 0.03, 0.05, 0.03]], sides: 5, subdiv: 0, color: 'bone', mat: 'bone', mirror: true },
  { shape: 'sphere', bone: 'head', r: 0.032, detail: 0, pos: [0.085, 0.035, 0.175], squash: [1.4, 0.8, 0.6], color: 'accent', emissive: 1, mirror: true },
];

export const beinpanzer: ModelRecipe = {
  archetype: 'heavy',
  proportions: PANZER,
  palette: FI_PALETTE,
  height: 1.95,
  scale: 0.95,
  glow: 1.6,
  shadowRadius: 0.75,
  anim: { set: 'fi_panzer', walkSpeed: 1.0, runSpeed: 3.0, lean: 3, tempo: 0.95 },
  chains: [
    { name: 'apron', bone: 'hips', pos: [0, 0.0, 0.2], dir: [0, -1, 0.05], segments: 2, segLen: 0.24, stiffness: 46, damping: 7, drag: 0.8, sway: 2, hang: 0.7 },
    { name: 'back', bone: 'chest', pos: [0, 0.16, -0.27], dir: [0, -1, -0.12], segments: 3, segLen: 0.29, stiffness: 36, damping: 6, drag: 1, sway: 3, hang: 0.5 },
  ],
  parts: [
    torso([[0, -0.16, 0, 0.23, 0.19], [0, 0.04, 0.01, 0.27, 0.22], [0, 0.26, 0.0, 0.29, 0.23], [0, 0.5, -0.02, 0.36, 0.25], [0, 0.68, -0.01, 0.27, 0.19], [0, 0.78, 0.03, 0.12, 0.12]], ['hips', 'hips', 'spine', 'chest', 'chest', 'chest'], { color: FM.leather, mat: 'leather', sides: 10 }),
    // vertebrae down the back, ribs of the wearer strapped outside
    ...[0, 1, 2, 3].map((i): PartDef => ({ shape: 'rbox', bone: i < 3 ? 'chest' : 'spine', segs: 0, size: [0.13 - i * 0.008, 0.1, 0.14], pos: [0, (i < 3 ? 0.24 - i * 0.15 : 0.02), -0.27 + i * 0.015], rot: [i * 6 - 10, 0, 0], round: 0.5, color: 'bone', mat: 'bone' })),
    ...ribs('chest', 3, 0.14, 0.13, 0.36, 0.26, 0.03, { gap: 0.4, z: -0.01, color: FM.boneMid, widest: 0.6 }),
    band('hips', [0, 0.05, 0.01], 0.27, 0.036, [0, 0, 0], FM.gold, 12),
    { shape: 'ribbon', bone: '', chain: 'apron', width: 0.34, width2: 0.36, cols: 5, folds: 1, foldDepth: 0.03, bow: -0.04, jag: 0.6, color: 'secondary', shade: 0.9 },
    { shape: 'ribbon', bone: '', chain: 'back', width: 0.52, width2: 0.62, cols: 6, folds: 2, foldDepth: 0.05, bow: 0.08, jag: 0.9, color: 'base', shade: 0.9 },
    ...pelvis,
    tufts('chest', [0, 0.27, -0.05], 0.25, 0.2, [{ y: 0, n: 11, len: 0.2, droop: 44, w: 0.34 }], { color: 'base', mat: 'fur', seed: 5, vary: 0.4 }),
    // shoulder blades as pauldrons, a thigh bone tied across the right one
    lame('upperarm_L', [0.02, 0.02, 0], [0.24, 0.21, 0.23], [0, 0, -16]),
    lame('upperarm_L', [0.05, -0.09, 0], [0.2, 0.17, 0.19], [0, 0, -26], FM.boneMid),
    tine('upperarm_R', [[-0.08, 0.17, 0.02], [-0.16, 0.32, -0.02], [-0.18, 0.46, -0.1]], 0.052, {}),
    tine('upperarm_R', [[-0.17, 0.1, -0.02], [-0.29, 0.2, -0.05], [-0.34, 0.31, -0.12]], 0.042, { sides: 5 }),
    arm(0.36, 0.35, [0.12, 0.125, 0.09, 0.115, 0.082], { color: FM.leather, mat: 'leather', sides: 7 }),
    { shape: 'loft', bone: 'forearm_L', path: [[0, 0.02, -0.03, 0.08, 0.05], [0, -0.14, -0.04, 0.125, 0.105], [0, -0.32, -0.01, 0.095, 0.085]], sides: 6, subdiv: 0, color: 'bone', mat: 'bone', mirror: true },
    { shape: 'rbox', bone: 'hand_L', size: [0.15, 0.17, 0.16], round: 0.6, segs: 0, pos: [0, -0.06, 0.01], color: FM.leather, mat: 'leather', mirror: true },
    leg(0.37, 0.33, [0.16, 0.155, 0.11, 0.125, 0.09], { color: FM.clothDark, mat: 'cloth', sides: 7, fwd: 0.03 }),
    { shape: 'loft', bone: 'shin_L', path: [[0, 0.09, 0.09, 0.07, 0.04], [0, 0.0, 0.13, 0.11, 0.06], [0, -0.16, 0.08, 0.1, 0.05], [0, -0.28, 0.06, 0.08, 0.04]], side: [1, 0, 0], sides: 6, subdiv: 0, color: 'bone', mat: 'bone', mirror: true },
    boot(0.38, 0.105, 0.13, { color: FM.leather, mat: 'leather', sides: 6 }),
    // the off hand holds the ribcage by its spine, the right a jaw-headed mace
    ...place(cage, { bone: 'hand_L', pos: [0.0, 0.0, 0.16] }),
    ...inHand([femur('', [0, -0.18, 0], [0, 0.62, 0], 0.036, { color: 'bone' }), { shape: 'rbox', bone: '', segs: 0, size: [0.2, 0.2, 0.2], pos: [0, 0.66, 0], round: 0.4, color: FM.boneMid, mat: 'bone' }, ...[0, 1, 2, 3].map((i): PartDef => tine('', [[Math.cos(i * 1.57) * 0.08, 0.66, Math.sin(i * 1.57) * 0.08], [Math.cos(i * 1.57) * 0.2, 0.7, Math.sin(i * 1.57) * 0.2]], 0.04, { sides: 4, subdiv: 0 }))], 'R', 1),
  ],
  portrait: { yaw: 30, center: 0.72, zoom: 1.02 },
};
