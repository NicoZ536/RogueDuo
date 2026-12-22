/** vw_stundenwaechter — a bell-shaped barrel of brass inside a turning ring of three shields; the key in its back runs down. */
import { arm, boot } from '../../anatomy';
import type { ModelRecipe, PartDef, Proportions } from '../../types';
import { inHand } from '../../weapons';
import { gear, ring, VW_PALETTE, WM } from './shared';

export const CLOCK: Proportions = { hipY: 0.66, hipW: 0.22, spineY: 0.82, chestY: 1.12, neckY: 1.56, headY: 1.6, headZ: 0.06, shoulderW: 0.52, shoulderY: 1.4, upperArm: 0.36, foreArm: 0.36, thigh: 0.28, shin: 0.28 };

/** Hour hammer, 1.7 m: a bell clapper with a square face. */
export const hourHammer: PartDef[] = [
  { shape: 'loft', bone: '', path: [[0, -0.5, 0, 0.032], [0, 0.2, 0, 0.036], [0, 0.95, 0, 0.034]], sides: 7, color: WM.brassDark, mat: 'metal' },
  { shape: 'sphere', bone: '', r: 0.055, detail: 1, pos: [0, -0.52, 0], color: WM.gold, mat: 'metal' },
  { shape: 'rbox', bone: '', segs: 0, size: [0.32, 0.36, 0.62], round: 0.24, pos: [0, 1.02, 0], color: WM.stone, mat: 'stone', smooth: 20 },
  ...[1, -1].map((s): PartDef => ({ shape: 'rbox', bone: '', segs: 0, size: [0.4, 0.44, 0.13], round: 0.3, pos: [0, 1.02, s * 0.31], color: WM.brass, mat: 'metal', smooth: 20 })),
  { shape: 'box', bone: '', size: [0.34, 0.07, 0.36], pos: [0, 1.02, 0], color: WM.gold, mat: 'metal' },
  { shape: 'cone', bone: '', r: 0.06, h: 0.18, sides: 6, pos: [0, 1.2, 0], color: WM.gold, mat: 'metal' },
];

const plate = (a: number): PartDef[] => {
  const look = { color: WM.stoneDark, mat: 'stone' as const };
  return [
    { shape: 'shell', bone: 'orbit', r: [0.86, 1.1, 0.86], az: [a - 43, a + 43], pol: [58, 112], thickness: 0.085, segs: [6, 2], pos: [0, 0.18, 0], ...look },
    { shape: 'shell', bone: 'orbit', r: [0.885, 1.12, 0.885], az: [a - 45, a + 45], pol: [57, 63], thickness: 0.11, segs: [6, 1], pos: [0, 0.18, 0], color: WM.brass, mat: 'metal' },
    { shape: 'shell', bone: 'orbit', r: [0.885, 1.12, 0.885], az: [a - 45, a + 45], pol: [106, 113], thickness: 0.11, segs: [6, 1], pos: [0, 0.18, 0], color: WM.brass, mat: 'metal' },
    // an empty dial on every plate
    { shape: 'cyl', bone: 'orbit', r: 0.2, h: 0.05, sides: 9, pos: [Math.sin((a * Math.PI) / 180) * 0.865, 0.2, Math.cos((a * Math.PI) / 180) * 0.865], rot: [90, a, 0], color: WM.gold, mat: 'metal' },
    { shape: 'cyl', bone: 'orbit', r: 0.15, h: 0.06, sides: 9, pos: [Math.sin((a * Math.PI) / 180) * 0.868, 0.2, Math.cos((a * Math.PI) / 180) * 0.868], rot: [90, a, 0], color: WM.paper, mat: 'bone' },
    { shape: 'loft', bone: 'orbit', path: [[Math.sin((a * Math.PI) / 180) * 0.3, 0.04, Math.cos((a * Math.PI) / 180) * 0.3, 0.03], [Math.sin((a * Math.PI) / 180) * 0.82, 0.02, Math.cos((a * Math.PI) / 180) * 0.82, 0.026]], sides: 4, subdiv: 0, color: WM.brassDark, mat: 'metal' },
  ];
};

export const stundenwaechter: ModelRecipe = {
  archetype: 'construct',
  proportions: CLOCK,
  palette: { ...VW_PALETTE, base: WM.brass, dark: WM.brassDark },
  scale: 1.0,
  glow: 1.7,
  height: 1.95,
  shadowRadius: 0.95,
  anim: { set: 'vw_uhrwerk', walkSpeed: 1.0, runSpeed: 2.5, lean: 1, tempo: 0.9, idleScale: 0.5 },
  spinners: [
    { name: 'orbit', bone: 'chest', pos: [0, -0.02, 0], spin: 34 },
    { name: 'key', bone: 'chest', pos: [0, 0.08, -0.46], spin: -70, tilt: [90, 0] },
  ],
  parts: [
    // barrel: staves of brass over a sandstone foot
    { shape: 'lathe', bone: 'chest', profile: [[0.24, -0.5], [0.4, -0.42], [0.47, -0.2], [0.46, 0.06], [0.38, 0.28], [0.22, 0.42], [0.12, 0.46]], sides: 20, subdiv: 0, lobes: 10, lobeDepth: 0.035, color: 'base', mat: 'metal' },
    ring('chest', [0, -0.24, 0], 0.475, 0.035, [0, 0, 0], WM.gold, 18), ring('chest', [0, 0.16, 0], 0.44, 0.03, [0, 0, 0], WM.gold, 18),
    // window with the core behind bars
    { shape: 'cyl', bone: 'chest', r: 0.2, h: 0.1, sides: 14, pos: [0, -0.04, 0.44], rot: [90, 0, 0], color: WM.brassDark, mat: 'metal' },
    { shape: 'sphere', bone: 'chest', r: 0.15, detail: 1, squash: [1, 1, 0.5], pos: [0, -0.04, 0.48], color: 'accent', emissive: 1 },
    ...[-0.07, 0.07].map((x): PartDef => ({ shape: 'box', bone: 'chest', size: [0.028, 0.34, 0.03], pos: [x, -0.04, 0.55], color: WM.brassLight, mat: 'metal' })),
    ring('chest', [0, -0.04, 0.5], 0.19, 0.03, [90, 0, 0], WM.brassLight, 18),
    { shape: 'lathe', bone: 'hips', profile: [[0.36, -0.12], [0.42, -0.04], [0.4, 0.1], [0.26, 0.16]], sides: 14, color: WM.stone, mat: 'stone', smooth: 24 },
    ...plate(0), ...plate(120), ...plate(240),
    // head: a gold plate where a face would be, domed cap with a pointer
    { shape: 'loft', bone: 'head', path: [[0, -0.08, 0, 0.14], [0, 0.04, 0.0, 0.18, 0.19], [0, 0.18, 0, 0.17, 0.18], [0, 0.3, -0.01, 0.06, 0.07]], sides: 11, subdiv: 0, color: 'base', mat: 'metal' },
    { shape: 'loft', bone: 'head', path: [[0, -0.1, 0.15, 0.06, 0.02], [0, 0.0, 0.185, 0.12, 0.03], [0, 0.12, 0.185, 0.13, 0.032], [0, 0.22, 0.14, 0.08, 0.024]], side: [1, 0, 0], sides: 9, subdiv: 0, color: WM.paper, mat: 'bone', gloss: 0.6 },
    { shape: 'cone', bone: 'head', r: 0.05, h: 0.26, sides: 6, pos: [0, 0.27, -0.01], color: WM.gold, mat: 'metal' },
    ring('neck', [0, 0.0, 0], 0.17, 0.045, [0, 0, 0], WM.brassDark, 16),
    // key: turned by nobody
    { shape: 'cyl', bone: 'key', r: 0.05, h: 0.26, sides: 8, pos: [0, -0.1, 0], color: WM.brassDark, mat: 'metal' },
    ...[1, -1].map((s): PartDef => ({ shape: 'torus', bone: 'key', r: 0.14, tube: 0.04, segs: 10, sides: 3, pos: [s * 0.15, -0.28, 0], rot: [90, 0, 0], color: WM.brassLight, mat: 'metal' })),
    // shoulders, arms of stacked discs
    { shape: 'sphere', bone: 'upperarm_L', r: 0.17, detail: 1, pos: [-0.02, 0.0, 0], color: WM.stone, mat: 'stone', mirror: true },
    ring('upperarm_L', [0.02, 0.0, 0], 0.175, 0.026, [0, 0, 70], WM.gold, 14), ring('upperarm_R', [-0.02, 0.0, 0], 0.175, 0.026, [0, 0, -70], WM.gold, 14),
    arm(0.36, 0.36, [0.09, 0.085, 0.075, 0.12, 0.1], { color: 'base', mat: 'metal', sides: 7 }),
    ...[-0.18].map((y): PartDef => ({ shape: 'torus', bone: 'upperarm_L', r: 0.09, tube: 0.024, segs: 9, sides: 3, pos: [0, y, 0], color: WM.brassLight, mat: 'metal', mirror: true })),
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.1, -0.36], [0.15, -0.3], [0.15, -0.12], [0.1, -0.06]], sides: 10, color: WM.stoneLight, mat: 'stone', smooth: 24, mirror: true },
    { shape: 'rbox', bone: 'hand_L', size: [0.15, 0.17, 0.16], round: 0.5, segs: 0, pos: [0, -0.07, 0.01], color: WM.brassDark, mat: 'metal', mirror: true },
    // short legs
    { shape: 'loft', bone: 'thigh_L', path: [[0, 0.02, 0, 0.13], [0, -0.14, 0.01, 0.12], [0, -0.28, 0.02, 0.1], [0, -0.42, 0, 0.13], [0, -0.54, 0, 0.15]], bones: ['thigh_L', 'thigh_L', 'shin_L', 'shin_L', 'shin_L'], sides: 7, color: 'dark', subdiv: 0, mat: 'metal', mirror: true },
    ring('shin_L', [0, -0.1, 0], 0.13, 0.03, [0, 0, 0], WM.brassLight, 12), ring('shin_R', [0, -0.1, 0], 0.13, 0.03, [0, 0, 0], WM.brassLight, 12),
    boot(0.42, 0.15, 0.13, { color: WM.stone, mat: 'stone', sides: 7, power: 3 }),
    ...gear('chest', 0.17, 10, 0.05, [0.3, 0.12, 0.34], [90, 40, 0], WM.brassLight, 4),
  ],
  held: { grip: 'polearm', set: 'vw_uhrwerk', parts: inHand(hourHammer, 'R', 1) },
  portrait: { yaw: 20, center: 0.6, zoom: 0.95 },
};
