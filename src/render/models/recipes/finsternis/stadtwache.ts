/** fi_stadtwache — the hollow guard of Auren: bone-white harness, a comb like half a sun, a glaive twice his height. */
import { arm, boot, leg, torso, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef, Proportions } from '../../types';
import { inHand } from '../../weapons';
import { FI_PALETTE, FM, band, blackSun, lame } from './shared';

/** Glaive in weapon space, grip at the origin: 3.5 m, single edge towards +X, a black sun where the blade begins. */
export const glaive: PartDef[] = [
  { shape: 'loft', bone: '', path: [[0, -1.05, 0, 0.02], [0, -0.3, 0, 0.027], [0, 0.7, 0, 0.026], [0, 1.62, 0, 0.022]], sides: 6, color: FM.gold, mat: 'wood' },
  { shape: 'crystal', bone: '', r: 0.05, h: 0.22, sides: 5, pos: [0, -1.1, 0], color: FM.goldLight, mat: 'metal' },
  { shape: 'extrude', bone: '', outline: [[-0.045, 1.56], [0.07, 1.54], [0.15, 1.72], [0.19, 1.98], [0.16, 2.24], [0.02, 2.52], [-0.04, 2.2], [-0.05, 1.86]], depth: 0.034, bevel: 0.014, color: FM.bone, mat: 'metal', smooth: 0 },
  { shape: 'extrude', bone: '', outline: [[-0.03, 1.62], [-0.05, 1.86], [-0.2, 1.98], [-0.13, 1.8], [-0.1, 1.66]], depth: 0.03, bevel: 0.008, color: FM.goldLight, mat: 'metal', smooth: 0 },
  { shape: 'lathe', bone: '', profile: [[0.028, 1.36], [0.05, 1.42], [0.05, 1.54], [0.03, 1.6]], sides: 7, color: FM.goldLight, mat: 'metal' },
  tufts('', [0, 1.38, 0], 0.03, 0.03, [{ y: 0, n: 6, len: 0.28, droop: 80, w: 0.22 }], { color: 0x6b2c38, mat: 'cloth', seed: 6 }),
];

export const WATCH: Proportions = { hipY: 0.98, hipW: 0.12, spineY: 1.09, chestY: 1.3, neckY: 1.55, headY: 1.61, headZ: 0.015, shoulderW: 0.285, shoulderY: 1.48, upperArm: 0.31, foreArm: 0.3, thigh: 0.47, shin: 0.43 };

/** The comb: seven bone blades fanned like the rays of a sun that rises behind the head. */
const comb: PartDef[] = [-66, -44, -22, 0, 22, 44, 66].map((a, i): PartDef => {
  const l = [0.2, 0.27, 0.33, 0.37, 0.33, 0.27, 0.2][i] as number;
  const c = Math.cos((a * Math.PI) / 180);
  const s = Math.sin((a * Math.PI) / 180);
  const p = (d: number, w: number): [number, number] => [s * d + c * w, c * d - s * w];
  return { shape: 'extrude', bone: 'head', outline: [p(0.1, -0.026), p(0.1, 0.026), p(0.12 + l * 0.7, 0.034), p(0.12 + l, 0), p(0.12 + l * 0.7, -0.034)], depth: 0.026, pos: [0, 0.15, -0.05], rot: [-6, 0, 0], color: i === 3 ? FM.bone : i % 2 === 0 ? FM.boneMid : FM.bone, mat: 'bone', smooth: 0 };
});

export const stadtwache: ModelRecipe = {
  archetype: 'humanoid',
  proportions: WATCH,
  palette: FI_PALETTE,
  height: 2.05,
  scale: 0.98,
  glow: 1.8,
  shadowRadius: 0.55,
  anim: { set: 'fi_wache', walkSpeed: 1.4, runSpeed: 3.8, lean: 3, tempo: 0.96 },
  chains: [
    { name: 'cape', bone: 'chest', pos: [-0.1, 0.2, -0.16], dir: [0, -1, -0.16], segments: 4, segLen: 0.25, stiffness: 34, damping: 6, drag: 1.2, sway: 3.5, hang: 0.5 },
    { name: 'tabard', bone: 'hips', pos: [0, 0.02, 0.15], dir: [0, -1, 0.04], segments: 3, segLen: 0.2, stiffness: 44, damping: 7, drag: 0.8, sway: 2.5, hang: 0.7 },
  ],
  parts: [
    torso([[0, -0.14, 0, 0.14, 0.12], [0, 0.02, 0, 0.155, 0.13], [0, 0.18, 0, 0.13, 0.11], [0, 0.36, 0, 0.19, 0.14], [0, 0.55, 0, 0.1, 0.09]], ['hips', 'hips', 'spine', 'chest', 'chest'], { color: 'dark', mat: 'cloth', sides: 8 }),
    // cuirass carved from one blade bone: high waist, a keel, the blackened sun in the middle
    { shape: 'loft', bone: 'chest', path: [[0, -0.22, 0.0, 0.125, 0.115], [0, -0.1, 0.015, 0.185, 0.165], [0, 0.03, 0.02, 0.235, 0.185], [0, 0.13, 0.005, 0.24, 0.165], [0, 0.21, 0.0, 0.16, 0.125], [0, 0.26, 0.0, 0.11, 0.1]], sides: 10, subdiv: 0, power: 2.3, capStart: 'none', color: 'bone', mat: 'bone' },
    ...blackSun('chest', [0, 0.02, 0.2], 0.088, [-6, 0, 0], { rays: 8, ray: 0.05, rim: 0.013, segs: 12, rayColor: FM.gold }),
    { shape: 'lathe', bone: 'chest', profile: [[0.135, 0.17], [0.15, 0.25], [0.12, 0.33], [0.1, 0.34]], sides: 9, squash: [1, 0.92], color: FM.boneMid, mat: 'bone' },
    band('hips', [0, 0.05, 0], 0.16, 0.03, [0, 0, 0], FM.gold),
    // fauld of overlapping bone plates
    ...[0, 1].map((i): PartDef => ({ shape: 'lathe', bone: 'hips', profile: [[0.215 + i * 0.03, -0.1], [0.17 + i * 0.03, 0.03]], sides: 10, squash: [1, 0.86], pos: [0, 0.02 - i * 0.085, 0], color: i === 0 ? 'bone' : FM.boneMid, mat: 'bone', legs: i * 0.25 })),
    lame('upperarm_L', [-0.01, 0.02, 0], [0.19, 0.18, 0.18], [0, 0, -12]),
    lame('upperarm_L', [0.01, -0.07, 0], [0.16, 0.15, 0.155], [0, 0, -20], FM.boneMid),
    // closed helmet: nobody inside, one crimson line
    { shape: 'loft', bone: 'head', path: [[0, -0.1, 0.03, 0.075, 0.08], [0, -0.02, 0.025, 0.11, 0.135], [0, 0.1, 0.005, 0.132, 0.155], [0, 0.21, -0.01, 0.115, 0.135], [0, 0.29, -0.02, 0.05, 0.065]], sides: 9, subdiv: 0, capStart: 'flat', color: 'bone', mat: 'bone' },
    { shape: 'loft', bone: 'head', path: [[-0.11, 0.085, 0.09, 0.006, 0.01], [-0.06, 0.075, 0.142, 0.018, 0.018], [0, 0.066, 0.168, 0.012, 0.015], [0.06, 0.075, 0.142, 0.018, 0.018], [0.11, 0.085, 0.09, 0.006, 0.01]], sides: 4, subdiv: 0, color: 'accent', emissive: 1 },
    { shape: 'loft', bone: 'head', path: [[0, 0.27, 0.08, 0.014, 0.012], [0, 0.14, 0.158, 0.018, 0.014], [0, 0.03, 0.172, 0.022, 0.014], [0, -0.09, 0.115, 0.012, 0.01]], sides: 4, subdiv: 0, color: FM.goldLight, mat: 'metal' },
    ...comb,
    { shape: 'ribbon', bone: '', chain: 'tabard', width: 0.24, width2: 0.27, cols: 5, folds: 1, foldDepth: 0.025, bow: -0.03, jag: 0.5, color: 0x5d2a38 },
    { shape: 'ribbon', bone: '', chain: 'cape', width: 0.36, width2: 0.6, cols: 7, folds: 2.5, foldDepth: 0.05, bow: 0.08, jag: 0.7, color: 'base' },
    arm(0.31, 0.3, [0.075, 0.075, 0.056, 0.07, 0.05], { color: 'dark', mat: 'cloth', sides: 6 }),
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.052, -0.28], [0.062, -0.24], [0.088, -0.1], [0.066, -0.06]], sides: 7, color: 'bone', mat: 'bone', mirror: true },
    { shape: 'rbox', bone: 'hand_L', size: [0.09, 0.115, 0.1], round: 0.6, segs: 0, pos: [0, -0.045, 0.012], color: FM.leather, mat: 'leather', mirror: true },
    leg(0.47, 0.43, [0.1, 0.098, 0.072, 0.086, 0.056], { color: 'dark', mat: 'cloth', sides: 6, fwd: 0.02 }),
    { shape: 'loft', bone: 'shin_L', path: [[0, 0.1, 0.05, 0.05, 0.03], [0, 0.02, 0.09, 0.078, 0.045], [0, -0.14, 0.06, 0.07, 0.045], [0, -0.35, 0.04, 0.05, 0.035]], side: [1, 0, 0], sides: 6, subdiv: 0, color: 'bone', mat: 'bone', mirror: true },
    boot(0.32, 0.066, 0.1, { color: FM.boneMid, mat: 'bone', sides: 5 }),
    ...inHand(glaive, 'R', 1),
  ],
  portrait: { yaw: 24, center: 0.74, zoom: 0.98 },
};
