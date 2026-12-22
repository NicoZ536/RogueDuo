/**
 * ab_leerenklinge — a guard of the crown who is no longer in his armour. Bleached plates that turn to crystal at their
 * rims, one shoulder overgrown, a crest like a broken fan; what he carries is not a sword but the place where one was.
 */
import { arm, boot, leg, torso } from '../../anatomy';
import type { ModelRecipe, PartDef, Proportions } from '../../types';
import { inHand } from '../../weapons';
import { AB_PALETTE, AM, growth, plate, ring, seam, shard } from './shared';

export const HOLLOW: Proportions = { hipY: 0.99, hipW: 0.105, spineY: 1.11, chestY: 1.32, neckY: 1.56, headY: 1.62, headZ: 0.02, shoulderW: 0.25, shoulderY: 1.5, upperArm: 0.31, foreArm: 0.29, thigh: 0.48, shin: 0.43 };

/** Blade of nothing: a black strip that ends in a point, a magenta hair of light along its rim. 1.75 m. */
export const voidBlade: PartDef[] = [
  { shape: 'loft', bone: '', path: [[0, -0.2, 0, 0.018], [0, 0.1, 0, 0.022]], sides: 6, color: AM.clothDark, mat: 'leather' },
  shard('', [0, -0.18, 0], [0, -0.32, 0], 0.036, 3, { color: AM.crystalLight }),
  // cross guard: two crystals that grow out of the grip
  shard('', [0.02, 0.12, 0], [0.24, 0.2, 0], 0.04, 5, { color: AM.crystal, flat: 0.8 }), shard('', [-0.02, 0.12, 0], [-0.19, 0.27, 0], 0.036, 7, { color: AM.crystalLight, flat: 0.8 }),
  plate('', [[-0.052, 0.14], [0.052, 0.14], [0.06, 0.9], [0.05, 1.28], [0.0, 1.55], [-0.05, 1.24], [-0.056, 0.7]], 0.02, [0, 0, 0], AM.void),
  seam('', [[0.056, 0.16, 0], [0.065, 0.9, 0], [0.054, 1.29, 0], [0.0, 1.6, 0]], 0.024), seam('', [[-0.056, 0.16, 0], [-0.061, 0.7, 0], [-0.054, 1.25, 0], [0.0, 1.6, 0]], 0.024),
];

export const leerenklinge: ModelRecipe = {
  archetype: 'humanoid',
  proportions: HOLLOW,
  palette: AB_PALETTE,
  scale: 1.0,
  glow: 1.8,
  height: 2.1,
  shadowRadius: 0.5,
  anim: { set: 'ab_klinge', walkSpeed: 1.5, runSpeed: 4.2, lean: 4 },
  chains: [
    { name: 'cape', bone: 'chest', pos: [-0.04, 0.16, -0.15], dir: [0, -1, -0.24], segments: 4, segLen: 0.24, stiffness: 28, damping: 6, drag: 1.3, sway: 4, hang: 0.6 },
    { name: 'skirt', bone: 'hips', pos: [0, -0.02, 0.13], dir: [0, -1, 0.06], segments: 3, segLen: 0.2, stiffness: 34, damping: 7, drag: 1, sway: 3, hang: 0.8 },
  ],
  parts: [
    // breastplate over nothing: between chest and belt there is only dark
    torso([[0, 0.16, 0, 0.17, 0.13], [0, 0.26, 0.005, 0.2, 0.15], [0, 0.42, 0.015, 0.23, 0.165], [0, 0.52, 0, 0.19, 0.13], [0, 0.59, 0, 0.09, 0.08]], ['spine', 'chest', 'chest', 'chest', 'chest'], { color: 'base', mat: 'metal', sides: 10, power: 2.7 }),
    { shape: 'loft', bone: 'hips', path: [[0, -0.02, 0, 0.13, 0.1], [0, 0.18, 0, 0.12, 0.1]], bones: ['hips', 'spine'], sides: 7, color: AM.void, mat: 'cloth' },
    // the keel of the breastplate and the crack that runs across it
    { shape: 'loft', bone: 'chest', path: [[0, 0.2, 0.12, 0.02], [0, 0.04, 0.19, 0.03, 0.02], [0, -0.14, 0.13, 0.012]], sides: 4, subdiv: 0, color: AM.stoneLight, mat: 'metal' },
    seam('chest', [[0.13, 0.12, 0.13], [0.06, 0.05, 0.17], [0.1, -0.02, 0.165], [0.03, -0.12, 0.158]], 0.012),
    ...growth('chest', [0.15, -0.02, 0.09], [0.8, 0.1, 0.8], 3, 0.19, 9, { r: 0.034 }),
    // belt and tassets
    ring('hips', [0, 0.03, 0], 0.142, 0.026, [0, 0, 0], AM.steelDark, 10, 4),
    { shape: 'shell', bone: 'hips', r: [0.21, 0.3, 0.19], az: [35, 150], pol: [78, 138], thickness: 0.02, segs: [4, 2], pos: [0, 0.08, 0], color: 'base', mat: 'metal', mirror: true, legs: 0.7 },
    { shape: 'ribbon', bone: '', chain: 'skirt', width: 0.2, width2: 0.17, cols: 4, folds: 1.5, foldDepth: 0.03, jag: 0.8, color: AM.cloth },
    { shape: 'ribbon', bone: '', chain: 'cape', width: 0.36, width2: 0.62, cols: 7, folds: 2.5, foldDepth: 0.05, bow: 0.1, jag: 1, color: AM.clothDark },
    // helmet: a shell around a hole
    { shape: 'shell', bone: 'head', r: [0.13, 0.175, 0.15], az: [32, 328], pol: [0, 128], thickness: 0.018, segs: [10, 4], pos: [0, 0.1, 0], color: 'base', mat: 'metal' },
    { shape: 'sphere', bone: 'head', r: 0.115, detail: 1, squash: [0.95, 1.25, 1], pos: [0, 0.075, 0.012], color: AM.void, mat: 'cloth', gloss: 0 },
    { shape: 'loft', bone: 'head', path: [[0, 0.265, 0.075, 0.02], [0, 0.13, 0.165, 0.022, 0.016], [0, -0.06, 0.135, 0.008]], sides: 4, subdiv: 0, color: AM.stoneLight, mat: 'metal' },
    seam('head', [[0.095, 0.115, 0.1], [0.05, 0.105, 0.135], [0.012, 0.09, 0.145]], 0.013, 1, { mirror: true }),
    // crest: a fan of shards from the brow over the crown, one missing
    ...([[0.13, 0.22, 0.16, 0.36, 0.026], [0.07, 0.26, 0.09, 0.53, 0.034], [0.0, 0.275, -0.01, 0.63, 0.038], [-0.07, 0.26, -0.15, 0.56, 0.036], [-0.12, 0.2, -0.3, 0.38, 0.034]] as const).map(([z, y, z1, y1, r], i) => shard('head', [0, y, z], [i === 3 ? 0.03 : 0, y1, z1], r, 70 + i, { flat: 2.3, front: [0, 0.3, 1], color: i % 2 ? AM.crystalLight : AM.crystal })),
    { shape: 'lathe', bone: 'neck', profile: [[0.15, -0.09], [0.125, -0.02], [0.14, 0.05]], sides: 10, color: AM.steelDark, mat: 'metal' },
    // left shoulder: three plates, then crystal that did not stop growing
    { shape: 'shell', bone: 'upperarm_L', r: [0.2, 0.19, 0.2], az: [-30, 210], pol: [0, 84], thickness: 0.024, segs: [7, 2], pos: [0.03, 0.03, 0], rot: [0, 0, -16], color: 'base', mat: 'metal' },
    { shape: 'shell', bone: 'upperarm_L', r: [0.165, 0.17, 0.17], az: [-20, 200], pol: [40, 100], thickness: 0.02, segs: [6, 1], pos: [0.025, -0.05, 0], rot: [0, 0, -10], color: AM.stoneDark, mat: 'metal' },
    shard('upperarm_L', [0.1, 0.12, 0.02], [0.34, 0.42, -0.02], 0.075, 81, { color: AM.crystal }), shard('upperarm_L', [0.14, 0.08, 0.08], [0.42, 0.2, 0.16], 0.058, 83, { color: AM.crystalLight }), shard('upperarm_L', [0.1, 0.1, -0.08], [0.3, 0.3, -0.24], 0.06, 85, { color: AM.crystalDark }), shard('upperarm_L', [0.04, 0.16, 0.06], [0.12, 0.38, 0.14], 0.05, 87, { color: AM.crystalLight }),
    seam('upperarm_L', [[0.06, 0.2, 0.1], [0.15, 0.14, 0.14], [0.2, 0.03, 0.12]], 0.012),
    // right shoulder stays a plain guard's
    { shape: 'shell', bone: 'upperarm_R', r: [0.13, 0.12, 0.135], az: [150, 390], pol: [0, 92], thickness: 0.02, segs: [6, 2], pos: [-0.015, 0.02, 0], rot: [0, 0, 12], color: 'base', mat: 'metal' },
    arm(0.31, 0.29, [0.062, 0.064, 0.05, 0.066, 0.05], { color: AM.stoneDark, mat: 'metal', sides: 7 }),
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.068, -0.27], [0.08, -0.16], [0.075, -0.05]], sides: 8, color: 'base', mat: 'metal', mirror: true },
    shard('forearm_L', [0.05, -0.02, -0.03], [0.12, 0.12, -0.2], 0.036, 91, { color: AM.crystal, mirror: true }),
    { shape: 'rbox', bone: 'hand_L', size: [0.075, 0.11, 0.09], round: 0.5, segs: 0, pos: [0, -0.05, 0.01], color: AM.steelDark, mat: 'metal', mirror: true },
    leg(0.48, 0.43, [0.088, 0.086, 0.062, 0.076, 0.052], { color: AM.stoneDark, mat: 'metal', sides: 7 }),
    { shape: 'shell', bone: 'shin_L', r: [0.082, 0.1, 0.09], az: [-90, 90], pol: [20, 130], thickness: 0.016, segs: [5, 2], pos: [0, 0.01, 0.015], color: 'base', mat: 'metal', mirror: true },
    boot(0.29, 0.062, 0.09, { color: 'base', mat: 'metal', sides: 6 }),
    shard('shin_R', [-0.05, -0.3, 0], [-0.17, -0.04, -0.03], 0.034, 95, { color: AM.crystalLight }),
  ],
  held: { grip: 'none', set: 'ab_klinge', parts: inHand(voidBlade, 'R', 1) },
  portrait: { yaw: 24, center: 0.72, zoom: 1.02 },
};
