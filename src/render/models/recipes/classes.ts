/**
 * Player class recipes — "Kupferstich" look (docs/lookdev/A/LOOK.md): continuous lofted bodies, curved armour
 * shells, pleated cloth, one luminous accent. Silhouettes are built to read from the pitched top-down camera, where
 * head, shoulders, back and weapon carry everything:
 *   vernichter  — a black wedge: blued plate, ash-white fur mantle, great horns on the shoulders, oxblood cape
 *                 with the eclipse sewn on it, blood-red plume, huge weapon
 *   arkanistin  — a slender column of midnight cloth: silver hair, two tall collar wings, gilt hems, rune glyphs
 */
import { CLASS_WEAPONS } from '../../../shared/ids';
import { arm, boot, leg, tine, torso, tufts } from '../anatomy';
import { radial } from '../compose';
import { registerModelRecipe } from '../registry';
import type { ModelRecipe, PartDef } from '../types';
import { weaponSets } from '../weapons';

const GILT = 0xc99a50;
const DISC = 0x120d1a;

// ── Vernichter ─────────────────────────────────────────────────────────────────────────────────────────────

const vernichter: ModelRecipe = {
  archetype: 'humanoid',
  proportions: { hipY: 0.98, spineY: 1.12, chestY: 1.33, neckY: 1.6, headY: 1.68, shoulderW: 0.33, shoulderY: 1.54, upperArm: 0.32, foreArm: 0.3, hipW: 0.13, thigh: 0.46, shin: 0.44 },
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

// ── Arkanistin ─────────────────────────────────────────────────────────────────────────────────────────────

/** Angular rune glyphs (thin plates): outline points in the XY plane. */
const GLYPHS: [number, number][][] = [
  [[-0.035, -0.11], [-0.01, -0.11], [-0.01, -0.02], [0.05, 0.05], [0.03, 0.07], [-0.01, 0.025], [-0.01, 0.11], [-0.035, 0.11]],
  [[0, -0.12], [0.06, -0.02], [0.02, -0.02], [0.02, 0.12], [-0.02, 0.12], [-0.02, -0.02], [-0.06, -0.02]],
  [[-0.05, -0.1], [-0.02, -0.1], [0.05, 0.0], [-0.02, 0.1], [-0.05, 0.1], [0.012, 0.0]],
];
const glyph = (i: number): PartDef => ({ shape: 'extrude', bone: 'orbit', outline: GLYPHS[i % GLYPHS.length] as [number, number][], depth: 0.02, scale: 1.15, color: 'accent', emissive: 1, smooth: 0 });
const HAIR = 0xd8d3e6;

const arkanistin: ModelRecipe = {
  archetype: 'humanoid',
  proportions: { hipY: 1.0, spineY: 1.12, chestY: 1.28, neckY: 1.52, headY: 1.61, shoulderW: 0.165, shoulderY: 1.46, upperArm: 0.27, foreArm: 0.26, hipW: 0.085, thigh: 0.46, shin: 0.43 },
  palette: { base: 0x2f3768, secondary: 0x5c3a86, metal: 0xd9b063, skin: 0xecccb0, accent: 0x9a5cff, dark: 0x1c1932, bone: 0xf0e6cf },
  glow: 2.0,
  height: 2.0,
  shadowRadius: 0.52,
  anim: { walkSpeed: 1.6, runSpeed: 4.4, lean: 7 },
  chains: [
    { name: 'coat', bone: 'hips', pos: [0, 0.06, -0.14], dir: [0, -1, -0.34], segments: 4, segLen: 0.25, stiffness: 30, damping: 5.5, drag: 1.5, sway: 3.5 },
    { name: 'hair', bone: 'head', pos: [0, 0.12, -0.1], dir: [0, -1, -0.42], segments: 5, segLen: 0.14, stiffness: 38, damping: 5.5, drag: 1.4, sway: 3.5 },
    { name: 'sash', bone: 'hips', pos: [0.05, 0.03, 0.15], dir: [0.06, -1, 0.1], segments: 3, segLen: 0.2, stiffness: 46, damping: 7, drag: 0.9, sway: 2.5 },
  ],
  spinners: [
    { name: 'orbit', bone: 'chest', pos: [0, 0.14, 0], spin: 50, bob: 0.05, bobHz: 0.4, tilt: [8, 4] },
    { name: 'orbit2', bone: 'hips', pos: [0, 0.0, 0], spin: -34, bob: 0.04, bobHz: 0.3, tilt: [-10, 0] },
  ],
  parts: [
    // ── robe: deep pleats that spiral a little, darker lining band, gilt hem ──────────────────────────────
    { shape: 'lathe', bone: 'hips', profile: [[0.41, -0.92], [0.37, -0.66], [0.27, -0.34], [0.175, -0.04], [0.15, 0.09]], sides: 36, subdiv: 0, lobes: 9, lobeDepth: 0.12, lobeFade: 0.95, lobeTwist: 16, color: 'base' },
    { shape: 'lathe', bone: 'hips', profile: [[0.422, -0.945], [0.418, -0.86]], sides: 36, lobes: 9, lobeDepth: 0.12, color: 'metal' },
    { shape: 'lathe', bone: 'hips', profile: [[0.408, -0.82], [0.404, -0.795]], sides: 36, lobes: 9, lobeDepth: 0.12, lobeTwist: 1, color: 'metal', shade: 0.85 },
    // front panel with a line of runes
    { shape: 'loft', bone: 'hips', path: [[0, 0.03, 0.15, 0.06, 0.016], [0, -0.3, 0.27, 0.085, 0.016], [0, -0.6, 0.37, 0.1, 0.016], [0, -0.86, 0.43, 0.11, 0.016]], side: [1, 0, 0], sides: 6, power: 4, capStart: 'flat', capEnd: 'flat', color: 'secondary' },
    ...[0, 1, 2].map((i): PartDef => ({ shape: 'extrude', bone: 'hips', outline: GLYPHS[i] as [number, number][], depth: 0.02, scale: 0.72, pos: [0, -0.24 - i * 0.21, 0.268 + i * 0.072], rot: [-20, 0, 0], color: 'metal', gloss: 0.6, smooth: 0 })),
    { shape: 'ribbon', bone: '', chain: 'coat', width: 0.34, width2: 0.92, cols: 12, folds: 3, foldDepth: 0.06, bow: 0.12, rows: 2, jag: 0.35, color: 'secondary' },
    { shape: 'cyl', bone: 'coat_1', r: 0.125, h: 0.05, sides: 18, pos: [0, -0.12, -0.12], rot: [-71, 0, 0], color: DISC, mat: 'cloth' },
    { shape: 'torus', bone: 'coat_1', r: 0.142, tube: 0.017, segs: 16, sides: 4, pos: [0, -0.12, -0.13], rot: [-71, 0, 0], scale: [1, 1, 1], color: 'metal', gloss: 0.6 },
    { shape: 'ribbon', bone: '', chain: 'sash', width: 0.09, width2: 0.13, cols: 3, folds: 1, foldDepth: 0.012, color: 'metal', mat: 'cloth', jag: 0.4 },
    // ── slim torso, wide belt with a clasp ────────────────────────────────────────────────────────────────
    torso(
      [
        [0, -0.06, 0, 0.15, 0.12],
        [0, 0.07, 0, 0.118, 0.094],
        [0, 0.24, 0.008, 0.15, 0.115],
        [0, 0.4, 0.005, 0.165, 0.11],
        [0, 0.49, 0, 0.085, 0.075],
      ],
      ['hips', 'spine', 'chest', 'chest', 'chest'],
      { color: 'base', power: 2.2, sides: 12 },
    ),
    { shape: 'lathe', bone: 'hips', profile: [[0.158, -0.035], [0.17, 0.02], [0.128, 0.1]], sides: 16, squash: [1, 0.8], pos: [0, 0.04, 0], color: 'metal' },
    { shape: 'crystal', bone: 'hips', r: 0.045, h: 0.1, pos: [0, 0.06, 0.14], color: 'accent', emissive: 1 },
    { shape: 'loft', bone: 'chest', path: [[0, -0.12, 0.1, 0.03, 0.02], [0, 0.0, 0.13, 0.06, 0.02], [0, 0.13, 0.112, 0.072, 0.02]], side: [1, 0, 0], sides: 6, power: 3, color: 'secondary' },
    { shape: 'crystal', bone: 'chest', r: 0.036, h: 0.09, pos: [0, 0.15, 0.135], color: 'accent', emissive: 1 },
    // ── collar: two tall wings behind the head, gilt edged, open towards the camera ───────────────────────
    { shape: 'extrude', bone: 'chest', outline: [[0.0, 0], [0.15, 0.0], [0.3, 0.12], [0.37, 0.32], [0.34, 0.58], [0.25, 0.47], [0.13, 0.37], [0.03, 0.31]], depth: 0.024, bevel: 0.01, pos: [0.02, 0.14, -0.1], rot: [-14, 24, -6], color: 'secondary', mirror: true },
    { shape: 'loft', bone: 'chest', path: [[0.05, 0.45, -0.18, 0.014], [0.15, 0.49, -0.235, 0.015], [0.26, 0.58, -0.3, 0.015], [0.36, 0.69, -0.36, 0.004]], sides: 5, subdiv: 1, color: 'metal', gloss: 0.8, mirror: true },
    // mantle over the shoulders, scalloped like petals
    { shape: 'lathe', bone: 'chest', profile: [[0.27, 0.05], [0.245, 0.16], [0.09, 0.25]], sides: 32, subdiv: 1, lobes: 8, lobeDepth: 0.1, lobeFade: 0.9, squash: [1, 0.74], color: 'secondary', shade: 0.9 },
    { shape: 'lathe', bone: 'chest', profile: [[0.279, 0.036], [0.272, 0.075]], sides: 32, lobes: 8, lobeDepth: 0.1, squash: [1, 0.74], color: 'metal' },
    { shape: 'crystal', bone: 'upperarm_L', r: 0.035, h: 0.12, pos: [0.055, 0.075, 0], rot: [0, 0, -30], color: 'metal', gloss: 0.8, mirror: true },
    // ── head: silver hair falling in a long tail, crescent circlet ────────────────────────────────────────
    { shape: 'cyl', bone: 'neck', r: 0.044, r2: 0.048, h: 0.13, pos: [0, 0.03, 0], color: 'skin', sides: 8 },
    { shape: 'loft', bone: 'head', path: [[0, -0.035, 0.035, 0.036, 0.042], [0, 0.03, 0.028, 0.078, 0.085], [0, 0.1, 0.016, 0.094, 0.1], [0, 0.17, 0.0, 0.08, 0.09]], sides: 9, subdiv: 1, color: 'skin' },
    { shape: 'lathe', bone: 'head', profile: [[0.09, -0.05], [0.125, 0.03], [0.131, 0.11], [0.1, 0.2], [0.0, 0.235]], sides: 26, subdiv: 0, lobes: 13, lobeDepth: 0.07, lobeTwist: 20, squash: [0.96, 1.02], pos: [0, 0.0, -0.034], color: HAIR, mat: 'fur' },
    tufts('head', [0, 0.17, -0.01], 0.07, 0.085, [{ y: 0.03, n: 5, len: 0.15, droop: 62, w: 0.26 }], { color: HAIR, seed: 8, arc: [-62, 62], vary: 0.2 }),
    { shape: 'loft', bone: 'head', path: [[0.098, 0.12, 0.035, 0.026, 0.034], [0.118, 0.0, 0.05, 0.03, 0.034], [0.12, -0.14, 0.055, 0.024], [0.1, -0.28, 0.075, 0.003]], sides: 5, subdiv: 1, color: HAIR, mat: 'fur', mirror: true },
    { shape: 'ribbon', bone: '', chain: 'hair', width: 0.23, width2: 0.07, thickness: 0.08, cols: 7, folds: 2.5, foldDepth: 0.035, bow: 0.05, jag: 0.8, color: HAIR, mat: 'fur' },
    { shape: 'loft', bone: 'head', path: [[0.028, 0.075, 0.121, 0.008, 0.006], [0.05, 0.08, 0.112, 0.013, 0.009], [0.07, 0.087, 0.095, 0.004, 0.004]], sides: 5, color: 'accent', emissive: 1, mirror: true },
    { shape: 'torus', bone: 'head', r: 0.124, tube: 0.011, pos: [0, 0.142, -0.022], rot: [-9, 0, 0], color: 'metal', gloss: 0.8, segs: 16, sides: 3 },
    { shape: 'loft', bone: 'head', path: [[0.075, 0.27, 0.085, 0.003], [0.074, 0.2, 0.1, 0.013, 0.01], [0, 0.155, 0.115, 0.018, 0.012], [-0.074, 0.2, 0.1, 0.013, 0.01], [-0.075, 0.27, 0.085, 0.003]], side: [0, 0, 1], sides: 5, subdiv: 2, color: 'metal', gloss: 0.8 },
    { shape: 'crystal', bone: 'head', r: 0.024, h: 0.07, pos: [0, 0.215, 0.108], color: 'accent', emissive: 1 },
    // ── arms: fitted sleeve, wide bell cuff with a gilt edge ──────────────────────────────────────────────
    arm(0.27, 0.26, [0.058, 0.054, 0.044, 0.048, 0.036], { color: 'base', sides: 6 }),
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.15, -0.31], [0.11, -0.2], [0.056, -0.05]], sides: 14, subdiv: 0, lobes: 7, lobeDepth: 0.12, lobeFade: 1, color: 'base', shade: 1.12, mirror: true },
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.156, -0.325], [0.152, -0.285]], sides: 14, lobes: 7, lobeDepth: 0.12, color: 'metal', mirror: true },
    { shape: 'loft', bone: 'hand_L', path: [[0, 0.02, 0, 0.032, 0.026], [0, -0.05, 0.006, 0.042, 0.026], [0, -0.13, 0.014, 0.018, 0.014]], sides: 6, subdiv: 0, color: 'skin', mirror: true },
    // ── legs (mostly hidden) and pointed boots ────────────────────────────────────────────────────────────
    leg(0.46, 0.43, [0.072, 0.072, 0.054, 0.058, 0.044], { color: 'dark', mat: 'leather', sides: 5 }),
    boot(0.27, 0.05, 0.068, { color: 'dark', mat: 'leather', sides: 5 }),
    // ── orbiting rune glyphs (spinner bones) ──────────────────────────────────────────────────────────────
    ...radial(glyph(0), 1, 0.66, { y: 0.02 }),
    ...radial(glyph(1), 1, 0.66, { y: 0.06, startDeg: 120 }),
    ...radial(glyph(2), 1, 0.66, { y: -0.03, startDeg: 240 }),
  ],
  weapons: weaponSets(CLASS_WEAPONS.arkanistin),
  portrait: { yaw: -22, center: 0.58, zoom: 1.0 },
};

registerModelRecipe('vernichter', vernichter);
registerModelRecipe('arkanistin', arkanistin);
