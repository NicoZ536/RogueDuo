/**
 * boss_ylvara — the queen who let it snow: a needle of ice with a wreath of seven points over a veil of frost. The dress
 * is a glacier in plates, under it the dark harness of the mountain princes. No face. Two long, empty hands.
 */
import { arm, tine, torso, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef } from '../../types';
import { FK_PALETTE, FM, at, band, drip, hoar, ice, lame, rim, slab, type P3 } from './shared';

/** Rings of the dress from the waist down: height (relative to hips), radius, plates, length, half width, flare. */
const DRESS: readonly [number, number, number, number, number, number][] = [
  [0.02, 0.125, 9, 0.4, 0.062, 7], [-0.22, 0.165, 10, 0.46, 0.07, 8], [-0.5, 0.215, 11, 0.5, 0.08, 9], [-0.78, 0.275, 12, 0.52, 0.088, 13],
];
/** The dress darkens towards the hem, like a glacier towards its foot. */
const PANES: readonly (readonly number[])[] = [[FM.white, FM.frost, FM.frost], [FM.frost, FM.ice, FM.white], [FM.ice, FM.iceMid, FM.frost], [FM.iceMid, FM.iceDeep, FM.ice]];
const dress = (): PartDef[] => DRESS.flatMap(([y, r, n, len, w, flare], j) => Array.from({ length: n }, (_, i): PartDef[] => {
  const a = ((i + (j % 2) * 0.5) / n) * 360 + (at(j * 7 + i) - 0.5) * 7;
  const s = Math.sin((a * Math.PI) / 180);
  const c = Math.cos((a * Math.PI) / 180);
  const l = len * (0.86 + at(j * 13 + i * 3) * 0.34);
  // floes of uneven shape, each ends in its own point
  const o: [number, number][] = [[-w * 0.7, 0.03], [w * 0.66, 0.04], [w * (1.0 + at(i + j) * 0.2), -l * 0.36], [w * 0.7, -l * 0.72], [w * (at(i * 3 + j) - 0.5) * 0.7, -l], [-w * 0.76, -l * 0.66], [-w * (1.0 + at(i * 5 + j) * 0.2), -l * 0.3]];
  const pale = (i + j) % 3;
  return slab('hips', o, 0.045, [s * r, y, c * r * 0.94], [-flare - at(i + j * 5) * 5, a, 0], { color: FM.white, pane: PANES[j]?.[pale] ?? FM.ice, inset: 0.17 }).map((p) => ({ ...p, legs: undefined }));
}).flat());

/** Long fingers of the left hand (mirrored). */
const FINGERS: readonly P3[] = [[-0.045, -0.15, 0.06], [-0.026, -0.26, 0.03], [0.0, -0.29, 0.02], [0.026, -0.27, 0.01], [0.05, -0.22, 0.0]];

export const ylvara: ModelRecipe = {
  archetype: 'floater',
  proportions: { hipY: 1.3, chestY: 1.6, neckY: 1.86, headY: 1.96, shoulderW: 0.165, shoulderY: 1.78, upperArm: 0.36, foreArm: 0.38, tailSeg: 0.34 },
  palette: { ...FK_PALETTE, base: FM.white, secondary: FM.ice },
  scale: 0.8,
  glow: 1.55,
  height: 2.6,
  shadowRadius: 0.56,
  anim: { set: 'fk_ylvara', walkSpeed: 0.9, runSpeed: 2.4, hover: 0.08, bob: 0.03, lean: 4, tempo: 0.85, idleScale: 0.5, phases: ['fk_ylvara', 'fk_ylvara', 'fk_ylvara_3'] },
  spinners: [{ name: 'kranz', bone: 'head', pos: [0, 0.2, -0.02], spin: 7 }],
  chains: [
    { name: 'train', bone: 'hips', pos: [0, 0.06, -0.12], dir: [0, -1, -0.42], segments: 6, segLen: 0.29, stiffness: 26, damping: 6, drag: 1.2, sway: 3, hang: 0.85 },
    { name: 'veil', bone: 'head', pos: [0, 0.14, -0.13], dir: [0, -1, -0.2], segments: 6, segLen: 0.27, stiffness: 24, damping: 5, drag: 1.3, sway: 4, hang: 1 },
    { name: 'side_l', bone: 'head', pos: [0.12, 0.08, -0.03], dir: [0.17, -1, -0.04], segments: 5, segLen: 0.25, stiffness: 24, damping: 5, drag: 1.3, sway: 4, hang: 1 },
    { name: 'side_r', bone: 'head', pos: [-0.12, 0.08, -0.03], dir: [-0.17, -1, -0.04], segments: 5, segLen: 0.25, stiffness: 24, damping: 5, drag: 1.3, sway: 4, hang: 1 },
  ],
  parts: [
    // the harness she was buried in, one hand wide at the waist
    torso([[0, -0.12, 0, 0.12, 0.105], [0, 0.04, 0, 0.092, 0.082], [0, 0.16, 0.0, 0.098, 0.086], [0, 0.36, 0.005, 0.15, 0.115], [0, 0.5, 0, 0.07, 0.066]], ['hips', 'hips', 'hips', 'chest', 'chest'], { color: FM.steelDark, mat: 'metal', sides: 11, subdiv: 1 }),
    { shape: 'extrude', bone: 'chest', outline: [[-0.035, -0.28], [0.035, -0.28], [0.075, -0.06], [0.135, 0.1], [0.07, 0.15], [0, 0.07], [-0.07, 0.15], [-0.135, 0.1], [-0.075, -0.06]], depth: 0.05, bevel: 0.018, pos: [0, 0.03, 0.093], rot: [3, 0, 0], color: FM.steel, mat: 'metal', smooth: 0 },
    rim('chest', [[-0.128, 0.13, 0.115], [-0.07, -0.02, 0.128], [-0.03, -0.24, 0.114]], 0.009), rim('chest', [[0.128, 0.13, 0.115], [0.07, -0.02, 0.128], [0.03, -0.24, 0.114]], 0.009),
    ...[0.14, 0.09, 0.04].map((y, i): PartDef => band('hips', [0, y, 0], 0.103 + i * 0.006, 0.092 + i * 0.006, 0.02, i % 2 ? FM.steelLight : FM.steel)),
    // core of the dress, dark between the plates; plates in four rings; frayed into snow below
    { shape: 'lathe', bone: 'hips', profile: [[0.24, -1.14], [0.28, -0.96], [0.2, -0.56], [0.13, -0.16], [0.09, 0.06]], sides: 16, subdiv: 1, color: FM.iceDark, mat: 'cloth' },
    ...dress(),
    tufts('hips', [0, -1.08, 0], 0.25, 0.23, [{ y: 0, n: 16, len: 0.34, droop: 88, w: 0.12 }], { color: FM.white, mat: 'cloth', seed: 4 }),
    // two broad floes fall over the hips like an open coat
    ...slab('hips', [[-0.05, 0.05], [0.09, 0.03], [0.14, -0.4], [0.08, -0.86], [0.0, -1.1], [-0.08, -0.7], [-0.09, -0.3]], 0.04, [0.13, 0.05, -0.05], [-9, 74, 0], { color: FM.white, pane: FM.iceMid, inset: 0.16, mirror: true }),
    { shape: 'ribbon', bone: '', chain: 'train', width: 0.24, width2: 1.05, cols: 12, folds: 4, foldDepth: 0.07, bow: 0.12, rows: 1, jag: 1, color: FM.frost, mat: 'cloth' },
    // veil: falls from the wreath over what was a face, down to the breast
    { shape: 'loft', bone: 'head', path: [[0, -0.12, 0.0, 0.085, 0.09], [0, 0.0, 0.0, 0.118, 0.13], [0, 0.12, -0.015, 0.115, 0.13], [0, 0.2, -0.025, 0.06, 0.075]], sides: 12, subdiv: 1, color: FM.frost, mat: 'cloth' },
    { shape: 'loft', bone: 'head', path: [[0, 0.17, 0.06, 0.075, 0.014], [0, 0.09, 0.128, 0.1, 0.016], [0, -0.04, 0.15, 0.108, 0.018], [0, -0.2, 0.14, 0.13, 0.022], [0.012, -0.36, 0.13, 0.1, 0.016], [0.0, -0.46, 0.135, 0.02, 0.008]], side: [1, 0, 0], sides: 10, subdiv: 1, color: FM.white, mat: 'cloth' },
    // a shadow under the cloth, nothing more
    { shape: 'loft', bone: 'head', path: [[0, 0.075, 0.137, 0.066, 0.014], [0, 0.02, 0.153, 0.076, 0.018], [0, -0.06, 0.158, 0.05, 0.014]], side: [1, 0, 0], sides: 8, subdiv: 1, color: 0xa9bcca, mat: 'cloth' },
    { shape: 'ribbon', bone: '', chain: 'veil', width: 0.22, width2: 0.6, cols: 10, folds: 3.5, foldDepth: 0.06, bow: 0.1, rows: 1, jag: 1, color: FM.white, mat: 'cloth' },
    { shape: 'ribbon', bone: '', chain: 'side_l', width: 0.13, width2: 0.2, across: 'z', cols: 5, folds: 2, foldDepth: 0.03, jag: 1, color: FM.frost, mat: 'cloth' }, { shape: 'ribbon', bone: '', chain: 'side_r', width: 0.13, width2: 0.2, across: 'z', cols: 5, folds: 2, foldDepth: 0.03, jag: 1, color: FM.frost, mat: 'cloth' },
    // crown: seven splinters of light in a steel circlet, the front one the tallest
    { shape: 'torus', bone: 'head', r: 0.122, tube: 0.014, segs: 16, sides: 4, pos: [0, 0.155, -0.012], scale: [1, 1.5, 1.08], color: FM.steelLight, mat: 'metal' },
    ...[0, 51, 103, 154, 206, 257, 309].map((a, i): PartDef => {
      const s = Math.sin(a / 57.3);
      const c = Math.cos(a / 57.3);
      const h = [0.52, 0.4, 0.32, 0.27, 0.27, 0.32, 0.4][i] as number;
      return { shape: 'loft', bone: 'head', path: [[s * 0.115, 0.15, c * 0.125 - 0.012, 0.022, 0.016], [s * 0.155, 0.15 + h * 0.34, c * 0.165 - 0.015, 0.032, 0.02], [s * 0.2, 0.15 + h, c * 0.21 - 0.04, 0.002]], sides: 4, subdiv: 0, smooth: 0, color: 'accent', emissive: 0.75 };
    }),
    ...[25, 77, 129, 180, 231, 283, 335].map((a, i): PartDef => ice('head', [Math.sin(a / 57.3) * 0.12, 0.15, Math.cos(a / 57.3) * 0.13 - 0.012], [Math.sin(a / 57.3) * 0.2, 0.27 + (i % 2) * 0.05, Math.cos(a / 57.3) * 0.21 - 0.03], 0.02, FM.white, { sides: 4 })),
    // splinters that never settle around it
    ...[10, 95, 150, 220, 300].map((a, i): PartDef => ice('kranz', [Math.sin(a / 57.3) * 0.36, i * 0.035 - 0.03, Math.cos(a / 57.3) * 0.36], [Math.sin(a / 57.3 + 0.24) * 0.38, i * 0.035 + 0.1, Math.cos(a / 57.3 + 0.24) * 0.38], 0.024, i % 2 ? FM.white : FM.ice, { sides: 4 })),
    // shoulders: small dark pauldrons with a spray of ice, a collar like a breaking wave
    lame('upperarm_L', [0, 0.0, 0], [0.09, 0.085, 0.095], [0, 0, -16], FM.steel), lame('upperarm_L', [0.004, -0.055, 0], [0.078, 0.075, 0.084], [0, 0, -22], FM.steelLight),
    ice('upperarm_L', [0.03, 0.06, -0.02], [0.16, 0.34, -0.1], 0.045, FM.white, { mirror: true }), ice('upperarm_L', [0.06, 0.04, 0.01], [0.27, 0.2, -0.04], 0.038, FM.ice, { mirror: true }), ice('upperarm_L', [0.0, 0.07, -0.05], [0.05, 0.3, -0.2], 0.035, FM.frost, { mirror: true }),
    ...[-62, -36, 36, 62].map((a, i): PartDef => ice('chest', [Math.sin((180 + a) / 57.3) * 0.1, 0.2, Math.cos((180 + a) / 57.3) * 0.08], [Math.sin((180 + a) / 57.3) * 0.26, 0.5 - Math.abs(a) * 0.002, Math.cos((180 + a) / 57.3) * 0.22], 0.05, i % 2 ? FM.ice : FM.white, { flat: 0.35, sides: 5 })),
    hoar('chest', [0, 0.2, -0.005], 0.115, 0.095, 16, 0.13, 26, 9, { w: 0.24, color: FM.white }),
    // arms: slender steel, sleeves of frost open at the elbow, hands empty
    arm(0.36, 0.38, [0.048, 0.044, 0.034, 0.034, 0.024], { color: FM.steelDark, mat: 'metal', sides: 7 }),
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.135, -0.3], [0.09, -0.16], [0.05, 0.02], [0.044, 0.07]], sides: 16, subdiv: 1, lobes: 6, lobeDepth: 0.16, lobeFade: 0.7, color: FM.frost, mat: 'cloth', mirror: true },
    tufts('forearm_L', [0, -0.28, 0], 0.125, 0.125, [{ y: 0, n: 11, len: 0.26, droop: 76, w: 0.18 }], { color: FM.white, mat: 'cloth', seed: 14 }), tufts('forearm_R', [0, -0.28, 0], 0.125, 0.125, [{ y: 0, n: 11, len: 0.26, droop: 76, w: 0.18 }], { color: FM.white, mat: 'cloth', seed: 15 }),
    { shape: 'loft', bone: 'hand_L', path: [[0, 0.03, 0, 0.02], [0, -0.05, 0.005, 0.034, 0.02], [0, -0.11, 0.008, 0.036, 0.016]], sides: 7, color: FM.frost, mat: 'skin', mirror: true },
    ...FINGERS.map(([x, y, z], i): PartDef => tine('hand_L', [[x * 0.62, -0.09, z * 0.3], [x * 0.95, y * 0.7, z + 0.012], [x, y, z - 0.01]], 0.0115 - (i === 4 ? 0.002 : 0), { color: FM.frost, mat: 'skin', sides: 5, subdiv: 1, mirror: true })),
    ...drip('forearm_L', [0.1, -0.26, -0.06], [0.02, -0.26, -0.12], 3, 0.16, 3, 0.011), ...drip('forearm_R', [-0.1, -0.26, -0.06], [-0.02, -0.26, -0.12], 3, 0.16, 8, 0.011),
  ],
  portrait: { yaw: 16, center: 0.8, zoom: 1.25 },
};
