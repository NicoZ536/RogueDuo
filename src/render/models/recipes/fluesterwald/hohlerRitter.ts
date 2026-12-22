/**
 * fw_mb_hohler_ritter — the Hollow Knight of the royal guard: the plate still stands at attention, the man inside has
 * long become leaves. A young tree has pushed the crown of the helmet open; soul light looks out through the visor.
 */
import { arm, boot, leg, tine, torso, tufts } from '../../anatomy';
import { place } from '../../compose';
import type { ModelRecipe, PartDef, Vec3Tuple } from '../../types';
import { inHand } from '../../weapons';
import { DEAD_LEAF, FW_PALETTE } from './shared';

const GOLD = 0xc79c54;
const ROYAL = 0x3d4a72;
const rad = (d: number): number => (d * Math.PI) / 180;

/** Plate band with a gilded edge around a limb. */
const band = (bone: string, y: number, r: number, mirror = true): PartDef => ({ shape: 'torus', bone, r, tube: r * 0.13, segs: 12, sides: 3, pos: [0, y, 0], color: GOLD, mat: 'metal', mirror });
/** One lame of a pauldron or tasset. */
const lame = (bone: string, pos: Vec3Tuple, r: Vec3Tuple, rot: Vec3Tuple, color: number | 'metal' = 'metal'): PartDef => ({ shape: 'shell', bone, r, az: [-20, 200], pol: [8, 82], thickness: 0.022, segs: [7, 2], pos, rot, color, mat: 'metal', mirror: true });

/** Lance in weapon space: long cone with a vamplate, a groove of gold, a pennon's rest. */
const lance: PartDef[] = [
  { shape: 'loft', bone: '', path: [[0, -0.62, 0, 0.03], [0, -0.5, 0, 0.055], [0, -0.3, 0, 0.034], [0, 0.0, 0, 0.032], [0, 0.18, 0, 0.05]], sides: 8, color: 'dark', mat: 'wood' },
  { shape: 'lathe', bone: '', profile: [[0.045, 0.3], [0.1, 0.2], [0.2, 0.14], [0.21, 0.12], [0.06, 0.12]], sides: 16, color: 'metal', mat: 'metal' },
  { shape: 'torus', bone: '', r: 0.205, tube: 0.018, segs: 16, sides: 3, pos: [0, 0.13, 0], color: GOLD, mat: 'metal' },
  { shape: 'lathe', bone: '', profile: [[0.07, 0.26], [0.078, 0.36], [0.056, 0.9], [0.032, 1.45], [0.006, 1.95]], sides: 12, lobes: 3, lobeDepth: 0.16, lobeTwist: 300, subdiv: 1, color: 0xa79a90, mat: 'metal' },
  { shape: 'torus', bone: '', r: 0.062, tube: 0.014, segs: 9, sides: 3, pos: [0, 0.86, 0], color: GOLD, mat: 'metal' },
  { shape: 'extrude', bone: '', outline: [[0.05, 0.84], [0.05, 0.6], [0.3, 0.56], [0.24, 0.66], [0.42, 0.72], [0.22, 0.78]], depth: 0.012, rot: [0, 160, 0], color: ROYAL, mat: 'cloth', smooth: 0 },
];
/** Kite shield, upright, facing +Z: the black sun of the house, rays of gold, one corner broken off. */
const shield: PartDef[] = [
  { shape: 'extrude', bone: '', outline: [[0, -0.66], [0.25, -0.3], [0.36, 0.06], [0.36, 0.3], [0.22, 0.46], [0.06, 0.38], [0.0, 0.46], [-0.2, 0.44], [-0.36, 0.36], [-0.36, 0.06], [-0.25, -0.3]], depth: 0.07, bevel: 0.03, smooth: 0, color: 'metal', mat: 'metal' },
  { shape: 'extrude', bone: '', outline: [[0, -0.54], [0.2, -0.24], [0.29, 0.06], [0.29, 0.26], [0.18, 0.37], [0.05, 0.3], [-0.02, 0.37], [-0.18, 0.36], [-0.29, 0.29], [-0.29, 0.06], [-0.2, -0.24]], depth: 0.05, pos: [0, 0, 0.03], color: ROYAL, mat: 'leather', smooth: 0 },
  { shape: 'torus', bone: '', r: 0.13, tube: 0.022, segs: 16, sides: 3, pos: [0, 0.04, 0.062], rot: [90, 0, 0], color: GOLD, mat: 'metal' },
  { shape: 'lathe', bone: '', profile: [[0.115, 0.0], [0.08, 0.03], [0.0, 0.04]], sides: 14, pos: [0, 0.04, 0.052], rot: [90, 0, 0], color: 0x17131c, mat: 'metal' },
  ...[0, 45, 90, 135, 180, 225, 270, 315].map((d, i): PartDef => ({ shape: 'extrude', bone: '', outline: [[-0.022, 0.155], [0.022, 0.155], [0, i % 2 === 0 ? 0.28 : 0.225]], depth: 0.018, pos: [0, 0.04, 0.06], rot: [0, 0, d], color: GOLD, mat: 'metal', smooth: 0 })),
];

export const hohlerRitter: ModelRecipe = {
  archetype: 'humanoid',
  proportions: { hipY: 1.02, hipW: 0.15, spineY: 1.14, chestY: 1.38, neckY: 1.66, headY: 1.72, headZ: 0.03, shoulderW: 0.33, shoulderY: 1.58, upperArm: 0.34, foreArm: 0.34, thigh: 0.48, shin: 0.45 },
  palette: { ...FW_PALETTE, base: ROYAL, secondary: DEAD_LEAF, metal: 0x747986, skin: 0x6a5a4a, accent: 0x44e6cf, dark: 0x201c26 },
  scale: 1.02,
  glow: 1.7,
  height: 2.25,
  shadowRadius: 0.72,
  anim: { tempo: 0.9, walkSpeed: 1.3, runSpeed: 3.2, lean: 5, idleScale: 0.7 },
  chains: [
    { name: 'cape', bone: 'chest', pos: [0, 0.2, -0.2], dir: [0, -1, -0.26], segments: 5, segLen: 0.29, stiffness: 40, damping: 7, drag: 1.1, sway: 3 },
    { name: 'tabard', bone: 'hips', pos: [0, 0.02, 0.17], dir: [0, -1, 0.06], segments: 3, segLen: 0.24, stiffness: 50, damping: 8, drag: 0.8, sway: 2 },
  ],
  parts: [
    // what is left inside: dark, stuffed with leaves
    torso([[0, -0.12, 0, 0.15, 0.13], [0, 0.04, 0, 0.17, 0.14], [0, 0.2, 0, 0.16, 0.13], [0, 0.4, 0, 0.22, 0.16], [0, 0.6, 0, 0.12, 0.11]], ['hips', 'hips', 'spine', 'chest', 'chest'], { color: 'dark', sides: 8, subdiv: 0, mat: 'cloth' }),
    // cuirass: peascod front with a keel, torn open over the heart
    { shape: 'loft', bone: 'chest', path: [[0, -0.27, 0.0, 0.165, 0.145], [0, -0.16, 0.012, 0.205, 0.185], [0, 0.0, 0.02, 0.265, 0.215], [0, 0.12, 0.01, 0.275, 0.2], [0, 0.22, 0.0, 0.2, 0.155], [0, 0.265, 0.0, 0.13, 0.12]], sides: 13, subdiv: 1, power: 2.3, capStart: 'none', color: 'metal', mat: 'metal' },
    { shape: 'loft', bone: 'chest', path: [[0, 0.17, 0.17, 0.012, 0.012], [0, 0.0, 0.245, 0.018, 0.016], [0, -0.16, 0.205, 0.016, 0.014], [0, -0.26, 0.15, 0.01, 0.01]], sides: 5, subdiv: 1, color: GOLD, mat: 'metal' },
    { shape: 'torus', bone: 'chest', r: 0.128, tube: 0.026, segs: 14, sides: 3, scale: [1, 1, 0.92], pos: [0, 0.27, 0], color: GOLD, mat: 'metal' },
    { shape: 'extrude', bone: 'chest', outline: [[-0.02, -0.13], [0.05, -0.08], [0.09, 0.0], [0.05, 0.05], [0.07, 0.12], [-0.01, 0.07], [-0.07, 0.1], [-0.06, 0.02], [-0.1, -0.05]], depth: 0.05, pos: [0.125, 0.04, 0.198], rot: [-4, 26, -10], color: 0x120e14, mat: 'cloth', smooth: 0 },
    { shape: 'extrude', bone: 'chest', outline: [[-0.01, -0.075], [0.03, -0.03], [0.045, 0.02], [0.0, 0.05], [-0.04, 0.02], [-0.05, -0.03]], depth: 0.06, pos: [0.125, 0.04, 0.202], rot: [-4, 26, -10], color: 'accent', emissive: 1, smooth: 0 },
    tufts('chest', [0.13, 0.03, 0.19], 0.05, 0.05, [{ y: 0, n: 8, len: 0.22, droop: 30, w: 0.32 }], { color: DEAD_LEAF, mat: 'foliage', seed: 4, arc: [-90, 90] }),
    tine('chest', [[0.13, 0.06, 0.2], [0.24, 0.18, 0.32], [0.26, 0.36, 0.36]], 0.024, { color: 0x5c4a3e, mat: 'wood', sides: 5 }),
    tufts('chest', [0.26, 0.34, 0.36], 0.02, 0.02, [{ y: 0, n: 5, len: 0.13, droop: 10, w: 0.36 }], { color: 'secondary', mat: 'foliage', seed: 44 }),
    // fauld and tassets
    ...[0, 1, 2].map((i): PartDef => ({ shape: 'lathe', bone: 'hips', profile: [[0.225 + i * 0.022, -0.05], [0.2 + i * 0.02, 0.03]], sides: 14, squash: [1, 0.86], pos: [0, 0.07 - i * 0.075, 0], color: 'metal', mat: 'metal', shade: 1 - i * 0.05 })),
    band('hips', -0.13, 0.27, false),
    { shape: 'loft', bone: 'thigh_L', path: [[0.09, 0.02, 0.05, 0.1, 0.03], [0.115, -0.12, 0.07, 0.115, 0.034], [0.1, -0.26, 0.075, 0.085, 0.03], [0.09, -0.32, 0.07, 0.04, 0.02]], side: [0.6, 0, -0.8], sides: 7, subdiv: 0, color: 'metal', mat: 'metal', mirror: true },
    // pauldrons: three lames, gilded
    lame('upperarm_L', [-0.02, -0.02, 0], [0.225, 0.2, 0.215], [0, 0, -16]),
    lame('upperarm_L', [0.0, -0.09, 0], [0.2, 0.18, 0.19], [0, 0, -22]),
    lame('upperarm_L', [0.01, -0.16, 0], [0.17, 0.16, 0.165], [0, 0, -26], GOLD),
    { shape: 'extrude', bone: 'upperarm_L', outline: [[-0.13, -0.02], [0.13, -0.02], [0.1, 0.15], [0.0, 0.22], [-0.1, 0.15]], depth: 0.024, bevel: 0.008, pos: [-0.12, 0.14, 0], rot: [0, 78, 0], color: 'metal', mat: 'metal' },
    // helmet: great helm with a snouted visor; the crown has burst
    { shape: 'loft', bone: 'head', path: [[0, -0.1, 0.0, 0.12, 0.125], [0, 0.0, 0.005, 0.15, 0.16], [0, 0.12, 0.0, 0.152, 0.165], [0, 0.22, -0.01, 0.12, 0.135], [0, 0.27, -0.01, 0.075, 0.09]], sides: 12, subdiv: 1, power: 2.2, capEnd: 'none', color: 'metal', mat: 'metal' },
    { shape: 'loft', bone: 'head', path: [[0, 0.09, 0.12, 0.125, 0.05], [0, 0.03, 0.17, 0.105, 0.06], [0, -0.05, 0.17, 0.08, 0.055], [0, -0.13, 0.12, 0.05, 0.04]], side: [1, 0, 0], sides: 10, subdiv: 1, power: 2.4, color: 'metal', mat: 'metal', shade: 1.08 },
    { shape: 'extrude', bone: 'head', outline: [[-0.125, 0.012], [-0.06, -0.012], [0, -0.004], [0.06, -0.012], [0.125, 0.012], [0.06, 0.03], [0, 0.022], [-0.06, 0.03]], depth: 0.1, pos: [0, 0.075, 0.13], color: 0x0f0c12, smooth: 0 },
    { shape: 'loft', bone: 'head', path: [[0.02, 0.078, 0.184, 0.006, 0.006], [0.055, 0.082, 0.178, 0.018, 0.011], [0.1, 0.09, 0.15, 0.005, 0.005]], sides: 4, subdiv: 0, color: 'accent', emissive: 1, mirror: true },
    ...[-0.03, 0.0, 0.03].map((x): PartDef => ({ shape: 'sphere', bone: 'head', r: 0.009, detail: 0, pos: [x, -0.05, 0.226], color: 0x0f0c12 })),
    { shape: 'loft', bone: 'head', path: [[0, 0.12, 0.17, 0.012, 0.014], [0, 0.22, 0.12, 0.012, 0.014], [0, 0.275, 0.05, 0.01, 0.012]], sides: 5, subdiv: 1, color: GOLD, mat: 'metal' },
    // the tree in the helmet: crooked, one side longer, autumn leaves for a plume
    tine('head', [[0.02, 0.2, -0.02], [0.06, 0.4, -0.06], [0.02, 0.58, -0.16], [0.08, 0.76, -0.24]], 0.05, { color: 0x5c4a3e, mat: 'wood', sides: 7 }),
    tine('head', [[-0.02, 0.22, 0.0], [-0.16, 0.38, 0.02], [-0.32, 0.46, -0.05], [-0.42, 0.62, -0.06]], 0.036, { color: 0x5c4a3e, mat: 'wood', sides: 6 }),
    tine('head', [[0.05, 0.38, -0.05], [0.2, 0.46, -0.02], [0.3, 0.6, 0.02]], 0.026, { color: 0x5c4a3e, mat: 'wood', sides: 5 }),
    ...([[0.06, 0.74, -0.23, 0.26, 3], [0.02, 0.54, -0.18, 0.25, 9], [-0.4, 0.6, -0.06, 0.22, 5], [-0.26, 0.44, -0.04, 0.2, 14], [0.29, 0.58, 0.02, 0.2, 21], [0.0, 0.3, -0.12, 0.24, 26]] as const).map(([x, y, z, l, s]): PartDef => tufts('head', [x, y, z], 0.05, 0.05, [{ y: -0.03, k: 1.5, n: 8, len: l * 0.85, droop: 40, w: 0.26 }, { y: 0.03, k: 1.1, n: 7, len: l * 0.85, droop: 4, w: 0.26 }, { y: 0.08, k: 0.55, n: 5, len: l * 0.55, droop: -6, w: 0.34 }, { y: 0.11, k: 0.12, n: 3, len: l * 0.42, droop: 4, w: 0.42 }], { color: s % 2 === 0 ? 0x74402a : 0x855a30, mat: 'foliage', seed: s, vary: 0.35 })),
    // cape and tabard of the guard, sun-bleached
    { shape: 'ribbon', bone: '', chain: 'cape', width: 0.46, width2: 0.86, cols: 10, folds: 3, foldDepth: 0.055, bow: 0.12, rows: 1, jag: 0.75, color: 'base' },
    { shape: 'ribbon', bone: '', chain: 'tabard', width: 0.24, width2: 0.26, cols: 6, folds: 1.5, foldDepth: 0.025, bow: -0.02, jag: 0.8, color: 'base', shade: 1.1 },
    tufts('chest', [0, 0.26, -0.03], 0.15, 0.12, [{ y: 0.0, n: 13, len: 0.24, droop: 30, w: 0.3 }], { color: DEAD_LEAF, mat: 'foliage', seed: 33, vary: 0.3 }),
    // arms and legs: plates over nothing; leaves escape at the joints
    arm(0.34, 0.34, [0.085, 0.09, 0.066, 0.086, 0.062], { color: 'metal', mat: 'metal', sides: 8 }),
    { shape: 'loft', bone: 'forearm_L', path: [[0, 0.06, -0.06, 0.05, 0.03], [0, 0.0, -0.095, 0.085, 0.05], [0, -0.07, -0.06, 0.05, 0.03]], side: [1, 0, 0], sides: 7, subdiv: 0, color: GOLD, mat: 'metal', mirror: true },
    ...(['forearm_L', 'forearm_R', 'shin_L', 'shin_R'] as const).map((b, i): PartDef => tufts(b, [0, 0.01, -0.02], 0.055, 0.055, [{ y: 0, n: 6, len: 0.15, droop: 24, w: 0.34 }], { color: 'secondary', mat: 'foliage', seed: 60 + i, arc: [90, 270] })),
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.066, -0.31], [0.07, -0.26], [0.1, -0.14]], sides: 11, color: 'metal', mat: 'metal', mirror: true },
    { shape: 'rbox', bone: 'hand_L', size: [0.105, 0.13, 0.12], round: 0.6, segs: 0, pos: [0, -0.05, 0.015], color: 'metal', mat: 'metal', mirror: true },
    leg(0.48, 0.45, [0.118, 0.118, 0.086, 0.1, 0.068], { color: 'metal', mat: 'metal', sides: 8, fwd: 0.02 }),
    { shape: 'loft', bone: 'shin_L', path: [[0, 0.1, 0.05, 0.05, 0.03], [0, 0.03, 0.105, 0.088, 0.05], [0, -0.05, 0.075, 0.06, 0.035], [0, -0.1, 0.06, 0.02, 0.016]], side: [1, 0, 0], sides: 7, subdiv: 0, color: GOLD, mat: 'metal', mirror: true },
    boot(0.36, 0.075, 0.12, { color: 'metal', mat: 'metal', sides: 7, subdiv: 0 }),
    tine('foot_L', [[0, 0.02, 0.2], [0, -0.01, 0.3], [0, -0.02, 0.36]], 0.04, { color: 'metal', mat: 'metal', sides: 5, subdiv: 0, mirror: true }),
    // moss on the weather side
    { shape: 'shell', bone: 'upperarm_R', r: [0.235, 0.21, 0.225], az: [170, 330], pol: [2, 48], thickness: 0, segs: [8, 3], pos: [0.01, 0.0, 0], noise: [0.03, 8, 3], color: 0x5c6844, mat: 'foliage' },
    ...[0].map((): PartDef => tufts('upperarm_R', [0.02, 0.12, -0.05], 0.1, 0.1, [{ y: 0, n: 6, len: 0.2, droop: 50, w: 0.3 }], { color: 0x5c6844, mat: 'foliage', seed: Math.round(rad(3000)) })),
  ],
  held: { grip: 'shield', parts: [...inHand(lance, 'R', 1.0), ...place(shield, { bone: 'forearm_L', pos: [0.02, -0.3, 0.1], rot: [90, 0, 0], scale: 1.05 })] },
  portrait: { yaw: 26, center: 0.66, zoom: 1.0 },
};
