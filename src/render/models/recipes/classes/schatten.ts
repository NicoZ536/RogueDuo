/**
 * Schatten — a coiled spring: crouched, hooded, narrow; long scarf tails draw the movement in the air behind the figure,
 * a ragged half cape hangs from one shoulder only. Everything is near-black leather, the scarf is the one loud colour.
 */
import { CLASS_WEAPONS } from '../../../../shared/ids';
import { arm, boot, leg, tine, torso } from '../../anatomy';
import { registerModelRecipe } from '../../registry';
import type { ModelRecipe, PartDef } from '../../types';
import { weaponSets } from '../../weapons';
import './anim/schatten';
import { HERO_BODY } from './proportions';
import { GILT, eclipseSeal, eyes, fist, hood } from './shared';
import './weapons/schatten';

const SCARF = 0x8248c8;
const STRAP = 0x6e4c38;

const schatten: ModelRecipe = {
  archetype: 'humanoid',
  proportions: HERO_BODY.schatten,
  palette: { base: 0x3b3647, secondary: SCARF, metal: 0x767c92, skin: 0xb98f78, accent: 0xd45bff, dark: 0x26212d, bone: 0xd9cdb4 },
  glow: 1.9,
  height: 1.9,
  shadowRadius: 0.5,
  anim: { walkSpeed: 1.8, runSpeed: 4.8, lean: 10 },
  chains: [
    { name: 'scarf', bone: 'chest', pos: [0.07, 0.24, -0.13], dir: [0.12, -0.42, -1], segments: 6, segLen: 0.17, rope: { gravity: 5.5, air: 3.4, shape: 0.35, weight: 0.5, flutter: 9, body: 0.2, floor: 0.12 } },
    { name: 'scarf2', bone: 'chest', pos: [-0.03, 0.22, -0.13], dir: [-0.16, -0.7, -1], segments: 5, segLen: 0.15, rope: { gravity: 5.5, air: 3.4, shape: 0.35, weight: 0.5, flutter: 11, body: 0.2, floor: 0.12 } },
    { name: 'cape', bone: 'chest', pos: [0.05, 0.17, -0.13], dir: [0.04, -1, -0.26], segments: 3, segLen: 0.23, stiffness: 36, damping: 6, drag: 1.4, sway: 3, hang: 0.7 },
    { name: 'flap', bone: 'hips', pos: [0.0, 0.02, -0.11], dir: [0, -1, -0.2], segments: 3, segLen: 0.17, stiffness: 44, damping: 6.5, drag: 1.3, sway: 2.5, hang: 0.6 },
  ],
  parts: [
    // ── body ──────────────────────────────────────────────────────────────────────────────────────────────
    torso(
      [
        [0, -0.1, 0, 0.135, 0.115],
        [0, 0.02, 0, 0.14, 0.11],
        [0, 0.15, 0, 0.118, 0.095],
        [0, 0.33, 0.005, 0.165, 0.118],
        [0, 0.44, 0, 0.165, 0.108],
        [0, 0.51, 0, 0.085, 0.075],
      ],
      ['hips', 'hips', 'spine', 'chest', 'chest', 'chest'],
      { color: 'dark', mat: 'leather' },
    ),
    // layered vest with a deep V, straps crossing over the chest
    { shape: 'loft', bone: 'chest', path: [[0, -0.18, 0.004, 0.135, 0.108], [0, -0.04, 0.012, 0.175, 0.135], [0, 0.09, 0.008, 0.19, 0.132], [0, 0.18, 0, 0.15, 0.105]], sides: 10, power: 2.3, color: 'base', mat: 'leather' },
    { shape: 'loft', bone: 'chest', path: [[0.155, 0.17, 0.05, 0.026, 0.014], [0.06, 0.05, 0.146, 0.028, 0.014], [-0.06, -0.09, 0.136, 0.028, 0.014], [-0.14, -0.18, 0.05, 0.026, 0.014]], side: [0.6, 0.8, 0], sides: 5, color: STRAP, mat: 'leather' },
    { shape: 'loft', bone: 'chest', path: [[-0.155, 0.17, -0.05, 0.024, 0.014], [-0.05, 0.05, -0.13, 0.026, 0.014], [0.06, -0.09, -0.115, 0.026, 0.014], [0.14, -0.18, -0.04, 0.024, 0.014]], side: [0.6, 0.8, 0], sides: 5, color: STRAP, mat: 'leather' },
    { shape: 'crystal', bone: 'chest', r: 0.034, h: 0.06, pos: [0.0, -0.02, 0.156], rot: [90, 0, 0], color: GILT, mat: 'metal', gloss: 0.8 },
    // belts: one level, one slanted, pouches and a row of throwing knives on the right hip
    { shape: 'lathe', bone: 'hips', profile: [[0.142, -0.03], [0.155, 0], [0.142, 0.03]], sides: 12, squash: [1, 0.8], pos: [0, 0.05, 0], color: STRAP, mat: 'leather' },
    { shape: 'lathe', bone: 'hips', profile: [[0.15, -0.026], [0.164, 0], [0.15, 0.026]], sides: 12, squash: [1, 0.8], pos: [0, -0.02, 0], rot: [0, 0, 11], color: STRAP, mat: 'leather', shade: 0.75 },
    { shape: 'rbox', bone: 'hips', size: [0.075, 0.09, 0.06], pos: [0.15, -0.04, 0.05], rot: [0, 28, 8], round: 0.6, color: STRAP, mat: 'leather', shade: 1.15 },
    ...[0, 1, 2].map((i): PartDef => ({ shape: 'extrude', bone: 'thigh_R', outline: [[-0.014, 0], [0.014, 0], [0.018, -0.05], [0, -0.16], [-0.018, -0.05]].reverse() as [number, number][], depth: 0.016, pos: [-0.098 + i * 0.004, -0.05, 0.04 - i * 0.045], rot: [0, -90 + i * 14, 0], color: 'metal', gloss: 0.8 })),
    { shape: 'cyl', bone: 'hips', r: 0.045, h: 0.035, sides: 10, pos: [0, 0.05, 0.125], rot: [90, 0, 0], color: GILT, mat: 'metal', gloss: 0.7 },
    // coat tails behind, split
    { shape: 'ribbon', bone: '', chain: 'flap', width: 0.3, width2: 0.5, cols: 9, folds: 2, foldDepth: 0.045, bow: 0.08, jag: 0.9, color: 'base' },
    // ── ragged half cape over the left shoulder ───────────────────────────────────────────────────────────
    { shape: 'ribbon', bone: '', chain: 'cape', width: 0.4, width2: 0.62, cols: 10, folds: 2.5, foldDepth: 0.05, bow: 0.11, rows: 2, jag: 1.1, color: 'dark', mat: 'cloth', shade: 1.35 },
    ...eclipseSeal('cape_1', 0.105, [0, -0.06, -0.075], -76),
    { shape: 'shell', bone: 'chest', r: [0.155, 0.14, 0.175], az: [0, 360], pol: [0, 96], thickness: 0, segs: [12, 4], pos: [0.215, 0.15, 0], rot: [0, 0, -24], color: 'base', mat: 'leather', shade: 1.15 },
    { shape: 'shell', bone: 'upperarm_L', r: [0.125, 0.13, 0.145], az: [0, 360], pol: [50, 106], thickness: 0, segs: [10, 3], pos: [0.03, -0.035, 0], rot: [0, 0, -20], color: 'base', mat: 'leather', shade: 0.95 },
    { shape: 'torus', bone: 'chest', r: 0.155, tube: 0.012, segs: 14, sides: 3, pos: [0.21, 0.138, 0], rot: [0, 0, -24], scale: [1, 1, 1.12], color: GILT, mat: 'metal', gloss: 0.7 },
    tine('chest', [[0.27, 0.27, -0.02], [0.33, 0.36, -0.06], [0.33, 0.45, -0.12]], 0.03, { color: 'metal', mat: 'metal', sides: 5 }),
    { shape: 'shell', bone: 'chest', r: [0.1, 0.09, 0.115], az: [0, 360], pol: [0, 100], thickness: 0, segs: [9, 3], pos: [-0.2, 0.155, 0], rot: [0, 0, 22], color: STRAP, mat: 'leather' },
    // ── scarf: heavy roll around the neck, two tails ──────────────────────────────────────────────────────
    { shape: 'lathe', bone: 'chest', profile: [[0.1, 0.13], [0.178, 0.17], [0.185, 0.225], [0.13, 0.285], [0.09, 0.27]], sides: 20, lobes: 5, lobeDepth: 0.12, lobeTwist: 40, squash: [1, 0.95], pos: [0, 0, 0.012], color: 'secondary', dye: true },
    { shape: 'ribbon', bone: '', chain: 'scarf', width: 0.12, width2: 0.21, thickness: 0.018, cols: 5, folds: 1.5, foldDepth: 0.028, rows: 1, jag: 0.8, color: 'secondary', dye: true },
    { shape: 'ribbon', bone: '', chain: 'scarf2', width: 0.1, width2: 0.17, thickness: 0.018, cols: 5, folds: 1.5, foldDepth: 0.024, rows: 1, jag: 0.9, color: 'secondary', dye: true, shade: 0.8 },
    // ── hood ──────────────────────────────────────────────────────────────────────────────────────────────
    ...hood(1.02, [0.1, -0.25], { color: 'base' }, { color: 'base', shade: 1.45 }),
    eyes(0.035, 0.172, 0.036, 0.015),
    { shape: 'loft', bone: 'head', path: [[0, -0.095, 0.1, 0.05, 0.04], [0, -0.05, 0.142, 0.064, 0.026], [0, -0.012, 0.158, 0.05, 0.014]], side: [1, 0, 0], sides: 7, color: 'secondary', dye: true, shade: 0.72 },
    // ── arms: wrapped, long bracers with a blade ridge ────────────────────────────────────────────────────
    arm(0.29, 0.28, [0.062, 0.06, 0.048, 0.054, 0.038], { color: 'dark', mat: 'leather', sides: 7 }),
    { shape: 'loft', bone: 'forearm_L', path: [[0, 0.0, 0, 0.056], [0, -0.06, 0, 0.066], [0, -0.18, 0, 0.058], [0, -0.25, 0, 0.05]], sides: 8, capStart: 'flat', capEnd: 'flat', color: STRAP, mat: 'leather', mirror: true },
    ...[-0.035, -0.215].map((y): PartDef => ({ shape: 'torus', bone: 'forearm_L', r: y > -0.1 ? 0.062 : 0.054, tube: 0.011, segs: 9, sides: 3, pos: [0, y, 0], color: GILT, mat: 'metal', gloss: 0.7, mirror: true })),
    fist(0.05, { color: 'dark', shade: 1.4 }),
    // ── legs: narrow, wrapped shins, soft pointed boots ───────────────────────────────────────────────────
    leg(0.46, 0.43, [0.092, 0.09, 0.062, 0.068, 0.046], { color: 'dark', mat: 'leather', sides: 7, shade: 1.25 }),
    { shape: 'loft', bone: 'shin_L', path: [[0, 0.07, 0.022, 0.056, 0.05], [0, 0.0, 0.035, 0.074, 0.07], [0, -0.09, 0.012, 0.072, 0.07], [0, -0.28, 0, 0.06, 0.06], [0, -0.36, 0, 0.056, 0.058]], sides: 8, capStart: 'flat', capEnd: 'flat', color: 'base', mat: 'leather', mirror: true },
    ...[-0.12, -0.24].map((y): PartDef => ({ shape: 'torus', bone: 'shin_L', r: 0.069 + (y + 0.24) * 0.06, tube: 0.011, segs: 9, sides: 3, pos: [0, y, 0], rot: [8, 0, 6], color: STRAP, mat: 'leather', mirror: true })),
    boot(0.29, 0.056, 0.07, { color: 'dark', mat: 'leather', sides: 6, shade: 1.2 }),
  ],
  weapons: weaponSets(CLASS_WEAPONS.schatten),
  portrait: { yaw: 26, center: 0.6, zoom: 1.0 },
};

registerModelRecipe('schatten', schatten);
