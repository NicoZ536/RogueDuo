/**
 * Paladin — a tower with the sun behind it: ivory enamelled plate with gilt edges, long tabard, a turning halo with rays
 * behind the winged helm. Broad and closed where the Vernichter is jagged; lapis lining keeps the ivory from going flat.
 */
import { CLASS_WEAPONS } from '../../../../shared/ids';
import { arm, boot, leg, tine, torso } from '../../anatomy';
import { radial } from '../../compose';
import { registerModelRecipe } from '../../registry';
import type { ModelRecipe, PartDef } from '../../types';
import { weaponSets } from '../../weapons';
import './anim/paladin';
import { HERO_BODY } from './proportions';
import { GILT, eclipseSeal, fist } from './shared';
import './weapons/paladin';

const IVORY = 0xb3a88f;
const LAPIS = 0x2f4d82;

const paladin: ModelRecipe = {
  archetype: 'humanoid',
  proportions: HERO_BODY.paladin,
  palette: { base: IVORY, secondary: LAPIS, metal: 0xb9b3a6, skin: 0xc79a72, accent: 0xffcf4a, dark: 0x34303c, bone: 0xe9dfc6 },
  glow: 1.9,
  height: 2.1,
  shadowRadius: 0.64,
  anim: { walkSpeed: 1.6, runSpeed: 4.5, lean: 6 },
  chains: [
    { name: 'cape', bone: 'chest', pos: [0, 0.17, -0.19], dir: [0, -1, -0.24], segments: 4, segLen: 0.28, stiffness: 34, damping: 6.5, drag: 1.3, sway: 2.6, hang: 0.6 },
    { name: 'tabard', bone: 'hips', pos: [0, 0.03, 0.17], dir: [0, -1, 0.06], segments: 3, segLen: 0.24, stiffness: 50, damping: 7.5, drag: 0.8, sway: 1.6, hang: 0.6 },
  ],
  spinners: [{ name: 'halo', bone: 'chest', pos: [0, 0.4, -0.25], spin: 14, bob: 0.012, bobHz: 0.35, tilt: [62, 0] }],
  parts: [
    // ── body ──────────────────────────────────────────────────────────────────────────────────────────────
    torso(
      [
        [0, -0.1, 0, 0.165, 0.13],
        [0, 0.02, 0, 0.185, 0.14],
        [0, 0.15, 0, 0.165, 0.13],
        [0, 0.34, 0.01, 0.23, 0.165],
        [0, 0.52, 0.01, 0.245, 0.17],
        [0, 0.62, 0, 0.13, 0.11],
      ],
      ['hips', 'hips', 'spine', 'chest', 'chest', 'chest'],
      { color: 'dark', mat: 'cloth' },
    ),
    // barrel cuirass with a sun boss, gilt neck and waist line
    { shape: 'loft', bone: 'chest', path: [[0, -0.17, 0.01, 0.19, 0.15], [0, -0.03, 0.035, 0.26, 0.205], [0, 0.11, 0.03, 0.282, 0.208], [0, 0.22, 0.0, 0.235, 0.165], [0, 0.27, -0.005, 0.16, 0.125]], sides: 12, subdiv: 1, power: 2.35, color: 'base', mat: 'metal', gloss: 0.55 },
    { shape: 'loft', bone: 'chest', path: [[0.02, 0.21, 0.15, 0.02, 0.016], [0.07, 0.1, 0.225, 0.02, 0.016], [0.075, -0.04, 0.225, 0.018, 0.016], [0.045, -0.16, 0.15, 0.016, 0.014]], sides: 5, color: GILT, mat: 'metal', gloss: 0.7, mirror: true },
    { shape: 'cyl', bone: 'chest', r: 0.075, h: 0.04, sides: 14, pos: [0, 0.06, 0.232], rot: [84, 0, 0], color: GILT, mat: 'metal', gloss: 0.7 },
    { shape: 'sphere', bone: 'chest', r: 0.05, detail: 1, squash: [1, 1, 0.6], pos: [0, 0.062, 0.25], color: 'accent', emissive: 1 },
    ...[-0.03, -0.11].map((y, i): PartDef => ({ shape: 'lathe', bone: 'spine', profile: [[0.182 - i * 0.004, -0.05], [0.206 - i * 0.006, -0.01], [0.176, 0.045]], sides: 12, squash: [1, 0.79], pos: [0, 0.1 + y, 0.004], color: 'base', mat: 'metal', shade: 0.88 - i * 0.06 })),
    { shape: 'lathe', bone: 'hips', profile: [[0.19, -0.04], [0.212, 0], [0.19, 0.04]], sides: 14, squash: [1, 0.79], pos: [0, 0.045, 0], color: GILT, mat: 'metal', gloss: 0.6 },
    // tassets on both thighs
    { shape: 'shell', bone: 'thigh_L', r: [0.162, 0.34, 0.17], az: [15, 165], pol: [54, 118], thickness: 0, segs: [7, 3], pos: [0, 0.17, 0], color: 'base', mat: 'metal', shade: 0.94, mirror: true },
    { shape: 'shell', bone: 'thigh_L', r: [0.169, 0.35, 0.177], az: [15, 165], pol: [110, 120], thickness: 0, segs: [7, 2], pos: [0, 0.17, 0], color: GILT, mat: 'metal', gloss: 0.6, mirror: true },
    // tabard: lapis with an ivory sun field and gilt hem
    { shape: 'ribbon', bone: '', chain: 'tabard', width: 0.25, width2: 0.29, cols: 6, folds: 1.5, foldDepth: 0.02, color: 'secondary', dye: true },
    { shape: 'cyl', bone: 'tabard_1', r: 0.075, h: 0.05, sides: 12, pos: [0, -0.06, 0.01], rot: [88, 0, 0], color: GILT, mat: 'metal', gloss: 0.6 },
    { shape: 'box', bone: 'tabard_2', size: [0.29, 0.04, 0.062], pos: [0, -0.2, 0.014], rot: [-3, 0, 0], color: GILT, mat: 'metal', gloss: 0.6 },
    // ── cape: ivory outside, broad gilt hem, the seal between the shoulders ───────────────────────────────
    { shape: 'ribbon', bone: '', chain: 'cape', width: 0.6, width2: 0.92, cols: 11, folds: 3, foldDepth: 0.055, bow: 0.12, rows: 2, color: 'secondary', dye: true },
    ...eclipseSeal('cape_1', 0.15, [0, -0.13, -0.11], -76),
    // ── pauldrons: round, two lames, gilt rims; a sun fin on the left ─────────────────────────────────────
    { shape: 'lathe', bone: 'chest', profile: [[0.226, -0.03], [0.21, 0.02], [0.14, 0.058], [0.05, 0.07], [0.0, 0.07]], sides: 12, squash: [0.92, 1.05], pos: [0.325, 0.235, 0], rot: [0, 0, -22], color: 'base', mat: 'metal', gloss: 0.5, mirror: true },
    { shape: 'lathe', bone: 'chest', profile: [[0.216, -0.055], [0.262, -0.036], [0.206, 0.012]], sides: 12, squash: [0.92, 1.05], pos: [0.325, 0.235, 0], rot: [0, 0, -22], color: GILT, mat: 'metal', gloss: 0.7, mirror: true },
    { shape: 'cyl', bone: 'chest', r: 0.075, h: 0.03, sides: 10, pos: [0.352, 0.302, 0], rot: [0, 0, -22], color: GILT, mat: 'metal', gloss: 0.7, mirror: true },
    { shape: 'cyl', bone: 'chest', r: 0.042, h: 0.04, sides: 8, pos: [0.355, 0.309, 0], rot: [0, 0, -22], color: 'secondary', mat: 'metal', gloss: 0.7, mirror: true },
    { shape: 'shell', bone: 'upperarm_L', r: [0.19, 0.17, 0.21], az: [0, 360], pol: [62, 112], thickness: 0, segs: [10, 2], pos: [0.045, -0.03, 0], rot: [0, 0, -28], color: 'secondary', mat: 'metal', gloss: 0.4, mirror: true },
    { shape: 'shell', bone: 'upperarm_L', r: [0.155, 0.15, 0.17], az: [0, 360], pol: [64, 112], thickness: 0, segs: [10, 2], pos: [0.06, -0.12, 0], rot: [0, 0, -22], color: 'base', mat: 'metal', shade: 0.85, mirror: true },
    { shape: 'loft', bone: 'chest', path: [[0.16, 0.3, 0.02, 0.016, 0.05], [0.24, 0.42, 0.01, 0.018, 0.075], [0.36, 0.45, 0, 0.018, 0.07], [0.45, 0.38, 0, 0.012, 0.04]], side: [0, 0, 1], sides: 6, subdiv: 1, color: GILT, mat: 'metal', gloss: 0.7 },
    // ── helm: rounded, cross of light, gilt wings swept back ──────────────────────────────────────────────
    { shape: 'loft', bone: 'neck', path: [[0, -0.06, 0, 0.15, 0.135], [0, 0.05, 0, 0.108, 0.108]], sides: 10, color: GILT, mat: 'metal', gloss: 0.6 },
    { shape: 'loft', bone: 'head', path: [[0, -0.09, 0.02, 0.092, 0.108], [0, 0.0, 0.018, 0.124, 0.146], [0, 0.1, 0.008, 0.132, 0.154], [0, 0.2, -0.006, 0.11, 0.128], [0, 0.262, -0.014, 0.045, 0.055]], sides: 12, subdiv: 1, power: 2.15, color: 'base', mat: 'metal', gloss: 0.6 },
    { shape: 'loft', bone: 'head', path: [[0.112, 0.075, 0.088, 0.013, 0.013], [0.066, 0.07, 0.146, 0.015, 0.013], [0, 0.066, 0.168, 0.015, 0.013]], sides: 5, color: 'accent', emissive: 1, mirror: true },
    { shape: 'loft', bone: 'head', path: [[0, 0.06, 0.166, 0.012, 0.012], [0, -0.03, 0.168, 0.012, 0.012], [0, -0.08, 0.142, 0.006, 0.008]], sides: 5, color: 'accent', emissive: 1 },
    { shape: 'loft', bone: 'head', path: [[0, 0.11, 0.163, 0.02, 0.014], [0, 0.21, 0.115, 0.022, 0.02], [0, 0.275, 0.0, 0.02, 0.026], [0, 0.2, -0.13, 0.016, 0.02]], sides: 6, subdiv: 1, color: GILT, mat: 'metal', gloss: 0.7 },
    ...[0, 1, 2].map((i): PartDef => ({ shape: 'extrude', bone: 'head', outline: [[0, 0], [0.1 - i * 0.012, 0.02], [0.2 - i * 0.035, 0.1 - i * 0.01], [0.235 - i * 0.05, 0.2 - i * 0.04], [0.15 - i * 0.03, 0.13 - i * 0.02], [0.05, 0.075]], depth: 0.022, bevel: 0.006, pos: [0.118, 0.1 - i * 0.045, -0.01], rot: [0, 62 - i * 6, 14], color: GILT, mat: 'metal', gloss: 0.7, shade: 1.05 - i * 0.12, mirror: true })),
    // ── halo with rays (spinner) ──────────────────────────────────────────────────────────────────────────
    { shape: 'torus', bone: 'halo', r: 0.3, tube: 0.017, segs: 24, sides: 4, color: 'accent', emissive: 1 },
    { shape: 'torus', bone: 'halo', r: 0.345, tube: 0.01, segs: 24, sides: 3, color: GILT, mat: 'metal', gloss: 0.8 },
    ...radial({ shape: 'cone', bone: 'halo', r: 0.022, h: 0.11, sides: 3, rot: [90, 0, 0], color: GILT, mat: 'metal', gloss: 0.8 }, 12, 0.35),
    // ── arms ──────────────────────────────────────────────────────────────────────────────────────────────
    arm(0.32, 0.3, [0.085, 0.086, 0.066, 0.076, 0.056], { color: 'dark', mat: 'cloth', sides: 6 }),
    { shape: 'loft', bone: 'forearm_L', path: [[0, 0.055, -0.03, 0.05], [0, 0.0, -0.01, 0.09], [0, -0.12, 0, 0.096], [0, -0.26, 0, 0.074]], sides: 9, power: 2.2, capStart: 'round', capEnd: 'flat', color: 'base', mat: 'metal', gloss: 0.5, mirror: true },
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.078, -0.022], [0.093, 0.0], [0.078, 0.022]], sides: 10, pos: [0, -0.235, 0], color: GILT, mat: 'metal', gloss: 0.7, mirror: true },
    fist(0.062, { color: 'metal', mat: 'metal', shade: 0.8 }),
    // ── legs ──────────────────────────────────────────────────────────────────────────────────────────────
    leg(0.47, 0.44, [0.108, 0.106, 0.08, 0.088, 0.062], { color: 'dark', mat: 'cloth', sides: 6 }),
    { shape: 'loft', bone: 'shin_L', path: [[0, 0.1, 0.03, 0.062, 0.068], [0, 0.02, 0.045, 0.094, 0.098], [0, -0.08, 0.03, 0.074, 0.076]], sides: 8, power: 2.2, color: GILT, mat: 'metal', gloss: 0.6, mirror: true },
    { shape: 'loft', bone: 'shin_L', path: [[0, -0.05, 0.014, 0.088, 0.096], [0, -0.18, 0.008, 0.096, 0.103], [0, -0.38, 0.0, 0.07, 0.078]], sides: 9, power: 2.2, capStart: 'flat', capEnd: 'flat', color: 'base', mat: 'metal', gloss: 0.5, mirror: true },
    boot(0.34, 0.076, 0.094, { color: 'base', mat: 'metal', shade: 0.8 }),
    tine('foot_L', [[0, -0.02, 0.2], [0, 0.01, 0.27], [0, 0.05, 0.31]], 0.03, { color: GILT, mat: 'metal', mirror: true, sides: 5, subdiv: 0 }),
  ],
  weapons: weaponSets(CLASS_WEAPONS.paladin),
  portrait: { yaw: 20, center: 0.56, zoom: 1.05 },
};

registerModelRecipe('paladin', paladin);
