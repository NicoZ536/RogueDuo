/** vr_korallenkoloss — a hero's statue the reef has claimed: one arm, an open chest full of sunglass, coral for antlers. */
import { arm, boot, leg, torso, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef, Proportions, Vec3Tuple } from '../../types';
import { barnacles, coral, ring, VM, VR_PALETTE } from './shared';

export const COLOSSUS: Proportions = { hipY: 0.92, hipW: 0.15, spineY: 1.05, chestY: 1.3, chestZ: 0.02, neckY: 1.62, headY: 1.68, headZ: 0.05, shoulderW: 0.37, shoulderY: 1.54, upperArm: 0.42, foreArm: 0.42, thigh: 0.43, shin: 0.4 };

/** Muscle of cast bronze: a swelling plate on the body. */
const muscle = (bone: string, pos: Vec3Tuple, r: Vec3Tuple, rot: Vec3Tuple, mirror = true, color: number | 'base' = 'base'): PartDef => ({ shape: 'loft', bone, path: [[0, r[1], 0, r[0] * 0.3, r[2] * 0.3], [0, r[1] * 0.45, r[2] * 0.2, r[0] * 0.92, r[2] * 0.8], [0, -r[1] * 0.35, r[2] * 0.25, r[0], r[2]], [0, -r[1], 0, r[0] * 0.4, r[2] * 0.3]], sides: 7, subdiv: bone === 'spine' ? 0 : 1, pos, rot, color, mat: 'metal', gloss: 0.4, mirror });

export const korallenkoloss: ModelRecipe = {
  archetype: 'construct',
  proportions: COLOSSUS,
  palette: { ...VR_PALETTE, accent: VM.sunglass },
  scale: 1.0,
  glow: 1.5,
  height: 2.2,
  shadowRadius: 0.72,
  anim: { set: 'vr_koloss', walkSpeed: 0.9, runSpeed: 2.8, lean: 3, tempo: 0.82, idleScale: 0.7 },
  chains: [
    { name: 'wrap', bone: 'hips', pos: [0.06, 0.02, 0.17], dir: [0.05, -1, 0.05], segments: 3, segLen: 0.19, stiffness: 60, damping: 9, drag: 0.5, sway: 1, hang: 0.7 },
    { name: 'weed', bone: 'chest', pos: [0.1, 0.22, -0.2], dir: [0, -1, -0.28], segments: 4, segLen: 0.24, stiffness: 26, damping: 5, drag: 1.2, sway: 4, hang: 0.7 },
  ],
  parts: [
    // the hollow inside, lit by the core
    torso([[0, -0.12, 0, 0.17, 0.15], [0, 0.06, 0, 0.185, 0.155], [0, 0.22, 0.0, 0.18, 0.15], [0, 0.42, 0.0, 0.25, 0.16], [0, 0.62, -0.02, 0.28, 0.16], [0, 0.74, 0, 0.12, 0.11]], ['hips', 'hips', 'spine', 'chest', 'chest', 'chest'], { color: 'base', mat: 'metal', sides: 12, subdiv: 1, power: 2.2 }),
    // abdominal plates
    ...[0, 1].map((i): PartDef => muscle('spine', [0.062, 0.03 + i * 0.1, 0.135], [0.065, 0.055, 0.03], [0, 8, 0])),
    // breast: the right half still whole, the left torn open
    muscle('chest', [-0.135, 0.06, 0.14], [0.15, 0.12, 0.07], [0, -14, 8], false),
    { shape: 'extrude', bone: 'chest', outline: [[-0.02, -0.19], [0.09, -0.17], [0.17, -0.06], [0.15, 0.06], [0.19, 0.14], [0.07, 0.17], [-0.03, 0.12], [-0.06, 0.02], [-0.02, -0.06]], depth: 0.08, pos: [0.045, 0.0, 0.14], rot: [0, 12, 0], color: VM.void, smooth: 0 },
    { shape: 'crystal', bone: 'chest', r: 0.085, h: 0.24, sides: 6, pos: [0.115, 0.0, 0.17], rot: [8, 0, -14], color: 'accent', emissive: 1 },
    { shape: 'crystal', bone: 'chest', r: 0.045, h: 0.15, sides: 5, pos: [0.045, -0.08, 0.175], rot: [12, 0, 28], color: 'accent', emissive: 0.8 },
    { shape: 'crystal', bone: 'chest', r: 0.045, h: 0.14, sides: 5, pos: [0.19, 0.09, 0.15], rot: [0, 0, -40], color: 'accent', emissive: 0.8 },
    // bent lips of the tear
    ...([[-0.02, -0.17, -30, 0.13], [0.13, -0.18, 14, 0.12], [0.235, -0.04, 64, 0.13], [0.24, 0.13, 112, 0.12], [0.1, 0.185, 176, 0.12], [-0.035, 0.11, 230, 0.13]] as const).map(([x, y, a, l]): PartDef => ({ shape: 'extrude', bone: 'chest', outline: [[-0.06, 0], [0.06, 0], [0.02, l], [-0.03, l * 0.7]], depth: 0.022, pos: [x, y, 0.175], rot: [52, 0, a + 180], color: VM.verdiLight, mat: 'metal', smooth: 0 })),
    // deltoids and neck
    muscle('upperarm_R', [-0.03, 0.0, 0.0], [0.15, 0.16, 0.14], [0, 0, 14], false),
    muscle('chest', [0.32, 0.22, -0.02], [0.13, 0.12, 0.12], [0, 0, -20], false),
    { shape: 'loft', bone: 'neck', path: [[0, -0.06, -0.01, 0.13, 0.12], [0, 0.03, 0.0, 0.095, 0.095], [0, 0.1, 0.02, 0.09, 0.095]], sides: 9, subdiv: 0, color: 'base', mat: 'metal' },
    // head of a hero: straight nose, curls, blind eyes
    { shape: 'loft', bone: 'head', path: [[0, -0.08, 0.055, 0.045, 0.05], [0, -0.02, 0.035, 0.085, 0.09], [0, 0.07, 0.02, 0.1, 0.115], [0, 0.16, 0.0, 0.095, 0.11], [0, 0.21, -0.01, 0.05, 0.06]], sides: 10, subdiv: 1, color: 'base', mat: 'metal', gloss: 0.4 },
    { shape: 'loft', bone: 'head', path: [[0, 0.115, 0.11, 0.02, 0.016], [0, 0.05, 0.155, 0.022, 0.018], [0, 0.03, 0.14, 0.026, 0.016]], sides: 5, subdiv: 0, color: VM.verdiLight, mat: 'metal' },
    { shape: 'loft', bone: 'head', path: [[-0.09, 0.09, 0.09, 0.012], [-0.045, 0.1, 0.12, 0.02, 0.018], [0, 0.092, 0.128, 0.014], [0.045, 0.1, 0.12, 0.02, 0.018], [0.09, 0.09, 0.09, 0.012]], sides: 5, subdiv: 0, color: 'base', mat: 'metal' },
    { shape: 'extrude', bone: 'head', outline: [[0.018, -0.012], [0.068, -0.01], [0.062, 0.018], [0.022, 0.016]], depth: 0.03, pos: [0, 0.064, 0.105], rot: [0, 14, 0], color: VM.void, smooth: 0, mirror: true },
    tufts('head', [0, 0.12, -0.02], 0.09, 0.1, [{ y: 0, n: 12, len: 0.11, droop: 52, w: 0.5 }, { y: 0.055, k: 0.86, n: 10, len: 0.11, droop: 38, w: 0.5 }, { y: 0.095, k: 0.5, n: 7, len: 0.12, droop: 22, w: 0.5 }], { color: VM.bronze, mat: 'metal', seed: 5, vary: 0.2 }),
    // antlers of coral: heavy on the left, over the missing arm
    ...coral('head', [0.07, 0.17, -0.03], 0.5, [0.42, -0.22], 2, { r: 0.05, twigs: 3 }),
    ...coral('head', [-0.07, 0.17, -0.03], 0.36, [-0.5, -0.2], 5, { r: 0.045, twigs: 3, color: VM.coralLight }),
    ...coral('chest', [0.27, 0.28, -0.08], 0.52, [0.4, -0.3], 8, { r: 0.065, twigs: 3 }),
    ...coral('chest', [0.12, 0.3, -0.13], 0.34, [0.0, -0.5], 13, { r: 0.045, twigs: 2, color: VM.coralLight }),
    // the stump: torn bronze, coral growing out of it like a hand that never closed
    { shape: 'loft', bone: 'upperarm_L', path: [[0.0, 0.06, 0, 0.12, 0.12], [0.02, -0.08, 0, 0.115, 0.115], [0.03, -0.2, 0, 0.1, 0.1]], sides: 7, subdiv: 0, capEnd: 'flat', color: 'base', mat: 'metal', noise: [0.02, 9, 4] },
    ...[0, 72, 144, 216, 288].map((a, i): PartDef => ({ shape: 'extrude', bone: 'upperarm_L', outline: [[-0.055, 0.02], [0.055, 0.02], [0.02, -0.1 - (i % 2) * 0.06], [-0.02, -0.07]].reverse() as [number, number][], depth: 0.024, pos: [0.03 + Math.sin(a / 57.3) * 0.095, -0.2, Math.cos(a / 57.3) * 0.095], rot: [0, a, 0], color: VM.verdiLight, mat: 'metal', smooth: 0 })),
    ...coral('upperarm_L', [0.05, -0.12, 0.02], 0.34, [0.9, 0.4], 21, { r: 0.06, twigs: 3 }),
    ...coral('upperarm_L', [0.02, -0.1, -0.05], 0.26, [0.7, -0.7], 25, { r: 0.045, twigs: 2, color: VM.coralLight }),
    // right arm: human down to the elbow, then an encrusted club of a fist
    { ...arm(0.42, 0.3, [0.13, 0.135, 0.1, 0.15, 0.15], { color: 'base', mat: 'metal', sides: 10, subdiv: 0 }), mirror: false, bone: 'upperarm_R', ...right(0.42, 0.3, [0.13, 0.135, 0.1, 0.15, 0.15]) } as PartDef,
    { shape: 'loft', bone: 'forearm_R', path: [[0, -0.1, 0, 0.13, 0.13], [0.0, -0.24, 0.0, 0.19, 0.19], [0, -0.42, 0.01, 0.235, 0.235], [0, -0.58, 0.02, 0.22, 0.23], [0, -0.68, 0.02, 0.13, 0.15]], sides: 9, subdiv: 1, power: 2.6, noise: [0.03, 7, 6], color: VM.bronze, mat: 'metal' },
    // fingers closed over the knuckles
    ...[-0.13, -0.045, 0.045, 0.13].map((x): PartDef => ({ shape: 'loft', bone: 'forearm_R', path: [[x, -0.46, 0.19, 0.045], [x * 1.02, -0.58, 0.235, 0.058], [x, -0.68, 0.17, 0.058], [x, -0.69, 0.05, 0.045]], sides: 5, subdiv: 0, color: VM.bronzeLight, mat: 'metal' })),
    ...coral('forearm_R', [-0.17, -0.32, -0.02], 0.3, [-0.8, -0.1], 31, { r: 0.05, twigs: 2 }),
    ...coral('forearm_R', [-0.06, -0.3, -0.17], 0.26, [-0.2, -0.9], 35, { r: 0.045, twigs: 2, color: VM.coralLight }),
    ...barnacles('forearm_R', [0, -0.42, 0.01], [0.235, 0.2, 0.235], 8, 9, [150, 340], [-30, 40], 0.05),
    ...barnacles('chest', [0, 0.06, -0.01], [0.28, 0.24, 0.17], 7, 14, [110, 250], [-30, 40], 0.042),
    // drapery of cast bronze around the hips, weed over the back
    { shape: 'lathe', bone: 'hips', profile: [[0.3, -0.3], [0.26, -0.14], [0.2, 0.04], [0.19, 0.08]], sides: 24, subdiv: 0, lobes: 8, lobeDepth: 0.12, lobeFade: 0.7, lobeTwist: 34, squash: [1, 0.86], color: VM.bronze, mat: 'metal' },
    { shape: 'ribbon', bone: '', chain: 'wrap', width: 0.2, width2: 0.15, cols: 6, folds: 2, foldDepth: 0.035, bow: -0.03, jag: 0.6, color: VM.bronze, mat: 'metal' },
    ring('hips', [0, 0.08, 0], 0.19, 0.03, [6, 0, 8], VM.verdiLight, 14),
    { shape: 'ribbon', bone: '', chain: 'weed', width: 0.3, width2: 0.12, cols: 7, folds: 2.5, foldDepth: 0.05, jag: 1, color: VM.kelp, mat: 'foliage' },
    // legs of a wrestler
    leg(0.43, 0.4, [0.14, 0.135, 0.092, 0.115, 0.075], { color: 'base', mat: 'metal', sides: 9, subdiv: 0, fwd: 0.03 }),
    { shape: 'loft', bone: 'shin_L', path: [[0, 0.08, 0.05, 0.06, 0.04], [0, 0.0, 0.085, 0.09, 0.05], [0, -0.16, 0.05, 0.085, 0.045], [0, -0.33, 0.035, 0.06, 0.035]], side: [1, 0, 0], sides: 7, subdiv: 0, color: VM.bronzeLight, mat: 'metal', mirror: true },
    boot(0.36, 0.09, 0.12, { color: 'base', mat: 'metal', sides: 7 }),
    ...barnacles('shin_R', [0, -0.18, 0.0], [0.11, 0.2, 0.11], 5, 19, [180, 360], [-40, 40], 0.036),
    ...coral('thigh_L', [0.13, -0.16, -0.03], 0.22, [0.8, -0.2], 41, { r: 0.04, twigs: 2 }),
  ],
  portrait: { yaw: -22, center: 0.68, zoom: 0.98 },
};

/** The arm helper builds the left limb; this is the same limb bound to the right side only. */
function right(upper: number, fore: number, r: [number, number, number, number, number]): Partial<PartDef> {
  return {
    path: [[0.0, 0.05, 0, r[0] * 0.8, r[0] * 0.85], [-0.01, -upper * 0.36, 0, r[1], r[1]], [0, -upper * 0.96, 0, r[2], r[2]], [0, -upper - fore * 0.4, 0, r[3], r[3]], [0, -upper - fore, 0, r[4], r[4]]],
    bones: ['upperarm_R', 'upperarm_R', 'forearm_R', 'forearm_R', 'forearm_R'],
  } as Partial<PartDef>;
}
