/** al_funkenschleuderer — gaunt slinger: arms down to the knees, a smoking basket of coals at the hip. */
import { arm, boot, leg, tine, torso, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef } from '../../types';
import { AL, AL_PALETTE, band, flames, tag } from './shared';

/** Woven iron basket on the left hip, heaped with coals. */
const basket: PartDef[] = [
  { shape: 'lathe', bone: 'hips', profile: [[0.1, -0.14], [0.15, -0.02], [0.175, 0.12], [0.16, 0.125]], sides: 14, lobes: 7, lobeDepth: 0.1, pos: [0.235, -0.1, -0.02], rot: [0, 0, -8], color: AL.soot, mat: 'metal' },
  { shape: 'torus', bone: 'hips', r: 0.172, tube: 0.018, segs: 12, sides: 4, pos: [0.252, 0.018, -0.02], rot: [0, 0, -8], color: AL.iron, mat: 'metal' },
  { shape: 'torus', bone: 'hips', r: 0.15, tube: 0.012, segs: 12, sides: 3, pos: [0.234, -0.1, -0.02], rot: [0, 0, -8], color: AL.iron, mat: 'metal' },
  { shape: 'sphere', bone: 'hips', r: 0.145, detail: 1, squash: [1, 0.4, 1], noise: [0.04, 9, 3], smooth: 10, pos: [0.25, 0.0, -0.02], color: 'accent', emissive: 0.75 },
  ...[0, 1, 2, 3, 4, 5, 6].map((i): PartDef => ({ shape: 'sphere', bone: 'hips', r: 0.05 - (i % 3) * 0.008, detail: 0, pos: [0.252 + Math.cos(i * 0.9) * 0.115, 0.04, -0.02 + Math.sin(i * 0.9) * 0.115], rot: [i * 40, i * 70, 0], color: AL.black, mat: 'stone' })),
  ...flames('hips', [0.25, 0.03, -0.02], 0.085, 0.3, 4, 2),
];

export const funkenschleuderer: ModelRecipe = {
  archetype: 'humanoid',
  proportions: { hipY: 0.98, hipW: 0.095, spineY: 1.1, chestY: 1.32, neckY: 1.56, headY: 1.62, headZ: 0.05, shoulderW: 0.215, shoulderY: 1.49, upperArm: 0.4, foreArm: 0.42, thigh: 0.47, shin: 0.43 },
  palette: { ...AL_PALETTE, base: AL.leather, skin: 0x8b8178 },
  scale: 1.0,
  glow: 1.6,
  height: 1.9,
  shadowRadius: 0.46,
  anim: { set: 'al_schleuder', walkSpeed: 1.5, runSpeed: 3.8, lean: 7, idleScale: 1.2 },
  chains: [
    { name: 'sling', bone: 'hand_R', pos: [0, -0.08, 0.02], dir: [0, -1, 0.1], segments: 3, segLen: 0.15, stiffness: 20, damping: 4, drag: 1.6, sway: 4, hang: 0.7 },
    { name: 'knot', bone: 'head', pos: [0.02, 0.08, -0.13], dir: [0.1, -0.7, -0.6], segments: 3, segLen: 0.15, stiffness: 34, damping: 6, drag: 1.3, sway: 5 },
    { name: 'apron', bone: 'hips', pos: [-0.02, 0.02, 0.1], dir: [0, -1, 0.05], segments: 3, segLen: 0.17, stiffness: 50, damping: 8, sway: 2 },
  ],
  parts: [
    torso([[0, -0.1, 0, 0.1, 0.09], [0, 0.03, 0, 0.115, 0.1], [0, 0.17, 0.01, 0.1, 0.085], [0, 0.36, -0.01, 0.165, 0.125], [0, 0.54, 0.01, 0.07, 0.07]], ['hips', 'hips', 'spine', 'chest', 'chest'], { color: 'skin', mat: 'skin', sides: 8 }),
    // ribs show through the open jerkin
    ...[-0.1, -0.03, 0.04].map((y, i): PartDef => ({ shape: 'loft', bone: 'chest', path: [[0.02, y + 0.02, 0.135 - i * 0.004, 0.009], [0.09, y, 0.112, 0.012], [0.145, y + 0.035, 0.03, 0.008]], sides: 4, subdiv: 1, color: 'skin', shade: 1.12, mat: 'skin', mirror: true })),
    { shape: 'loft', bone: 'chest', path: [[0, -0.26, -0.03, 0.12, 0.09], [0, -0.05, -0.035, 0.17, 0.115], [0, 0.12, -0.03, 0.175, 0.115], [0, 0.2, -0.01, 0.1, 0.085]], sides: 9, subdiv: 0, capStart: 'none', color: AL.leather, mat: 'leather' },
    { shape: 'loft', bone: 'chest', path: [[0.17, 0.14, 0.04, 0.02, 0.035], [0.04, -0.02, 0.145, 0.018, 0.036], [-0.13, -0.26, 0.09, 0.018, 0.034]], sides: 5, subdiv: 1, color: AL.leatherDark, mat: 'leather' },
    band('hips', [0, 0.05, 0], 0.125, 0.11, 0.035, AL.leatherDark),
    ...basket,
    tag('hips', [-0.09, 0.0, 0.11], [-4, -14, 0], 0.9),
    { shape: 'ribbon', bone: '', chain: 'apron', width: 0.2, width2: 0.26, cols: 5, folds: 1.5, foldDepth: 0.025, jag: 0.8, color: AL.leatherDark, mat: 'leather' },
    { ...tufts('hips', [0, 0.02, 0], 0.12, 0.1, [{ y: 0, n: 9, len: 0.3, droop: 80, w: 0.34 }], { color: AL.leather, mat: 'cloth', seed: 7, arc: [70, 290] }), legs: 0.6 },
    // starved head under a soot headband; two dark hollows
    { shape: 'loft', bone: 'neck', path: [[0, -0.05, -0.02, 0.055], [0, 0.03, 0.02, 0.045], [0, 0.09, 0.05, 0.05]], sides: 6, color: 'skin', mat: 'skin' },
    { shape: 'loft', bone: 'head', path: [[0, -0.09, 0.05, 0.04, 0.045], [0, -0.035, 0.03, 0.068, 0.085], [0, 0.05, 0.0, 0.092, 0.112], [0, 0.13, -0.02, 0.078, 0.1], [0, 0.17, -0.03, 0.03, 0.04]], sides: 9, subdiv: 0, color: 'skin', mat: 'skin' },
    { shape: 'sphere', bone: 'head', r: 0.026, detail: 0, squash: [1.1, 0.8, 0.6], pos: [0.036, 0.025, 0.108], color: AL.black, mat: 'cloth', mirror: true },
    { shape: 'extrude', bone: 'head', outline: [[-0.035, 0], [0.035, 0.006], [0.02, 0.022], [-0.02, 0.02]], depth: 0.03, pos: [0, -0.052, 0.105], color: AL.black, mat: 'cloth', smooth: 0 },
    tine('head', [[0, 0.02, 0.1], [0, -0.005, 0.13], [0, -0.02, 0.115]], 0.016, { color: 'skin', mat: 'skin', sides: 4, subdiv: 0 }),
    band('head', [0, 0.085, -0.012], 0.095, 0.116, 0.022, AL.soot, { mat: 'cloth', rot: [-6, 0, 4] }),
    { shape: 'ribbon', bone: '', chain: 'knot', width: 0.055, width2: 0.09, cols: 3, jag: 0.7, color: AL.soot },
    // long arms wrapped at the wrists
    arm(0.4, 0.42, [0.05, 0.048, 0.036, 0.045, 0.034], { color: 'skin', mat: 'skin', sides: 6 }),
    ...[-0.24, -0.31, -0.37].map((y, i): PartDef => ({ shape: 'torus', bone: 'forearm_L', r: 0.042 - i * 0.003, tube: 0.016, segs: 8, sides: 3, pos: [0, y, 0], rot: [i * 7 - 6, 0, 6], color: AL.ashDark, mat: 'cloth', mirror: true })),
    lameShoulder(),
    { shape: 'rbox', bone: 'hand_L', size: [0.06, 0.1, 0.075], round: 0.6, segs: 0, pos: [0, -0.05, 0.01], color: 'skin', mat: 'skin', mirror: true },
    ...[-0.02, 0.0, 0.02].map((x): PartDef => tine('hand_L', [[x, -0.09, 0.025], [x * 1.4, -0.14, 0.035], [x * 1.4, -0.18, 0.015]], 0.012, { color: 'skin', mat: 'skin', sides: 4, subdiv: 0 })),
    leg(0.47, 0.43, [0.074, 0.07, 0.048, 0.058, 0.04], { color: AL.leatherDark, mat: 'cloth', sides: 6, fwd: 0.03 }),
    ...[-0.12, -0.21, -0.3].map((y, i): PartDef => ({ shape: 'torus', bone: 'shin_L', r: 0.054 - i * 0.004, tube: 0.017, segs: 8, sides: 3, pos: [0, y, -0.004], rot: [i * 6 - 5, 0, 8], color: AL.ashDark, mat: 'cloth', mirror: true })),
    boot(0.27, 0.05, 0.075, { color: AL.leatherDark, mat: 'leather', sides: 6 }),
    // the sling: two cords and a loaded pouch
    { shape: 'chain', bone: '', chain: 'sling', link: { shape: 'loft', bone: '', path: [[0.012, 0.01, 0, 0.007], [0.018, -0.15, 0, 0.007]], sides: 3, color: AL.leatherDark, mat: 'leather' } },
    { shape: 'chain', bone: '', chain: 'sling', link: { shape: 'loft', bone: '', path: [[-0.012, 0.01, 0, 0.007], [-0.018, -0.15, 0, 0.007]], sides: 3, color: AL.leatherDark, mat: 'leather' } },
    { shape: 'sphere', bone: 'sling_2', r: 0.062, detail: 0, squash: [1.1, 0.9, 1], pos: [0, -0.17, 0], color: 'accent', emissive: 0.75 },
    { shape: 'shell', bone: 'sling_2', r: [0.085, 0.075, 0.08], az: [0, 360], pol: [86, 150], thickness: 0.01, segs: [8, 2], pos: [0, -0.165, 0], color: AL.leather, mat: 'leather' },
  ],
  portrait: { yaw: -26, center: 0.66, zoom: 1.0 },
};

/** One scavenged pauldron on the throwing shoulder. */
function lameShoulder(): PartDef {
  return { shape: 'shell', bone: 'upperarm_R', r: [0.1, 0.1, 0.105], az: [160, 380], pol: [6, 86], thickness: 0.018, segs: [7, 2], pos: [0.01, -0.02, 0], rot: [0, 0, 16], color: AL.iron, mat: 'metal' };
}
