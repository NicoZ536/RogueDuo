/** vr_muschelritter — a walking harbour wall: half a giant scallop for a shield, a ship's anchor for a hammer. */
import { arm, boot, leg, torso, tufts } from '../../anatomy';
import { place } from '../../compose';
import type { ModelRecipe, PartDef, Proportions } from '../../types';
import { inHand } from '../../weapons';
import { barnacles, coral, lame, ring, scallop, VM, VR_PALETTE } from './shared';

/** Stocked anchor, held at the shank like a hammer; arms swing in the Y/Z plane of the weapon. */
const anchor: PartDef[] = [
  { shape: 'loft', bone: '', path: [[0, -0.34, 0, 0.034], [0, 0.1, 0, 0.04], [0, 0.6, 0, 0.05], [0, 0.98, 0, 0.062]], sides: 6, color: VM.bronze, mat: 'metal' },
  ring('', [0, -0.44, 0], 0.1, 0.022, [90, 0, 0], VM.bronzeLight, 12),
  // arms of the anchor, thick in the crown, thin towards the flukes
  { shape: 'loft', bone: '', path: [[0, 0.66, -0.5, 0.026], [0, 0.88, -0.38, 0.045], [0, 1.03, -0.16, 0.062], [0, 1.08, 0, 0.074], [0, 1.03, 0.16, 0.062], [0, 0.88, 0.38, 0.045], [0, 0.66, 0.5, 0.026]], sides: 5, subdiv: 1, color: VM.bronze, mat: 'metal' },
  ...[1, -1].map((s): PartDef => ({ shape: 'extrude', bone: '', outline: [[-0.13, -0.12], [0.13, -0.12], [0.08, 0.06], [0, 0.17], [-0.08, 0.06]], depth: 0.04, bevel: 0.012, pos: [0, 0.76, s * 0.44], rot: [s * 58, 0, 0], color: VM.bronzeLight, mat: 'metal', smooth: 0 })),
  { shape: 'loft', bone: '', path: [[-0.36, -0.2, 0, 0.026], [0, -0.2, 0, 0.042], [0.36, -0.2, 0, 0.026]], sides: 6, subdiv: 0, color: VM.rust, mat: 'metal' },
  ...barnacles('', [0, 0.95, 0], [0.07, 0.14, 0.16], 6, 3, [-180, 180], [-10, 70], 0.034),
  tufts('', [0, 0.96, 0.1], 0.04, 0.12, [{ y: 0, n: 6, len: 0.34, droop: 74, w: 0.18 }], { color: VM.kelp, mat: 'foliage', seed: 4 }),
];

export const CLAM: Proportions = { hipY: 0.86, hipW: 0.19, spineY: 1.02, chestY: 1.3, chestZ: 0.06, neckY: 1.62, headY: 1.64, headZ: 0.17, shoulderW: 0.44, shoulderY: 1.55, upperArm: 0.4, foreArm: 0.4, thigh: 0.4, shin: 0.36 };

export const muschelritter: ModelRecipe = {
  archetype: 'heavy',
  proportions: CLAM,
  palette: { ...VR_PALETTE },
  scale: 1.02,
  glow: 1.6,
  height: 2.05,
  shadowRadius: 0.8,
  anim: { set: 'vr_muschel', walkSpeed: 0.9, runSpeed: 2.6, lean: 6, tempo: 0.9 },
  chains: [
    { name: 'kette', bone: 'forearm_R', pos: [-0.06, -0.3, -0.08], dir: [0, -1, -0.1], segments: 4, segLen: 0.12, stiffness: 14, damping: 3, drag: 1.4, sway: 2, hang: 0.9 },
    { name: 'skirt', bone: 'hips', pos: [0, 0.02, 0.24], dir: [0, -1, 0.06], segments: 3, segLen: 0.18, stiffness: 40, damping: 7, drag: 0.8, sway: 2, hang: 0.7 },
  ],
  parts: [
    torso([[0, -0.16, 0, 0.21, 0.18], [0, 0.04, 0.0, 0.25, 0.21], [0, 0.26, 0.03, 0.24, 0.2], [0, 0.5, 0.06, 0.34, 0.25], [0, 0.72, 0.05, 0.2, 0.17]], ['hips', 'hips', 'spine', 'chest', 'chest'], { color: 'dark', mat: 'leather', sides: 9 }),
    // cuirass: one bronze barrel with lobster plates below
    { shape: 'loft', bone: 'chest', path: [[0, -0.25, 0.0, 0.27, 0.235], [0, -0.1, 0.03, 0.34, 0.3], [0, 0.08, 0.03, 0.4, 0.31], [0, 0.22, 0.0, 0.36, 0.27], [0, 0.33, -0.02, 0.22, 0.2]], sides: 11, subdiv: 1, power: 2.4, capStart: 'none', color: 'base', mat: 'metal', gloss: 0.35 },
    ...[0, 1, 2].map((i): PartDef => ({ shape: 'lathe', bone: i === 0 ? 'spine' : 'hips', profile: [[0.285 + i * 0.03, -0.07], [0.255 + i * 0.03, 0.05]], sides: 13, squash: [1, 0.86], pos: [0, (i === 0 ? 0.04 : 0.1) - i * 0.07, 0.02], color: i % 2 === 0 ? VM.verdiDark : 'base', mat: 'metal' })),
    { shape: 'ribbon', bone: '', chain: 'skirt', width: 0.4, width2: 0.46, cols: 8, folds: 2, foldDepth: 0.035, bow: -0.05, jag: 0.9, color: VM.kelpDark },
    ring('chest', [0, 0.33, 0.03], 0.21, 0.05, [14, 0, 0], VM.bronzeLight, 14),
    // helmet: a ridged whelk with a slit, sunk between the shoulders
    { shape: 'loft', bone: 'head', path: [[0, -0.12, 0.0, 0.16, 0.17], [0, 0.0, 0.02, 0.175, 0.19], [0, 0.12, 0.0, 0.165, 0.18], [0, 0.22, -0.03, 0.12, 0.14], [0, 0.3, -0.07, 0.07, 0.09], [0.01, 0.36, -0.12, 0.012, 0.02]], sides: 10, subdiv: 1, color: 'bone', mat: 'bone', shade: 0.92 },
    ...[0, 1, 2].map((i): PartDef => ring('head', [0, 0.11 + i * 0.085, -0.005 - i * 0.03], 0.165 - i * 0.04, 0.026 - i * 0.004, [-14 - i * 6, 0, 0], VM.shellMid, 12)),
    { shape: 'loft', bone: 'head', path: [[0, 0.1, 0.1, 0.13, 0.075], [0, 0.02, 0.14, 0.12, 0.08], [0, -0.1, 0.12, 0.09, 0.07], [0, -0.17, 0.08, 0.05, 0.05]], side: [1, 0, 0], sides: 8, subdiv: 0, power: 2.5, color: 'base', mat: 'metal' },
    { shape: 'extrude', bone: 'head', outline: [[-0.125, -0.016], [0.125, -0.016], [0.12, 0.034], [-0.12, 0.034]], depth: 0.09, pos: [0, 0.035, 0.18], color: VM.void, smooth: 0 },
    { shape: 'loft', bone: 'head', path: [[-0.1, 0.045, 0.2, 0.006], [-0.055, 0.043, 0.226, 0.016], [0, 0.04, 0.231, 0.012], [0.055, 0.043, 0.226, 0.016], [0.1, 0.045, 0.2, 0.006]], sides: 5, subdiv: 0, color: 'accent', emissive: 1 },
    // pauldrons: cockle shells over bronze, the right one overgrown
    lame('upperarm_L', [0.0, 0.0, 0], [0.27, 0.25, 0.27], [0, 0, -14], VM.shellMid),
    lame('upperarm_L', [0.02, -0.12, 0], [0.23, 0.21, 0.23], [0, 0, -24]),
    ...coral('upperarm_R', [-0.06, 0.2, -0.02], 0.42, [-0.35, -0.3], 3, { r: 0.05, twigs: 3 }),
    ...coral('upperarm_R', [-0.02, 0.18, -0.14], 0.28, [0.0, -0.6], 9, { r: 0.04, twigs: 2, color: VM.coralLight }),
    ...barnacles('upperarm_R', [0, 0, 0], [0.27, 0.25, 0.27], 8, 7, [190, 340], [0, 55], 0.045),
    ...barnacles('chest', [0, 0.06, 0.02], [0.39, 0.3, 0.3], 9, 17, [-90, 60], [-35, 20], 0.042),
    ...barnacles('chest', [0, 0.06, 0.02], [0.38, 0.3, 0.3], 6, 27, [120, 240], [-20, 40], 0.045),
    arm(0.4, 0.4, [0.12, 0.125, 0.09, 0.12, 0.08], { color: VM.petrol, mat: 'cloth', sides: 6 }),
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.085, -0.38], [0.1, -0.32], [0.14, -0.16], [0.11, -0.08]], sides: 10, color: 'base', mat: 'metal', mirror: true },
    { shape: 'rbox', bone: 'hand_L', size: [0.15, 0.17, 0.16], round: 0.6, segs: 0, pos: [0, -0.06, 0.02], color: 'dark', mat: 'metal', mirror: true },
    { shape: 'chain', bone: '', chain: 'kette', link: { shape: 'torus', bone: '', r: 0.05, tube: 0.018, segs: 7, sides: 3, pos: [0, -0.05, 0], rot: [90, 40, 0], color: VM.bronze, mat: 'metal' } },
    ring('forearm_R', [0, -0.26, 0], 0.115, 0.022, [8, 0, 6], VM.bronze, 10),
    leg(0.4, 0.36, [0.165, 0.16, 0.12, 0.135, 0.1], { color: VM.petrol, mat: 'cloth', sides: 6, fwd: 0.02 }),
    { shape: 'loft', bone: 'thigh_L', path: [[0.05, 0.02, 0.08, 0.15, 0.05], [0.07, -0.14, 0.12, 0.16, 0.055], [0.05, -0.3, 0.12, 0.12, 0.045]], side: [0.9, 0, -0.4], sides: 6, subdiv: 0, color: 'base', mat: 'metal', mirror: true },
    { shape: 'loft', bone: 'shin_L', path: [[0, 0.11, 0.07, 0.08, 0.05], [0, 0.02, 0.13, 0.13, 0.07], [0, -0.12, 0.1, 0.125, 0.06], [0, -0.28, 0.08, 0.1, 0.05]], side: [1, 0, 0], sides: 6, subdiv: 0, color: 'base', mat: 'metal', mirror: true },
    boot(0.38, 0.125, 0.14, { color: 'dark', mat: 'metal', sides: 5 }),
  ],
  held: { grip: 'shield', set: 'vr_muschel', parts: [...inHand(anchor, 'R', 0.92), ...place(scallop('', 1.12, 1.52, 0.2, 9), { bone: 'hand_L', pos: [0, -0.66, 0.1], rot: [0, 0, 0] })] },
  portrait: { yaw: 18, center: 0.6, zoom: 1.0 },
};
