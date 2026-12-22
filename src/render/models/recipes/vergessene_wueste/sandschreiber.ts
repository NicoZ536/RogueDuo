/** vw_sandschreiber — bent double under everything he copied; the stylus, taller than any man, draws the diagonal. */
import { arm, boot, leg, torso, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef, Proportions } from '../../types';
import { inHand } from '../../weapons';
import { headCloth, ring, rng, scroll, slit, VW_PALETTE, WM } from './shared';

export const SCRIBE: Proportions = { hipY: 0.84, hipW: 0.12, hipZ: -0.04, spineY: 0.94, chestY: 1.06, chestZ: 0.14, neckY: 1.2, headY: 1.23, headZ: 0.36, shoulderW: 0.23, shoulderY: 1.2, upperArm: 0.32, foreArm: 0.33, thigh: 0.4, shin: 0.38 };

/** Stylus, 2.4 m: dark reed with a split bronze nib full of light. */
export const stylus: PartDef[] = [
  { shape: 'loft', bone: '', path: [[0, -1.2, 0, 0.018], [0, -0.7, 0.01, 0.034], [0, 0.2, -0.01, 0.036], [0, 0.88, 0, 0.032]], sides: 7, color: WM.ink, mat: 'wood' },
  ...[-0.9, -0.3, 0.4].map((y): PartDef => ({ shape: 'torus', bone: '', r: 0.04, tube: 0.012, segs: 9, sides: 4, pos: [0, y, 0], color: WM.gold, mat: 'metal' })),
  { shape: 'extrude', bone: '', outline: [[-0.05, 0.84], [-0.012, 0.84], [-0.012, 1.06], [-0.012, 1.24], [-0.07, 1.02]], depth: 0.05, bevel: 0.012, color: WM.brassLight, mat: 'metal', smooth: 0 },
  { shape: 'extrude', bone: '', outline: [[0.012, 0.84], [0.05, 0.84], [0.07, 1.02], [0.012, 1.24]], depth: 0.05, bevel: 0.012, color: WM.brassLight, mat: 'metal', smooth: 0 },
  { shape: 'loft', bone: '', path: [[0, 0.94, 0, 0.012], [0, 1.08, 0, 0.024], [0, 1.28, 0, 0.004]], sides: 5, subdiv: 0, color: 'accent', emissive: 1 },
  tufts('', [0, -1.12, 0], 0.03, 0.03, [{ y: 0, n: 6, len: 0.3, droop: -76, w: 0.2 }, { y: 0.1, n: 5, len: 0.26, droop: -68, w: 0.2 }], { color: WM.linenLight, mat: 'cloth', seed: 4 }),
];

const hump = (): PartDef[] => {
  const r = rng(17);
  const out: PartDef[] = [];
  // three layers of scrolls strapped crosswise on the back
  const rows: [number, number, number][] = [[0.1, -0.24, 5], [0.24, -0.27, 5], [0.38, -0.2, 4], [0.49, -0.1, 3]];
  rows.forEach(([y, z, n], k) => {
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) - 0.5 : 0;
      const len = 0.62 - k * 0.07 + r() * 0.14;
      const rad = 0.062 + r() * 0.024;
      out.push(...scroll('chest', len, rad, [(r() - 0.5) * 0.12, y + (0.5 - Math.abs(u)) * 0.05, z + u * 0.44], [(r() - 0.5) * 16, (r() - 0.5) * 26, (r() - 0.5) * 14], [WM.paper, WM.linen, WM.stoneLight, WM.paperDark][Math.floor(r() * 4)] as number, r() < 0.5));
    }
  });
  return out;
};

export const sandschreiber: ModelRecipe = {
  archetype: 'humanoid',
  proportions: SCRIBE,
  palette: { ...VW_PALETTE },
  scale: 1.04,
  glow: 1.8,
  height: 1.75,
  shadowRadius: 0.62,
  anim: { set: 'vw_schreiber', walkSpeed: 1.1, runSpeed: 3.0, lean: 2, tempo: 0.95 },
  chains: [
    { name: 'robe', bone: 'hips', pos: [0, 0.02, -0.14], dir: [0, -1, -0.2], segments: 3, segLen: 0.25, stiffness: 44, damping: 7, drag: 0.9, sway: 3, hang: 0.7 },
    { name: 'strip', bone: 'chest', pos: [-0.26, 0.24, -0.2], dir: [-0.3, -1, -0.3], segments: 5, segLen: 0.18, stiffness: 20, damping: 5, drag: 1.5, sway: 7, hang: 0.5 },
  ],
  parts: [
    torso([[0, -0.12, 0, 0.17, 0.15], [0, 0.03, 0.0, 0.175, 0.15], [0, 0.14, 0.08, 0.17, 0.15], [0, 0.26, 0.17, 0.22, 0.15], [0, 0.36, 0.26, 0.15, 0.11], [0, 0.4, 0.34, 0.075, 0.075]], ['hips', 'hips', 'spine', 'chest', 'chest', 'chest'], { color: WM.clothDark, mat: 'cloth', sides: 10 }),
    // robe, pleated
    { shape: 'lathe', bone: 'hips', profile: [[0.36, -0.74], [0.33, -0.5], [0.24, -0.16], [0.175, 0.04]], sides: 20, lobes: 13, lobeDepth: 0.1, lobeFade: 0.8, squash: [1, 0.9], subdiv: 1, color: WM.clothDark, mat: 'cloth', legs: 0.9 },
    { shape: 'lathe', bone: 'hips', profile: [[0.37, -0.76], [0.375, -0.72], [0.35, -0.66]], sides: 20, lobes: 13, lobeDepth: 0.09, squash: [1, 0.9], color: WM.linen, mat: 'cloth', legs: 0.9 },
    { shape: 'ribbon', bone: '', chain: 'robe', width: 0.4, width2: 0.62, cols: 9, folds: 3, foldDepth: 0.04, bow: 0.1, jag: 0.6, color: WM.clothDark, shade: 0.88 },
    ring('hips', [0, 0.05, 0], 0.185, 0.03, [6, 0, 0], WM.clothDark),
    // ink pots at the belt
    ...[-0.16, -0.05, 0.12].map((x, i): PartDef => ({ shape: 'lathe', bone: 'hips', profile: [[0.02, -0.12], [0.046, -0.1], [0.05, -0.04], [0.024, 0.0], [0.03, 0.02]], sides: 8, pos: [x, 0.0, 0.18 - Math.abs(x) * 0.3], color: i === 1 ? WM.gold : WM.inkDark, mat: i === 1 ? 'metal' : 'stone' })),
    ...hump(),
    // straps over the hump
    ...[-0.17, 0.15].map((x): PartDef => ({ shape: 'loft', bone: 'chest', path: [[x, 0.12, 0.1, 0.026, 0.012], [x, 0.36, 0.06, 0.028, 0.012], [x, 0.57, -0.1, 0.03, 0.013], [x, 0.46, -0.4, 0.03, 0.013], [x, 0.1, -0.52, 0.028, 0.012], [x, -0.06, -0.26, 0.026, 0.012]], sides: 5, subdiv: 1, color: WM.leather, mat: 'leather' })),
    // a sheet has come loose and trails behind
    { shape: 'ribbon', bone: '', chain: 'strip', width: 0.17, width2: 0.2, cols: 4, folds: 0.6, foldDepth: 0.02, jag: 0.5, color: WM.paper },
    // head: low, looking up from under the cloth
    { shape: 'loft', bone: 'head', path: [[0, -0.07, -0.02, 0.08], [0, 0.03, 0.02, 0.108, 0.12], [0, 0.13, 0.0, 0.105, 0.12], [0, 0.2, -0.02, 0.07, 0.08]], sides: 9, color: WM.void, mat: 'cloth' },
    ...headCloth(WM.linenLight, { open: 44, r: [0.15, 0.19, 0.17], y: 0.07 }),
    { shape: 'loft', bone: 'head', path: [[-0.03, -0.05, 0.09, 0.055, 0.03], [0, -0.16, 0.13, 0.05, 0.03], [0.01, -0.28, 0.12, 0.034, 0.02], [0.02, -0.36, 0.1, 0.008]], side: [1, 0, 0], sides: 6, subdiv: 1, color: WM.linenDark, mat: 'fur' },
    slit(0.082, 0.056, 0.136, 0.016),
    ring('head', [0, 0.14, 0.0], 0.147, 0.014, [-10, 0, 0], WM.gold, 18),
    arm(0.32, 0.33, [0.074, 0.07, 0.052, 0.05, 0.036], { color: 'skin', mat: 'leather', sides: 7 }),
    { shape: 'lathe', bone: 'upperarm_L', profile: [[0.135, -0.36], [0.125, -0.28], [0.09, -0.1], [0.085, 0.03]], sides: 12, lobes: 6, lobeDepth: 0.1, lobeFade: 0.8, color: WM.clothDark, mat: 'cloth', mirror: true },
    { shape: 'rbox', bone: 'hand_L', size: [0.065, 0.11, 0.075], round: 0.6, segs: 0, pos: [0, -0.05, 0.01], color: 'skin', mat: 'leather', mirror: true },
    leg(0.4, 0.38, [0.09, 0.09, 0.066, 0.066, 0.046], { color: 'dark', mat: 'cloth', sides: 6 }),
    boot(0.27, 0.06, 0.07, { color: WM.leather, mat: 'leather', sides: 6 }),
  ],
  held: { grip: 'polearm', set: 'vw_schreiber', parts: inHand(stylus, 'R', 1) },
  portrait: { yaw: 30, center: 0.62, zoom: 1.0 },
};
