/**
 * fw_borkenwaechter — a man-high stump on root legs. Its left arm carries a slab of bark like a tower shield; the
 * back is open and rotten, and the light in it says where to strike.
 * fw_wurzelmutter — a bloated rootstock on six root legs, its hollows full of dornlings that have not hatched yet.
 */
import { arm, leg, tine, tufts } from '../../anatomy';
import { place } from '../../compose';
import type { ModelRecipe, PartDef } from '../../types';
import { FW_PALETTE, HEARTWOOD, seedMask } from './shared';

const BARK = 0x4c3e3a;
const BARK_PALE = 0x6a594c;
const rad = (d: number): number => (d * Math.PI) / 180;

/** Slab of bark, upright, facing +Z: bent, split at the top, ridges like ploughed earth. */
const slab: PartDef[] = [
  { shape: 'extrude', bone: '', outline: [[-0.3, -0.62], [0.02, -0.72], [0.31, -0.58], [0.4, -0.1], [0.36, 0.42], [0.2, 0.74], [0.1, 0.5], [-0.02, 0.62], [-0.16, 0.82], [-0.35, 0.5], [-0.42, 0.05]], depth: 0.13, bevel: 0.05, color: BARK_PALE, mat: 'bark' },
  ...[-0.27, -0.09, 0.09, 0.26].map((x, i): PartDef => ({ shape: 'loft', bone: '', path: [[x * 0.9, -0.6 + (i % 2) * 0.06, 0.05, 0.05, 0.05], [x * 1.12 + 0.02, -0.1, 0.1, 0.075, 0.07], [x * 1.05 - 0.02, 0.3, 0.09, 0.066, 0.06], [x * 0.8, 0.56 + (i % 2) * 0.12, 0.05, 0.02]], sides: 6, subdiv: 1, noise: [0.02, 7, i], color: BARK, mat: 'bark' })),
  // an old blade broke off in it
  { shape: 'extrude', bone: '', outline: [[-0.035, 0], [0.035, 0], [0.04, 0.3], [0.0, 0.42], [-0.04, 0.34]], depth: 0.018, pos: [0.13, 0.1, 0.15], rot: [58, 0, -28], color: 'metal', mat: 'metal', smooth: 0 },
  { shape: 'shell', bone: '', r: [0.2, 0.26, 0.07], az: [-90, 90], pol: [20, 150], thickness: 0, segs: [7, 5], pos: [-0.2, 0.36, 0.1], noise: [0.04, 6, 2], color: 'secondary', mat: 'foliage' },
];

export const borkenwaechter: ModelRecipe = {
  archetype: 'heavy',
  proportions: { hipY: 0.66, hipW: 0.24, spineY: 0.82, chestY: 1.08, chestZ: 0, neckY: 1.36, headY: 1.38, headZ: 0.3, shoulderW: 0.5, shoulderY: 1.36, upperArm: 0.42, foreArm: 0.42, thigh: 0.32, shin: 0.27 },
  palette: { ...FW_PALETTE, base: BARK, skin: BARK_PALE },
  scale: 1.02,
  glow: 1.6,
  height: 2.0,
  shadowRadius: 0.8,
  anim: { tempo: 0.85, walkSpeed: 1.0, runSpeed: 2.6, idleScale: 0.8, lean: 3 },
  parts: [
    // the stump: one trunk from the roots to the break
    { shape: 'loft', bone: 'hips', path: [[0, -0.22, 0, 0.3, 0.26], [0, 0.0, 0, 0.4, 0.35], [0, 0.26, 0, 0.41, 0.36], [0, 0.56, 0, 0.45, 0.4], [0, 0.84, 0, 0.45, 0.39], [0, 0.98, 0, 0.41, 0.36]], bones: ['hips', 'hips', 'spine', 'chest', 'chest', 'chest'], side: [1, 0, 0], sides: 13, subdiv: 1, capEnd: 'none', noise: [0.05, 5, 3], color: 'base', mat: 'bark' },
    { shape: 'lathe', bone: 'chest', profile: [[0.42, 0.52], [0.36, 0.55], [0.33, 0.51], [0.24, 0.54], [0.2, 0.5], [0.1, 0.52], [0.05, 0.4]], sides: 15, squash: [1, 0.88], color: HEARTWOOD, shade: 0.56, mat: 'wood', smooth: 30 },
    // torn rim: tall splinters at the back like a crown
    ...[0, 32, 66, 104, 140, 174, 208, 246, 286, 326].map((d, i): PartDef => {
      const s = Math.sin(rad(d));
      const c = Math.cos(rad(d));
      const h = 0.14 + 0.3 * Math.max(0, -c) + (i % 3) * 0.06;
      return tine('chest', [[s * 0.4, 0.44, c * 0.35], [s * 0.43, 0.54 + h * 0.5, c * 0.38], [s * 0.4, 0.56 + h, c * 0.36]], 0.085, { color: i % 2 === 0 ? 'base' : HEARTWOOD, mat: 'wood', sides: 4, subdiv: 0 });
    }),
    // a sapling and moss have settled on top
    tufts('chest', [0.16, 0.52, -0.06], 0.16, 0.14, [{ y: 0.0, n: 9, len: 0.28, droop: 24, w: 0.28 }, { y: 0.04, k: 0.5, n: 5, len: 0.24, droop: -20, w: 0.3 }], { color: 'secondary', mat: 'foliage', seed: 5 }),
    { shape: 'shell', bone: 'chest', r: [0.42, 0.24, 0.36], az: [30, 170], pol: [30, 118], thickness: 0, segs: [9, 4], pos: [0.06, 0.4, -0.02], noise: [0.05, 5, 8], color: 'secondary', mat: 'foliage' },
    // mask of old bone wedged into the bark, a scowl of roots around it
    { shape: 'loft', bone: 'head', path: [[0, 0.2, 0.05, 0.12, 0.05], [0, 0.08, 0.1, 0.17, 0.07], [0, -0.06, 0.12, 0.13, 0.07], [0, -0.22, 0.1, 0.07, 0.05], [0, -0.34, 0.06, 0.03, 0.03]], side: [1, 0, 0], sides: 10, subdiv: 1, color: 'bone' },
    { shape: 'sphere', bone: 'head', r: 0.055, detail: 0, squash: [1.2, 0.7, 0.5], pos: [0.078, 0.05, 0.155], rot: [0, 18, 22], color: 'dark', mirror: true },
    { shape: 'sphere', bone: 'head', r: 0.031, detail: 0, squash: [1.3, 0.8, 0.8], pos: [0.078, 0.05, 0.178], rot: [0, 18, 22], color: 'accent', emissive: 1, mirror: true },
    { shape: 'loft', bone: 'head', path: [[0.02, 0.1, 0.16, 0.045], [0.14, 0.17, 0.15, 0.06], [0.26, 0.12, 0.05, 0.05], [0.33, -0.02, -0.05, 0.02]], sides: 6, subdiv: 1, color: 'base', mat: 'bark', mirror: true },
    ...[-0.09, 0.0, 0.1].map((x, i): PartDef => tine('head', [[x, -0.2, 0.08], [x * 1.4, -0.38, 0.13 - i * 0.01], [x * 1.1 + 0.02, -0.56 - i * 0.05, 0.09]], 0.045, { color: 'base', mat: 'wood', sides: 5, subdiv: 0 })),
    // the rotten back: a crack full of light, shelf fungi
    { shape: 'extrude', bone: 'chest', outline: [[-0.1, -0.42], [0.06, -0.5], [0.13, -0.2], [0.2, 0.02], [0.1, 0.34], [0.02, 0.2], [-0.1, 0.36], [-0.17, 0.02]], depth: 0.1, pos: [0, 0.0, -0.375], color: 0x1d1417, mat: 'wood', smooth: 0 },
    { shape: 'extrude', bone: 'chest', outline: [[-0.05, -0.32], [0.03, -0.38], [0.07, -0.14], [0.12, 0.02], [0.05, 0.2], [-0.03, 0.08], [-0.09, 0.2], [-0.1, 0.0]], depth: 0.12, pos: [0, 0.0, -0.385], color: 'accent', emissive: 1, smooth: 0 },
    ...([[0.27, 0.12, 0.12], [0.3, -0.06, 0.09], [-0.28, -0.16, 0.13]] as const).map(([x, y, r]): PartDef => ({ shape: 'shell', bone: 'chest', r: [r, r * 0.4, r * 0.9], az: [0, 360], pol: [0, 100], thickness: 0, segs: [8, 2], pos: [x, y, -0.32], color: 0x8a9a86, mat: 'skin' })),
    // shoulders: knots where limbs broke out
    { shape: 'sphere', bone: 'upperarm_L', r: 0.2, detail: 1, squash: [1, 0.95, 1], pos: [-0.02, 0.02, 0], noise: [0.05, 6, 4], color: 'base', mat: 'bark', mirror: true },
    arm(0.42, 0.42, [0.13, 0.125, 0.1, 0.13, 0.12], { color: 'base', mat: 'bark', sides: 8 }),
    // the right arm ends in a club of knotted root
    { shape: 'loft', bone: 'forearm_R', path: [[0, -0.1, 0, 0.11], [0.02, -0.3, 0.02, 0.17], [-0.02, -0.5, 0.03, 0.225], [0.02, -0.66, 0.02, 0.17]], sides: 9, subdiv: 1, noise: [0.05, 7, 9], color: BARK_PALE, mat: 'bark' },
    ...([[90, 0.02, -0.5], [10, 0.03, -0.58], [200, 0.0, -0.4], [300, 0.02, -0.55]] as const).map(([d, , y]): PartDef => tine('forearm_R', [[Math.sin(rad(d)) * 0.14, y, Math.cos(rad(d)) * 0.14], [Math.sin(rad(d)) * 0.29, y - 0.05, Math.cos(rad(d)) * 0.29], [Math.sin(rad(d)) * 0.36, y - 0.17, Math.cos(rad(d)) * 0.36]], 0.06, { color: 'base', mat: 'wood', sides: 5, subdiv: 0 })),
    // root legs
    leg(0.32, 0.27, [0.17, 0.16, 0.12, 0.13, 0.115], { color: 'base', mat: 'bark', sides: 8, fwd: 0.05 }),
    ...[-58, -14, 30, 78, 170].map((a): PartDef => {
      const s = Math.sin(rad(a));
      const c = Math.cos(rad(a));
      return tine('foot_L', [[0, 0.08, 0], [s * 0.15, 0.03, c * 0.15], [s * 0.3, -0.05, c * 0.31]], 0.075, { color: 'base', mat: 'bark', sides: 5, subdiv: 0, mirror: true });
    }),
  ],
  held: { grip: 'shield', parts: place(place(slab, { bone: '', rot: [0, 0, 90] }), { bone: 'forearm_L', pos: [-0.06, -0.52, 0.02], rot: [90, 0, 0], scale: 1.05 }) },
  portrait: { yaw: 24, center: 0.58, zoom: 1.1 },
};

// ── Wurzelmutter ───────────────────────────────────────────────────────────────────────────────────────────

const REACH = 0.46;
const LEG_SPREAD = [0.28, 0.02, -0.24] as const;
/** Root leg i (0 front … 2 rear) of the left side: up to the knee, down to a point that grips the soil. */
const rootLeg = (i: 0 | 1 | 2): PartDef[] => {
  const b = `leg_L${i}_`;
  const z = LEG_SPREAD[i] * 0.6;
  return [
    { shape: 'loft', bone: b + '0', path: [[-0.12, -0.02, 0, 0.13], [REACH * 0.5, 0.18, z * 0.5, 0.1], [REACH, 0.22, z, 0.09], [REACH + 0.12, 0.02, z + LEG_SPREAD[i] * 0.3, 0.07], [REACH + 0.2, -0.32, z + LEG_SPREAD[i] * 0.5, 0.048], [REACH + 0.3, -0.62, z + LEG_SPREAD[i] * 0.7, 0.01]], bones: [b + '0', b + '0', b + '1', b + '1', b + '1', b + '1'], sides: 6, subdiv: 1, noise: [0.02, 7, i], color: 'base', mat: 'bark', mirror: true },
    tine(b + '1', [[0.02, 0.02, 0], [0.12, 0.16, 0.02], [0.14, 0.3, 0.0]], 0.045, { color: 'skin', mat: 'wood', sides: 4, subdiv: 0, mirror: true }),
    tine(b + '1', [[0.15, -0.3, 0.02], [0.28, -0.4, 0.1], [0.36, -0.6, 0.14]], 0.035, { color: 'base', mat: 'wood', sides: 4, subdiv: 0, mirror: true }),
  ];
};
/** A strand of root wrapped over the bulb. */
const strand = (a: number, tilt: number, r: number): PartDef => {
  const path: [number, number, number, number][] = [];
  for (let i = 0; i <= 5; i++) {
    const u = (i / 5) * Math.PI;
    const x = Math.cos(u) * 0.62;
    const y = Math.sin(u) * 0.57;
    path.push([x * Math.cos(a), 0.1 + y, -0.24 + x * Math.sin(a) + tilt * Math.sin(u), r * (0.75 + 0.5 * Math.sin(u))]);
  }
  return { shape: 'loft', bone: 'abdomen', path, sides: 4, subdiv: 1, noise: [0.03, 6, Math.round(a * 10)], color: 'skin', mat: 'bark' };
};

export const wurzelmutter: ModelRecipe = {
  archetype: 'insectoid',
  proportions: { bodyY: 0.64, legReach: REACH, bodyW: 0.3 },
  palette: { ...FW_PALETTE, base: BARK, skin: BARK_PALE },
  scale: 1.1,
  glow: 1.5,
  height: 1.7,
  shadowRadius: 1.0,
  anim: { walkSpeed: 1.0, runSpeed: 2.6, tempo: 0.85, idleScale: 1.5 },
  chains: [{ name: 'hair', bone: 'head', pos: [0, 0.16, -0.05], dir: [0, 0.1, -1], segments: 3, segLen: 0.2, stiffness: 40, damping: 7, drag: 1.1, sag: 20, sway: 4 }],
  parts: [
    // the bulb: too full, cracked, held together by its own roots
    { shape: 'sphere', bone: 'abdomen', r: 1, detail: 2, squash: [0.6, 0.55, 0.68], pos: [0, 0.12, -0.24], noise: [0.09, 3.2, 6], color: 'base', mat: 'bark', smooth: 80 },
    strand(0.25, 0.2, 0.062),
    strand(1.1, -0.1, 0.055),
    strand(-0.75, 0.05, 0.05),
    // buds: dornlings asleep in the hollows, one already leaning out
    ...([[0.27, 0.56, 0.06, -46, 26, 1.35], [-0.29, 0.58, -0.2, -52, -40, 1.25], [0.2, 0.6, -0.56, -56, 60, 1.2], [-0.56, 0.24, 0.06, -20, -56, 1.05], [0.58, 0.26, -0.3, -20, 74, 1.05]] as const).flatMap(([x, y, z, rx, ry, k]): PartDef[] => [
      { shape: 'sphere', bone: 'abdomen', r: 0.2 * k, detail: 0, squash: [1, 0.8, 1], pos: [x * 0.86, y * 0.88, z * 0.95], color: 0x1d1418, mat: 'wood' },
      ...seedMask({ bone: 'abdomen', pos: [x, y, z], rot: [rx, ry, 0], scale: 0.9 * k }),
    ]),
    // shoots and dead leaves along the ridge
    tufts('abdomen', [0, 0.52, -0.3], 0.2, 0.3, [{ y: 0.08, n: 14, len: 0.26, droop: 20, w: 0.26 }], { color: 'secondary', mat: 'foliage', seed: 8 }),
    tufts('abdomen', [0, 0.02, -0.24], 0.52, 0.6, [{ y: -0.05, n: 18, len: 0.3, droop: 70, w: 0.24 }], { color: 0x7d5a3a, mat: 'foliage', seed: 12 }),
    ...[[0.02, -0.08, 0.4], [0.12, -0.42, 0.34], [-0.1, -0.6, 0.3]].map(([x, z, l]): PartDef => tine('abdomen', [[x as number, 0.6, z as number], [(x as number) * 2, 0.6 + (l as number) * 0.6, (z as number) - 0.12], [(x as number) * 2.6, 0.6 + (l as number), (z as number) - 0.3]], 0.05, { color: 'base', mat: 'wood', sides: 5 })),
    // thorax
    { shape: 'loft', bone: 'body', path: [[0, 0.02, -0.24, 0.32, 0.28], [0, 0.04, 0.02, 0.3, 0.26], [0, 0.0, 0.26, 0.2, 0.19], [0, -0.03, 0.4, 0.13, 0.13]], side: [1, 0, 0], sides: 10, subdiv: 1, noise: [0.04, 6, 1], color: 'base', mat: 'bark' },
    // mother mask: long, cracked, a comb of roots behind it
    { shape: 'loft', bone: 'head', path: [[0, 0.24, 0.02, 0.1, 0.05], [0, 0.14, 0.12, 0.19, 0.08], [0, -0.02, 0.2, 0.15, 0.08], [0, -0.17, 0.24, 0.075, 0.055], [0, -0.28, 0.23, 0.03, 0.03]], side: [1, 0, 0], sides: 11, subdiv: 1, color: 'bone' },
    { shape: 'sphere', bone: 'head', r: 0.062, detail: 0, squash: [0.9, 1.15, 0.5], pos: [0.085, 0.07, 0.225], rot: [-24, 20, 10], color: 'dark', mirror: true },
    { shape: 'sphere', bone: 'head', r: 0.032, detail: 0, pos: [0.086, 0.075, 0.25], color: 'accent', emissive: 1, mirror: true },
    { shape: 'extrude', bone: 'head', outline: [[-0.008, -0.12], [0.012, -0.12], [0.03, 0.0], [0.004, 0.1], [0.02, 0.16], [-0.012, 0.1], [0.008, 0.0]], depth: 0.02, pos: [0.02, 0.13, 0.2], rot: [-36, 0, -8], color: 'dark', smooth: 0 },
    ...[-56, -30, -8, 14, 36, 60].map((d, i): PartDef => tine('head', [[Math.sin(rad(d)) * 0.16, 0.14 + Math.cos(rad(d)) * 0.1, 0.02], [Math.sin(rad(d)) * 0.34, 0.2 + Math.cos(rad(d)) * 0.24, -0.08], [Math.sin(rad(d)) * 0.44, 0.24 + Math.cos(rad(d)) * (0.36 + (i % 2) * 0.12), -0.02]], 0.045, { color: i % 2 === 0 ? 'base' : 'skin', mat: 'wood', sides: 5 })),
    { shape: 'ribbon', bone: '', chain: 'hair', width: 0.34, width2: 0.16, cols: 5, folds: 2, foldDepth: 0.04, jag: 0.9, color: 'secondary', mat: 'foliage' },
    // mandibles: digging claws
    { shape: 'loft', bone: 'mandible_L', path: [[0, 0.02, -0.08, 0.065], [0.13, -0.03, 0.08, 0.055], [0.12, -0.13, 0.26, 0.035], [0.0, -0.22, 0.36, 0.006]], sides: 5, subdiv: 1, color: 'skin', mat: 'wood', mirror: true },
    ...rootLeg(0),
    ...rootLeg(1),
    ...rootLeg(2),
  ],
  portrait: { yaw: 34, center: 0.52, zoom: 1.0 },
};
