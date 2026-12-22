/** The keepers of the refuge: Ilm (gate), Selma (archive), Fenn (chronicle), the lantern child. */
import { registerModelRecipe } from '../../registry';
import type { ModelRecipe } from '../../types';
import { belt, book, cuff, DISC, eclipse, face, GILT, hairCap, hands, IRON, LEATHER, legs, PAPER, place, radial, robe, sleeves, trunk, tufts, WOOD } from './kit';
import type { P } from './kit';
import { body, registerStance } from './pose';

const HUMAN = { archetype: 'humanoid', shadowRadius: 0.48, anim: { walkSpeed: 1.3, runSpeed: 4 } } as const;

// ── Ilm: ageless, gentle, a bone-white robe with the gold stole of the gate; the ring of the eclipse on a tall staff ──
{
  const p = body({ hipY: 0.98, spineY: 1.1, chestY: 1.28, neckY: 1.53, headY: 1.61, shoulderW: 0.18, shoulderY: 1.46, hipW: 0.09, thigh: 0.47, shin: 0.44 });
  registerStance('npc_ilm', p, {
    dur: 8,
    lean: 1,
    shift: 0.008,
    head: [[0, 6, 6, 3], [0.4, 8, -4, -3], [0.7, 2, 10, 2]],
    R: [{ t: 0, at: [-0.33, 1.2, 0.2], pole: [-1, -0.8, -0.4] }],
    L: [{ t: 0, at: [0.27, 1.06, 0.3], hand: [-88, 0, -14] }, { t: 0.45, at: [0.3, 1.12, 0.32], hand: [-94, 0, -20] }],
  });
  registerModelRecipe('npc_ilm', {
    ...HUMAN,
    proportions: p,
    palette: { base: 0xcfc4ae, secondary: 0x8c8296, metal: 0xc99a50, skin: 0xd8b094, accent: 0xffe2a0, dark: 0x5b5366, bone: 0xf0e6cf },
    glow: 2,
    height: 2.0,
    held: { grip: 'none', parts: [], set: 'npc_ilm' },
    chains: [
      { name: 'cape', bone: 'chest', pos: [0, 0.16, -0.1], dir: [0, -1, -0.12], segments: 5, segLen: 0.24, stiffness: 36, damping: 6, drag: 1.3, sway: 2.6 },
      { name: 'stole', bone: 'chest', pos: [0, 0.0, 0.14], dir: [0, -1, 0.12], segments: 4, segLen: 0.24, stiffness: 60, damping: 8, drag: 0.7, sway: 1.4 },
    ],
    parts: [
      ...robe(0.92, 0.155, 0.36, { color: 'base', hem: 'metal', lobes: 9, depth: 0.12 }),
      { shape: 'lathe', bone: 'hips', profile: [[0.351, -0.82], [0.347, -0.795]], sides: 36, lobes: 9, lobeDepth: 0.12, squash: [1, 0.86], color: 'metal', legs: 0.4 },
      trunk(0.98, 0.98, 0.96, 'base'),
      { shape: 'ribbon', bone: '', chain: 'cape', width: 0.36, width2: 0.78, cols: 9, folds: 3, foldDepth: 0.055, bow: 0.12, rows: 2, color: 'secondary' },
      { shape: 'ribbon', bone: '', chain: 'stole', width: 0.15, width2: 0.17, cols: 4, folds: 1, foldDepth: 0.006, bow: -0.02, rows: 1, color: 0x9a7238, mat: 'cloth' },
      ...eclipse('stole_1', 0.05, [0, -0.1, 0.045], [-7, 0, 0], 10),
      ...eclipse('stole_3', 0.04, [0, -0.06, 0.04], [-7, 0, 0], 8),
      ...belt(0.15, 0.05, 0x9a7238, 'metal'),
      // mantle with scalloped gilt edge, tall soft collar
      { shape: 'lathe', bone: 'chest', profile: [[0.285, -0.02], [0.255, 0.1], [0.17, 0.2], [0.08, 0.25]], sides: 36, lobes: 9, lobeDepth: 0.07, lobeFade: 0.9, squash: [1, 0.78], color: 'secondary', shade: 1.08 },
      { shape: 'lathe', bone: 'chest', profile: [[0.293, -0.034], [0.284, 0.006]], sides: 36, lobes: 9, lobeDepth: 0.07, squash: [1, 0.78], color: 'metal' },
      { shape: 'lathe', bone: 'chest', profile: [[0.12, 0.19], [0.092, 0.25], [0.112, 0.33], [0.098, 0.335], [0.08, 0.26]], sides: 18, squash: [1, 0.9], pos: [0, 0, -0.012], color: 'base' },
      { shape: 'crystal', bone: 'chest', r: 0.03, h: 0.08, sides: 6, pos: [0, 0.16, 0.15], color: 'accent', emissive: 1 },
      sleeves(0.98, 'base'),
      { shape: 'lathe', bone: 'forearm_L', profile: [[0.115, -0.235], [0.088, -0.15], [0.054, -0.03]], sides: 16, color: 'base', shade: 1.05, mirror: true },
      { shape: 'lathe', bone: 'forearm_L', profile: [[0.119, -0.246], [0.115, -0.222]], sides: 16, color: 'metal', mirror: true },
      ...hands('skin', 'skin', 0.96),
      ...legs('dark', LEATHER, true),
      ...face({ jaw: 0.9, brow: 0x8a7f86, eyes: 'shut' }),
      ...hairCap(0xb9b0b4, { strands: 0, y0: -0.05 }),
      { shape: 'loft', bone: 'head', path: [[0.09, 0.1, -0.01, 0.028, 0.034], [0.104, -0.02, 0.0, 0.028, 0.03], [0.1, -0.14, 0.02, 0.02], [0.09, -0.2, 0.03, 0.005]], sides: 6, subdiv: 1, color: 0xb9b0b4, mat: 'fur', mirror: true },
      // crown of the gate: a thin ring of rays
      { shape: 'torus', bone: 'head', r: 0.112, tube: 0.012, segs: 18, sides: 4, pos: [0, 0.145, -0.018], rot: [-8, 0, 0], color: 'metal', gloss: 0.8 },
      ...place(radial({ shape: 'crystal', bone: 'x', r: 0.012, h: 0.11, sides: 4, mid: 0.3, color: 'metal', gloss: 0.8 } as P, 9, 0.112, { y: 0.055, startDeg: -80, arcDeg: 180 }), { bone: 'head', pos: [0, 0.145, -0.018], rot: [-8, 0, 0] }),
      // the staff
      ...place([
        { shape: 'loft', bone: 'x', path: [[0, -1.18, 0, 0.018], [0, -0.3, 0, 0.022], [0, 0.72, 0, 0.018]], sides: 8, color: WOOD, mat: 'wood' },
        ...[-0.12, 0.12, 0.66].map((y): P => ({ shape: 'torus', bone: 'x', r: 0.024, tube: 0.009, segs: 8, sides: 3, pos: [0, y, 0], color: GILT, mat: 'metal', gloss: 0.8 })),
        { shape: 'cyl', bone: 'x', r: 0.095, h: 0.02, sides: 22, pos: [0, 0.88, 0], rot: [90, 0, 0], color: DISC, mat: 'metal' },
        { shape: 'torus', bone: 'x', r: 0.125, tube: 0.017, segs: 22, sides: 4, pos: [0, 0.88, 0], rot: [90, 0, 0], color: 'accent', emissive: 1 },
        ...Array.from({ length: 12 }, (_q, i): P => ({ shape: 'extrude', bone: 'x', outline: [[-0.013, 0.145], [0.013, 0.145], [0, i % 2 ? 0.2 : 0.25]], depth: 0.016, pos: [0, 0.88, 0], rot: [0, 0, i * 30], color: GILT, mat: 'metal', gloss: 0.8, smooth: 0 })),
      ], { bone: 'hand_R', pos: [0.0, -0.03, 0.05] }),
    ],
    portrait: { yaw: -20, center: 0.76, zoom: 0.82 },
  } satisfies ModelRecipe);
}

// ── Selma, 61: a column of lilac cloth, a bun like a clenched fist, the ledger of the dead locked in both arms ──
{
  const p = body({ hipY: 0.96, shoulderW: 0.165, hipW: 0.08 });
  registerStance('npc_selma', p, {
    dur: 7.5,
    lean: 0,
    shift: 0.004,
    spread: 2,
    breath: 0.7,
    head: [[0, 9, 0, 0], [0.45, 9, 3, 0], [0.55, -3, 16, 2], [0.8, -3, 14, 2], [0.9, 8, 0, 0]],
    L: [{ t: 0, at: [-0.02, 1.13, 0.235], hand: [-20, -60, 60], pole: [1, -1, -0.2] }],
    R: [{ t: 0, at: [0.03, 1.27, 0.24], hand: [-20, 60, -60], pole: [-1, -0.7, -0.2] }],
  });
  const HAIR = 0xaaa4b2;
  registerModelRecipe('npc_selma', {
    ...HUMAN,
    proportions: p,
    palette: { base: 0x5a5178, secondary: 0x3b3552, metal: 0xc99a50, skin: 0xd9b7a2, accent: 0xb9a7e0, dark: 0x2a2638, bone: 0xf0e6cf },
    glow: 1.8,
    height: 1.88,
    held: { grip: 'none', parts: [], set: 'npc_selma' },
    chains: [{ name: 'keys', bone: 'hips', pos: [-0.15, 0.03, 0.07], dir: [-0.1, -1, 0.05], segments: 3, segLen: 0.09, stiffness: 22, damping: 3, drag: 1, sway: 3, hang: 0.6 }],
    parts: [
      ...robe(0.9, 0.145, 0.27, { color: 'base', hem: 'secondary', lobes: 10, depth: 0.09, twist: 0 }),
      { shape: 'loft', bone: 'hips', path: [[0, 0.02, 0.125, 0.045, 0.014], [0, -0.4, 0.19, 0.06, 0.014], [0, -0.88, 0.245, 0.075, 0.014]], side: [1, 0, 0], sides: 6, power: 4, capStart: 'flat', capEnd: 'flat', color: 'secondary', legs: 0.4 },
      ...[0, 1, 2, 3, 4, 5].map((i): P => ({ shape: 'sphere', bone: 'hips', r: 0.012, detail: 1, pos: [0, -0.04 - i * 0.08, 0.146 + i * 0.0125], color: GILT, mat: 'metal', gloss: 0.8 })),
      trunk(0.92, 0.9, 0.9, 'base'),
      ...belt(0.142, 0.055, 'secondary'),
      // shoulder cape, white ruff
      { shape: 'lathe', bone: 'chest', profile: [[0.255, 0.0], [0.23, 0.1], [0.15, 0.19], [0.08, 0.235]], sides: 28, subdiv: 1, squash: [1, 0.8], color: 'secondary' },
      { shape: 'lathe', bone: 'chest', profile: [[0.262, -0.014], [0.256, 0.018]], sides: 28, squash: [1, 0.8], color: 'accent', shade: 0.7, mat: 'cloth' },
      { shape: 'lathe', bone: 'chest', profile: [[0.1, 0.225], [0.15, 0.25], [0.155, 0.27], [0.09, 0.275]], sides: 30, lobes: 10, lobeDepth: 0.12, squash: [1, 0.92], color: 0xd9d2c8, mat: 'cloth' },
      sleeves(0.9, 'base'),
      cuff(0.058, -0.24, 0xd9d2c8, 'cloth'),
      ...hands('skin', 'skin', 0.92),
      ...legs('dark', 0x2c2630, true),
      ...face({ jaw: 0.84, brow: HAIR, nose: 1.15 }),
      ...hairCap(HAIR, { strands: 0, y0: -0.04, twist: 60 }),
      { shape: 'lathe', bone: 'head', profile: [[0.03, -0.045], [0.066, -0.01], [0.056, 0.035], [0, 0.056]], sides: 18, lobes: 6, lobeDepth: 0.12, lobeTwist: 130, pos: [0, 0.232, -0.06], rot: [-24, 0, 0], color: HAIR, mat: 'fur' },
      { shape: 'loft', bone: 'head', path: [[0.1, 0.19, -0.06, 0.006], [-0.07, 0.255, -0.07, 0.008], [-0.12, 0.285, -0.085, 0.024, 0.008], [-0.17, 0.325, -0.1, 0.003]], sides: 5, color: 'accent', shade: 0.95, mat: 'fur' },
      { shape: 'torus', bone: 'head', r: 0.027, tube: 0.005, segs: 14, sides: 4, arc: 180, pos: [0.038, 0.074, 0.12], rot: [90, 0, 180], color: GILT, mat: 'metal', gloss: 0.8, mirror: true },
      { shape: 'loft', bone: 'head', path: [[0.064, 0.074, 0.112, 0.004], [0.096, 0.084, 0.02, 0.004]], sides: 4, color: GILT, mat: 'metal', mirror: true },
      // key ring
      { shape: 'torus', bone: 'keys_0', r: 0.05, tube: 0.008, segs: 16, sides: 4, pos: [0, -0.05, 0], rot: [90, 0, 0], color: GILT, mat: 'metal', gloss: 0.8 },
      ...[-1, 0, 1].flatMap((i): P[] => place([{ shape: 'cyl', bone: 'x', r: 0.008, h: 0.14, sides: 5, pos: [0, -0.07, 0], color: i ? IRON : GILT, mat: 'metal', gloss: 0.7 }, { shape: 'torus', bone: 'x', r: 0.02, tube: 0.007, segs: 10, sides: 4, rot: [90, 0, 0], color: i ? IRON : GILT, mat: 'metal', gloss: 0.7 }, { shape: 'box', bone: 'x', size: [0.04, 0.03, 0.01], pos: [0.02, -0.125, 0], color: i ? IRON : GILT, mat: 'metal' }], { bone: 'keys_1', pos: [i * 0.022, -0.02, i * 0.012], rot: [i * 6, i * 30, i * 12] })),
      // the great ledger against her chest
      ...book('chest', [0.0, -0.035, 0.18], [-6, 0, 5], 1.24, 0x6b2f38, false),
    ],
    portrait: { yaw: -16, center: 0.78, zoom: 0.8 },
  } satisfies ModelRecipe);
}

// ── Fenn, 22: the only bright blue in the ward. All elbows, ink on his nose, a book too big and a quill too fast ──
{
  const p = body({ hipY: 0.93, spineY: 1.04, chestY: 1.21, neckY: 1.43, headY: 1.51, shoulderW: 0.16, shoulderY: 1.37, upperArm: 0.28, foreArm: 0.28, hipW: 0.085, thigh: 0.45, shin: 0.41 });
  registerStance('npc_fenn', p, {
    dur: 4.8,
    lean: 6,
    spread: 2,
    shift: 0.022,
    head: [[0, 16, 4, 6], [0.4, 16, 8, 4], [0.52, -6, -16, -6], [0.74, -7, -18, -7], [0.84, 14, 4, 6]],
    L: [{ t: 0, at: [0.12, 1.1, 0.27], hand: [20, 0, 6] }, { t: 0.55, at: [0.13, 1.07, 0.25], hand: [14, 0, 6] }],
    R: [{ t: 0, at: [-0.02, 1.2, 0.29], pole: [-1, -0.6, -0.4] }, { t: 0.08, at: [0.04, 1.2, 0.28], pole: [-1, -0.6, -0.4] }, { t: 0.16, at: [-0.01, 1.2, 0.27], pole: [-1, -0.6, -0.4] }, { t: 0.24, at: [0.05, 1.2, 0.27], pole: [-1, -0.6, -0.4] }, { t: 0.32, at: [0.0, 1.2, 0.26], pole: [-1, -0.6, -0.4] }, { t: 0.55, at: [-0.17, 1.33, 0.27], pole: [-1, -0.6, -0.4] }, { t: 0.75, at: [-0.17, 1.35, 0.26], pole: [-1, -0.6, -0.4] }],
  });
  const HAIR = 0xc49a58;
  registerModelRecipe('npc_fenn', {
    ...HUMAN,
    proportions: p,
    palette: { base: 0x4c8fbe, secondary: 0x2f5a80, metal: 0xc99a50, skin: 0xe6c0a2, accent: 0x8fc7e8, dark: 0x3a3440, bone: 0xf0e6cf },
    glow: 1.8,
    height: 1.76,
    held: { grip: 'none', parts: [], set: 'npc_fenn' },
    chains: [
      { name: 'scarf', bone: 'chest', pos: [0.07, 0.17, -0.09], dir: [0.12, -1, -0.5], segments: 4, segLen: 0.15, stiffness: 26, damping: 4.5, drag: 1.5, sway: 6 },
      { name: 'coat', bone: 'hips', pos: [0, 0.04, -0.1], dir: [0, -1, -0.16], segments: 3, segLen: 0.19, stiffness: 46, damping: 6, drag: 1.2, sway: 2.6 },
    ],
    parts: [
      trunk(0.86, 0.9, 0.88, 'base'),
      { shape: 'lathe', bone: 'hips', profile: [[0.235, -0.42], [0.19, -0.2], [0.14, 0.0], [0.13, 0.08]], sides: 32, lobes: 8, lobeDepth: 0.1, squash: [1, 0.84], color: 'base', legs: 0.8 },
      { shape: 'lathe', bone: 'hips', profile: [[0.241, -0.436], [0.236, -0.39]], sides: 32, lobes: 8, lobeDepth: 0.1, squash: [1, 0.84], color: 'metal', mat: 'cloth', legs: 0.8 },
      { shape: 'ribbon', bone: '', chain: 'coat', width: 0.26, width2: 0.44, cols: 7, folds: 2, foldDepth: 0.03, bow: 0.08, rows: 1, color: 'base', shade: 0.9 },
      // open front with a cream shirt, two rows of buttons
      { shape: 'loft', bone: 'chest', path: [[0, -0.2, 0.11, 0.034, 0.014], [0, -0.02, 0.124, 0.046, 0.014], [0, 0.14, 0.1, 0.04, 0.014]], side: [1, 0, 0], sides: 6, power: 4, color: 0xd9ceb8, mat: 'cloth' },
      ...[-0.16, -0.07, 0.02].map((y): P => ({ shape: 'sphere', bone: 'chest', r: 0.011, detail: 1, pos: [0.062, y, 0.118], color: GILT, mat: 'metal', gloss: 0.8, mirror: true })),
      ...belt(0.134, 0.05),
      // the endless scarf
      { shape: 'lathe', bone: 'chest', profile: [[0.1, 0.13], [0.136, 0.17], [0.136, 0.22], [0.09, 0.26]], sides: 24, subdiv: 1, lobes: 4, lobeDepth: 0.12, lobeTwist: 70, squash: [1, 0.96], color: 'metal', mat: 'cloth' },
      { shape: 'ribbon', bone: '', chain: 'scarf', width: 0.13, width2: 0.16, cols: 5, folds: 1.5, foldDepth: 0.02, rows: 2, jag: 0.5, color: 'metal', mat: 'cloth' },
      sleeves(0.86, 'base'),
      cuff(0.056, -0.22, 0xd9ceb8, 'cloth'),
      ...hands('skin', 'skin', 0.94),
      ...legs(0x55505e, LEATHER),
      ...face({ jaw: 0.88, brow: HAIR, nose: 1.0 }),
      { shape: 'sphere', bone: 'head', r: 0.011, detail: 1, squash: [1, 1, 0.4], pos: [0.012, 0.058, 0.142], color: 0x2c4a6e, mat: 'leather' },
      ...hairCap(HAIR, { strands: 10, len: 0.14, droop: 20, arc: [-100, 100], seed: 21, y0: -0.01 }),
      tufts('head', [0, 0.17, -0.03], 0.05, 0.06, [{ y: 0.02, n: 7, len: 0.12, droop: -30, w: 0.34 }, { y: -0.06, n: 8, len: 0.11, droop: 36, w: 0.34, k: 1.6 }], { color: HAIR, seed: 15, arc: [90, 290], vary: 0.3 }),
      // satchel with scrolls
      { shape: 'rbox', bone: 'hips', segs: 0, size: [0.09, 0.2, 0.24], pos: [-0.2, -0.08, -0.04], round: 0.3, color: LEATHER, mat: 'leather' },
      { shape: 'loft', bone: 'chest', path: [[-0.2, -0.24, -0.02, 0.016, 0.01], [-0.06, 0.04, 0.13, 0.018, 0.01], [0.13, 0.19, 0.03, 0.018, 0.01], [0.02, 0.04, -0.125, 0.018, 0.01], [-0.18, -0.24, -0.06, 0.016, 0.01]], sides: 5, subdiv: 1, color: LEATHER, mat: 'leather' },
      ...[-0.07, 0.0, 0.06].map((z, i): P => ({ shape: 'loft', bone: 'hips', path: [[-0.2, -0.02, z - 0.03, 0.022], [-0.21, 0.13 + i * 0.03, z - 0.05, 0.022]], sides: 7, capStart: 'flat', capEnd: 'flat', color: PAPER, shade: 1 - i * 0.08, mat: 'cloth' })),
      // book on the left forearm, quill in the right hand
      ...book('hand_L', [-0.07, 0.03, 0.02], [18, 0, 0], 1.25, 0x7a3a34, true),
      { shape: 'loft', bone: 'hand_R', path: [[0.02, -0.1, 0.05, 0.003], [0.0, 0.02, 0.05, 0.005], [-0.04, 0.16, 0.03, 0.03, 0.006], [-0.1, 0.3, 0.0, 0.004]], sides: 6, subdiv: 1, color: 0xe8e2d2, mat: 'fur' },
      { shape: 'crystal', bone: 'hand_R', r: 0.008, h: 0.04, sides: 4, pos: [0.022, -0.115, 0.05], color: 'accent', emissive: 1 },
    ],
    portrait: { yaw: -22, center: 0.78, zoom: 0.8 },
  } satisfies ModelRecipe);
}

// ── The lantern child, 13: barefoot in a sick-gown, a dead man's travelling coat dragging behind, one lantern of sun-glass ──
{
  const p = body({ hipY: 0.78, spineY: 0.88, chestY: 1.02, neckY: 1.2, headY: 1.27, shoulderW: 0.13, shoulderY: 1.15, upperArm: 0.23, foreArm: 0.22, hipW: 0.07, thigh: 0.38, shin: 0.34 });
  registerStance('npc_laternenkind', p, {
    dur: 7,
    lean: 3,
    spread: -1,
    shift: 0.01,
    breath: 0.7,
    head: [[0, -4, -10, 6], [0.4, -8, -12, 8], [0.6, 4, 10, -4], [0.85, 0, 4, 2]],
    R: [{ t: 0, at: [-0.2, 1.17, 0.27], pole: [-1, -0.8, -0.2] }, { t: 0.5, at: [-0.21, 1.2, 0.27], pole: [-1, -0.8, -0.2] }],
    L: [{ t: 0, at: [0.05, 0.98, 0.17], hand: [-30, -40, 40] }],
  });
  const HAIR = 0xddd6cc;
  registerModelRecipe('npc_laternenkind', {
    ...HUMAN,
    proportions: p,
    palette: { base: 0xd6cfc2, secondary: 0x4d485e, metal: 0xc99a50, skin: 0xe4cfc2, accent: 0xf6cf74, dark: 0x39344a, bone: 0xf0e6cf },
    glow: 2.4,
    height: 1.52,
    shadowRadius: 0.4,
    held: { grip: 'none', parts: [], set: 'npc_laternenkind' },
    chains: [
      { name: 'coat', bone: 'chest', pos: [0, 0.08, -0.09], dir: [0, -1, -0.24], segments: 5, segLen: 0.215, stiffness: 28, damping: 5, drag: 1.5, sway: 3 },
      { name: 'hair', bone: 'head', pos: [0, 0.06, -0.09], dir: [0, -1, -0.26], segments: 4, segLen: 0.12, stiffness: 30, damping: 5, drag: 1.3, sway: 4 },
    ],
    spinners: [{ name: 'motes', bone: 'hips', pos: [0, 0.1, 0], spin: 22, bob: 0.08, bobHz: 0.25, tilt: [6, 4] }],
    parts: [
      // thin gown, its hem already dissolving into light
      ...robe(0.56, 0.11, 0.21, { color: 'base', lobes: 8, depth: 0.12, twist: 10 }),
      tufts('hips', [0, -0.54, 0], 0.2, 0.175, [{ y: 0, n: 16, len: 0.1, droop: 84, w: 0.42 }], { color: 'base', mat: 'cloth', seed: 4, vary: 0.2 }),
      ...radial({ shape: 'crystal', bone: 'hips', r: 0.011, h: 0.05, sides: 4, color: 'accent', emissive: 1 } as P, 7, 0.21, { y: -0.63 }),
      trunk(0.68, 0.72, 0.7, 'base'),
      // the coat: huge lapels, sleeves rolled three times
      { shape: 'lathe', bone: 'chest', profile: [[0.235, -0.16], [0.215, 0.0], [0.15, 0.13], [0.09, 0.17]], sides: 28, subdiv: 1, lobes: 7, lobeDepth: 0.05, lobeFade: 0.8, squash: [1, 0.86], pos: [0, 0, -0.02], color: 'secondary' },
      { shape: 'loft', bone: 'chest', path: [[0.06, 0.14, 0.1, 0.05, 0.016], [0.09, 0.0, 0.165, 0.06, 0.016], [0.11, -0.16, 0.17, 0.05, 0.016], [0.12, -0.5, 0.17, 0.06, 0.014], [0.14, -0.72, 0.19, 0.07, 0.012]], side: [1, 0, 0], sides: 6, power: 3, subdiv: 1, color: 'secondary', shade: 1.16, mirror: true },
      { shape: 'ribbon', bone: '', chain: 'coat', width: 0.4, width2: 0.74, cols: 11, folds: 3, foldDepth: 0.05, bow: 0.14, rows: 2, jag: 0.5, color: 'secondary' },
      ...eclipse('coat_1', 0.075, [0, -0.08, -0.045], [-104, 0, 0], 0),
      { shape: 'lathe', bone: 'chest', profile: [[0.1, 0.12], [0.13, 0.17], [0.12, 0.25], [0.1, 0.25]], sides: 18, squash: [1, 0.94], pos: [0, 0, -0.02], color: 'secondary', shade: 0.85 },
      { shape: 'lathe', bone: 'upperarm_L', profile: [[0.068, -0.23], [0.072, -0.1], [0.062, 0.03]], sides: 12, color: 'secondary', mirror: true },
      { shape: 'lathe', bone: 'forearm_L', profile: [[0.088, -0.15], [0.09, -0.08], [0.07, 0.02]], sides: 12, color: 'secondary', mirror: true },
      { shape: 'lathe', bone: 'forearm_L', profile: [[0.096, -0.175], [0.1, -0.13], [0.094, -0.09]], sides: 12, color: 'secondary', shade: 1.3, mirror: true },
      { shape: 'loft', bone: 'forearm_L', path: [[0, -0.1, 0, 0.034], [0, -0.22, 0, 0.026]], sides: 7, color: 'skin', mat: 'skin', mirror: true },
      ...hands('skin', 'skin', 0.76),
      // bare legs and feet
      { shape: 'loft', bone: 'shin_L', path: [[0, 0.04, 0, 0.042], [0, -0.12, -0.006, 0.044], [0, -0.32, 0, 0.028]], sides: 8, color: 'skin', mat: 'skin', mirror: true },
      { shape: 'loft', bone: 'foot_L', path: [[0, 0.03, -0.045, 0.026, 0.03], [0, 0.012, 0.02, 0.03, 0.026], [0, -0.008, 0.1, 0.034, 0.014], [0, -0.012, 0.13, 0.02, 0.008]], side: [1, 0, 0], sides: 7, color: 'skin', mat: 'skin', mirror: true },
      ...face({ jaw: 0.86, brow: HAIR, nose: 0.6, s: 1.02 }),
      ...hairCap(HAIR, { s: 1.02, strands: 6, len: 0.1, droop: 66, arc: [-55, 55], seed: 6 }),
      { shape: 'loft', bone: 'head', path: [[0.09, 0.12, 0.03, 0.024, 0.03], [0.106, -0.02, 0.035, 0.026, 0.028], [0.1, -0.18, 0.05, 0.02], [0.09, -0.3, 0.06, 0.003]], sides: 6, subdiv: 1, color: HAIR, mat: 'fur', mirror: true },
      { shape: 'ribbon', bone: '', chain: 'hair', width: 0.19, width2: 0.13, thickness: 0.05, cols: 7, folds: 2.5, foldDepth: 0.03, bow: 0.05, jag: 0.8, color: HAIR, mat: 'fur' },
      // the lantern: a sun kept behind glass
      ...place([
        { shape: 'torus', bone: 'x', r: 0.05, tube: 0.007, segs: 14, sides: 4, rot: [90, 0, 0], color: GILT, mat: 'metal', gloss: 0.8 },
        { shape: 'cone', bone: 'x', r: 0.095, h: 0.075, sides: 8, pos: [0, -0.13, 0], color: GILT, mat: 'metal', gloss: 0.7 },
        { shape: 'sphere', bone: 'x', r: 0.074, detail: 2, squash: [1, 1.16, 1], pos: [0, -0.215, 0], color: 'accent', emissive: 1 },
        ...radial({ shape: 'loft', bone: 'x', path: [[0, -0.13, 0.078, 0.007], [0, -0.215, 0.094, 0.007], [0, -0.3, 0.07, 0.007]], sides: 4, subdiv: 1, color: GILT, mat: 'metal', gloss: 0.8 } as P, 5, 0),
        { shape: 'cyl', bone: 'x', r: 0.078, r2: 0.066, h: 0.035, sides: 10, pos: [0, -0.31, 0], color: GILT, mat: 'metal', gloss: 0.7 },
        ...Array.from({ length: 9 }, (_q, i): P => ({ shape: 'extrude', bone: 'x', outline: [[-0.008, 0.11], [0.008, 0.11], [0, i % 2 ? 0.15 : 0.185]], depth: 0.008, pos: [0, -0.215, 0.01], rot: [0, 0, i * 40], color: 'accent', emissive: 1, smooth: 0 })),
      ], { bone: 'hand_R', pos: [0, -0.07, 0.04] }),
      ...[0, 1, 2, 3, 4].map((i): P => ({ shape: 'crystal', bone: 'motes', r: 0.012, h: 0.04, sides: 4, pos: [Math.sin(i * 1.26) * (0.36 + (i % 2) * 0.1), i * 0.11 - 0.2, Math.cos(i * 1.26) * 0.36], color: 'accent', emissive: 1 })),
    ],
    portrait: { yaw: -20, center: 0.74, zoom: 0.84 },
  } satisfies ModelRecipe);
}
