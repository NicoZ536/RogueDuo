/**
 * ab_kettenschlepper — palace rubble that a chain has learned to wear. The flukes of an anchor are its shoulders, the
 * head is a lamp hung between them, and round the right arm lie links as thick as a man's thigh, the rest drags behind.
 */
import type { ModelRecipe, PartDef, Proportions, Vec3Tuple } from '../../types';
import { AB_PALETTE, AM, crystal, link, ring, seam, shard } from './shared';

export const HAULER: Proportions = { hipY: 0.7, hipW: 0.2, spineY: 0.86, chestY: 1.12, chestZ: 0.06, neckY: 1.36, headY: 1.38, headZ: 0.24, shoulderW: 0.52, shoulderY: 1.36, upperArm: 0.44, foreArm: 0.46, thigh: 0.35, shin: 0.29 };

const block = (bone: string, a: Vec3Tuple, b: Vec3Tuple, w: number, d: number, seed: number, color: number = AM.stone, sides = 6): PartDef =>
  crystal(bone, [[...a, w * 0.82, d * 0.82], [a[0] * 0.7 + b[0] * 0.3, a[1] * 0.7 + b[1] * 0.3, a[2] * 0.7 + b[2] * 0.3, w, d], [...b, w * 0.8, d * 0.8]], seed, { sides, color, mat: 'stone', vary: 0.3, jitter: 0.2 });

export const kettenschlepper: ModelRecipe = {
  archetype: 'heavy',
  proportions: HAULER,
  palette: { ...AB_PALETTE, accent: 0xd070e4 },
  scale: 1.0,
  glow: 1.6,
  height: 1.8,
  shadowRadius: 0.85,
  anim: { set: 'ab_schlepper', walkSpeed: 0.95, runSpeed: 2.4, lean: 2, tempo: 0.95 },
  chains: [{ name: 'drag', bone: 'hand_R', pos: [0, -0.16, 0], dir: [0, -0.6, -1], segments: 6, segLen: 0.27, rope: { gravity: 19, air: 0.6, shape: 0, weight: 0.8, flutter: 0, body: 0.4, floor: 0.07 } }],
  parts: [
    // trunk: three courses of masonry, a corner of cornice still on it
    block('hips', [0, -0.1, 0], [0, 0.18, 0], 0.27, 0.22, 701, AM.stoneDark), block('spine', [0, -0.04, 0], [0.02, 0.26, 0.02], 0.31, 0.24, 703, AM.stone, 7), block('chest', [0, -0.1, 0], [0, 0.24, -0.02], 0.46, 0.31, 705, AM.stone, 8), block('chest', [0.02, 0.2, -0.04], [0.0, 0.4, -0.06], 0.32, 0.24, 707, AM.stoneLight, 7),
    { shape: 'rbox', bone: 'chest', size: [0.52, 0.09, 0.14], round: 0.2, segs: 0, pos: [-0.05, 0.02, 0.27], rot: [-8, 4, 7], color: AM.stoneLight, mat: 'stone' }, { shape: 'rbox', bone: 'chest', size: [0.44, 0.06, 0.1], round: 0.2, segs: 0, pos: [-0.05, -0.05, 0.27], rot: [-8, 4, 7], color: AM.stone, mat: 'stone' },
    // light where the courses do not meet
    seam('chest', [[-0.3, -0.14, 0.2], [-0.08, -0.17, 0.3], [0.14, -0.12, 0.29], [0.34, -0.17, 0.16]], 0.03), seam('spine', [[0.2, 0.2, -0.2], [0.02, 0.16, -0.27], [-0.18, 0.21, -0.19]], 0.03), seam('chest', [[0.1, 0.36, 0.14], [0.13, 0.22, 0.25], [0.05, 0.12, 0.31]], 0.022),
    // the anchor: shank down the back, arms over both shoulders, flukes like wings
    { shape: 'loft', bone: 'chest', path: [[0, -0.6, -0.3, 0.05, 0.05], [0, -0.1, -0.34, 0.06, 0.06], [0, 0.36, -0.26, 0.08, 0.08]], sides: 5, color: AM.steelDark, mat: 'metal' }, ring('chest', [0, -0.7, -0.3], 0.12, 0.032, [90, 0, 0], AM.steel, 12, 4),
    { shape: 'loft', bone: 'chest', path: [[0, 0.38, -0.3, 0.1, 0.09], [0.3, 0.42, -0.2, 0.095, 0.09], [0.6, 0.5, 0.02, 0.085, 0.08], [0.8, 0.66, 0.24, 0.06, 0.06]], side: [0, 1, 0], sides: 5, color: AM.steel, mat: 'metal', mirror: true },
    // flukes: broad blades that lie open to the sky, the left one longer, the right one chipped
    ...([1, -1] as const).map((s): PartDef => ({ shape: 'extrude', bone: 'chest', outline: (s > 0 ? [[-0.2, -0.16], [0.02, -0.28], [0.24, -0.1], [0.12, 0.62], [-0.02, 0.2], [-0.24, 0.12]] : [[-0.24, -0.1], [-0.02, -0.28], [0.2, -0.16], [0.24, 0.12], [0.02, 0.2], [-0.06, 0.42], [-0.13, 0.36]]) as [number, number][], depth: 0.07, bevel: 0.02, pos: [s * 0.68, 0.6, 0.1], rot: [52, s * 14, s * -14], color: AM.steelLight, mat: 'metal', gloss: 0.4 })),
    { shape: 'loft', bone: 'chest', path: [[0.64, 0.62, 0.0, 0.05, 0.012], [0.72, 0.62, 0.14, 0.075, 0.012], [0.76, 0.58, 0.26, 0.03, 0.01]], sides: 4, color: AM.rust, mat: 'metal', mirror: true },
    // head: a small iron lantern
    { shape: 'sphere', bone: 'head', r: 0.125, detail: 1, squash: [1, 1.05, 1], pos: [0, 0.09, 0.03], color: 'accent', emissive: 1, smooth: 0 },
    { shape: 'lathe', bone: 'head', profile: [[0.09, -0.08], [0.15, -0.05], [0.15, 0.0]], sides: 7, color: AM.steelDark, mat: 'metal', smooth: 0 }, { shape: 'lathe', bone: 'head', profile: [[0.155, 0.16], [0.09, 0.24], [0.03, 0.28]], sides: 7, color: AM.steelDark, mat: 'metal', smooth: 0 },
    ...[20, 70, 120, 180, 240, 290, 340].map((a): PartDef => { const x = Math.sin((a * Math.PI) / 180) * 0.145; const z = 0.03 + Math.cos((a * Math.PI) / 180) * 0.145; return { shape: 'loft', bone: 'head', path: [[x, -0.03, z, 0.014], [x * 1.06, 0.18, z, 0.014]], sides: 4, color: AM.steelDark, mat: 'metal' }; }), ring('head', [0, 0.33, 0], 0.05, 0.016, [90, 0, 0], AM.steel, 8),
    // left arm: stone on stone
    block('upperarm_L', [0.02, 0.14, 0], [0.02, -0.38, 0], 0.17, 0.18, 711, AM.stone), block('forearm_L', [0, 0.02, 0], [0.01, -0.4, 0.01], 0.16, 0.17, 713, AM.stoneDark), block('hand_L', [0, 0.02, 0.02], [0, -0.22, 0.04], 0.18, 0.19, 715, AM.stoneLight), shard('forearm_L', [0.1, -0.06, -0.06], [0.26, 0.18, -0.18], 0.07, 717, { color: AM.crystal }), shard('forearm_L', [0.12, -0.18, 0.02], [0.3, -0.04, 0.02], 0.05, 718, { color: AM.crystalLight }),
    seam('forearm_L', [[0.1, 0.0, 0.14], [0.02, -0.03, 0.17], [-0.1, 0.01, 0.14]], 0.018), seam('hand_L', [[-0.1, -0.04, 0.19], [0.02, -0.1, 0.22], [0.12, -0.05, 0.18]], 0.018),
    // right arm: five links wound round it, the hand is the last one's grip
    block('upperarm_R', [-0.02, 0.14, 0], [-0.02, -0.38, 0], 0.16, 0.17, 721, AM.stoneDark), block('forearm_R', [0, 0.02, 0], [0, -0.4, 0], 0.13, 0.14, 723, AM.stoneDark), block('hand_R', [0, 0.02, 0.02], [0, -0.2, 0.03], 0.15, 0.16, 725, AM.stone),
    ring('upperarm_R', [-0.02, -0.02, 0], 0.21, 0.05, [14, 0, 18], AM.steel, 12, 4), ring('upperarm_R', [-0.02, -0.18, 0], 0.2, 0.048, [-16, 0, -10], AM.steelLight, 12, 4), ring('forearm_R', [0, 0.02, 0], 0.2, 0.05, [10, 0, 14], AM.steel, 12, 4), ring('forearm_R', [0, -0.15, 0], 0.19, 0.048, [-18, 0, 8], AM.steelLight, 12, 4), ring('forearm_R', [0, -0.31, 0], 0.19, 0.048, [12, 0, -14], AM.steel, 12, 4),
    // the loose end: every link stands at a right angle to the last
    ...[0, 1, 2, 3, 4, 5].map((i) => link(`drag_${i}`, [0, -0.07, -0.115], [59, 0, 0], 0.4, 0.24, 0.045, i % 2 ? AM.steelLight : AM.steel, 4, i % 2 === 1)),
    // legs: column drums
    block('thigh_L', [0.02, 0.04, 0], [0.02, -0.3, 0.02], 0.17, 0.18, 731, AM.stone), block('shin_L', [0.01, 0.02, 0.01], [0.01, -0.33, 0.03], 0.18, 0.21, 733, AM.stoneLight), block('thigh_R', [-0.02, 0.04, 0], [-0.02, -0.3, 0.02], 0.17, 0.18, 735, AM.stoneDark), block('shin_R', [-0.01, 0.02, 0.01], [-0.01, -0.33, 0.03], 0.19, 0.2, 737, AM.stone),
    seam('shin_L', [[-0.1, 0.03, 0.17], [0.02, 0.0, 0.21], [0.12, 0.04, 0.16]], 0.016), seam('shin_R', [[0.1, 0.03, 0.17], [-0.02, 0.0, 0.21], [-0.12, 0.04, 0.16]], 0.016),
  ],
  portrait: { yaw: 26, center: 0.62, zoom: 1.08 },
};
