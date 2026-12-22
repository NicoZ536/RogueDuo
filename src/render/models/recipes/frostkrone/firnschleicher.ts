/** fk_firnschleicher — a snowdrift with six legs: flat wedge of white fur in staggered rows, a short skull, two lights. */
import { tine, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef } from '../../types';
import { FK_PALETTE, FM, ice } from './shared';

const Y = 0.36;
const REACH = 0.36;
const W = 0.2;
/** One leg as a loft over both segments, three claws on the foot. Coordinates of the claws are relative to the knee. */
const legs = (i: number, dz: number, k = 1): PartDef[] => [
  { shape: 'loft', bone: `leg_L${i}_0`, path: [[-0.06, 0.0, 0, 0.075, 0.1], [REACH * 0.5, 0.14 * k, dz * 0.5, 0.055, 0.07], [REACH, 0.2 * k, dz, 0.042, 0.052], [REACH + 0.07, -0.02, dz * 1.3, 0.03, 0.036], [REACH + 0.12, -Y + 0.03, dz * 1.7, 0.02, 0.024]], bones: [`leg_L${i}_0`, `leg_L${i}_0`, `leg_L${i}_1`, `leg_L${i}_1`, `leg_L${i}_1`], sides: 6, subdiv: 1, color: 0x6f8496, mat: 'fur', mirror: true },
  ...[-0.05, 0.02, 0.08].map((z, j): PartDef => tine(`leg_L${i}_1`, [[0.11, -Y - 0.17, dz * 0.7 + z * 0.4], [0.17, -Y - 0.17, dz * 0.7 + z], [0.21, -Y - 0.23, dz * 0.7 + z * 1.5]], 0.018 + (j === 1 ? 0.004 : 0), { color: FM.steelDark, sides: 4, subdiv: 0, mirror: true })),
];
const fur = (bone: string, c: [number, number, number], rx: number, rz: number, n: number, len: number, droop: number, seed: number, o: { arc?: [number, number]; color?: number; w?: number } = {}): PartDef => tufts(bone, c, rx, rz, [{ y: 0, n, len, droop, w: o.w ?? 0.34 }], { color: o.color ?? FM.fur, mat: 'fur', seed, arc: o.arc, vary: 0.24 });

export const firnschleicher: ModelRecipe = {
  archetype: 'insectoid',
  proportions: { bodyY: Y, legReach: REACH, bodyW: W },
  palette: { ...FK_PALETTE, base: FM.fur, secondary: FM.furShade },
  scale: 1,
  glow: 1.6,
  height: 0.8,
  shadowRadius: 0.7,
  anim: { set: 'fk_schleicher', walkSpeed: 1.4, runSpeed: 5.0, lean: 4, tempo: 1.05 },
  parts: [
    // body: low, long, broadest behind the shoulders
    { shape: 'loft', bone: 'body', path: [[0, -0.02, -0.3, 0.17, 0.1], [0, 0.02, -0.1, 0.23, 0.13], [0, 0.03, 0.12, 0.27, 0.145], [0, 0.0, 0.3, 0.17, 0.1]], side: [1, 0, 0], sides: 12, subdiv: 1, color: 0x647a8c, mat: 'fur' },
    { shape: 'loft', bone: 'abdomen', path: [[0, -0.03, 0.12, 0.17, 0.1], [0, -0.01, -0.12, 0.17, 0.11], [0, -0.05, -0.36, 0.1, 0.07], [0, -0.1, -0.52, 0.02, 0.02]], side: [1, 0, 0], sides: 10, subdiv: 1, color: 0x647a8c, mat: 'fur' },
    // rows of wedges lie on it like shingles, all swept back; the ridge is parted
    ...[0.27, 0.15, 0.03, -0.1, -0.22].flatMap((z, i): PartDef[] => [fur('body', [0, 0.05 + (i < 3 ? 0.02 : 0), z], 0.15 + (i === 1 || i === 2 ? 0.05 : 0), 0.05, 9, 0.25, 6, 10 + i, { arc: [84, 276], w: 0.26 }), fur('body', [0, -0.03, z], 0.22 + (i === 1 || i === 2 ? 0.03 : 0), 0.05, 6, 0.24, 44, 20 + i, { arc: [96, 264], color: i % 2 ? 0x8ba0b0 : 0x7890a3 })]),
    ...[0.24, 0.13, 0.02, -0.09, -0.2].map((z, i): PartDef => fur('body', [0, 0.115 - Math.abs(z - 0.05) * 0.1, z], 0.09, 0.04, 7, 0.24, 2, 60 + i, { arc: [90, 270], w: 0.36, color: i % 2 ? FM.white : FM.fur })),
    ...[0.06, -0.06, -0.18, -0.3].map((z, i): PartDef => fur('abdomen', [0, 0.075 - i * 0.022, z], 0.08 - i * 0.012, 0.03, 6, 0.22 - i * 0.02, 6, 70 + i, { arc: [90, 270], w: 0.36, color: i % 2 ? FM.fur : FM.white })),
    ...[0.04, -0.1, -0.24, -0.38].map((z, i): PartDef => fur('abdomen', [0, 0.03 - i * 0.02, z], 0.15 - i * 0.03, 0.05, 8, 0.24 - i * 0.02, 14, 30 + i, { arc: [80, 280], w: 0.26 })),
    // crest of frozen hair over the shoulders
    ...[-0.12, -0.04, 0.05, 0.12].map((x, i): PartDef => ice('body', [x, 0.13, 0.16 - Math.abs(x) * 0.6], [x * 2.1, 0.33 - Math.abs(x) * 0.5, -0.12 - (i % 2) * 0.06], 0.045, i % 2 ? FM.white : FM.ice, { sides: 4 })),
    // skull: short, bare, wide jaw
    { shape: 'loft', bone: 'head', path: [[0, 0.03, -0.14, 0.13, 0.1], [0, 0.04, 0.0, 0.125, 0.09], [0, 0.0, 0.12, 0.085, 0.06], [0, -0.03, 0.21, 0.045, 0.035]], side: [1, 0, 0], sides: 9, subdiv: 1, color: FM.steel, mat: 'bone' },
    { shape: 'sphere', bone: 'head', r: 0.046, detail: 1, squash: [1, 0.72, 1.1], pos: [0.07, 0.078, 0.07], color: FM.black, mat: 'cloth', mirror: true },
    { shape: 'sphere', bone: 'head', r: 0.032, detail: 1, squash: [0.8, 0.7, 1.3], pos: [0.076, 0.097, 0.078], color: 'accent', emissive: 1, mirror: true },
    fur('head', [0, 0.05, -0.08], 0.12, 0.06, 11, 0.2, 2, 41, { arc: [70, 290] }), fur('head', [0, 0.0, -0.1], 0.13, 0.05, 9, 0.2, 30, 42, { arc: [84, 276], color: 0x7890a3 }),
    tine('mandible_L', [[-0.01, 0.02, -0.12], [0.03, 0.0, 0.02], [-0.05, -0.02, 0.16]], 0.032, { color: FM.white, sides: 6, mirror: true }), tine('mandible_L', [[0.02, -0.01, -0.04], [0.02, -0.06, 0.04], [-0.02, -0.08, 0.08]], 0.016, { color: FM.white, sides: 4, subdiv: 0, mirror: true }),
    ...legs(0, 0.16, 1.05), ...legs(1, 0.01, 1), ...legs(2, -0.16, 1.1),
    fur('leg_L0_0', [0.06, 0.05, 0], 0.07, 0.08, 6, 0.17, 20, 51, { color: FM.furShade }), fur('leg_R0_0', [-0.06, 0.05, 0], 0.07, 0.08, 6, 0.17, 20, 52, { color: FM.furShade }), fur('leg_L2_0', [0.06, 0.05, 0], 0.07, 0.08, 6, 0.17, 20, 53, { color: FM.furShade }), fur('leg_R2_0', [-0.06, 0.05, 0], 0.07, 0.08, 6, 0.17, 20, 54, { color: FM.furShade }),
  ],
  portrait: { yaw: 30, center: 0.42, zoom: 1.05 },
};
