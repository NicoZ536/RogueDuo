/**
 * The Druidin's companions: real animals drawn with moss, leaves and antler on them, a thread of green light in each —
 * warm fur against the grey, rotten beasts of the wood.
 */
import { tine, tufts } from '../../../anatomy';
import { radial } from '../../../compose';
import { registerModelRecipe } from '../../../registry';
import type { ModelRecipe, Palette, PartDef } from '../../../types';

const LEAF = 0x4f6230;
const AUTUMN = 0x94682c;
const PAL: Palette = { base: 0x625e5c, secondary: 0xa59a88, metal: 0xb48a48, skin: 0x5a4438, accent: 0x9cf25a, dark: 0x2c2320, bone: 0xe6d9ba };

interface Leg {
  /** Radii: shoulder / haunch x and z, knee, ankle, paw. */
  top: [number, number];
  knee: number;
  ankle: number;
  paw: [number, number, number];
  upper: number;
  lower: number;
}

/** Four lofted legs with paws and claws. */
const legs = (f: Leg, b: Leg, claws: number, color: PartDef['color'] = 'base'): PartDef[] =>
  (['F', 'B'] as const).flatMap((k): PartDef[] => {
    const g = k === 'B' ? b : f;
    const n = `leg_${k}L_`;
    const bend = k === 'B' ? -0.07 : -0.02;
    return [
      { shape: 'loft', bone: n + '0', path: [[0, 0.09, 0, g.top[0], g.top[1]], [0, -g.upper * 0.4, 0, g.top[0] * 0.8, g.top[1] * 0.8], [0, -g.upper + 0.03, bend, g.knee], [0, -g.upper - 0.06, bend, g.knee], [0, -g.upper - g.lower + 0.02, 0, g.ankle]], bones: [n + '0', n + '0', n + '0', n + '1', n + '1'], sides: 6, color, mat: 'fur', mirror: true },
      { shape: 'loft', bone: n + '2', path: [[0, 0.03, -g.paw[2] * 0.4, g.paw[0] * 0.8, g.paw[1]], [0, -0.01, g.paw[2] * 0.3, g.paw[0], g.paw[1]], [0, -0.04, g.paw[2] * 0.9, g.paw[0] * 0.8, g.paw[1] * 0.5]], side: [1, 0, 0], sides: 5, color: 'dark', mat: 'fur', mirror: true },
      ...(claws > 0 ? [-1, 1].map((s): PartDef => tine(n + '2', [[s * g.paw[0] * 0.5, -0.03, g.paw[2] * 0.8], [s * g.paw[0] * 0.55, -0.06, g.paw[2] * 0.8 + claws]], 0.018, { sides: 3, subdiv: 0, mirror: true })) : []),
    ];
  });

const wolf: ModelRecipe = {
  archetype: 'quadruped',
  proportions: { bodyY: 0.8, bodyLen: 0.94, legW: 0.15, upperLeg: 0.36, lowerLeg: 0.33, neckLen: 0.3, headRise: 0.16, tailSeg: 0.24 },
  palette: PAL,
  glow: 1.7,
  height: 1.15,
  shadowRadius: 0.6,
  anim: { walkSpeed: 1.9, runSpeed: 5.6, lean: 9 },
  parts: [
    { shape: 'loft', bone: 'body', path: [[0, 0.0, -0.62, 0.07, 0.08], [0, 0.02, -0.46, 0.15, 0.17], [0, 0.04, -0.14, 0.12, 0.13], [0, 0.01, 0.14, 0.16, 0.2], [0, 0.03, 0.34, 0.165, 0.21], [0, 0.08, 0.48, 0.11, 0.14]], bones: ['hips', 'hips', 'body', 'chest', 'chest', 'chest'], side: [1, 0, 0], sides: 9, subdiv: 1, color: 'base', mat: 'fur' },
    // pale throat and mane with leaves in it
    tufts('chest', [0, 0.06, 0.1], 0.15, 0.2, [{ y: 0.0, k: 1.08, n: 14, len: 0.24, droop: 50, w: 0.26 }], { color: 'secondary', mat: 'fur', seed: 4 }),
    tufts('chest', [0, 0.1, 0.04], 0.13, 0.2, [{ y: 0.06, k: 0.9, n: 12, len: 0.22, droop: 24, w: 0.34 }], { color: LEAF, mat: 'foliage', seed: 5 }),
    tufts('hips', [0, 0.12, 0.05], 0.1, 0.18, [{ y: 0, n: 9, len: 0.18, droop: 36, w: 0.34 }], { color: AUTUMN, mat: 'foliage', seed: 7 }),
    { shape: 'loft', bone: 'neck', path: [[0, -0.05, -0.12, 0.125, 0.16], [0, 0.02, 0.08, 0.1, 0.12], [0, 0.03, 0.24, 0.085, 0.095]], bones: ['chest', 'neck', 'head'], side: [1, 0, 0], sides: 8, color: 'base', mat: 'fur' },
    tufts('neck', [0, 0.03, 0.03], 0.1, 0.1, [{ y: 0.04, n: 11, len: 0.18, droop: 40, w: 0.26 }], { color: 'secondary', mat: 'fur', seed: 12 }),
    // head: broad brow, long snout, pricked ears, a sprig between them
    { shape: 'loft', bone: 'head', path: [[0, 0.01, -0.09, 0.075, 0.075], [0, 0.035, 0.01, 0.12, 0.1], [0, 0.005, 0.13, 0.082, 0.07], [0, -0.015, 0.26, 0.048, 0.044], [0, -0.012, 0.32, 0.034, 0.03]], side: [1, 0, 0], sides: 8, subdiv: 1, color: 'base', mat: 'fur' },
    { shape: 'loft', bone: 'head', path: [[0, 0.1, -0.02, 0.05, 0.03], [0, 0.085, 0.09, 0.05, 0.03], [0, 0.035, 0.22, 0.03, 0.024]], side: [1, 0, 0], sides: 6, color: 'secondary', mat: 'fur' },
    { shape: 'loft', bone: 'head', path: [[0.062, 0.07, 0.075, 0.012], [0.085, 0.082, 0.05, 0.022], [0.098, 0.09, 0.02, 0.006]], sides: 5, color: 'accent', emissive: 1, mirror: true },
    { shape: 'loft', bone: 'head', path: [[0.07, 0.09, -0.03, 0.05, 0.03], [0.1, 0.21, -0.05, 0.036, 0.018], [0.11, 0.31, -0.08, 0.004]], sides: 6, color: 'base', mat: 'fur', mirror: true },
    { shape: 'sphere', bone: 'head', r: 0.03, detail: 0, pos: [0, 0.002, 0.33], color: 'dark' },
    { shape: 'loft', bone: 'jaw', path: [[0, -0.01, -0.06, 0.05, 0.03], [0, -0.02, 0.1, 0.042, 0.022], [0, -0.01, 0.22, 0.02, 0.014]], side: [1, 0, 0], sides: 6, color: 'secondary', mat: 'fur' },
    ...legs({ top: [0.08, 0.11], knee: 0.046, ankle: 0.034, paw: [0.06, 0.042, 0.14], upper: 0.36, lower: 0.33 }, { top: [0.1, 0.14], knee: 0.05, ankle: 0.034, paw: [0.058, 0.042, 0.13], upper: 0.36, lower: 0.33 }, 0),
    // a vein of light along the flank
    { shape: 'loft', bone: 'chest', path: [[0.13, 0.15, -0.16, 0.007], [0.172, 0.06, -0.05, 0.014], [0.17, 0.1, 0.06, 0.012], [0.15, 0.0, 0.18, 0.007]], sides: 4, color: 'accent', emissive: 1, mirror: true },
    // brush
    { shape: 'loft', bone: 'tail_0', path: [[0, 0, 0.05, 0.045], [0, -0.02, -0.12, 0.075], [0, -0.05, -0.34, 0.09], [0, -0.1, -0.56, 0.05], [0, -0.13, -0.7, 0.004]], bones: ['tail_0', 'tail_0', 'tail_1', 'tail_2', 'tail_2'], side: [1, 0, 0], sides: 6, color: 'base', mat: 'fur' },
    { shape: 'loft', bone: 'tail_2', path: [[0, 0, 0.0, 0.082], [0, -0.03, -0.12, 0.07], [0, -0.07, -0.26, 0.004]], side: [1, 0, 0], sides: 6, color: 'secondary', mat: 'fur' },
  ],
  portrait: { yaw: 38, center: 0.5, zoom: 1.0 },
};

const baer: ModelRecipe = {
  archetype: 'quadruped',
  proportions: { bodyY: 0.82, bodyLen: 1.0, legW: 0.24, upperLeg: 0.34, lowerLeg: 0.34, neckLen: 0.24, headRise: 0.06, tailSeg: 0.1 },
  palette: { ...PAL, base: 0x5f4632, secondary: 0x8a6a4a },
  glow: 1.7,
  height: 1.4,
  shadowRadius: 0.84,
  anim: { walkSpeed: 1.3, runSpeed: 4.2, lean: 4 },
  parts: [
    // a mountain: the hump over the shoulders is the highest point
    { shape: 'loft', bone: 'body', path: [[0, 0.0, -0.74, 0.12, 0.14], [0, 0.03, -0.54, 0.28, 0.3], [0, 0.04, -0.2, 0.29, 0.31], [0, 0.07, 0.14, 0.32, 0.37], [0, 0.12, 0.36, 0.3, 0.36], [0, 0.08, 0.56, 0.19, 0.22]], bones: ['hips', 'hips', 'body', 'chest', 'chest', 'chest'], side: [1, 0, 0], sides: 10, subdiv: 1, color: 'base', mat: 'fur' },
    // back of moss, leaves and two broken branches
    tufts('chest', [0, 0.28, -0.04], 0.22, 0.28, [{ y: -0.08, k: 1.2, n: 16, len: 0.3, droop: 56, w: 0.32 }, { y: 0.04, k: 0.8, n: 12, len: 0.26, droop: 24, w: 0.34 }, { y: 0.1, k: 0.35, n: 6, len: 0.22, droop: -4, w: 0.36 }], { color: LEAF, mat: 'foliage', seed: 4 }),
    tufts('hips', [0, 0.2, 0.12], 0.2, 0.26, [{ y: 0.0, k: 1.1, n: 13, len: 0.27, droop: 50, w: 0.32 }, { y: 0.07, k: 0.6, n: 8, len: 0.22, droop: 14, w: 0.34 }], { color: AUTUMN, mat: 'foliage', seed: 8 }),
    tufts('chest', [0, 0.02, 0.16], 0.27, 0.24, [{ y: 0, n: 13, len: 0.27, droop: 62, w: 0.28 }], { color: 'secondary', mat: 'fur', seed: 10, arc: [-110, 110] }),
    tine('chest', [[0.12, 0.38, -0.05], [0.24, 0.6, -0.1], [0.22, 0.82, -0.06]], 0.05, { color: 0x6a4c34, mat: 'bark', sides: 5 }),
    tine('chest', [[0.22, 0.58, -0.1], [0.36, 0.66, -0.16], [0.42, 0.78, -0.16]], 0.03, { color: 0x6a4c34, mat: 'bark', sides: 4, subdiv: 0 }),
    tine('chest', [[-0.1, 0.38, -0.12], [-0.18, 0.56, -0.24], [-0.32, 0.66, -0.28]], 0.044, { color: 0x6a4c34, mat: 'bark', sides: 5 }),
    { shape: 'crystal', bone: 'chest', r: 0.03, h: 0.1, pos: [0.22, 0.84, -0.06], color: 'accent', emissive: 1 },
    // neck and head: broad skull, short snout, round ears
    { shape: 'loft', bone: 'neck', path: [[0, 0.02, -0.14, 0.24, 0.26], [0, 0.03, 0.06, 0.19, 0.2], [0, 0.03, 0.2, 0.15, 0.15]], bones: ['chest', 'neck', 'head'], side: [1, 0, 0], sides: 9, color: 'base', mat: 'fur' },
    { shape: 'loft', bone: 'head', path: [[0, 0.02, -0.1, 0.13, 0.13], [0, 0.05, 0.02, 0.18, 0.155], [0, 0.0, 0.16, 0.115, 0.1], [0, -0.03, 0.28, 0.08, 0.072], [0, -0.03, 0.34, 0.058, 0.05]], side: [1, 0, 0], sides: 9, subdiv: 1, color: 'base', mat: 'fur' },
    { shape: 'loft', bone: 'head', path: [[0, 0.06, 0.16, 0.06, 0.03], [0, 0.02, 0.29, 0.056, 0.036], [0, 0.0, 0.35, 0.036, 0.03]], side: [1, 0, 0], sides: 6, color: 'secondary', mat: 'fur' },
    { shape: 'sphere', bone: 'head', r: 0.04, detail: 0, pos: [0, 0.0, 0.37], color: 'dark' },
    { shape: 'sphere', bone: 'head', r: 0.026, detail: 0, pos: [0.088, 0.09, 0.135], color: 'accent', emissive: 1, mirror: true },
    { shape: 'loft', bone: 'head', path: [[0.12, 0.14, -0.04, 0.05, 0.03], [0.15, 0.21, -0.05, 0.056, 0.028], [0.165, 0.25, -0.055, 0.03, 0.02]], sides: 6, color: 'base', mat: 'fur', mirror: true },
    { shape: 'loft', bone: 'jaw', path: [[0, -0.03, -0.08, 0.09, 0.05], [0, -0.04, 0.1, 0.07, 0.036], [0, -0.03, 0.22, 0.04, 0.024]], side: [1, 0, 0], sides: 6, color: 'secondary', mat: 'fur' },
    ...[-1, 1].map((s): PartDef => tine('jaw', [[s * 0.045, 0.0, 0.18], [s * 0.05, 0.05, 0.2]], 0.014, { sides: 3, subdiv: 0 })),
    ...legs({ top: [0.15, 0.18], knee: 0.105, ankle: 0.09, paw: [0.115, 0.07, 0.2], upper: 0.34, lower: 0.34 }, { top: [0.17, 0.22], knee: 0.11, ankle: 0.085, paw: [0.11, 0.07, 0.2], upper: 0.34, lower: 0.34 }, 0.08),
    { shape: 'loft', bone: 'chest', path: [[0.24, 0.24, -0.16, 0.01], [0.325, 0.1, -0.06, 0.02], [0.32, 0.14, 0.08, 0.016], [0.27, -0.02, 0.22, 0.01]], sides: 4, color: 'accent', emissive: 1, mirror: true },
    { shape: 'sphere', bone: 'tail_0', r: 0.08, detail: 1, color: 'base', mat: 'fur' },
  ],
  portrait: { yaw: 36, center: 0.5, zoom: 1.0 },
};

// ── Rabe ──────────────────────────────────────────────────────────────────────────────────────────────────
/** A fan of flight feathers on a wing bone: points from x0 to x1 along the wing, backwards. */
const feathers = (bone: string, x0: number, x1: number, n: number, len: [number, number], splay: [number, number], color: PartDef['color'], shade: number): PartDef => {
  const tris: number[] = [];
  const tint: number[] = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const x = x0 + (x1 - x0) * u;
    const l = len[0] + (len[1] - len[0]) * Math.sin(u * 1.9);
    const a = ((splay[0] + (splay[1] - splay[0]) * u) * Math.PI) / 180;
    const dx = Math.sin(a) * l;
    const dz = -Math.cos(a) * l;
    const w = 0.066;
    const y = i % 2 === 0 ? 0.004 : -0.006;
    tris.push(x - w, y, 0.04, x + w, y, 0.04, x + dx, y - 0.02, dz);
    tris.push(x + w, y - 0.004, 0.04, x - w, y - 0.004, 0.04, x + dx, y - 0.024, dz);
    tint.push(1 + (i % 2) * 0.25, 0.8);
  }
  return { shape: 'tris', bone, tris, tint, color, mat: 'fur', shade, mirror: true };
};

const rabe: ModelRecipe = {
  archetype: 'winged',
  proportions: { bodyY: 1.25, wingSpan: 0.42 },
  palette: { ...PAL, base: 0x34333f, secondary: 0x4d5166, dark: 0x1c1b22 },
  glow: 1.9,
  height: 1.5,
  shadowRadius: 0.36,
  anim: { walkSpeed: 2, runSpeed: 6, lean: 20, bob: 0.05 },
  parts: [
    { shape: 'loft', bone: 'body', path: [[0, 0.01, -0.3, 0.04, 0.03], [0, 0.0, -0.14, 0.1, 0.09], [0, 0.0, 0.04, 0.115, 0.115], [0, 0.05, 0.16, 0.085, 0.09], [0, 0.09, 0.22, 0.06, 0.06]], side: [1, 0, 0], sides: 9, subdiv: 1, color: 'base', mat: 'fur' },
    tufts('body', [0, 0.05, 0.12], 0.08, 0.08, [{ y: 0, n: 9, len: 0.14, droop: 40, w: 0.3 }], { color: 'secondary', mat: 'fur', seed: 4 }),
    { shape: 'loft', bone: 'head', path: [[0, 0.0, -0.05, 0.05, 0.05], [0, 0.02, 0.03, 0.075, 0.07], [0, 0.01, 0.1, 0.05, 0.05]], side: [1, 0, 0], sides: 8, subdiv: 1, color: 'base', mat: 'fur' },
    { shape: 'loft', bone: 'head', path: [[0, 0.015, 0.08, 0.036, 0.034], [0, 0.0, 0.17, 0.026, 0.024], [0, -0.03, 0.25, 0.004]], side: [1, 0, 0], sides: 6, color: 'dark', mat: 'bone' },
    { shape: 'sphere', bone: 'head', r: 0.02, detail: 0, pos: [0.055, 0.04, 0.06], color: 'accent', emissive: 1, mirror: true },
    // a crown of small leaves: she belongs to the wood
    tufts('head', [0, 0.05, 0.0], 0.05, 0.05, [{ y: 0.02, n: 6, len: 0.1, droop: -10, w: 0.36 }], { color: LEAF, mat: 'foliage', seed: 9 }),
    // wings: arm, coverts, long primaries spread like fingers
    { shape: 'loft', bone: 'wing_L_0', path: [[-0.03, 0, 0.0, 0.05], [0.2, 0.01, 0.02, 0.036], [0.42, 0.01, 0.0, 0.028]], sides: 5, color: 'base', mat: 'fur', mirror: true },
    { shape: 'loft', bone: 'wing_L_1', path: [[0, 0, 0.0, 0.028], [0.2, 0, 0.03, 0.02], [0.42, 0, -0.02, 0.006]], sides: 5, color: 'base', mat: 'fur', mirror: true },
    feathers('wing_L_0', 0.0, 0.42, 5, [0.3, 0.36], [-4, 8], 'base', 1),
    feathers('wing_L_0', 0.02, 0.4, 5, [0.16, 0.2], [0, 6], 'secondary', 1.1),
    feathers('wing_L_1', 0.02, 0.4, 6, [0.34, 0.46], [8, 74], 'base', 1.1),
    feathers('wing_L_1', 0.02, 0.32, 5, [0.17, 0.2], [6, 40], 'secondary', 1.1),
    { shape: 'loft', bone: 'wing_L_0', path: [[0.02, 0.045, 0.02, 0.006], [0.2, 0.05, 0.03, 0.012], [0.4, 0.04, 0.0, 0.006]], sides: 4, color: 'accent', emissive: 1, mirror: true },
    // tail fan
    feathers('tail_0', 0.005, 0.07, 4, [0.3, 0.38], [0, 20], 'base', 1),
    ...[-0.02, 0.02].map((x): PartDef => tine('leg_L', [[x * 0.4, 0, 0], [x, -0.09, 0.02], [x * 1.4, -0.12, 0.08]], 0.014, { color: 'dark', sides: 3, subdiv: 0, mirror: true })),
  ],
  portrait: { yaw: 40, center: 0.7, zoom: 0.9 },
};

// ── Naturgeist: healer, a seed lantern carried by a leaf spirit ───────────────────────────────────────────
const naturgeist: ModelRecipe = {
  archetype: 'floater',
  palette: { ...PAL, base: 0x6f8a4a, secondary: LEAF, skin: 0x63783c, accent: 0xb8ff7a },
  glow: 1.8,
  height: 1.6,
  shadowRadius: 0.34,
  anim: { walkSpeed: 1.5, runSpeed: 4.4, lean: 12, hover: 0.1, bob: 0.08 },
  spinners: [{ name: 'seeds', bone: 'chest', pos: [0, 0.0, 0], spin: 44, bob: 0.06, bobHz: 0.4, tilt: [10, 6] }],
  chains: [{ name: 'vine', bone: 'head', pos: [0, 0.12, -0.08], dir: [0, -0.3, -1], segments: 4, segLen: 0.15, rope: { gravity: 3.5, air: 3, shape: 0.8, weight: 0.5, flutter: 7, body: 0.14, floor: 0.2 } }],
  parts: [
    // head: a bud with a calm face, four big petals as a hood
    { shape: 'loft', bone: 'head', path: [[0, -0.09, 0.01, 0.06, 0.06], [0, 0.0, 0.02, 0.11, 0.11], [0, 0.1, 0.01, 0.115, 0.115], [0, 0.2, -0.02, 0.05, 0.05]], sides: 9, subdiv: 1, color: 'skin', mat: 'foliage' },
    tufts('head', [0, 0.1, -0.02], 0.085, 0.085, [{ y: 0.06, n: 7, len: 0.3, droop: -34, w: 0.36 }, { y: 0.02, k: 1.2, n: 8, len: 0.26, droop: 20, w: 0.38 }], { color: LEAF, mat: 'foliage', seed: 3, arc: [68, 292] }),
    { shape: 'loft', bone: 'head', path: [[0.014, 0.1, 0.162, 0.01], [0.044, 0.122, 0.152, 0.026, 0.022], [0.08, 0.155, 0.118, 0.007]], sides: 5, color: 'accent', emissive: 1, mirror: true },
    { shape: 'loft', bone: 'head', path: [[0, -0.02, 0.112, 0.05, 0.03], [0, 0.08, 0.124, 0.096, 0.036], [0, 0.175, 0.08, 0.06, 0.036]], side: [1, 0, 0], sides: 8, color: 'dark' },
    { shape: 'ribbon', bone: '', chain: 'vine', width: 0.09, width2: 0.03, thickness: 0.02, cols: 3, folds: 1, foldDepth: 0.01, color: 'secondary', mat: 'foliage' },
    // body: thin stalk in a skirt of leaves
    { shape: 'loft', bone: 'hips', path: [[0, -0.1, 0, 0.06], [0, 0.1, 0, 0.055], [0, 0.32, 0, 0.09, 0.075], [0, 0.44, 0, 0.05]], bones: ['hips', 'hips', 'chest', 'chest'], sides: 7, color: 'skin', mat: 'foliage' },
    tufts('chest', [0, 0, 0], 0.1, 0.085, [{ y: 0.17, n: 9, len: 0.2, droop: 34, w: 0.36 }], { color: AUTUMN, mat: 'foliage', seed: 5 }),
    tufts('hips', [0, 0, 0], 0.08, 0.08, [{ y: 0.06, n: 9, len: 0.3, droop: 60, w: 0.34 }, { y: -0.04, n: 8, len: 0.38, droop: 76, w: 0.3 }], { color: LEAF, mat: 'foliage', seed: 7 }),
    { shape: 'loft', bone: 'tail_0', path: [[0, 0.05, 0, 0.05], [0, -0.2, -0.03, 0.036], [0, -0.46, -0.1, 0.024], [0, -0.66, -0.2, 0.003]], bones: ['tail_0', 'tail_1', 'tail_2', 'tail_2'], sides: 5, color: 'secondary', mat: 'bark' },
    tufts('tail_1', [0, 0, 0], 0.03, 0.03, [{ y: 0, n: 5, len: 0.2, droop: 66, w: 0.34 }], { color: AUTUMN, mat: 'foliage', seed: 9 }),
    // arms hold the lantern seed
    { shape: 'loft', bone: 'upperarm_L', path: [[0, 0.02, 0, 0.032], [0, -0.24, 0, 0.024], [0, -0.3, 0, 0.026], [0, -0.48, 0, 0.02]], bones: ['upperarm_L', 'upperarm_L', 'forearm_L', 'forearm_L'], sides: 5, color: 'skin', mat: 'foliage', mirror: true },
    tufts('forearm_L', [0, -0.16, 0], 0.02, 0.02, [{ y: 0, n: 5, len: 0.14, droop: 40, w: 0.38 }], { color: LEAF, mat: 'foliage', seed: 13 }),
    tufts('forearm_R', [0, -0.16, 0], 0.02, 0.02, [{ y: 0, n: 5, len: 0.14, droop: 40, w: 0.38 }], { color: LEAF, mat: 'foliage', seed: 14 }),
    { shape: 'crystal', bone: 'chest', r: 0.09, h: 0.24, pos: [0, 0.0, 0.17], color: 'accent', emissive: 1, sides: 6 },
    ...radial({ shape: 'crystal', bone: 'seeds', r: 0.03, h: 0.09, color: 'accent', emissive: 1 }, 3, 0.42),
  ],
  portrait: { yaw: -20, center: 0.62, zoom: 1.05 },
};

// ── Dornenranke: turret ───────────────────────────────────────────────────────────────────────────────────
const ranke: ModelRecipe = {
  archetype: 'plant',
  proportions: { height: 1.4 },
  palette: { ...PAL, base: 0x4f5a30, secondary: 0x7a2238, accent: 0xb8f25a },
  glow: 1.8,
  height: 1.7,
  shadowRadius: 0.5,
  parts: [
    // three stems twisted into one, bending over like a cobra
    { shape: 'loft', bone: 'stem_0', path: [[0, -0.1, 0, 0.13], [0.03, 0.12, 0.0, 0.1], [-0.02, 0.44, -0.04, 0.08], [0.02, 0.9, -0.05, 0.07], [0, 1.22, 0.02, 0.06], [0, 1.32, 0.12, 0.07]], bones: ['stem_0', 'stem_0', 'stem_1', 'stem_2', 'head', 'head'], sides: 8, subdiv: 1, color: 'base', mat: 'bark' },
    { shape: 'loft', bone: 'stem_0', path: [[0.14, -0.08, 0.02, 0.05], [0.09, 0.16, 0.1, 0.045], [-0.09, 0.42, 0.03, 0.04], [0.0, 0.72, -0.13, 0.036], [0.1, 1.02, -0.02, 0.028], [0.02, 1.26, 0.08, 0.02]], bones: ['stem_0', 'stem_0', 'stem_1', 'stem_2', 'stem_2', 'head'], sides: 6, subdiv: 1, color: 0x5d4532, mat: 'bark' },
    ...([['stem_0', 0.2, 60, 0.16], ['stem_1', 0.06, 200, 0.17], ['stem_1', 0.26, 320, 0.16], ['stem_1', 0.34, 110, 0.15], ['stem_2', 0.1, 240, 0.15], ['stem_2', 0.24, 40, 0.14], ['stem_2', 0.3, 160, 0.13]] as const).map(([b, y, d, l]): PartDef => {
      const a = (d * Math.PI) / 180;
      const s = Math.sin(a);
      const c = Math.cos(a);
      return tine(b, [[s * 0.05, y, c * 0.05], [s * (0.05 + l * 0.6), y + 0.02, c * (0.05 + l * 0.6)], [s * (0.06 + l), y + 0.09, c * (0.06 + l)]], 0.032, { color: 0xb08a6a, sides: 4, subdiv: 0 });
    }),
    // blossom: rows of petals around a throat of light, teeth of thorn
    ...(() => {
      const bloom: PartDef[] = [
        tufts('head', [0, 0, 0], 0.09, 0.09, [{ y: 0.0, n: 8, len: 0.36, droop: 6, w: 0.42 }, { y: 0.05, k: 0.8, n: 7, len: 0.29, droop: -28, w: 0.42 }, { y: 0.09, k: 0.55, n: 6, len: 0.22, droop: -56, w: 0.42 }], { color: 'secondary', mat: 'foliage', seed: 4 }),
        tufts('head', [0, -0.02, 0], 0.1, 0.1, [{ y: -0.03, n: 6, len: 0.26, droop: 50, w: 0.36 }], { color: LEAF, mat: 'foliage', seed: 6 }),
        { shape: 'sphere', bone: 'head', r: 0.09, detail: 1, pos: [0, 0.13, 0], color: 'accent', emissive: 1 },
        // calyx: closes the blossom from behind
        { shape: 'lathe', bone: 'head', profile: [[0.03, -0.12], [0.16, -0.05], [0.2, 0.02]], sides: 9, color: 'secondary', mat: 'foliage', shade: 0.75 },
      ];
      return bloom.map((p): PartDef => ({ ...p, rot: [58, 0, 0], pos: p.pos ? [0, 0.07, 0.12] : [0, 0, 0] }));
    })(),
    // whipping arms with a hook
    { shape: 'loft', bone: 'vine_L_0', path: [[-0.14, -0.1, 0, 0.05], [0.04, 0.06, 0.02, 0.045], [0.18, 0.2, 0.03, 0.04], [0.26, 0.36, 0.05, 0.034], [0.34, 0.58, 0.06, 0.026], [0.3, 0.76, 0.12, 0.02], [0.2, 0.82, 0.2, 0.003]], bones: ['stem_0', 'vine_L_0', 'vine_L_0', 'vine_L_1', 'vine_L_1', 'vine_L_1', 'vine_L_1'], sides: 6, subdiv: 1, color: 'base', mat: 'bark', mirror: true },
    ...([['vine_L_0', 0.1, 0.14, 0.14], ['vine_L_1', 0.05, 0.1, 0.13], ['vine_L_1', 0.1, 0.24, 0.12]] as const).map(([b, x, y, l]): PartDef => tine(b, [[x, y, 0.02], [x + l * 0.7, y + 0.02, 0.0], [x + l, y + 0.08, -0.02]], 0.026, { color: 0xb08a6a, sides: 4, subdiv: 0, mirror: true })),
    // bed of leaves
    tufts('root', [0, 0.03, 0], 0.12, 0.12, [{ y: 0.02, n: 9, len: 0.46, droop: 2, w: 0.3 }, { y: 0.06, k: 0.8, n: 8, len: 0.36, droop: -22, w: 0.32 }], { color: LEAF, mat: 'foliage', seed: 8 }),
  ],
  portrait: { yaw: 20, center: 0.55, zoom: 1.0 },
};

registerModelRecipe('summon_wolf', wolf);
registerModelRecipe('summon_baer', baer);
registerModelRecipe('summon_rabe', rabe);
registerModelRecipe('summon_naturgeist', naturgeist);
registerModelRecipe('summon_dornenranke', ranke);
