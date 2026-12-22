/**
 * boss_letzter_koenig — the last King: not a monster but a very tired giant in wet ermine. Verdigris crown with eight
 * teeth of sunglass, a scepter that still holds the light, a beard that stands in the current. 7.4 m on his feet.
 * The crown sits on a bone of its own, so that he can lay it down before the last phase (see kingStance.ts).
 */
import { arm, boot, tine, torso, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef, Proportions } from '../../types';
import { inHand } from '../../weapons';
import { barnacles, elar, ring, VM, VR_PALETTE } from './shared';

export const KING: Proportions = { hipY: 0.98, hipW: 0.13, spineY: 1.09, chestY: 1.32, chestZ: 0.02, neckY: 1.6, headY: 1.65, headZ: 0.05, shoulderW: 0.31, shoulderY: 1.51, upperArm: 0.35, foreArm: 0.34, thigh: 0.48, shin: 0.42 };
export const CROWN_BONE = 'krone';

/** Scepter in weapon space, 1.3 m (4.5 m on the giant): fluted shaft, cage of four horns around a sunglass sun. */
const scepter: PartDef[] = [
  { shape: 'loft', bone: '', path: [[0, -0.58, 0, 0.016], [0, -0.5, 0, 0.03], [0, -0.42, 0, 0.018], [0, 0.0, 0, 0.022], [0, 0.44, 0, 0.018], [0, 0.52, 0, 0.034], [0, 0.56, 0, 0.022]], sides: 7, color: VM.bronze, mat: 'metal', gloss: 0.5 },
  ...[-0.3, 0.12, 0.34].map((y): PartDef => ring('', [0, y, 0], 0.027, 0.01, [0, 0, 0], VM.crest, 8)),
  { shape: 'crystal', bone: '', r: 0.082, h: 0.24, sides: 6, pos: [0, 0.7, 0], color: 'accent', emissive: 1 },
  ...[0, 90, 180, 270].map((a): PartDef => {
    const s = Math.sin(a / 57.3);
    const c = Math.cos(a / 57.3);
    return tine('', [[s * 0.02, 0.54, c * 0.02], [s * 0.115, 0.62, c * 0.115], [s * 0.125, 0.74, c * 0.125], [s * 0.06, 0.88, c * 0.06]], 0.024, { color: VM.verdi, mat: 'metal', sides: 5 });
  }),
  ...[45, 135, 225, 315].map((a): PartDef => ({ shape: 'extrude', bone: '', outline: [[-0.02, 0.1], [0.02, 0.1], [0, 0.22]], depth: 0.012, pos: [0, 0.62, 0], rot: [0, a, 0], color: VM.crest, mat: 'metal', smooth: 0 })).map((p, i): PartDef => ({ ...p, rot: [0, 45 + i * 90, 62] })),
];

const SPIKES = 8;
/** The crown: a broad worn band, arches of verdigris, eight teeth, the front one the tallest, one of them chipped. */
const crown: PartDef[] = [
  { shape: 'lathe', bone: CROWN_BONE, profile: [[0.118, -0.03], [0.126, -0.02], [0.13, 0.045], [0.138, 0.06], [0.126, 0.06], [0.118, 0.0]], sides: 16, color: VM.verdi, mat: 'metal', gloss: 0.5 },
  { shape: 'torus', bone: CROWN_BONE, r: 0.13, tube: 0.011, segs: 16, sides: 3, pos: [0, -0.02, 0], color: VM.crest, mat: 'metal' },
  { shape: 'torus', bone: CROWN_BONE, r: 0.137, tube: 0.01, segs: 16, sides: 3, pos: [0, 0.055, 0], color: VM.crest, mat: 'metal' },
  ...Array.from({ length: SPIKES }, (_, i): PartDef[] => {
    const a = (i / SPIKES) * Math.PI * 2;
    const s = Math.sin(a);
    const c = Math.cos(a);
    const h = i === 0 ? 0.24 : i === 3 ? 0.11 : i % 2 === 0 ? 0.19 : 0.15;
    return [
      { shape: 'extrude', bone: CROWN_BONE, outline: [[-0.044, 0], [0.044, 0], [0.026, 0.05], [0.018, 0.075], [-0.018, 0.075], [-0.026, 0.05]], depth: 0.022, pos: [s * 0.134, 0.05, c * 0.134], rot: [8, (a * 180) / Math.PI, 0], color: VM.verdiLight, mat: 'metal', smooth: 0 },
      { shape: 'crystal', bone: CROWN_BONE, r: 0.026, h, sides: 5, mid: 0.35, pos: [s * 0.146, 0.1 + h * 0.4, c * 0.146], rot: [c * 9, 0, -s * 9], color: 'accent', emissive: 1 },
    ];
  }).flat(),
  ...barnacles(CROWN_BONE, [0, 0.01, 0], [0.13, 0.04, 0.13], 5, 3, [100, 220], [-20, 20], 0.016),
];

/** One half of the robe: a pleated tube over thigh and shin, so that it folds when he sits. */
function robe(side: 'L' | 'R'): PartDef {
  const s = side === 'L' ? 1 : -1;
  return {
    shape: 'loft', bone: `thigh_${side}`,
    path: [[-s * 0.04, 0.09, 0.0, 0.17, 0.165], [s * 0.01, -0.12, 0.0, 0.185, 0.185], [s * 0.03, -0.32, 0.0, 0.195, 0.2], [s * 0.04, -0.46, 0.0, 0.2, 0.215], [s * 0.05, -0.64, -0.01, 0.205, 0.235], [s * 0.06, -0.84, -0.02, 0.23, 0.265]],
    bones: [`thigh_${side}`, `thigh_${side}`, `thigh_${side}`, `shin_${side}`, `shin_${side}`, `shin_${side}`],
    sides: 12, subdiv: 0, capEnd: 'flat', capStart: 'none', color: 'base', mat: 'cloth',
  };
}

export const koenig: ModelRecipe = {
  archetype: 'humanoid',
  proportions: KING,
  palette: { ...VR_PALETTE, base: VM.petrol, secondary: VM.ermine, skin: 0xa79c88, accent: VM.sunglass },
  scale: 1.0,
  glow: 1.7,
  height: 2.12,
  shadowRadius: 0.62,
  anim: { set: 'vr_king', walkSpeed: 0.8, runSpeed: 2.4, lean: 3, tempo: 0.85, idleScale: 0.8 },
  // the crown first: spinner number 0 stands still at angle 0
  spinners: [{ name: CROWN_BONE, bone: 'head', pos: [0, 0.165, -0.015], spin: 0, tilt: [-7, 3] }],
  chains: [
    { name: 'mantel', bone: 'chest', pos: [0, 0.13, -0.19], dir: [0, -1, -0.34], segments: 6, segLen: 0.27, stiffness: 40, damping: 8, drag: 0.8, sway: 1.5 },
    { name: 'bart', bone: 'head', pos: [0, -0.07, 0.12], dir: [0.04, -1, 0.42], segments: 5, segLen: 0.12, stiffness: 17, damping: 4, drag: 1.6, sway: 7 },
    { name: 'bart_l', bone: 'head', pos: [0.05, -0.05, 0.1], dir: [0.3, -1, 0.3], segments: 4, segLen: 0.115, stiffness: 15, damping: 4, drag: 1.8, sway: 9 },
    { name: 'bart_r', bone: 'head', pos: [-0.05, -0.05, 0.1], dir: [-0.2, -1, 0.36], segments: 4, segLen: 0.11, stiffness: 15, damping: 4, drag: 1.8, sway: 9 },
    { name: 'stola', bone: 'hips', pos: [0, 0.05, 0.19], dir: [0, -1, 0.09], segments: 4, segLen: 0.2, stiffness: 40, damping: 7, drag: 0.8, sway: 2, hang: 0.75 },
    { name: 'sleeve_L', bone: 'forearm_L', pos: [0, -0.06, -0.05], dir: [0, -1, -0.25], segments: 3, segLen: 0.16, stiffness: 26, damping: 5, drag: 1.3, sway: 3, hang: 0.75 },
    { name: 'sleeve_R', bone: 'forearm_R', pos: [0, -0.06, -0.05], dir: [0, -1, -0.25], segments: 3, segLen: 0.16, stiffness: 26, damping: 5, drag: 1.3, sway: 3, hang: 0.75 },
  ],
  parts: [
    torso([[0, -0.1, 0, 0.19, 0.17], [0, 0.05, 0.0, 0.2, 0.175], [0, 0.2, 0.01, 0.19, 0.17], [0, 0.38, 0.02, 0.25, 0.19], [0, 0.52, 0.01, 0.27, 0.17], [0, 0.6, 0.0, 0.12, 0.11]], ['hips', 'hips', 'spine', 'chest', 'chest', 'chest'], { color: 'base', mat: 'cloth', sides: 13, subdiv: 1, power: 2.2 }),
    robe('L'), robe('R'),
    tufts('shin_L', [0.06, -0.38, -0.02], 0.22, 0.25, [{ y: 0, n: 13, len: 0.12, droop: 70, w: 0.4 }], { color: VM.petrolDark, mat: 'cloth', seed: 3 }),
    tufts('shin_R', [-0.06, -0.38, -0.02], 0.22, 0.25, [{ y: 0, n: 13, len: 0.12, droop: 70, w: 0.4 }], { color: VM.petrolDark, mat: 'cloth', seed: 5 }),
    // breastplate under the mantle, chain of office, crest
    { shape: 'loft', bone: 'chest', path: [[0, -0.2, 0.06, 0.16, 0.13], [0, -0.05, 0.07, 0.2, 0.155], [0, 0.08, 0.06, 0.21, 0.15], [0, 0.17, 0.03, 0.15, 0.12]], sides: 12, subdiv: 1, power: 2.3, color: 'metal', mat: 'metal', gloss: 0.4 },
    ...elar('chest', [0, 0.02, 0.225], 0.095, [-4, 0, 0]),
    ...Array.from({ length: 11 }, (_, i): PartDef => { const a = ((-75 + i * 15) * Math.PI) / 180; return { shape: 'crystal', bone: 'chest', r: 0.019, h: 0.036, sides: 6, pos: [Math.sin(a) * 0.2, 0.14 - Math.cos(a) * 0.19, 0.19 + Math.cos(a) * 0.035], rot: [90, 0, 0], color: i % 2 === 0 ? VM.crest : VM.verdiLight, mat: 'metal' }; }),
    { shape: 'ribbon', bone: '', chain: 'stola', width: 0.19, width2: 0.25, cols: 6, folds: 1, foldDepth: 0.02, jag: 0.6, color: VM.cloth },
    ...elar('stola_2', [0, 0.02, 0.022], 0.085), ring('hips', [0, 0.06, 0], 0.205, 0.027, [4, 0, 0], VM.bronzeLight, 16),
    // the mantle: ermine over the shoulders in three wet rows, dark tails, a hem heavy with water
    tufts('chest', [0, 0.13, -0.01], 0.23, 0.17, [{ y: 0.0, k: 1.16, n: 24, len: 0.23, droop: 66, w: 0.3 }, { y: 0.06, k: 1.0, n: 21, len: 0.22, droop: 46, w: 0.32 }, { y: 0.1, k: 0.74, n: 16, len: 0.2, droop: 24, w: 0.34 }], { color: 'secondary', mat: 'fur', seed: 7, vary: 0.2 }),
    tufts('chest', [0, 0.1, -0.01], 0.3, 0.235, [{ y: 0.0, n: 11, len: 0.12, droop: 64, w: 0.2 }], { color: 0x2b2a2e, mat: 'fur', seed: 9 }),
    { shape: 'loft', bone: 'chest', path: [[0.1, 0.2, 0.1, 0.05, 0.04], [0.14, 0.06, 0.2, 0.05, 0.03], [0.15, -0.12, 0.215, 0.05, 0.026], [0.15, -0.3, 0.2, 0.045, 0.024]], sides: 6, subdiv: 0, color: 'secondary', mat: 'fur', mirror: true },
    { shape: 'ribbon', bone: '', chain: 'mantel', width: 0.62, width2: 1.18, cols: 13, folds: 4, foldDepth: 0.055, bow: 0.16, rows: 1, jag: 0.3, color: VM.cloth, shade: 0.96 },
    ...[1, 2, 3, 4].flatMap((i): PartDef[] => [-0.3, -0.1, 0.12, 0.32].map((u, j): PartDef => ({ shape: 'crystal', bone: `mantel_${i}`, r: 0.022, h: 0.12, sides: 4, mid: 0.7, pos: [u * (0.9 + i * 0.2) + (i % 2) * 0.07, -0.06 - (j % 2) * 0.05, -0.05 - Math.abs(u) * -0.12], color: 0x2b2a2e, mat: 'fur' }))),
    tufts('mantel_5', [0, -0.16, 0.03], 0.58, 0.12, [{ y: 0, n: 26, len: 0.17, droop: 70, w: 0.34 }], { color: 'secondary', mat: 'fur', seed: 17, vary: 0.2, shade: 0.72 }),
    tufts('mantel_5', [0, -0.22, 0.03], 0.55, 0.1, [{ y: 0, n: 20, len: 0.16, droop: 84, w: 0.3 }], { color: VM.siltDark, mat: 'fur', seed: 19 }),
    // head: long, hollow cheeks, heavy lids, brows drawn up in the middle
    { shape: 'loft', bone: 'neck', path: [[0, -0.04, 0, 0.075, 0.075], [0, 0.08, 0.03, 0.062, 0.066]], sides: 8, subdiv: 0, color: 'skin', mat: 'skin' },
    { shape: 'loft', bone: 'head', path: [[0, -0.1, 0.05, 0.045, 0.05], [0, -0.04, 0.035, 0.078, 0.088], [0, 0.05, 0.02, 0.098, 0.112], [0, 0.13, 0.0, 0.102, 0.118], [0, 0.19, -0.01, 0.07, 0.085]], sides: 11, subdiv: 1, color: 'skin', mat: 'skin' },
    { shape: 'loft', bone: 'head', path: [[0, 0.085, 0.118, 0.014, 0.016], [0, 0.03, 0.148, 0.019, 0.022], [0, -0.0, 0.158, 0.024, 0.02], [0, -0.014, 0.135, 0.014, 0.012]], sides: 6, subdiv: 0, color: 'skin', mat: 'skin', shade: 1.05 },
    { shape: 'loft', bone: 'head', path: [[0.018, 0.092, 0.126, 0.009], [0.048, 0.088, 0.124, 0.014, 0.013], [0.082, 0.066, 0.09, 0.007]], sides: 5, subdiv: 0, color: 'secondary', mat: 'fur', mirror: true },
    { shape: 'extrude', bone: 'head', outline: [[0.018, 0.0], [0.05, -0.012], [0.072, -0.004], [0.05, 0.014], [0.026, 0.014]], depth: 0.02, pos: [0, 0.05, 0.122], rot: [0, 14, 0], color: 0x2c2b2c, smooth: 0, mirror: true },
    { shape: 'loft', bone: 'head', path: [[0.02, 0.028, 0.124, 0.006], [0.046, 0.022, 0.118, 0.01], [0.07, 0.03, 0.094, 0.005]], sides: 4, subdiv: 0, color: 'skin', mat: 'skin', shade: 0.72, mirror: true },
    // hair and beard: white, long, never at rest
    tufts('head', [0, 0.1, -0.02], 0.1, 0.11, [{ y: 0.0, n: 15, len: 0.27, droop: 74, w: 0.22 }, { y: 0.06, k: 0.92, n: 11, len: 0.2, droop: 58, w: 0.26 }], { color: VM.ermine, mat: 'fur', seed: 4, arc: [58, 302], vary: 0.25 }),
    { shape: 'loft', bone: 'head', path: [[0.0, -0.022, 0.146, 0.012, 0.01], [0.04, -0.035, 0.132, 0.02, 0.016], [0.09, -0.09, 0.1, 0.01, 0.01], [0.105, -0.16, 0.11, 0.004]], sides: 5, subdiv: 1, color: VM.ermine, mat: 'fur', mirror: true },
    tufts('head', [0, -0.06, 0.05], 0.085, 0.085, [{ y: 0.03, n: 11, len: 0.16, droop: 70, w: 0.28 }, { y: -0.01, n: 11, len: 0.22, droop: 74, w: 0.24 }], { color: VM.ermine, mat: 'fur', seed: 14, arc: [-105, 105], vary: 0.25 }),
    { shape: 'ribbon', bone: '', chain: 'bart', width: 0.15, width2: 0.05, thickness: 0.02, cols: 5, folds: 1.5, foldDepth: 0.03, rows: 1, jag: 0.7, color: VM.ermine, mat: 'fur' },
    { shape: 'ribbon', bone: '', chain: 'bart_l', width: 0.09, width2: 0.03, cols: 4, folds: 1, foldDepth: 0.025, jag: 0.7, color: VM.ermine, mat: 'fur', shade: 0.88 },
    { shape: 'ribbon', bone: '', chain: 'bart_r', width: 0.09, width2: 0.03, cols: 4, folds: 1, foldDepth: 0.025, jag: 0.7, color: VM.ermine, mat: 'fur', shade: 0.88 },
    ...crown,
    // arms: wide sleeves over old hands
    arm(0.35, 0.34, [0.105, 0.105, 0.08, 0.075, 0.042], { color: 'base', mat: 'cloth', sides: 9 }),
    { shape: 'loft', bone: 'forearm_L', path: [[0, 0.0, 0, 0.085, 0.09], [0, -0.12, -0.01, 0.1, 0.11], [0, -0.24, -0.03, 0.115, 0.14]], sides: 10, subdiv: 0, capEnd: 'none', color: 'base', mirror: true },
    ring('forearm_L', [0, -0.24, -0.03], 0.122, 0.018, [8, 0, 0], VM.ermine, 12), ring('forearm_R', [0, -0.24, -0.03], 0.122, 0.018, [8, 0, 0], VM.ermine, 12),
    { shape: 'ribbon', bone: '', chain: 'sleeve_L', width: 0.2, width2: 0.13, cols: 5, folds: 1.5, foldDepth: 0.03, jag: 0.6, color: 'base', shade: 0.84, mirror: true },
    { shape: 'rbox', bone: 'hand_L', size: [0.075, 0.1, 0.05], round: 0.7, segs: 0, pos: [0, -0.04, 0.008], color: 'skin', mat: 'skin', mirror: true },
    ...[-0.028, -0.009, 0.01, 0.029].map((x): PartDef => tine('hand_L', [[x, -0.08, 0.01], [x * 1.1, -0.13, 0.03], [x * 1.1, -0.165, 0.055]], 0.015, { color: 'skin', mat: 'skin', sides: 5, subdiv: 0, tip: 0.008 })),
    ...[-0.028, -0.009, 0.01, 0.029].map((x): PartDef => tine('hand_R', [[x, -0.075, 0.0], [x, -0.1, 0.045], [x, -0.05, 0.06]], 0.016, { color: 'skin', mat: 'skin', sides: 5, subdiv: 0, tip: 0.012 })),
    { shape: 'torus', bone: 'hand_L', r: 0.017, tube: 0.006, segs: 7, sides: 3, pos: [0.01, -0.105, 0.02], color: VM.crest, mat: 'metal' },
    boot(0.3, 0.07, 0.1, { color: VM.bronzeDark, mat: 'leather', sides: 7 }),
    ...barnacles('shin_R', [-0.05, -0.2, 0.0], [0.21, 0.2, 0.24], 6, 11, [180, 330], [-50, 20], 0.024),
    ...barnacles('shin_L', [0.05, -0.2, 0.0], [0.21, 0.2, 0.24], 5, 15, [20, 150], [-50, 20], 0.024),
  ],
  held: { grip: 'none', set: 'vr_king', parts: inHand(scepter, 'R', 1.18) },
  portrait: { yaw: -20, center: 0.8, zoom: 0.8 },
};
