/**
 * The Nekromant's servants. Common sign: soul turquoise burning inside pale bone — so friend is told from foe at a
 * glance. Small bodies stay under 1500 triangles, the golem under 3500.
 */
import { tine, torso, tufts } from '../../../anatomy';
import { place } from '../../../compose';
import { registerModelRecipe } from '../../../registry';
import type { ModelRecipe, Palette, PartDef } from '../../../types';
import { SKELETON } from './moves';

const BONE = 0xd6c9a8;
const RAG = 0x34545a;
const PAL: Palette = { base: BONE, secondary: RAG, metal: 0x6d7078, skin: BONE, accent: 0x4ff0da, dark: 0x221f28, bone: BONE };

/** Skull with brow, cheek and jaw; eyes and the light behind them in the accent colour. */
const skull = (bone: string, s: number, pos: [number, number, number] = [0, 0, 0]): PartDef[] =>
  place(
    [
      { shape: 'loft', bone: '', path: [[0, -0.05, 0.062, 0.05, 0.04], [0, 0.005, 0.045, 0.078, 0.078], [0, 0.09, 0.0, 0.104, 0.116], [0, 0.17, -0.02, 0.09, 0.1], [0, 0.21, -0.025, 0.04, 0.05]], sides: 8, capStart: 'flat', capEnd: 'flat',  color: 'bone' },
      { shape: 'loft', bone: '', path: [[0.012, 0.045, 0.112, 0.014, 0.012], [0.042, 0.05, 0.106, 0.026, 0.018], [0.074, 0.062, 0.08, 0.012, 0.012]], sides: 4, capStart: 'flat', capEnd: 'flat',  color: 'accent', emissive: 1, mirror: true },
      { shape: 'loft', bone: '', path: [[0, -0.09, 0.03, 0.05, 0.02], [0, -0.1, 0.075, 0.044, 0.022], [0, -0.09, 0.11, 0.026, 0.018]], side: [1, 0, 0], sides: 6, color: 'bone', shade: 0.85 },
    ],
    { bone, pos, scale: s },
  );

/** Spine, ribs, pelvis and thin limbs of a walking skeleton. */
const frame: PartDef[] = [
  torso([[0, -0.04, 0, 0.03, 0.03], [0, 0.1, -0.02, 0.036, 0.034], [0, 0.24, -0.04, 0.036, 0.034], [0, 0.44, -0.035, 0.036, 0.034], [0, 0.52, 0, 0.034, 0.032]], ['hips', 'spine', 'spine', 'chest', 'chest'], { color: 'bone', mat: 'bone', sides: 6 }),
  { shape: 'loft', bone: 'hips', path: [[0.02, 0.0, 0.05, 0.03, 0.03], [0.11, 0.05, 0.0, 0.05, 0.036], [0.05, 0.05, -0.07, 0.026, 0.02]], sides: 5, capStart: 'flat', capEnd: 'flat',  color: 'bone', mirror: true },
  ...[0.14, 0.07, 0.0, -0.065].map((y, i): PartDef => ({ shape: 'loft', bone: 'chest', path: [[0.0, y + 0.02, -0.07, 0.014], [0.12 - i * 0.012, y + 0.02, -0.05, 0.02], [0.158 - i * 0.014, y - 0.01, 0.02, 0.02], [0.1 - i * 0.01, y - 0.035, 0.1 - i * 0.006, 0.018], [0.012, y - 0.03, 0.125 - i * 0.01, 0.012]], sides: 3, capStart: 'flat', capEnd: 'flat',  color: 'bone', mirror: true })),
  // the soul in the cage
  { shape: 'loft', bone: 'chest', path: [[0, -0.12, 0.01, 0.01], [0.01, -0.02, 0.015, 0.075], [-0.01, 0.09, 0.01, 0.05], [0.01, 0.2, 0.0, 0.004]], sides: 5, color: 'accent', emissive: 1 },
  { shape: 'loft', bone: 'chest', path: [[0.03, 0.19, 0.05, 0.016], [0.12, 0.21, 0.03, 0.02], [0.2, 0.2, -0.01, 0.028]], sides: 4, capStart: 'flat', capEnd: 'flat',  color: 'bone', mirror: true },
  { shape: 'loft', bone: 'upperarm_L', path: [[0, 0.03, 0, 0.044], [0, -0.05, 0, 0.026], [0, -0.22, 0, 0.022], [0, -0.27, 0, 0.034], [0, -0.32, 0, 0.022], [0, -0.51, 0, 0.026]], bones: ['upperarm_L', 'upperarm_L', 'upperarm_L', 'upperarm_L', 'forearm_L', 'forearm_L'], sides: 4, capStart: 'flat', capEnd: 'flat',  color: 'bone', mirror: true },
  { shape: 'loft', bone: 'hand_L', path: [[0, 0.01, 0, 0.026], [0, -0.06, 0.02, 0.046], [0, -0.12, 0.024, 0.028]], sides: 5, capStart: 'flat', capEnd: 'flat',  color: 'bone', mirror: true },
  { shape: 'loft', bone: 'thigh_L', path: [[0, 0.03, 0, 0.046], [0, -0.08, 0, 0.032], [0, -0.35, 0.01, 0.026], [0, -0.42, 0.014, 0.046], [0, -0.49, 0.004, 0.028], [0, -0.77, 0, 0.028]], bones: ['thigh_L', 'thigh_L', 'thigh_L', 'thigh_L', 'shin_L', 'shin_L'], sides: 4, capStart: 'flat', capEnd: 'flat',  color: 'bone', mirror: true },
  { shape: 'loft', bone: 'foot_L', path: [[0, 0.02, -0.05, 0.03, 0.036], [0, 0.0, 0.05, 0.044, 0.026], [0, -0.02, 0.16, 0.036, 0.012]], side: [1, 0, 0], sides: 4, capStart: 'flat', capEnd: 'flat',  color: 'bone', mirror: true },
];

const skelettkrieger: ModelRecipe = {
  archetype: 'humanoid',
  proportions: SKELETON,
  palette: PAL,
  glow: 1.9,
  height: 1.7,
  shadowRadius: 0.42,
  anim: { walkSpeed: 1.6, runSpeed: 4.6, lean: 12, set: 'summon_skelett' },
  chains: [{ name: 'rag', bone: 'chest', pos: [-0.05, 0.2, -0.09], dir: [-0.05, -1, -0.24], segments: 3, segLen: 0.2, stiffness: 34, damping: 5, drag: 1.6, sway: 4, hang: 0.7 }],
  parts: [
    ...frame,
    ...skull('head', 1.08),
    // remains of a uniform: a rag of a cape, a dented pauldron, a helmet with one horn
    { shape: 'ribbon', bone: '', chain: 'rag', width: 0.24, width2: 0.36, cols: 6, folds: 1.5, foldDepth: 0.03, bow: 0.05, jag: 1.2, color: 'secondary' },
    { shape: 'shell', bone: 'chest', r: [0.13, 0.115, 0.145], az: [0, 360], pol: [0, 96], thickness: 0, segs: [9, 3], pos: [-0.21, 0.17, 0], rot: [0, 0, 22], color: 'metal' },
    tine('chest', [[-0.25, 0.27, 0], [-0.32, 0.36, -0.03], [-0.32, 0.46, -0.08]], 0.03, { sides: 4, subdiv: 0 }),
    { shape: 'shell', bone: 'head', r: [0.122, 0.13, 0.136], az: [0, 360], pol: [0, 84], thickness: 0, segs: [10, 3], pos: [0, 0.105, -0.012], rot: [-14, 0, 0], color: 'metal' },
    tine('head', [[0.1, 0.17, 0], [0.19, 0.24, 0.01], [0.21, 0.36, 0.05]], 0.034, { sides: 5, subdiv: 0 }),
    tufts('hips', [0, 0, 0], 0.1, 0.09, [{ y: 0.03, n: 9, len: 0.24, droop: 78, w: 0.34 }], { color: 'secondary', mat: 'cloth', seed: 3 }),
    // notched sword, splintered round shield
    ...place(
      [
        { shape: 'extrude', bone: '', outline: [[0.045, 0.1], [0.05, 0.36], [0.03, 0.42], [0.052, 0.48], [0.044, 0.72], [0.0, 0.88], [-0.045, 0.7], [-0.05, 0.1]], depth: 0.032, bevel: 0.018, color: 0x8f9096, mat: 'metal', gloss: 0.6 },
        { shape: 'box', bone: '', size: [0.2, 0.04, 0.05], pos: [0, 0.09, 0], color: 'metal' },
        { shape: 'loft', bone: '', path: [[0, -0.12, 0, 0.022], [0, 0.08, 0, 0.02]], sides: 5, color: 'dark', mat: 'leather' },
      ],
      { bone: 'hand_R', pos: [0, -0.07, 0.03], rot: [90, 0, 0] },
    ),
    ...place(
      [
        { shape: 'extrude', bone: '', outline: [[0.0, -0.27], [0.17, -0.22], [0.27, -0.05], [0.25, 0.12], [0.14, 0.14], [0.12, 0.25], [-0.08, 0.26], [-0.24, 0.13], [-0.26, -0.08], [-0.14, -0.24]], depth: 0.035, bevel: 0.01, color: 0x5a4636, mat: 'wood' },
        { shape: 'extrude', bone: '', outline: [[-0.27, -0.03], [0.27, -0.03], [0.26, 0.03], [-0.26, 0.03]], depth: 0.05, color: 'metal' },
        { shape: 'sphere', bone: '', r: 0.07, detail: 0, squash: [1, 1, 0.6], pos: [0, 0, 0.03], color: 'metal' },
      ],
      { bone: 'hand_L', pos: [0, -0.04, 0.08] },
    ),
  ],
  portrait: { yaw: 24, center: 0.58, zoom: 1.0 },
};

const skelettmagier: ModelRecipe = {
  archetype: 'humanoid',
  proportions: SKELETON,
  palette: PAL,
  glow: 1.9,
  height: 1.75,
  shadowRadius: 0.42,
  anim: { walkSpeed: 1.5, runSpeed: 4.4, lean: 9, set: 'summon_skelettmagier' },
  chains: [{ name: 'coat', bone: 'chest', pos: [0, 0.15, -0.1], dir: [0, -1, -0.25], segments: 4, segLen: 0.22, stiffness: 30, damping: 5, drag: 1.5, sway: 4, hang: 0.7 }],
  parts: [
    // the robe hides pelvis, lower ribs, collar bones and thighs
    ...frame.filter((_, i) => ![1, 4, 5, 7].includes(i)),
    ...skull('head', 1.0, [0, -0.01, 0.02]),
    // rag robe with a deep hood
    { shape: 'loft', bone: 'head', path: [[0, -0.09, -0.02, 0.125, 0.11], [0, 0.05, -0.035, 0.142, 0.138], [0, 0.17, -0.05, 0.118, 0.125], [0, 0.2, -0.17, 0.056, 0.06], [0, 0.1, -0.3, 0.006]], sides: 9, color: 'secondary' },
    { shape: 'lathe', bone: 'chest', profile: [[0.25, -0.02], [0.21, 0.12], [0.1, 0.24]], sides: 16, lobes: 6, lobeDepth: 0.12, squash: [1, 0.8], color: 'secondary', shade: 0.9 },
    { shape: 'lathe', bone: 'hips', profile: [[0.27, -0.6], [0.2, -0.3], [0.13, 0.04]], sides: 18, lobes: 6, lobeDepth: 0.16, lobeFade: 0.9, color: 'secondary', shade: 0.85, legs: 0.7 },
    { ...tufts('hips', [0, 0, 0], 0.26, 0.26, [{ y: -0.55, n: 11, len: 0.2, droop: 80, w: 0.4 }], { color: 'secondary', mat: 'cloth', seed: 9 }), legs: 0.7 },
    { shape: 'ribbon', bone: '', chain: 'coat', width: 0.3, width2: 0.56, cols: 7, folds: 2, foldDepth: 0.04, bow: 0.08, jag: 1.2, color: 'secondary', shade: 1.1 },
    // staff: a thigh bone with a burning skull
    ...place(
      [
        { shape: 'loft', bone: '', path: [[0, -0.8, 0, 0.03], [0, -0.7, 0, 0.02], [0.01, 0, 0, 0.022], [0, 0.6, 0, 0.026], [0, 0.68, 0, 0.044]], sides: 5, color: 'bone' },
        tine('', [[0.03, 0.62, 0], [0.13, 0.74, 0], [0.12, 0.92, 0]], 0.026, { sides: 4, subdiv: 0 }),
        tine('', [[-0.03, 0.62, 0], [-0.13, 0.74, 0], [-0.12, 0.92, 0]], 0.026, { sides: 4, subdiv: 0 }),
        { shape: 'loft', bone: '', path: [[0, 0.68, 0, 0.02], [0.01, 0.78, 0, 0.066], [-0.01, 0.9, 0, 0.04], [0.01, 1.08, 0, 0.003]], sides: 6, subdiv: 1, color: 'accent', emissive: 1 },
      ],
      { bone: 'hand_R', pos: [0, -0.07, 0.03], rot: [90, 0, 0] },
    ),
  ],
  portrait: { yaw: -22, center: 0.6, zoom: 1.0 },
};

// ── Knochengolem: a hill of bones on two fists ────────────────────────────────────────────────────────────
const golem: ModelRecipe = {
  archetype: 'heavy',
  proportions: { hipY: 0.66, spineY: 0.82, chestY: 1.08, chestZ: 0.06, neckY: 1.32, headY: 1.34, headZ: 0.26, shoulderW: 0.46, shoulderY: 1.3, upperArm: 0.44, foreArm: 0.46, thigh: 0.3, shin: 0.28, hipW: 0.2 },
  palette: { ...PAL, bone: 0xb0a07c, base: 0xb0a07c, dark: 0x2c2630 },
  glow: 1.9,
  height: 1.75,
  shadowRadius: 0.72,
  anim: { walkSpeed: 1.0, runSpeed: 2.6, lean: 4 },
  parts: [
    // dark sinew core, the soul shines between the ribs
    torso([[0, -0.12, 0, 0.2, 0.17], [0, 0.1, 0.0, 0.2, 0.17], [0, 0.36, 0.05, 0.36, 0.26], [0, 0.56, 0.06, 0.4, 0.28], [0, 0.72, 0.05, 0.2, 0.18]], ['hips', 'spine', 'chest', 'chest', 'chest'], { color: 'dark', mat: 'leather' }),
    { shape: 'loft', bone: 'chest', path: [[0, -0.16, 0.2, 0.05], [0, 0.0, 0.25, 0.15, 0.1], [0, 0.14, 0.24, 0.11, 0.08], [0, 0.26, 0.18, 0.02]], sides: 7, subdiv: 1, color: 'accent', emissive: 1 },
    ...[0.2, 0.08, -0.04, -0.15].map((y, i): PartDef => ({ shape: 'loft', bone: 'chest', path: [[0.04, y + 0.06, -0.26, 0.05], [0.33 - i * 0.03, y + 0.06, -0.16, 0.052], [0.43 - i * 0.035, y, 0.06, 0.05], [0.3 - i * 0.02, y - 0.05, 0.29, 0.044], [0.07, y - 0.03, 0.37 - i * 0.02, 0.026]], sides: 5, color: 'bone', mirror: true })),
    // spine of thorns
    ...([['spine', 0.05, -0.2, 0.3], ['chest', 0.06, -0.28, 0.42], ['chest', 0.26, -0.22, 0.46], ['chest', 0.38, -0.06, 0.36]] as const).map(([b, y, z, l]): PartDef => tine(b, [[0, y, z], [0, y + l * 0.5, z - l * 0.5], [0, y + l * 0.95, z - l * 0.6]], 0.07, { sides: 5, subdiv: 0 })),
    // shoulders: skulls of beasts grown together with horns
    { shape: 'loft', bone: 'chest', path: [[0.34, 0.22, 0.2, 0.09, 0.08], [0.42, 0.28, 0.08, 0.17, 0.16], [0.46, 0.3, -0.08, 0.2, 0.18], [0.42, 0.24, -0.22, 0.1, 0.1]], side: [1, 0, 0], sides: 9, color: 'bone', shade: 1.05, mirror: true },
    { shape: 'sphere', bone: 'chest', r: 0.036, detail: 0, pos: [0.5, 0.3, 0.17], color: 'accent', emissive: 1, mirror: true },
    { shape: 'sphere', bone: 'chest', r: 0.036, detail: 0, pos: [0.37, 0.31, 0.21], color: 'accent', emissive: 1, mirror: true },
    tine('chest', [[0.56, 0.4, -0.06], [0.72, 0.5, -0.08], [0.78, 0.7, 0.0], [0.7, 0.86, 0.1]], 0.075, { mirror: true, sides: 5, subdiv: 0 }),
    tine('chest', [[0.46, 0.46, -0.12], [0.52, 0.64, -0.2], [0.48, 0.8, -0.3]], 0.05, { mirror: true, sides: 5, subdiv: 0 }),
    ...skull('head', 1.7, [0, -0.02, -0.02]),
    // sutures and a crest break up the bare dome; seams between the grown-together skulls of the shoulders
    { shape: 'loft', bone: 'head', path: [[-0.02, 0.27, 0.13, 0.008], [0.03, 0.335, 0.03, 0.014, 0.012], [-0.03, 0.34, -0.09, 0.014, 0.012], [0.02, 0.27, -0.2, 0.006]], sides: 4, color: 'dark' },
    { shape: 'loft', bone: 'head', path: [[0.02, 0.33, 0.0, 0.006], [0.1, 0.29, 0.03, 0.012], [0.16, 0.19, 0.0, 0.006]], sides: 4, color: 'dark' },
    ...[[-0.06, 0.3, -0.06, 0.13], [0.05, 0.3, -0.11, 0.18], [-0.02, 0.26, -0.17, 0.14]].map(([x, y, z, l]): PartDef => tine('head', [[x as number, y as number, z as number], [(x as number) * 1.4, (y as number) + (l as number) * 0.8, (z as number) - (l as number) * 0.7]], 0.042, { sides: 4, subdiv: 0 })),
    { shape: 'loft', bone: 'chest', path: [[0.3, 0.36, 0.12, 0.008], [0.4, 0.452, 0.04, 0.016, 0.014], [0.5, 0.478, -0.06, 0.016, 0.014], [0.58, 0.41, -0.14, 0.006]], sides: 4, color: 'dark', mirror: true },
    { shape: 'loft', bone: 'chest', path: [[0.47, 0.475, -0.02, 0.006], [0.56, 0.42, 0.04, 0.013], [0.6, 0.31, 0.07, 0.006]], sides: 4, color: 'dark', mirror: true },
    tine('chest', [[0.36, 0.4, 0.04], [0.37, 0.54, 0.02], [0.34, 0.66, 0.06]], 0.05, { mirror: true, sides: 4, subdiv: 0 }),
    tine('head', [[0.13, 0.22, -0.04], [0.26, 0.3, -0.02], [0.3, 0.42, 0.12]], 0.05, { mirror: true, sides: 5, subdiv: 0 }),
    // arms: bundles of long bones, fists like boulders
    { shape: 'loft', bone: 'upperarm_L', path: [[0, 0.04, 0, 0.13], [0, -0.14, 0, 0.1], [0, -0.38, 0, 0.09], [0, -0.44, 0, 0.13], [0, -0.52, 0, 0.1], [0, -0.7, 0, 0.13], [0, -0.88, 0, 0.12]], bones: ['upperarm_L', 'upperarm_L', 'upperarm_L', 'forearm_L', 'forearm_L', 'forearm_L', 'forearm_L'], sides: 7, power: 2.6, color: 'bone', shade: 0.78, mirror: true },
    { shape: 'loft', bone: 'upperarm_L', path: [[-0.1, -0.02, 0.0, 0.05], [-0.1, -0.2, 0.05, 0.055], [-0.07, -0.42, 0.06, 0.03]], sides: 5, color: 'dark', mat: 'leather', mirror: true },
    { shape: 'loft', bone: 'forearm_L', path: [[0.1, 0.05, -0.02, 0.03], [0.13, -0.18, -0.02, 0.05], [0.12, -0.42, 0.0, 0.05], [0.09, -0.5, 0.02, 0.02]], sides: 5, color: 'bone', shade: 0.85, mirror: true },
    tine('forearm_L', [[0.05, 0.02, -0.08], [0.09, 0.08, -0.24], [0.08, 0.2, -0.36]], 0.06, { mirror: true, sides: 5, subdiv: 0 }),
    { shape: 'loft', bone: 'hand_L', path: [[0, 0.06, 0, 0.12], [0, -0.04, 0.03, 0.19, 0.17], [0, -0.16, 0.04, 0.17, 0.16], [0, -0.22, 0.04, 0.08]], sides: 8, power: 3, color: 'bone', mirror: true },
    ...[-0.1, 0, 0.1].map((x): PartDef => tine('hand_L', [[x, -0.08, 0.18], [x * 1.2, -0.12, 0.27], [x * 1.25, -0.2, 0.31]], 0.05, { mirror: true, sides: 4, subdiv: 0 })),
    // legs: short pillars
    { shape: 'loft', bone: 'thigh_L', path: [[0, 0.05, 0, 0.14], [0, -0.14, 0.01, 0.12], [0, -0.3, 0.02, 0.13], [0, -0.38, 0.01, 0.1], [0, -0.54, 0, 0.12]], bones: ['thigh_L', 'thigh_L', 'shin_L', 'shin_L', 'shin_L'], sides: 7, power: 2.6, color: 'bone', mirror: true },
    { shape: 'loft', bone: 'foot_L', path: [[0, 0.05, -0.12, 0.1, 0.09], [0, 0.02, 0.06, 0.14, 0.09], [0, -0.02, 0.22, 0.12, 0.05]], side: [1, 0, 0], sides: 7, color: 'bone', shade: 0.9, mirror: true },
    // graves he rose from: torn shrouds
    tufts('hips', [0, 0, 0], 0.22, 0.2, [{ y: 0.05, n: 12, len: 0.34, droop: 78, w: 0.36 }], { color: 'secondary', mat: 'cloth', seed: 21 }),
    tufts('chest', [0, 0.1, -0.02], 0.4, 0.28, [{ y: 0.2, n: 9, len: 0.3, droop: 70, w: 0.34 }], { color: 'secondary', mat: 'cloth', seed: 5, arc: [120, 240] }),
  ],
  portrait: { yaw: 24, center: 0.55, zoom: 1.0 },
};

// ── Geist: a face, two hands and a long breath ────────────────────────────────────────────────────────────
const geist: ModelRecipe = {
  archetype: 'floater',
  palette: { base: 0x5a9c98, secondary: 0x2d646c, metal: 0x6d7078, skin: 0xbfe9df, accent: 0x6ffbe8, dark: 0x153438, bone: 0xcfe8dc },
  glow: 1.8,
  height: 1.6,
  shadowRadius: 0.32,
  anim: { walkSpeed: 1.6, runSpeed: 5.5, lean: 18, hover: 0.12, bob: 0.07 },
  chains: [
    { name: 'veil', bone: 'chest', pos: [0, 0.16, -0.08], dir: [0, -0.6, -1], segments: 5, segLen: 0.19, rope: { gravity: 2.5, air: 3, shape: 0.5, weight: 0.5, flutter: 9, body: 0, floor: 0.2 } },
  ],
  parts: [
    // cowl
    { shape: 'loft', bone: 'head', path: [[0, -0.12, 0.0, 0.12, 0.11], [0, 0.0, 0.01, 0.145, 0.15], [0, 0.12, -0.01, 0.14, 0.15], [0, 0.2, -0.12, 0.07, 0.08], [0, 0.12, -0.3, 0.006]], sides: 10, subdiv: 1, color: 'base' },
    { shape: 'loft', bone: 'head', path: [[0, -0.09, 0.11, 0.05, 0.03], [0, 0.0, 0.138, 0.085, 0.034], [0, 0.09, 0.132, 0.06, 0.03]], side: [1, 0, 0], sides: 8, subdiv: 1, color: 'dark' },
    { shape: 'loft', bone: 'head', path: [[0.014, 0.022, 0.166, 0.012], [0.042, 0.032, 0.162, 0.022, 0.014], [0.07, 0.05, 0.146, 0.006]], sides: 5, color: 'accent', emissive: 1, mirror: true },
    { shape: 'loft', bone: 'head', path: [[0, -0.075, 0.142, 0.014, 0.01], [0, -0.05, 0.158, 0.022, 0.01], [0, -0.025, 0.162, 0.012, 0.008]], side: [1, 0, 0], sides: 5, color: 'accent', emissive: 1 },
    // body of cloth that thins out into nothing
    torso([[0, -0.1, 0, 0.13, 0.11], [0, 0.12, 0, 0.12, 0.1], [0, 0.36, 0, 0.17, 0.12], [0, 0.48, 0, 0.09, 0.08]], ['hips', 'hips', 'chest', 'chest'], { color: 'base', mat: 'cloth', sides: 9 }),
    { shape: 'loft', bone: 'hips', path: [[0, 0.02, 0, 0.14, 0.12], [0, -0.16, -0.02, 0.16, 0.14], [0, -0.4, -0.06, 0.11, 0.1], [0, -0.64, -0.12, 0.05, 0.05], [0, -0.84, -0.2, 0.004]], bones: ['hips', 'tail_0', 'tail_1', 'tail_2', 'tail_2'], sides: 9, color: 'secondary', mat: 'cloth' },
    tufts('tail_0', [0, 0, 0], 0.13, 0.12, [{ y: 0.0, n: 9, len: 0.3, droop: 80, w: 0.34 }], { color: 'base', mat: 'cloth', seed: 4 }),
    tufts('chest', [0, 0, 0], 0.17, 0.13, [{ y: 0.14, n: 11, len: 0.24, droop: 66, w: 0.36 }], { color: 'base', mat: 'cloth', seed: 6 }),
    { shape: 'ribbon', bone: '', chain: 'veil', width: 0.26, width2: 0.12, thickness: 0.02, cols: 5, folds: 1.5, foldDepth: 0.03, jag: 1, color: 'base', shade: 1.1 },
    // arms: sleeves with glowing claws
    { shape: 'loft', bone: 'upperarm_L', path: [[0, 0.03, 0, 0.055], [0, -0.24, 0, 0.05], [0, -0.3, 0, 0.055], [0, -0.48, 0, 0.09]], bones: ['upperarm_L', 'upperarm_L', 'forearm_L', 'forearm_L'], sides: 6, capEnd: 'flat', color: 'base', mirror: true },
    ...[-0.025, 0.005, 0.035].map((x): PartDef => tine('hand_L', [[x * 0.6, 0.02, 0], [x * 1.2, -0.08, 0.02], [x * 1.5, -0.17, 0.06]], 0.016, { color: 'accent', mirror: true, sides: 4, subdiv: 0 })).map((p): PartDef => ({ ...p, emissive: 1 })),
    { shape: 'crystal', bone: 'chest', r: 0.05, h: 0.14, pos: [0, 0.06, 0.12], color: 'accent', emissive: 1 },
  ],
  portrait: { yaw: 20, center: 0.6, zoom: 1.05 },
};

registerModelRecipe('summon_skelettkrieger', skelettkrieger);
registerModelRecipe('summon_skelettmagier', skelettmagier);
registerModelRecipe('summon_knochengolem', golem);
registerModelRecipe('summon_geist', geist);
