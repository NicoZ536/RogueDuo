/** vw_duenenbrecher — a plough that breathes: wedge head first, six overlapping slabs of sandstone, a shovel behind. */
import { tine } from '../../anatomy';
import type { ModelRecipe, PartDef, Vec3Tuple } from '../../types';
import { VW_PALETTE, WM } from './shared';

/** Back slab: peaked, overlapping the next one; light in the joint under its rear edge. */
const slab = (bone: string, z: number, w: number, y: number, len: number, h: number, color: number): PartDef[] => {
  // cross-section of a roof with a broken ridge, front edge lower than the rear one
  const t: number[] = [];
  const sec = (k: number): Vec3Tuple[] => {
    const u = k === 0 ? 1 : k === 1 ? 0.45 : k === 2 ? -0.5 : -0.62;
    const s = k === 0 ? 0.86 : k === 1 ? 1.0 : k === 2 ? 1.06 : 0.98;
    const up = k === 0 ? -0.03 : k === 1 ? 0.0 : k === 2 ? 0.055 : -0.04;
    const zz = z + u * len;
    return [[w * s, y - h * 0.62 + up, zz], [w * s * 0.78, y + h * 0.1 + up, zz], [w * s * 0.3, y + h * 0.66 + up, zz], [0, y + h * (k === 2 ? 1.12 : 0.86) + up, zz], [-w * s * 0.3, y + h * 0.66 + up, zz], [-w * s * 0.78, y + h * 0.1 + up, zz], [-w * s, y - h * 0.62 + up, zz]];
  };
  const S = [sec(0), sec(1), sec(2), sec(3)];
  for (let k = 0; k < 3; k++) for (let i = 0; i < 6; i++) {
    const [a, b, c, d] = [S[k]![i]!, S[k]![i + 1]!, S[k + 1]![i + 1]!, S[k + 1]![i]!];
    t.push(...a, ...c, ...b, ...a, ...d, ...c);
  }
  const rim = S[2]!;
  return [
    { shape: 'tris', bone, tris: t, color, mat: 'stone', smooth: 30 },
    // seam of light behind the slab
    { shape: 'loft', bone, path: [rim[1]!, rim[2]!, rim[3]!, rim[4]!, rim[5]!].map((p, i) => [p[0] * 0.98, p[1] - 0.05, p[2] - 0.055, i === 0 || i === 4 ? 0.016 : 0.042] as [number, number, number, number]), sides: 5, subdiv: 0, color: 'accent', emissive: 0.9 },
    // ridge spike, bent backwards
    tine(bone, [[0, y + h * 0.9, z - len * 0.1], [0, y + h * 1.4, z - len * 0.36], [0, y + h * 1.62, z - len * 0.86]], h * 0.42, { color: WM.stoneLight, mat: 'stone', sides: 5, subdiv: 0 }),
  ];
};
const claw = (b: string, side: 1 | -1): PartDef[] => [-0.08, 0, 0.08].map((x): PartDef => tine(b, [[x, 0.02, 0.05], [x * 1.4 + side * 0.01, 0.03, 0.17], [x * 1.6, -0.05, 0.27]], 0.036, { color: WM.bone, sides: 5, subdiv: 0 }));

export const duenenbrecher: ModelRecipe = {
  archetype: 'quadruped',
  proportions: { bodyY: 0.52, bodyLen: 0.98, legW: 0.34, upperLeg: 0.24, lowerLeg: 0.2, neckLen: 0.24, headRise: -0.06, tailSeg: 0.26 },
  palette: { ...VW_PALETTE, base: WM.stone, secondary: WM.linen, dark: WM.stoneDeep },
  scale: 0.94,
  glow: 1.6,
  height: 1.05,
  shadowRadius: 0.95,
  anim: { set: 'vw_brecher', walkSpeed: 1.0, runSpeed: 2.6, tempo: 0.9 },
  parts: [
    // body: broad and flat; pale ribbed belly underneath, visible only when it lies on its side
    { shape: 'loft', bone: 'body', path: [[0, 0.0, 0.62, 0.26, 0.19], [0, 0.03, 0.34, 0.4, 0.26], [0, 0.03, 0, 0.44, 0.28], [0, 0.0, -0.36, 0.38, 0.25], [0, -0.02, -0.66, 0.24, 0.17], [0, -0.03, -0.94, 0.15, 0.1], [0, -0.05, -1.2, 0.08, 0.05]], bones: ['chest', 'chest', 'body', 'hips', 'tail_0', 'tail_1', 'tail_2'], side: [1, 0, 0], sides: 10, subdiv: 0, power: 2.4, color: 'dark', mat: 'leather' },
    ...[0.36, 0.18, 0, -0.18, -0.36].map((z, i): PartDef => ({ shape: 'loft', bone: i < 2 ? 'chest' : i < 3 ? 'body' : 'hips', path: [[-0.3, -0.14, z - (i < 2 ? 0.37 : i < 3 ? 0 : -0.49), 0.02], [-0.18, -0.245, z - (i < 2 ? 0.37 : i < 3 ? 0 : -0.49), 0.055, 0.05], [0, -0.275, z - (i < 2 ? 0.37 : i < 3 ? 0 : -0.49), 0.07, 0.05], [0.18, -0.245, z - (i < 2 ? 0.37 : i < 3 ? 0 : -0.49), 0.055, 0.05], [0.3, -0.14, z - (i < 2 ? 0.37 : i < 3 ? 0 : -0.49), 0.02]], sides: 6, subdiv: 0, color: 'secondary', mat: 'bone' })),
    ...slab('chest', 0.16, 0.44, 0.2, 0.25, 0.2, WM.stone), ...slab('body', 0.2, 0.5, 0.24, 0.25, 0.23, WM.stoneDark), ...slab('body', -0.12, 0.5, 0.245, 0.25, 0.24, WM.stone),
    ...slab('hips', 0.08, 0.44, 0.22, 0.24, 0.21, WM.stoneDark), ...slab('tail_0', 0.0, 0.32, 0.15, 0.22, 0.17, WM.stone), ...slab('tail_1', 0.0, 0.21, 0.11, 0.19, 0.12, WM.stoneDark),
    // shovel tail
    { shape: 'loft', bone: 'tail_2', path: [[0, 0.02, 0.06, 0.09, 0.05], [0, 0.04, -0.12, 0.2, 0.035], [0, 0.1, -0.34, 0.33, 0.03], [0, 0.17, -0.5, 0.29, 0.02], [0, 0.2, -0.56, 0.12, 0.012]], side: [1, 0, 0], sides: 8, subdiv: 0, color: WM.stoneLight, mat: 'stone' },
    { shape: 'loft', bone: 'tail_2', path: [[-0.3, 0.16, -0.44, 0.015], [-0.16, 0.2, -0.56, 0.026], [0, 0.21, -0.6, 0.028], [0.16, 0.2, -0.56, 0.026], [0.3, 0.16, -0.44, 0.015]], sides: 5, subdiv: 1, color: WM.brass, mat: 'metal' },
    // plough: a broad wedge with a worn brass edge, two furrows cut into it
    { shape: 'loft', bone: 'head', path: [[0, 0.07, -0.26, 0.26, 0.19], [0, 0.08, -0.08, 0.38, 0.19], [0, 0.02, 0.16, 0.47, 0.13], [0, -0.09, 0.38, 0.38, 0.06], [0, -0.17, 0.56, 0.12, 0.018]], side: [1, 0, 0], sides: 12, subdiv: 0, power: 2.6, color: WM.stoneDark, mat: 'stone' },
    { shape: 'loft', bone: 'head', path: [[-0.52, -0.02, 0.08, 0.022], [-0.46, -0.1, 0.3, 0.04, 0.03], [-0.24, -0.17, 0.5, 0.046, 0.032], [0, -0.2, 0.62, 0.05, 0.034], [0.24, -0.17, 0.5, 0.046, 0.032], [0.46, -0.1, 0.3, 0.04, 0.03], [0.52, -0.02, 0.08, 0.022]], sides: 6, subdiv: 0, color: WM.brassLight, mat: 'metal', gloss: 0.9 },
    ...slab('head', -0.06, 0.34, 0.2, 0.2, 0.14, WM.stoneDark),
    // eyes sit deep under a brow, wide apart
    { shape: 'loft', bone: 'head', path: [[0.2, 0.15, 0.12, 0.02], [0.32, 0.13, 0.1, 0.05, 0.035], [0.42, 0.07, 0.02, 0.02]], sides: 6, subdiv: 0, color: 'dark', mat: 'stone', mirror: true },
    { shape: 'sphere', bone: 'head', r: 0.045, detail: 1, squash: [1.2, 0.7, 0.8], pos: [0.3, 0.1, 0.155], color: 'accent', emissive: 1, mirror: true },
    // shoulder spurs
    tine('chest', [[0.34, 0.06, 0.1], [0.58, 0.16, 0.0], [0.72, 0.14, -0.2]], 0.075, { color: WM.stoneLight, mat: 'stone', sides: 5, subdiv: 0, mirror: true }),
    tine('hips', [[0.3, 0.06, 0.02], [0.5, 0.14, -0.08], [0.6, 0.12, -0.26]], 0.06, { color: WM.stoneLight, mat: 'stone', sides: 5, subdiv: 0, mirror: true }),
    // digging legs
    ...(['F', 'B'] as const).flatMap((k): PartDef[] => {
      const g = k === 'F' ? 1.15 : 1;
      const b = `leg_${k}L_`;
      return [
        { shape: 'loft', bone: b + '0', path: [[-0.05, 0.04, 0, 0.13 * g], [0.05, -0.1, 0, 0.125 * g], [0.06, -0.24, -0.03, 0.09 * g], [0.03, -0.36, 0, 0.09 * g], [0.0, -0.44, 0.02, 0.1 * g]], bones: [b + '0', b + '0', b + '1', b + '1', b + '2'], sides: 8, subdiv: 0, color: 'dark', mat: 'leather', mirror: true },
        { shape: 'shell', bone: b + '0', r: [0.17 * g, 0.2, 0.18 * g], az: [10, 170], pol: [20, 110], thickness: 0.03, segs: [5, 2], pos: [0.03, -0.06, 0], color: WM.stone, mat: 'stone', mirror: true },
      ];
    }),
    ...(['leg_FL_2', 'leg_FR_2', 'leg_BL_2', 'leg_BR_2'] as const).flatMap((b) => claw(b, b[5] === 'L' ? 1 : -1)),
  ],
  portrait: { yaw: 34, center: 0.5, zoom: 1.0 },
};
