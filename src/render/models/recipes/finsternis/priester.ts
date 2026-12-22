/** fi_finsternispriester — preacher of the black sun: a robe like a pillar, hands of bone, the eclipse behind his head. */
import { arm, torso } from '../../anatomy';
import type { ModelRecipe, PartDef, Proportions } from '../../types';
import { FI_PALETTE, FM, band, blackSun, claws, mask } from './shared';

export const PRIEST: Proportions = { hipY: 0.98, hipW: 0.1, spineY: 1.1, chestY: 1.3, neckY: 1.56, headY: 1.62, headZ: 0.02, shoulderW: 0.24, shoulderY: 1.47, upperArm: 0.32, foreArm: 0.33, thigh: 0.47, shin: 0.42 };

export const finsternispriester: ModelRecipe = {
  archetype: 'humanoid',
  proportions: PRIEST,
  palette: { ...FI_PALETTE, base: FM.robe },
  height: 2.05,
  scale: 1,
  glow: 1.7,
  shadowRadius: 0.56,
  anim: { set: 'fi_priester', walkSpeed: 0.9, runSpeed: 3.0, lean: 2, tempo: 0.9 },
  chains: [
    { name: 'stole_l', bone: 'chest', pos: [0.09, 0.0, 0.18], dir: [0.02, -1, 0.1], segments: 4, segLen: 0.27, stiffness: 42, damping: 7, drag: 0.7, sway: 2, hang: 0.5 },
    { name: 'stole_r', bone: 'chest', pos: [-0.09, 0.0, 0.18], dir: [-0.02, -1, 0.1], segments: 4, segLen: 0.24, stiffness: 42, damping: 7, drag: 0.7, sway: 2, hang: 0.5 },
    { name: 'train', bone: 'chest', pos: [0, 0.14, -0.2], dir: [0, -1, -0.16], segments: 4, segLen: 0.36, stiffness: 26, damping: 5, drag: 1, sway: 3, hang: 0.4 },
  ],
  parts: [
    // the robe: heavy pipes of cloth down to the floor, spread like the foot of a column
    { shape: 'lathe', bone: 'hips', profile: [[0.44, -0.95], [0.37, -0.82], [0.29, -0.45], [0.2, -0.06], [0.165, 0.14]], sides: 20, lobes: 10, lobeDepth: 0.13, lobeFade: 0.95, legs: 0.55, color: 'base', mat: 'cloth' },
    torso([[0, -0.02, 0, 0.17, 0.14], [0, 0.18, 0.01, 0.18, 0.145], [0, 0.38, 0.0, 0.22, 0.15], [0, 0.53, -0.01, 0.16, 0.12], [0, 0.62, 0.0, 0.07, 0.07]], ['hips', 'spine', 'chest', 'chest', 'chest'], { color: 'base', mat: 'cloth', sides: 9 }),
    band('hips', [0, 0.1, 0.0], 0.175, 0.026, [0, 0, 0], FM.goldLight, 12),
    // mantle with a stiff gold hem, open at the front
    { shape: 'shell', bone: 'chest', r: [0.38, 0.42, 0.3], az: [32, 328], pol: [18, 88], thickness: 0.025, segs: [10, 2], pos: [0, -0.08, -0.01], color: 'secondary', mat: 'cloth' },
    { shape: 'torus', bone: 'chest', r: 0.375, tube: 0.02, segs: 14, sides: 3, arc: 296, rot: [0, -58, 0], scale: [1, 0.8, 1], pos: [0, -0.07, -0.01], color: FM.gold, mat: 'metal' },
    { shape: 'ribbon', bone: '', chain: 'stole_l', width: 0.11, width2: 0.13, cols: 2, folds: 0.6, foldDepth: 0.012, color: FM.goldLight, mat: 'cloth' },
    { shape: 'ribbon', bone: '', chain: 'stole_r', width: 0.11, width2: 0.13, cols: 2, folds: 0.6, foldDepth: 0.012, color: FM.goldLight, mat: 'cloth', shade: 0.94 },
    { shape: 'ribbon', bone: '', chain: 'train', width: 0.36, width2: 0.6, cols: 6, folds: 2.5, foldDepth: 0.05, bow: 0.08, color: 'base', shade: 0.86 },
    // a mitre of vertebrae over a veil; the mask below it is a sun gone out
    { shape: 'loft', bone: 'head', path: [[0, -0.1, -0.03, 0.115, 0.1], [0, 0.06, -0.02, 0.13, 0.125], [0, 0.2, -0.03, 0.115, 0.11], [0, 0.36, -0.06, 0.06, 0.05]], sides: 8, subdiv: 0, color: FM.clothDark, mat: 'cloth' },
    ...mask('head', [0, 0.05, 0.08], 0.98),
    ...[0, 1, 2].map((i): PartDef => ({ shape: 'loft', bone: 'head', path: [[0, 0.19 + i * 0.1, 0.1 - i * 0.03, 0.075 - i * 0.016, 0.02], [0, 0.265 + i * 0.1, 0.07 - i * 0.035, 0.05 - i * 0.012, 0.018]], sides: 5, subdiv: 0, capStart: 'flat', capEnd: 'flat', color: i % 2 === 0 ? 'bone' : FM.boneMid, mat: 'bone' })),
    ...[-1, 1].map((s): PartDef => ({ shape: 'loft', bone: 'head', path: [[s * 0.12, 0.13, -0.01, 0.04, 0.03], [s * 0.14, -0.06, 0.0, 0.045, 0.025], [s * 0.13, -0.24, 0.02, 0.02, 0.014]], sides: 4, subdiv: 0, color: FM.goldLight, mat: 'cloth' })),
    // the eclipse he carries: half a metre of nothing with a burning edge
    ...blackSun('chest', [0, 0.45, -0.24], 0.31, [-6, 0, 0], { rays: 14, ray: 0.17, rim: 0.03, segs: 20 }),
    { shape: 'loft', bone: 'chest', path: [[0, -0.02, -0.18, 0.03], [0, 0.18, -0.25, 0.026]], sides: 4, subdiv: 0, color: FM.goldDark, mat: 'metal' },
    // sleeves that hang from raised arms like organ pipes, long hands of bone
    arm(0.32, 0.33, [0.085, 0.08, 0.055, 0.06, 0.04], { color: 'secondary', sides: 6 }),
    { shape: 'loft', bone: 'forearm_L', path: [[0, 0.04, -0.01, 0.075, 0.08], [0, -0.14, -0.05, 0.09, 0.12], [0, -0.28, -0.11, 0.095, 0.18]], sides: 7, subdiv: 0, capEnd: 'none', color: 'base', mat: 'cloth', mirror: true },
    { shape: 'loft', bone: 'forearm_L', path: [[0, -0.27, -0.11, 0.1, 0.185], [0, -0.31, -0.12, 0.1, 0.19]], sides: 7, subdiv: 0, capEnd: 'none', capStart: 'none', color: FM.gold, mat: 'metal', mirror: true },
    ...claws('hand_L', [0, 0.02, 0], 4, 0.22, 0.024, 0.12, { mirror: true, curl: 0.15 }),
    { shape: 'loft', bone: 'forearm_L', path: [[0, -0.2, 0, 0.03], [0, -0.36, 0, 0.026]], sides: 5, subdiv: 0, color: 'bone', mat: 'bone', mirror: true },
  ],
  portrait: { yaw: 24, center: 0.78, zoom: 1.1 },
};
