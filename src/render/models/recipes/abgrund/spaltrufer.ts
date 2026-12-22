/**
 * ab_spaltrufer — he tears holes and has been bent by what comes through: a hump of crystal is the highest point, a
 * lit seam runs down the spine, and the hands on their overlong arms carry the same light as an open door.
 */
import { boot, leg, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef, Proportions } from '../../types';
import { AB_PALETTE, AM, bent, crystal, growth, ring, seam, shard } from './shared';

export const CALLER: Proportions = { hipY: 0.82, hipW: 0.11, spineY: 0.93, chestY: 1.12, chestZ: 0.12, neckY: 1.24, headY: 1.24, headZ: 0.33, shoulderW: 0.25, shoulderY: 1.27, upperArm: 0.44, foreArm: 0.46, thigh: 0.4, shin: 0.35 };

const hand = (s: 1 | -1): PartDef[] => {
  const b = s > 0 ? 'hand_L' : 'hand_R';
  const n = s > 0 ? 0 : 9;
  return [
    { shape: 'loft', bone: b, path: [[0, 0.04, 0, 0.036, 0.036], [0, -0.06, 0.01, 0.075, 0.042], [0, -0.13, 0.02, 0.06, 0.035]], sides: 6, color: 'skin', mat: 'skin' },
    // the lit palm looks forward
    { shape: 'sphere', bone: b, r: 0.052, detail: 0, squash: [1, 1.3, 0.5], pos: [0, -0.07, 0.045], color: 'accent', emissive: 1, smooth: 0 },
    bent(b, [-0.05, -0.1, 0.01], [-0.105, -0.25, 0.02], [-0.085, -0.42, 0.12], 0.026, 420 + n, { color: AM.crystalLight }),
    bent(b, [0.0, -0.12, 0.01], [0.0, -0.29, 0.01], [0.0, -0.48, 0.12], 0.028, 421 + n, { color: AM.crystal }),
    bent(b, [0.05, -0.1, 0.01], [0.105, -0.24, 0.02], [0.09, -0.4, 0.12], 0.026, 422 + n, { color: AM.crystalLight }),
  ];
};

export const spaltrufer: ModelRecipe = {
  archetype: 'humanoid',
  proportions: CALLER,
  palette: { ...AB_PALETTE, base: AM.cloth },
  scale: 1.06,
  glow: 1.8,
  height: 1.78,
  shadowRadius: 0.55,
  anim: { set: 'ab_rufer', walkSpeed: 1.0, runSpeed: 3, lean: 4 },
  chains: [
    { name: 'stole', bone: 'chest', pos: [0, -0.02, 0.2], dir: [0, -1, 0.02], segments: 4, segLen: 0.2, stiffness: 30, damping: 6, drag: 1.1, sway: 3, hang: 0.8 },
    { name: 'train', bone: 'hips', pos: [0, 0.02, -0.17], dir: [0, -0.8, -0.6], segments: 3, segLen: 0.32, stiffness: 28, damping: 6, drag: 1.3, sway: 3, hang: 0.6 },
  ],
  parts: [
    // trunk bends far forward; ribs show through the cloth
    { shape: 'loft', bone: 'hips', path: [[0, -0.12, -0.02, 0.15, 0.13], [0, 0.04, -0.02, 0.145, 0.13], [0, 0.2, 0.02, 0.16, 0.14], [0, 0.36, 0.1, 0.22, 0.17], [0, 0.46, 0.18, 0.2, 0.15], [0, 0.47, 0.28, 0.11, 0.11]], bones: ['hips', 'hips', 'spine', 'chest', 'chest', 'chest'], sides: 9, color: 'base', mat: 'cloth' },
    { shape: 'lathe', bone: 'hips', profile: [[0.33, -0.72], [0.27, -0.44], [0.19, -0.1], [0.155, 0.06]], sides: 20, lobes: 7, lobeDepth: 0.15, lobeFade: 0.9, lobeTwist: -16, color: 'base' },
    tufts('hips', [0, -0.68, 0], 0.3, 0.3, [{ y: 0, n: 13, len: 0.2, droop: 76, w: 0.4 }], { color: AM.clothDark, mat: 'cloth', seed: 4 }),
    { shape: 'ribbon', bone: '', chain: 'train', width: 0.4, width2: 0.66, cols: 6, folds: 2.5, foldDepth: 0.05, bow: 0.1, jag: 0.9, color: AM.clothDark },
    { shape: 'ribbon', bone: '', chain: 'stole', width: 0.17, width2: 0.13, cols: 3, folds: 1, foldDepth: 0.02, jag: 0.6, color: AM.clothLight },
    // the hump: crystal that pushed out between the shoulder blades, highest left
    crystal('chest', [[0.02, 0.0, -0.1, 0.2, 0.16], [0.03, 0.2, -0.16, 0.24, 0.2], [0.05, 0.36, -0.22, 0.15, 0.13], [0.06, 0.45, -0.25, 0.05, 0.05]], 431, { sides: 7, color: AM.crystal }),
    ...growth('chest', [0.07, 0.3, -0.2], [0.25, 1, -0.7], 6, 0.5, 433, { r: 0.075 }),
    shard('chest', [-0.12, 0.2, -0.14], [-0.34, 0.46, -0.32], 0.07, 441, { color: AM.crystalLight }), shard('chest', [0.22, 0.14, -0.1], [0.46, 0.3, -0.22], 0.06, 443, { color: AM.crystalDark }),
    // spine: light from the neck to the belt
    seam('chest', [[0, 0.24, 0.08], [-0.03, 0.31, -0.06], [-0.05, 0.22, -0.32], [-0.03, 0.0, -0.33]], 0.03), seam('hips', [[-0.02, 0.24, -0.16], [0, 0.1, -0.175], [0.01, -0.12, -0.21]], 0.02),
    // head: a hooded beak, blind
    { shape: 'loft', bone: 'head', path: [[0, 0.14, -0.2, 0.1, 0.09], [0, 0.13, -0.06, 0.125, 0.12], [0, 0.07, 0.06, 0.11, 0.125], [0, 0.03, 0.12, 0.085, 0.11]], side: [1, 0, 0], sides: 9, capEnd: 'none', color: AM.clothLight, mat: 'cloth' },
    { shape: 'loft', bone: 'head', path: [[0, 0.06, 0.02, 0.085, 0.09], [0, 0.01, 0.13, 0.062, 0.07], [0, -0.06, 0.2, 0.02, 0.02]], side: [1, 0, 0], sides: 7, color: 'skin', mat: 'skin' },
    crystal('head', [[0, 0.09, 0.1, 0.07, 0.03], [0, 0.03, 0.17, 0.062, 0.028], [0, -0.02, 0.2, 0]], 451, { sides: 5, color: AM.crystalDark }),
    seam('head', [[-0.05, 0.06, 0.15], [0, 0.05, 0.185], [0.05, 0.06, 0.15]], 0.012),
    { shape: 'shell', bone: 'chest', r: [0.32, 0.22, 0.27], az: [-180, 180], pol: [24, 82], thickness: 0.02, segs: [12, 2], flare: 0.08, pos: [0, 0.06, 0.06], rot: [24, 0, 0], color: AM.clothDark, mat: 'cloth' },
    ring('hips', [0, 0.06, 0], 0.162, 0.024, [8, 0, 3], AM.steel, 11), ring('hips', [0.13, -0.05, 0.12], 0.05, 0.013, [90, 30, 0], AM.steel, 8), ring('hips', [0.15, -0.14, 0.14], 0.042, 0.012, [20, 0, 80], AM.steelLight, 8),
    // arms: too long, bare, wrapped at the elbow
    { shape: 'loft', bone: 'upperarm_L', path: [[0, 0.05, 0, 0.085, 0.09], [0, -0.1, 0, 0.085, 0.085], [0, -0.26, 0, 0.09, 0.1]], sides: 7, color: AM.cloth, mat: 'cloth', capEnd: 'flat', mirror: true },
    { shape: 'loft', bone: 'upperarm_L', path: [[0, -0.2, 0, 0.045], [0, -0.44, 0, 0.042]], sides: 6, color: 'skin', mat: 'skin', mirror: true },
    { shape: 'loft', bone: 'forearm_L', path: [[0, 0.03, 0, 0.044], [0, -0.13, 0.0, 0.05], [0, -0.34, 0, 0.036], [0, -0.46, 0, 0.034]], sides: 6, color: 'skin', mat: 'skin', mirror: true },
    shard('forearm_L', [0.03, -0.06, -0.02], [0.08, 0.14, -0.14], 0.03, 461, { color: AM.crystal, mirror: true }), ring('forearm_L', [0, -0.36, 0], 0.046, 0.016, [0, 0, 8], AM.steel, 8), ring('forearm_R', [0, -0.3, 0], 0.048, 0.016, [6, 0, 0], AM.steel, 8),
    ...hand(1), ...hand(-1),
    leg(0.4, 0.35, [0.08, 0.075, 0.05, 0.055, 0.04], { color: AM.clothDark, mat: 'cloth', sides: 6 }),
    boot(0.25, 0.05, 0.07, { color: AM.steelDark, mat: 'leather', sides: 6 }),
  ],
  portrait: { yaw: 32, center: 0.68, zoom: 1.08 },
};
