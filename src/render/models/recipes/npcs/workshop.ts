/** The masters of the workshops: Brannok (smith), Ysolde (alchemist), Orrin (artifacts), Reva (training). */
import { registerModelRecipe } from '../../registry';
import type { ModelRecipe } from '../../types';
import { arm, beard, belt, cuff, eclipse, face, GILT, hairCap, hands, IRON, LEATHER, legs, LINEN, PAPER, place, radial, robe, sleeves, tine, trunk, tufts, WOOD } from './kit';
import type { P } from './kit';
import { body, registerStance } from './pose';
import type { V3 } from './pose';

const HUMAN = { archetype: 'humanoid', shadowRadius: 0.5, anim: { walkSpeed: 1.4, runSpeed: 4.2 } } as const;

// ── Brannok, 54: a door of a man. Ember beard, scorched apron, both fists on the hammer that forged the seals ──
{
  const p = body({ hipY: 0.94, chestY: 1.27, neckY: 1.55, headY: 1.62, shoulderW: 0.3, shoulderY: 1.49, upperArm: 0.32, foreArm: 0.3, hipW: 0.13 });
  const grip: V3 = [0.02, 1.0, 0.36];
  registerStance('npc_brannok', p, {
    dur: 7,
    lean: 7,
    spread: 9,
    shift: 0.02,
    breath: 1.7,
    head: [[0, 4, 0, 0], [0.3, 6, -14, -2], [0.45, 4, -14, -2], [0.62, 2, 10, 3], [0.8, 5, 4, 1]],
    L: [{ t: 0, at: [grip[0] + 0.03, grip[1] + 0.07, grip[2] - 0.02], pole: [1, -0.4, -0.2], hand: [-60, 0, -40] }],
    R: [{ t: 0, at: [grip[0] - 0.05, grip[1] - 0.03, grip[2] - 0.02], pole: [-1, -0.4, -0.2], hand: [-60, 0, 40] }],
  });
  const BEARD = 0xa8623a;
  const hammer: P[] = [
    { shape: 'loft', bone: 'root', path: [[0.02, 0.1, 0.4, 0.026], [0.02, 0.6, 0.39, 0.023], [0.02, 1.06, 0.37, 0.028]], sides: 8, color: WOOD, mat: 'wood' },
    ...[0.84, 0.9, 0.96].map((y): P => ({ shape: 'torus', bone: 'root', r: 0.027, tube: 0.008, segs: 10, sides: 4, pos: [0.02, y, 0.375], color: LEATHER, mat: 'leather' })),
    { shape: 'rbox', bone: 'root', segs: 1, size: [0.4, 0.21, 0.21], pos: [0.02, 0.12, 0.4], round: 0.24, color: 0x6c6a78, mat: 'metal', gloss: 0.7 },
    { shape: 'rbox', bone: 'root', segs: 0, size: [0.07, 0.24, 0.24], pos: [0.19, 0.12, 0.4], round: 0.2, color: 0x8b8a98, mat: 'metal', gloss: 0.8 },
    { shape: 'rbox', bone: 'root', segs: 0, size: [0.07, 0.24, 0.24], pos: [-0.15, 0.12, 0.4], round: 0.2, color: 0x8b8a98, mat: 'metal', gloss: 0.8 },
    { shape: 'extrude', bone: 'root', outline: [[-0.05, -0.05], [-0.01, -0.02], [0.03, -0.06], [0.02, 0], [0.05, 0.05], [0, 0.02], [-0.04, 0.06], [-0.025, 0]], depth: 0.02, pos: [0.02, 0.12, 0.507], color: 'accent', emissive: 1, smooth: 0 },
    { shape: 'extrude', bone: 'root', outline: [[-0.12, -0.006], [0.14, -0.006], [0.14, 0.006], [-0.12, 0.006]], depth: 0.2, pos: [0.02, 0.228, 0.4], color: 'accent', emissive: 1, smooth: 0 },
  ];
  registerModelRecipe('npc_brannok', {
    ...HUMAN,
    proportions: p,
    palette: { base: 0x7d7468, secondary: 0x5c3b2a, metal: 0x8d8b98, skin: 0xc08a68, accent: 0xff8a3c, dark: 0x3b2a26, bone: 0xf0e6cf },
    glow: 2,
    height: 2.0,
    shadowRadius: 0.62,
    held: { grip: 'none', parts: [], set: 'npc_brannok' },
    chains: [{ name: 'apron', bone: 'hips', pos: [0, 0.0, 0.2], dir: [0, -1, 0.06], segments: 3, segLen: 0.2, stiffness: 60, damping: 8, drag: 0.8, sway: 1.2 }],
    parts: [
      trunk(1.5, 1.42, 1.5, 'base'),
      // bib and skirt of the apron, burnt along the edge
      { shape: 'loft', bone: 'chest', path: [[0, -0.24, 0.172, 0.17, 0.03], [0, -0.06, 0.18, 0.17, 0.03], [0, 0.1, 0.168, 0.135, 0.028], [0, 0.17, 0.15, 0.12, 0.024]], side: [1, 0, 0], sides: 10, power: 4, color: 'secondary', mat: 'leather' },
      { shape: 'ribbon', bone: '', chain: 'apron', width: 0.42, width2: 0.5, cols: 9, folds: 2, foldDepth: 0.02, bow: -0.09, rows: 2, jag: 0.25, color: 'secondary', mat: 'leather' },
      { shape: 'loft', bone: 'chest', path: [[0.12, 0.15, 0.155, 0.02, 0.012], [0.17, 0.27, 0.06, 0.022, 0.012], [0.12, 0.28, -0.08, 0.022, 0.012], [-0.04, 0.02, -0.165, 0.022, 0.012]], sides: 5, subdiv: 1, color: LEATHER, mat: 'leather', mirror: true },
      ...eclipse('chest', 0.045, [0, 0.03, 0.212], [-3, 0, 0], 8),
      ...belt(0.215, 0.05, 0x3f2c26, 'metal', [1, 0.92]),
      // tongs and chisels in the belt
      ...place([{ shape: 'cyl', bone: 'x', r: 0.012, h: 0.3, sides: 5, pos: [0.012, 0, 0], rot: [0, 0, 5], color: IRON, mat: 'metal' }, { shape: 'cyl', bone: 'x', r: 0.012, h: 0.3, sides: 5, pos: [-0.012, 0, 0], rot: [0, 0, -5], color: IRON, mat: 'metal' }], { bone: 'hips', pos: [0.22, -0.02, 0.02], rot: [8, 0, 6] }),
      { shape: 'rbox', bone: 'hips', segs: 0, size: [0.1, 0.13, 0.09], pos: [-0.215, -0.04, 0.05], round: 0.4, color: LEATHER, mat: 'leather' },
      // bare forearms, rolled sleeves, heavy gloves
      arm(0.32, 0.3, [0.098, 0.092, 0.07, 0.078, 0.056], { color: 'skin', mat: 'skin', sides: 10 }),
      { shape: 'lathe', bone: 'upperarm_L', profile: [[0.092, -0.2], [0.108, -0.17], [0.112, -0.04], [0.09, 0.05], [0.03, 0.09]], sides: 14, lobes: 7, lobeDepth: 0.05, color: 'base', mirror: true },
      { shape: 'lathe', bone: 'forearm_L', profile: [[0.062, -0.3], [0.092, -0.17], [0.098, -0.14], [0.08, -0.13]], sides: 12, color: 0x4a332a, mat: 'leather', mirror: true },
      ...hands(0x4a332a, 'leather', 1.4),
      ...legs('dark', 0x4a352b),
      { shape: 'loft', bone: 'thigh_L', path: [[0, 0.02, 0, 0.115], [0.005, -0.24, 0.01, 0.1], [0, -0.44, 0.015, 0.082]], sides: 10, color: 'dark', mirror: true },
      ...face({ jaw: 1.24, brow: 0x8a4f30, nose: 1.4, s: 1.1 }),
      ...beard(BEARD, 0.2, 7),
      { shape: 'loft', bone: 'head', path: [[0, -0.2, 0.115, 0.026], [0.01, -0.29, 0.12, 0.024], [0, -0.34, 0.118, 0.012]], sides: 7, color: BEARD, mat: 'fur' },
      { shape: 'torus', bone: 'head', r: 0.027, tube: 0.01, segs: 10, sides: 4, pos: [0.005, -0.25, 0.118], color: GILT, mat: 'metal', gloss: 0.8 },
      // bald crown, ring of ember hair, goggles on the brow
      tufts('head', [0, 0.08, -0.02], 0.088, 0.09, [{ y: 0.0, n: 11, len: 0.09, droop: 74, w: 0.36 }], { color: BEARD, seed: 3, arc: [72, 288], vary: 0.3 }),
      { shape: 'torus', bone: 'head', r: 0.1, tube: 0.012, segs: 20, sides: 4, pos: [0, 0.158, -0.004], rot: [-10, 0, 0], color: LEATHER, mat: 'leather' },
      { shape: 'cyl', bone: 'head', r: 0.036, h: 0.036, sides: 12, pos: [0.045, 0.172, 0.095], rot: [72, 14, 0], color: GILT, mat: 'metal', gloss: 0.7, mirror: true },
      { shape: 'cyl', bone: 'head', r: 0.027, h: 0.04, sides: 12, pos: [0.0455, 0.174, 0.0975], rot: [72, 14, 0], color: 0x2c3038, mat: 'crystal', gloss: 0.9, mirror: true },
      ...hammer,
    ],
    portrait: { yaw: -20, center: 0.72, zoom: 0.8 },
  } satisfies ModelRecipe);
}

// ── Ysolde, 38: sharp as her scalpels. Moss coat, pale apron, a beaked mask at the collar, a flask she never drops ──
{
  const p = body({ shoulderW: 0.175, hipW: 0.09 });
  registerStance('npc_ysolde', p, {
    dur: 6.4,
    lean: 2,
    shift: -0.02,
    twist: [10, 6],
    head: [[0, 8, 12, 4], [0.36, 10, 14, 6], [0.5, -2, -10, -4], [0.72, -1, -12, -5], [0.86, 8, 10, 4]],
    L: [{ t: 0, at: [0.2, 1.3, 0.32], hand: [0, 0, -4] }, { t: 0.18, at: [0.215, 1.32, 0.325], hand: [6, 20, -14] }, { t: 0.36, at: [0.19, 1.3, 0.32], hand: [-6, -20, 10] }, { t: 0.55, at: [0.21, 1.26, 0.3], hand: [0, 0, -4] }],
    R: [{ t: 0, at: [-0.13, 1.08, 0.27], hand: [10, 24, 0], pole: [-1, -0.6, -0.6] }],
  });
  const HAIR = 0x8a4630;
  registerModelRecipe('npc_ysolde', {
    ...HUMAN,
    proportions: p,
    palette: { base: 0x4a6146, secondary: 0xb4a88c, metal: 0xc99a50, skin: 0xe0b898, accent: 0x7fd08a, dark: 0x2c2a30, bone: 0xf0e6cf },
    glow: 2,
    height: 1.86,
    held: { grip: 'none', parts: [], set: 'npc_ysolde' },
    chains: [
      { name: 'coat', bone: 'hips', pos: [0, 0.04, -0.12], dir: [0, -1, -0.2], segments: 4, segLen: 0.21, stiffness: 40, damping: 6, drag: 1.2, sway: 2.5 },
      { name: 'apron', bone: 'hips', pos: [0, 0.04, 0.135], dir: [0, -1, 0.14], segments: 3, segLen: 0.21, stiffness: 50, damping: 7, drag: 0.9, sway: 1.8 },
    ],
    parts: [
      ...robe(0.82, 0.155, 0.3, { color: 'base', hem: 0x37493a, lobes: 8, depth: 0.1 }),
      trunk(0.94, 0.95, 0.94, 'base'),
      { shape: 'ribbon', bone: '', chain: 'coat', width: 0.32, width2: 0.62, cols: 9, folds: 3, foldDepth: 0.04, bow: 0.1, rows: 2, color: 'base', shade: 0.88 },
      { shape: 'ribbon', bone: '', chain: 'apron', width: 0.24, width2: 0.36, cols: 7, folds: 2, foldDepth: 0.018, bow: -0.05, rows: 2, jag: 0.12, color: 'secondary' },
      { shape: 'loft', bone: 'chest', path: [[0, -0.22, 0.124, 0.1, 0.018], [0, -0.04, 0.142, 0.1, 0.018], [0, 0.1, 0.13, 0.076, 0.018]], side: [1, 0, 0], sides: 8, power: 4, color: 'secondary' },
      // stains of three failed cures
      ...([[0.04, -0.12, 0.15, 0x6d7f4a], [-0.05, -0.02, 0.16, 0x7a4a40]] as const).map(([x, y, z, c]): P => ({ shape: 'sphere', bone: 'chest', r: 0.026, detail: 1, squash: [1.2, 1, 0.2], pos: [x, y, z], color: c, mat: 'cloth' })),
      ...belt(0.142, 0.06),
      // bandolier with glowing vials
      { shape: 'loft', bone: 'chest', path: [[0.14, 0.18, 0.03, 0.02, 0.012], [0.08, 0.09, 0.142, 0.022, 0.012], [-0.05, -0.08, 0.158, 0.022, 0.012], [-0.14, -0.2, 0.08, 0.022, 0.012], [-0.02, -0.02, -0.14, 0.022, 0.012], [0.14, 0.18, 0.03, 0.02, 0.012]], sides: 5, subdiv: 1, color: LEATHER, mat: 'leather' },
      ...[0, 1, 2, 3].flatMap((i): P[] => place([{ shape: 'cyl', bone: 'x', r: 0.016, h: 0.06, sides: 7, color: i % 2 ? 0x8f7ac0 : 'accent', emissive: i % 2 ? undefined : 1, mat: i % 2 ? 'crystal' : undefined, gloss: 0.8 }, { shape: 'cyl', bone: 'x', r: 0.018, h: 0.018, sides: 7, pos: [0, 0.036, 0], color: WOOD, mat: 'wood' }], { bone: 'chest', pos: [0.085 - i * 0.05, 0.075 - i * 0.062, 0.165], rot: [0, 0, 38] })),
      // plague mask at the collar
      { shape: 'loft', bone: 'chest', path: [[0.02, 0.17, 0.1, 0.045, 0.04], [0.03, 0.14, 0.17, 0.036, 0.034], [0.06, 0.06, 0.25, 0.018, 0.018], [0.08, 0.0, 0.27, 0.004]], sides: 9, subdiv: 1, color: 0x7a5238, mat: 'leather' },
      { shape: 'cyl', bone: 'chest', r: 0.017, h: 0.03, sides: 9, pos: [0.0, 0.175, 0.15], rot: [62, 0, 20], color: GILT, mat: 'metal', gloss: 0.8 },
      // tall collar
      { shape: 'lathe', bone: 'chest', profile: [[0.13, 0.15], [0.088, 0.23], [0.105, 0.33]], sides: 16, squash: [1, 0.86], pos: [0, 0, -0.018], color: 'base', shade: 0.82 },
      sleeves(0.92, 'base'),
      { shape: 'lathe', bone: 'forearm_L', profile: [[0.044, -0.28], [0.062, -0.12], [0.07, -0.02], [0.056, 0]], sides: 11, color: 0x3a2c2c, mat: 'leather', mirror: true },
      ...hands(0x3a2c2c, 'leather', 0.95),
      ...legs('dark', 0x3a2c2a),
      ...face({ jaw: 0.86, brow: HAIR }),
      ...hairCap(HAIR, { strands: 5, len: 0.09, droop: 60, arc: [-60, 40] }),
      { shape: 'sphere', bone: 'head', r: 0.055, detail: 2, squash: [1, 0.9, 1], pos: [0, 0.18, -0.12], noise: [0.006, 30, 2], color: HAIR, mat: 'fur' },
      { shape: 'cyl', bone: 'head', r: 0.007, h: 0.24, sides: 5, pos: [0, 0.19, -0.12], rot: [0, 0, 64], color: GILT, mat: 'metal', gloss: 0.8 },
      { shape: 'loft', bone: 'head', path: [[0.088, 0.13, 0.05, 0.012], [0.1, 0.03, 0.06, 0.013], [0.092, -0.07, 0.065, 0.003]], sides: 5, color: HAIR, mat: 'fur' },
      { shape: 'torus', bone: 'head', r: 0.027, tube: 0.005, segs: 14, sides: 4, pos: [0.038, 0.085, 0.118], rot: [90, 0, 0], color: GILT, mat: 'metal', gloss: 0.8, mirror: true },
      // the flask (left) and the notebook (right)
      ...place([{ shape: 'lathe', bone: 'x', profile: [[0.02, 0], [0.066, 0.03], [0.07, 0.066], [0.03, 0.12], [0.02, 0.17], [0.028, 0.18]], sides: 14, subdiv: 1, color: 'accent', emissive: 1 }, { shape: 'torus', bone: 'x', r: 0.024, tube: 0.008, segs: 12, sides: 4, pos: [0, 0.15, 0], color: GILT, mat: 'metal', gloss: 0.8 }], { bone: 'hand_L', pos: [-0.02, -0.03, 0.06] }),
      ...place([{ shape: 'rbox', bone: 'x', segs: 0, size: [0.15, 0.024, 0.2], round: 0.2, color: 0x6d2f2c, mat: 'leather' }, { shape: 'box', bone: 'x', size: [0.14, 0.018, 0.19], pos: [0, 0.012, 0.004], color: PAPER, mat: 'cloth' }], { bone: 'hand_R', pos: [0.03, -0.02, 0.09], rot: [14, 0, 0] }),
    ],
    portrait: { yaw: -22, center: 0.78, zoom: 0.8 },
  } satisfies ModelRecipe);
}

// ── Orrin, 67: a smuggler's spine, a scholar's loupe. Plum coat of a hundred pockets; the last link of a broken chain ──
{
  const p = body({ hipY: 0.88, spineY: 1.0, chestY: 1.17, neckY: 1.4, headY: 1.47, shoulderW: 0.19, shoulderY: 1.34, thigh: 0.42, shin: 0.39 });
  registerStance('npc_orrin', p, {
    dur: 6,
    lean: 24,
    shift: 0.016,
    head: [[0, 2, 14, 8], [0.25, 4, 16, 10], [0.4, -4, -12, -8], [0.6, -6, -14, -10], [0.8, 3, 10, 6]],
    R: [{ t: 0, at: [-0.2, 1.24, 0.42], hand: [0, 0, 0] }, { t: 0.3, at: [-0.18, 1.29, 0.42], hand: [0, 24, 6] }, { t: 0.65, at: [-0.21, 1.25, 0.43], hand: [0, -18, -4] }],
    L: [{ t: 0, at: [0.17, 1.02, 0.3], hand: [-20, 0, 30], pole: [1, -0.6, -0.8] }, { t: 0.4, at: [0.2, 1.08, 0.32], hand: [-20, -10, 40], pole: [1, -0.6, -0.8] }],
  });
  const HAIR = 0xd9d2cc;
  registerModelRecipe('npc_orrin', {
    ...HUMAN,
    proportions: p,
    palette: { base: 0x5b3c58, secondary: 0x8a6a3c, metal: 0xc99a50, skin: 0xd0a386, accent: 0xffc864, dark: 0x33262e, bone: 0xf0e6cf },
    glow: 1.9,
    height: 1.7,
    held: { grip: 'none', parts: [], set: 'npc_orrin' },
    chains: [
      { name: 'coat', bone: 'hips', pos: [0, 0.02, -0.15], dir: [0, -1, -0.16], segments: 3, segLen: 0.24, stiffness: 44, damping: 7, drag: 1.1, sway: 2 },
      { name: 'link', bone: 'hand_R', pos: [0.02, -0.05, 0.05], dir: [0, -1, 0], segments: 4, segLen: 0.075, stiffness: 16, damping: 2.4, drag: 1.3, sway: 5, hang: 0.9 },
    ],
    parts: [
      ...robe(0.72, 0.17, 0.32, { color: 'base', hem: 0x452c44, lobes: 7, depth: 0.09 }),
      trunk(1.02, 1.14, 1.16, 'base'),
      { shape: 'ribbon', bone: '', chain: 'coat', width: 0.36, width2: 0.66, cols: 9, folds: 3, foldDepth: 0.05, bow: 0.12, rows: 2, jag: 0.3, color: 'base', shade: 0.86 },
      // waistcoat, pockets and patches
      { shape: 'loft', bone: 'chest', path: [[0, -0.26, 0.15, 0.07, 0.016], [0, -0.06, 0.162, 0.075, 0.016], [0, 0.12, 0.13, 0.05, 0.016]], side: [1, 0, 0], sides: 6, power: 4, color: 'secondary' },
      ...[-0.2, -0.13, -0.06, 0.01].map((y): P => ({ shape: 'sphere', bone: 'chest', r: 0.011, detail: 1, pos: [0, y, 0.176], color: GILT, mat: 'metal', gloss: 0.8 })),
      ...([[0.18, -0.2, 0.14, 24, 0x7a5a70], [-0.19, -0.16, 0.13, -26, 0x6d4a3a], [0.2, -0.44, 0.17, 20, 0x8a6a3c], [-0.22, -0.4, 0.15, -30, 0x7a5a70]] as const).flatMap(([x, y, z, a, c]): P[] => place([{ shape: 'rbox', bone: 'x', segs: 0, size: [0.11, 0.12, 0.05], round: 0.4, color: c, mat: 'cloth' }, { shape: 'box', bone: 'x', size: [0.12, 0.04, 0.06], pos: [0, 0.055, 0], color: c, shade: 0.8, mat: 'cloth' }], { bone: 'hips', pos: [x, y + 0.12, z], rot: [-8, a, 0] })),
      ...belt(0.178, 0.04, LEATHER, 'metal', [1, 0.94]),
      // trinkets on the belt
      ...radial({ shape: 'crystal', bone: 'hips', r: 0.018, h: 0.07, sides: 5, color: GILT, mat: 'metal', gloss: 0.8 } as P, 5, 0.17, { y: -0.03, startDeg: -50, arcDeg: 110 }),
      { shape: 'crystal', bone: 'hips', r: 0.024, h: 0.09, sides: 6, pos: [0.11, -0.05, 0.155], color: 'accent', emissive: 1 },
      // scarf, satchel on the hump
      { shape: 'lathe', bone: 'chest', profile: [[0.12, 0.13], [0.136, 0.18], [0.115, 0.24], [0.08, 0.25]], sides: 18, lobes: 5, lobeDepth: 0.1, lobeTwist: 40, squash: [1, 0.96], color: 'secondary' },
      { shape: 'loft', bone: 'chest', path: [[0.06, 0.18, 0.1, 0.04, 0.02], [0.08, 0.03, 0.17, 0.045, 0.018], [0.07, -0.12, 0.19, 0.05, 0.014]], sides: 6, color: 'secondary', shade: 0.9 },
      { shape: 'rbox', bone: 'chest', size: [0.34, 0.3, 0.17], pos: [0, 0.0, -0.21], round: 0.5, color: LEATHER, mat: 'leather' },
      { shape: 'rbox', bone: 'chest', segs: 0, size: [0.36, 0.14, 0.19], pos: [0, 0.1, -0.215], round: 0.4, color: LEATHER, shade: 0.8, mat: 'leather' },
      { shape: 'loft', bone: 'chest', path: [[-0.22, 0.2, -0.2, 0.05], [0.22, 0.2, -0.2, 0.05]], sides: 9, capStart: 'flat', capEnd: 'flat', color: PAPER, mat: 'cloth' },
      { shape: 'loft', bone: 'chest', path: [[-0.18, 0.27, -0.17, 0.032], [0.24, 0.29, -0.19, 0.032]], sides: 8, capStart: 'flat', capEnd: 'flat', color: LINEN, mat: 'cloth' },
      sleeves(1.02, 'base'),
      cuff(0.062, -0.2, 'secondary'),
      ...hands('skin', 'skin', 0.95),
      ...legs('dark', 0x4a352b),
      ...face({ jaw: 0.92, brow: HAIR, nose: 1.7 }),
      // bald crown with wild side hair and a goatee
      tufts('head', [0, 0.09, -0.02], 0.086, 0.09, [{ y: 0, n: 13, len: 0.13, droop: 22, w: 0.34 }, { y: -0.04, n: 11, len: 0.11, droop: 50, w: 0.34 }], { color: HAIR, seed: 9, arc: [64, 296], vary: 0.3 }),
      tufts('head', [0, -0.03, 0.06], 0.03, 0.05, [{ y: 0, n: 4, len: 0.11, droop: 84, w: 0.36 }], { color: HAIR, seed: 5, arc: [-30, 30], vary: 0.2 }),
      // loupe on a brass arm
      { shape: 'cyl', bone: 'head', r: 0.034, r2: 0.028, h: 0.06, sides: 12, pos: [-0.038, 0.086, 0.13], rot: [90, 0, 0], color: GILT, mat: 'metal', gloss: 0.8 },
      { shape: 'cyl', bone: 'head', r: 0.025, h: 0.012, sides: 12, pos: [-0.038, 0.086, 0.163], rot: [90, 0, 0], color: 'accent', emissive: 1 },
      { shape: 'loft', bone: 'head', path: [[-0.07, 0.09, 0.12, 0.007], [-0.108, 0.12, 0.05, 0.007], [-0.1, 0.13, -0.06, 0.007]], sides: 4, color: GILT, mat: 'metal' },
      // the chain link he turns over in his fingers
      { shape: 'chain', bone: '', chain: 'link', link: { shape: 'torus', bone: '', r: 0.028, tube: 0.009, segs: 10, sides: 4, pos: [0, -0.035, 0], rot: [90, 0, 0], scale: [0.8, 1, 1.35], color: GILT, mat: 'metal', gloss: 0.8 } },
      { shape: 'torus', bone: 'link_3', r: 0.055, tube: 0.017, segs: 16, sides: 5, pos: [0, -0.1, 0], rot: [90, 0, 0], arc: 292, color: 'accent', emissive: 1 },
    ],
    portrait: { yaw: -18, center: 0.76, zoom: 0.82 },
  } satisfies ModelRecipe);
}

// ── Reva, 43: weight on one leg, practice blade planted. One arm bare and scarred, one shoulder of old horn ──
{
  const p = body({ hipY: 0.98, spineY: 1.1, chestY: 1.29, neckY: 1.53, headY: 1.61, shoulderW: 0.215, shoulderY: 1.47, hipW: 0.105, thigh: 0.48, shin: 0.43 });
  registerStance('npc_reva', p, {
    dur: 5.6,
    lean: -2,
    spread: 11,
    shift: -0.035,
    twist: [-14, 8],
    head: [[0, 2, 10, -4], [0.4, 0, 14, -4], [0.6, 2, -14, 2], [0.85, 2, -10, 2]],
    L: [{ t: 0, at: [0.215, 1.02, 0.04], pole: [1.4, 0.1, -0.5], hand: [0, 0, 70] }],
    R: [{ t: 0, at: [-0.34, 1.03, 0.2], pole: [-1, -0.2, -0.6] }],
  });
  const HAIR = 0x3a2c30;
  registerModelRecipe('npc_reva', {
    ...HUMAN,
    proportions: p,
    palette: { base: 0x7d3f33, secondary: 0x4d3a36, metal: 0x9a96a4, skin: 0xb07e5e, accent: 0xff7a54, dark: 0x2f2629, bone: 0xe8dcc2 },
    glow: 1.7,
    height: 1.9,
    held: { grip: 'none', parts: [], set: 'npc_reva' },
    chains: [{ name: 'sash', bone: 'hips', pos: [0.13, 0.03, 0.06], dir: [0.12, -1, 0.02], segments: 3, segLen: 0.18, stiffness: 40, damping: 6, drag: 1.1, sway: 3 }],
    parts: [
      trunk(1.12, 1.08, 1.0, 'base'),
      // quilted skirt in four tails, wide sash
      { shape: 'lathe', bone: 'hips', profile: [[0.25, -0.34], [0.215, -0.18], [0.165, 0.0], [0.15, 0.07]], sides: 32, lobes: 8, lobeDepth: 0.1, squash: [1, 0.86], color: 'base', shade: 0.9, legs: 0.7 },
      { shape: 'lathe', bone: 'hips', profile: [[0.256, -0.355], [0.25, -0.31]], sides: 32, lobes: 8, lobeDepth: 0.1, squash: [1, 0.86], color: 'secondary', legs: 0.7 },
      { shape: 'lathe', bone: 'hips', profile: [[0.156, 0.0], [0.166, 0.05], [0.146, 0.12]], sides: 18, squash: [1, 0.84], color: 'bone', mat: 'cloth', shade: 0.82 },
      { shape: 'ribbon', bone: '', chain: 'sash', width: 0.1, width2: 0.14, cols: 4, folds: 1, foldDepth: 0.014, jag: 0.5, color: 'bone', mat: 'cloth', shade: 0.82 },
      // stitched rows on the gambeson, crossed straps
      { shape: 'loft', bone: 'chest', path: [[-0.17, 0.17, 0.02, 0.026, 0.012], [-0.08, 0.07, 0.135, 0.028, 0.012], [0.08, -0.12, 0.145, 0.028, 0.012], [0.15, -0.22, 0.05, 0.028, 0.012], [0, -0.05, -0.135, 0.028, 0.012], [-0.17, 0.17, 0.02, 0.026, 0.012]], sides: 5, subdiv: 1, color: LEATHER, mat: 'leather' },
      ...eclipse('chest', 0.03, [-0.005, -0.025, 0.156], [0, 0, 0], 8),
      // left: horn pauldron; right: bare arm with the ink of the Saumgänger
      ...place([{ shape: 'shell', bone: 'x', r: [0.14, 0.12, 0.13], az: [0, 360], pol: [0, 78], thickness: 0.02, segs: [12, 4], color: 'secondary', mat: 'leather' }, { shape: 'shell', bone: 'x', r: [0.158, 0.09, 0.148], az: [0, 360], pol: [30, 82], thickness: 0.016, segs: [16, 4], pos: [0, -0.03, 0], color: 'metal', mat: 'metal', gloss: 0.7 }, tine('x', [[0.06, 0.09, 0], [0.13, 0.17, 0.01], [0.15, 0.27, 0.03]], 0.034), tine('x', [[0.1, 0.05, 0.03], [0.18, 0.1, 0.05], [0.21, 0.17, 0.07]], 0.026)], { bone: 'upperarm_L', pos: [0.025, 0.0, 0], rot: [0, 0, -16] }),
      arm(0.29, 0.28, [0.066, 0.064, 0.048, 0.055, 0.04], { color: 'skin', mat: 'skin', sides: 10 }),
      { shape: 'lathe', bone: 'upperarm_L', profile: [[0.066, -0.28], [0.074, -0.12], [0.074, 0.02]], sides: 12, color: 'base' },
      ...[-0.08, -0.13, -0.18].map((y): P => ({ shape: 'torus', bone: 'upperarm_R', r: 0.0645, tube: 0.006, segs: 11, sides: 3, pos: [0, y, 0], rot: [8, 0, -12], color: 'accent', emissive: 1 })),
      { shape: 'lathe', bone: 'forearm_L', profile: [[0.046, -0.27], [0.06, -0.12], [0.062, -0.05]], sides: 11, color: LEATHER, mat: 'leather', mirror: true },
      ...[-0.09, -0.17, -0.24].map((y): P => ({ shape: 'torus', bone: 'forearm_L', r: 0.054, tube: 0.009, segs: 9, sides: 3, pos: [0, y, 0], color: LINEN, mat: 'cloth', mirror: true })),
      ...hands('skin', 'skin', 1.05),
      ...legs('dark', LEATHER),
      { shape: 'shell', bone: 'shin_L', r: [0.07, 0.09, 0.076], az: [-80, 80], pol: [20, 130], thickness: 0.012, segs: [5, 3], pos: [0, -0.02, 0.012], color: 'metal', mat: 'metal', gloss: 0.6, mirror: true },
      ...face({ jaw: 0.98, brow: HAIR, nose: 1.1 }),
      // the scar across cheek and brow
      { shape: 'loft', bone: 'head', path: [[-0.062, 0.136, 0.094, 0.004], [-0.05, 0.07, 0.108, 0.006, 0.004], [-0.03, -0.005, 0.104, 0.003]], sides: 4, color: 0xd9a58c, mat: 'skin' },
      ...hairCap(HAIR, { strands: 8, len: 0.12, droop: 34, arc: [-80, 60], seed: 12 }),
      { shape: 'loft', bone: 'head', path: [[-0.05, 0.2, 0.07, 0.02, 0.012], [-0.075, 0.2, -0.02, 0.024, 0.014], [-0.07, 0.12, -0.12, 0.012]], sides: 5, color: 0xcfc6c0, mat: 'fur' },
      tufts('head', [0, 0.04, -0.06], 0.07, 0.06, [{ y: 0, n: 7, len: 0.13, droop: 66, w: 0.36 }], { color: HAIR, seed: 2, arc: [110, 250], vary: 0.25 }),
      // practice blade, tip on the ground
      ...place([{ shape: 'loft', bone: 'x', path: [[0, -0.98, 0, 0.012, 0.01], [0, -0.92, 0, 0.034, 0.013], [0, -0.14, 0, 0.042, 0.016]], side: [1, 0, 0], sides: 6, power: 2, capEnd: 'flat', color: WOOD, shade: 1.15, mat: 'wood' }, { shape: 'loft', bone: 'x', path: [[-0.15, -0.12, 0, 0.024], [0, -0.1, 0, 0.03], [0.15, -0.12, 0, 0.024]], sides: 7, color: LEATHER, mat: 'leather' }, { shape: 'cyl', bone: 'x', r: 0.022, h: 0.24, sides: 8, pos: [0, 0.02, 0], color: 0x3a2a28, mat: 'leather' }, { shape: 'sphere', bone: 'x', r: 0.036, detail: 1, pos: [0, 0.16, 0], color: 'metal', gloss: 0.7 }, ...[-0.4, -0.66].map((y): P => ({ shape: 'torus', bone: 'x', r: 0.038, tube: 0.01, segs: 10, sides: 4, pos: [0, y, 0], scale: [1, 1, 0.5], color: LINEN, mat: 'cloth' }))], { bone: 'hand_R', pos: [0.01, -0.07, 0.045], rot: [6, 20, 5] }),
    ],
    portrait: { yaw: -20, center: 0.78, zoom: 0.8 },
  } satisfies ModelRecipe);
}
