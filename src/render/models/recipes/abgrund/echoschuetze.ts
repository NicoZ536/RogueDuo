/**
 * ab_echoschuetze — a thin hunter under a hood, and half a step behind him the same hunter again, a moment late. The
 * bow is as tall as he is; its string is the only thing about him that is entirely here.
 */
import { arm, boot, leg, torso, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef, Proportions, Vec3Tuple } from '../../types';
import { inHand } from '../../weapons';
import { AB_PALETTE, AM, crystal, edge, eye, plate, ring, seam, shard } from './shared';

export const HUNTER: Proportions = { hipY: 1.02, hipW: 0.09, spineY: 1.14, chestY: 1.34, neckY: 1.57, headY: 1.62, headZ: 0.04, shoulderW: 0.19, shoulderY: 1.5, upperArm: 0.32, foreArm: 0.31, thigh: 0.49, shin: 0.45 };

/** Bow in weapon space (limbs along ±Y, belly towards +Z): two long splinters bound to a grip. */
const bow: PartDef[] = [
  { shape: 'loft', bone: '', path: [[0, -0.14, 0.0, 0.024], [0, 0, 0.01, 0.028], [0, 0.14, 0.0, 0.024]], sides: 6, color: AM.clothDark, mat: 'leather' },
  ...([1, -1] as const).flatMap((s): PartDef[] => [
    crystal('', [[0, s * 0.1, 0.0, 0.036, 0.03], [0, s * 0.34, 0.09, 0.046, 0.034], [0, s * 0.7, 0.03, 0.036, 0.026], [0, s * 0.98, -0.16, 0.022, 0.016], [0, s * 1.08, -0.13, 0]], 5 + s, { sides: 4, color: s > 0 ? AM.crystalLight : AM.crystal, vary: 0.5 }),
    shard('', [0, s * 0.42, 0.09], [0, s * 0.56, 0.24], 0.03, 9 + s, { color: AM.crystalLight, flat: 0.6 }),
  ]),
  seam('', [[0, 1.0, -0.16], [0, 0.5, -0.172], [0, -0.5, -0.172], [0, -1.0, -0.16]], 0.016),
  // light in the belly of both limbs
  ...([1, -1] as const).map((s) => seam('', [[0, s * 0.14, 0.035], [0, s * 0.34, 0.128], [0, s * 0.7, 0.062], [0, s * 0.98, -0.14]], 0.016)),
];

/** The same figure as a flat cut-out, a moment late and half a step away. Drawn dull, without light of its own. */
const OFF: Vec3Tuple = [-0.36, 0, -0.26];
const late = (bone: string, outline: readonly [number, number][], dx = 0, dy = 0, color: number = 0x6f5688): PartDef => plate(bone, outline, 0.012, [OFF[0] + dx, OFF[1] + dy, OFF[2]], color, { gloss: 0 });

export const echoschuetze: ModelRecipe = {
  archetype: 'humanoid',
  proportions: HUNTER,
  palette: AB_PALETTE,
  scale: 0.98,
  glow: 1.9,
  height: 2.02,
  shadowRadius: 0.45,
  anim: { set: 'ab_schuetze', walkSpeed: 1.5, runSpeed: 4.0, lean: 4 },
  chains: [
    { name: 'cloak', bone: 'chest', pos: [0, 0.14, -0.13], dir: [0, -1, -0.2], segments: 5, segLen: 0.22, stiffness: 26, damping: 6, drag: 1.3, sway: 4, hang: 0.6 },
  ],
  parts: [
    torso([[0, -0.1, 0, 0.11, 0.09], [0, 0.06, 0, 0.115, 0.09], [0, 0.22, 0, 0.1, 0.085], [0, 0.38, 0, 0.145, 0.11], [0, 0.49, 0, 0.12, 0.09], [0, 0.56, 0, 0.06, 0.06]], ['hips', 'hips', 'spine', 'chest', 'chest', 'chest'], { color: 'secondary', mat: 'cloth', sides: 9 }),
    // coat split in four tails
    { shape: 'shell', bone: 'hips', r: [0.27, 0.8, 0.23], az: [22, 90], pol: [92, 142], thickness: 0.016, segs: [3, 3], pos: [0, 0.1, 0], color: 'secondary', mat: 'cloth', legs: 0.9, mirror: true },
    { shape: 'ribbon', bone: '', chain: 'cloak', width: 0.34, width2: 0.52, cols: 7, folds: 2.5, foldDepth: 0.05, bow: 0.12, jag: 1, color: AM.clothDark },
    // bandolier with splinters for arrows
    { shape: 'loft', bone: 'chest', path: [[-0.13, 0.17, 0.05, 0.026, 0.012], [-0.03, 0.02, 0.115, 0.028, 0.012], [0.09, -0.15, 0.09, 0.026, 0.012]], sides: 4, subdiv: 1, color: AM.steelDark, mat: 'leather' },
    ...[0, 1, 2, 3].map((i) => shard('chest', [0.05 + i * 0.045, -0.12 - i * 0.03, -0.13], [0.2 + i * 0.07, 0.34 - i * 0.05, -0.24], 0.024, 60 + i, { color: i % 2 ? AM.crystalLight : AM.crystal })),
    ring('hips', [0, 0.05, 0], 0.118, 0.02, [4, 0, 6], AM.steelDark, 9, 4),
    // hood: long, pointed, open only at the front
    { shape: 'loft', bone: 'head', path: [[0.01, 0.26, -0.3, 0.012], [0, 0.22, -0.14, 0.07, 0.07], [0, 0.12, -0.02, 0.125, 0.14], [0, 0.07, 0.08, 0.115, 0.15], [0, 0.05, 0.14, 0.095, 0.135]], side: [1, 0, 0], sides: 10, subdiv: 0, capEnd: 'none', color: AM.cloth, mat: 'cloth' },
    { shape: 'loft', bone: 'head', path: [[0, 0.06, 0.0, 0.1, 0.12], [0, 0.05, 0.1, 0.088, 0.12]], side: [1, 0, 0], sides: 8, color: AM.void, mat: 'cloth' },
    eye('head', 0.036, 0.07, 0.115, 0.05),
    tufts('chest', [0, 0.17, 0], 0.19, 0.15, [{ y: 0, n: 13, len: 0.2, droop: 58, w: 0.36 }], { color: AM.clothLight, mat: 'cloth', seed: 5 }),
    arm(0.32, 0.31, [0.055, 0.055, 0.042, 0.048, 0.036], { color: AM.clothDark, mat: 'cloth', sides: 6 }),
    // bracer of the bow arm: grown, not worn
    crystal('forearm_L', [[0, -0.05, 0.0, 0.055, 0.06], [0.01, -0.17, 0.005, 0.062, 0.066], [0, -0.29, 0, 0.046, 0.05]], 71, { sides: 5, color: AM.crystal }), shard('forearm_L', [0.03, -0.09, -0.02], [0.11, 0.06, -0.13], 0.03, 73, { color: AM.crystalLight }),
    { shape: 'rbox', bone: 'hand_L', size: [0.055, 0.1, 0.07], round: 0.5, segs: 0, pos: [0, -0.05, 0.01], color: AM.steelDark, mat: 'leather', mirror: true },
    leg(0.49, 0.45, [0.075, 0.07, 0.05, 0.058, 0.04], { color: AM.clothDark, mat: 'cloth', sides: 6 }),
    boot(0.27, 0.05, 0.08, { color: AM.steelDark, mat: 'leather', sides: 6 }),
    // ── the echo ──
    late('chest', [[-0.13, 0.17], [0.13, 0.17], [0.1, -0.18], [0.16, -0.5], [0.2, -0.86], [0.06, -0.76], [-0.02, -0.92], [-0.1, -0.78], [-0.2, -0.9], [-0.15, -0.5], [-0.09, -0.18]]),
    late('head', [[-0.1, -0.05], [0.1, -0.05], [0.12, 0.09], [0.06, 0.22], [0.0, 0.3], [-0.08, 0.2], [-0.12, 0.08]]),
    late('hand_L', [[-0.02, -0.95], [0.02, -0.6], [0.05, 0], [0.02, 0.6], [-0.02, 0.95], [0.0, 0.6], [0.015, 0], [0, -0.6]], 0.02, 0.0, 0x85649f),
    edge('chest', [[OFF[0] - 0.14, 0.18, OFF[2] + 0.01], [OFF[0] - 0.1, -0.18, OFF[2] + 0.01], [OFF[0] - 0.2, -0.9, OFF[2] + 0.01]], 0.009, 0xb488cc),
  ],
  held: { grip: 'none', set: 'ab_schuetze', parts: inHand(bow, 'L', 1) },
  portrait: { yaw: -24, center: 0.72, zoom: 1.0 },
};
