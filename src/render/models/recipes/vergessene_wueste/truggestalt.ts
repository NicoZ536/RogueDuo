/** vw_truggestalt — heat above sand: a figure cut into drifting slices that never line up, under one solid gold mask. */
import type { ModelRecipe, PartDef, SpinnerDef } from '../../types';
import { VW_PALETTE, WM } from './shared';

/** One slice of the mirage: flat, sharp at both ends, a brighter rim on top. Bound to its own swaying bone. */
const slice = (bone: string, wide: number, d: number, high: number, x: number, color: number, y = 0): PartDef[] => slab(bone, wide * 1.18, d * 1.1, high * 0.5, x, color, y);
const slab = (bone: string, w: number, d: number, h: number, x: number, color: number, y: number): PartDef[] => [
  { shape: 'loft', bone, path: [[x - w, y, 0, 0.012, 0.01], [x - w * 0.62, y, 0.01, h * 0.7, d * 0.7], [x, y, 0.015, h, d], [x + w * 0.62, y, 0.01, h * 0.7, d * 0.7], [x + w, y, 0, 0.012, 0.01]], side: [0, 1, 0], sides: 7, power: 2.4, subdiv: 0, color, mat: 'crystal', gloss: 0.4, smooth: 30 },
  { shape: 'loft', bone, path: [[x - w * 0.9, y + h * 0.9, 0, 0.004], [x, y + h * 1.25, 0.02, 0.011], [x + w * 0.9, y + h * 0.9, 0, 0.004]], sides: 4, subdiv: 0, color: WM.paper, mat: 'crystal' },
];
/** [height, half width, half depth, offset, height of the slice] from the shoulders to the floor. */
const BODY: readonly (readonly [number, number, number, number, number])[] = [
  [1.42, 0.36, 0.15, 0.03, 0.04], [1.3, 0.31, 0.17, -0.07, 0.044], [1.17, 0.24, 0.15, 0.08, 0.04], [1.04, 0.23, 0.14, -0.06, 0.04],
  [0.9, 0.3, 0.17, 0.08, 0.038], [0.76, 0.36, 0.19, -0.1, 0.034], [0.62, 0.34, 0.18, 0.11, 0.03], [0.49, 0.28, 0.15, -0.12, 0.024], [0.37, 0.22, 0.11, 0.11, 0.019], [0.26, 0.16, 0.08, -0.08, 0.015], [0.16, 0.1, 0.05, 0.06, 0.011],
];
const wave: SpinnerDef[] = BODY.map((b, i) => ({ name: 'w' + i, bone: i < 4 ? 'chest' : i < 7 ? 'hips' : 'tail_0', pos: [0, 0, 0], spin: 0, bob: 0.012 + i * 0.002, bobHz: 0.55 + (i % 3) * 0.13 }));

export const truggestalt: ModelRecipe = {
  archetype: 'floater',
  proportions: { hipY: 0.86, chestY: 1.24, neckY: 1.48, headY: 1.56, shoulderW: 0.27, shoulderY: 1.42, upperArm: 0.29, foreArm: 0.29, tailSeg: 0.22 },
  palette: { ...VW_PALETTE, base: 0xc9a56a, secondary: WM.paper },
  scale: 1.0,
  glow: 2.0,
  height: 1.9,
  shadowRadius: 0.4,
  anim: { set: 'vw_trug', walkSpeed: 1.8, runSpeed: 4.8, hover: 0.06, bob: 0.03, lean: 8 },
  spinners: wave.map((w, i) => ({ ...w, pos: [0, (BODY[i] as readonly number[])[0]! - (i < 4 ? 1.24 : i < 7 ? 0.86 : 0.76), 0] })),
  parts: [
    ...BODY.flatMap(([, w, d, x, h], i) => slice('w' + i, w, d, h, x, i % 3 === 0 ? 0x7a5638 : i % 3 === 1 ? 0x4a3648 : 0x9c7650)),
    // arms: three slices each, the last one a blade
    ...(['L', 'R'] as const).flatMap((k): PartDef[] => {
      const s = k === 'L' ? 1 : -1;
      return [
        ...slice('upperarm_' + k, 0.085, 0.075, 0.05, 0.0, 0x7a5638, -0.04), ...slice('upperarm_' + k, 0.07, 0.065, 0.045, s * 0.03, 0x4a3648, -0.17),
        ...slice('forearm_' + k, 0.065, 0.06, 0.045, -s * 0.02, 0x9c7650, -0.02), ...slice('forearm_' + k, 0.055, 0.055, 0.04, s * 0.03, 0x7a5638, -0.14),
        { shape: 'extrude', bone: 'hand_' + k, outline: [[-0.035, 0.05], [0.035, 0.05], [0.05, -0.12], [0.03, -0.42], [-0.005, -0.66], [-0.045, -0.3]], depth: 0.024, bevel: 0.01, rot: [0, 90, 0], color: WM.glass, mat: 'crystal', gloss: 1, smooth: 0 },
      ];
    }),
    // hood in three rings that do not meet
    ...[[0.0, 0.13, -0.02], [0.14, 0.16, 0.02], [0.28, 0.12, -0.03]].map(([y, r, x], i): PartDef => ({ shape: 'shell', bone: 'head', r: [r as number, 0.085, r as number], az: [38, 322], pol: [20, 120], thickness: 0.022, segs: [10, 2], pos: [x as number, (y as number) - 0.02, -0.03], color: i === 1 ? 0x7a5638 : 0x4a3648, mat: 'crystal' })),
    // the mask: the one thing that is really there
    { shape: 'loft', bone: 'head', path: [[0, -0.2, 0.14, 0.02, 0.014], [0, -0.1, 0.16, 0.086, 0.03], [0, 0.04, 0.165, 0.13, 0.042], [0, 0.18, 0.15, 0.14, 0.044], [0, 0.31, 0.11, 0.09, 0.034], [0, 0.42, 0.07, 0.016, 0.012]], side: [1, 0, 0], sides: 10, subdiv: 0, power: 2.3, color: WM.gold, mat: 'metal', gloss: 0.9 },
    { shape: 'loft', bone: 'head', path: [[0, 0.32, 0.145, 0.01], [0, 0.1, 0.218, 0.018], [0, -0.08, 0.2, 0.012]], sides: 4, subdiv: 1, color: WM.brassLight, mat: 'metal' },
    ...[1, -1].map((s): PartDef => ({ shape: 'loft', bone: 'head', path: [[s * 0.022, 0.07, 0.212, 0.008], [s * 0.065, 0.09, 0.206, 0.023, 0.016], [s * 0.115, 0.135, 0.17, 0.006]], sides: 5, subdiv: 0, color: 'accent', emissive: 1 })),
    { shape: 'loft', bone: 'head', path: [[0.05, 0.2, 0.196, 0.005], [0.07, 0.04, 0.206, 0.008], [0.05, -0.1, 0.18, 0.005]], sides: 4, subdiv: 0, color: WM.brassDark, mat: 'metal' },
  ],
  portrait: { yaw: 18, center: 0.74, zoom: 1.05 },
};
