/**
 * Vernichter — a black wedge: blued plate, ash-white fur mantle, great horns on the shoulders, oxblood cape with the
 * eclipse sewn on it, blood-red plume, huge weapon.
 */
import { CLASS_WEAPONS } from '../../../../shared/ids';
import { arm, boot, leg, tine, torso, tufts } from '../../anatomy';
import { registerModelRecipe } from '../../registry';
import type { ModelRecipe, PartDef } from '../../types';
import { weaponSets } from '../../weapons';
import './anim/vernichter';
import { HERO_BODY } from './proportions';
import { DISC, GILT } from './shared';
import './weapons/vernichter';

const vernichter: ModelRecipe = {
  archetype: 'humanoid',
  proportions: HERO_BODY.vernichter,
  palette: { base: 0x3a3c4a, secondary: 0x9e2530, metal: 0x4d5162, skin: 0xc79a72, accent: 0xff5a1e, dark: 0x2a2229, bone: 0xe4d8ba },
  glow: 1.9,
  height: 2.1,
  shadowRadius: 0.66,
  anim: { walkSpeed: 1.7, runSpeed: 4.6 },
  chains: [
    { name: 'cape', bone: 'chest', pos: [0, 0.2, -0.19], dir: [0, -1, -0.3], segments: 4, segLen: 0.29, stiffness: 34, damping: 6.5, drag: 1.4, sway: 3 },
    { name: 'plume', bone: 'head', pos: [0, 0.27, -0.06], dir: [0, -0.62, -0.8], segments: 3, segLen: 0.15, stiffness: 46, damping: 6, drag: 1.2, sway: 4 },
    { name: 'tabard', bone: 'hips', pos: [0, 0, 0.17], dir: [0, -1, 0.05], segments: 3, segLen: 0.18, stiffness: 55, damping: 8, drag: 0.7, sway: 1.5 },
  ],
  parts: [
    // ── body core ─────────────────────────────────────────────────────────────────────────────────────────
    torso(
      [
        [0, -0.1, 0, 0.165, 0.13],
        [0, 0.02, 0, 0.19, 0.145],
        [0, 0.15, 0, 0.165, 0.13],
        [0, 0.33, 0.01, 0.23, 0.165],
        [0, 0.52, 0.01, 0.26, 0.175],
        [0, 0.62, 0, 0.15, 0.12],
      ],
      ['hips', 'hips', 'spine', 'chest', 'chest', 'chest'],
      { color: 'dark', mat: 'leather' },
    ),
    leg(0.46, 0.44, [0.112, 0.112, 0.084, 0.092, 0.066], { color: 'dark', mat: 'leather', sides: 6 }),
    arm(0.32, 0.3, [0.092, 0.096, 0.074, 0.084, 0.062], { color: 'dark', mat: 'leather', sides: 6 }),
    // ── cuirass: a deep keel, gilt edge, ember seal ───────────────────────────────────────────────────────
    { shape: 'loft', bone: 'chest', path: [[0, -0.14, 0.012, 0.2, 0.16], [0, 0.0, 0.035, 0.275, 0.215], [0, 0.14, 0.025, 0.3, 0.21], [0, 0.25, 0.0, 0.24, 0.165]], sides: 10, subdiv: 1, power: 2.5, color: 'metal' },
    { shape: 'extrude', bone: 'chest', outline: [[0, -0.17], [0.035, 0.02], [0, 0.17], [-0.035, 0.02]], depth: 0.07, bevel: 0.02, pos: [0, 0.03, 0.225], rot: [-6, 0, 0], color: GILT, mat: 'metal', gloss: 0.7 },
    { shape: 'crystal', bone: 'chest', r: 0.042, h: 0.1, pos: [0, 0.06, 0.272], color: 'accent', emissive: 1 },
    ...[-0.02, -0.1].map((y, i): PartDef => ({ shape: 'lathe', bone: 'spine', profile: [[0.19 - i * 0.004, -0.05], [0.212 - i * 0.008, -0.01], [0.182, 0.045]], sides: 12, squash: [1, 0.78], pos: [0, 0.1 + y, 0.005], color: 'metal', shade: 0.9 - i * 0.08 })),
    { shape: 'lathe', bone: 'hips', profile: [[0.19, -0.035], [0.214, 0], [0.19, 0.035]], sides: 12, squash: [1, 0.77], pos: [0, 0.05, 0], color: GILT, mat: 'metal', gloss: 0.6, shade: 0.8 },
    { shape: 'cyl', bone: 'hips', r: 0.062, h: 0.05, sides: 12, pos: [0, 0.05, 0.165], rot: [90, 0, 0], color: DISC, mat: 'metal' },
    { shape: 'torus', bone: 'hips', r: 0.066, tube: 0.013, segs: 12, sides: 3, pos: [0, 0.05, 0.19], rot: [90, 0, 0], color: 'accent', emissive: 1 },
    // skirt of plates: outer thighs and back
    { shape: 'shell', bone: 'thigh_L', r: [0.165, 0.32, 0.17], az: [5, 175], pol: [56, 122], thickness: 0, segs: [7, 3], pos: [0.0, 0.17, 0], color: 'metal', shade: 0.92, mirror: true },
    { shape: 'shell', bone: 'thigh_L', r: [0.172, 0.33, 0.177], az: [5, 175], pol: [114, 124], thickness: 0, segs: [7, 2], pos: [0.0, 0.17, 0], color: GILT, mat: 'metal', gloss: 0.6, mirror: true },
    { shape: 'ribbon', bone: '', chain: 'tabard', width: 0.19, width2: 0.17, cols: 5, folds: 1, foldDepth: 0.016, jag: 0.4, color: 'secondary' },
    // ── fur mantle: ash-white, three rows of tufts ────────────────────────────────────────────────────────
    { shape: 'lathe', bone: 'chest', profile: [[0.27, 0.13], [0.31, 0.2], [0.25, 0.29], [0.12, 0.33]], sides: 14, subdiv: 1, squash: [1.12, 0.84], pos: [0, 0, -0.03], color: 0xa79c8e, mat: 'fur' },
    tufts('chest', [0, 0.0, -0.03], 0.31, 0.235, [
      { y: 0.18, k: 1.02, n: 20, len: 0.2, droop: 58, w: 0.32 },
      { y: 0.25, k: 0.9, n: 18, len: 0.19, droop: 34, w: 0.34 },
      { y: 0.31, k: 0.62, n: 13, len: 0.17, droop: 14, w: 0.36 },
    ], { color: 0xcfc5b4, seed: 3 }),
    // ── cape with the sewn eclipse ────────────────────────────────────────────────────────────────────────
    { shape: 'ribbon', bone: '', chain: 'cape', width: 0.62, width2: 1.02, cols: 12, folds: 3, foldDepth: 0.06, bow: 0.12, rows: 2, jag: 0.6, color: 'secondary' },
    { shape: 'cyl', bone: 'cape_1', r: 0.17, h: 0.05, sides: 20, pos: [0, -0.17, -0.13], rot: [-73, 0, 0], color: DISC, mat: 'cloth' },
    { shape: 'torus', bone: 'cape_1', r: 0.19, tube: 0.022, segs: 18, sides: 4, pos: [0, -0.17, -0.14], rot: [-73, 0, 0], scale: [1, 1, 1], color: GILT, mat: 'metal', gloss: 0.5 },
    // ── great helm: narrow, forward pointed visor, ember slit, gilt brow, plume ───────────────────────────
    { shape: 'loft', bone: 'neck', path: [[0, -0.05, 0, 0.13, 0.12], [0, 0.06, 0.0, 0.1, 0.1]], sides: 10, color: 'metal', shade: 0.85 },
    { shape: 'loft', bone: 'head', path: [[0, -0.09, 0.035, 0.08, 0.11], [0, 0.0, 0.03, 0.115, 0.15], [0, 0.1, 0.012, 0.128, 0.158], [0, 0.2, -0.008, 0.112, 0.138], [0, 0.265, -0.025, 0.055, 0.075]], sides: 12, subdiv: 1, power: 2.1, color: 'metal', shade: 1.08 },
    { shape: 'extrude', bone: 'head', outline: [[0, -0.15], [0.032, -0.02], [0.02, 0.09], [-0.02, 0.09], [-0.032, -0.02]], depth: 0.09, bevel: 0.03, pos: [0, 0.02, 0.165], rot: [-8, 0, 0], color: 'metal', shade: 1.15 },
    { shape: 'loft', bone: 'head', path: [[0.118, 0.105, 0.075, 0.012, 0.016], [0.07, 0.082, 0.155, 0.014, 0.018], [0.012, 0.062, 0.19, 0.012, 0.018]], sides: 5, subdiv: 1, color: 'accent', emissive: 1, mirror: true },
    { shape: 'loft', bone: 'head', path: [[0.136, 0.17, 0.02, 0.012, 0.022], [0.098, 0.135, 0.13, 0.014, 0.026], [0, 0.105, 0.196, 0.016, 0.03]], sides: 5, subdiv: 1, color: GILT, mat: 'metal', gloss: 0.7, mirror: true },
    { shape: 'loft', bone: 'head', path: [[0, 0.16, 0.13, 0.012, 0.02], [0, 0.265, 0.06, 0.016, 0.035], [0, 0.3, -0.04, 0.018, 0.04], [0, 0.24, -0.14, 0.012, 0.025]], sides: 6, subdiv: 1, color: GILT, mat: 'metal', gloss: 0.7 },
    { shape: 'ribbon', bone: '', chain: 'plume', width: 0.1, width2: 0.2, thickness: 0.09, cols: 6, folds: 2, foldDepth: 0.03, jag: 0.8, color: 'secondary', shade: 1.15, mat: 'fur' },
    // ── pauldrons: three lames, gilt rims, one great horn each ────────────────────────────────────────────
    // (the big lame rides on the chest so the silhouette stays calm while the arms swing)
    { shape: 'shell', bone: 'chest', r: [0.205, 0.17, 0.225], az: [0, 360], pol: [0, 92], thickness: 0, segs: [12, 4], pos: [0.385, 0.25, 0], rot: [0, 0, -20], color: 'metal', shade: 1.05, mirror: true },
    { shape: 'torus', bone: 'chest', r: 0.207, tube: 0.02, segs: 16, sides: 3, pos: [0.382, 0.244, 0], rot: [0, 0, -20], scale: [1, 1, 1.09], color: GILT, mat: 'metal', gloss: 0.7, mirror: true },
    { shape: 'shell', bone: 'upperarm_L', r: [0.18, 0.16, 0.195], az: [0, 360], pol: [52, 104], thickness: 0, segs: [12, 3], pos: [0.08, -0.05, 0], rot: [0, 0, -28], color: 'metal', shade: 0.92, mirror: true },
    { shape: 'shell', bone: 'upperarm_L', r: [0.15, 0.14, 0.165], az: [0, 360], pol: [58, 106], thickness: 0, segs: [12, 3], pos: [0.085, -0.125, 0], rot: [0, 0, -24], color: 'metal', shade: 0.82, mirror: true },
    tine('chest', [[0.44, 0.36, -0.01], [0.6, 0.38, -0.03], [0.75, 0.48, -0.03], [0.8, 0.66, 0.02], [0.75, 0.81, 0.09]], 0.078, { mirror: true, sides: 6 }),
    { shape: 'lathe', bone: 'chest', profile: [[0.088, -0.03], [0.1, 0.0], [0.084, 0.04]], sides: 10, pos: [0.465, 0.365, -0.012], rot: [0, 0, -72], color: GILT, mat: 'metal', gloss: 0.7, mirror: true },
    // ── gauntlets ─────────────────────────────────────────────────────────────────────────────────────────
    { shape: 'loft', bone: 'forearm_L', path: [[0, 0.05, -0.03, 0.05], [0, 0.0, -0.01, 0.098], [0, -0.12, 0, 0.105], [0, -0.27, 0, 0.078]], sides: 8, power: 2.3, capStart: 'round', capEnd: 'flat', color: 'metal', mirror: true },
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.084, -0.02], [0.096, 0.0], [0.084, 0.02]], sides: 10, pos: [0, -0.25, 0], color: GILT, mat: 'metal', gloss: 0.7, mirror: true },
    { shape: 'loft', bone: 'hand_L', path: [[0, 0.02, 0, 0.055, 0.06], [0, -0.06, 0.005, 0.068, 0.078], [0, -0.12, 0.01, 0.05, 0.06]], sides: 6, power: 2.6, color: 'metal', shade: 0.8, mirror: true },
    // ── legs: knee cops, greaves with a ridge, pointed sabatons ───────────────────────────────────────────
    { shape: 'loft', bone: 'shin_L', path: [[0, 0.1, 0.03, 0.07, 0.075], [0, 0.02, 0.045, 0.1, 0.105], [0, -0.08, 0.03, 0.078, 0.08]], sides: 8, power: 2.2, color: 'metal', shade: 1.1, mirror: true },
    { shape: 'loft', bone: 'shin_L', path: [[0, -0.06, 0.014, 0.092, 0.1], [0, -0.18, 0.008, 0.1, 0.108], [0, -0.38, 0.0, 0.074, 0.082]], sides: 9, power: 2.2, capStart: 'flat', capEnd: 'flat', color: 'metal', mirror: true },
    { shape: 'extrude', bone: 'shin_L', outline: [[0, -0.36], [0.02, -0.2], [0, 0.05], [-0.02, -0.2]], depth: 0.05, bevel: 0.015, pos: [0, 0.0, 0.105], color: GILT, mat: 'metal', gloss: 0.6, mirror: true },
    boot(0.38, 0.082, 0.098, { color: 'metal', shade: 0.85 }),
  ],
  weapons: weaponSets(CLASS_WEAPONS.vernichter),
  portrait: { yaw: 24, center: 0.56, zoom: 1.05 },
};

registerModelRecipe('vernichter', vernichter);
