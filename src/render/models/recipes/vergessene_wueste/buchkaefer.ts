/** vw_buchkaefer — a beetle that grew a book: the wing cases are its covers, hinged at the spine, paper wings beneath. */
import { tine } from '../../anatomy';
import type { ModelRecipe, PartDef, Vec3Tuple } from '../../types';
import { sheet, VW_PALETTE, WM } from './shared';

const Y = 0.26;
const REACH = 0.2;
const W = 0.2;
const legL = (i: number, dz: number, k: number): PartDef => ({
  shape: 'loft', bone: `leg_L${i}_0`,
  path: [[-0.04, 0, 0, 0.04], [REACH * 0.6, 0.12 * k, dz * 0.4, 0.038], [REACH, 0.14 * k, dz * 0.7, 0.032], [REACH + 0.08, -0.04, dz, 0.024], [REACH + 0.15, -Y + 0.03, dz * 1.3, 0.008]],
  bones: [`leg_L${i}_0`, `leg_L${i}_0`, `leg_L${i}_1`, `leg_L${i}_1`, `leg_L${i}_1`], sides: 5, subdiv: 0, color: 'dark', mat: 'bone', gloss: 0.6, mirror: true,
});
/** Cover of the left half: leather boards, brass corners, blank label; local origin = hinge. */
const cover = (): PartDef[] => {
  const o: [number, number][] = [[0.0, -0.44], [0.27, -0.42], [0.33, -0.34], [0.34, 0.16], [0.28, 0.27], [0.0, 0.3]];
  const flat = (pts: [number, number][], y: number, d: number, color: number, mat: PartDef['mat'], emissive?: number): PartDef => ({ shape: 'extrude', bone: 'elytron_L', outline: pts.map(([x, z]) => [x, -z] as [number, number]).reverse(), depth: d, bevel: 0.012, pos: [0.012, y, 0], rot: [90, 0, -13], color, mat, emissive, smooth: 0, mirror: true });
  const at = (x: number, y: number, z: number): Vec3Tuple => [0.012 + x * 0.974 + y * 0.22, y * 0.974 - x * 0.225, z];
  return [
    flat(o, 0.02, 0.05, WM.stoneDark, 'leather'),
    flat([[0.05, -0.37], [0.24, -0.36], [0.28, -0.31], [0.285, 0.12], [0.24, 0.21], [0.05, 0.24]], 0.048, 0.018, WM.cloth, 'leather'),
    ...[[0.29, -0.375], [0.29, 0.2]].map(([x, z]): PartDef => ({ shape: 'box', bone: 'elytron_L', size: [0.1, 0.075, 0.1], pos: at(x as number, 0.022, z as number), rot: [0, 0, -13], color: WM.gold, mat: 'metal', smooth: 20, mirror: true })),
    { shape: 'box', bone: 'elytron_L', size: [0.15, 0.02, 0.2], pos: at(0.165, 0.064, -0.05), rot: [0, 0, -13], color: WM.paper, mat: 'cloth', smooth: 20, mirror: true },
    // ribs of the spine
    ...[-0.3, -0.08, 0.14].map((z): PartDef => ({ shape: 'loft', bone: 'elytron_L', path: [[0.0, 0.045, z, 0.026], [0.08, 0.034, z, 0.02], [0.15, 0.016, z, 0.012]], sides: 5, subdiv: 0, color: WM.brassLight, mat: 'metal', mirror: true })),
  ];
};

export const buchkaefer: ModelRecipe = {
  archetype: 'insectoid',
  proportions: { bodyY: Y, legReach: REACH, bodyW: W, elytronX: 0.012, elytronY: 0.15, elytronZ: 0.0 },
  palette: { ...VW_PALETTE, base: WM.ink, dark: WM.inkDark },
  scale: 1.72,
  glow: 1.9,
  height: 0.6,
  shadowRadius: 0.46,
  anim: { set: 'vw_kaefer', walkSpeed: 1.8, runSpeed: 5, tempo: 1.1 },
  parts: [
    // flat body, its rim made of page edges
    { shape: 'loft', bone: 'body', path: [[0, 0.0, -0.48, 0.05, 0.03], [0, 0.02, -0.36, 0.24, 0.09], [0, 0.03, -0.08, 0.29, 0.11], [0, 0.02, 0.18, 0.25, 0.1], [0, 0.0, 0.3, 0.13, 0.06]], side: [1, 0, 0], sides: 10, subdiv: 0, color: 'base', mat: 'bone', gloss: 0.7 },
    ...[0, 1, 2].map((i): PartDef => ({ shape: 'extrude', bone: 'body', outline: [[-0.3, -0.24], [0.3, -0.24], [0.31, 0.34], [0.24, 0.42], [-0.24, 0.42], [-0.31, 0.34]], depth: 0.024, pos: [0, 0.075 + i * 0.03, -0.02], rot: [-90, 0, 0], color: i === 1 ? WM.paperDark : WM.paper, mat: 'cloth', smooth: 0 })),
    ...cover(),
    // the seam: light where the title should be, wings of paper when it opens
    { shape: 'loft', bone: 'body', path: [[0, 0.165, -0.42, 0.012], [0, 0.182, -0.08, 0.032, 0.02], [0, 0.17, 0.27, 0.012]], side: [1, 0, 0], sides: 5, subdiv: 0, color: 'accent', emissive: 1 },
    ...[-0.24, -0.1, 0.04].flatMap((z): PartDef[] => [1, -1].map((s): PartDef => ({ shape: 'box', bone: 'body', size: [0.16, 0.01, 0.018], pos: [s * 0.14, 0.152, z], color: 'accent', emissive: 0.9 }))),
    sheet('elytron_L', (u, v) => [0.03 + u * 0.3, -0.018 - u * 0.075, -0.4 + v * 0.62], 2, 2, WM.paper),
    sheet('elytron_R', (u, v) => [-0.03 - u * 0.3, -0.018 - u * 0.075, -0.4 + v * 0.62], 2, 2, WM.paper),
    // head
    { shape: 'loft', bone: 'head', path: [[0, 0.03, -0.1, 0.13, 0.08], [0, 0.03, 0.04, 0.125, 0.075], [0, 0.0, 0.14, 0.07, 0.04]], side: [1, 0, 0], sides: 8, subdiv: 0, color: 'base', mat: 'bone', gloss: 0.7 },
    { shape: 'extrude', bone: 'head', outline: [[-0.11, 0], [0.11, 0], [0.06, 0.13], [-0.06, 0.13]], depth: 0.025, pos: [0, 0.1, -0.03], rot: [72, 0, 0], color: WM.gold, mat: 'metal', smooth: 0 },
    { shape: 'sphere', bone: 'head', r: 0.034, detail: 0, pos: [0.085, 0.075, 0.075], color: 'accent', emissive: 1, mirror: true },
    tine('head', [[0.05, 0.07, 0.1], [0.12, 0.16, 0.24], [0.24, 0.16, 0.34]], 0.016, { color: 'dark', sides: 4, subdiv: 0, mirror: true }),
    tine('mandible_L', [[-0.01, 0.04, -0.06], [0.06, 0.03, 0.07], [0.0, 0.02, 0.2]], 0.038, { color: WM.brassLight, mat: 'metal', sides: 5, subdiv: 0, mirror: true }),
    legL(0, 0.18, 0.9), legL(1, 0.0, 1.05), legL(2, -0.2, 1),
  ],
  portrait: { yaw: 30, center: 0.42, zoom: 1.1 },
};
