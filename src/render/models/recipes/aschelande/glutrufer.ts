/** al_glutrufer — drummer of the counted: a war drum before the belly, a fire basin on the back. A lantern on legs. */
import { arm, boot, leg, tine, torso, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef } from '../../types';
import { inHand } from '../../weapons';
import { AL, AL_PALETTE, band, flames, lame, ring, tag } from './shared';

const mallet: PartDef[] = [
  { shape: 'loft', bone: '', path: [[0, -0.1, 0, 0.018], [0, 0.1, 0, 0.02], [0, 0.4, 0, 0.018]], sides: 5, color: AL.leatherDark, mat: 'wood' },
  { shape: 'lathe', bone: '', profile: [[0.05, 0.36], [0.1, 0.4], [0.105, 0.48], [0.05, 0.53]], sides: 9, subdiv: 0, color: AL.ash, mat: 'cloth' },
  { shape: 'torus', bone: '', r: 0.104, tube: 0.014, segs: 9, sides: 3, pos: [0, 0.44, 0], color: AL.leatherDark, mat: 'leather' },
];

export const glutrufer: ModelRecipe = {
  archetype: 'humanoid',
  proportions: { hipY: 0.84, hipW: 0.15, spineY: 0.97, chestY: 1.17, neckY: 1.4, headY: 1.45, headZ: 0.06, shoulderW: 0.31, shoulderY: 1.33, upperArm: 0.31, foreArm: 0.3, thigh: 0.39, shin: 0.36 },
  palette: AL_PALETTE,
  scale: 1.0,
  glow: 1.7,
  height: 1.95,
  shadowRadius: 0.68,
  anim: { set: 'al_trommler', walkSpeed: 1.1, runSpeed: 2.8, lean: 3, tempo: 0.95 },
  chains: [
    { name: 'tail_l', bone: 'hips', pos: [0.12, 0.0, -0.16], dir: [0.1, -1, -0.14], segments: 3, segLen: 0.17, stiffness: 44, damping: 7, sway: 3 },
    { name: 'tail_r', bone: 'hips', pos: [-0.12, 0.0, -0.16], dir: [-0.1, -1, -0.14], segments: 3, segLen: 0.17, stiffness: 44, damping: 7, sway: 3 },
  ],
  parts: [
    torso([[0, -0.13, 0, 0.18, 0.16], [0, 0.03, 0.02, 0.23, 0.21], [0, 0.18, 0.03, 0.22, 0.2], [0, 0.36, 0, 0.27, 0.19], [0, 0.55, 0.02, 0.13, 0.12]], ['hips', 'hips', 'spine', 'chest', 'chest'], { color: AL.leather, mat: 'leather', sides: 9 }),
    { shape: 'loft', bone: 'chest', path: [[0, -0.14, 0, 0.24, 0.19], [0, 0.06, 0.0, 0.285, 0.2], [0, 0.2, -0.01, 0.17, 0.14]], sides: 10, power: 2.5, capStart: 'none', color: AL.iron, mat: 'metal' },
    // the drum: a kettle as wide as he is, skin branded with tally strokes
    { shape: 'lathe', bone: 'spine', profile: [[0.12, -0.24], [0.3, -0.2], [0.365, -0.04], [0.36, 0.1], [0.35, 0.115]], sides: 16, subdiv: 0, pos: [0, -0.06, 0.42], rot: [34, 0, 0], color: 0x7b4a3a, mat: 'wood' },
    { shape: 'lathe', bone: 'spine', profile: [[0.345, 0.1], [0.33, 0.125], [0.0, 0.128]], sides: 16, pos: [0, -0.06, 0.42], rot: [34, 0, 0], color: 0x9c8e78, mat: 'skin' },
    { shape: 'torus', bone: 'spine', r: 0.358, tube: 0.026, segs: 16, sides: 3, pos: [0, 0.03, 0.482], rot: [34, 0, 0], color: AL.brass, mat: 'metal' },
    { shape: 'torus', bone: 'spine', r: 0.335, tube: 0.02, segs: 14, sides: 3, pos: [0, -0.17, 0.345], rot: [34, 0, 0], color: AL.iron, mat: 'metal' },
    ...[0, 1, 2, 3, 4, 5, 6, 7].map((i): PartDef => {
      const a = (i / 8) * 6.283;
      const c = Math.cos(34 / 57.3);
      const s = Math.sin(34 / 57.3);
      const at = (r: number, y: number, o: number): [number, number, number, number] => {
        const lx = Math.sin(a + o) * r;
        const lz = Math.cos(a + o) * r;
        return [lx, -0.06 + y * c - lz * s, 0.42 + y * s + lz * c, 0.01];
      };
      return { shape: 'loft', bone: 'spine', path: [at(0.375, 0.1, 0), at(0.36, -0.12, 0.38)], sides: 3, color: AL.ash, mat: 'leather' };
    }),
    // harness
    { shape: 'loft', bone: 'chest', path: [[0.24, 0.13, 0.08, 0.02, 0.04], [0.26, 0.0, 0.19, 0.02, 0.04], [0.27, -0.17, 0.32, 0.02, 0.035]], sides: 5, subdiv: 1, color: AL.leatherDark, mat: 'leather', mirror: true },
    band('hips', [0, 0.03, 0.02], 0.235, 0.215, 0.04, AL.leatherDark),
    tag('hips', [0.2, -0.04, 0.12], [0, 50, 0], 1.2),
    { ...tufts('hips', [0, 0.02, 0], 0.2, 0.18, [{ y: 0, n: 13, len: 0.34, droop: 76, w: 0.36 }], { color: AL.leatherDark, mat: 'leather', seed: 3 }), legs: 0.7 },
    // back rack with the ember basin
    ...[-1, 1].map((s): PartDef => ({ shape: 'loft', bone: 'chest', path: [[s * 0.15, -0.2, -0.2, 0.022], [s * 0.17, 0.16, -0.24, 0.024], [s * 0.2, 0.36, -0.28, 0.02]], sides: 5, color: AL.soot, mat: 'metal' })),
    { shape: 'loft', bone: 'chest', path: [[-0.17, 0.06, -0.23, 0.018], [0.17, 0.06, -0.23, 0.018]], sides: 5, color: AL.soot, mat: 'metal' },
    { shape: 'lathe', bone: 'chest', profile: [[0.06, 0.0], [0.2, 0.06], [0.29, 0.18], [0.31, 0.26], [0.27, 0.25]], sides: 16, subdiv: 0, lobes: 8, lobeDepth: 0.05, pos: [0, 0.3, -0.36], rot: [-6, 0, 0], color: AL.soot, mat: 'metal' },
    { shape: 'torus', bone: 'chest', r: 0.305, tube: 0.02, segs: 14, sides: 3, pos: [0, 0.555, -0.387], rot: [-6, 0, 0], color: AL.iron, mat: 'metal' },
    { shape: 'sphere', bone: 'chest', r: 0.25, detail: 1, squash: [1, 0.35, 1], noise: [0.05, 7, 5], smooth: 10, pos: [0, 0.54, -0.386], color: 'accent', emissive: 0.75 },
    ...[0, 1, 2, 3, 4, 5, 6].map((i): PartDef => ({ shape: 'sphere', bone: 'chest', r: 0.05 + (i % 3) * 0.012, detail: 0, pos: [Math.cos(i * 0.9) * (0.12 + (i % 2) * 0.05), 0.6, -0.386 + Math.sin(i * 0.9) * (0.12 + (i % 2) * 0.05)], rot: [i * 50, i * 31, 0], color: i % 3 ? AL.slagDark : AL.black, mat: 'stone' })),
    ...flames('chest', [0, 0.58, -0.386], 0.13, 0.42, 5, 1),
    ...[0, 1, 2].map((i): PartDef => tine('chest', [[Math.sin(i * 2.1 + 0.4) * 0.3, 0.55, -0.386 + Math.cos(i * 2.1 + 0.4) * 0.3], [Math.sin(i * 2.1 + 0.4) * 0.38, 0.68, -0.386 + Math.cos(i * 2.1 + 0.4) * 0.38], [Math.sin(i * 2.1 + 0.4) * 0.34, 0.8, -0.386 + Math.cos(i * 2.1 + 0.4) * 0.34]], 0.022, { color: AL.iron, mat: 'metal', sides: 4 })),
    // kettle hat over a cloth-wound face
    { shape: 'loft', bone: 'head', path: [[0, -0.1, 0.02, 0.085, 0.09], [0, 0.0, 0.02, 0.112, 0.125], [0, 0.1, 0.0, 0.105, 0.12]], sides: 8, color: AL.ashDark, mat: 'cloth' },
    ...[-0.07, -0.01].map((y): PartDef => ({ shape: 'torus', bone: 'head', r: 0.105, tube: 0.02, segs: 10, sides: 3, scale: [1, 1, 1.12], pos: [0, y, 0.022], rot: [8, 0, y * 90], color: AL.ash, mat: 'cloth' })),
    { shape: 'extrude', bone: 'head', outline: [[-0.075, -0.012], [0.075, -0.012], [0.07, 0.02], [-0.07, 0.02]], depth: 0.05, pos: [0, 0.045, 0.118], color: AL.black, mat: 'cloth', smooth: 0 },
    { shape: 'lathe', bone: 'head', profile: [[0.225, 0.045], [0.21, 0.07], [0.14, 0.09], [0.125, 0.15], [0.07, 0.2], [0, 0.215]], sides: 13, subdiv: 0, pos: [0, 0, 0.005], rot: [5, 0, -4], color: AL.iron, mat: 'metal' },
    ring('head', [0, 0.22, 0], [0, 0, 0], 0.028, { long: 1 }),
    lame('upperarm_L', [-0.02, 0.0, 0], [0.16, 0.14, 0.165], [0, 0, -14], AL.iron),
    arm(0.31, 0.3, [0.09, 0.09, 0.068, 0.082, 0.06], { color: AL.leather, mat: 'leather', sides: 7 }),
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.066, -0.27], [0.092, -0.1]], sides: 8, color: AL.leatherDark, mat: 'leather', mirror: true },
    { shape: 'rbox', bone: 'hand_L', size: [0.1, 0.12, 0.11], round: 0.55, segs: 0, pos: [0, -0.05, 0.01], color: AL.leatherDark, mat: 'leather', mirror: true },
    leg(0.39, 0.36, [0.125, 0.12, 0.085, 0.1, 0.072], { color: AL.leatherDark, mat: 'cloth', sides: 7 }),
    boot(0.32, 0.076, 0.12, { color: AL.soot, mat: 'leather', sides: 6 }),
    ...(['tail_l', 'tail_r'] as const).map((c): PartDef => ({ shape: 'ribbon', bone: '', chain: c, width: 0.2, width2: 0.24, cols: 4, folds: 1, foldDepth: 0.03, jag: 0.8, color: AL.leather, mat: 'leather' })),
  ],
  held: { grip: 'none', parts: [...inHand(mallet, 'R'), ...inHand(mallet, 'L')] },
  portrait: { yaw: 30, center: 0.62, zoom: 1.0 },
};
