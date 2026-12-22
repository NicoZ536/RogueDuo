/** People met on the way: Maren, Joss in the ice, the merchant Quendel, the herald Emmerich, the Choir and the sapling. */
import { registerClipSet } from '../../../anim/clipsets';
import { registerModelRecipe } from '../../registry';
import type { ModelRecipe } from '../../types';
import { arm, belt, book, cuff, DISC, eclipse, face, GILT, hairCap, hands, IRON, LEATHER, legs, LINEN, place, radial, sleeves, tine, trunk, tufts, WOOD } from './kit';
import type { P } from './kit';
import { body, registerStance } from './pose';

const HUMAN = { archetype: 'humanoid', shadowRadius: 0.5, anim: { walkSpeed: 1.3, runSpeed: 4 } } as const;

// ── Maren, 34: gaunt, grey-blue, one shoulder that never healed; two rings on a cord ─────────────────────────────
{
  const p = body({ shoulderW: 0.18, hipW: 0.09 });
  registerStance('npc_maren', p, {
    dur: 7.2,
    lean: 6,
    shift: 0.025,
    twist: [6, -8],
    head: [[0, 14, 6, 4], [0.45, 16, 8, 6], [0.58, 0, -12, -2], [0.8, 0, -10, -2]],
    // the good hand worries the two rings, the stiff arm is strapped to the body
    R: [{ t: 0, at: [-0.02, 1.27, 0.2], hand: [-30, 50, -40], pole: [-1, -0.8, -0.2] }, { t: 0.5, at: [-0.01, 1.25, 0.205], hand: [-30, 50, -30], pole: [-1, -0.8, -0.2] }],
    L: [{ t: 0, at: [0.05, 1.12, 0.17], hand: [-10, -60, 60], pole: [0.8, -1, -0.4] }],
  });
  const HAIR = 0x4b4450;
  registerModelRecipe('npc_maren', {
    ...HUMAN,
    proportions: p,
    palette: { base: 0x5f7384, secondary: 0x47505f, metal: 0x9a98a6, skin: 0xcfae9c, accent: 0xffd27a, dark: 0x2f313c, bone: 0xe8dcc2 },
    glow: 1.8,
    height: 1.84,
    held: { grip: 'none', parts: [], set: 'npc_maren' },
    chains: [
      { name: 'cloak', bone: 'chest', pos: [0, 0.15, -0.1], dir: [0, -1, -0.16], segments: 5, segLen: 0.23, stiffness: 32, damping: 5.5, drag: 1.4, sway: 3.4 },
      { name: 'braid', bone: 'head', pos: [0.07, 0.02, -0.06], dir: [0.12, -1, 0.3], segments: 4, segLen: 0.12, stiffness: 40, damping: 6, drag: 1, sway: 2 },
    ],
    parts: [
      trunk(0.94, 0.88, 0.84, 'base'),
      { shape: 'lathe', bone: 'hips', profile: [[0.25, -0.5], [0.2, -0.26], [0.145, 0.0], [0.134, 0.08]], sides: 32, lobes: 8, lobeDepth: 0.12, squash: [1, 0.84], color: 'base', legs: 0.75 },
      tufts('hips', [0, -0.48, 0], 0.24, 0.2, [{ y: 0, n: 15, len: 0.12, droop: 84, w: 0.4 }], { color: 'base', mat: 'cloth', seed: 8, vary: 0.25 }),
      { shape: 'ribbon', bone: '', chain: 'cloak', width: 0.4, width2: 0.72, cols: 11, folds: 3, foldDepth: 0.05, bow: 0.14, rows: 2, jag: 0.7, color: 'secondary' },
      // hood lying on the shoulders
      { shape: 'lathe', bone: 'chest', profile: [[0.225, 0.02], [0.24, 0.1], [0.17, 0.2], [0.105, 0.24]], sides: 24, subdiv: 1, lobes: 5, lobeDepth: 0.08, lobeTwist: 30, squash: [1, 0.84], color: 'secondary', shade: 1.1 },
      { shape: 'loft', bone: 'chest', path: [[0, 0.22, -0.07, 0.12, 0.05], [0, 0.14, -0.17, 0.13, 0.07], [0, 0.0, -0.21, 0.07, 0.05], [0, -0.1, -0.2, 0.01]], sides: 10, subdiv: 1, color: 'secondary', shade: 0.92 },
      ...belt(0.136, 0.05),
      // sling for the stiff left arm
      { shape: 'loft', bone: 'chest', path: [[-0.12, 0.18, 0.03, 0.03, 0.014], [0.0, 0.05, 0.13, 0.034, 0.014], [0.12, -0.1, 0.16, 0.06, 0.02], [0.17, -0.16, 0.08, 0.07, 0.03]], sides: 6, subdiv: 1, color: LINEN, mat: 'cloth' },
      { shape: 'lathe', bone: 'forearm_L', profile: [[0.056, -0.26], [0.07, -0.14], [0.072, 0.02]], sides: 12, color: LINEN, mat: 'cloth' },
      ...place([{ shape: 'shell', bone: 'x', r: [0.12, 0.11, 0.12], az: [0, 360], pol: [0, 80], thickness: 0.014, segs: [14, 4], color: 'metal', mat: 'metal', gloss: 0.5 }, { shape: 'torus', bone: 'x', r: 0.118, tube: 0.011, segs: 18, sides: 4, pos: [0, 0.02, 0], color: IRON, mat: 'metal' }], { bone: 'upperarm_L', pos: [0.02, 0.0, 0], rot: [0, 0, -18] }),
      sleeves(0.88, 'base'),
      cuff(0.054, -0.2, LEATHER, 'leather'),
      ...hands('skin', 'skin', 0.94),
      ...legs('dark', LEATHER),
      ...face({ jaw: 0.84, brow: HAIR, nose: 1.1 }),
      { shape: 'loft', bone: 'head', path: [[0.018, 0.064, 0.108, 0.004], [0.036, 0.056, 0.109, 0.008, 0.004], [0.058, 0.064, 0.094, 0.004]], sides: 4, color: 0x8f6a6e, mat: 'skin', mirror: true },
      ...hairCap(HAIR, { strands: 6, len: 0.13, droop: 70, arc: [-64, 30], seed: 14 }),
      { shape: 'chain', bone: '', chain: 'braid', link: { shape: 'sphere', bone: '', r: 0.036, detail: 1, squash: [1, 1.7, 0.9], pos: [0, -0.055, 0], color: HAIR, mat: 'fur' }, shrink: 0.86 },
      // cord with the two rings
      { shape: 'loft', bone: 'chest', path: [[0.07, 0.2, 0.05, 0.005], [0.03, 0.09, 0.128, 0.005], [0, 0.03, 0.15, 0.005], [-0.03, 0.09, 0.128, 0.005], [-0.07, 0.2, 0.05, 0.005]], sides: 4, subdiv: 1, color: LEATHER, mat: 'leather' },
      { shape: 'torus', bone: 'chest', r: 0.024, tube: 0.007, segs: 14, sides: 4, pos: [0.014, 0.0, 0.166], rot: [90, 24, 0], color: 'accent', emissive: 1 },
      { shape: 'torus', bone: 'chest', r: 0.02, tube: 0.006, segs: 14, sides: 4, pos: [-0.016, -0.006, 0.17], rot: [84, -30, 0], color: 'accent', emissive: 1 },
      // the sword she no longer draws
      ...place([{ shape: 'loft', bone: 'x', path: [[0, -0.62, 0, 0.018, 0.012], [0, 0.0, 0, 0.034, 0.018]], side: [1, 0, 0], sides: 6, capEnd: 'flat', color: LEATHER, mat: 'leather' }, { shape: 'box', bone: 'x', size: [0.17, 0.024, 0.034], pos: [0, 0.02, 0], color: 'metal', gloss: 0.7 }, { shape: 'cyl', bone: 'x', r: 0.015, h: 0.13, sides: 6, pos: [0, 0.09, 0], color: 'dark', mat: 'leather' }, { shape: 'sphere', bone: 'x', r: 0.024, detail: 1, pos: [0, 0.165, 0], color: 'metal', gloss: 0.7 }], { bone: 'hips', pos: [0.17, 0.02, 0.04], rot: [38, 0, 10] }),
    ],
    portrait: { yaw: -20, center: 0.78, zoom: 0.8 },
  } satisfies ModelRecipe);
}

// ── Joss, 30: warm wool and an outstretched hand, caught in blue ice to the ribs ─────────────────────────────────
{
  const p = body({ shoulderW: 0.21 });
  registerStance('npc_joss', p, {
    dur: 9,
    lean: -3,
    breath: 0.35,
    spread: 7,
    twist: [0, -10],
    head: [[0, -8, 8, 5], [0.5, -9, 9, 5]],
    R: [{ t: 0, at: [-0.26, 1.52, 0.36], hand: [-150, 0, 0], pole: [-1, -0.8, 0] }],
    L: [{ t: 0, at: [0.34, 1.1, 0.2], hand: [-60, 0, 0], pole: [1, -0.4, -0.4] }],
  });
  const HAIR = 0x7a4a2e;
  const shard = (a: number, r: number, h: number, w: number, tilt: number, tone: number): P[] => place([{ shape: 'crystal', bone: 'x', r: w, h, sides: 6, mid: 0.3, pos: [0, h * 0.34, r], rot: [tilt, 0, 0], color: tone, mat: 'crystal', gloss: 0.9 }], { bone: 'root', rot: [0, a, 0] });
  registerModelRecipe('npc_joss', {
    ...HUMAN,
    proportions: p,
    palette: { base: 0xa8623a, secondary: 0x5b4034, metal: 0x9a98a6, skin: 0xd9b6a4, accent: 0xa8d8ff, dark: 0x3a3038, bone: 0xf0e6cf },
    glow: 1.7,
    height: 1.95,
    shadowRadius: 0.62,
    held: { grip: 'none', parts: [], set: 'npc_joss' },
    parts: [
      trunk(1.08, 1.05, 1.02, 'base'),
      // knitted collar, sheepskin vest
      { shape: 'lathe', bone: 'chest', profile: [[0.12, 0.15], [0.128, 0.2], [0.106, 0.26]], sides: 24, lobes: 12, lobeDepth: 0.08, squash: [1, 0.92], color: 0xc9b48c, mat: 'cloth' },
      tufts('chest', [0, 0.1, 0], 0.2, 0.135, [{ y: 0.05, n: 15, len: 0.1, droop: 58, w: 0.44 }, { y: -0.03, n: 15, len: 0.1, droop: 72, w: 0.44, k: 1.05 }], { color: 0xb8a68c, seed: 5, vary: 0.25 }),
      { shape: 'loft', bone: 'chest', path: [[0.08, 0.06, 0.135, 0.05, 0.02], [0.085, -0.14, 0.145, 0.055, 0.02], [0.08, -0.3, 0.13, 0.05, 0.02]], side: [1, 0, 0], sides: 6, power: 3, color: 'secondary', mat: 'leather', mirror: true },
      sleeves(1, 'base'),
      cuff(0.062, -0.22, 0xc9b48c, 'cloth'),
      ...hands('skin', 'skin', 1),
      ...face({ jaw: 1.02, brow: HAIR }),
      { shape: 'loft', bone: 'head', path: [[0, 0.0, 0.088, 0.068, 0.03], [0, -0.05, 0.088, 0.06, 0.034], [0, -0.075, 0.07, 0.02, 0.016]], sides: 9, color: HAIR, mat: 'fur' },
      ...hairCap(HAIR, { strands: 8, len: 0.12, droop: 24, arc: [-90, 90], seed: 17 }),
      // the ice: big planes to the ribs, needles around, frost on every upper edge
      { shape: 'crystal', bone: 'root', r: 0.4, h: 1.75, sides: 7, mid: 0.22, pos: [0.03, 0.62, -0.05], rot: [-3, 14, 4], color: 0x7fb4d6, mat: 'crystal', gloss: 0.9 },
      { shape: 'crystal', bone: 'root', r: 0.3, h: 1.3, sides: 6, mid: 0.26, pos: [-0.2, 0.44, 0.12], rot: [10, 40, 12], color: 0x9ccbe6, mat: 'crystal', gloss: 0.9 },
      { shape: 'crystal', bone: 'root', r: 0.28, h: 1.18, sides: 6, mid: 0.26, pos: [0.24, 0.4, 0.14], rot: [12, 0, -13], color: 0x6da4ca, mat: 'crystal', gloss: 0.9 },
      ...shard(24, 0.42, 0.8, 0.12, 24, 0xb5dcf0),
      ...shard(-46, 0.44, 0.62, 0.11, 30, 0x7fb4d6),
      ...shard(82, 0.46, 0.96, 0.13, 26, 0x86bcdc),
      ...shard(-100, 0.44, 1.05, 0.14, 22, 0x9ccbe6),
      ...shard(150, 0.42, 1.2, 0.15, 18, 0x6da4ca),
      ...shard(206, 0.42, 0.9, 0.13, 24, 0xb5dcf0),
      ...radial({ shape: 'crystal', bone: 'root', r: 0.03, h: 0.34, sides: 4, mid: 0.3, color: 'accent', emissive: 1 } as P, 6, 0.36, { y: 0.2, startDeg: 12, tiltDeg: 24 }),
      ...[[-0.21, 1.47, 0.05], [0.22, 1.48, 0.0], [0.05, 1.8, -0.02], [-0.05, 1.79, 0.03]].map(([x, y, z], i): P => ({ shape: 'crystal', bone: i < 2 ? 'chest' : 'head', r: 0.022, h: 0.12, sides: 5, pos: [x!, y! - (i < 2 ? 1.25 : 1.57), z!], rot: [i * 20 - 20, 0, x! * -90], color: 0xd6ecf6, mat: 'crystal', gloss: 0.9 })),
    ],
    portrait: { yaw: -16, center: 0.8, zoom: 0.8 },
  } satisfies ModelRecipe);
}

// ── Quendel, about 60: a court dress that outlived its court, a face that outlived its owner; the pack is his house ──
{
  const p = body({ hipY: 0.92, spineY: 1.03, chestY: 1.2, neckY: 1.43, headY: 1.5, shoulderW: 0.19, shoulderY: 1.37, thigh: 0.44, shin: 0.41 });
  registerStance('npc_quendel', p, {
    dur: 6.6,
    lean: 14,
    spread: 6,
    head: [[0, 8, 6, 0], [0.42, 10, 10, 0], [0.5, -6, -6, 8], [0.75, -6, -8, 10], [0.86, 8, 4, 0]],
    L: [{ t: 0, at: [0.13, 1.1, 0.33], hand: [22, 0, 4] }],
    R: [{ t: 0, at: [-0.27, 1.27, 0.33], pole: [-1, -0.8, -0.3] }, { t: 0.5, at: [-0.28, 1.31, 0.34], pole: [-1, -0.8, -0.3] }],
  });
  registerModelRecipe('npc_quendel', {
    ...HUMAN,
    proportions: p,
    palette: { base: 0x7a5f3c, secondary: 0x6a3440, metal: 0xc99a50, skin: 0xa99c98, accent: 0xffc46a, dark: 0x3a2c2c, bone: 0xe8dcc2 },
    glow: 1.9,
    height: 1.95,
    shadowRadius: 0.58,
    held: { grip: 'none', parts: [], set: 'npc_quendel' },
    chains: [
      { name: 'coat', bone: 'hips', pos: [0, 0.03, -0.13], dir: [0, -1, -0.16], segments: 3, segLen: 0.23, stiffness: 44, damping: 7, drag: 1.1, sway: 2 },
      { name: 'scale', bone: 'hand_R', pos: [0, -0.06, 0.05], dir: [0, -1, 0], segments: 2, segLen: 0.1, stiffness: 18, damping: 2.4, drag: 1.2, sway: 5, hang: 0.9 },
    ],
    parts: [
      trunk(1.0, 1.04, 1.1, 'secondary'),
      // slashed court coat with gilt edges
      { shape: 'lathe', bone: 'hips', profile: [[0.32, -0.62], [0.24, -0.3], [0.165, 0.0], [0.15, 0.08]], sides: 27, lobes: 9, lobeDepth: 0.12, squash: [1, 0.88], color: 'base', legs: 0.6 },
      { shape: 'lathe', bone: 'hips', profile: [[0.328, -0.64], [0.318, -0.585]], sides: 27, lobes: 9, lobeDepth: 0.12, squash: [1, 0.88], color: 'metal', mat: 'cloth', legs: 0.6 },
      { shape: 'ribbon', bone: '', chain: 'coat', width: 0.34, width2: 0.62, cols: 9, folds: 3, foldDepth: 0.04, bow: 0.1, rows: 2, jag: 0.6, color: 'base', shade: 0.86 },
      { shape: 'loft', bone: 'chest', path: [[0.1, 0.13, 0.115, 0.06, 0.02], [0.12, -0.06, 0.13, 0.066, 0.02], [0.12, -0.26, 0.12, 0.06, 0.02]], side: [1, 0, 0], sides: 6, power: 3, color: 'base', mirror: true },
      ...[-0.16, -0.08, 0.0, 0.08].map((y): P => ({ shape: 'sphere', bone: 'chest', r: 0.013, detail: 1, pos: [0, y, 0.148], color: GILT, mat: 'metal', gloss: 0.8 })),
      ...belt(0.166, 0.04, 'dark', 'metal', [1, 0.9]),
      { shape: 'rbox', bone: 'hips', segs: 0, size: [0.09, 0.1, 0.08], pos: [0.17, -0.05, 0.08], round: 0.6, color: 0x7a5a38, mat: 'leather' },
      // yellowed ruff
      { shape: 'lathe', bone: 'chest', profile: [[0.09, 0.2], [0.19, 0.225], [0.196, 0.25], [0.09, 0.262]], sides: 36, lobes: 12, lobeDepth: 0.13, squash: [1, 0.96], color: 0xc7bb9c, mat: 'cloth' },
      sleeves(0.94, 'base'),
      { shape: 'lathe', bone: 'upperarm_L', profile: [[0.07, -0.2], [0.108, -0.13], [0.114, -0.04], [0.06, 0.06]], sides: 18, lobes: 6, lobeDepth: 0.14, color: 'secondary', mirror: true },
      cuff(0.066, -0.23, 0xc7bb9c, 'cloth'),
      ...hands(0xa99c98, 'skin', 0.94),
      ...legs('secondary', 'dark', true),
      ...face({ skin: 'skin', jaw: 0.86, brow: 0x8d8684, eyes: 'lit', nose: 1.3 }),
      tine('head', [[0.0, 0.012, 0.12], [0.05, 0.02, 0.12], [0.085, 0.05, 0.1]], 0.012, { color: 0x8d8684, mat: 'fur', mirror: true }),
      { shape: 'loft', bone: 'head', path: [[0, -0.05, 0.09, 0.02, 0.016], [0, -0.12, 0.1, 0.004]], sides: 6, color: 0x8d8684, mat: 'fur' },
      ...hairCap(0x8d8684, { strands: 0, y0: -0.05 }),
      // soft court hat with a sad plume
      { shape: 'lathe', bone: 'head', profile: [[0.12, 0.13], [0.19, 0.12], [0.195, 0.14], [0.125, 0.16]], sides: 22, squash: [1, 0.96], pos: [0, 0.0, -0.02], rot: [-6, 0, 6], color: 'secondary', shade: 0.85 },
      { shape: 'lathe', bone: 'head', profile: [[0.118, 0.14], [0.142, 0.2], [0.13, 0.25], [0.05, 0.275], [0, 0.275]], sides: 20, lobes: 5, lobeDepth: 0.07, pos: [0.006, 0, -0.024], rot: [-6, 0, 6], color: 'secondary' },
      { shape: 'loft', bone: 'head', path: [[0.1, 0.17, 0.05, 0.006], [0.15, 0.26, 0.0, 0.012, 0.03], [0.17, 0.32, -0.1, 0.012, 0.044], [0.15, 0.28, -0.2, 0.004]], sides: 6, subdiv: 1, color: LINEN, mat: 'fur' },
      ...eclipse('head', 0.022, [0.05, 0.175, 0.105], [0, 24, 0], 0),
      // ── the pack: carpets, pans, a birdcage, a lamp ──
      { shape: 'rbox', bone: 'chest', segs: 0, size: [0.46, 0.52, 0.24], pos: [0, 0.0, -0.27], round: 0.4, color: 0x6b5040, mat: 'leather' },
      ...[-0.13, 0.13].map((x): P => ({ shape: 'box', bone: 'chest', size: [0.045, 0.54, 0.27], pos: [x, 0, -0.27], color: LEATHER, shade: 0.8, mat: 'leather' })),
      { shape: 'loft', bone: 'chest', path: [[-0.34, 0.32, -0.27, 0.075], [0.34, 0.33, -0.27, 0.075]], sides: 12, capStart: 'flat', capEnd: 'flat', color: 'secondary', mat: 'cloth' },
      { shape: 'loft', bone: 'chest', path: [[-0.3, 0.44, -0.24, 0.056], [0.3, 0.46, -0.25, 0.056]], sides: 11, capStart: 'flat', capEnd: 'flat', color: 0x4f5a78, mat: 'cloth' },
      ...[-0.26, 0.26].map((x): P => ({ shape: 'torus', bone: 'chest', r: 0.078, tube: 0.012, segs: 12, sides: 3, pos: [x, 0.325, -0.27], rot: [0, 0, 90], color: GILT, mat: 'metal' })),
      { shape: 'cyl', bone: 'chest', r: 0.105, h: 0.03, sides: 16, pos: [-0.27, -0.02, -0.27], rot: [0, 0, 84], color: 0xa3603f, mat: 'metal', gloss: 0.7 },
      { shape: 'cyl', bone: 'chest', r: 0.012, h: 0.18, sides: 5, pos: [-0.27, -0.18, -0.27], color: IRON, mat: 'metal' },
      ...place([{ shape: 'crystal', bone: 'x', r: 0.034, h: 0.11, sides: 6, color: 'accent', emissive: 1 }, { shape: 'cone', bone: 'x', r: 0.05, h: 0.045, sides: 7, pos: [0, 0.055, 0], color: IRON, mat: 'metal' }, { shape: 'cyl', bone: 'x', r: 0.046, h: 0.022, sides: 7, pos: [0, -0.062, 0], color: IRON, mat: 'metal' }], { bone: 'chest', pos: [0.31, 0.12, -0.2] }),
      { shape: 'loft', bone: 'chest', path: [[0.26, 0.34, -0.22, 0.01], [0.31, 0.28, -0.2, 0.008], [0.31, 0.2, -0.2, 0.006]], sides: 4, color: IRON, mat: 'metal' },
      // ledger and coin scales
      ...book('hand_L', [-0.06, 0.03, 0.03], [20, 0, 0], 1.2, 0x4d2b32, true),
      { shape: 'cyl', bone: 'scale_0', r: 0.007, h: 0.22, sides: 5, pos: [0, -0.02, 0], rot: [0, 0, 90], color: GILT, mat: 'metal', gloss: 0.8 },
      ...[-0.1, 0.1].flatMap((x): P[] => [
        { shape: 'cyl', bone: 'scale_0', r: 0.003, h: 0.12, sides: 4, pos: [x, -0.08, 0], color: GILT, mat: 'metal' },
        { shape: 'lathe', bone: 'scale_0', profile: [[0.005, -0.02], [0.05, 0], [0.048, 0.006]], sides: 12, pos: [x, -0.15, 0], color: GILT, mat: 'metal', gloss: 0.8 },
      ]),
      { shape: 'sphere', bone: 'scale_0', r: 0.022, detail: 1, pos: [0.1, -0.135, 0], color: 'accent', emissive: 1 },
    ],
    portrait: { yaw: -20, center: 0.76, zoom: 0.84 },
  } satisfies ModelRecipe);
}

// ── Emmerich, about 40: the hollow herald. Halved tabard, a banner staff, a message nobody is left to hear ────────
{
  const p = body({ hipY: 0.98, spineY: 1.1, chestY: 1.29, neckY: 1.54, headY: 1.62, shoulderW: 0.2, shoulderY: 1.47, thigh: 0.48, shin: 0.43 });
  registerStance('npc_emmerich', p, {
    dur: 8,
    lean: -2,
    spread: 4,
    shift: 0.002,
    breath: 0.6,
    head: [[0, -5, 0, 0], [0.35, -5, 14, 0], [0.5, -5, 14, 0], [0.75, -5, -12, 0]],
    R: [{ t: 0, at: [-0.33, 1.22, 0.18], pole: [-1, -0.9, -0.3] }],
    L: [{ t: 0, at: [0.12, 1.14, 0.19], hand: [-20, -50, 50], pole: [1, -0.6, -0.2] }],
  });
  registerModelRecipe('npc_emmerich', {
    ...HUMAN,
    proportions: p,
    palette: { base: 0x3f7480, secondary: 0xb9ad98, metal: 0xc99a50, skin: 0xa8a4a6, accent: 0x9fd6e6, dark: 0x2f3440, bone: 0xf0e6cf },
    glow: 1.9,
    height: 2.05,
    held: { grip: 'none', parts: [], set: 'npc_emmerich' },
    chains: [
      { name: 'tabard', bone: 'hips', pos: [0, 0.04, 0.13], dir: [0, -1, 0.1], segments: 3, segLen: 0.22, stiffness: 50, damping: 7, drag: 0.9, sway: 2 },
      { name: 'back', bone: 'hips', pos: [0, 0.04, -0.13], dir: [0, -1, -0.12], segments: 3, segLen: 0.22, stiffness: 46, damping: 7, drag: 1, sway: 2 },
      { name: 'flag', bone: 'hand_R', pos: [-0.02, 0.72, 0.05], dir: [-0.02, -1, 0.0], segments: 3, segLen: 0.19, stiffness: 20, damping: 4, drag: 1.5, sway: 7 },
      { name: 'plume', bone: 'head', pos: [0.06, 0.25, -0.04], dir: [0.3, 0.2, -1], segments: 3, segLen: 0.12, stiffness: 34, damping: 4, drag: 1.4, sway: 6 },
    ],
    parts: [
      trunk(1.06, 1.02, 0.94, 0x55606c, 'metal'),
      { shape: 'lathe', bone: 'hips', profile: [[0.215, -0.32], [0.18, -0.14], [0.15, 0.06]], sides: 28, lobes: 7, lobeDepth: 0.05, squash: [1, 0.86], color: 0x55606c, mat: 'metal', legs: 0.7 },
      // tabard, halved teal and bone
      ...[-1, 1].map((s): P => ({ shape: 'loft', bone: 'chest', path: [[s * 0.075, -0.24, 0.13, 0.078, 0.018], [s * 0.082, -0.03, 0.146, 0.084, 0.018], [s * 0.085, 0.13, 0.118, 0.076, 0.018], [s * 0.095, 0.22, 0.03, 0.06, 0.02], [s * 0.09, 0.14, -0.1, 0.075, 0.018], [s * 0.08, -0.2, -0.13, 0.08, 0.018]], side: [1, 0, 0], sides: 6, power: 4, subdiv: 1, color: s > 0 ? 'base' : 'secondary' })),
      { shape: 'ribbon', bone: '', chain: 'tabard', width: 0.3, width2: 0.36, cols: 8, folds: 2, foldDepth: 0.02, bow: -0.05, rows: 2, jag: 0.3, color: 'base' },
      { shape: 'ribbon', bone: '', chain: 'back', width: 0.32, width2: 0.42, cols: 8, folds: 2, foldDepth: 0.03, bow: 0.06, rows: 2, jag: 0.4, color: 'secondary' },
      ...eclipse('chest', 0.066, [0, 0.0, 0.172], [-2, 0, 0], 12),
      ...belt(0.158, 0.05),
      // puffed shoulders and gorget
      { shape: 'lathe', bone: 'upperarm_L', profile: [[0.07, -0.18], [0.125, -0.09], [0.12, 0.02], [0.06, 0.09]], sides: 21, lobes: 7, lobeDepth: 0.12, color: 'base' },
      { shape: 'lathe', bone: 'upperarm_R', profile: [[0.07, -0.18], [0.125, -0.09], [0.12, 0.02], [0.06, 0.09]], sides: 21, lobes: 7, lobeDepth: 0.12, color: 'secondary' },
      { shape: 'lathe', bone: 'chest', profile: [[0.14, 0.17], [0.1, 0.23], [0.096, 0.28]], sides: 18, squash: [1, 0.9], color: 'metal', gloss: 0.7 },
      arm(0.29, 0.28, [0.062, 0.058, 0.048, 0.05, 0.04], { color: 'dark', sides: 9 }),
      { shape: 'lathe', bone: 'forearm_L', profile: [[0.046, -0.28], [0.066, -0.16], [0.09, -0.06]], sides: 12, color: 0x7a7888, mat: 'metal', gloss: 0.6, mirror: true },
      ...hands(LINEN, 'leather', 1),
      ...legs('dark', 0x4a3a34),
      ...face({ skin: 'skin', jaw: 0.94, eyes: 'lit', brow: 0x5b555c }),
      ...hairCap(0x5b555c, { strands: 0, y0: -0.05 }),
      // chaperon with a long plume
      { shape: 'lathe', bone: 'head', profile: [[0.108, 0.13], [0.16, 0.15], [0.158, 0.2], [0.1, 0.22]], sides: 24, lobes: 6, lobeDepth: 0.06, lobeTwist: 60, pos: [0, 0, -0.016], rot: [-8, 0, -5], color: 'base' },
      { shape: 'sphere', bone: 'head', r: 0.11, detail: 1, squash: [1.1, 0.6, 1.1], pos: [-0.02, 0.22, -0.03], color: 'secondary' },
      { shape: 'ribbon', bone: '', chain: 'plume', width: 0.05, width2: 0.09, thickness: 0.02, cols: 4, folds: 1, foldDepth: 0.012, rows: 2, jag: 0.8, color: 'accent', mat: 'fur' },
      // horn at the belt
      { shape: 'loft', bone: 'hips', path: [[0.13, 0.0, 0.1, 0.016], [0.2, -0.1, 0.09, 0.022], [0.21, -0.22, 0.02, 0.034], [0.17, -0.27, -0.07, 0.054]], sides: 9, subdiv: 1, capEnd: 'flat', color: 'metal', gloss: 0.8 },
      // staff with the split banner
      ...place([
        { shape: 'loft', bone: 'x', path: [[0, -1.2, 0, 0.017], [0, 0.86, 0, 0.017]], sides: 7, color: WOOD, mat: 'wood' },
        { shape: 'cyl', bone: 'x', r: 0.013, h: 0.34, sides: 6, pos: [0, 0.76, 0], rot: [0, 0, 90], color: GILT, mat: 'metal' },
        ...eclipse('x', 0.062, [0, 0.96, 0], [0, 0, 0], 8, true),
      ], { bone: 'hand_R', pos: [0, -0.03, 0.05] }),
      { shape: 'ribbon', bone: '', chain: 'flag', width: 0.3, width2: 0.28, cols: 7, folds: 1.5, foldDepth: 0.03, rows: 2, jag: 1, color: 'base' },
      ...eclipse('flag_1', 0.055, [0, -0.02, 0.03], [0, 0, 0], 8),
    ],
    portrait: { yaw: -20, center: 0.78, zoom: 0.8 },
  } satisfies ModelRecipe);
}

// ── The Choir: no body. Five paper masks turn around a hole in the air; the veil below never touches the ground ───
{
  registerClipSet('npc_chor', { idle: { dur: 9, loop: true, tracks: { 'hips.p': [[0, 0, 0, 0, 'io'], [4.5, 0, 0.07, 0, 'io'], [9, 0, 0, 0, 'io']], hips: [[0, 0, 0, 0, 'io'], [3, 3, 8, 2, 'io'], [6, -2, -8, -3, 'io'], [9, 0, 0, 0, 'io']] } } }, { base: 'humanoid' });
  const mask = (bone: string, a: number, r: number, y: number, s: number, mouth: number, lit: boolean): P[] =>
    place(
      place(
        [
          { shape: 'shell', bone: 'x', r: [0.12, 0.17, 0.07], az: [-88, 88], pol: [8, 172], thickness: 0.014, segs: [8, 7], color: 'bone', mat: 'bone' },
          { shape: 'loft', bone: 'x', path: [[0, 0.05, 0.064, 0.012], [0, -0.01, 0.086, 0.017, 0.014], [0, -0.026, 0.07, 0.016]], sides: 6, color: 'bone', mat: 'bone' },
          { shape: 'loft', bone: 'x', path: [[0.02, 0.034, 0.068, 0.006], [0.048, 0.044, 0.062, 0.02, 0.012], [0.082, 0.03, 0.046, 0.005]], sides: 7, color: lit ? 'accent' : DISC, emissive: lit ? 1 : undefined, mat: lit ? undefined : 'leather', mirror: true },
          { shape: 'sphere', bone: 'x', r: 0.026, detail: 1, squash: [0.8 + mouth * 0.4, 0.5 + mouth * 1.1, 0.4], pos: [0, -0.085, 0.056], color: DISC, mat: 'leather' },
          { shape: 'loft', bone: 'x', path: [[0.05, 0.02, 0.066, 0.004], [0.054, -0.06, 0.056, 0.008, 0.004], [0.05, -0.11, 0.044, 0.002]], sides: 4, color: 'accent', emissive: 1 },
        ],
        { bone: 'x', pos: [0, y, r], rot: [-8, 0, (a % 50) - 20], scale: s },
      ),
      { bone, rot: [0, a, 0] },
    );
  registerModelRecipe('npc_chor', {
    archetype: 'humanoid',
    palette: { base: 0x2d2440, secondary: 0x443359, metal: 0x8a6a3a, skin: 0xd8d0c4, accent: 0x9a6cff, dark: 0x120d1a, bone: 0xd6ccb8 },
    glow: 2.2,
    height: 2.0,
    shadowRadius: 0.5,
    anim: { set: 'npc_chor', hover: 0.14, bob: 0.04 },
    held: { grip: 'none', parts: [], set: 'npc_chor' },
    chains: [0, 1, 2, 3, 4].map((i) => ({ name: 'veil' + i, bone: 'hips', pos: [Math.sin(i * 1.257) * 0.13, 0.3, Math.cos(i * 1.257) * 0.13] as [number, number, number], dir: [Math.sin(i * 1.257) * 0.3, -1, Math.cos(i * 1.257) * 0.3] as [number, number, number], segments: 4, segLen: 0.24, stiffness: 14, damping: 3, drag: 1.8, sway: 9 })),
    // four masks hang in the air around the first one; each breathes in its own time
    spinners: [
      { name: 'maskA', bone: 'chest', pos: [0.4, 0.34, 0.05], spin: 0, bob: 0.07, bobHz: 0.21, tilt: [4, -10] },
      { name: 'maskB', bone: 'chest', pos: [-0.42, 0.18, 0.12], spin: 0, bob: 0.06, bobHz: 0.27, tilt: [-4, 14] },
      { name: 'maskC', bone: 'chest', pos: [0.36, -0.14, 0.22], spin: 0, bob: 0.08, bobHz: 0.17, tilt: [8, 12] },
      { name: 'maskD', bone: 'chest', pos: [-0.26, -0.4, 0.26], spin: 0, bob: 0.05, bobHz: 0.31, tilt: [10, -16] },
    ],
    parts: [
      { shape: 'lathe', bone: 'hips', profile: [[0.02, -0.5], [0.17, -0.2], [0.2, 0.15], [0.15, 0.46], [0.2, 0.62], [0.13, 0.78], [0.0, 0.86]], sides: 28, subdiv: 1, lobes: 7, lobeDepth: 0.22, lobeTwist: 200, color: 'base' },
      ...[0, 1, 2, 3, 4].map((i): P => ({ shape: 'ribbon', bone: '', chain: 'veil' + i, width: 0.2, width2: 0.12, across: i === 1 || i === 4 ? 'z' : 'x', cols: 5, folds: 1.5, foldDepth: 0.03, rows: 2, jag: 1, color: i % 2 ? 'secondary' : 'base' })),
      { shape: 'sphere', bone: 'chest', r: 0.13, detail: 1, pos: [0, 0.2, 0.1], color: DISC, mat: 'leather' },
      { shape: 'torus', bone: 'chest', r: 0.155, tube: 0.014, segs: 26, sides: 4, pos: [0, 0.2, 0.12], rot: [90, 0, 0], color: 'accent', emissive: 1 },
      ...mask('head', 0, 0.12, 0.08, 1.15, 0.6, true),
      ...mask('maskA', 24, 0, 0, 0.95, 0.1, true),
      ...mask('maskB', -26, 0, 0, 1.0, 1, false),
      ...mask('maskC', 30, 0, 0, 0.8, 0.5, false),
      ...mask('maskD', -16, 0, 0, 0.74, 0.9, true),
    ],
    portrait: { yaw: -10, center: 0.7, zoom: 0.95 },
  } satisfies ModelRecipe);
}

// ── The sapling: knee-high hope. A twisted little trunk with two leaves for hands and a light in the hollow ───────
{
  const p = body({ hipY: 0.36, spineY: 0.46, chestY: 0.62, neckY: 0.8, headY: 0.86, shoulderW: 0.12, shoulderY: 0.72, upperArm: 0.2, foreArm: 0.18, hipW: 0.09, thigh: 0.18, shin: 0.15 });
  registerStance('npc_schoessling', p, {
    dur: 5,
    lean: 0,
    spread: 14,
    breath: 2.4,
    shift: 0.02,
    head: [[0, -6, 16, 10], [0.3, -8, 12, 14], [0.55, -4, -16, -12], [0.8, -6, -12, -8]],
    L: [{ t: 0, at: [0.32, 0.86, 0.1], pole: [0.6, -1, 0], hand: [0, 0, -40] }, { t: 0.5, at: [0.36, 0.78, 0.12], pole: [0.6, -1, 0], hand: [0, 0, -60] }],
    R: [{ t: 0, at: [-0.34, 0.76, 0.12], pole: [-0.6, -1, 0], hand: [0, 0, 60] }, { t: 0.5, at: [-0.3, 0.88, 0.1], pole: [-0.6, -1, 0], hand: [0, 0, 36] }],
  });
  const BARK = 0x6d5440;
  const LEAF = 0x6f9a4c;
  registerModelRecipe('npc_schoessling', {
    ...HUMAN,
    proportions: p,
    palette: { base: BARK, secondary: LEAF, metal: 0xc99a50, skin: BARK, accent: 0x9cf07a, dark: 0x33281f, bone: 0xe8dcc2 },
    glow: 2.2,
    height: 1.35,
    shadowRadius: 0.36,
    held: { grip: 'none', parts: [], set: 'npc_schoessling' },
    parts: [
      { shape: 'loft', bone: 'hips', path: [[0.02, -0.12, 0, 0.13, 0.11, -30], [-0.01, 0.06, 0.01, 0.105, 0.095, 10], [0.02, 0.24, 0, 0.12, 0.105, 50], [0, 0.4, 0, 0.09, 0.085, 90], [0, 0.5, 0.0, 0.07, 0.07, 120]], bones: ['hips', 'spine', 'chest', 'chest', 'neck'], sides: 11, subdiv: 2, power: 1.6, color: 'base', mat: 'bark' },
      // roots for feet
      ...[-34, 0, 36].flatMap((a): P[] => place([tine('foot_L', [[0, 0.13, 0], [0, 0.05, 0.05], [0, -0.01, 0.15], [0, -0.02, 0.22]], 0.034, { color: 'base', mat: 'bark' })], { bone: 'foot_L', rot: [0, a, 0] }).map((q) => ({ ...q, mirror: true }) as P)),
      { shape: 'loft', bone: 'thigh_L', path: [[0, 0.06, 0, 0.07], [0.01, -0.12, 0.01, 0.052], [0, -0.3, 0, 0.046]], bones: ['thigh_L', 'shin_L', 'shin_L'], sides: 8, color: 'base', shade: 0.9, mat: 'bark', mirror: true },
      // head: a knot with a glowing hollow and two seed eyes
      { shape: 'loft', bone: 'head', path: [[0, -0.06, 0.0, 0.07, 0.066], [0, 0.04, 0.012, 0.12, 0.112, 20], [0, 0.15, 0.0, 0.118, 0.11, 50], [0.02, 0.25, -0.01, 0.07, 0.07, 80]], sides: 11, subdiv: 1, power: 1.7, color: 'base', shade: 1.1, mat: 'bark' },
      { shape: 'loft', bone: 'head', path: [[0.02, 0.1, 0.118, 0.012], [0.05, 0.106, 0.12, 0.03, 0.018], [0.08, 0.1, 0.096, 0.01]], sides: 8, color: 'accent', emissive: 1, mirror: true },
      { shape: 'sphere', bone: 'head', r: 0.02, detail: 1, squash: [1.4, 0.8, 0.6], pos: [0, 0.03, 0.12], color: 'dark', mat: 'leather' },
      { shape: 'crystal', bone: 'chest', r: 0.036, h: 0.1, sides: 6, pos: [0.005, 0.02, 0.105], color: 'accent', emissive: 1 },
      { shape: 'torus', bone: 'chest', r: 0.055, tube: 0.016, segs: 12, sides: 5, pos: [0.005, 0.02, 0.1], rot: [90, 0, 0], scale: [0.8, 1, 1.2], color: 'dark', mat: 'bark' },
      // arms: twigs with one big leaf
      { shape: 'loft', bone: 'upperarm_L', path: [[-0.04, 0.0, 0, 0.044], [0, -0.1, 0, 0.032], [0, -0.2, 0, 0.03], [0, -0.38, 0, 0.018]], bones: ['upperarm_L', 'upperarm_L', 'forearm_L', 'hand_L'], sides: 7, color: 'base', mat: 'bark', mirror: true },
      tufts('hand_L', [0, -0.01, 0], 0.012, 0.012, [{ y: 0, n: 3, len: 0.2, droop: -8, w: 0.44 }, { y: -0.02, n: 2, len: 0.13, droop: 30, w: 0.4 }], { color: 'secondary', mat: 'foliage', seed: 3, arc: [10, 170] }),
      tufts('hand_R', [0, -0.01, 0], 0.012, 0.012, [{ y: 0, n: 3, len: 0.2, droop: -8, w: 0.44 }, { y: -0.02, n: 2, len: 0.13, droop: 30, w: 0.4 }], { color: 'secondary', mat: 'foliage', seed: 5, arc: [190, 350] }),
      // crown
      tine('head', [[0.0, 0.2, -0.01], [0.03, 0.32, -0.02], [0.0, 0.44, 0.0]], 0.03, { color: 'base', mat: 'bark' }),
      tine('head', [[-0.02, 0.22, 0], [-0.1, 0.32, 0.0], [-0.12, 0.42, 0.02]], 0.02, { color: 'base', mat: 'bark' }),
      tufts('head', [0, 0.29, -0.03], 0.07, 0.07, [{ y: 0.17, n: 5, len: 0.2, droop: -44, w: 0.42, k: 0.3 }, { y: 0.07, n: 8, len: 0.22, droop: 4, w: 0.42, k: 0.9 }, { y: 0.0, n: 9, len: 0.16, droop: 24, w: 0.42, k: 1.3 }], { color: 'secondary', mat: 'foliage', seed: 11, vary: 0.5 }),
      ...[[0.12, 0.42, 0.06], [-0.14, 0.44, 0.03], [0.02, 0.52, -0.04]].map(([x, y, z]): P => ({ shape: 'crystal', bone: 'head', r: 0.022, h: 0.07, sides: 5, pos: [x!, y!, z!], color: 'accent', emissive: 1 })),
      { shape: 'lathe', bone: 'chest', profile: [[0.11, 0.09], [0.125, 0.12], [0.095, 0.16]], sides: 14, lobes: 5, lobeDepth: 0.1, color: 0xa8543c, mat: 'cloth' },
      { shape: 'loft', bone: 'chest', path: [[0.05, 0.11, 0.1, 0.03, 0.01], [0.07, 0.02, 0.13, 0.036, 0.01], [0.06, -0.07, 0.13, 0.03, 0.008]], sides: 5, color: 0xa8543c, mat: 'cloth' },
    ],
    portrait: { yaw: -16, center: 0.68, zoom: 1.0 },
  } satisfies ModelRecipe);
}
