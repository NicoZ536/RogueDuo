/**
 * ab_mb_spiegelzwilling — a hero cast in black crystal: nothing but hard faces, each edge a hair of magenta, and where
 * the face should be a polished plate. A broken mirror hangs behind the shoulders like a halo that was dropped once.
 */
import type { ModelRecipe, PartDef, Proportions, Vec3Tuple } from '../../types';
import { inHand } from '../../weapons';
import { AB_PALETTE, AM, crystal, plate, rng, seam, shard } from './shared';

export const TWIN: Proportions = { hipY: 0.98, hipW: 0.11, spineY: 1.1, chestY: 1.31, neckY: 1.56, headY: 1.62, headZ: 0.015, shoulderW: 0.25, shoulderY: 1.49, upperArm: 0.31, foreArm: 0.3, thigh: 0.47, shin: 0.42 };
// mirror glass: a step paler and colder than the crystal of the region, so that the pair stands out in its hall
const C = 0x6f7090;
const L = 0xb3b4cf;
const K = AM.crystalDark;

/** The weapon: one long splinter with a second one grown along it. */
const splinter: PartDef[] = [
  crystal('', [[0, -0.34, 0, 0], [0, -0.16, 0, 0.035], [0, 0.1, 0, 0.026]], 901, { sides: 5, color: K }),
  crystal('', [[0, 0.1, 0, 0.04, 0.03], [0.03, 0.24, 0, 0.12, 0.034], [0.02, 0.95, 0, 0.092, 0.026], [-0.05, 1.42, 0, 0]], 903, { sides: 4, color: L, vary: 0.55, front: [0, 0, 1] }),
  shard('', [-0.05, 0.14, 0], [-0.14, 0.74, 0], 0.045, 905, { color: C, flat: 0.6 }), shard('', [0.05, 0.14, 0], [0.24, 0.26, 0], 0.045, 907, { color: C, flat: 0.6 }),
  seam('', [[0.13, 0.26, 0], [0.105, 0.95, 0], [-0.045, 1.42, 0]], 0.012), seam('', [[-0.07, 0.4, 0], [-0.07, 0.95, 0], [-0.05, 1.4, 0]], 0.009),
];

/** Pieces of a round mirror, in the plane behind the shoulders. */
function halo(): PartDef[] {
  const q = rng(41);
  const out: PartDef[] = [];
  for (let i = 0; i < 7; i++) {
    if (i === 3) continue;
    const a0 = ((-130 + i * 39) * Math.PI) / 180;
    const a1 = ((-130 + i * 39 + 33) * Math.PI) / 180;
    const r0 = 0.3 + q() * 0.06;
    const r1 = 0.54 + q() * 0.16;
    const p = (a: number, r: number): [number, number] => [Math.sin(a) * r, Math.cos(a) * r];
    const o = [p(a0, r0), p((a0 + a1) / 2, r0 * 0.94), p(a1, r0), p(a1, r1 * 0.94), p(a0 + (a1 - a0) * 0.4, r1 * 1.12), p(a0, r1)] as const;
    out.push(plate('halo', o, 0.03, [0, 0, (q() - 0.5) * 0.06], i % 2 ? 0x8f83ab : 0x7a6d97, { gloss: 1, bevel: 0.01 }));
    out.push(seam('halo', o.concat([o[0]]).map(([x, y]): Vec3Tuple => [x, y, 0.0]), 0.011));
  }
  return out;
}

export const spiegelzwilling: ModelRecipe = {
  archetype: 'humanoid',
  proportions: TWIN,
  palette: AB_PALETTE,
  scale: 1.38,
  glow: 1.7,
  height: 2.1,
  shadowRadius: 0.42,
  anim: { set: 'ab_zwilling', phases: ['ab_zwilling', 'ab_zwilling2'], walkSpeed: 1.6, runSpeed: 4.2, lean: 5 },
  spinners: [{ name: 'halo', bone: 'chest', pos: [0, 0.3, -0.24], spin: 0, bob: 0.02, bobHz: 0.35, tilt: [-24, 5] }],
  chains: [{ name: 'train', bone: 'hips', pos: [0, 0.04, -0.12], dir: [0, -1, -0.3], segments: 4, segLen: 0.25, stiffness: 34, damping: 7, drag: 1.2, sway: 2, hang: 0.6 }],
  parts: [
    ...halo(),
    // trunk
    crystal('chest', [[0, -0.2, 0, 0.13, 0.1], [0, 0.0, 0.015, 0.2, 0.145], [0, 0.14, 0.01, 0.235, 0.14], [0, 0.24, 0, 0.13, 0.09]], 911, { sides: 7, color: C }), crystal('hips', [[0, -0.1, 0, 0.14, 0.11], [0, 0.03, 0, 0.145, 0.115], [0, 0.18, 0, 0.115, 0.095]], 913, { sides: 6, color: K }),
    shard('chest', [0.0, 0.16, 0.1], [0.02, -0.17, 0.17], 0.075, 915, { color: L, flat: 0.5 }), seam('chest', [[-0.16, 0.13, 0.11], [0.0, 0.06, 0.175], [0.02, -0.18, 0.15]], 0.012), seam('chest', [[0.18, 0.13, 0.1], [0.0, 0.06, 0.175]], 0.011),
    // coat of long shards, open in front
    ...([[0.17, 0.05, 0.62], [0.13, -0.1, 0.72]] as const).map(([x, z, l], i) => shard('hips', [x * 0.8, 0.04, z], [x * 1.65, -l, z * 1.6], 0.085, 921 + i, { color: i ? C : L, flat: 0.35, front: [1, 0, z * 4], mirror: true })),
    ...[0, 1, 2, 3].map((i): PartDef => ({ ...crystal(`train_${i}`, [[0, 0.04, 0, 0.13 + i * 0.02, 0.025], [0, -0.12, -0.03, 0.16 + i * 0.015, 0.03], [i % 2 ? 0.03 : -0.03, -0.33, -0.09, i === 3 ? 0 : 0.09, 0.015]], 931 + i, { sides: 4, color: i % 2 ? L : C }) })),
    // head: a polished plate for a face, hood of facets, two horns of unequal length
    crystal('head', [[0, -0.08, 0.0, 0.05, 0.06], [0, 0.03, 0, 0.1, 0.115], [0, 0.15, -0.01, 0.105, 0.12], [0, 0.26, -0.04, 0.05, 0.06]], 941, { sides: 7, color: K }),
    plate('head', [[-0.045, -0.09], [0.045, -0.09], [0.078, 0.04], [0.07, 0.15], [0.0, 0.2], [-0.07, 0.15], [-0.078, 0.04]], 0.03, [0, 0.01, 0.11], 0xa99cc4, { gloss: 1, bevel: 0.012, rot: [-6, 0, 0] }), seam('head', [[-0.045, -0.08, 0.125], [-0.084, 0.05, 0.115], [-0.075, 0.165, 0.105], [0, 0.22, 0.1], [0.075, 0.165, 0.105], [0.084, 0.05, 0.115], [0.045, -0.08, 0.125], [-0.045, -0.08, 0.125]], 0.011),
    shard('head', [0.06, 0.2, -0.03], [0.15, 0.5, -0.16], 0.036, 945, { color: L }), shard('head', [-0.06, 0.2, -0.03], [-0.13, 0.38, -0.16], 0.036, 947, { color: C }),
    // shoulders: the left one a wave of splinters
    shard('upperarm_L', [0.0, 0.05, 0.02], [0.36, 0.3, 0.04], 0.12, 951, { color: L, flat: 0.7 }), shard('upperarm_L', [0.02, 0.08, -0.05], [0.26, 0.44, -0.12], 0.09, 953, { color: C }), shard('upperarm_L', [0.06, 0.0, 0.05], [0.34, 0.08, 0.14], 0.08, 955, { color: C }),
    shard('upperarm_R', [0.0, 0.05, 0.0], [-0.27, 0.2, 0.0], 0.11, 957, { color: L, flat: 0.7 }), shard('upperarm_R', [-0.02, 0.07, -0.05], [-0.16, 0.32, -0.14], 0.07, 959, { color: C }),
    seam('upperarm_L', [[0.03, 0.16, 0.05], [0.2, 0.24, 0.08], [0.36, 0.3, 0.04]], 0.01), seam('upperarm_R', [[-0.03, 0.15, 0.05], [-0.15, 0.18, 0.07], [-0.27, 0.2, 0.0]], 0.01),
    // limbs: two prisms each
    ...(['L', 'R'] as const).flatMap((s, k): PartDef[] => { const d = k ? -1 : 1; return [
      crystal(`upperarm_${s}`, [[0, 0.04, 0, 0.065, 0.07], [0, -0.14, 0, 0.068, 0.07], [0, -0.32, 0, 0.045, 0.05]], 961 + k, { sides: 5, color: C }), crystal(`forearm_${s}`, [[0, 0.03, 0, 0.046, 0.05], [d * 0.01, -0.1, 0, 0.066, 0.07], [0, -0.31, 0, 0.042, 0.046]], 963 + k, { sides: 5, color: L }),
      shard(`forearm_${s}`, [d * 0.04, -0.12, -0.03], [d * 0.1, 0.1, -0.15], 0.034, 965 + k, { color: C }), crystal(`hand_${s}`, [[0, 0.02, 0, 0.036, 0.04], [0, -0.06, 0.01, 0.044, 0.05], [0, -0.13, 0.03, 0.026, 0.03]], 967 + k, { sides: 5, color: K }), seam(`forearm_${s}`, [[d * 0.06, -0.08, 0.045], [d * 0.06, -0.2, 0.05], [d * 0.03, -0.3, 0.04]], 0.009),
      crystal(`thigh_${s}`, [[0, 0.04, 0, 0.09, 0.095], [d * 0.01, -0.16, 0, 0.09, 0.095], [0, -0.47, 0, 0.056, 0.062]], 969 + k, { sides: 5, color: C }), crystal(`shin_${s}`, [[0, 0.04, 0.01, 0.062, 0.07], [0, -0.12, 0.0, 0.072, 0.078], [0, -0.42, 0, 0.042, 0.048]], 971 + k, { sides: 5, color: L }), shard(`shin_${s}`, [0, -0.02, 0.05], [0, 0.18, 0.13], 0.045, 973 + k, { color: C }),
      crystal(`foot_${s}`, [[0, 0.0, -0.06, 0.045, 0.045], [0, -0.01, 0.06, 0.055, 0.04], [0, -0.035, 0.24, 0]], 975 + k, { sides: 5, color: K, front: [0, 1, 0] }), seam(`thigh_${s}`, [[d * 0.07, -0.04, 0.07], [d * 0.05, -0.24, 0.075], [d * 0.02, -0.44, 0.06]], 0.01),
    ]; }),
  ],
  held: { grip: 'none', set: 'ab_zwilling', parts: inHand(splinter, 'R') },
  portrait: { yaw: 22, center: 0.72, zoom: 1.0 },
};
