/** al_mb_aschepriester — warden: a column of ash strips under a soot mitre, the book burning in one hand, a censer in the other. */
import { arm, tine, torso, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef } from '../../types';
import { grow } from './crust';
import { SEED, still } from './seed';
import { AL, AL_PALETTE, band, flames, lame, ring, slab } from './shared';

/** Open book on the left palm, pages on fire at the fore-edge. Authored upright in hand space. */
const book: PartDef[] = [
  ...[-1, 1].flatMap((s): PartDef[] => [
    { shape: 'extrude', bone: 'hand_L', outline: [[0, -0.17], [0.23, -0.17], [0.23, 0.17], [0, 0.17]], depth: 0.02, pos: [0.02, -0.1, 0.17], rot: [-90, s === 1 ? 0 : 180, s * 14], color: AL.soot, mat: 'leather', smooth: 0 },
    { shape: 'loft', bone: 'hand_L', path: [[0.02, -0.07, 0.17, 0.035, 0.15], [0.02 + s * 0.09, -0.035, 0.17, 0.03, 0.15], [0.02 + s * 0.2, -0.03, 0.17, 0.014, 0.15]], side: [0, 0, 1], sides: 6, power: 3, color: 0xd9c9a8, mat: 'cloth', scale: [1, 1, 1] },
  ]),
  ...flames('hand_L', [0.02, -0.04, 0.17], 0.12, 0.42, 5, 3),
];
/** Barrel-sized censer at the end of the chain. */
const barrel = (b: string): PartDef[] => [
  { shape: 'lathe', bone: b, profile: [[0.02, -0.34], [0.07, -0.29], [0.15, -0.24], [0.185, -0.12], [0.18, 0.0]], sides: 14, lobes: 7, lobeDepth: 0.05, pos: [0, -0.14, 0], color: AL.brass, mat: 'metal' },
  { shape: 'lathe', bone: b, profile: [[0.182, -0.01], [0.172, 0.03], [0.178, 0.075]], sides: 14, pos: [0, -0.14, 0], color: AL.brass, shade: 0.72, mat: 'metal' },
  // the embers show through upright slits
  ...[26, 77, 129, 180, 231, 283, 334].map((a): PartDef => ({ shape: 'loft', bone: b, path: [[Math.sin(a / 57.3) * 0.13, -0.42, Math.cos(a / 57.3) * 0.13, 0.008], [Math.sin(a / 57.3) * 0.18, -0.29, Math.cos(a / 57.3) * 0.18, 0.02], [Math.sin(a / 57.3) * 0.18, -0.18, Math.cos(a / 57.3) * 0.18, 0.006]], sides: 4, subdiv: 0, color: 'accent', emissive: 0.75 })),
  ...[0, 51, 103, 154, 206, 257, 308].map((a): PartDef => ({ shape: 'loft', bone: b, path: [[Math.sin(a / 57.3) * 0.176, -0.155, Math.cos(a / 57.3) * 0.176, 0.014], [Math.sin(a / 57.3) * 0.17, -0.06, Math.cos(a / 57.3) * 0.17, 0.014]], sides: 4, color: AL.brass, mat: 'metal' })),
  { shape: 'lathe', bone: b, profile: [[0.19, 0.06], [0.14, 0.12], [0.06, 0.16], [0.04, 0.24], [0, 0.3]], sides: 14, lobes: 7, lobeDepth: 0.08, pos: [0, -0.14, 0], color: AL.brass, shade: 0.88, mat: 'metal' },
  tine(b, [[0, -0.46, 0], [0, -0.55, 0], [0.01, -0.66, 0]], 0.04, { color: AL.iron, mat: 'metal', sides: 5 }),
];

export const aschepriester: ModelRecipe = {
  archetype: 'humanoid',
  proportions: { hipY: 1.04, hipW: 0.1, spineY: 1.18, chestY: 1.42, neckY: 1.72, headY: 1.8, headZ: 0.03, shoulderW: 0.24, shoulderY: 1.64, upperArm: 0.36, foreArm: 0.35, thigh: 0.5, shin: 0.46 },
  palette: { ...AL_PALETTE, base: AL.ash, secondary: AL.soot },
  // 5.7 m with the scale of the enemy: three heroes tall, so narrow that he still blocks no view
  scale: 1.36,
  glow: 1.5,
  height: 2.45,
  shadowRadius: 0.62,
  anim: { set: 'al_priester', phases: ['al_priester', 'al_priester_oelung'], walkSpeed: 0.9, runSpeed: 2.2, lean: 3, tempo: 0.85, idleScale: 1.1 },
  chains: [
    { name: 'censer', bone: 'hand_R', pos: [0, -0.08, 0.05], dir: [0, -1, 0.1], segments: 5, segLen: 0.15, stiffness: 10, damping: 2.4, drag: 1.5, sway: 3, hang: 0.9 },
    { name: 'stole_l', bone: 'chest', pos: [0.1, 0.14, 0.15], dir: [0.03, -1, 0.1], segments: 5, segLen: 0.24, stiffness: 34, damping: 6, drag: 1.2, sway: 3 },
    { name: 'stole_r', bone: 'chest', pos: [-0.1, 0.14, 0.15], dir: [-0.03, -1, 0.1], segments: 5, segLen: 0.24, stiffness: 34, damping: 6, drag: 1.2, sway: 3 },
    { name: 'train', bone: 'chest', pos: [0, 0.16, -0.17], dir: [0, -1, -0.3], segments: 6, segLen: 0.29, stiffness: 28, damping: 6, drag: 1.3, sway: 4 },
    { name: 'lappet_l', bone: 'head', pos: [0.08, 0.06, -0.12], dir: [0.2, -1, -0.4], segments: 3, segLen: 0.2, stiffness: 24, damping: 5, drag: 1.4, sway: 6 },
    { name: 'lappet_r', bone: 'head', pos: [-0.08, 0.06, -0.12], dir: [-0.2, -1, -0.4], segments: 3, segLen: 0.2, stiffness: 24, damping: 5, drag: 1.4, sway: 6 },
  ],
  // last rites: from the second phase on his mitre burns like the chimney it looks like (forms.ts)
  spinners: [{ name: 'mitra', bone: 'head', pos: [0, 0.3, 0], spin: 0 }],
  parts: [
    ...still(0, grow(SEED, [...flames('mitra', [0, 0.22, 0], 0.13, 0.6, 3, 2), ...flames('mitra', [0.03, -0.02, -0.1], 0.13, 0.5, 2, 5)])),
    torso([[0, -0.1, 0, 0.12, 0.11], [0, 0.06, 0, 0.13, 0.11], [0, 0.3, 0.0, 0.15, 0.12], [0, 0.5, 0, 0.19, 0.13], [0, 0.68, 0.01, 0.07, 0.07]], ['hips', 'hips', 'spine', 'chest', 'chest'], { color: AL.ashDark, mat: 'cloth', sides: 9 }),
    // robe down to the floor, then strips over strips
    { shape: 'lathe', bone: 'hips', profile: [[0.4, -1.0], [0.31, -0.7], [0.22, -0.3], [0.155, 0.0], [0.14, 0.1]], sides: 27, subdiv: 1, lobes: 9, lobeDepth: 0.13, lobeTwist: 14, lobeFade: 0.5, legs: 0.25, color: AL.ashDark, mat: 'cloth' },
    { ...tufts('hips', [0, 0, 0], 0.18, 0.16, [{ y: 0.02, k: 0.86, n: 11, len: 0.66, droop: 78, w: 0.17 }, { y: -0.3, k: 1.2, n: 13, len: 0.6, droop: 80, w: 0.17 }, { y: -0.62, k: 1.72, n: 17, len: 0.42, droop: 76, w: 0.2 }], { color: AL.ash, mat: 'cloth', seed: 5 }), legs: 0.2 },
    band('hips', [0, 0.1, 0], 0.15, 0.13, 0.05, AL.soot, { mat: 'cloth' }),
    ring('hips', [0, 0.1, 0.15], [0, 0, 0], 0.055, { color: AL.brass }),
    ring('hips', [0.035, -0.02, 0.17], [0, 60, 12], 0.045, { color: AL.brass }),
    // shoulder cape of soot with a stiff collar
    { shape: 'lathe', bone: 'chest', profile: [[0.37, -0.12], [0.33, 0.06], [0.2, 0.22], [0.12, 0.29]], sides: 20, lobes: 10, lobeDepth: 0.06, squash: [1, 0.72], color: AL.soot, mat: 'cloth' },
    { shape: 'torus', bone: 'chest', r: 1, tube: 0.04, segs: 20, sides: 4, scale: [0.352, 0.36, 0.254], pos: [0, -0.02, 0], color: AL.brass, mat: 'metal' },
    tufts('chest', [0, -0.08, 0], 0.35, 0.25, [{ y: 0, n: 19, len: 0.24, droop: 70, w: 0.28 }], { color: AL.ashDeep, mat: 'cloth', seed: 8 }),
    { shape: 'shell', bone: 'chest', r: [0.19, 0.3, 0.17], az: [40, 320], pol: [34, 84], thickness: 0.016, segs: [12, 2], pos: [0, 0.24, -0.03], rot: [-10, 0, 0], color: AL.soot, mat: 'leather' },
    slab('chest', [[-0.06, -0.09], [0, -0.14], [0.06, -0.09], [0.075, 0.05], [0, 0.09], [-0.075, 0.05]], 0.03, [0, 0.03, 0.235], [-14, 0, 0], AL.brass, { mat: 'metal' }),
    // face of a drowned candle; mitre split like a chimney
    { shape: 'loft', bone: 'neck', path: [[0, -0.05, 0, 0.055], [0, 0.1, 0.03, 0.045]], sides: 7, color: 'skin', mat: 'skin' },
    { shape: 'loft', bone: 'head', path: [[0, -0.12, 0.045, 0.035, 0.04], [0, -0.04, 0.02, 0.068, 0.085], [0, 0.06, 0.0, 0.088, 0.105], [0, 0.12, -0.01, 0.08, 0.1]], sides: 9, color: 0xb3a99c, mat: 'skin' },
    // death mask of candle wax, long as a sermon: the pale spot the eye finds from above
    { shape: 'extrude', bone: 'head', outline: [[-0.03, -0.3], [0.025, -0.31], [0.07, -0.19], [0.105, -0.04], [0.11, 0.06], [0.06, 0.1], [-0.06, 0.1], [-0.11, 0.06], [-0.105, -0.04], [-0.07, -0.18]], depth: 0.07, bevel: 0.03, pos: [0, 0.03, 0.125], rot: [-24, 0, 0], color: 0xd9cdb6, mat: 'bone', smooth: 40 },
    tine('head', [[0, 0.09, 0.15], [0, 0.0, 0.205], [0, -0.05, 0.185]], 0.026, { color: 0xc9bca4, mat: 'bone', sides: 4, subdiv: 0 }),
    { shape: 'extrude', bone: 'head', outline: [[-0.034, -0.012], [0.03, -0.024], [0.036, 0.012], [-0.022, 0.024]], depth: 0.03, pos: [0.05, 0.03, 0.166], rot: [-24, 0, -8], color: AL.black, mat: 'cloth', smooth: 0, mirror: true },
    { shape: 'extrude', bone: 'head', outline: [[-0.016, -0.07], [0.016, -0.07], [0.022, 0.0], [0, 0.02], [-0.022, 0]], depth: 0.03, pos: [0, -0.12, 0.206], rot: [-24, 0, 0], color: AL.black, mat: 'cloth', smooth: 0 },
    ...[-1, 1].map((s): PartDef => ({ shape: 'loft', bone: 'head', path: [[0, 0.07, s * 0.025, 0.1, 0.07], [0, 0.2, s * 0.05, 0.135, 0.06], [0, 0.38, s * 0.06, 0.14, 0.05], [0, 0.55, s * 0.045, 0.085, 0.035], [s * 0.01, 0.68, s * 0.02, 0.008, 0.008]], sides: 8, subdiv: 1, power: 2.4, color: AL.soot, mat: 'cloth', smooth: 40 })),
    // orphreys: brass seams along the edge and up the middle of the mitre
    { shape: 'loft', bone: 'head', path: [[0.112, 0.12, 0.05, 0.012], [0.142, 0.26, 0.075, 0.014], [0.135, 0.42, 0.075, 0.014], [0.08, 0.57, 0.055, 0.012], [0.008, 0.69, 0.03, 0.01]], sides: 4, subdiv: 1, color: AL.brass, mat: 'metal', mirror: true },
    { shape: 'loft', bone: 'head', path: [[0, 0.5, 0.1, 0.012], [0, 0.6, 0.075, 0.01], [0, 0.7, 0.035, 0.008]], sides: 4, subdiv: 0, color: AL.brass, mat: 'metal' },
    // a flame cut in brass, tally strokes under it
    { shape: 'extrude', bone: 'head', outline: [[0, 0], [0.05, 0.05], [0.055, 0.12], [0.025, 0.1], [0.03, 0.2], [0, 0.3], [-0.012, 0.19], [-0.04, 0.23], [-0.055, 0.1]], depth: 0.02, pos: [0, 0.2, 0.112], rot: [-1, 0, 0], color: AL.brass, mat: 'metal', smooth: 0 },
    ...[-0.045, -0.015, 0.015, 0.045].map((x): PartDef => ({ shape: 'box', bone: 'head', size: [0.008, 0.05, 0.02], pos: [x, 0.16, 0.112], color: AL.brass, mat: 'metal' })),
    band('head', [0, 0.1, 0], 0.112, 0.115, 0.024, AL.brass, { mat: 'metal' }),
    ...(['lappet_l', 'lappet_r'] as const).map((c): PartDef => ({ shape: 'ribbon', bone: '', chain: c, width: 0.07, width2: 0.1, cols: 3, jag: 0.6, color: AL.soot })),
    ...(['stole_l', 'stole_r'] as const).map((c): PartDef => ({ shape: 'ribbon', bone: '', chain: c, width: 0.1, width2: 0.13, cols: 4, jag: 0.5, color: AL.soot, mat: 'cloth' })),
    { shape: 'ribbon', bone: '', chain: 'train', width: 0.5, width2: 1.0, cols: 11, folds: 4, foldDepth: 0.07, bow: 0.1, rows: 1, jag: 1, color: AL.ash, mat: 'cloth' },
    // wide sleeves
    lame('upperarm_L', [-0.02, 0.0, 0], [0.12, 0.12, 0.13], [0, 0, -14], AL.soot, { mat: 'cloth' }),
    arm(0.36, 0.35, [0.07, 0.072, 0.064, 0.09, 0.125], { color: AL.ash, mat: 'cloth', sides: 8 }),
    tufts('forearm_L', [0, -0.27, 0], 0.1, 0.1, [{ y: 0, n: 8, len: 0.2, droop: 74, w: 0.34 }], { color: AL.ashDark, mat: 'cloth', seed: 24 }),
    tufts('forearm_R', [0, -0.27, 0], 0.1, 0.1, [{ y: 0, n: 8, len: 0.2, droop: 74, w: 0.34 }], { color: AL.ashDark, mat: 'cloth', seed: 25 }),
    { shape: 'rbox', bone: 'hand_L', size: [0.06, 0.11, 0.075], round: 0.6, segs: 0, pos: [0, -0.06, 0.01], color: 'skin', mat: 'skin', mirror: true },
    ...[-0.022, 0.0, 0.022].map((x): PartDef => tine('hand_L', [[x, -0.1, 0.02], [x * 1.4, -0.16, 0.05], [x * 1.4, -0.2, 0.03]], 0.013, { color: 'skin', mat: 'skin', sides: 4, subdiv: 0, mirror: true })),
    ...book,
    { shape: 'chain', bone: '', chain: 'censer', link: { shape: 'torus', bone: '', r: 0.034, tube: 0.011, segs: 7, sides: 3, pos: [0, -0.075, 0], rot: [90, 45, 0], scale: [1, 1, 2.1], color: AL.iron, mat: 'metal' } },
    ...barrel('censer_4'),
  ],
  portrait: { yaw: 22, center: 0.66, zoom: 1.0 },
};
