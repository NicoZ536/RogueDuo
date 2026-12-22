/** vr_glockenlaeuter — bent double under the bell he has rung since the flood; one hand always at his ear. */
import { arm, boot, leg, tine, torso, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef, Proportions } from '../../types';
import { inHand } from '../../weapons';
import { barnacles, eye, ring, VM, VR_PALETTE } from './shared';

/** Handbell in weapon space: handle at the grip, mouth towards +Y; the clapper is the light. */
const bell: PartDef[] = [
  { shape: 'loft', bone: '', path: [[0, -0.12, 0, 0.03], [0, 0.0, 0, 0.034], [0, 0.12, 0, 0.03]], sides: 6, color: VM.bronzeDark, mat: 'wood' },
  ring('', [0, -0.13, 0], 0.045, 0.018, [90, 0, 0], VM.bronzeLight, 8),
  { shape: 'lathe', bone: '', profile: [[0.02, 0.1], [0.11, 0.13], [0.165, 0.21], [0.178, 0.34], [0.205, 0.46], [0.275, 0.56], [0.285, 0.59]], sides: 14, subdiv: 1, color: VM.bronze, mat: 'metal', gloss: 0.5 },
  // dark inside, so that the mouth reads as a hole
  { shape: 'lathe', bone: '', profile: [[0.27, 0.585], [0.2, 0.46], [0.15, 0.3], [0.02, 0.2]], sides: 10, color: VM.void, mat: 'metal' },
  ring('', [0, 0.585, 0], 0.278, 0.02, [0, 0, 0], VM.verdiLight, 13),
  ring('', [0, 0.42, 0], 0.196, 0.014, [0, 0, 0], VM.verdiLight, 13),
  ring('', [0, 0.22, 0], 0.172, 0.014, [0, 0, 0], VM.verdiLight, 13),
  { shape: 'loft', bone: '', path: [[0, 0.24, 0, 0.014], [0.03, 0.46, 0.01, 0.016]], sides: 4, subdiv: 0, color: VM.bronzeDark, mat: 'metal' },
  { shape: 'sphere', bone: '', r: 0.075, detail: 1, squash: [1, 1.2, 1], pos: [0.045, 0.56, 0.01], color: 'accent', emissive: 1 },
  // verdigris runs down from the crown
  ...[20, 100, 170, 250, 310].map((a, i): PartDef => ({ shape: 'loft', bone: '', path: [[Math.sin(a / 57.3) * 0.13, 0.15, Math.cos(a / 57.3) * 0.13, 0.04, 0.012], [Math.sin(a / 57.3) * 0.178, 0.25, Math.cos(a / 57.3) * 0.178, 0.03, 0.012], [Math.sin(a / 57.3) * 0.186, 0.34 + (i % 3) * 0.03, Math.cos(a / 57.3) * 0.186, 0.008, 0.006]], sides: 5, subdiv: 0, color: VM.verdi, mat: 'metal' })),
  ...barnacles('', [0, 0.5, 0], [0.24, 0.05, 0.24], 5, 3, [60, 220], [0, 10], 0.032),
];

export const RINGER: Proportions = { hipY: 0.84, hipW: 0.1, spineY: 0.95, chestY: 1.14, chestZ: 0.1, neckY: 1.32, headY: 1.35, headZ: 0.27, shoulderW: 0.23, shoulderY: 1.32, upperArm: 0.34, foreArm: 0.34, thigh: 0.4, shin: 0.36 };

export const glockenlaeuter: ModelRecipe = {
  archetype: 'humanoid',
  proportions: RINGER,
  palette: { ...VR_PALETTE, base: 0x857762, secondary: 0x574c44 },
  scale: 1.12,
  glow: 1.8,
  height: 1.7,
  shadowRadius: 0.6,
  anim: { set: 'vr_glocke', walkSpeed: 0.9, runSpeed: 3, lean: 4, tempo: 0.95 },
  chains: [
    { name: 'cowl', bone: 'chest', pos: [0, 0.18, -0.13], dir: [0, -1, -0.5], segments: 4, segLen: 0.26, stiffness: 34, damping: 7, drag: 1.1, sway: 2, hang: 0.7 },
    { name: 'sleeve_L', bone: 'forearm_L', pos: [0, -0.1, -0.04], dir: [0, -1, -0.2], segments: 2, segLen: 0.19, stiffness: 30, damping: 5, drag: 1.4, sway: 4, hang: 0.7 },
    { name: 'sleeve_R', bone: 'forearm_R', pos: [0, -0.1, -0.04], dir: [0, -1, -0.2], segments: 2, segLen: 0.19, stiffness: 30, damping: 5, drag: 1.4, sway: 4, hang: 0.7 },
  ],
  parts: [
    // a hump under heavy, wet cloth: the back is the highest point
    torso([[0, -0.3, -0.02, 0.19, 0.18], [0, -0.06, -0.01, 0.17, 0.16], [0, 0.14, 0.0, 0.17, 0.16], [0, 0.34, 0.03, 0.24, 0.22], [0, 0.48, 0.05, 0.22, 0.2], [0, 0.56, 0.12, 0.1, 0.1]], ['hips', 'hips', 'spine', 'chest', 'chest', 'chest'], { color: 'base', mat: 'cloth', sides: 9, subdiv: 1, power: 2.2 }),
    { shape: 'lathe', bone: 'hips', profile: [[0.36, -0.76], [0.3, -0.5], [0.22, -0.2], [0.17, 0.05]], sides: 24, subdiv: 0, lobes: 8, lobeDepth: 0.13, lobeFade: 0.9, lobeTwist: 14, squash: [1, 1.02], color: 'base' },
    tufts('hips', [0, -0.74, 0], 0.33, 0.33, [{ y: 0, n: 17, len: 0.18, droop: 74, w: 0.34 }], { color: VM.kelpDark, mat: 'cloth', seed: 3 }),
    { shape: 'ribbon', bone: '', chain: 'cowl', width: 0.5, width2: 0.72, cols: 9, folds: 3, foldDepth: 0.05, bow: 0.14, rows: 1, jag: 0.85, color: 'secondary' },
    // cape of the cowl, two layers, and the point of the hood falling forward
    { shape: 'shell', bone: 'chest', r: [0.32, 0.26, 0.3], az: [-180, 180], pol: [16, 88], thickness: 0.025, segs: [13, 2], flare: 0.1, pos: [0, 0.07, 0.02], rot: [16, 0, 0], color: 'secondary', mat: 'cloth' },
    { shape: 'loft', bone: 'head', path: [[0, 0.1, -0.22, 0.14, 0.12], [0, 0.11, -0.06, 0.165, 0.165], [0, 0.08, 0.08, 0.15, 0.165], [0, 0.05, 0.17, 0.12, 0.145]], side: [1, 0, 0], sides: 10, subdiv: 1, capEnd: 'none', color: 'base', mat: 'cloth', shade: 1.05 },
    { shape: 'loft', bone: 'head', path: [[0, 0.19, -0.1, 0.07, 0.05], [0.02, 0.26, -0.2, 0.05, 0.045], [0.05, 0.24, -0.32, 0.012]], sides: 6, subdiv: 1, color: 'base', mat: 'cloth' },
    { shape: 'loft', bone: 'head', path: [[0, 0.04, 0.0, 0.11, 0.12], [0, 0.03, 0.12, 0.1, 0.12]], side: [1, 0, 0], sides: 9, subdiv: 0, color: VM.void },
    // long chin and nose of a drowned man in the shadow of the hood
    { shape: 'loft', bone: 'head', path: [[0, 0.09, 0.12, 0.05, 0.03], [0, 0.0, 0.15, 0.045, 0.03], [0, -0.1, 0.15, 0.02, 0.018]], side: [1, 0, 0], sides: 6, subdiv: 0, color: 'skin', mat: 'skin', shade: 0.66 },
    eye('head', 0.042, 0.055, 0.17, 0.045),
    tufts('head', [0, -0.06, 0.13], 0.05, 0.03, [{ y: 0, n: 7, len: 0.3, droop: 80, w: 0.16 }], { color: VM.kelp, mat: 'foliage', seed: 6, arc: [-100, 100] }),
    // rope girdle with loose ends
    ring('hips', [0, 0.02, 0], 0.178, 0.028, [6, 0, 4], VM.shellMid, 12),
    tine('hips', [[0.08, 0.0, 0.18], [0.1, -0.2, 0.25], [0.09, -0.42, 0.28]], 0.026, { color: VM.shellMid, mat: 'cloth', sides: 5 }),
    ...barnacles('chest', [0, 0.07, 0.0], [0.31, 0.27, 0.3], 6, 12, [120, 240], [20, 60], 0.036),
    tufts('chest', [0.1, 0.27, -0.1], 0.08, 0.08, [{ y: 0, n: 7, len: 0.34, droop: 56, w: 0.18 }], { color: VM.kelp, mat: 'foliage', seed: 14 }),
    arm(0.34, 0.34, [0.09, 0.09, 0.07, 0.075, 0.05], { color: 'base', mat: 'cloth', sides: 6 }),
    { shape: 'ribbon', bone: '', chain: 'sleeve_L', width: 0.2, width2: 0.1, cols: 5, folds: 1.5, foldDepth: 0.03, jag: 0.8, color: 'base', shade: 0.86, mirror: true },
    { shape: 'rbox', bone: 'hand_L', size: [0.075, 0.12, 0.06], round: 0.7, segs: 0, pos: [0, -0.045, 0.01], color: 'skin', mat: 'skin', mirror: true },
    ...[-0.026, 0.004, 0.032].map((x): PartDef => tine('hand_L', [[x, -0.09, 0.01], [x * 1.3, -0.17, 0.02], [x * 1.2, -0.22, 0.0]], 0.017, { color: 'skin', mat: 'skin', sides: 4, subdiv: 0 })),
    leg(0.4, 0.36, [0.09, 0.085, 0.065, 0.075, 0.055], { color: 'secondary', mat: 'cloth', sides: 6 }),
    boot(0.3, 0.075, 0.1, { color: 'dark', mat: 'leather', sides: 6 }),
  ],
  held: { grip: 'onehand', set: 'vr_glocke', parts: inHand(bell, 'R', 1.12) },
  portrait: { yaw: -26, center: 0.6, zoom: 1.02 },
};
