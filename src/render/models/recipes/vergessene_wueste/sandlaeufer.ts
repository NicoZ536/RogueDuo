/** vw_sandlaeufer — a bundle of wind: crouched runner under a pale head cloth, two sickles crossed before the chest. */
import { arm, boot, leg, tine, torso, tufts } from '../../anatomy';
import { place } from '../../compose';
import type { ModelRecipe, PartDef, Proportions } from '../../types';
import { inHand } from '../../weapons';
import { headCloth, ring, slit, VW_PALETTE, WM } from './shared';

export const RUNNER: Proportions = { hipY: 0.9, hipW: 0.12, spineY: 1.01, chestY: 1.2, chestZ: 0.02, neckY: 1.42, headY: 1.48, headZ: 0.05, shoulderW: 0.22, shoulderY: 1.36, upperArm: 0.3, foreArm: 0.31, thigh: 0.45, shin: 0.41 };

/** Sickle, 0.95 m across: a hooked crescent on a short grip. */
export const sickle: PartDef[] = [
  { shape: 'loft', bone: '', path: [[0, -0.16, 0, 0.024], [0, 0, 0, 0.028], [0, 0.18, 0, 0.024]], sides: 6, color: WM.leather, mat: 'leather' },
  { shape: 'sphere', bone: '', r: 0.036, detail: 1, pos: [0, -0.18, 0], color: WM.gold, mat: 'metal' },
  { shape: 'extrude', bone: '', outline: [[-0.03, 0.16], [0.035, 0.16], [0.06, 0.3], [0.17, 0.44], [0.33, 0.5], [0.5, 0.46], [0.63, 0.34], [0.56, 0.56], [0.38, 0.68], [0.16, 0.66], [0.0, 0.52], [-0.05, 0.32]], depth: 0.03, bevel: 0.012, color: WM.brassLight, mat: 'metal', smooth: 0, gloss: 0.9 },
];

export const sandlaeufer: ModelRecipe = {
  archetype: 'humanoid',
  proportions: RUNNER,
  palette: { ...VW_PALETTE },
  scale: 1.04,
  glow: 1.8,
  height: 1.8,
  shadowRadius: 0.5,
  anim: { set: 'vw_laeufer', walkSpeed: 1.8, runSpeed: 4.4, lean: 10, tempo: 1.08 },
  chains: [
    { name: 'tail', bone: 'head', pos: [0.05, 0.12, -0.14], dir: [0.15, -0.45, -1], segments: 5, segLen: 0.19, stiffness: 20, damping: 4.4, drag: 1.7, sway: 8 },
    { name: 'tail2', bone: 'head', pos: [-0.06, 0.08, -0.14], dir: [-0.35, -0.7, -1], segments: 4, segLen: 0.16, stiffness: 20, damping: 4.4, drag: 1.7, sway: 9 },
    { name: 'rag', bone: 'forearm_L', pos: [0.02, -0.1, -0.04], dir: [0.2, -1, -0.5], segments: 3, segLen: 0.17, stiffness: 22, damping: 5, drag: 1.5, sway: 7, hang: 0.6 },
    { name: 'skirt', bone: 'hips', pos: [0, 0.02, -0.12], dir: [0, -1, -0.3], segments: 3, segLen: 0.2, stiffness: 36, damping: 6, drag: 1.1, sway: 4, hang: 0.7 },
  ],
  parts: [
    torso([[0, -0.12, 0, 0.13, 0.11], [0, 0.03, 0, 0.145, 0.115], [0, 0.17, 0.0, 0.12, 0.1], [0, 0.34, 0.01, 0.175, 0.125], [0, 0.47, 0.01, 0.15, 0.11], [0, 0.55, 0.02, 0.07, 0.07]], ['hips', 'hips', 'spine', 'chest', 'chest', 'chest'], { color: 'dark', mat: 'leather', sides: 9 }),
    // linen wound over one shoulder and around the ribs
    { shape: 'loft', bone: 'chest', path: [[0.18, 0.17, 0.02, 0.07, 0.1], [0.08, 0.1, 0.12, 0.09, 0.05], [-0.06, -0.04, 0.13, 0.09, 0.05], [-0.16, -0.16, 0.05, 0.08, 0.06], [-0.1, -0.18, -0.1, 0.08, 0.05]], sides: 6, subdiv: 1, color: WM.linen, mat: 'cloth' },
    ...[0, 1, 2].map((i): PartDef => ({ shape: 'torus', bone: 'spine', r: 0.128 - i * 0.004, tube: 0.027, segs: 12, sides: 3, scale: [1, 1, 0.85], pos: [0, -0.04 + i * 0.05, 0.005], rot: [i * 6 - 6, 0, i * 7 - 6], color: i === 1 ? WM.linenDark : WM.linen, mat: 'cloth' })),
    ring('hips', [0, 0.04, 0], 0.145, 0.022, [4, 0, 5], WM.leather),
    { shape: 'cyl', bone: 'hips', r: 0.05, h: 0.03, sides: 10, pos: [0.05, 0.04, 0.135], rot: [86, 0, 0], color: WM.gold, mat: 'metal' },
    // mantle of rags on the shoulders
    tufts('chest', [0, 0.2, 0.0], 0.19, 0.13, [{ y: 0, n: 14, len: 0.24, droop: 52, w: 0.4 }, { y: 0.045, k: 0.76, n: 11, len: 0.17, droop: 36, w: 0.42 }], { color: WM.linenDark, mat: 'cloth', seed: 5, vary: 0.4 }),
    // head: nothing but cloth and a slit of light
    { shape: 'loft', bone: 'head', path: [[0, -0.06, 0.0, 0.075], [0, 0.04, 0.02, 0.112, 0.12], [0, 0.14, 0.01, 0.115, 0.125], [0, 0.22, -0.01, 0.07, 0.08]], sides: 9, color: WM.void, mat: 'cloth' },
    ...headCloth(WM.linenLight, { open: 40 }),
    { shape: 'loft', bone: 'head', path: [[-0.115, -0.02, 0.05, 0.03], [-0.05, -0.005, 0.125, 0.05, 0.035], [0.05, -0.005, 0.125, 0.05, 0.035], [0.115, -0.02, 0.05, 0.03]], sides: 6, subdiv: 1, color: WM.linen, mat: 'cloth' },
    { shape: 'torus', bone: 'neck', r: 0.115, tube: 0.05, segs: 13, sides: 5, pos: [0, 0.0, 0.02], rot: [14, 0, 6], color: WM.cloth, mat: 'cloth' },
    slit(0.085, 0.072, 0.142, 0.016),
    { shape: 'ribbon', bone: '', chain: 'tail', width: 0.13, width2: 0.22, cols: 5, folds: 1.5, foldDepth: 0.03, jag: 0.9, color: WM.linenLight },
    { shape: 'ribbon', bone: '', chain: 'tail2', width: 0.1, width2: 0.15, cols: 4, folds: 1, foldDepth: 0.02, jag: 0.9, color: WM.cloth },
    { shape: 'ribbon', bone: '', chain: 'rag', width: 0.1, width2: 0.16, cols: 4, folds: 1, foldDepth: 0.02, jag: 0.95, color: WM.linen },
    { shape: 'ribbon', bone: '', chain: 'skirt', width: 0.3, width2: 0.46, cols: 7, folds: 2.5, foldDepth: 0.04, bow: 0.08, jag: 0.95, color: WM.linenDark },
    arm(0.3, 0.31, [0.066, 0.068, 0.05, 0.06, 0.042], { color: 'skin', mat: 'leather', sides: 6 }),
    // wound forearms
    ...[0.07, 0.145, 0.22].map((d, i): PartDef => ({ shape: 'torus', bone: 'forearm_L', r: 0.056 - i * 0.002, tube: 0.026, segs: 8, sides: 3, pos: [0, -d, 0], rot: [i % 2 ? 12 : -8, 0, 10], color: i % 2 ? WM.linenDark : WM.linen, mat: 'cloth', mirror: true })),
    { shape: 'rbox', bone: 'hand_L', size: [0.07, 0.1, 0.085], round: 0.6, segs: 0, pos: [0, -0.045, 0.01], color: 'skin', mat: 'leather', mirror: true },
    leg(0.45, 0.41, [0.1, 0.112, 0.07, 0.074, 0.046], { color: WM.clothDark, mat: 'cloth', sides: 7, fwd: 0.03 }),
    { shape: 'loft', bone: 'shin_L', path: [[0, 0.03, 0.01, 0.075], [0, -0.14, 0.0, 0.068], [0, -0.33, 0, 0.055]], sides: 7, subdiv: 0, color: WM.linen, mat: 'cloth', mirror: true },
    boot(0.27, 0.058, 0.075, { color: WM.leather, mat: 'leather', sides: 6 }),
    tine('chest', [[-0.13, -0.12, -0.13], [0.02, 0.06, -0.2], [0.16, 0.3, -0.22]], 0.045, { color: WM.leather, mat: 'leather', tip: 0.03 }),
  ],
  held: { grip: 'dual', set: 'vw_laeufer', parts: [...inHand(sickle, 'R', 1.05), ...inHand(place(sickle, { bone: '', rot: [0, 180, 0] }), 'L', 1.05)] },
  portrait: { yaw: 26, center: 0.7, zoom: 1.05 },
};
