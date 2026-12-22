/**
 * vr_schlickkriecher — a flat lump of silt that has hung the shards of the royal bronze on its back: a crooked,
 * jagged crest is all one sees of it before it leaps. vr_aalschatten — a band of darkness with the teeth of a gate.
 */
import { tine, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef, Vec3Tuple } from '../../types';
import { barnacles, eye, VM, VR_PALETTE } from './shared';

const Y = 0.24;
const REACH = 0.19;
const W = 0.27;
/** Short crab leg, one loft over both segments. */
const crab = (i: number, dz: number, k = 1, shift = 0): PartDef => ({
  shape: 'loft', bone: `leg_L${i}_0`,
  path: [[-0.06, 0.0, shift, 0.07], [REACH * 0.55, 0.09 * k, shift + dz * 0.5, 0.062], [REACH, 0.1 * k, shift + dz, 0.054], [REACH + 0.06, -0.06, shift + dz * 1.3, 0.036], [REACH + 0.08, -Y + 0.02, shift + dz * 1.5, 0.008]],
  bones: [`leg_L${i}_0`, `leg_L${i}_0`, `leg_L${i}_1`, `leg_L${i}_1`, `leg_L${i}_1`], sides: 5, subdiv: 0, color: VM.silt, mat: 'bone', gloss: 0.5, mirror: true,
});
/** Broken piece of plate or relief, standing on the back. */
const shard = (o: [number, number][], pos: Vec3Tuple, rot: Vec3Tuple, color: number, bone = 'body', depth = 0.045): PartDef => ({ shape: 'extrude', bone, outline: o.map(([x, y]) => [x * 1.28, y * 1.34]), depth, bevel: 0.012, pos, rot, color, mat: 'metal', smooth: 0 });

export const schlickkriecher: ModelRecipe = {
  archetype: 'insectoid',
  proportions: { bodyY: Y, legReach: REACH, bodyW: W },
  palette: { ...VR_PALETTE, base: VM.silt, secondary: VM.siltDark },
  scale: 1.5,
  glow: 1.7,
  height: 0.75,
  shadowRadius: 0.52,
  anim: { set: 'vr_kriecher', walkSpeed: 1.6, runSpeed: 4.4, tempo: 1.05 },
  parts: [
    // the lump: wide and flat, sagging over its own legs
    { shape: 'loft', bone: 'body', path: [[0, -0.04, -0.44, 0.1, 0.05], [0.02, 0.0, -0.32, 0.29, 0.13], [0, 0.03, -0.1, 0.4, 0.19], [-0.01, 0.02, 0.12, 0.38, 0.17], [0, -0.02, 0.3, 0.26, 0.11], [0, -0.05, 0.4, 0.1, 0.05]], side: [1, 0, 0], sides: 12, subdiv: 1, noise: [0.035, 5, 3], color: 'base', mat: 'skin', gloss: 0.7 },
    tufts('body', [0, -0.03, -0.02], 0.36, 0.38, [{ y: 0, n: 19, len: 0.2, droop: 58, w: 0.42 }], { color: 'secondary', mat: 'skin', seed: 4, vary: 0.25 }),
    // shards of a gate relief: no two alike, tallest behind the head, leaning left
    shard([[-0.15, -0.06], [0.14, -0.06], [0.17, 0.1], [0.06, 0.16], [0.09, 0.3], [-0.05, 0.42], [-0.07, 0.22], [-0.17, 0.14]], [0.03, 0.16, 0.08], [-26, 14, -13], VM.verdi),
    shard([[-0.16, -0.05], [0.15, -0.05], [0.13, 0.16], [0.02, 0.12], [-0.04, 0.34], [-0.14, 0.24]], [-0.08, 0.17, -0.1], [-38, -22, 16], VM.bronze),
    shard([[-0.13, -0.05], [0.14, -0.05], [0.18, 0.18], [0.07, 0.36], [0.03, 0.14], [-0.11, 0.18]], [0.11, 0.15, -0.2], [-48, 26, -20], VM.verdiLight),
    shard([[-0.12, -0.05], [0.1, -0.05], [0.12, 0.14], [0.0, 0.28], [-0.1, 0.12]], [-0.04, 0.1, -0.36], [-64, -8, 8], VM.bronzeLight),
    shard([[-0.1, -0.05], [0.11, -0.05], [0.09, 0.12], [-0.06, 0.2]], [-0.23, 0.12, 0.08], [-24, -48, 34], VM.verdiDark),
    { shape: 'torus', bone: 'body', r: 0.07, tube: 0.016, segs: 10, sides: 3, arc: 250, pos: [0.03, 0.25, 0.085], rot: [64, 14, -13], color: VM.crest, mat: 'metal' },
    // the seam of light under the shards
    { shape: 'loft', bone: 'body', path: [[0.07, 0.16, 0.2, 0.012], [0.0, 0.215, 0.0, 0.03, 0.022], [0.04, 0.2, -0.14, 0.03, 0.022], [-0.02, 0.13, -0.3, 0.012]], side: [1, 0, 0], sides: 5, subdiv: 1, color: 'accent', emissive: 0.8 },
    // head: hardly more than two eyes on stalks
    { shape: 'loft', bone: 'head', path: [[0, 0.02, -0.12, 0.16, 0.09], [0, 0.02, 0.04, 0.14, 0.08], [0, -0.02, 0.12, 0.05, 0.03]], side: [1, 0, 0], sides: 8, subdiv: 1, color: 'base', mat: 'skin', gloss: 0.7, shade: 0.9 },
    tine('head', [[0.07, 0.06, 0.02], [0.095, 0.14, 0.05], [0.1, 0.19, 0.07]], 0.028, { color: VM.silt, mat: 'skin', sides: 5, subdiv: 0, mirror: true, tip: 0.018 }),
    { shape: 'sphere', bone: 'head', r: 0.038, detail: 1, pos: [0.102, 0.2, 0.08], color: 'accent', emissive: 1, mirror: true },
    // pincers: the right one is the bigger
    ...(['L', 'R'] as const).flatMap((k): PartDef[] => {
      const s = k === 'L' ? 1 : -1;
      const g = k === 'L' ? 0.86 : 1.2;
      const b = 'mandible_' + k;
      return [
        { shape: 'loft', bone: b, path: [[s * 0.05, 0.02, -0.16, 0.03], [s * 0.16, 0.04, -0.04, 0.04], [s * 0.15, 0.03, 0.06, 0.075 * g, 0.05 * g], [s * 0.12, 0.02, 0.15, 0.06 * g, 0.04 * g]], sides: 6, subdiv: 0, color: VM.silt, mat: 'bone', gloss: 0.6 },
        tine(b, [[s * 0.15, 0.02, 0.12], [s * 0.16, 0.02, 0.22 * g], [s * 0.07, 0.02, 0.33 * g]], 0.04 * g, { color: VM.shellMid, sides: 5, subdiv: 0 }),
        tine(b, [[s * 0.09, 0.02, 0.12], [s * 0.05, 0.02, 0.2 * g], [s * 0.05, 0.02, 0.29 * g]], 0.028 * g, { color: VM.shellMid, sides: 5, subdiv: 0 }),
      ];
    }),
    // eight legs: the hind pair carries a second one
    crab(1, 0.03), crab(2, -0.12, 0.95), crab(2, 0.0, 1.05, 0.11), crab(0, 0.14, 0.9),
    ...barnacles('body', [0, 0.02, 0], [0.37, 0.17, 0.4], 5, 9, [60, 300], [10, 40], 0.036),
  ],
  portrait: { yaw: 28, center: 0.42, zoom: 1.1 },
};

const bodyLook = { color: VM.petrolDark, mat: 'skin' as const, gloss: 0.85 };
/** Row of lights along one flank. */
const dots = (bone: string, p: [number, number, number, number][]): PartDef[] => p.map(([x, y, z, r]): PartDef => ({ shape: 'sphere', bone, r, detail: 0, pos: [x, y, z], color: 'accent', emissive: 1, mirror: true }));

export const aalschatten: ModelRecipe = {
  archetype: 'serpent',
  proportions: { seg: 0.42, rise: 0.92, bodyY: 0.17 },
  palette: { ...VR_PALETTE, base: VM.petrolDark, metal: VM.verdiLight, dark: 0x0f1a1e },
  scale: 1.32,
  glow: 1.7,
  height: 1.55,
  shadowRadius: 0.6,
  anim: { set: 'vr_aal', walkSpeed: 2, runSpeed: 5 },
  parts: [
    // one band from the raised neck to the tail: higher than wide
    { shape: 'loft', bone: 'body', path: [[0, 0.98, 0.62, 0.1, 0.13], [0, 0.72, 0.6, 0.115, 0.15], [0, 0.42, 0.52, 0.135, 0.18], [0, 0.12, 0.34, 0.155, 0.19], [0, 0.0, 0.05, 0.17, 0.17], [0, -0.01, -0.3, 0.16, 0.16], [0, -0.02, -0.68, 0.13, 0.15], [0, -0.03, -1.06, 0.09, 0.14], [0, -0.05, -1.42, 0.045, 0.1], [0, -0.05, -1.72, 0.012, 0.03]], bones: ['neck', 'neck', 'spine_1', 'spine_0', 'body', 'tail_0', 'tail_1', 'tail_2', 'tail_3', 'tail_3'], side: [1, 0, 0], sides: 10, subdiv: 1, power: 2.2, ...bodyLook },
    // pale belly up the throat
    { shape: 'loft', bone: 'neck', path: [[0, 0.24, 0.13, 0.05, 0.03], [0, 0.04, 0.12, 0.075, 0.04], [0, -0.24, 0.12, 0.08, 0.045], [0, -0.5, 0.1, 0.06, 0.03]], bones: ['neck', 'neck', 'spine_1', 'spine_0'], side: [1, 0, 0], sides: 6, subdiv: 0, color: 0x5d7a7c, mat: 'skin', gloss: 0.7 },
    // low dorsal fin in ragged spans
    ...([['neck', 0.0, -0.1, 0.26, 78], ['spine_1', 0.02, -0.16, 0.26, 62], ['spine_0', 0.12, -0.12, 0.24, 38]] as const).map(([b, y, z, l, a]): PartDef => ({ shape: 'extrude', bone: b, outline: [[-l * 0.7, -0.04], [l * 0.7, -0.04], [l * 0.62, 0.1], [l * 0.3, 0.05], [l * 0.05, 0.15], [-l * 0.25, 0.07], [-l * 0.6, 0.13]], depth: 0.02, pos: [0, y, z], rot: [-a, 90, 0], color: VM.petrol, mat: 'cloth', smooth: 0 })),
    ...(['tail_0', 'tail_1', 'tail_2'] as const).map((b, i): PartDef => ({ shape: 'extrude', bone: b, outline: [[-0.22, -0.04], [0.22, -0.04], [0.2, 0.07], [0.08, 0.04], [0.0, 0.14 - i * 0.02], [-0.12, 0.05], [-0.22, 0.1]], depth: 0.02, pos: [0, 0.14 - i * 0.01, -0.16], rot: [0, 90, 0], color: VM.petrol, mat: 'cloth', smooth: 0 })),
    // skull: long, flat, hinged like a gate; the teeth were cut from bronze
    { shape: 'loft', bone: 'head', path: [[0, -0.1, -0.12, 0.1, 0.13], [0, 0.02, -0.02, 0.14, 0.12], [0, 0.06, 0.16, 0.135, 0.075], [0, 0.03, 0.36, 0.1, 0.05], [0, -0.01, 0.52, 0.045, 0.03]], side: [1, 0, 0], sides: 9, subdiv: 1, power: 2.4, ...bodyLook, shade: 1.12 },
    { shape: 'loft', bone: 'jaw', path: [[0, 0.02, -0.12, 0.09, 0.06], [0, -0.02, 0.06, 0.11, 0.045], [0, -0.01, 0.26, 0.085, 0.035], [0, 0.01, 0.42, 0.03, 0.022]], side: [1, 0, 0], sides: 8, subdiv: 0, ...bodyLook },
    { shape: 'loft', bone: 'jaw', path: [[0, 0.03, -0.04, 0.07, 0.02], [0, 0.02, 0.1, 0.08, 0.02], [0, 0.02, 0.3, 0.05, 0.015]], side: [1, 0, 0], sides: 6, subdiv: 0, color: VM.coralDark, mat: 'skin' },
    ...[0.12, 0.23, 0.34].map((z, i): PartDef => tine('head', [[0.105 - i * 0.02, -0.0, z], [0.1 - i * 0.02, -0.08, z + 0.015], [0.085 - i * 0.02, -0.15 + i * 0.02, z + 0.0]], 0.03 - i * 0.003, { color: i === 1 ? VM.bronzeLight : VM.verdiLight, mat: 'metal', sides: 4, subdiv: 0, mirror: true })),
    ...[0.1, 0.21, 0.31].map((z, i): PartDef => tine('jaw', [[0.09 - i * 0.02, 0.01, z], [0.09 - i * 0.02, 0.08, z + 0.01], [0.08 - i * 0.018, 0.13 - i * 0.015, z]], 0.026 - i * 0.003, { color: i === 1 ? VM.verdiLight : VM.bronzeLight, mat: 'metal', sides: 4, subdiv: 0, mirror: true })),
    eye('head', 0.115, 0.085, 0.17, 0.07, 0.02),
    // gill frills
    tufts('head', [0, -0.05, -0.09], 0.12, 0.1, [{ y: 0, n: 9, len: 0.2, droop: 12, w: 0.24 }], { color: VM.petrol, mat: 'skin', seed: 7, arc: [50, 310] }),
    // side line
    ...dots('neck', [[0.115, 0.16, 0.0, 0.022], [0.128, 0.0, 0.0, 0.026]]), ...dots('spine_1', [[0.138, 0.12, 0.0, 0.028], [0.15, -0.05, -0.03, 0.026]]), ...dots('spine_0', [[0.165, 0.0, 0.02, 0.028]]),
    ...dots('body', [[0.17, 0.05, 0.02, 0.028]]), ...dots('tail_0', [[0.165, 0.04, -0.05, 0.026], [0.15, 0.04, -0.27, 0.024]]), ...dots('tail_1', [[0.135, 0.03, -0.1, 0.022], [0.115, 0.03, -0.3, 0.02]]), ...dots('tail_2', [[0.09, 0.02, -0.12, 0.018]]),
  ],
  portrait: { yaw: 34, center: 0.62, zoom: 1.15 },
};
