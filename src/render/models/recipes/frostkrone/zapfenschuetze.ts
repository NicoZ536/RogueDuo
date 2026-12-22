/** fk_zapfenschuetze — marksman of the wall: a crossbow as wide as he is tall, five icicles on his back, one on the string. */
import { arm, boot, leg, torso } from '../../anatomy';
import type { ModelRecipe, PartDef } from '../../types';
import { inHand } from '../../weapons';
import { FK_PALETTE, FM, band, drip, hoar, ice, lame, openHelm, rim, skirt } from './shared';

/** Crossbow in weapon space: the stock runs along +Y (out of the fist), the prod across X, its upper side is -Z. */
const crossbow = (): PartDef[] => [
  { shape: 'loft', bone: '', path: [[0, -0.36, 0.05, 0.03, 0.07], [0, -0.2, 0.01, 0.026, 0.045], [0, 0.1, -0.02, 0.03, 0.04], [0, 0.5, -0.02, 0.028, 0.034]], sides: 6, subdiv: 1, color: FM.leather, mat: 'wood' },
  { shape: 'loft', bone: '', path: [[0.62, 0.3, -0.03, 0.012], [0.44, 0.43, -0.03, 0.026], [0.18, 0.51, -0.03, 0.036], [0, 0.52, -0.03, 0.042], [-0.18, 0.51, -0.03, 0.036], [-0.44, 0.43, -0.03, 0.026], [-0.62, 0.3, -0.03, 0.012]], sides: 6, subdiv: 1, color: FM.steelLight, mat: 'metal' },
  // ice has grown along the prod
  ice('', [0.5, 0.38, -0.03], [0.72, 0.52, -0.05], 0.04, FM.white), ice('', [-0.5, 0.38, -0.03], [-0.72, 0.52, -0.05], 0.04, FM.white), ice('', [0.3, 0.49, -0.03], [0.36, 0.66, -0.06], 0.032, FM.ice), ice('', [-0.3, 0.49, -0.03], [-0.36, 0.66, -0.06], 0.032, FM.ice),
  // string drawn back to the nut
  { shape: 'loft', bone: '', path: [[0.61, 0.3, -0.05, 0.006], [0, 0.04, -0.065, 0.007], [-0.61, 0.3, -0.05, 0.006]], sides: 3, subdiv: 0, color: FM.white, mat: 'cloth' },
  { shape: 'rbox', bone: '', size: [0.07, 0.08, 0.05], round: 0.4, segs: 0, pos: [0, 0.03, -0.06], color: FM.steel, mat: 'metal' },
  // the bolt: an icicle that carries the light
  { shape: 'loft', bone: '', path: [[0, 0.05, -0.085, 0.022], [0, 0.4, -0.085, 0.036], [0, 0.84, -0.085, 0.002]], sides: 5, subdiv: 0, smooth: 0, color: 'accent', emissive: 0.8 },
  { shape: 'torus', bone: '', r: 0.055, tube: 0.011, segs: 9, sides: 3, pos: [0, 0.62, -0.02], color: FM.steel, mat: 'metal' },
];
const QUIVER: readonly [number, number, number][] = [[-0.1, 0.56, -10], [-0.045, 0.66, -4], [0.01, 0.6, 1], [0.06, 0.7, 6], [0.115, 0.55, 13]];

export const zapfenschuetze: ModelRecipe = {
  archetype: 'humanoid',
  proportions: { hipY: 0.92, hipW: 0.1, spineY: 1.04, chestY: 1.22, chestZ: 0.01, neckY: 1.45, headY: 1.51, headZ: 0.05, shoulderW: 0.21, shoulderY: 1.39, upperArm: 0.3, foreArm: 0.28, thigh: 0.45, shin: 0.41 },
  palette: { ...FK_PALETTE },
  scale: 1,
  glow: 1.5,
  height: 1.8,
  shadowRadius: 0.5,
  anim: { set: 'fk_schuetze', walkSpeed: 1.2, runSpeed: 3.2, lean: 6, idleScale: 0.7 },
  parts: [
    torso([[0, -0.1, 0, 0.13, 0.115], [0, 0.05, 0, 0.12, 0.1], [0, 0.18, 0.005, 0.135, 0.108], [0, 0.42, 0.01, 0.18, 0.13], [0, 0.56, 0.01, 0.08, 0.08]], ['hips', 'hips', 'spine', 'chest', 'chest'], { color: FM.cloth, mat: 'cloth', sides: 9 }),
    // quilted coat, steel only over heart and spine
    skirt(0.04, -0.56, 0.135, 0.3, FM.cloth, { lobes: 10, depth: 0.1 }),
    { shape: 'extrude', bone: 'chest', outline: [[-0.13, -0.12], [0, -0.17], [0.13, -0.12], [0.16, 0.06], [0.1, 0.16], [-0.1, 0.16], [-0.16, 0.06]], depth: 0.09, bevel: 0.035, pos: [0, 0.02, 0.105], color: FM.steel, mat: 'metal', smooth: 40 },
    rim('chest', [[-0.13, 0.12, 0.15], [-0.05, -0.05, 0.165], [0, -0.13, 0.155], [0.05, -0.05, 0.165], [0.13, 0.12, 0.15]], 0.01),
    band('hips', [0, 0.05, 0], 0.135, 0.115, 0.035, FM.leather, { mat: 'leather' }),
    { shape: 'loft', bone: 'chest', path: [[0.17, 0.14, 0.04, 0.014, 0.035], [0.02, 0.0, 0.158, 0.014, 0.038], [-0.15, -0.16, 0.05, 0.014, 0.035]], sides: 5, subdiv: 1, color: FM.leather, mat: 'leather' },
    ...openHelm({ s: 0.98 }),
    // scarf frozen stiff to one side
    band('neck', [0, -0.02, 0], 0.13, 0.12, 0.05, FM.steelLight, { mat: 'cloth', rot: [8, 0, 5] }),
    { shape: 'extrude', bone: 'neck', outline: [[0, 0.05], [-0.16, 0.08], [-0.34, 0.03], [-0.52, 0.09], [-0.48, -0.03], [-0.56, -0.09], [-0.3, -0.09], [-0.14, -0.05], [0, -0.05]], depth: 0.022, pos: [-0.08, -0.02, -0.1], rot: [0, 34, -8], color: FM.steelLight, mat: 'cloth', smooth: 0 },
    // quiver frame across the back: five icicles stand out over the shoulders like a comb
    { shape: 'rbox', bone: 'chest', size: [0.34, 0.3, 0.09], round: 0.3, segs: 0, pos: [0, -0.02, -0.19], rot: [8, 0, 0], taper: [1.12, 1], color: FM.leather, mat: 'leather' },
    { shape: 'rbox', bone: 'chest', size: [0.38, 0.035, 0.11], round: 0.3, segs: 0, pos: [0, 0.12, -0.21], rot: [8, 0, 0], color: FM.steelLight, mat: 'metal' },
    ...QUIVER.map(([x, h, a], i): PartDef => ice('chest', [x * 1.2, 0.02, -0.2], [x * 1.2 + Math.sin((a * Math.PI) / 180) * h, h * 0.82, -0.3 - (i % 2) * 0.05], 0.04, i % 2 ? FM.ice : FM.white, { sides: 5, mid: 0.36, flat: 1 })),
    lame('upperarm_L', [0, -0.01, 0], [0.115, 0.11, 0.125], [0, 0, -16], FM.steel), lame('upperarm_L', [0.005, -0.07, 0], [0.104, 0.1, 0.114], [0, 0, -22], FM.steel, { shade: 0.88 }),
    hoar('upperarm_L', [0.01, 0.05, -0.02], 0.08, 0.08, 7, 0.1, 6, 3, { arc: [70, 250] }), hoar('upperarm_R', [-0.01, 0.05, -0.02], 0.08, 0.08, 7, 0.1, 6, 6, { arc: [110, 290] }),
    arm(0.3, 0.28, [0.07, 0.066, 0.052, 0.06, 0.046], { color: FM.cloth, mat: 'cloth', sides: 7 }),
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.05, -0.26], [0.064, -0.15], [0.07, -0.03]], sides: 8, color: FM.leather, mat: 'leather', mirror: true },
    { shape: 'rbox', bone: 'hand_L', size: [0.07, 0.1, 0.08], round: 0.6, segs: 0, pos: [0, -0.045, 0.01], color: FM.steelDark, mat: 'leather', mirror: true },
    leg(0.45, 0.41, [0.09, 0.082, 0.062, 0.07, 0.052], { color: FM.clothDark, mat: 'cloth', sides: 7 }),
    { shape: 'lathe', bone: 'shin_L', profile: [[0.058, -0.34], [0.076, -0.16], [0.072, 0.0], [0.082, 0.03]], sides: 8, subdiv: 1, color: FM.leather, mat: 'leather', mirror: true },
    boot(0.3, 0.062, 0.095, { color: FM.leather, mat: 'leather', sides: 7 }),
    ...drip('head', [-0.09, -0.06, 0.1], [0.09, -0.06, 0.1], 4, 0.09, 7, 0.011),
  ],
  held: { grip: 'none', parts: inHand(crossbow(), 'R', 1) },
  portrait: { yaw: 22, center: 0.68, zoom: 1.0 },
};
