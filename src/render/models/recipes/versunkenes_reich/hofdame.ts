/**
 * vr_mb_ertrunkene_hofdame — the lady of the court, 6.3 m with the veil: as under water it stands straight up above
 * her. Wide panniers, a waist like an hourglass, a fan of blades; in her left hand a child's hair ribbon.
 */
import { arm, tine, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef, Proportions } from '../../types';
import { inHand } from '../../weapons';
import { barnacles, elar, ring, VM, VR_PALETTE } from './shared';

export const LADY: Proportions = { hipY: 1.56, spineY: 1.56, chestY: 2.0, neckY: 2.38, headY: 2.48, shoulderW: 0.24, shoulderY: 2.25, upperArm: 0.48, foreArm: 0.47, tailSeg: 0.46 };

const BLADES = 9;
/** Open fan in weapon space: grip at the origin, blades upwards, flat in the X/Y plane. */
const fan: PartDef[] = [
  ...Array.from({ length: BLADES }, (_, i): PartDef => {
    const a = -70 + (140 * i) / (BLADES - 1);
    return { shape: 'extrude', bone: '', outline: [[-0.018, 0.06], [0.018, 0.06], [0.062, 0.46], [0.05, 0.58], [0.0, 0.74], [-0.05, 0.58], [-0.062, 0.46]], depth: 0.018, bevel: 0.006, pos: [0, 0, (i % 2) * 0.014], rot: [0, 0, -a], color: i % 2 === 0 ? VM.verdiLight : VM.verdi, mat: 'metal', gloss: 0.6, smooth: 0 };
  }),
  // silk between the ribs
  { shape: 'extrude', bone: '', outline: [[0, 0.04], ...Array.from({ length: 13 }, (_, i): [number, number] => { const a = ((70 - (140 * i) / 12) * Math.PI) / 180; return [Math.sin(a) * 0.45, Math.cos(a) * 0.45]; })], depth: 0.012, pos: [0, 0, -0.006], color: VM.petrol, mat: 'cloth', smooth: 0 },
  { shape: 'cyl', bone: '', r: 0.034, h: 0.05, sides: 8, pos: [0, 0.03, 0.006], rot: [90, 0, 0], color: VM.crest, mat: 'metal' },
];

/** Dress over the panniers: a figure of eight below the waist, pleated. */
const gown = (bone: string, prof: [number, number, number][], color: number | 'base' | 'secondary', shade = 1, folds = 14, depth = 0.09): PartDef => {
  const n = folds * 3;
  const tris: number[] = [];
  const p = (i: number, j: number): [number, number, number] => {
    const [rx, rz, y] = prof[j]!;
    const a = (i / n) * Math.PI * 2;
    const f = 1 + Math.cos(a * folds) * depth * (1 - j / prof.length);
    const s = Math.sin(a);
    // panniers: square out the sides
    const q = Math.sign(s) * Math.pow(Math.abs(s), 0.72);
    return [q * rx * f, y, Math.cos(a) * rz * f];
  };
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)];
    tris.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  return { shape: 'tris', bone, tris, color, mat: 'cloth', shade };
};

export const hofdame: ModelRecipe = {
  archetype: 'floater',
  proportions: LADY,
  palette: { ...VR_PALETTE, base: VM.petrol, secondary: VM.verdiDark, skin: 0xb9c1ba },
  scale: 1.0,
  glow: 1.7,
  height: 3.95,
  shadowRadius: 0.95,
  anim: { set: 'vr_hofdame', hover: 0.1, bob: 0.05, walkSpeed: 1, runSpeed: 3, lean: 5, tempo: 0.88 },
  chains: [
    { name: 'veil', bone: 'head', pos: [0, 0.2, -0.05], dir: [0.02, 1, -0.16], segments: 6, segLen: 0.22, stiffness: 16, damping: 4, drag: 1.8, sway: 7 },
    { name: 'veil_l', bone: 'head', pos: [0.13, 0.14, -0.03], dir: [0.3, 1, -0.1], segments: 5, segLen: 0.21, stiffness: 14, damping: 4, drag: 2, sway: 9 },
    { name: 'veil_r', bone: 'head', pos: [-0.13, 0.14, -0.03], dir: [-0.24, 1, -0.2], segments: 5, segLen: 0.19, stiffness: 14, damping: 4, drag: 2, sway: 9 },
    { name: 'train', bone: 'tail_0', pos: [0, 0.0, -0.42], dir: [0, -0.62, -0.8], segments: 4, segLen: 0.42, stiffness: 26, damping: 6, drag: 1.4, sway: 3 },
    { name: 'band', bone: 'hand_L', pos: [0.0, -0.09, 0.03], dir: [0.06, -1, 0.05], segments: 4, segLen: 0.16, stiffness: 12, damping: 3, drag: 1.8, sway: 10, hang: 0.8 },
    { name: 'lace_L', bone: 'forearm_L', pos: [0, -0.02, -0.04], dir: [0.05, -1, -0.2], segments: 3, segLen: 0.19, stiffness: 22, damping: 5, drag: 1.5, sway: 5, hang: 0.7 },
    { name: 'lace_R', bone: 'forearm_R', pos: [0, -0.02, -0.04], dir: [-0.05, -1, -0.2], segments: 3, segLen: 0.19, stiffness: 22, damping: 5, drag: 1.5, sway: 5, hang: 0.7 },
  ],
  parts: [
    // gown in three tiers: overskirt on the panniers, underskirt, wet hem
    gown('hips', [[0.8, 0.44, -0.4], [0.78, 0.4, -0.2], [0.68, 0.32, -0.02], [0.42, 0.22, 0.1], [0.15, 0.13, 0.17]], 'base', 1, 14, 0.07),
    gown('tail_0', [[0.62, 0.46, -0.66], [0.66, 0.46, -0.42], [0.68, 0.4, -0.12], [0.6, 0.34, 0.0]], 'secondary', 1.02, 12, 0.12),
    gown('tail_1', [[0.5, 0.4, -0.62], [0.56, 0.42, -0.36], [0.56, 0.4, -0.1]], 'base', 0.78, 11, 0.16),
    tufts('tail_1', [0, -0.56, 0], 0.46, 0.36, [{ y: 0, n: 20, len: 0.42, droop: 82, w: 0.2 }], { color: VM.petrolDark, mat: 'cloth', seed: 3 }),
    tufts('hips', [0, -0.37, 0], 0.76, 0.42, [{ y: 0, n: 26, len: 0.17, droop: 74, w: 0.36 }], { color: VM.veil, mat: 'cloth', seed: 8, shade: 0.86, vary: 0.2 }),
    tufts('tail_0', [0, -0.62, 0], 0.6, 0.44, [{ y: 0, n: 22, len: 0.15, droop: 76, w: 0.36 }], { color: VM.shellMid, mat: 'cloth', seed: 18, vary: 0.2 }),
    { shape: 'ribbon', bone: '', chain: 'train', width: 0.6, width2: 1.0, cols: 10, folds: 3.5, foldDepth: 0.07, bow: 0.12, rows: 1, jag: 0.8, color: 'base', shade: 0.88 },
    // stomacher with pearls, crest at the waist
    { shape: 'loft', bone: 'chest', path: [[0, -0.42, 0.0, 0.12, 0.105], [0, -0.26, 0.01, 0.125, 0.11], [0, -0.04, 0.02, 0.175, 0.145], [0, 0.12, 0.02, 0.215, 0.155], [0, 0.23, 0.0, 0.18, 0.125], [0, 0.32, 0.0, 0.075, 0.075]], sides: 13, subdiv: 1, color: 'secondary' },
    { shape: 'extrude', bone: 'chest', outline: [[0, -0.5], [0.07, -0.22], [0.12, 0.08], [-0.12, 0.08], [-0.07, -0.22]], depth: 0.025, pos: [0, 0.02, 0.145], rot: [-5, 0, 0], color: VM.shellMid, mat: 'cloth', smooth: 0 },
    ...[0.04, -0.07, -0.18, -0.29, -0.39].map((y, i): PartDef => ({ shape: 'sphere', bone: 'chest', r: 0.026 - i * 0.003, detail: 0, pos: [0, y, 0.176 - i * 0.012], color: VM.veil, mat: 'crystal' })),
    ...elar('hips', [0, 0.06, 0.24], 0.13, [-34, 0, 0]),
    ring('hips', [0, 0.17, 0], 0.15, 0.026, [0, 0, 0], VM.crest, 14),
    // standing lace collar
    ...[-100, -72, -44, -16, 16, 44, 72, 100].map((a, i): PartDef => {
      const r = ((a + 180) * Math.PI) / 180;
      return { shape: 'extrude', bone: 'chest', outline: [[-0.055, 0], [0.055, 0], [0.085, 0.2], [0.04, 0.27], [0, 0.32 + (i % 2) * 0.03], [-0.04, 0.27], [-0.085, 0.2]], depth: 0.012, pos: [Math.sin(r) * 0.125, 0.24, Math.cos(r) * 0.105], rot: [28, a + 180, 0], color: VM.shell, mat: 'cloth', smooth: 0, shade: 0.94 };
    }),
    // face: a smooth oval behind the veil, only the shadow of the eyes
    { shape: 'loft', bone: 'neck', path: [[0, -0.08, 0, 0.06, 0.06], [0, 0.12, 0.01, 0.045, 0.05]], sides: 8, subdiv: 0, color: 'skin', mat: 'skin' },
    { shape: 'loft', bone: 'head', path: [[0, -0.09, 0.05, 0.03, 0.04], [0, -0.03, 0.045, 0.07, 0.08], [0, 0.07, 0.02, 0.09, 0.105], [0, 0.16, -0.01, 0.07, 0.085]], sides: 10, subdiv: 1, color: 'skin', mat: 'skin' },
    { shape: 'extrude', bone: 'head', outline: [[0.014, 0.0], [0.05, -0.012], [0.068, 0.008], [0.04, 0.026]], depth: 0.02, pos: [0, 0.045, 0.118], rot: [0, 16, 0], color: VM.petrolDark, smooth: 0, mirror: true },
    // tower of hair, coral pins
    { shape: 'loft', bone: 'head', path: [[0, 0.05, -0.05, 0.095, 0.08], [0, 0.17, -0.04, 0.105, 0.105], [0, 0.3, -0.08, 0.1, 0.1], [0, 0.4, -0.12, 0.05, 0.05]], sides: 11, subdiv: 1, color: 0x2a3b40, mat: 'fur' },
    ...[-34, 10, 44].map((a, i): PartDef => tine('head', [[Math.sin(a / 57.3) * 0.08, 0.26, 0.02], [Math.sin(a / 57.3) * 0.17, 0.4 + (i === 1 ? 0.05 : 0), 0.06], [Math.sin(a / 57.3) * 0.22, 0.5 + (i === 1 ? 0.06 : 0), 0.02]], 0.022, { color: i === 1 ? VM.coralLight : VM.coral, sides: 5, subdiv: 0 })),
    // the veil: one sheet over the face, three that stand in the water above her, lit at the hem
    { shape: 'shell', bone: 'head', r: [0.13, 0.2, 0.15], az: [-104, 104], pol: [22, 128], thickness: 0, segs: [10, 5], flare: 0.1, pos: [0, 0.06, 0.02], color: VM.veil, mat: 'cloth', shade: 0.92 },
    { shape: 'ribbon', bone: '', chain: 'veil', width: 0.24, width2: 0.62, cols: 9, folds: 2.5, foldDepth: 0.08, rows: 1, jag: 0.5, color: VM.veil },
    { shape: 'ribbon', bone: '', chain: 'veil_l', width: 0.16, width2: 0.4, cols: 7, folds: 2, foldDepth: 0.06, rows: 1, jag: 0.6, color: VM.veil, shade: 0.88 },
    { shape: 'ribbon', bone: '', chain: 'veil_r', width: 0.16, width2: 0.36, cols: 7, folds: 2, foldDepth: 0.06, rows: 1, jag: 0.6, color: VM.veil, shade: 0.8 },
    ...hem('veil', 5, 0.62, 0.22), ...hem('veil_l', 4, 0.4, 0.21), ...hem('veil_r', 4, 0.36, 0.19),
    // arms: long gloves, puffed shoulders, lace falling from the elbow
    { shape: 'loft', bone: 'upperarm_L', path: [[-0.02, 0.07, 0, 0.06, 0.07], [0.02, 0.0, 0, 0.12, 0.125], [0.02, -0.1, 0, 0.115, 0.12], [0.01, -0.17, 0, 0.055, 0.06]], sides: 10, subdiv: 1, color: 'base', mirror: true },
    ring('upperarm_L', [0.01, -0.17, 0], 0.062, 0.018, [0, 0, 0], VM.crest, 10), ring('upperarm_R', [-0.01, -0.17, 0], 0.062, 0.018, [0, 0, 0], VM.crest, 10),
    arm(0.48, 0.47, [0.055, 0.058, 0.042, 0.045, 0.028], { color: VM.shellMid, sides: 8 }),
    { shape: 'ribbon', bone: '', chain: 'lace_L', width: 0.16, width2: 0.28, cols: 6, folds: 2, foldDepth: 0.04, jag: 0.8, color: VM.veil, shade: 0.8, mirror: true },
    { shape: 'rbox', bone: 'hand_L', size: [0.055, 0.1, 0.04], round: 0.8, segs: 0, pos: [0, -0.04, 0.006], color: 'skin', mat: 'skin', mirror: true },
    ...[-0.022, 0.0, 0.022].map((x): PartDef => tine('hand_L', [[x, -0.08, 0.006], [x * 1.3, -0.16, 0.02], [x * 1.2, -0.23, 0.01]], 0.013, { color: 'skin', mat: 'skin', sides: 4, subdiv: 0, mirror: true })),
    // the child's ribbon, still tied in its bow: the only rose on her
    { shape: 'ribbon', bone: '', chain: 'band', width: 0.07, width2: 0.06, cols: 3, folds: 0, jag: 0.4, rows: 1, color: 0xd98a86 },
    ...[1, -1].map((s): PartDef => ({ shape: 'loft', bone: 'hand_L', path: [[0, -0.09, 0.04, 0.012, 0.012], [s * 0.09, -0.05, 0.05, 0.022, 0.05], [s * 0.14, -0.09, 0.05, 0.014, 0.05], [s * 0.05, -0.11, 0.045, 0.012, 0.02], [0, -0.09, 0.04, 0.01]], sides: 5, subdiv: 0, color: 0xd98a86, mat: 'cloth' })),
    ...barnacles('hips', [0, -0.1, 0], [0.72, 0.22, 0.38], 9, 6, [120, 240], [-40, 20], 0.045),
  ],
  held: { grip: 'none', set: 'vr_hofdame', parts: inHand(fan, 'R', 1.1) },
  portrait: { yaw: -22, center: 0.62, zoom: 0.94 },
};

/** Lit hem of a veil: a row of small tongues along the end of its chain. */
function hem(chain: string, last: number, w: number, seg: number): PartDef[] {
  const n = 7;
  const pts: [number, number, number, number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n - 0.5;
    pts.push([u * w * 0.98, seg * (0.9 - (i % 2) * 0.16), Math.sin(u * 14) * 0.06, 0.014, 0.022]);
  }
  return [{ shape: 'loft', bone: `${chain}_${last}`, path: pts, sides: 4, subdiv: 0, color: 'accent', emissive: 0.85 }];
}
