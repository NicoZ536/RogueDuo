/**
 * Druidin — the wood walks: a wide crown of antlers, copper hair in a heavy braid, a mantle and a cape of overlapping
 * leaves that turn from moss to autumn gold, bare arms with bark bracers. Uneven and grown, never tailored.
 */
import { CLASS_WEAPONS } from '../../../../shared/ids';
import { arm, boot, leg, tine, torso, tufts } from '../../anatomy';
import { registerModelRecipe } from '../../registry';
import type { ModelRecipe, PartDef } from '../../types';
import { weaponSets } from '../../weapons';
import './anim/druidin';
import { HERO_BODY } from './proportions';
import { eclipseSeal, eyes, fist } from './shared';
import './weapons/druidin';

const HAIR = 0x693322;
const LEAF = 0x4f6230;
const AUTUMN = 0x8a6b34;
const BARK = 0x5d4532;

const leaves = (bone: string, c: [number, number, number], rx: number, rz: number, rows: Parameters<typeof tufts>[4], color: number, seed: number, arc?: [number, number], legs?: number): PartDef => ({ ...tufts(bone, c, rx, rz, rows, { color, mat: 'foliage', seed, vary: 0.45, ...(arc ? { arc } : {}) }), ...(legs ? { legs } : {}) });

/** One antler: beam plus tines (left side, mirrored). */
const antler: PartDef[] = [
  tine('head', [[0.084, 0.165, -0.01], [0.17, 0.31, -0.05], [0.31, 0.42, -0.07], [0.42, 0.56, -0.02], [0.45, 0.74, 0.05]], 0.03, { mirror: true, sides: 6 }),
  tine('head', [[0.15, 0.3, -0.045], [0.17, 0.4, 0.06], [0.16, 0.5, 0.13]], 0.022, { mirror: true, sides: 5 }),
  tine('head', [[0.29, 0.41, -0.07], [0.31, 0.5, 0.02], [0.29, 0.62, 0.08]], 0.021, { mirror: true, sides: 5 }),
  tine('head', [[0.32, 0.43, -0.07], [0.42, 0.46, -0.13], [0.55, 0.55, -0.14]], 0.02, { mirror: true, sides: 5 }),
];

const druidin: ModelRecipe = {
  archetype: 'humanoid',
  proportions: HERO_BODY.druidin,
  palette: { base: 0x47552f, secondary: LEAF, metal: 0xb48a48, skin: 0xcf9a72, accent: 0x9cf25a, dark: 0x3c2c22, bone: 0xe6d9ba },
  glow: 1.7,
  height: 2.0,
  shadowRadius: 0.52,
  anim: { walkSpeed: 1.7, runSpeed: 4.6, lean: 8 },
  chains: [
    { name: 'cape', bone: 'chest', pos: [0, 0.14, -0.13], dir: [0, -1, -0.3], segments: 4, segLen: 0.25, stiffness: 32, damping: 5.8, drag: 1.4, sway: 3.5, hang: 0.6 },
    { name: 'braid', bone: 'head', pos: [0.02, 0.06, -0.12], dir: [0.02, -1, -0.32], segments: 5, segLen: 0.13, stiffness: 40, damping: 5.5, drag: 1.3, sway: 3, hang: 0.6 },
    { name: 'skirt', bone: 'hips', pos: [0.05, 0.02, 0.12], dir: [0.12, -1, 0.14], segments: 3, segLen: 0.21, stiffness: 46, damping: 7, drag: 0.9, sway: 2.5, hang: 0.5 },
  ],
  parts: [
    // ── body: laced bodice over a linen shift ─────────────────────────────────────────────────────────────
    torso(
      [
        [0, -0.1, 0, 0.15, 0.12],
        [0, 0.03, 0, 0.135, 0.108],
        [0, 0.15, 0, 0.108, 0.088],
        [0, 0.31, 0.01, 0.148, 0.12],
        [0, 0.42, 0.004, 0.152, 0.1],
        [0, 0.5, 0, 0.07, 0.065],
      ],
      ['hips', 'hips', 'spine', 'chest', 'chest', 'chest'],
      { color: 'skin', mat: 'skin', power: 2.2 },
    ),
    { shape: 'loft', bone: 'chest', path: [[0, -0.2, 0.002, 0.118, 0.096], [0, -0.1, 0.006, 0.13, 0.108], [0, 0.01, 0.016, 0.158, 0.132], [0, 0.07, 0.014, 0.155, 0.122]], sides: 11, power: 2.2, capStart: 'flat', capEnd: 'flat', color: 'dark', mat: 'leather', shade: 1.3 },
    ...[-0.15, -0.07, 0.01].map((y, i): PartDef => ({ shape: 'loft', bone: 'chest', path: [[0.05, y + 0.02, 0.1 + i * 0.012, 0.009], [0, y - 0.012, 0.114 + i * 0.013, 0.009], [-0.05, y + 0.02, 0.1 + i * 0.012, 0.009]], sides: 4, color: 'metal', mat: 'metal', gloss: 0.6 })),
    // ── hips: root girdle, a leaf skirt that is longer on the left, linen below ───────────────────────────
    { shape: 'lathe', bone: 'hips', profile: [[0.3, -0.56], [0.27, -0.36], [0.2, -0.12], [0.145, 0.04]], sides: 24, lobes: 7, lobeDepth: 0.13, lobeFade: 0.9, lobeTwist: 14, squash: [1, 0.86], color: 'base', legs: 0.7, dye: true },
    leaves('hips', [0, 0, 0], 0.15, 0.12, [
      { y: -0.26, k: 1.6, n: 15, len: 0.3, droop: 76, w: 0.3 },
      { y: -0.12, k: 1.34, n: 14, len: 0.27, droop: 72, w: 0.32 },
      { y: 0.01, k: 1.08, n: 12, len: 0.22, droop: 64, w: 0.34 },
    ], LEAF, 11, undefined, 0.7),
    { shape: 'ribbon', bone: '', chain: 'skirt', width: 0.12, width2: 0.17, cols: 4, folds: 1, foldDepth: 0.016, jag: 0.7, color: 0x6e4a2a, mat: 'cloth' },
    { shape: 'loft', bone: 'hips', path: [[0.15, 0.05, 0, 0.022], [0.1, 0.035, 0.1, 0.026], [0, 0.03, 0.135, 0.024], [-0.1, 0.05, 0.1, 0.027], [-0.152, 0.045, 0, 0.022], [-0.1, 0.03, -0.1, 0.026], [0, 0.05, -0.128, 0.024], [0.1, 0.045, -0.1, 0.026], [0.15, 0.05, 0, 0.022]], sides: 6, color: BARK, mat: 'bark', capStart: 'none', capEnd: 'none' },
    { shape: 'crystal', bone: 'hips', r: 0.036, h: 0.085, pos: [0, 0.03, 0.158], color: 'accent', emissive: 1 },
    // ── cape of leaves: cloth carrier, rows of leaves on each bone, autumn towards the hem ────────────────
    { shape: 'ribbon', bone: '', chain: 'cape', width: 0.44, width2: 0.86, cols: 9, folds: 2, foldDepth: 0.05, bow: 0.12, jag: 0.8, color: 'base', shade: 0.85, dye: true },
    leaves('cape_1', [0, 0.04, 0.0], 0.32, 0.09, [{ y: 0, n: 7, len: 0.28, droop: 80, w: 0.3 }], LEAF, 21, [112, 248]),
    leaves('cape_2', [0, 0.04, 0.0], 0.37, 0.1, [{ y: 0.02, n: 8, len: 0.29, droop: 80, w: 0.3 }], 0x6d6a2f, 22, [110, 250]),
    leaves('cape_3', [0, 0.05, 0.0], 0.42, 0.11, [{ y: 0.02, n: 9, len: 0.3, droop: 80, w: 0.28 }], AUTUMN, 23, [108, 252]),
    ...eclipseSeal('cape_1', 0.085, [0, -0.1, -0.16], -74),
    // ── mantle: leaf collar, open at the throat ───────────────────────────────────────────────────────────
    leaves('chest', [0, 0, -0.015], 0.2, 0.165, [
      { y: 0.12, k: 1.18, n: 13, len: 0.25, droop: 50, w: 0.32 },
      { y: 0.19, k: 0.95, n: 12, len: 0.21, droop: 26, w: 0.34 },
    ], LEAF, 5, [42, 318]),
    leaves('chest', [0, 0, -0.015], 0.17, 0.14, [{ y: 0.235, k: 0.86, n: 10, len: 0.18, droop: 2, w: 0.32 }], AUTUMN, 9, [52, 308]),
    { shape: 'crystal', bone: 'chest', r: 0.03, h: 0.07, pos: [0, 0.12, 0.128], color: 'accent', emissive: 1 },
    // ── head: copper hair, leaf circlet, antlers ──────────────────────────────────────────────────────────
    { shape: 'cyl', bone: 'neck', r: 0.046, r2: 0.05, h: 0.13, pos: [0, 0.02, 0], color: 'skin', sides: 8 },
    { shape: 'loft', bone: 'head', path: [[0, -0.035, 0.035, 0.036, 0.042], [0, 0.03, 0.028, 0.079, 0.086], [0, 0.1, 0.016, 0.094, 0.1], [0, 0.17, 0.0, 0.08, 0.09]], sides: 9, subdiv: 1, color: 'skin' },
    { shape: 'lathe', bone: 'head', profile: [[0.1, -0.09], [0.134, 0.02], [0.136, 0.11], [0.1, 0.2], [0.0, 0.232]], sides: 16, lobes: 8, lobeDepth: 0.09, lobeTwist: 26, squash: [0.98, 1.02], pos: [0, 0.0, -0.034], color: HAIR, mat: 'fur' },
    tufts('head', [0, 0.165, -0.005], 0.075, 0.09, [{ y: 0.03, n: 6, len: 0.15, droop: 60, w: 0.27 }], { color: HAIR, seed: 4, arc: [-70, 70], vary: 0.25 }),
    { shape: 'loft', bone: 'head', path: [[0.1, 0.12, 0.03, 0.03, 0.036], [0.122, 0.0, 0.05, 0.034, 0.036], [0.13, -0.13, 0.06, 0.028], [0.105, -0.25, 0.09, 0.003]], sides: 5, subdiv: 1, color: HAIR, mat: 'fur', mirror: true },
    ...[0, 1, 2, 3, 4].map((i): PartDef => ({ shape: 'loft', bone: `braid_${i}`, path: [[0, 0.03, 0, 0.04 - i * 0.003], [0.014 * (i % 2 ? 1 : -1), -0.05, -0.015, 0.062 - i * 0.006], [0, -0.13, -0.035, 0.034 - i * 0.003]], sides: 6, color: HAIR, mat: 'fur', shade: 0.95 + (i % 2) * 0.12 })),
    { shape: 'torus', bone: 'braid_4', r: 0.034, tube: 0.012, segs: 8, sides: 4, pos: [0, -0.09, -0.028], color: 'metal', gloss: 0.7 },
    tufts('braid_4', [0, -0.11, -0.034], 0.018, 0.018, [{ y: 0, n: 5, len: 0.13, droop: 78, w: 0.24 }], { color: HAIR, seed: 6 }),
    leaves('head', [0, 0.125, -0.02], 0.128, 0.128, [{ y: 0.012, n: 13, len: 0.1, droop: -22, w: 0.34 }], AUTUMN, 31),
    ...antler,
    // seeds of light caught in the antlers
    ...[[0.445, 0.66, 0.03], [-0.29, 0.56, 0.055], [-0.52, 0.52, -0.14]].map((p): PartDef => ({ shape: 'crystal', bone: 'head', r: 0.022, h: 0.06, pos: p as [number, number, number], color: 'accent', emissive: 1 })),
    eyes(0.078, 0.116, 0.044, 0.011),
    // ── arms: bare, bark bracers with a glowing vine on the left ──────────────────────────────────────────
    arm(0.28, 0.27, [0.056, 0.053, 0.042, 0.046, 0.034], { color: 'skin', mat: 'skin', sides: 7 }),
    { shape: 'loft', bone: 'forearm_L', path: [[0, 0.01, 0, 0.05], [0.004, -0.07, 0, 0.064], [-0.004, -0.16, 0, 0.058], [0, -0.24, 0, 0.062]], sides: 7, capStart: 'flat', capEnd: 'flat', noise: [0.014, 14, 3], smooth: 30, color: BARK, mat: 'bark', mirror: true },
    { shape: 'loft', bone: 'forearm_L', path: [[0.05, 0.0, 0.03, 0.008], [0.0, -0.06, 0.07, 0.01], [-0.062, -0.11, 0.02, 0.01], [-0.02, -0.17, -0.06, 0.01], [0.056, -0.22, -0.02, 0.008]], sides: 4, subdiv: 1, color: 'accent', emissive: 0.9 },
    leaves('forearm_L', [0, -0.02, 0], 0.05, 0.05, [{ y: 0, n: 6, len: 0.12, droop: 58, w: 0.34 }], LEAF, 41),
    leaves('forearm_R', [0, -0.02, 0], 0.05, 0.05, [{ y: 0, n: 6, len: 0.12, droop: 58, w: 0.34 }], AUTUMN, 42),
    fist(0.042, { color: 'skin', mat: 'skin' }),
    // ── legs: wrapped calves, soft hide boots ─────────────────────────────────────────────────────────────
    leg(0.46, 0.43, [0.085, 0.082, 0.056, 0.062, 0.042], { color: 'skin', mat: 'skin', sides: 6 }),
    { shape: 'loft', bone: 'shin_L', path: [[0, 0.02, 0.02, 0.066, 0.066], [0, -0.08, 0.006, 0.072, 0.074], [0, -0.26, 0, 0.056, 0.058], [0, -0.38, 0, 0.056, 0.06]], sides: 7, capStart: 'flat', capEnd: 'flat', color: 'dark', mat: 'leather', shade: 1.35, mirror: true },
    boot(0.27, 0.053, 0.068, { color: 'dark', mat: 'leather', sides: 6, shade: 1.15 }),
  ],
  weapons: weaponSets(CLASS_WEAPONS.druidin),
  portrait: { yaw: -24, center: 0.58, zoom: 1.08 },
};

registerModelRecipe('druidin', druidin);
