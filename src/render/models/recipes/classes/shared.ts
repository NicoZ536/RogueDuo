/** Colours every hero shares: gilt trim and the black disc of the sewn eclipse. */
import type { PartDef } from '../../types';

export const GILT = 0xc99a50;
export const DISC = 0x120d1a;

/** The eclipse sewn on a cape: black disc and gilt ring on a chain bone (`tilt` follows the hang of the cloth). */
export const eclipseSeal = (bone: string, r: number, pos: [number, number, number], tilt: number): PartDef[] => [
  { shape: 'cyl', bone, r, h: 0.05, sides: 18, pos, rot: [tilt, 0, 0], color: DISC, mat: 'cloth' },
  { shape: 'torus', bone, r: r * 1.12, tube: r * 0.13, segs: 18, sides: 4, pos: [pos[0], pos[1], pos[2] - 0.01], rot: [tilt, 0, 0], color: GILT, mat: 'metal', gloss: 0.5 },
];

type Look = { color?: PartDef['color']; mat?: PartDef['mat']; shade?: number };

/**
 * A closed fist around the grip point (inHand() in models/weapons.ts), both sides. Roughly round on purpose: it looks
 * right from every direction, whatever the wrist does during a swing.
 */
export const fist = (r: number, look: Look = {}): PartDef => ({
  shape: 'loft',
  bone: 'hand_L',
  path: [
    [0, 0.03, 0, r * 0.72, r * 0.72],
    [0, -0.03, 0.014, r * 0.98, r * 1.06],
    [0, -0.085, 0.026, r * 0.94, r * 1.08],
    [0, -0.125, 0.026, r * 0.5, r * 0.6],
  ],
  sides: 7,
  power: 2.5,
  capStart: 'flat',
  mirror: true,
  color: look.color ?? 'dark',
  mat: look.mat ?? 'leather',
  shade: look.shade,
});

/** Deep hood on the head bone: cloth cowl with a drawn-back tip, black opening, lit rim. `s` = overall scale. */
export const hood = (s: number, tip: [number, number], cloth: Look, rim: Look): PartDef[] => [
  {
    shape: 'loft',
    bone: 'head',
    path: [
      [0, -0.1 * s, 0.0, 0.112 * s, 0.115 * s],
      [0, 0.0, 0.012 * s, 0.136 * s, 0.148 * s],
      [0, 0.12 * s, 0.006 * s, 0.138 * s, 0.158 * s],
      [0, 0.2 * s, -0.03 * s, 0.112 * s, 0.134 * s],
      [0, 0.225 * s, -0.13 * s, 0.066 * s, 0.072 * s],
      [0, tip[0] * s, tip[1] * s, 0.006, 0.008],
    ],
    sides: 12,
    subdiv: 0,
    ...cloth,
  },
  { shape: 'loft', bone: 'head', path: [[0, -0.075 * s, 0.115 * s, 0.05 * s, 0.03 * s], [0, 0.01 * s, 0.142 * s, 0.082 * s, 0.032 * s], [0, 0.085 * s, 0.144 * s, 0.076 * s, 0.03 * s], [0, 0.145 * s, 0.128 * s, 0.03 * s, 0.024 * s]], side: [1, 0, 0], sides: 9, subdiv: 1, color: 0x0d0a12, mat: 'leather' },
  { shape: 'loft', bone: 'head', path: [[0, 0.172 * s, 0.152 * s, 0.024 * s, 0.016 * s], [0.07 * s, 0.118 * s, 0.148 * s, 0.022 * s, 0.017 * s], [0.098 * s, 0.03 * s, 0.13 * s, 0.022 * s, 0.018 * s], [0.074 * s, -0.07 * s, 0.112 * s, 0.018 * s, 0.016 * s], [0.02 * s, -0.112 * s, 0.118 * s, 0.012 * s, 0.012 * s]], sides: 6, subdiv: 1, mirror: true, ...rim },
];

/** Two luminous eyes on the head bone at height y / depth z. */
export const eyes = (y: number, z: number, x = 0.034, r = 0.013): PartDef => ({ shape: 'loft', bone: 'head', path: [[x - 0.024, y - 0.004, z, r * 0.5, r * 0.5], [x, y, z + 0.002, r * 1.15, r * 0.8], [x + 0.026, y + 0.012, z - 0.012, r * 0.3, r * 0.3]], sides: 5, color: 'accent', emissive: 1, mirror: true });

/** Rows of leaves / feathers / rags on a chain bone, facing backwards (capes). */
export const BACK_ARC: [number, number] = [118, 242];
