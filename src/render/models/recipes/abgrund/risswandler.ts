/**
 * ab_mb_risswandler — two people who swore never to be parted and were taken at their word. Back to back on one stem of
 * torn light: she in palace steel with two crystal blades, he in wide sleeves with the void in his open hands, and
 * between their shoulders the two rings that grew into one.
 *
 * Skeleton: `chest` + arms belong to her. `hips` sits at his shoulders; `thigh / shin / foot` are his arms.
 */
import { arm, tufts } from '../../anatomy';
import type { ChainDef, ModelRecipe, PartDef, Proportions, Vec3Tuple } from '../../types';
import { inHand } from '../../weapons';
import { AB_PALETTE, AM, crystal, edge, eye, growth, ring, rng, seam, shard } from './shared';

/** Depth of his half behind the axis; hers stands `chestZ` in front of it. */
const BACK = -0.17;
export const PAIR: Proportions = { hipY: 2.0, hipZ: BACK, hipW: 0.27, spineY: 1.32, chestY: 1.72, chestZ: 0.15, neckY: 2.14, headY: 2.2, headZ: 0.2, shoulderW: 0.31, shoulderY: 2.03, upperArm: 0.36, foreArm: 0.35, thigh: 0.35, shin: 0.34 };

/** Long crystal blade, weapon space. */
const blade = (seed: number): PartDef[] => [
  { shape: 'loft', bone: '', path: [[0, -0.16, 0, 0.022], [0, 0.1, 0, 0.026]], sides: 6, color: AM.clothDark, mat: 'leather' },
  crystal('', [[0, 0.1, 0, 0.05, 0.03], [0, 0.18, 0, 0.1, 0.03], [0.015, 0.75, 0, 0.082, 0.024], [0.0, 1.2, 0, 0.055, 0.018], [-0.05, 1.5, 0, 0]], seed, { sides: 4, color: AM.crystalLight, vary: 0.5, front: [0, 0, 1] }),
  shard('', [0.05, 0.16, 0], [0.21, 0.34, 0], 0.04, seed + 2, { color: AM.crystal, flat: 0.6 }), shard('', [-0.05, 0.14, 0], [-0.17, 0.05, 0], 0.036, seed + 3, { color: AM.crystal, flat: 0.6 }),
  seam('', [[0.0, 0.16, 0.034], [0.012, 0.7, 0.03], [-0.02, 1.36, 0.02]], 0.012), seam('', [[0.0, 0.16, -0.034], [0.012, 0.7, -0.03], [-0.02, 1.36, -0.02]], 0.012),
];

/** His sleeve strips and her train hang around the stem. */
const strip = (i: number, a: number, z: number, len: number): ChainDef => ({ name: `veil${i}`, bone: 'spine', pos: [Math.sin(a) * 0.16, 0.02, z + Math.cos(a) * 0.06], dir: [Math.sin(a) * 0.36, -1, Math.cos(a) * 0.4], segments: 4, segLen: len, stiffness: 22, damping: 5, drag: 1.6, sway: 6 });

/** The stem: light that is held together by splinters, three springy lengths. */
const stem = (): PartDef[] => {
  const q = rng(23);
  const out: PartDef[] = [];
  const w = [0.12, 0.17, 0.12, 0.05];
  for (let i = 0; i < 4; i++) {
    const b = `stem_${i}`;
    out.push({ shape: 'loft', bone: b, path: [[0, 0.03, 0, i === 0 ? 0.05 : w[i - 1]! * 0.8, 0.05], [0, -0.16, 0, w[i]!, 0.055], [0, -0.33, 0, i === 3 ? 0.006 : w[i]! * 0.9, i === 3 ? 0.006 : 0.05]], sides: 6, subdiv: 0, color: 'accent', emissive: 0.8, mat: 'crystal' });
    for (const s of [1, -1]) {
      out.push(shard(b, [s * (w[i]! + 0.03), 0.06, (q() - 0.5) * 0.1], [s * (w[i]! + 0.01 + q() * 0.06), -0.44, (q() - 0.5) * 0.12], 0.07 - i * 0.01, 800 + i * 4 + s, { sides: 5, color: s > 0 ? AM.crystal : AM.crystalLight }));
      out.push(shard(b, [s * w[i]! * 0.9, -0.08, s * 0.05], [s * (w[i]! + 0.26 - i * 0.03), 0.12 + q() * 0.12, s * 0.12], 0.05, 820 + i * 4 + s, { color: AM.crystalDark }));
    }
  }
  return out;
};

const FZ = BACK; // his body in `spine` space sits at the spine itself (same z)
const palm = (s: 'L' | 'R', seed: number): PartDef[] => {
  const b = `foot_${s}`;
  return [
    { shape: 'loft', bone: b, path: [[0, 0.03, 0, 0.034], [0, -0.05, 0, 0.055, 0.034], [0, -0.1, 0, 0.045, 0.028]], sides: 6, color: 'skin', mat: 'skin' },
    { shape: 'sphere', bone: b, r: 0.075, detail: 1, pos: [0, -0.09, -0.075], color: 'accent', emissive: 1, smooth: 0 },
    ...[-0.045, -0.015, 0.018, 0.048].map((x, i) => shard(b, [x * 0.8, -0.08, 0], [x * 2.2, -0.24 + Math.abs(i - 1.5) * 0.03, -0.09], 0.018, seed + i, { color: AM.skin, mat: 'skin' })),
  ];
};

export const risswandler: ModelRecipe = {
  archetype: 'humanoid',
  proportions: PAIR,
  palette: AB_PALETTE,
  scale: 1.0,
  glow: 1.9,
  height: 2.75,
  shadowRadius: 0.55,
  anim: { set: 'ab_risswandler', phases: ['ab_risswandler', 'ab_risswandler2'], hover: 0.04, bob: 0.035, walkSpeed: 1.2, runSpeed: 3.2, lean: 5, tempo: 0.95 },
  spinners: [{ name: 'bond', bone: 'spine', pos: [0, 1.17, 0.16], spin: 0, bob: 0.02, bobHz: 0.4 }],
  chains: [
    { name: 'stem', bone: 'spine', pos: [0, -0.02, 0.14], dir: [0, -1, 0], segments: 4, segLen: 0.31, stiffness: 34, damping: 6, drag: 1.2, sway: 3 },
    strip(0, 0.7, 0.24, 0.24), strip(1, -0.7, 0.24, 0.26), strip(2, 2.5, 0.02, 0.27), strip(3, -2.5, 0.02, 0.25), strip(4, 3.14, 0.0, 0.29),
    { name: 'sleeve_L', bone: 'shin_L', pos: [0, -0.12, 0.05], dir: [0.1, -1, 0.3], segments: 3, segLen: 0.2, stiffness: 24, damping: 5, drag: 1.5, sway: 5, hang: 0.8 },
    { name: 'sleeve_R', bone: 'shin_R', pos: [0, -0.12, 0.05], dir: [-0.1, -1, 0.3], segments: 3, segLen: 0.2, stiffness: 24, damping: 5, drag: 1.5, sway: 5, hang: 0.8 },
  ],
  parts: [
    ...stem(),
    ...[0, 1, 2, 3, 4].map((i): PartDef => ({ shape: 'ribbon', bone: '', chain: `veil${i}`, width: 0.17, width2: 0.09, cols: 4, folds: 1.5, foldDepth: 0.04, jag: 0.9, color: i < 2 ? AM.stoneDark : i === 4 ? AM.cloth : AM.clothDark })),
    // ── the rings: two circles that share a third of their round ──
    ...([[-0.09, 0.0, 14], [0.09, 0.03, -14]] as const).flatMap(([x, y, a]): PartDef[] => [
      { shape: 'torus', bone: 'bond', r: 0.27, tube: 0.034, segs: 24, sides: 4, pos: [x, y, 0], rot: [90, 0, a], color: AM.goldLight, mat: 'metal', gloss: 0.7 },
      { shape: 'torus', bone: 'bond', r: 0.225, tube: 0.026, segs: 22, sides: 3, pos: [x, y, 0], rot: [90, 0, a], color: 'accent', emissive: 1 },
    ]),
    // ── she: a breastplate of palace steel, narrow waist ──
    { shape: 'loft', bone: 'chest', path: [[0, -0.42, -0.16, 0.09, 0.07], [0, -0.24, -0.06, 0.105, 0.085], [0, -0.04, 0.0, 0.15, 0.11], [0, 0.16, 0.015, 0.19, 0.125], [0, 0.3, 0, 0.15, 0.1], [0, 0.4, 0.02, 0.06, 0.06]], sides: 10, color: 'base', mat: 'metal', gloss: 0.4 },
    { shape: 'loft', bone: 'chest', path: [[0, 0.24, 0.09, 0.02], [0, 0.08, 0.155, 0.028, 0.02], [0, -0.24, 0.05, 0.01]], sides: 4, color: AM.stoneLight, mat: 'metal' },
    seam('chest', [[0.12, 0.2, 0.11], [0.05, 0.1, 0.15], [0.08, -0.02, 0.12], [0.02, -0.2, 0.065]], 0.013),
    ...([[0.34, 1], [0.42, -1]] as const).flatMap(([h, s]): PartDef[] => { const b = s > 0 ? 'upperarm_L' : 'upperarm_R'; return [
      { shape: 'shell', bone: b, r: [0.17, 0.17, 0.17], az: s > 0 ? [-30, 210] : [150, 390], pol: [0, 86], thickness: 0.022, segs: [7, 2], pos: [s * 0.03, 0.04, 0], rot: [0, 0, s * -16], color: 'base', mat: 'stone' },
      { shape: 'shell', bone: b, r: [0.145, 0.15, 0.145], az: s > 0 ? [-20, 200] : [160, 380], pol: [40, 100], thickness: 0.02, segs: [6, 1], pos: [s * 0.025, -0.05, 0], rot: [0, 0, s * -10], color: AM.stoneDark, mat: 'stone' },
      shard(b, [s * 0.08, 0.14, 0], [s * 0.22, 0.14 + h, -0.04], 0.06, 841 + s, { color: AM.crystal }), shard(b, [s * 0.12, 0.09, 0.06], [s * 0.34, 0.26, 0.08], 0.045, 845 + s, { color: AM.crystalLight }),
    ]; }),
    arm(0.36, 0.35, [0.06, 0.062, 0.046, 0.06, 0.044], { color: AM.stoneDark, mat: 'metal', sides: 7 }),
    { shape: 'lathe', bone: 'forearm_L', profile: [[0.06, -0.33], [0.074, -0.2], [0.066, -0.06]], sides: 8, color: 'base', mat: 'metal', mirror: true },
    { shape: 'rbox', bone: 'hand_L', size: [0.07, 0.11, 0.085], round: 0.5, segs: 0, pos: [0, -0.05, 0.01], color: AM.steelDark, mat: 'metal', mirror: true },
    // her head: a closed helm with a crystal tail of hair
    { shape: 'loft', bone: 'head', path: [[0, -0.05, 0.03, 0.055, 0.065], [0, 0.04, 0.03, 0.088, 0.11], [0, 0.14, 0.01, 0.092, 0.115], [0, 0.23, -0.01, 0.05, 0.065]], sides: 9, color: 'base', mat: 'metal' },
    { shape: 'loft', bone: 'head', path: [[0, 0.2, 0.08, 0.018], [0, 0.09, 0.15, 0.02, 0.016], [0, -0.05, 0.105, 0.008]], sides: 4, color: AM.stoneLight, mat: 'metal' }, eye('head', 0.042, 0.085, 0.118, 0.055, 0.02),
    ...[[0.24, 0.06, 0.46, 0.0], [0.24, -0.02, 0.5, -0.12]].map(([y, z, y1, z1], i) => shard('head', [0, y!, z!], [0, y1!, z1!], 0.034, 851 + i, { flat: 2, front: [0, 0.3, 1], color: i ? AM.crystalLight : AM.crystal })),
    ring('neck', [0, 0.0, 0], 0.075, 0.022, [0, 0, 0], AM.stoneLight, 10, 4),
    // ── he: robe and shoulders on the hip bone, looking the other way ──
    { shape: 'loft', bone: 'hips', path: [[0, -0.7, 0.1, 0.1, 0.075], [0, -0.44, 0.03, 0.13, 0.1], [0, -0.18, 0.0, 0.17, 0.12], [0, 0.0, 0.0, 0.215, 0.125], [0, 0.09, 0.0, 0.17, 0.1], [0, 0.16, -0.02, 0.07, 0.07]], sides: 10, color: 'secondary', mat: 'cloth' },
    { shape: 'loft', bone: 'hips', path: [[0.07, 0.13, -0.05, 0.045, 0.018], [0.1, -0.1, -0.12, 0.05, 0.016], [0.05, -0.46, -0.075, 0.04, 0.014]], sides: 4, subdiv: 0, color: AM.clothLight, mirror: true }, seam('hips', [[0, 0.04, -0.12], [0, -0.16, -0.13], [0, -0.44, -0.08]], 0.016),
    tufts('hips', [0, 0.06, 0], 0.21, 0.14, [{ y: 0, n: 13, len: 0.2, droop: 52, w: 0.4 }], { color: AM.clothLight, mat: 'cloth', seed: 31 }),
    // his hood, bowed, open to the back of the pair
    { shape: 'loft', bone: 'hips', path: [[0, 0.48, 0.07, 0.02], [0, 0.44, -0.02, 0.09, 0.09], [0, 0.33, -0.1, 0.13, 0.145], [0, 0.26, -0.18, 0.115, 0.15], [0, 0.23, -0.23, 0.09, 0.13]], side: [1, 0, 0], sides: 10, capEnd: 'none', color: AM.cloth, mat: 'cloth', shade: 1.1 },
    { shape: 'loft', bone: 'hips', path: [[0, 0.28, -0.08, 0.1, 0.12], [0, 0.24, -0.2, 0.078, 0.105], [0, 0.17, -0.24, 0.035, 0.05]], side: [1, 0, 0], sides: 8, color: 'skin', mat: 'skin', shade: 0.8 },
    { shape: 'loft', bone: 'hips', path: [[0.058, 0.27, -0.235, 0.004], [0.038, 0.265, -0.255, 0.01, 0.008], [0.016, 0.27, -0.262, 0.004]], sides: 3, color: 'accent', emissive: 1, mirror: true },
    // his arms: thigh / shin / foot
    ...(['L', 'R'] as const).flatMap((s, k): PartDef[] => [
      { shape: 'loft', bone: `thigh_${s}`, path: [[0, 0.05, 0, 0.08, 0.085], [0, -0.16, 0, 0.075, 0.08], [0, -0.37, 0, 0.08, 0.09]], sides: 7, color: 'secondary', mat: 'cloth' },
      { shape: 'loft', bone: `shin_${s}`, path: [[0, 0.04, 0, 0.076, 0.085], [0, -0.14, 0.02, 0.095, 0.12], [0, -0.28, 0.07, 0.105, 0.19]], sides: 8, capEnd: 'none', color: AM.cloth, mat: 'cloth' },
      { shape: 'loft', bone: `shin_${s}`, path: [[0, -0.1, 0, 0.034], [0, -0.35, 0, 0.03]], sides: 6, color: 'skin', mat: 'skin' },
      { shape: 'ribbon', bone: '', chain: `sleeve_${s}`, width: 0.2, width2: 0.1, across: 'z', cols: 4, folds: 1, foldDepth: 0.03, jag: 0.8, color: AM.cloth },
      ...palm(s, 860 + k * 6),
    ]),
    // where they grew together: crystal from hip to shoulder on both sides
    ...([1, -1] as const).flatMap((s): PartDef[] => [crystal('spine', [[s * 0.1, -0.04, 0.13, 0.05, 0.12], [s * 0.15, 0.26, 0.15, 0.06, 0.15], [s * 0.16, 0.56, 0.15, 0.05, 0.13], [s * 0.1, 0.78, 0.15, 0]], 871 + s, { sides: 5, color: AM.crystal }), edge('spine', [[s * 0.15, 0.0, 0.16], [s * 0.215, 0.3, 0.15], [s * 0.2, 0.6, 0.15]], 0.012, 0xc77fda)]),
    ...growth('spine', [0, 0.72, 0.16 + FZ * 0], [0, 1, 0], 4, 0.3, 881, { r: 0.05, spread: 0.7 }),
  ],
  held: { grip: 'none', set: 'ab_risswandler', parts: [...inHand(blade(891), 'R'), ...inHand(blade(897), 'L')] },
  portrait: { yaw: 52, center: 0.74, zoom: 1.0 },
};
/** Tip of a blade in front of the hand, for authors of effects (m at scale 1). */
export const BLADE_REACH: Vec3Tuple = [0, 0, 1.5];
