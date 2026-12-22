/** fk_klagefrau — mourner of the procession: a black triangle under frost, a dead lantern held out for somebody. */
import { arm, boot, leg, tine, torso, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef } from '../../types';
import { FK_PALETTE, FM, drip, hoar, rim } from './shared';

/** Lantern on a crook, hanging from the last bone of its chain. Its panes are blind; the light is kept elsewhere. */
const lantern = (b: string): PartDef[] => [
  { shape: 'lathe', bone: b, profile: [[0.0, -0.36], [0.075, -0.35], [0.085, -0.31], [0.07, -0.3]], sides: 6, color: FM.steel, mat: 'metal', smooth: 20 },
  { shape: 'lathe', bone: b, profile: [[0.075, -0.13], [0.098, -0.12], [0.05, -0.06], [0.015, -0.02]], sides: 6, color: FM.steel, mat: 'metal', smooth: 20 },
  // blind panes
  { shape: 'lathe', bone: b, profile: [[0.056, -0.305], [0.066, -0.13]], sides: 6, color: 0x46525f, mat: 'crystal', gloss: 0.3, smooth: 0 },
  ...[0, 60, 120, 180, 240, 300].map((a): PartDef => ({ shape: 'loft', bone: b, path: [[Math.sin(a / 57.3) * 0.068, -0.31, Math.cos(a / 57.3) * 0.068, 0.008], [Math.sin(a / 57.3) * 0.076, -0.12, Math.cos(a / 57.3) * 0.076, 0.008]], sides: 4, color: FM.steelLight, mat: 'metal' })),
  { shape: 'torus', bone: b, r: 0.03, tube: 0.007, segs: 8, sides: 3, pos: [0, 0.0, 0], rot: [90, 0, 0], color: FM.steelLight, mat: 'metal' },
  ...drip(b, [-0.07, -0.34, 0.02], [0.07, -0.34, 0.02], 3, 0.08, 5, 0.011),
];

export const klagefrau: ModelRecipe = {
  archetype: 'humanoid',
  proportions: { hipY: 0.88, hipW: 0.09, spineY: 1.0, chestY: 1.16, chestZ: 0.05, neckY: 1.36, headY: 1.4, headZ: 0.13, shoulderW: 0.17, shoulderY: 1.31, upperArm: 0.29, foreArm: 0.29, thigh: 0.42, shin: 0.39 },
  palette: { ...FK_PALETTE, base: FM.veil },
  scale: 1,
  glow: 1.7,
  height: 1.72,
  shadowRadius: 0.56,
  anim: { set: 'fk_klage', walkSpeed: 0.8, runSpeed: 2.0, lean: 4, idleScale: 0.6 },
  chains: [
    { name: 'veil', bone: 'head', pos: [0, 0.1, -0.13], dir: [0, -1, -0.24], segments: 5, segLen: 0.3, stiffness: 30, damping: 6, drag: 1.2, sway: 3, hang: 0.85 },
    { name: 'side_l', bone: 'head', pos: [0.14, 0.05, -0.02], dir: [0.16, -1, -0.1], segments: 4, segLen: 0.32, stiffness: 30, damping: 6, drag: 1.2, sway: 3, hang: 0.85 },
    { name: 'side_r', bone: 'head', pos: [-0.14, 0.05, -0.02], dir: [-0.16, -1, -0.1], segments: 4, segLen: 0.32, stiffness: 30, damping: 6, drag: 1.2, sway: 3, hang: 0.85 },
    { name: 'laterne', bone: 'hand_R', pos: [0, -0.08, 0.3], dir: [0, -1, 0], segments: 2, segLen: 0.1, stiffness: 14, damping: 2.2, drag: 1.5, sway: 4, hang: 0.95 },
  ],
  parts: [
    torso([[0, -0.1, 0, 0.13, 0.12], [0, 0.05, 0, 0.12, 0.105], [0, 0.18, 0.02, 0.13, 0.11], [0, 0.42, 0.05, 0.155, 0.12], [0, 0.52, 0.05, 0.07, 0.07]], ['hips', 'hips', 'spine', 'chest', 'chest'], { color: FM.veilDark, mat: 'cloth', sides: 9 }),
    // gown: a cone to the ground, trailing behind her
    { shape: 'lathe', bone: 'hips', profile: [[0.45, -0.86], [0.4, -0.72], [0.27, -0.36], [0.16, -0.06], [0.12, 0.08]], sides: 30, subdiv: 1, lobes: 11, lobeDepth: 0.11, lobeTwist: 10, lobeFade: 0.7, squash: [1, 1.12], pos: [0, 0, -0.04], color: FM.veil, mat: 'cloth', legs: 0.6 },
    // the frost climbs from the hem
    tufts('hips', [0, -0.84, -0.04], 0.43, 0.48, [{ y: 0, n: 26, len: 0.36, droop: -74, w: 0.2 }, { y: 0.0, k: 1.02, n: 22, len: 0.16, droop: -66, w: 0.26 }], { color: FM.frost, mat: 'crystal', seed: 6, vary: 0.2 }),
    // head: only cloth, drawn over something that looks down
    { shape: 'loft', bone: 'head', path: [[0, -0.12, 0.02, 0.1, 0.1], [0, -0.02, 0.0, 0.14, 0.145], [0, 0.1, -0.03, 0.125, 0.145], [0, 0.18, -0.08, 0.05, 0.07]], sides: 11, subdiv: 1, color: FM.veil, mat: 'cloth' },
    { shape: 'loft', bone: 'head', path: [[0, 0.13, 0.05, 0.09, 0.02], [0, 0.05, 0.135, 0.115, 0.02], [0, -0.1, 0.16, 0.13, 0.022], [0, -0.27, 0.15, 0.16, 0.03], [0.01, -0.4, 0.13, 0.12, 0.02]], side: [1, 0, 0], sides: 10, subdiv: 1, color: 0x5d667b, mat: 'cloth' },
    rim('head', [[-0.12, 0.05, 0.1], [-0.07, 0.125, 0.09], [0, 0.145, 0.08], [0.07, 0.125, 0.09], [0.12, 0.05, 0.1]], 0.014),
    hoar('head', [0, 0.14, -0.05], 0.07, 0.08, 9, 0.09, 6, 3),
    { shape: 'ribbon', bone: '', chain: 'veil', width: 0.28, width2: 1.0, cols: 11, folds: 4, foldDepth: 0.07, bow: 0.16, rows: 1, jag: 1, color: FM.veil, mat: 'cloth' },
    { shape: 'ribbon', bone: '', chain: 'side_l', width: 0.18, width2: 0.36, across: 'z', cols: 5, folds: 2, foldDepth: 0.05, jag: 1, color: FM.veil, shade: 1.15, mat: 'cloth' },
    { shape: 'ribbon', bone: '', chain: 'side_r', width: 0.18, width2: 0.36, across: 'z', cols: 5, folds: 2, foldDepth: 0.05, jag: 1, color: FM.veil, shade: 1.15, mat: 'cloth' },
    hoar('chest', [0, 0.13, 0.0], 0.17, 0.14, 15, 0.16, 38, 8, { w: 0.24 }),
    arm(0.29, 0.29, [0.06, 0.06, 0.052, 0.065, 0.075], { color: FM.veil, mat: 'cloth', sides: 7 }),
    tufts('forearm_L', [0, -0.24, 0], 0.06, 0.06, [{ y: 0, n: 7, len: 0.2, droop: 80, w: 0.24 }], { color: FM.veil, mat: 'cloth', seed: 14 }), tufts('forearm_R', [0, -0.24, 0], 0.06, 0.06, [{ y: 0, n: 7, len: 0.2, droop: 80, w: 0.24 }], { color: FM.veil, mat: 'cloth', seed: 15 }),
    { shape: 'rbox', bone: 'hand_L', size: [0.05, 0.08, 0.05], round: 0.6, segs: 0, pos: [0, -0.04, 0], color: 0x8fa3b4, mat: 'skin', mirror: true },
    ...[-0.016, 0.004, 0.022].map((x): PartDef => tine('hand_L', [[x, -0.08, 0.01], [x * 1.6, -0.13, 0.03], [x * 1.4, -0.17, 0.02]], 0.01, { color: 0x8fa3b4, mat: 'skin', sides: 4, subdiv: 0, mirror: true })),
    leg(0.42, 0.39, [0.08, 0.07, 0.05, 0.055, 0.04], { color: FM.veilDark, mat: 'cloth', sides: 5 }), { ...boot(0.24, 0.045, 0.07, { color: FM.veilDark, mat: 'leather', sides: 5 }), mirror: false }, // the right foot bone is the light's
    // the crook reaches forward out of the right fist
    { shape: 'loft', bone: 'hand_R', path: [[0, -0.06, -0.16, 0.013], [0, -0.06, 0.1, 0.015], [0, -0.01, 0.24, 0.014], [0, -0.02, 0.31, 0.012], [0, -0.07, 0.31, 0.01]], sides: 5, subdiv: 1, color: FM.steelLight, mat: 'metal' },
    ...lantern('laterne_1'),
    // the light lies hidden under her gown (foot bone); only `summon` carries it into the lantern
    { shape: 'lathe', bone: 'foot_R', profile: [[0.019, -0.03], [0.026, 0.0], [0.024, 0.026]], sides: 6, color: 0x6cbcff, emissive: 0.9 },
    // drawn rays, the way an engraver lights a lamp
    ...[0, 45, 90, 135, 180, 225, 270, 315].map((a, i): PartDef => {
      const x = Math.sin(a / 57.3);
      const y = Math.cos(a / 57.3);
      const l = i % 2 ? 0.066 : 0.088;
      return { shape: 'loft', bone: 'foot_R', path: [[x * 0.036, y * 0.044, 0.01 + y * 0.01, 0.005], [x * l, y * l * 1.1, 0.012 + y * 0.03, 0.0012]], sides: 3, color: 0x6cbcff, emissive: 0.9 };
    }),
  ],
  portrait: { yaw: 24, center: 0.6, zoom: 0.95 },
};
