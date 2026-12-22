/** fw_nebelhexe — fog witch (floater): torn hat, twig antlers, feather mantle, tattered robe, crooked staff with a caged light. */
import { arm, tine, tufts } from '../../anatomy';
import { place, radial } from '../../compose';
import type { ModelRecipe, PartDef } from '../../types';

const crook: PartDef[] = [
  { shape: 'loft', bone: '', path: [[0, -0.8, 0, 0.018], [0.02, -0.3, 0, 0.026], [-0.015, 0.3, 0, 0.026], [0, 0.8, 0, 0.03], [0, 1.04, 0.1, 0.028], [0, 1.1, 0.27, 0.024], [0, 0.98, 0.38, 0.018], [0, 0.88, 0.33, 0.006]], sides: 7, subdiv: 1, color: 'dark', mat: 'wood' },
  // caged fog light
  { shape: 'cyl', bone: '', r: 0.007, h: 0.12, sides: 4, pos: [0, 0.88, 0.34], color: 'metal' },
  { shape: 'sphere', bone: '', r: 0.085, detail: 1, pos: [0, 0.72, 0.34], color: 'accent', emissive: 1 },
  ...radial({ ...tine('', [[0, 0.11, 0.02], [0, 0.02, 0.11], [0, -0.1, 0.05]], 0.012, { color: 'metal', mat: 'metal', sides: 4, subdiv: 1, tip: 0.008 }) } as PartDef, 5, 0, { y: 0 }).map((p): PartDef => ({ ...p, pos: [(p.pos?.[0] ?? 0), 0.72 + (p.pos?.[1] ?? 0), 0.34 + (p.pos?.[2] ?? 0)] })),
];

export const nebelhexe: ModelRecipe = {
  archetype: 'floater',
  proportions: { hipY: 1.0, chestY: 1.28, neckY: 1.5, headY: 1.56, shoulderW: 0.17, shoulderY: 1.43, upperArm: 0.32, foreArm: 0.32, tailSeg: 0.3 },
  palette: { base: 0x2f4a50, secondary: 0x54496a, metal: 0x8d8468, skin: 0xa9b39a, accent: 0x2fe6cc, dark: 0x1a2028, bone: 0xe2d8bc },
  glow: 1.6,
  height: 2.2,
  shadowRadius: 0.52,
  anim: { hover: 0.2, bob: 0.07, walkSpeed: 1.2, runSpeed: 3.4, lean: 8 },
  chains: [
    { name: 'veil', bone: 'head', pos: [0, 0.06, -0.12], dir: [0, -1, -0.42], segments: 4, segLen: 0.24, stiffness: 26, damping: 5, drag: 1.6, sway: 5 },
    { name: 'sleeve_L', bone: 'forearm_L', pos: [0, -0.12, -0.03], dir: [0, -1, -0.15], segments: 3, segLen: 0.2, stiffness: 30, damping: 5, drag: 1.4, sway: 5 },
    { name: 'sleeve_R', bone: 'forearm_R', pos: [0, -0.12, -0.03], dir: [0, -1, -0.15], segments: 3, segLen: 0.2, stiffness: 30, damping: 5, drag: 1.4, sway: 5 },
  ],
  parts: [
    // robe: pleated bell, then tatters on the tail chain that thin out into nothing
    { shape: 'lathe', bone: 'hips', profile: [[0.31, -0.34], [0.25, -0.12], [0.15, 0.1], [0.13, 0.2]], sides: 27, subdiv: 0, lobes: 9, lobeDepth: 0.13, lobeFade: 0.9, lobeTwist: 20, color: 'base' },
    tufts('tail_0', [0, 0.02, 0], 0.27, 0.27, [{ y: -0.12, n: 13, len: 0.46, droop: 80, w: 0.17 }], { color: 'base', mat: 'cloth', seed: 3, shade: 0.9, vary: 0.25 }),
    tufts('tail_1', [0, 0.05, 0], 0.2, 0.2, [{ y: -0.02, n: 10, len: 0.44, droop: 84, w: 0.16 }], { color: 'base', mat: 'cloth', seed: 7, shade: 0.75, vary: 0.25 }),
    tufts('tail_2', [0, 0.1, 0], 0.11, 0.11, [{ y: 0, n: 7, len: 0.42, droop: 86, w: 0.14 }], { color: 'dark', mat: 'cloth', seed: 11, vary: 0.25 }),
    { shape: 'sphere', bone: 'tail_0', r: 0.12, detail: 0, squash: [1, 1.5, 1], pos: [0, -0.26, 0], color: 'accent', emissive: 0.7 },
    // narrow, stooped torso; belt of roots; feathered mantle
    { shape: 'loft', bone: 'chest', path: [[0, -0.26, 0, 0.11, 0.09], [0, -0.05, 0.0, 0.145, 0.11], [0, 0.12, 0.01, 0.16, 0.11], [0, 0.2, 0.03, 0.08, 0.075]], sides: 10, subdiv: 1, color: 'base' },
    { shape: 'torus', bone: 'hips', r: 0.135, tube: 0.022, segs: 12, sides: 3, pos: [0, 0.09, 0], color: 'metal', mat: 'wood' },
    tufts('chest', [0, 0.1, 0], 0.16, 0.13, [{ y: 0, n: 11, len: 0.36, droop: 52, w: 0.24 }, { y: 0.06, k: 0.8, n: 10, len: 0.3, droop: 34, w: 0.26 }], { color: 'secondary', mat: 'cloth', seed: 2, vary: 0.3 }),
    // face: void under the brim, bone mask with a long chin, two lights
    { shape: 'sphere', bone: 'head', r: 0.115, detail: 0, pos: [0, 0.05, 0], color: 'dark' },
    { shape: 'loft', bone: 'head', path: [[0, 0.13, 0.085, 0.07, 0.03], [0, 0.05, 0.115, 0.075, 0.035], [0, -0.05, 0.115, 0.042, 0.03], [0, -0.17, 0.09, 0.008, 0.008]], side: [1, 0, 0], sides: 8, subdiv: 1, color: 'bone' },
    { shape: 'loft', bone: 'head', path: [[0.018, 0.05, 0.146, 0.006, 0.005], [0.042, 0.062, 0.14, 0.018, 0.012], [0.068, 0.078, 0.12, 0.005, 0.004]], sides: 4, subdiv: 0, color: 'accent', emissive: 1, mirror: true },
    { shape: 'loft', bone: 'head', path: [[0, 0.06, 0.14, 0.012], [0, 0.0, 0.19, 0.014], [0, -0.05, 0.2, 0.004]], sides: 6, color: 'bone', shade: 0.92 },
    // hat: a wide, drooping, torn brim and a crooked cone wound with a cord
    { shape: 'lathe', bone: 'head', profile: [[0.36, -0.035], [0.28, 0.035], [0.15, 0.085], [0.12, 0.12]], sides: 20, subdiv: 1, lobes: 5, lobeDepth: 0.13, lobeFade: 0.8, pos: [0, 0.115, -0.085], rot: [-26, 0, 4], color: 'secondary', shade: 0.92 },
    { shape: 'loft', bone: 'head', path: [[0, 0.17, -0.06, 0.16, 0.155], [0.01, 0.34, -0.12, 0.115, 0.11], [0.05, 0.5, -0.22, 0.075, 0.07], [0.02, 0.58, -0.37, 0.045, 0.045], [-0.06, 0.54, -0.5, 0.004]], sides: 9, subdiv: 1, color: 'secondary' },
    { shape: 'torus', bone: 'head', r: 0.158, tube: 0.02, segs: 14, sides: 3, pos: [0.0, 0.215, -0.075], rot: [-16, 0, 3], color: 'metal', mat: 'wood' },
    { shape: 'crystal', bone: 'head', r: 0.035, h: 0.09, pos: [0, 0.2, 0.09], rot: [-16, 0, 0], color: 'accent', emissive: 1 },
    tine('head', [[0.13, 0.2, -0.05], [0.26, 0.3, -0.04], [0.32, 0.45, -0.08]], 0.026, { mirror: true, sides: 5 }),
    tine('head', [[0.24, 0.285, -0.04], [0.34, 0.31, 0.03], [0.42, 0.39, 0.04]], 0.016, { mirror: true, sides: 4, subdiv: 0 }),
    { shape: 'ribbon', bone: '', chain: 'veil', width: 0.34, width2: 0.2, cols: 8, folds: 2.5, foldDepth: 0.03, bow: 0.06, color: 'skin', shade: 0.62, mat: 'foliage', jag: 0.8 },
    // arms: long, thin, trailing sleeves, twig fingers
    arm(0.32, 0.32, [0.045, 0.05, 0.034, 0.036, 0.026], { color: 'base', sides: 7 }),
    { shape: 'ribbon', bone: '', chain: 'sleeve_L', width: 0.18, width2: 0.06, cols: 5, folds: 1.5, foldDepth: 0.02, color: 'base', shade: 0.9, jag: 0.7, mirror: true },
    ...[-0.026, 0, 0.026].map((x): PartDef => tine('hand_L', [[x * 0.5, 0.02, 0], [x * 1.6, -0.1, 0.03], [x * 2.0, -0.21, 0.01]], 0.015, { color: 'skin', mat: 'skin', sides: 4, subdiv: 0, mirror: true })),
  ],
  held: { grip: 'staff', parts: place(crook, { bone: 'hand_R', pos: [0, -0.07, 0.03], rot: [90, 0, 0] }) },
  portrait: { yaw: -24, center: 0.6, zoom: 1.08 },
};
