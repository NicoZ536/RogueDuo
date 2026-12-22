/** vw_glasschuetze — a long coat and a longer staff: the fist-sized lens in its hoop is the highest point of the figure. */
import { arm, boot, leg, torso, tufts } from '../../anatomy';
import { radial } from '../../compose';
import type { ModelRecipe, PartDef, Proportions } from '../../types';
import { inHand } from '../../weapons';
import { ring, slit, VW_PALETTE, WM } from './shared';

export const ARCHER: Proportions = { hipY: 0.98, hipW: 0.1, spineY: 1.1, chestY: 1.3, neckY: 1.55, headY: 1.61, headZ: 0.02, shoulderW: 0.2, shoulderY: 1.48, upperArm: 0.3, foreArm: 0.3, thigh: 0.47, shin: 0.43 };

/** Lens staff, 2.5 m: dark wood, brass fork, a ring that carries the glass. */
export const lensStaff: PartDef[] = [
  { shape: 'loft', bone: '', path: [[0, -1.05, 0, 0.022], [0, -0.4, 0.008, 0.026], [0, 0.4, -0.006, 0.025], [0, 1.02, 0, 0.022]], sides: 6, color: WM.stoneDark, mat: 'wood' },
  { shape: 'cone', bone: '', r: 0.034, h: 0.14, sides: 6, pos: [0, -1.04, 0], rot: [180, 0, 0], color: WM.brass, mat: 'metal' },
  ...[-0.2, 0.2, 0.86].map((y): PartDef => ({ shape: 'torus', bone: '', r: 0.032, tube: 0.012, segs: 7, sides: 3, pos: [0, y, 0], color: WM.gold, mat: 'metal' })),
  { shape: 'loft', bone: '', path: [[0, 1.0, 0, 0.03], [0.1, 1.06, 0, 0.024], [0.27, 1.2, 0, 0.022], [0.3, 1.42, 0, 0.018]], sides: 5, subdiv: 0, color: WM.brass, mat: 'metal' },
  { shape: 'loft', bone: '', path: [[0, 1.0, 0, 0.03], [-0.1, 1.06, 0, 0.024], [-0.27, 1.2, 0, 0.022], [-0.3, 1.42, 0, 0.018]], sides: 5, subdiv: 0, color: WM.brass, mat: 'metal' },
  { shape: 'torus', bone: '', r: 0.25, tube: 0.03, segs: 14, sides: 3, pos: [0, 1.4, 0], rot: [90, 0, 0], color: WM.brassLight, mat: 'metal' },
  { shape: 'sphere', bone: '', r: 0.235, detail: 1, squash: [1, 1, 0.26], pos: [0, 1.4, 0], color: WM.glass, mat: 'crystal', gloss: 1 },
  { shape: 'torus', bone: '', r: 0.15, tube: 0.012, segs: 13, sides: 3, pos: [0, 1.4, 0.055], rot: [90, 0, 0], color: 'accent', emissive: 1 },
  { shape: 'sphere', bone: '', r: 0.07, detail: 1, squash: [1, 1, 0.5], pos: [0, 1.4, 0.055], color: 'accent', emissive: 1 },
  { shape: 'torus', bone: '', r: 0.15, tube: 0.012, segs: 13, sides: 3, pos: [0, 1.4, -0.055], rot: [90, 0, 0], color: 'accent', emissive: 0.8 },
];

export const glasschuetze: ModelRecipe = {
  archetype: 'humanoid',
  proportions: ARCHER,
  palette: { ...VW_PALETTE },
  scale: 1.0,
  glow: 1.7,
  height: 1.95,
  shadowRadius: 0.5,
  anim: { set: 'vw_schuetze', walkSpeed: 1.3, runSpeed: 3.6, lean: 3 },
  chains: [
    { name: 'coat', bone: 'hips', pos: [0, 0.06, -0.1], dir: [0, -1, -0.12], segments: 4, segLen: 0.21, stiffness: 40, damping: 7, drag: 1, sway: 3, hang: 0.7 },
    { name: 'scarf', bone: 'chest', pos: [0.08, 0.22, -0.1], dir: [0.3, -0.6, -1], segments: 4, segLen: 0.18, stiffness: 22, damping: 5, drag: 1.5, sway: 7 },
  ],
  parts: [
    torso([[0, -0.12, 0, 0.13, 0.11], [0, 0.04, 0, 0.145, 0.115], [0, 0.2, 0, 0.125, 0.1], [0, 0.38, 0, 0.17, 0.125], [0, 0.5, 0, 0.14, 0.1], [0, 0.58, 0, 0.07, 0.07]], ['hips', 'hips', 'spine', 'chest', 'chest', 'chest'], { color: WM.linenDark, mat: 'cloth', sides: 10 }),
    // coat: tight above, a narrow bell below, open in front
    { shape: 'shell', bone: 'hips', r: [0.36, 0.94, 0.31], az: [24, 336], pol: [92, 146], thickness: 0.02, segs: [12, 4], pos: [0, 0.12, -0.01], color: WM.linenDark, mat: 'cloth', legs: 0.9 },
    { shape: 'ribbon', bone: '', chain: 'coat', width: 0.34, width2: 0.62, cols: 9, folds: 3, foldDepth: 0.045, bow: 0.1, jag: 0.7, color: WM.linenDark, shade: 0.86 },
    // placket with brass studs, crossed strap with spare glasses
    { shape: 'box', bone: 'chest', size: [0.055, 0.42, 0.03], pos: [0.02, -0.02, 0.125], rot: [4, 0, 0], color: WM.ink, mat: 'leather' },
    ...[-0.16, -0.04, 0.08].map((y): PartDef => ({ shape: 'sphere', bone: 'chest', r: 0.018, detail: 1, pos: [0.02, y, 0.145], color: WM.gold, mat: 'metal' })),
    { shape: 'loft', bone: 'chest', path: [[0.16, 0.2, 0.04, 0.03, 0.014], [0.05, 0.06, 0.145, 0.032, 0.014], [-0.1, -0.14, 0.12, 0.03, 0.014], [-0.15, -0.24, 0.02, 0.03, 0.014]], sides: 5, subdiv: 0, color: WM.leather, mat: 'leather' },
    ...[[0.085, 0.1, 0.13], [-0.02, -0.03, 0.15], [-0.11, -0.16, 0.115]].map(([x, y, z], i): PartDef => ({ shape: 'cyl', bone: 'chest', r: 0.036, h: 0.024, sides: 7, pos: [x as number, y as number, z as number], rot: [80, 0, -20], color: i === 1 ? 'accent' : WM.glass, emissive: i === 1 ? 0.7 : undefined, mat: 'crystal', gloss: 1 })),
    ring('hips', [0, 0.06, 0], 0.15, 0.024, [0, 0, 0], WM.leather),
    // high collar and flat cap with a neck cloth: a surveyor, not a soldier
    { shape: 'lathe', bone: 'neck', profile: [[0.12, -0.08], [0.13, 0.0], [0.16, 0.07]], sides: 10, color: WM.linen, mat: 'cloth' },
    { shape: 'loft', bone: 'head', path: [[0, -0.07, 0.0, 0.07], [0, 0.03, 0.02, 0.1, 0.11], [0, 0.13, 0.01, 0.105, 0.115], [0, 0.2, 0, 0.08, 0.09]], sides: 9, color: WM.void, mat: 'cloth' },
    { shape: 'loft', bone: 'head', path: [[0, -0.05, 0.07, 0.07, 0.05], [0, 0.0, 0.11, 0.09, 0.05], [0, 0.045, 0.115, 0.085, 0.045]], side: [1, 0, 0], sides: 7, color: WM.linen, mat: 'cloth' },
    { shape: 'shell', bone: 'head', r: [0.13, 0.2, 0.145], az: [70, 290], pol: [40, 150], thickness: 0.016, segs: [8, 3], pos: [0, 0.07, -0.01], color: WM.linen, mat: 'cloth' },
    { shape: 'lathe', bone: 'head', profile: [[0.27, 0.15], [0.275, 0.165], [0.15, 0.2], [0.14, 0.25], [0.06, 0.28], [0, 0.285]], sides: 14, squash: [1, 1.05], rot: [5, 0, -4], color: WM.linenLight, mat: 'cloth' },
    { shape: 'torus', bone: 'head', r: 0.148, tube: 0.016, segs: 12, sides: 3, pos: [0, 0.205, 0.015], rot: [5, 0, -4], color: WM.gold, mat: 'metal' },
    slit(0.08, 0.085, 0.13, 0.014),
    { shape: 'ribbon', bone: '', chain: 'scarf', width: 0.12, width2: 0.2, cols: 5, folds: 1.4, foldDepth: 0.03, jag: 0.9, color: WM.cloth },
    { shape: 'torus', bone: 'chest', r: 0.13, tube: 0.045, segs: 11, sides: 4, pos: [0, 0.24, 0.01], rot: [8, 0, 0], color: WM.cloth, mat: 'cloth' },
    arm(0.3, 0.3, [0.07, 0.072, 0.056, 0.07, 0.056], { color: WM.linenDark, mat: 'cloth', sides: 7 }),
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.09, -0.3], [0.082, -0.26], [0.062, -0.16]], sides: 9, color: WM.linen, mat: 'cloth', mirror: true },
    { shape: 'rbox', bone: 'hand_L', size: [0.07, 0.1, 0.085], round: 0.6, segs: 0, pos: [0, -0.045, 0.01], color: WM.leather, mat: 'leather', mirror: true },
    ...radial({ shape: 'box', bone: 'upperarm_R', size: [0.05, 0.1, 0.02], color: WM.brass, mat: 'metal' } as PartDef, 3, 0.075, { y: -0.06, startDeg: 200, arcDeg: 120 }),
    leg(0.47, 0.43, [0.09, 0.09, 0.066, 0.075, 0.05], { color: 'dark', mat: 'cloth', sides: 7 }),
    boot(0.28, 0.06, 0.09, { color: WM.leather, mat: 'leather', sides: 6 }),
    tufts('hips', [0, -0.02, 0], 0.16, 0.13, [{ y: 0, n: 9, len: 0.18, droop: 70, w: 0.4 }], { color: WM.leather, mat: 'leather', seed: 3, arc: [60, 300] }),
  ],
  held: { grip: 'staff', set: 'vw_schuetze', parts: inHand(lensStaff, 'R', 1) },
  portrait: { yaw: 22, center: 0.72, zoom: 1.0 },
};
