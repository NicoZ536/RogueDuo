/**
 * vw_mb_grabwaechter — the registrar of the dead: an open rib cage full of clockwork, a ledger page for a face, a
 * halberd whose blade is the bit of a key, and the key that winds him up standing in his back like a sail.
 */
import { arm, boot, leg, tufts } from '../../anatomy';
import { radial } from '../../compose';
import type { ModelRecipe, PartDef, Proportions } from '../../types';
import { inHand } from '../../weapons';
import { gear, ring, VW_PALETTE, WM } from './shared';

export const WARDEN: Proportions = { hipY: 0.92, hipW: 0.2, spineY: 1.06, chestY: 1.38, neckY: 1.76, headY: 1.8, headZ: 0.1, shoulderW: 0.52, shoulderY: 1.62, upperArm: 0.4, foreArm: 0.42, thigh: 0.44, shin: 0.4 };

/** Halberd of the key bearer, 2.7 m. */
export const keyHalberd: PartDef[] = [
  { shape: 'loft', bone: '', path: [[0, -1.0, 0, 0.03], [0, 0.2, 0, 0.036], [0, 1.36, 0, 0.032]], sides: 7, color: WM.brassDark, mat: 'metal' },
  ...[-0.62, -0.1, 0.42].map((y): PartDef => ({ shape: 'torus', bone: '', r: 0.043, tube: 0.016, segs: 9, sides: 4, pos: [0, y, 0], color: WM.gold, mat: 'metal' })),
  // bow of the key at the foot
  { shape: 'torus', bone: '', r: 0.12, tube: 0.032, segs: 16, sides: 5, pos: [0, -1.12, 0], rot: [90, 0, 0], color: WM.brassLight, mat: 'metal' },
  // bit: wards cut into the blade
  { shape: 'extrude', bone: '', outline: [[0.02, 0.72], [0.2, 0.7], [0.2, 0.8], [0.32, 0.8], [0.32, 0.68], [0.52, 0.72], [0.62, 0.98], [0.54, 1.26], [0.4, 1.3], [0.4, 1.12], [0.28, 1.12], [0.28, 1.3], [0.14, 1.3], [0.14, 1.2], [0.02, 1.2]], depth: 0.055, bevel: 0.018, color: 0xb9b2a4, mat: 'metal', gloss: 0.9, smooth: 0 },
  { shape: 'extrude', bone: '', outline: [[-0.02, 1.16], [-0.2, 1.06], [-0.34, 0.84], [-0.24, 0.86], [-0.12, 0.94], [-0.02, 0.92]], depth: 0.045, bevel: 0.014, color: WM.brass, mat: 'metal', smooth: 0 },
  { shape: 'extrude', bone: '', outline: [[-0.045, 1.3], [0.045, 1.3], [0.075, 1.46], [0, 1.86], [-0.075, 1.46]], depth: 0.05, bevel: 0.018, color: WM.gold, mat: 'metal', smooth: 0 },
  { shape: 'lathe', bone: '', profile: [[0.036, 0.62], [0.065, 0.68], [0.065, 1.24], [0.04, 1.32]], sides: 8, color: WM.gold, mat: 'metal' },
  tufts('', [0, 0.6, 0], 0.036, 0.036, [{ y: 0, n: 8, len: 0.36, droop: 76, w: 0.2 }], { color: WM.cloth, mat: 'cloth', seed: 6 }),
];

/** One rib: brass hoop from the spine to the breast bone, open in front where the spring sits. */
const rib = (y: number, r: number, k: number): PartDef => ({ shape: 'loft', bone: 'chest', path: [0, 1, 2, 3, 4].map((i) => { const a = (24 + i * 34) * (Math.PI / 180); return [Math.sin(a) * r, y + (i - 2) * 0.012, Math.cos(a) * r * 0.86 + 0.02, 0.036 - i * 0.002, 0.024] as [number, number, number, number, number]; }), sides: 5, subdiv: 0, color: k % 2 === 0 ? WM.brass : WM.brassLight, mat: 'metal', mirror: true });
/** Spiral spring that glows: two and a half turns of flat wire. */
const spring = (): PartDef => ({ shape: 'loft', bone: 'spring', path: Array.from({ length: 23 }, (_, i) => { const t = i / 22; const a = t * Math.PI * 5; const r = 0.05 + t * 0.2; return [Math.sin(a) * r, 0, Math.cos(a) * r, 0.018 + t * 0.006] as [number, number, number, number]; }), sides: 4, subdiv: 0, color: 'accent', emissive: 1 });

export const grabwaechter: ModelRecipe = {
  archetype: 'construct',
  proportions: WARDEN,
  palette: { ...VW_PALETTE, base: WM.brass, secondary: WM.cloth, dark: WM.brassDark },
  scale: 1.18,
  glow: 1.8,
  height: 2.35,
  shadowRadius: 1.0,
  anim: { set: 'vw_grabwaechter', walkSpeed: 0.9, runSpeed: 2.3, lean: 1, tempo: 1, idleScale: 0.4 },
  spinners: [
    { name: 'spring', bone: 'chest', pos: [0, 0.02, 0.18], spin: 60, tilt: [90, 0] },
    { name: 'wheel', bone: 'chest', pos: [0.17, 0.17, 0.06], spin: -48, tilt: [90, 0] },
    { name: 'wheel2', bone: 'chest', pos: [-0.17, -0.12, 0.06], spin: 48, tilt: [90, 0] },
    { name: 'key', bone: 'chest', pos: [0, 0.14, -0.4], spin: -26, tilt: [90, 0] },
  ],
  chains: [
    { name: 'tabard', bone: 'hips', pos: [0, 0.04, 0.24], dir: [0, -1, 0.06], segments: 4, segLen: 0.19, stiffness: 46, damping: 7, drag: 0.8, sway: 2, hang: 0.7 },
    { name: 'cape', bone: 'hips', pos: [0, 0.06, -0.24], dir: [0, -1, -0.16], segments: 4, segLen: 0.21, stiffness: 40, damping: 7, drag: 1, sway: 3, hang: 0.7 },
  ],
  parts: [
    // spine column and pelvis
    { shape: 'loft', bone: 'hips', path: [[0, -0.12, 0, 0.2, 0.17], [0, 0.04, 0, 0.26, 0.2], [0, 0.14, 0, 0.17, 0.14], [0, 0.3, -0.04, 0.09, 0.09], [0, 0.5, -0.08, 0.09, 0.09], [0, 0.78, -0.06, 0.12, 0.1]], bones: ['hips', 'hips', 'spine', 'spine', 'chest', 'chest'], sides: 10, subdiv: 1, color: WM.stoneDark, mat: 'stone' },
    ...[0, 1, 2].map((i): PartDef => ring('spine', [0, -0.02 + i * 0.1, -0.05], 0.12, 0.03, [0, 0, 0], i === 1 ? WM.gold : WM.brass, 12)),
    // cage
    rib(-0.24, 0.27, 0), rib(-0.11, 0.35, 1), rib(0.02, 0.4, 2), rib(0.15, 0.41, 3), rib(0.27, 0.36, 4),
    { shape: 'sphere', bone: 'chest', r: 0.2, detail: 1, squash: [1.25, 1.35, 0.6], pos: [0, 0.03, -0.06], color: WM.void, mat: 'leather' },
    spring(),
    { shape: 'cyl', bone: 'chest', r: 0.05, h: 0.2, sides: 8, pos: [0, 0.02, 0.16], rot: [90, 0, 0], color: WM.gold, mat: 'metal' },
    ...gear('wheel', 0.15, 12, 0.045, [0, 0, 0], [0, 0, 0], WM.brassLight, 4), ...gear('wheel2', 0.17, 13, 0.045, [0, 0, 0], [0, 0, 0], WM.gold, 5),
    // collar yoke of sandstone, shoulders like lintels
    { shape: 'loft', bone: 'chest', path: [[-0.46, 0.24, 0, 0.09, 0.15], [-0.22, 0.35, 0, 0.11, 0.19], [0, 0.38, 0.01, 0.12, 0.2], [0.22, 0.35, 0, 0.11, 0.19], [0.46, 0.24, 0, 0.09, 0.15]], side: [0, 1, 0], sides: 8, power: 3, subdiv: 1, color: 0x574a44, mat: 'stone' },
    ...[0.62, 0.72, 0.8].map((k, i): PartDef => ({ shape: 'rbox', bone: 'upperarm_L', segs: 0, size: [0.36 * k * 1.3, 0.13, 0.44 * k * 1.2], round: 0.22, pos: [0.03 + i * 0.03, 0.17 - i * 0.115, 0], rot: [0, 0, -10 - i * 7], color: i === 1 ? 0x7c6a5c : 0x574a44, mat: 'stone', smooth: 20, mirror: true })),
    { shape: 'rbox', bone: 'upperarm_L', segs: 0, size: [0.4, 0.05, 0.5], round: 0.4, pos: [0.03, 0.245, 0], rot: [0, 0, -10], color: WM.brassDark, mat: 'metal', smooth: 20, mirror: true },
    // head: ledger page in a brass frame, ruled, empty
    { shape: 'loft', bone: 'neck', path: [[0, -0.06, -0.04, 0.1], [0, 0.1, 0.02, 0.09]], sides: 8, color: 'dark', mat: 'metal' },
    { shape: 'rbox', bone: 'head', segs: 0, size: [0.4, 0.5, 0.2], round: 0.2, taper: [1.12, 1], pos: [0, 0.16, 0], rot: [8, 0, 0], color: 0x574a44, mat: 'stone', smooth: 20 },
    { shape: 'rbox', bone: 'head', segs: 0, size: [0.38, 0.46, 0.05], round: 0.3, taper: [1.12, 1], pos: [0, 0.155, 0.115], rot: [8, 0, 0], color: WM.gold, mat: 'metal', smooth: 20 },
    { shape: 'rbox', bone: 'head', segs: 0, size: [0.32, 0.4, 0.03], round: 0.3, taper: [1.12, 1], pos: [0, 0.155, 0.148], rot: [8, 0, 0], color: WM.paper, mat: 'bone', smooth: 20 },
    ...[0.3, 0.25, 0.1, 0.05, 0.0].map((y, i): PartDef => ({ shape: 'box', bone: 'head', size: [0.27 - (i === 4 ? 0.1 : 0), 0.013, 0.012], pos: [i === 4 ? -0.05 : 0, y, 0.166 + (y - 0.155) * -0.14], rot: [8, 0, 0], color: WM.ink, mat: 'leather' })),
    { shape: 'box', bone: 'head', size: [0.29, 0.034, 0.02], pos: [0, 0.178, 0.17], rot: [8, 0, 0], color: 'accent', emissive: 1 },
    // crown of paper slips and a pediment
    { shape: 'extrude', bone: 'head', outline: [[-0.26, 0], [0.26, 0], [0.2, 0.09], [0, 0.17], [-0.2, 0.09]], depth: 0.24, bevel: 0.02, pos: [0, 0.4, -0.02], rot: [8, 0, 0], color: 0x6e5e52, mat: 'stone', smooth: 0 },
    { shape: 'extrude', bone: 'head', outline: [[-0.29, 0], [0.29, 0], [0.29, 0.035], [-0.29, 0.035]], depth: 0.29, bevel: 0.012, pos: [0, 0.385, -0.02], rot: [8, 0, 0], color: WM.gold, mat: 'metal', smooth: 0 },
    // key: 1 m of brass, clover bow
    { shape: 'cyl', bone: 'key', r: 0.06, h: 0.46, sides: 9, pos: [0, -0.18, 0], color: WM.brass, mat: 'metal' },
    ...[0, 120, 240].map((a): PartDef => ({ shape: 'torus', bone: 'key', r: 0.17, tube: 0.05, segs: 16, sides: 5, pos: [Math.sin((a * Math.PI) / 180) * 0.2, -0.46, Math.cos((a * Math.PI) / 180) * 0.2], rot: [0, 0, 0], color: WM.brassLight, mat: 'metal' })),
    { shape: 'sphere', bone: 'key', r: 0.09, detail: 1, pos: [0, -0.46, 0], color: WM.gold, mat: 'metal' },
    // arms: pistons in sandstone cuffs
    arm(0.4, 0.42, [0.085, 0.075, 0.075, 0.1, 0.085], { color: 'dark', mat: 'metal', sides: 8 }),
    ring('forearm_L', [0, 0.02, 0], 0.095, 0.034, [90, 0, 0], WM.gold, 12), ring('forearm_R', [0, 0.02, 0], 0.095, 0.034, [90, 0, 0], WM.gold, 12),
    { shape: 'rbox', bone: 'forearm_L', segs: 0, size: [0.24, 0.27, 0.25], round: 0.24, taper: [0.86, 0.86], pos: [0, -0.22, 0], color: 0x6e5e52, mat: 'stone', smooth: 20, mirror: true },
    ring('forearm_L', [0, -0.35, 0], 0.115, 0.026, [0, 0, 0], WM.gold, 12), ring('forearm_R', [0, -0.35, 0], 0.115, 0.026, [0, 0, 0], WM.gold, 12),
    { shape: 'rbox', bone: 'hand_L', size: [0.15, 0.17, 0.17], round: 0.5, segs: 0, pos: [0, -0.07, 0.01], color: 'dark', mat: 'metal', mirror: true },
    // robe of office: ink-stained tabard, seals on a cord
    { shape: 'ribbon', bone: '', chain: 'tabard', width: 0.32, width2: 0.4, cols: 7, folds: 1.5, foldDepth: 0.03, bow: -0.03, jag: 0.5, color: 'secondary' },
    { shape: 'ribbon', bone: '', chain: 'cape', width: 0.5, width2: 0.74, cols: 9, folds: 3, foldDepth: 0.05, bow: 0.08, jag: 0.6, color: 'secondary', shade: 0.84 },
    ...radial({ shape: 'extrude', bone: 'hips', outline: [[-0.11, 0.05], [0.11, 0.05], [0.13, -0.24], [0, -0.32], [-0.13, -0.24]], depth: 0.04, bevel: 0.012, rot: [-10, 0, 0], color: 0x6e5e52, mat: 'stone', smooth: 0 } as PartDef, 4, 0.26, { y: 0.04, startDeg: 58, arcDeg: 244 }),
    ring('hips', [0, 0.08, 0], 0.27, 0.036, [0, 0, 0], WM.gold, 20),
    { shape: 'cyl', bone: 'tabard_1', r: 0.09, h: 0.03, sides: 14, pos: [0, 0, 0.035], rot: [90, 0, 0], color: WM.gold, mat: 'metal' },
    { shape: 'torus', bone: 'tabard_1', r: 0.055, tube: 0.012, segs: 12, sides: 3, pos: [0, 0, 0.055], rot: [90, 0, 0], color: WM.brassDark, mat: 'metal' },
    // legs: pillars
    leg(0.44, 0.4, [0.12, 0.105, 0.09, 0.11, 0.085], { color: 'dark', mat: 'metal', sides: 8 }),
    { shape: 'rbox', bone: 'shin_L', segs: 0, size: [0.25, 0.32, 0.27], round: 0.2, taper: [1.1, 1.1], pos: [0, -0.2, 0.01], color: 0x6e5e52, mat: 'stone', smooth: 20, mirror: true },
    ring('shin_L', [0, 0.0, 0.0], 0.105, 0.035, [0, 0, 0], WM.gold, 12), ring('shin_R', [0, 0.0, 0.0], 0.105, 0.035, [0, 0, 0], WM.gold, 12),
    boot(0.42, 0.14, 0.13, { color: WM.stoneDark, mat: 'stone', sides: 7, power: 3 }),
  ],
  held: { grip: 'polearm', set: 'vw_grabwaechter', parts: inHand(keyHalberd, 'R', 1) },
  portrait: { yaw: 18, center: 0.68, zoom: 0.95 },
};
