/** vw_urnenhueterin — a cross on two feet: the yoke with four urns is wider than she is tall. */
import { arm, torso, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef, Proportions, Vec3Tuple } from '../../types';
import { headCloth, ring, slit, VW_PALETTE, WM } from './shared';

export const KEEPER: Proportions = { hipY: 0.94, hipW: 0.13, spineY: 1.07, chestY: 1.28, neckY: 1.54, headY: 1.6, headZ: 0.03, shoulderW: 0.25, shoulderY: 1.46, upperArm: 0.31, foreArm: 0.31, thigh: 0.44, shin: 0.42 };

/** Clay urn with a gold lid and a seal of light; origin = the hanging point. */
const urn = (bone: string, at: Vec3Tuple, s: number, seal: number): PartDef[] => [
  { shape: 'loft', bone, path: [[at[0], at[1], at[2], 0.012], [at[0], at[1] - 0.16 * s, at[2], 0.012]], sides: 4, subdiv: 0, color: WM.leather, mat: 'leather' },
  { shape: 'lathe', bone, profile: [[0.08, -0.62], [0.13, -0.56], [0.2, -0.4], [0.19, -0.28], [0.11, -0.2], [0.13, -0.17]].map(([r, y]) => [(r as number) * s, (y as number) * s] as [number, number]), sides: 11, subdiv: 0, pos: at, color: WM.stone, mat: 'stone' },
  { shape: 'lathe', bone, profile: [[0.145, -0.19], [0.15, -0.165], [0.08, -0.12], [0.03, -0.1], [0.045, -0.07], [0.004, -0.045]].map(([r, y]) => [(r as number) * s, (y as number) * s] as [number, number]), sides: 10, pos: at, color: WM.gold, mat: 'metal' },
  { shape: 'torus', bone, r: 0.2 * s, tube: 0.014, segs: 10, sides: 3, pos: [at[0], at[1] - 0.36 * s, at[2]], color: WM.stoneDark, mat: 'stone' },
  // the seal looks outwards
  { shape: 'extrude', bone, outline: [[-0.05, 0], [0, -0.075], [0.05, 0], [0, 0.075]], depth: 0.03, pos: [at[0], at[1] - 0.36 * s, at[2] + 0.2 * s], rot: [0, seal, 0], color: 'accent', emissive: 1, smooth: 0 },
  { shape: 'extrude', bone, outline: [[-0.04, 0], [0, -0.06], [0.04, 0], [0, 0.06]], depth: 0.03, pos: [at[0] + (at[0] > 0 ? 1 : -1) * 0.19 * s, at[1] - 0.36 * s, at[2]], rot: [0, 90, 0], color: 'accent', emissive: 1, smooth: 0 },
];

export const urnenhueterin: ModelRecipe = {
  archetype: 'humanoid',
  proportions: KEEPER,
  palette: { ...VW_PALETTE },
  scale: 1.02,
  glow: 1.7,
  height: 1.95,
  shadowRadius: 0.75,
  anim: { set: 'vw_hueterin', walkSpeed: 1.0, runSpeed: 2.7, lean: 2, tempo: 0.92 },
  chains: [
    { name: 'veil', bone: 'head', pos: [0, 0.1, -0.14], dir: [0, -1, -0.24], segments: 4, segLen: 0.17, stiffness: 34, damping: 6, drag: 1.1, sway: 3, hang: 0.7 },
    // the outer urns swing on their ropes
    { name: 'swingL', bone: 'chest', pos: [0.86, 0.24, 0], dir: [0, -1, 0], segments: 1, segLen: 0.5, stiffness: 26, damping: 2.4, drag: 1.4, sway: 3, hang: 0.9 },
    { name: 'swingR', bone: 'chest', pos: [-0.86, 0.24, 0], dir: [0, -1, 0], segments: 1, segLen: 0.5, stiffness: 26, damping: 2.4, drag: 1.4, sway: 3, hang: 0.9 },
  ],
  parts: [
    torso([[0, -0.12, 0, 0.17, 0.14], [0, 0.04, 0, 0.18, 0.15], [0, 0.18, 0.01, 0.16, 0.13], [0, 0.36, 0.01, 0.21, 0.15], [0, 0.5, 0, 0.17, 0.12], [0, 0.6, 0.01, 0.075, 0.075]], ['hips', 'hips', 'spine', 'chest', 'chest', 'chest'], { color: WM.clothDark, mat: 'cloth', sides: 10 }),
    // skirt to the floor in heavy folds, a lighter apron over it
    { shape: 'lathe', bone: 'hips', profile: [[0.5, -0.92], [0.48, -0.7], [0.4, -0.44], [0.28, -0.18], [0.2, 0.04]], sides: 22, lobes: 15, lobeDepth: 0.1, lobeFade: 0.85, lobeTwist: 10, squash: [1, 0.9], subdiv: 0, color: WM.clothDark, mat: 'cloth', legs: 0.8 },
    { shape: 'shell', bone: 'hips', r: [0.5, 0.96, 0.46], az: [-32, 32], pol: [94, 146], thickness: 0.016, segs: [6, 5], pos: [0, 0.08, 0.015], color: WM.linen, mat: 'cloth', legs: 0.8 },
    { shape: 'lathe', bone: 'hips', profile: [[0.505, -0.93], [0.51, -0.89], [0.49, -0.8]], sides: 22, lobes: 15, lobeDepth: 0.09, squash: [1, 0.9], color: WM.cloth, mat: 'cloth', legs: 0.8 },
    { shape: 'torus', bone: 'hips', r: 0.19, tube: 0.045, segs: 12, sides: 4, pos: [0, 0.05, 0], scale: [1, 1, 0.85], color: WM.cloth, mat: 'cloth' },
    ring('hips', [0.02, -0.02, 0.0], 0.2, 0.014, [10, 0, 8], WM.gold, 12),
    // yoke: a bent beam carved like two reaching hands, pad on the neck
    { shape: 'loft', bone: 'chest', path: [[-1.0, 0.18, 0, 0.03], [-0.86, 0.26, 0, 0.05], [-0.42, 0.33, -0.05, 0.058, 0.07], [0, 0.29, -0.1, 0.064, 0.08], [0.42, 0.33, -0.05, 0.058, 0.07], [0.86, 0.26, 0, 0.05], [1.0, 0.18, 0, 0.03]], sides: 7, subdiv: 1, color: WM.stoneDeep, mat: 'wood' },
    { shape: 'sphere', bone: 'chest', r: 0.16, detail: 1, squash: [1.4, 0.5, 0.8], pos: [0, 0.27, -0.08], color: WM.cloth, mat: 'cloth' },
    ...[-0.86, -0.46, 0.46, 0.86].map((x): PartDef => ring('chest', [x, 0.285, -0.02], 0.062, 0.018, [0, 0, 90], WM.gold, 7)),
    ...urn('chest', [0.47, 0.27, -0.02], 0.86, 20), ...urn('chest', [-0.47, 0.27, -0.02], 0.86, -20),
    ...urn('swingL_0', [0, 0.0, 0], 1.12, 10), ...urn('swingR_0', [0, 0.0, 0], 1.12, -10),
    // head
    { shape: 'loft', bone: 'head', path: [[0, -0.07, 0.0, 0.07], [0, 0.03, 0.02, 0.104, 0.11], [0, 0.13, 0.01, 0.105, 0.115], [0, 0.2, 0, 0.07, 0.08]], sides: 9, color: WM.void, mat: 'cloth' },
    ...headCloth(WM.linen, { open: 42, r: [0.15, 0.2, 0.16] }),
    { shape: 'lathe', bone: 'head', profile: [[0.14, 0.16], [0.18, 0.22], [0.17, 0.3], [0.1, 0.34], [0, 0.345]], sides: 14, color: WM.linenLight, mat: 'cloth', rot: [-6, 0, 0] },
    ring('head', [0, 0.18, 0.005], 0.152, 0.018, [-6, 0, 0], WM.gold, 12),
    { shape: 'ribbon', bone: '', chain: 'veil', width: 0.3, width2: 0.42, cols: 7, folds: 2, foldDepth: 0.035, bow: 0.05, jag: 0.5, color: WM.linen, shade: 0.94 },
    slit(0.08, 0.07, 0.138, 0.015),
    arm(0.31, 0.31, [0.078, 0.076, 0.056, 0.06, 0.044], { color: WM.linenDark, mat: 'cloth', sides: 6 }),
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.045, -0.29], [0.08, -0.25], [0.078, -0.18], [0.062, -0.05]], sides: 9, lobes: 6, lobeDepth: 0.08, color: WM.linenDark, mat: 'cloth', mirror: true },
    { shape: 'rbox', bone: 'hand_L', size: [0.085, 0.14, 0.095], round: 0.6, segs: 0, pos: [0, -0.06, 0.01], color: 'skin', mat: 'leather', mirror: true },
    tufts('chest', [0, 0.17, 0.02], 0.19, 0.14, [{ y: 0, n: 10, len: 0.16, droop: 62, w: 0.42 }], { color: WM.linen, mat: 'cloth', seed: 9, arc: [-100, 100] }),
  ],
  portrait: { yaw: 14, center: 0.66, zoom: 0.92 },
};
