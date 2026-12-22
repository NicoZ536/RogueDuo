/** Bodies that only exist inside a boss fight: the fallen lantern core, the shadow of the partner, the chain anchor as a target. */
import { arm, boot, leg, tine, torso } from '../../anatomy';
import type { ModelRecipe, PartDef, Proportions } from '../../types';
import { inHand } from '../../weapons';
import { FI_PALETTE, FM, band, blackSun, claws, ribs } from './shared';

/** A lantern of Auren on the ground, still held by the hand that would not let go of it. */
export const laternenkern: ModelRecipe = {
  archetype: 'floater',
  proportions: { hipY: 0.55, chestY: 0.7, neckY: 1.1, headY: 1.2, tailSeg: 0.1 },
  palette: { ...FI_PALETTE, accent: FM.corona },
  height: 1.7,
  scale: 1,
  glow: 2.2,
  shadowRadius: 1.0,
  anim: { set: 'fi_kern', hover: 0, bob: 0, tempo: 0.6 },
  parts: [
    { shape: 'sphere', bone: 'chest', r: 0.42, detail: 1, pos: [0, 0.14, 0], color: 'accent', emissive: 1 },
    { shape: 'lathe', bone: 'root', profile: [[0.62, 0], [0.56, 0.16], [0.4, 0.26], [0.44, 0.36], [0, 0.4]], sides: 10, color: FM.gold, mat: 'metal' },
    ...[0, 60, 120, 180, 240, 300].map((d): PartDef => {
      const a = ((d + 30) * Math.PI) / 180;
      return { shape: 'loft', bone: 'root', path: [[Math.sin(a) * 0.42, 0.34, Math.cos(a) * 0.42, 0.034], [Math.sin(a) * 0.52, 0.84, Math.cos(a) * 0.52, 0.03], [Math.sin(a) * 0.28, 1.36, Math.cos(a) * 0.28, 0.034]], sides: 4, subdiv: 1, color: FM.goldLight, mat: 'metal' };
    }),
    { shape: 'lathe', bone: 'root', profile: [[0.42, 1.32], [0.36, 1.42], [0.14, 1.56], [0.05, 1.6], [0, 1.74]], sides: 10, color: FM.gold, mat: 'metal' },
    ...[30, 78, 126, 200].map((d): PartDef => {
      const a = (d * Math.PI) / 180;
      const s = Math.sin(a);
      const c = Math.cos(a);
      return { shape: 'loft', bone: 'root', path: [[s * 1.15, 0.02, c * 1.15, 0.12], [s * 0.98, 0.42, c * 0.98, 0.1], [s * 0.66, 0.92, c * 0.66, 0.085], [s * 0.42, 1.14, c * 0.42, 0.03]], sides: 5, subdiv: 1, color: 'bone', mat: 'bone' };
    }),
    { shape: 'torus', bone: 'chest', r: 0.6, tube: 0.02, segs: 24, sides: 3, pos: [0, 0.14, 0], rot: [14, 0, 6], color: 'accent', emissive: 0.8 },
  ],
};

export const ECHO: Proportions = { hipY: 0.92, hipW: 0.11, spineY: 1.03, chestY: 1.24, neckY: 1.47, headY: 1.53, headZ: 0.01, shoulderW: 0.24, shoulderY: 1.41, upperArm: 0.3, foreArm: 0.28, thigh: 0.44, shin: 0.4 };
/** False echo: the stance of a companion cut out of the night. A hero's outline, no face, the ribs show through. */
export const partnerschatten: ModelRecipe = {
  archetype: 'humanoid',
  proportions: ECHO,
  palette: { ...FI_PALETTE, base: 0x2f2640, secondary: 0x43365a, dark: 0x221b30 },
  height: 1.88,
  scale: 1,
  glow: 1.9,
  shadowRadius: 0.5,
  anim: { set: 'fi_echo', walkSpeed: 1.9, runSpeed: 5.4, lean: 6 },
  chains: [
    { name: 'cloak', bone: 'chest', pos: [0, 0.16, -0.16], dir: [0, -1, -0.3], segments: 5, segLen: 0.25, stiffness: 16, damping: 4, drag: 1.4, sway: 9, hang: 0.4 },
    { name: 'scarf', bone: 'neck', pos: [0.06, 0.0, -0.08], dir: [0.4, -0.2, -1], segments: 4, segLen: 0.19, stiffness: 12, damping: 3.4, drag: 1.7, sway: 12 },
  ],
  parts: [
    torso([[0, -0.08, 0, 0.13, 0.11], [0, 0.1, 0.0, 0.12, 0.1], [0, 0.32, 0.01, 0.185, 0.13], [0, 0.45, 0.0, 0.17, 0.11], [0, 0.54, 0, 0.06, 0.06]], ['hips', 'hips', 'spine', 'chest', 'chest'], { color: 'base', mat: 'leather', sides: 9 }),
    ...ribs('chest', 3, 0.1, 0.085, 0.17, 0.14, 0.013, { gap: 0.3, color: 'accent' }).map((p): PartDef => ({ ...p, emissive: 0.75 }) as PartDef),
    { shape: 'loft', bone: 'head', path: [[0, -0.09, 0.01, 0.06, 0.06], [0, 0.0, 0.01, 0.1, 0.105], [0, 0.12, 0, 0.115, 0.12], [0, 0.22, -0.02, 0.07, 0.08]], sides: 8, subdiv: 1, color: 'dark', mat: 'cloth' },
    // the face is a gap
    { shape: 'loft', bone: 'head', path: [[0, 0.13, 0.115, 0.05, 0.01], [0, 0.05, 0.13, 0.034, 0.01], [0, -0.07, 0.09, 0.006, 0.006]], sides: 4, subdiv: 0, color: 'accent', emissive: 1 },
    ...[-1, 1].map((s): PartDef => tine('head', [[s * 0.08, 0.16, -0.02], [s * 0.16, 0.24, -0.1], [s * 0.15, 0.36, -0.22]], 0.032, { color: 'secondary', mat: 'cloth', sides: 4 })),
    { shape: 'shell', bone: 'upperarm_L', r: [0.13, 0.12, 0.13], az: [-20, 200], pol: [8, 90], thickness: 0.02, segs: [6, 1], pos: [0.03, 0.0, 0], rot: [0, 0, -14], color: 'secondary', mat: 'metal', mirror: true },
    { shape: 'ribbon', bone: '', chain: 'cloak', width: 0.42, width2: 0.72, cols: 7, folds: 2.5, foldDepth: 0.06, bow: 0.1, jag: 1, color: 'secondary' },
    { shape: 'ribbon', bone: '', chain: 'scarf', width: 0.12, width2: 0.06, cols: 2, folds: 0.6, foldDepth: 0.02, jag: 0.8, color: 'accent', emissive: 0.5 },
    band('hips', [0, 0.05, 0], 0.13, 0.02, [0, 0, 0], FM.goldDark, 10),
    arm(0.3, 0.28, [0.07, 0.066, 0.046, 0.055, 0.04], { color: 'base', mat: 'leather', sides: 6 }),
    ...claws('hand_L', [0, 0.02, 0], 4, 0.16, 0.022, 0.09, { color: 'secondary', curl: 0.4 }),
    { shape: 'rbox', bone: 'hand_R', segs: 0, size: [0.08, 0.12, 0.09], round: 0.5, pos: [0, -0.06, 0.02], color: 'secondary', mat: 'leather' },
    leg(0.44, 0.4, [0.095, 0.085, 0.055, 0.065, 0.042], { color: 'dark', mat: 'cloth', sides: 6, fwd: 0.02 }),
    boot(0.28, 0.076, 0.18, { color: 'base', mat: 'leather', sides: 6 }),
    ...inHand([
      { shape: 'loft', bone: '', path: [[0, -0.18, 0, 0.022], [0, 0.12, 0, 0.022]], sides: 5, subdiv: 0, color: 'secondary', mat: 'leather' },
      { shape: 'rbox', bone: '', segs: 0, size: [0.26, 0.04, 0.05], pos: [0, 0.13, 0], round: 0.4, color: FM.goldDark, mat: 'metal' },
      { shape: 'extrude', bone: '', outline: [[-0.05, 0.15], [0.05, 0.15], [0.062, 0.8], [0, 1.02], [-0.045, 0.78]], depth: 0.022, color: 0x3b3050, mat: 'metal', smooth: 0 },
      { shape: 'loft', bone: '', path: [[0.055, 0.16, 0, 0.012], [0.064, 0.8, 0, 0.012], [0, 1.03, 0, 0.004]], sides: 4, subdiv: 0, color: 'accent', emissive: 0.9 },
    ], 'R', 1),
  ],
};

/** The iron eye of an anchor: the ring one strikes at, everything else is the prop underneath. */
export const kettenanker: ModelRecipe = {
  archetype: 'floater',
  proportions: { hipY: 1.3, chestY: 1.5, neckY: 1.9, headY: 2, tailSeg: 0.1 },
  palette: FI_PALETTE,
  height: 2.2,
  scale: 1,
  glow: 1.8,
  shadowRadius: 0.9,
  anim: { set: 'fi_kern', hover: 0, bob: 0, tempo: 0.7 },
  parts: [
    { shape: 'torus', bone: 'chest', r: 0.36, tube: 0.085, segs: 14, sides: 5, pos: [0, 0.05, 0.34], rot: [66, 0, 0], color: 0x5a5262, mat: 'metal' },
    { shape: 'torus', bone: 'chest', r: 0.36, tube: 0.03, segs: 14, sides: 3, pos: [0, 0.08, 0.42], rot: [66, 0, 0], color: 'accent', emissive: 1 },
    ...blackSun('chest', [0, 0.05, 0.38], 0.15, [-24, 0, 0], { segs: 12, rim: 0.02 }),
  ],
};
