/** fk_schneeweberin — a drop of frozen veil without a body underneath; two huge hands hold a web of light between them. */
import { arm, tine, torso, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef } from '../../types';
import { FK_PALETTE, FM, hoar, ice, rim, type P3 } from './shared';

const UP = 0.32;
const FORE = 0.34;
/** Spread fingers of the left hand (mirrored): [tip x, y, z]. */
const FINGERS: readonly P3[] = [[-0.1, -0.2, 0.1], [-0.05, -0.33, 0.06], [0.03, -0.36, 0.02], [0.11, -0.32, -0.02], [0.17, -0.22, -0.05]];

export const schneeweberin: ModelRecipe = {
  archetype: 'floater',
  proportions: { hipY: 1.06, chestY: 1.32, neckY: 1.54, headY: 1.62, shoulderW: 0.2, shoulderY: 1.48, upperArm: UP, foreArm: FORE, tailSeg: 0.3 },
  palette: { ...FK_PALETTE, base: FM.frost, secondary: FM.ice },
  scale: 1,
  glow: 1.5,
  height: 2.0,
  shadowRadius: 0.56,
  anim: { set: 'fk_weberin', walkSpeed: 1.0, runSpeed: 2.6, hover: 0.16, bob: 0.05, lean: 8 },
  chains: [
    { name: 'veil', bone: 'head', pos: [0, 0.12, -0.12], dir: [0, -1, -0.34], segments: 6, segLen: 0.26, stiffness: 22, damping: 5, drag: 1.4, sway: 5, hang: 0.85 },
    { name: 'side_l', bone: 'head', pos: [0.13, 0.06, -0.04], dir: [0.26, -1, -0.12], segments: 5, segLen: 0.27, stiffness: 20, damping: 5, drag: 1.5, sway: 6, hang: 0.85 },
    { name: 'side_r', bone: 'head', pos: [-0.13, 0.06, -0.04], dir: [-0.26, -1, -0.12], segments: 5, segLen: 0.27, stiffness: 20, damping: 5, drag: 1.5, sway: 6, hang: 0.85 },
  ],
  parts: [
    torso([[0, -0.1, 0, 0.12, 0.1], [0, 0.04, 0, 0.1, 0.085], [0, 0.26, 0, 0.15, 0.115], [0, 0.46, 0, 0.065, 0.065]], ['hips', 'hips', 'chest', 'chest'], { color: FM.cloth, mat: 'cloth', sides: 9 }),
    // the drop: widest at the knees, then it frays into threads of snow
    { shape: 'lathe', bone: 'hips', profile: [[0.2, -0.86], [0.33, -0.6], [0.35, -0.4], [0.25, -0.14], [0.12, 0.08]], sides: 26, subdiv: 1, lobes: 9, lobeDepth: 0.13, lobeTwist: -46, lobeFade: 0.5, color: FM.frost, mat: 'cloth' },
    tufts('hips', [0, -0.66, 0], 0.25, 0.24, [{ y: 0.12, k: 1.12, n: 14, len: 0.36, droop: 96, w: 0.13 }, { y: 0.0, k: 0.8, n: 13, len: 0.55, droop: 92, w: 0.09 }], { color: FM.white, mat: 'cloth', seed: 4 }),
    tufts('tail_1', [0, -0.12, 0.04], 0.1, 0.1, [{ y: 0, n: 8, len: 0.5, droop: 90, w: 0.08 }], { color: FM.frost, mat: 'cloth', seed: 9 }),
    // hood: a tear-shaped shell of veil with darkness inside
    { shape: 'loft', bone: 'head', path: [[0, -0.14, 0.0, 0.13, 0.12], [0, -0.02, 0.0, 0.165, 0.165], [0, 0.11, -0.03, 0.145, 0.16], [0, 0.22, -0.09, 0.075, 0.09], [0, 0.32, -0.19, 0.014, 0.016]], sides: 12, subdiv: 1, color: FM.frost, mat: 'cloth' },
    { shape: 'loft', bone: 'head', path: [[0, -0.12, 0.09, 0.03, 0.03], [0, -0.03, 0.118, 0.09, 0.065], [0, 0.07, 0.108, 0.085, 0.065], [0, 0.14, 0.06, 0.03, 0.03]], sides: 9, subdiv: 0, color: FM.black, mat: 'cloth' },
    { shape: 'loft', bone: 'head', path: [[0.03, -0.18, 0.11, 0.016, 0.018], [0.12, -0.03, 0.135, 0.024, 0.024], [0.1, 0.08, 0.14, 0.024, 0.024], [0, 0.18, 0.125, 0.022, 0.024]], sides: 5, subdiv: 1, color: FM.white, mat: 'cloth', mirror: true },
    // needles that hold the veil: a fan like a loom comb
    ...[-52, -26, 0, 26, 52].map((a, i): PartDef => ice('head', [Math.sin(a / 57.3) * 0.09, 0.16, -0.03], [Math.sin(a / 57.3) * 0.34, 0.24 + Math.cos(a / 57.3) * 0.26, -0.14], 0.024, i % 2 ? FM.ice : FM.white, { sides: 4 })),
    { shape: 'ribbon', bone: '', chain: 'veil', width: 0.3, width2: 0.62, cols: 9, folds: 3, foldDepth: 0.06, bow: 0.12, rows: 1, jag: 1, color: FM.frost, mat: 'cloth' },
    { shape: 'ribbon', bone: '', chain: 'side_l', width: 0.16, width2: 0.26, across: 'z', cols: 5, folds: 2, foldDepth: 0.04, jag: 1, color: FM.ice, mat: 'cloth' },
    { shape: 'ribbon', bone: '', chain: 'side_r', width: 0.16, width2: 0.26, across: 'z', cols: 5, folds: 2, foldDepth: 0.04, jag: 1, color: FM.ice, mat: 'cloth' },
    hoar('chest', [0, 0.16, -0.01], 0.17, 0.13, 14, 0.2, 40, 3, { w: 0.28, color: FM.white }),
    // arms thin as twigs, sleeves like bells, hands twice the size of a human's
    arm(UP, FORE, [0.055, 0.05, 0.038, 0.036, 0.026], { color: FM.cloth, mat: 'cloth', sides: 6 }),
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.11, -0.2], [0.07, -0.08], [0.045, 0.05]], sides: 14, subdiv: 1, lobes: 6, lobeDepth: 0.14, lobeFade: 0.6, color: FM.frost, mat: 'cloth', mirror: true },
    tufts('forearm_L', [0, -0.19, 0], 0.1, 0.1, [{ y: 0, n: 9, len: 0.2, droop: 74, w: 0.2 }], { color: FM.white, mat: 'cloth', seed: 14 }), tufts('forearm_R', [0, -0.19, 0], 0.1, 0.1, [{ y: 0, n: 9, len: 0.2, droop: 74, w: 0.2 }], { color: FM.white, mat: 'cloth', seed: 15 }),
    { shape: 'loft', bone: 'hand_L', path: [[0, 0.02, 0, 0.024], [0.01, -0.06, 0.01, 0.052, 0.028], [0.02, -0.12, 0.01, 0.05, 0.022]], sides: 7, color: FM.iceDeep, mat: 'skin', mirror: true },
    ...FINGERS.map(([x, y, z], i): PartDef => tine('hand_L', [[x * 0.28 + 0.01, -0.1, z * 0.3], [x * 0.85, y * 0.62 - 0.02, z + 0.03], [x, y, z - 0.02]], 0.017 - (i === 4 ? 0.003 : 0), { color: FM.iceDeep, mat: 'skin', sides: 5, subdiv: 1, mirror: true })),
    // the threads between the fingers: what she is made of
    ...[[0, 2], [1, 3], [2, 4], [0, 4]].map(([a, b], i): PartDef => {
      const p = FINGERS[a as number] as P3;
      const q = FINGERS[b as number] as P3;
      return { shape: 'loft', bone: 'hand_L', path: [[p[0], p[1], p[2], 0.007], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.05 - i * 0.03, (p[2] + q[2]) / 2 + 0.02, 0.009], [q[0], q[1], q[2], 0.007]], sides: 3, subdiv: 1, color: 'accent', emissive: 0.9, mirror: true };
    }),
    rim('chest', [[-0.13, 0.12, 0.09], [0, -0.04, 0.125], [0.13, 0.12, 0.09]], 0.012),
  ],
  portrait: { yaw: 18, center: 0.62, zoom: 0.95 },
};
