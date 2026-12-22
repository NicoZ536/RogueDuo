/** boss_waldhueter — the forest keeper: stag skull with a crown of antlers, a caught sun burning in a rib cage of wood. */
import { arm, leg, tine, torso, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef, Vec3Tuple } from '../../types';
import { HEARTWOOD } from './shared';

const BARK = 0x443a3b;
const BARK_LIGHT = 0x62554c;
const MOSS = 0x55643c;
const RUST = 0x7f4a2c;

/** Crown of antlers: the left one whole, the right one broken off long ago. */
const antler: PartDef[] = [
  tine('head', [[0.11, 0.18, -0.06], [0.42, 0.36, -0.22], [0.82, 0.58, -0.22], [1.12, 0.96, -0.04], [1.14, 1.42, 0.2]], 0.1, { sides: 8, subdiv: 2, color: 'bone' }),
  tine('head', [[0.3, 0.31, -0.17], [0.38, 0.56, 0.04], [0.3, 0.8, 0.24]], 0.056, { sides: 6, color: 'bone' }),
  tine('head', [[0.58, 0.46, -0.24], [0.66, 0.84, -0.26], [0.56, 1.2, -0.14]], 0.06, { sides: 6, color: 'bone' }),
  tine('head', [[0.86, 0.62, -0.2], [1.2, 0.7, -0.36], [1.5, 0.94, -0.4]], 0.055, { sides: 6, color: 'bone' }),
  tine('head', [[1.1, 0.92, -0.06], [1.38, 1.08, 0.06], [1.5, 1.36, 0.2]], 0.046, { sides: 6, color: 'bone' }),
  { shape: 'loft', bone: 'head', path: [[-0.11, 0.18, -0.06, 0.1], [-0.42, 0.36, -0.22, 0.095], [-0.74, 0.56, -0.24, 0.08], [-0.9, 0.74, -0.18, 0.066]], sides: 8, subdiv: 2, capStart: 'none', capEnd: 'flat', color: 'bone' },
  tine('head', [[-0.86, 0.7, -0.19], [-0.96, 0.8, -0.2], [-0.94, 0.94, -0.13]], 0.05, { sides: 5, subdiv: 0, color: 'bone', shade: 0.85 }),
  tine('head', [[-0.3, 0.31, -0.17], [-0.4, 0.54, 0.05], [-0.36, 0.82, 0.22]], 0.056, { sides: 6, color: 'bone' }),
  tine('head', [[-0.6, 0.48, -0.24], [-0.88, 0.62, -0.42], [-1.12, 0.92, -0.46]], 0.058, { sides: 6, color: 'bone' }),
];

/** Bracket fungi in rows along the old wood; their pores burn. */
const shelf = (bone: string, pos: Vec3Tuple, yaw: number, k: number): PartDef[] => [
  { shape: 'lathe', bone, profile: [[0.13, -0.03], [0.15, 0], [0.08, 0.05], [0, 0.06]], sides: 9, squash: [1, 0.72], pos, rot: [0, yaw, 0], scale: k, color: 0x8b5e3c, mat: 'skin' },
  { shape: 'lathe', bone, profile: [[0.04, -0.035], [0.142, -0.03]], sides: 9, squash: [1, 0.72], pos, rot: [0, yaw, 0], scale: k, color: 'accent', emissive: 1 },
];

/** Left shoulder: a felled stump. Right shoulder: the tree that would not die. */
const shoulders: PartDef[] = [
  { shape: 'lathe', bone: 'upperarm_L', profile: [[0.12, -0.2], [0.27, -0.06], [0.24, 0.1], [0.2, 0.22], [0.215, 0.3]], sides: 18, lobes: 6, lobeDepth: 0.14, lobeTwist: 30, pos: [0.06, 0.04, -0.02], rot: [-8, 0, -24], color: 'base', mat: 'bark' },
  { shape: 'lathe', bone: 'upperarm_L', profile: [[0.205, 0.285], [0.16, 0.262], [0.15, 0.27], [0.1, 0.262], [0.09, 0.27], [0, 0.262]], sides: 14, pos: [0.06, 0.04, -0.02], rot: [-8, 0, -24], color: HEARTWOOD, shade: 0.62, mat: 'wood' },
  { shape: 'loft', bone: 'upperarm_R', path: [[0.02, -0.16, 0, 0.12], [-0.06, 0.02, -0.02, 0.26], [-0.12, 0.2, -0.05, 0.2], [-0.2, 0.42, -0.1, 0.11], [-0.14, 0.66, -0.16, 0.085], [-0.22, 0.9, -0.2, 0.06]], sides: 9, subdiv: 1, noise: [0.03, 6, 2], color: 'base', mat: 'bark' },
  tine('upperarm_R', [[-0.18, 0.5, -0.12], [-0.42, 0.66, -0.06], [-0.6, 0.74, 0.02]], 0.05, { color: 'base', mat: 'bark', sides: 5 }),
  tine('upperarm_R', [[-0.16, 0.62, -0.16], [0.04, 0.84, -0.26], [0.1, 0.98, -0.3]], 0.045, { color: 'base', mat: 'bark', sides: 5 }),
  ...([[-0.22, 0.98, -0.2, 0.2, 0.32, 0], [-0.6, 0.76, 0.03, 0.15, 0.26, 1], [0.1, 0.98, -0.32, 0.15, 0.26, 2]] as const).map(([x, y, z, k, len, i]): PartDef =>
    tufts('upperarm_R', [x, y, z], k, k, [{ y: -0.12, k: 1.5, n: 13, len: len * 0.72, droop: 62, w: 0.3 }, { y: -0.03, k: 1.35, n: 12, len: len * 0.72, droop: 34, w: 0.3 }, { y: 0.05, k: 0.85, n: 9, len: len * 0.7, droop: 8, w: 0.32 }, { y: 0.1, k: 0.3, n: 5, len: len * 0.65, droop: -30, w: 0.32 }], { color: i === 1 ? 0x8a6434 : RUST, mat: 'foliage', seed: 70 + i }),
  ),
];

/** A rib of living wood curving from the spine around the heart. */
const rib = (y: number, w: number): PartDef => ({
  shape: 'loft',
  bone: 'chest',
  path: [[0.06, y + 0.07, -0.2, 0.05], [w, y + 0.05, -0.06, 0.055], [w * 0.98, y, 0.22, 0.046], [w * 0.36, y - 0.06, 0.4, 0.024]],
  sides: 6,
  subdiv: 1,
  color: BARK_LIGHT,
  mat: 'wood',
  mirror: true,
});

export const waldhueter: ModelRecipe = {
  archetype: 'heavy',
  proportions: { hipY: 1.06, hipW: 0.27, spineY: 1.28, chestY: 1.66, chestZ: 0.06, neckY: 2.0, headY: 2.12, headZ: 0.2, shoulderW: 0.6, shoulderY: 1.98, upperArm: 0.62, foreArm: 0.68, thigh: 0.52, shin: 0.46 },
  palette: { base: BARK, secondary: MOSS, metal: 0x77705e, skin: BARK_LIGHT, accent: 0xffa32e, dark: 0x2c2328, bone: 0xb8ac90 },
  scale: 0.87,
  glow: 1.5,
  height: 3.0,
  shadowRadius: 1.05,
  anim: { tempo: 0.7, walkSpeed: 1.0, runSpeed: 2.6, idleScale: 1.3, lean: 3 },
  chains: [
    { name: 'mantle', bone: 'chest', pos: [0, 0.3, -0.34], dir: [0, -1, -0.34], segments: 4, segLen: 0.34, stiffness: 44, damping: 8, drag: 0.9, sway: 2 },
    { name: 'beard', bone: 'head', pos: [0, -0.1, 0.16], dir: [0, -1, 0.05], segments: 3, segLen: 0.17, stiffness: 40, damping: 6, drag: 1, sway: 3 },
  ],
  parts: [
    // trunk of a body, open at the chest: the ribs are branches around a caught sun
    torso([[0, -0.22, 0, 0.24, 0.2], [0, 0.0, 0, 0.33, 0.27], [0, 0.22, -0.03, 0.27, 0.22], [0, 0.42, -0.1, 0.3, 0.17]], ['hips', 'hips', 'spine', 'chest'], { color: 'base', mat: 'bark', sides: 10, power: 2.2, subdiv: 0 }),
    { shape: 'loft', bone: 'chest', path: [[0, -0.24, -0.16, 0.26, 0.15], [0, 0.02, -0.2, 0.4, 0.17], [0, 0.26, -0.16, 0.52, 0.22], [0, 0.42, -0.06, 0.34, 0.24]], sides: 11, subdiv: 1, power: 2.2, noise: [0.03, 5, 3], color: 'base', mat: 'bark' },
    { shape: 'sphere', bone: 'chest', r: 0.2, detail: 1, pos: [0, -0.05, 0.2], color: 'accent', emissive: 1 },
    { shape: 'torus', bone: 'chest', r: 0.29, tube: 0.016, segs: 24, sides: 3, pos: [0, -0.05, 0.22], rot: [62, 0, 0], color: 'accent', emissive: 1 },
    rib(-0.16, 0.33),
    rib(0.0, 0.39),
    rib(0.16, 0.42),
    // the hump: roots grown over each other, carrying a small forest
    { shape: 'loft', bone: 'chest', path: [[-0.6, 0.3, 0, 0.15, 0.17], [-0.32, 0.42, -0.04, 0.22, 0.27], [0, 0.44, -0.1, 0.24, 0.32], [0.32, 0.42, -0.04, 0.22, 0.27], [0.6, 0.3, 0, 0.15, 0.17]], side: [0, 0, 1], sides: 12, subdiv: 1, noise: [0.05, 4, 8], color: 'base', mat: 'bark' },
    ...([[-0.5, 0.42, 0.24, -0.18, 0.6, 0.2, 0.14, 0.64, 0.12, 0.42, 0.56, -0.1], [0.52, 0.36, 0.2, 0.26, 0.58, 0.24, -0.02, 0.62, 0.06, -0.34, 0.58, -0.2], [-0.44, 0.52, -0.2, -0.1, 0.68, -0.18, 0.2, 0.66, -0.28, 0.5, 0.42, -0.24]] as const).map((p): PartDef => ({ shape: 'loft', bone: 'chest', path: [[p[0], p[1], p[2], 0.03], [p[3], p[4], p[5], 0.06], [p[6], p[7], p[8], 0.055], [p[9], p[10], p[11], 0.025]], sides: 5, subdiv: 1, capStart: 'none', capEnd: 'none', color: BARK_LIGHT, mat: 'bark' })),
    ...shelf('chest', [0.2, 0.63, 0.12], 30, 0.9),
    ...shelf('chest', [0.36, 0.6, -0.02], 60, 0.7),
    ...shelf('chest', [-0.12, 0.7, -0.06], -20, 1.05),
    ...shelf('forearm_R', [-0.15, -0.16, -0.02], -80, 0.8),
    ...shelf('forearm_R', [-0.15, -0.32, 0.04], -70, 0.6),
    ...shoulders,
    tufts('chest', [0, 0.36, -0.05], 0.56, 0.34, [{ y: 0.0, k: 1.08, n: 30, len: 0.3, droop: 66, w: 0.26 }, { y: 0.12, k: 0.96, n: 26, len: 0.28, droop: 48, w: 0.27 }, { y: 0.21, k: 0.76, n: 20, len: 0.26, droop: 28, w: 0.28 }, { y: 0.27, k: 0.5, n: 12, len: 0.24, droop: 10, w: 0.3 }], { color: 'secondary', mat: 'foliage', seed: 6, arc: [74, 286] }),
    { shape: 'ribbon', bone: '', chain: 'mantle', width: 0.95, width2: 1.35, cols: 11, folds: 3, foldDepth: 0.07, bow: 0.18, rows: 1, jag: 0.8, color: 'secondary', shade: 0.78, mat: 'foliage' },
    ...([0, 1, 2] as const).map((i): PartDef => tufts('mantle_' + i, [0, -0.1, -0.02], 0.46 + i * 0.07, 0.14, [{ y: 0, n: 15, len: 0.3, droop: 66, w: 0.24 }], { color: i % 2 === 0 ? RUST : 'secondary', mat: 'foliage', seed: 31 + i, arc: [106, 254] })),
    // neck and stag skull
    { shape: 'loft', bone: 'neck', path: [[0, -0.1, -0.2, 0.2, 0.2], [0, 0.04, 0.0, 0.16, 0.18], [0, 0.12, 0.16, 0.12, 0.14]], sides: 9, subdiv: 0, color: 'base', mat: 'bark' },
    { shape: 'loft', bone: 'head', path: [[0, 0.1, -0.16, 0.1, 0.1], [0, 0.14, -0.02, 0.165, 0.14], [0, 0.08, 0.14, 0.13, 0.12], [0, -0.04, 0.32, 0.078, 0.085], [0, -0.15, 0.5, 0.062, 0.06], [0, -0.19, 0.57, 0.03, 0.03]], side: [1, 0, 0], sides: 10, subdiv: 1, power: 2.2, color: 'bone' },
    { shape: 'loft', bone: 'head', path: [[0, 0.2, 0.0, 0.035, 0.03], [0, 0.13, 0.17, 0.03, 0.03], [0, 0.0, 0.36, 0.024, 0.024], [0, -0.1, 0.52, 0.02, 0.02]], side: [1, 0, 0], sides: 6, subdiv: 1, color: 'bone', shade: 1.08 },
    { shape: 'sphere', bone: 'head', r: 0.075, detail: 0, squash: [0.6, 0.85, 1.1], pos: [0.122, 0.09, 0.1], rot: [20, 0, 0], color: 'dark', mirror: true },
    { shape: 'sphere', bone: 'head', r: 0.04, detail: 0, pos: [0.142, 0.095, 0.115], color: 'accent', emissive: 1, mirror: true },
    { shape: 'loft', bone: 'head', path: [[0.03, -0.12, 0.53, 0.012, 0.03], [0.044, -0.14, 0.5, 0.014, 0.034]], sides: 6, color: 'dark', mirror: true },
    { shape: 'loft', bone: 'head', path: [[0, -0.04, 0.0, 0.08, 0.05], [0, -0.14, 0.2, 0.062, 0.04], [0, -0.25, 0.42, 0.04, 0.028]], side: [1, 0, 0], sides: 8, subdiv: 1, color: 'bone', shade: 0.85 },
    ...antler,
    // hanging moss in the crown
    ...([[0.46, 0.38, -0.2, 0.3], [0.78, 0.54, -0.2, 0.42]] as const).map((p, i): PartDef => ({ ...tufts('head', [p[0], p[1], p[2]], 0.05, 0.05, [{ y: 0, n: 6, len: p[3], droop: 84, w: 0.13 }], { color: 'secondary', mat: 'foliage', seed: 50 + i }), mirror: true })),
    { shape: 'ribbon', bone: '', chain: 'beard', width: 0.2, width2: 0.08, cols: 5, folds: 1.5, foldDepth: 0.03, thickness: 0.05, jag: 0.8, color: 'secondary', mat: 'foliage' },
    // arms: twisted trunks, elbow thorns, great root hands
    arm(0.62, 0.68, [0.17, 0.165, 0.115, 0.19, 0.15], { color: 'base', mat: 'bark', sides: 9 }),
    { shape: 'loft', bone: 'forearm_L', path: [[0.1, 0.05, 0.06, 0.03], [0.17, -0.16, 0.05, 0.045], [0.06, -0.36, 0.15, 0.045], [-0.1, -0.52, 0.12, 0.035], [-0.13, -0.66, 0.02, 0.015]], sides: 6, subdiv: 1, color: 'skin', mat: 'bark', mirror: true },
    tine('forearm_L', [[0.02, 0.06, -0.1], [0.05, 0.2, -0.26], [0.06, 0.4, -0.34]], 0.07, { color: BARK_LIGHT, mat: 'wood', mirror: true }),
    tine('forearm_L', [[0.14, -0.2, -0.06], [0.28, -0.12, -0.16], [0.36, 0.04, -0.22]], 0.05, { color: BARK_LIGHT, mat: 'wood', mirror: true }),
    { shape: 'sphere', bone: 'hand_L', r: 0.2, detail: 0, squash: [1, 0.85, 0.9], pos: [0, -0.06, 0.02], noise: [0.03, 7, 4], color: 'base', mat: 'bark', mirror: true },
    ...([[-0.12, 0.08], [-0.04, 0.14], [0.05, 0.14], [0.13, 0.07]] as const).map(([x, z]): PartDef => tine('hand_L', [[x, -0.14, z], [x * 1.5, -0.32, z + 0.09], [x * 1.55, -0.5, z + 0.02]], 0.06, { color: BARK_LIGHT, mat: 'wood', sides: 6, mirror: true })),
    // legs: digitigrade trunks that end in roots
    leg(0.52, 0.46, [0.2, 0.19, 0.135, 0.15, 0.13], { color: 'base', mat: 'bark', sides: 9, fwd: 0.07 }),
    { ...tufts('hips', [0, 0.0, 0], 0.33, 0.27, [{ y: 0.04, n: 17, len: 0.42, droop: 72, w: 0.25 }, { y: 0.12, k: 0.96, n: 14, len: 0.32, droop: 56, w: 0.27 }], { color: 'secondary', mat: 'foliage', seed: 14 }) },
    ...[-64, -22, 18, 60, 150].map((a): PartDef => {
      const s = Math.sin((a * Math.PI) / 180);
      const c = Math.cos((a * Math.PI) / 180);
      return tine('foot_L', [[0, 0.1, 0], [s * 0.17, 0.05, c * 0.17], [s * 0.34, -0.04, c * 0.36]], 0.085, { color: 'base', mat: 'bark', sides: 6, subdiv: 1, mirror: true });
    }),
  ],
  portrait: { yaw: 22, center: 0.62, zoom: 1.15 },
};
