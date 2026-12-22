/** fw_moderwolf — rot wolf: lofted lean body, mane of dead leaves, skull mask, glowing ribs. */
import { tine, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef } from '../../types';
import { FW_PALETTE, THORN } from './shared';

const wolfRib = (z: number, i: number): PartDef => ({
  shape: 'loft',
  bone: 'chest',
  path: [[0.13, 0.15, z - 0.02, 0.012, 0.02], [0.205 - i * 0.012, 0.03, z, 0.013, 0.022], [0.165 - i * 0.012, -0.13, z + 0.03, 0.008, 0.014]],
  side: [0, 0, 1],
  sides: 5,
  subdiv: 1,
  color: 'accent',
  emissive: 1,
  mirror: true,
});

export const moderwolf: ModelRecipe = {
  archetype: 'quadruped',
  proportions: { bodyY: 0.84, bodyLen: 0.98, legW: 0.16, upperLeg: 0.38, lowerLeg: 0.34, neckLen: 0.34, headRise: 0.12, tailSeg: 0.26 },
  palette: { ...FW_PALETTE, base: 0x45404c, secondary: 0x70493a, skin: 0x5d4b46 },
  scale: 1.1,
  glow: 1.5,
  shadowRadius: 0.66,
  anim: { walkSpeed: 1.9, runSpeed: 5.4, lean: 8 },
  parts: [
    // one continuous body: deep chest, tucked waist, muscled haunches (stations relative to the body bone)
    {
      shape: 'loft',
      bone: 'body',
      path: [[0, 0.0, -0.66, 0.08, 0.09], [0, 0.02, -0.52, 0.165, 0.19], [0, 0.03, -0.34, 0.15, 0.17], [0, 0.05, -0.12, 0.115, 0.125], [0, 0.02, 0.12, 0.165, 0.2], [0, 0.02, 0.34, 0.185, 0.235], [0, 0.07, 0.5, 0.13, 0.17]],
      bones: ['hips', 'hips', 'hips', 'body', 'chest', 'chest', 'chest'],
      side: [1, 0, 0],
      sides: 10,
      subdiv: 1,
      color: 'base',
      mat: 'fur',
    },
    ...[-0.12, 0.0, 0.12].map(wolfRib),
    // mane and hackles of dead leaves, thorns along the spine
    { ...tufts('chest', [0, 0.14, 0.06], 0.15, 0.24, [{ y: -0.03, k: 1.08, n: 22, len: 0.25, droop: 48, w: 0.2 }, { y: 0.03, k: 0.9, n: 19, len: 0.25, droop: 28, w: 0.2 }, { y: 0.08, k: 0.6, n: 13, len: 0.24, droop: 8, w: 0.2 }], { color: 'secondary', mat: 'fur', seed: 4 }) },
    { ...tufts('hips', [0, 0.14, 0.06], 0.1, 0.2, [{ y: 0, n: 16, len: 0.2, droop: 34, w: 0.2 }], { color: 'secondary', mat: 'fur', seed: 6, shade: 0.8 }) },
    ...([['chest', 0.2, 0.08, 0.36], ['chest', 0.2, -0.14, 0.34], ['body', 0.15, -0.14, 0.28], ['hips', 0.17, 0.06, 0.26], ['hips', 0.14, -0.1, 0.2]] as const).map(([b, y, z, l]): PartDef => tine(b, [[0, y - 0.05, z], [0, y + l * 0.55, z - l * 0.32], [0, y + l * 0.8, z - l * 0.95]], 0.042, { color: THORN, sides: 4 })),
    // neck
    { shape: 'loft', bone: 'neck', path: [[0, -0.06, -0.14, 0.13, 0.17], [0, 0.0, 0.08, 0.1, 0.13], [0, 0.03, 0.26, 0.085, 0.1]], bones: ['chest', 'neck', 'head'], side: [1, 0, 0], sides: 9, subdiv: 1, color: 'base', mat: 'fur' },
    { ...tufts('neck', [0, 0.02, 0.05], 0.1, 0.12, [{ y: 0.03, n: 15, len: 0.2, droop: 40, w: 0.22 }], { color: 'secondary', mat: 'fur', seed: 12, shade: 1.1 }) },
    // head: dark skull, bone mask with a long snout, lantern eyes, torn ears
    { shape: 'loft', bone: 'head', path: [[0, 0.0, -0.1, 0.07, 0.07], [0, 0.03, 0.0, 0.115, 0.105], [0, 0.01, 0.12, 0.095, 0.085], [0, -0.012, 0.24, 0.062, 0.055], [0, -0.015, 0.33, 0.044, 0.04]], side: [1, 0, 0], sides: 9, subdiv: 1, color: 'dark', mat: 'fur' },
    { shape: 'loft', bone: 'head', path: [[0, 0.12, -0.08, 0.05, 0.02], [0, 0.125, 0.02, 0.125, 0.035], [0, 0.08, 0.12, 0.088, 0.036], [0, 0.036, 0.25, 0.058, 0.03], [0, 0.014, 0.35, 0.042, 0.024]], side: [1, 0, 0], sides: 8, subdiv: 1, power: 2.4, color: 'bone' },
    { shape: 'sphere', bone: 'head', r: 0.046, detail: 0, squash: [0.8, 0.8, 1.1], pos: [0.096, 0.085, 0.075], color: 'dark', mirror: true },
    { shape: 'sphere', bone: 'head', r: 0.033, detail: 0, pos: [0.108, 0.094, 0.09], color: 'accent', emissive: 1, mirror: true },
    { shape: 'loft', bone: 'head', path: [[0.08, 0.08, -0.05, 0.055, 0.028], [0.14, 0.22, -0.1, 0.045, 0.018], [0.17, 0.38, -0.18, 0.004]], sides: 5, subdiv: 0, color: 'base', mat: 'fur', mirror: true },
    { shape: 'sphere', bone: 'head', r: 0.03, detail: 0, pos: [0, 0.008, 0.365], color: 'dark' },
    ...[0.28, 0.2].map((z): PartDef => ({ shape: 'cone', bone: 'head', r: 0.014, h: 0.07, sides: 5, pos: [0.034, -0.03, z], rot: [180, 0, 0], color: 'bone', mirror: true })),
    { shape: 'loft', bone: 'jaw', path: [[0, -0.02, -0.06, 0.055, 0.03], [0, -0.035, 0.1, 0.05, 0.026], [0, -0.025, 0.24, 0.03, 0.018]], side: [1, 0, 0], sides: 6, subdiv: 0, color: 'bone', shade: 0.86 },
    // legs: lofts that bend at the joints, big paws, claws
    ...(['F', 'B'] as const).flatMap((k): PartDef[] => {
      const back = k === 'B';
      const b = `leg_${k}L_`;
      return [
        { shape: 'loft', bone: b + '0', path: [[0, 0.1, back ? -0.02 : 0, back ? 0.1 : 0.085, back ? 0.15 : 0.12], [0, -0.12, back ? 0.0 : -0.01, 0.078, back ? 0.11 : 0.085], [0, -0.34, back ? -0.07 : -0.03, 0.045, 0.052], [0, -0.42, back ? -0.08 : -0.03, 0.042, 0.046], [0, -0.7, back ? -0.03 : 0.015, 0.032, 0.036]], bones: [b + '0', b + '0', b + '0', b + '1', b + '1'], sides: 6, subdiv: 0, color: 'base', mat: 'fur', mirror: true },
        { shape: 'loft', bone: b + '2', path: [[0, 0.03, -0.04, 0.045, 0.045], [0, -0.015, 0.05, 0.068, 0.042], [0, -0.04, 0.14, 0.05, 0.026]], side: [1, 0, 0], sides: 5, color: 'dark', mat: 'fur', mirror: true },
        ...[-0.03, 0.03].map((x): PartDef => tine(b + '2', [[x, -0.03, 0.12], [x * 1.2, -0.03, 0.18], [x * 1.25, -0.06, 0.225]], 0.016, { sides: 4, subdiv: 0, mirror: true })),
      ];
    }),
    // tail: a brush of dead leaves
    { shape: 'loft', bone: 'tail_0', path: [[0, 0, 0.06, 0.05], [0, -0.02, -0.14, 0.05], [0, -0.06, -0.4, 0.04], [0, -0.13, -0.66, 0.01]], bones: ['tail_0', 'tail_0', 'tail_1', 'tail_2'], side: [1, 0, 0], sides: 6, color: 'base', mat: 'fur' },
    ...([0, 1, 2] as const).map((i): PartDef => tufts('tail_' + i, [0, 0.0, -0.08], 0.05, 0.05, [{ y: 0, n: 11, len: 0.22 - i * 0.02, droop: 20, w: 0.2 }], { color: 'secondary', mat: 'fur', seed: 20 + i, arc: [90, 270], shade: 1 - i * 0.08 })),
  ],
  portrait: { yaw: 38, center: 0.5, zoom: 1.0 },
};
