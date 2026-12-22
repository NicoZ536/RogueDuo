/** vr_ertrunkener_gardist — still standing guard: morion, weed for a plume, the crest of Elar on a rotting tabard. */
import { arm, boot, leg, tine, torso, tufts } from '../../anatomy';
import type { ModelRecipe, PartDef, Proportions } from '../../types';
import { inHand } from '../../weapons';
import { barnacles, elar, lame, ring, VM, VR_PALETTE } from './shared';

/** Halberd in weapon space, 2.6 m: axe towards +X, hook behind, long spike. */
export const halberd: PartDef[] = [
  { shape: 'loft', bone: '', path: [[0, -0.95, 0, 0.022], [0, -0.3, 0, 0.026], [0, 0.5, 0, 0.026], [0, 1.2, 0, 0.022]], sides: 6, color: VM.bronze, mat: 'wood' },
  { shape: 'cone', bone: '', r: 0.034, h: 0.12, sides: 5, pos: [0, -0.95, 0], rot: [180, 0, 0], color: 'metal', mat: 'metal' },
  { shape: 'extrude', bone: '', outline: [[0.0, 0.84], [0.1, 0.86], [0.2, 0.74], [0.32, 0.72], [0.38, 0.92], [0.36, 1.14], [0.25, 1.26], [0.14, 1.12], [0.0, 1.1]], depth: 0.035, bevel: 0.014, color: VM.verdiLight, mat: 'metal', smooth: 0 },
  { shape: 'extrude', bone: '', outline: [[0.0, 1.08], [-0.12, 1.02], [-0.26, 0.86], [-0.2, 0.86], [-0.08, 0.92], [0.0, 0.9]], depth: 0.035, bevel: 0.01, color: 'metal', mat: 'metal', smooth: 0 },
  { shape: 'extrude', bone: '', outline: [[-0.03, 1.1], [0.03, 1.1], [0.052, 1.28], [0, 1.68], [-0.052, 1.28]], depth: 0.036, bevel: 0.014, color: VM.verdiLight, mat: 'metal', smooth: 0 },
  { shape: 'lathe', bone: '', profile: [[0.028, 0.72], [0.045, 0.78], [0.045, 1.14], [0.03, 1.2]], sides: 7, color: VM.bronzeLight, mat: 'metal' },
  tufts('', [0, 0.7, 0], 0.03, 0.03, [{ y: 0, n: 6, len: 0.3, droop: 78, w: 0.2 }], { color: VM.kelp, mat: 'foliage', seed: 6 }),
];

export const GUARD: Proportions = { hipY: 0.96, hipW: 0.125, spineY: 1.07, chestY: 1.29, neckY: 1.54, headY: 1.6, headZ: 0.025, shoulderW: 0.28, shoulderY: 1.47, upperArm: 0.31, foreArm: 0.31, thigh: 0.46, shin: 0.42 };

export const gardist: ModelRecipe = {
  archetype: 'humanoid',
  proportions: GUARD,
  palette: { ...VR_PALETTE, secondary: VM.cloth },
  scale: 1.0,
  glow: 1.7,
  height: 2.05,
  shadowRadius: 0.55,
  anim: { set: 'vr_gardist', walkSpeed: 1.3, runSpeed: 3.6, lean: 3, tempo: 0.95 },
  chains: [
    { name: 'plume', bone: 'head', pos: [0, 0.24, -0.1], dir: [0, -0.62, -1], segments: 4, segLen: 0.17, stiffness: 26, damping: 5, drag: 1.5, sway: 5 },
    { name: 'tabard', bone: 'hips', pos: [0, 0.03, 0.16], dir: [0, -1, 0.05], segments: 3, segLen: 0.21, stiffness: 44, damping: 7, drag: 0.8, sway: 3, hang: 0.7 },
    { name: 'rear', bone: 'hips', pos: [0, 0.03, -0.15], dir: [0, -1, -0.14], segments: 3, segLen: 0.22, stiffness: 40, damping: 7, drag: 1, sway: 3, hang: 0.7 },
  ],
  parts: [
    torso([[0, -0.14, 0, 0.14, 0.12], [0, 0.02, 0, 0.165, 0.135], [0, 0.18, 0, 0.15, 0.125], [0, 0.36, 0, 0.2, 0.15], [0, 0.54, 0, 0.1, 0.09]], ['hips', 'hips', 'spine', 'chest', 'chest'], { color: 'dark', mat: 'leather', sides: 8 }),
    // cuirass, bulged like the prow of a ship; the crest is enamelled on it
    { shape: 'loft', bone: 'chest', path: [[0, -0.25, 0.0, 0.155, 0.135], [0, -0.14, 0.02, 0.19, 0.18], [0, 0.0, 0.025, 0.24, 0.205], [0, 0.11, 0.01, 0.245, 0.18], [0, 0.2, 0.0, 0.175, 0.14], [0, 0.24, 0.0, 0.115, 0.11]], sides: 10, subdiv: 1, power: 2.3, capStart: 'none', color: 'base', mat: 'metal', gloss: 0.4 },
    { shape: 'loft', bone: 'chest', path: [[0, 0.16, 0.155, 0.011], [0, 0.0, 0.236, 0.017], [0, -0.14, 0.205, 0.015], [0, -0.23, 0.145, 0.01]], sides: 4, subdiv: 1, color: VM.bronzeLight, mat: 'metal' },
    ring('chest', [0, 0.245, 0], 0.118, 0.028, [0, 0, 0], VM.bronzeLight, 12),
    ring('hips', [0, 0.05, 0], 0.17, 0.026, [0, 0, 0], VM.bronzeDark, 12),
    // fauld
    ...[0, 1].map((i): PartDef => ({ shape: 'lathe', bone: 'hips', profile: [[0.21 + i * 0.024, -0.05], [0.185 + i * 0.022, 0.03]], sides: 12, squash: [1, 0.86], pos: [0, 0.03 - i * 0.075, 0], color: i === 0 ? 'base' : VM.verdiDark, mat: 'metal' })),
    lame('upperarm_L', [-0.02, 0.0, 0], [0.18, 0.165, 0.175], [0, 0, -14]),
    lame('upperarm_L', [0.0, -0.075, 0], [0.155, 0.14, 0.15], [0, 0, -22], VM.verdiDark),
    // the drowned face: nothing but dark under the helmet, a slit of sea light
    { shape: 'loft', bone: 'head', path: [[0, -0.08, 0, 0.075, 0.08], [0, 0.0, 0.01, 0.1, 0.11], [0, 0.1, 0.0, 0.105, 0.12], [0, 0.15, 0, 0.08, 0.09]], sides: 8, subdiv: 0, color: VM.void },
    { shape: 'shell', bone: 'head', r: [0.122, 0.17, 0.142], az: [48, 312], pol: [60, 150], thickness: 0.018, segs: [8, 3], pos: [0, 0.03, 0.0], color: 'base', mat: 'metal' },
    { shape: 'loft', bone: 'head', path: [[-0.085, 0.052, 0.085, 0.006], [-0.045, 0.05, 0.118, 0.017, 0.014], [0, 0.047, 0.126, 0.013, 0.013], [0.045, 0.05, 0.118, 0.017, 0.014], [0.085, 0.052, 0.085, 0.006]], sides: 5, subdiv: 0, color: 'accent', emissive: 1 },
    // morion: bowl, crescent brim that rises to points, tall comb
    { shape: 'loft', bone: 'head', path: [[0, 0.095, 0.0, 0.135, 0.158], [0, 0.17, -0.005, 0.128, 0.15], [0, 0.25, -0.01, 0.088, 0.108], [0, 0.295, -0.012, 0.03, 0.045]], sides: 10, subdiv: 1, capStart: 'none', color: 'base', mat: 'metal', gloss: 0.4 },
    { shape: 'tris', bone: 'head', tris: brim(), color: VM.verdiLight, mat: 'metal', shade: 0.95 },
    { shape: 'extrude', bone: 'head', outline: [[-0.17, 0.13], [0.16, 0.13], [0.15, 0.24], [0.06, 0.36], [-0.05, 0.38], [-0.14, 0.3]], depth: 0.026, bevel: 0.008, rot: [0, -90, 0], color: VM.bronzeLight, mat: 'metal', smooth: 0 },
    // weed for a plume
    { shape: 'ribbon', bone: '', chain: 'plume', width: 0.1, width2: 0.2, cols: 5, folds: 2, foldDepth: 0.03, jag: 0.9, color: VM.kelp, mat: 'foliage' },
    tufts('head', [0, 0.32, -0.08], 0.035, 0.08, [{ y: 0.02, n: 6, len: 0.26, droop: 58, w: 0.17 }, { y: -0.02, n: 6, len: 0.32, droop: 74, w: 0.16 }], { color: VM.kelp, mat: 'foliage', seed: 12, vary: 0.4 }),
    // tabard of the royal guard, bleached, front and back; hem still wet
    { shape: 'ribbon', bone: '', chain: 'tabard', width: 0.27, width2: 0.3, cols: 7, folds: 1.5, foldDepth: 0.03, bow: -0.03, jag: 0.85, color: 'secondary' },
    { shape: 'ribbon', bone: '', chain: 'rear', width: 0.32, width2: 0.42, cols: 8, folds: 2.5, foldDepth: 0.035, bow: 0.05, jag: 0.9, color: 'secondary', shade: 0.82 },
    ...elar('tabard_1', [0, 0.05, 0.03], 0.1, [0, 0, 0]),
    // weed caught on the left shoulder, barnacles on the right
    tufts('upperarm_L', [0.0, 0.11, 0], 0.1, 0.12, [{ y: 0, n: 8, len: 0.3, droop: 66, w: 0.18 }], { color: VM.kelpDark, mat: 'foliage', seed: 21 }),
    ...barnacles('upperarm_R', [0.0, 0.0, 0], [0.18, 0.165, 0.175], 5, 5, [180, 330], [10, 60], 0.03),
    ...barnacles('chest', [0, 0.0, 0.02], [0.24, 0.24, 0.2], 3, 8, [-80, -30], [-30, 0], 0.03),
    arm(0.31, 0.31, [0.075, 0.08, 0.058, 0.076, 0.052], { color: VM.petrol, mat: 'cloth', sides: 6 }),
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.055, -0.29], [0.062, -0.24], [0.088, -0.12], [0.07, -0.08]], sides: 9, color: 'base', mat: 'metal', mirror: true },
    { shape: 'rbox', bone: 'hand_L', size: [0.09, 0.115, 0.1], round: 0.6, segs: 0, pos: [0, -0.045, 0.012], color: VM.bronzeDark, mat: 'leather', mirror: true },
    leg(0.46, 0.42, [0.108, 0.106, 0.076, 0.09, 0.06], { color: VM.petrol, mat: 'cloth', sides: 6, fwd: 0.02 }),
    { shape: 'loft', bone: 'shin_L', path: [[0, 0.09, 0.045, 0.05, 0.03], [0, 0.02, 0.09, 0.078, 0.045], [0, -0.12, 0.065, 0.075, 0.04], [0, -0.32, 0.045, 0.05, 0.03]], side: [1, 0, 0], sides: 7, subdiv: 0, color: 'base', mat: 'metal', mirror: true },
    boot(0.32, 0.07, 0.11, { color: 'dark', mat: 'leather', sides: 5 }),
    tine('foot_L', [[0, 0.03, 0.14], [0, 0.0, 0.25], [0, -0.01, 0.3]], 0.045, { color: 'base', mat: 'metal', sides: 5, subdiv: 0, mirror: true }),
  ],
  held: { grip: 'polearm', set: 'vr_gardist', parts: inHand(halberd, 'R', 1) },
  portrait: { yaw: 24, center: 0.68, zoom: 1.02 },
};

/** Crescent brim of a morion: wide at the sides, turned up to a point in front and behind. */
function brim(): number[] {
  const n = 18;
  const out: number[] = [];
  const p = (i: number, k: number, y: number): [number, number, number] => {
    const a = (i / n) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const w = 1 + k * (0.62 - 0.12 * Math.abs(s));
    return [s * 0.13 * w, 0.1 + y + k * (c * c * c * c * 0.13 - 0.035), c * 0.155 * w * (1 + k * 0.1 * c * c)];
  };
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [p(i, 0, 0.014), p(i + 1, 0, 0.014), p(i + 1, 1, 0.008), p(i, 1, 0.008)];
    const [e, f, g, h] = [p(i, 0, -0.016), p(i + 1, 0, -0.016), p(i + 1, 1, -0.008), p(i, 1, -0.008)];
    out.push(...a, ...d, ...c, ...a, ...c, ...b, ...e, ...g, ...h, ...e, ...f, ...g, ...d, ...h, ...g, ...d, ...g, ...c);
  }
  return out;
}
