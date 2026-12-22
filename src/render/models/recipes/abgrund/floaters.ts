/**
 * What hangs in the air of the abyss. ab_implosionskeim — a spindle of eight blades around a light that wants them
 * back; ab_schwerkraftweber — a robe nobody wears, and the ruins of a palace turning around it.
 */
import { tufts } from '../../anatomy';
import type { ChainDef, ModelRecipe, PartDef, Proportions, Vec3Tuple } from '../../types';
import { AB_PALETTE, AM, crystal, edge, ring, rng, seam, shard } from './shared';

const D = Math.PI / 180;

// ── seed ───────────────────────────────────────────────────────────────────────────────────────────────────
const R = 0.4;
/** Height of the light above the root (before hovering). */
const CY = R * 1.05;
/** Two blades hang on each lobe; the lobes are what the clip folds inwards. */
const blade = (lobe: number, a: number, i: number): PartDef[] => {
  const lx = (lobe % 2 === 0 ? 1 : -1) * R * 0.75;
  const lz = (lobe < 2 ? 1 : -1) * R * 0.55;
  const s = Math.sin(a * D);
  const c = Math.cos(a * D);
  const p = (r: number, y: number): Vec3Tuple => [s * r - lx, CY + y - R * 0.55, c * r - lz];
  const long = i % 2 === 0;
  const top = long ? 0.52 : 0.4;
  const low = long ? -0.72 : -0.5;
  const out = long ? 0.36 : 0.3;
  const front: Vec3Tuple = [s, 0, c];
  return [
    crystal(`lobe_${lobe}`, [[...p(0.05, top), 0], [...p(out * 0.72, top * 0.52), 0.085, 0.035], [...p(out, -0.02), 0.115, 0.045], [...p(out * 0.62, low * 0.55), 0.07, 0.03], [...p(0.04, low), 0]], 300 + i, { sides: 4, front, color: [AM.crystal, AM.crystalLight, AM.crystal, AM.crystalDark][i % 4], vary: 0.5 }),
    ...(long ? [edge(`lobe_${lobe}`, [p(0.07, top * 0.96), p(out * 0.76, top * 0.52), p(out + 0.045, -0.02), p(out * 0.66, low * 0.55), p(0.05, low * 0.96)], 0.011)] : []),
  ];
};

export const implosionskeim: ModelRecipe = {
  archetype: 'blob',
  proportions: { radius: R },
  palette: AB_PALETTE,
  scale: 1.18,
  glow: 1.9,
  height: 1.7,
  shadowRadius: 0.42,
  anim: { set: 'ab_keim', hover: 0.72, bob: 0.07, walkSpeed: 1.2, runSpeed: 3, lean: 6 },
  spinners: [{ name: 'dust', bone: 'body', pos: [0, 0.1, 0], spin: -64, bob: 0.03, bobHz: 0.4, tilt: [16, 9] }],
  parts: [
    { shape: 'sphere', bone: 'core', r: 0.17, detail: 1, squash: [1, 1.35, 1], color: 'accent', emissive: 1, smooth: 0 },
    crystal('core', [[0, -0.5, 0, 0], [0, -0.1, 0, 0.1], [0, 0.12, 0, 0.09], [0, 0.4, 0, 0]], 320, { sides: 4, color: AM.void }),
    ...[24, 68].flatMap((a, i) => blade(0, a, i)), ...[112, 156].flatMap((a, i) => blade(2, a, i + 2)), ...[204, 248].flatMap((a, i) => blade(3, a, i + 4)), ...[292, 336].flatMap((a, i) => blade(1, a, i + 6)),
    ...[0, 1, 2, 3, 4].map((i): PartDef => { const a = i * 72 + (i % 2) * 20; const r = 0.56 + (i % 3) * 0.05; return shard('dust', [Math.sin(a * D) * r, -0.05, Math.cos(a * D) * r], [Math.sin(a * D + 0.24) * (r + 0.05), 0.12 - (i % 2) * 0.2, Math.cos(a * D + 0.24) * (r + 0.05)], 0.036, 330 + i, { color: AM.crystalLight }); }),
  ],
  portrait: { yaw: 20, center: 0.5, zoom: 1.2 },
};

// ── weaver of gravity ──────────────────────────────────────────────────────────────────────────────────────
/** tail_0..2 run upwards (negative segment): they carry the three rings, not a tail. */
export const LOOM: Proportions = { hipY: 1.0, spineY: 1.0, chestY: 1.42, neckY: 1.68, headY: 1.74, shoulderW: 0.21, shoulderY: 1.61, upperArm: 0.32, foreArm: 0.32, tailSeg: -0.2 };

/** A ring of broken palace: stones, splinters and one arch piece on a dull thread. */
const debris = (bone: string, r: number, n: number, seed: number): PartDef[] => {
  const q = rng(seed);
  return [
    { ...ring(bone, [0, 0, 0], r, 0.013, [0, 0, 0], AM.magenta, 26), emissive: 1 },
    ...Array.from({ length: n }, (_, i): PartDef => {
      const a = (i / n) * Math.PI * 2 + (q() - 0.5) * 0.3;
      const s = 0.5 + q() * 0.7;
      const at: Vec3Tuple = [Math.sin(a) * r, (q() - 0.5) * 0.05, Math.cos(a) * r];
      const t: Vec3Tuple = [Math.cos(a), (q() - 0.5) * 0.6, -Math.sin(a)];
      const l = 0.11 * s;
      return i % 3 === 0
        ? shard(bone, [at[0] - t[0] * l, at[1] - t[1] * l, at[2] - t[2] * l], [at[0] + t[0] * l * 1.6, at[1] + t[1] * l * 1.6, at[2] + t[2] * l * 1.6], 0.055 * s, seed + i, { color: AM.crystalLight })
        : crystal(bone, [[at[0] - t[0] * l * 0.8, at[1] - t[1] * l, at[2] - t[2] * l * 0.8, 0.06 * s, 0.045 * s], [at[0] + t[0] * l * 0.8, at[1] + t[1] * l, at[2] + t[2] * l * 0.8, 0.05 * s, 0.05 * s]], seed + i, { sides: 4, color: i % 3 === 1 ? AM.stone : AM.stoneDark, mat: 'stone' });
    }),
  ];
};

const hem = (i: number): ChainDef => {
  const a = (i * 72 + 36) * D;
  return { name: `hem${i}`, bone: 'hips', pos: [Math.sin(a) * 0.2, -0.32, Math.cos(a) * 0.19], dir: [Math.sin(a) * 0.3, -1, Math.cos(a) * 0.3 - 0.12], segments: 3, segLen: i % 2 ? 0.2 : 0.26, stiffness: 18, damping: 4, drag: 1.7, sway: 7 };
};

/** Hand grown from four long crystals. */
const claw = (s: 1 | -1): PartDef[] => {
  const b = s > 0 ? 'hand_L' : 'hand_R';
  return [
    // the thread it pulls: a knot of light in the palm
    { shape: 'sphere', bone: b, r: 0.05, detail: 0, squash: [1, 1.2, 0.6], pos: [0, -0.07, 0.05], color: 'accent', emissive: 1, smooth: 0 },
    crystal(b, [[0, 0.05, 0, 0.035, 0.04], [0, -0.06, 0.01, 0.05, 0.04], [0, -0.1, 0.02, 0.04, 0.03]], 350 + s, { sides: 5, color: AM.crystalLight }),
    ...[-0.045, -0.014, 0.018, 0.05].map((x, i) => shard(b, [x * 0.7, -0.08, 0.01], [x * 2.1, -0.29 + Math.abs(i - 1.4) * 0.05, 0.1], 0.02, 354 + i + s * 5, { color: i % 2 ? AM.crystalLight : AM.crystal })),
  ];
};

export const schwerkraftweber: ModelRecipe = {
  archetype: 'floater',
  proportions: LOOM,
  palette: { ...AB_PALETTE, base: AM.cloth, secondary: AM.clothDark },
  scale: 0.98,
  glow: 1.8,
  height: 2.05,
  shadowRadius: 0.55,
  anim: { set: 'ab_weber', hover: 0.2, bob: 0.07, walkSpeed: 1.2, runSpeed: 3.2, lean: 8 },
  chains: [0, 1, 2, 3, 4].map(hem),
  spinners: [
    { name: 'ring0', bone: 'tail_0', pos: [0, -0.14, 0.02], spin: 34, bob: 0.03, bobHz: 0.3, tilt: [12, -9] },
    { name: 'ring1', bone: 'tail_1', pos: [0, 0.04, 0.05], spin: -46, bob: 0.03, bobHz: 0.37, tilt: [-10, 14] },
    { name: 'ring2', bone: 'tail_2', pos: [0, 0.18, 0.1], spin: 62, bob: 0.02, bobHz: 0.45, tilt: [16, 10] },
  ],
  parts: [
    ...debris('ring0', 0.94, 9, 371), ...debris('ring1', 0.72, 7, 383), ...debris('ring2', 0.5, 6, 397),
    // robe: narrow at the belt, open below — inside is only dark
    { shape: 'lathe', bone: 'hips', profile: [[0.27, -0.5], [0.23, -0.24], [0.14, 0.06], [0.125, 0.2]], sides: 24, lobes: 8, lobeDepth: 0.16, lobeFade: 0.9, lobeTwist: 20, color: 'base' },
    { shape: 'cone', bone: 'hips', r: 0.22, h: 0.4, sides: 8, pos: [0, -0.34, 0], color: AM.void, mat: 'cloth' },
    ...[0, 1, 2, 3, 4].map((i): PartDef => ({ shape: 'ribbon', bone: '', chain: `hem${i}`, width: 0.24, width2: 0.09, cols: 4, folds: 1.5, foldDepth: 0.04, jag: 0.9, color: i % 2 ? AM.clothDark : AM.cloth })),
    { shape: 'loft', bone: 'chest', path: [[0, -0.26, 0, 0.12, 0.1], [0, -0.06, 0.01, 0.16, 0.12], [0, 0.12, 0.01, 0.21, 0.13], [0, 0.22, 0, 0.17, 0.11], [0, 0.29, 0, 0.08, 0.08]], sides: 10, color: 'secondary' },
    // stole with a magenta hem running down the front
    { shape: 'loft', bone: 'chest', path: [[0.09, 0.27, 0.05, 0.05, 0.02], [0.1, 0.1, 0.13, 0.055, 0.018], [0.05, -0.22, 0.12, 0.045, 0.015]], sides: 4, subdiv: 0, color: AM.clothLight, mirror: true },
    seam('chest', [[0, 0.2, 0.115], [0, 0.0, 0.145], [0, -0.24, 0.115]], 0.016),
    // hood: tall, falling to a point behind; nothing inside but two sparks
    { shape: 'loft', bone: 'head', path: [[0.02, 0.36, -0.34, 0.012], [0, 0.31, -0.16, 0.08, 0.08], [0, 0.17, -0.02, 0.15, 0.17], [0, 0.08, 0.1, 0.135, 0.19], [0, 0.04, 0.17, 0.11, 0.17]], side: [1, 0, 0], sides: 10, capEnd: 'none', color: 'base', mat: 'cloth', shade: 1.12 },
    { shape: 'loft', bone: 'head', path: [[0, 0.08, 0, 0.12, 0.15], [0, 0.05, 0.12, 0.1, 0.15]], side: [1, 0, 0], sides: 8, color: AM.void, mat: 'cloth' },
    { shape: 'sphere', bone: 'head', r: 0.028, detail: 0, squash: [0.7, 1.6, 0.5], pos: [0.036, 0.07, 0.13], color: 'accent', emissive: 1, mirror: true },
    tufts('chest', [0, 0.22, 0], 0.2, 0.15, [{ y: 0, n: 12, len: 0.2, droop: 50, w: 0.4 }], { color: AM.clothLight, mat: 'cloth', seed: 12 }),
    // wide sleeves over crystal
    { shape: 'loft', bone: 'upperarm_L', path: [[0, 0.05, 0, 0.075, 0.08], [0, -0.16, 0, 0.07, 0.075], [0, -0.34, 0, 0.075, 0.08]], sides: 7, color: 'secondary', mirror: true },
    { shape: 'loft', bone: 'forearm_L', path: [[0, 0.04, 0, 0.07, 0.075], [0, -0.14, -0.02, 0.09, 0.11], [0, -0.26, -0.06, 0.1, 0.17], [0, -0.32, -0.13, 0.06, 0.17]], sides: 8, capEnd: 'none', color: 'base', mirror: true },
    crystal('forearm_L', [[0, -0.12, 0, 0.034], [0, -0.33, 0, 0.03]], 401, { sides: 5, color: AM.crystal, mirror: true }),
    ...claw(1), ...claw(-1),
  ],
  portrait: { yaw: 24, center: 0.72, zoom: 1.0 },
};
