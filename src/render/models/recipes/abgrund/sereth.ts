/**
 * boss_stimme_der_leere — Sereth, who sang until the ground gave way. A pillar in a choir robe of hanging crystal dust,
 * head smooth as an egg, eyes shut; from nose to chin no mouth but a tear, and light in it. Behind her, floating with
 * her, nine pipes in a half circle with golden mouths: a narrow figure in front of an organ.
 *
 * The pipes hang on tail_0 (middle), tail_1 (her left) and tail_2 (her right), so that they can sag and fall silent.
 */
import { tufts } from '../../anatomy';
import type { ChainDef, ModelRecipe, PartDef, Proportions, Vec3Tuple } from '../../types';
import { AB_PALETTE, AM, crystal, edge, ring, rng, seam, shard } from './shared';

export const CANTOR: Proportions = { hipY: 1.02, spineY: 1.02, chestY: 1.36, neckY: 1.64, headY: 1.72, shoulderW: 0.165, shoulderY: 1.56, upperArm: 0.38, foreArm: 0.38, tailSeg: 0.2 };
/** Bone positions of the tail (see rig.ts), used to place the pipes in model space. */
const TAIL: readonly Vec3Tuple[] = [[0, CANTOR.hipY! - 0.1, -0.02], [0, CANTOR.hipY! - 0.3, -0.06], [0, CANTOR.hipY! - 0.5, -0.12]];

/** One pipe: a crystal tube with a cut foot, a golden lip and a golden rim around the dark. */
const pipe = (i: number): PartDef[] => {
  const k = i - 4;
  const group = Math.abs(k) <= 1 ? 0 : k > 0 ? 1 : 2;
  const b = `tail_${group}`;
  const o = TAIL[group]!;
  const a = (k * 21 * Math.PI) / 180;
  const R = 0.72;
  const x = Math.sin(a) * R;
  const z = 0.02 - Math.cos(a) * R * 0.82;
  const top = [1.62, 1.86, 1.72, 2.12, 2.24, 2.06, 1.8, 1.94, 1.56][i]!;
  const low = [0.62, 0.5, 0.56, 0.34, 0.26, 0.36, 0.5, 0.46, 0.66][i]!;
  const r = 0.068 + (4 - Math.abs(k)) * 0.007;
  const lx = x * 0.1; // they lean outwards a little
  const at = (y: number, w: number, d = w): [number, number, number, number, number] => { const t = (y - low) / (top - low); return [x + lx * t - o[0], y - o[1], z - 0.03 * t - o[2], w, d]; };
  const out: Vec3Tuple = [-Math.sin(a), 0, Math.cos(a)];
  const lip = low + 0.34;
  const p = (y: number, side: number, f: number): Vec3Tuple => { const s = at(y, 0); return [s[0] + out[2] * side + out[0] * f, s[1], s[2] - out[0] * side + out[2] * f]; };
  return [
    crystal(b, [at(low, 0), at(low + 0.18, r * 0.85), at(lip, r), at(top - 0.04, r * 1.04)], 1000 + i, { sides: 6, color: i % 2 ? AM.crystalLight : AM.crystal, vary: 0.36, jitter: 0.06 }),
    // mouth: a golden lip over a dark slot, turned to the hall
    { shape: 'tris', bone: b, tris: [...p(lip - 0.03, -r * 0.75, r * 0.98), ...p(lip - 0.03, r * 0.75, r * 0.98), ...p(lip + 0.05, r * 0.6, r * 1.02), ...p(lip - 0.03, -r * 0.75, r * 0.98), ...p(lip + 0.05, r * 0.6, r * 1.02), ...p(lip + 0.05, -r * 0.6, r * 1.02)], color: AM.void, mat: 'crystal', smooth: 0 },
    { shape: 'loft', bone: b, path: [[...p(lip + 0.05, -r * 0.85, r * 0.9), 0.012], [...p(lip + 0.09, 0, r * 1.2), 0.026, 0.016], [...p(lip + 0.05, r * 0.85, r * 0.9), 0.012]], sides: 4, color: AM.goldLight, mat: 'metal', gloss: 0.6 },
    { shape: 'torus', bone: b, r: r * 1.04, tube: 0.017, segs: 8, sides: 3, pos: [at(top, 0)[0], at(top, 0)[1] - 0.04, at(top, 0)[2]], color: AM.gold, mat: 'metal', gloss: 0.6 }, { shape: 'cyl', bone: b, r: r * 0.98, h: 0.012, sides: 6, pos: [at(top, 0)[0], at(top, 0)[1] - 0.032, at(top, 0)[2]], color: AM.void, mat: 'crystal' },
  ];
};

const STRIPS: readonly [number, number, number][] = [[0.12, 5, 0.25], [1.15, 5, 0.215], [2.3, 5, 0.23], [3.25, 6, 0.235], [4.2, 5, 0.225], [5.25, 5, 0.21]];
const strip = ([a, n, len]: readonly [number, number, number], i: number): ChainDef => ({ name: `robe${i}`, bone: 'hips', pos: [Math.sin(a) * 0.115, 0.02, Math.cos(a) * 0.1], dir: [Math.sin(a) * 0.17, -1, Math.cos(a) * 0.17 - 0.04], segments: n, segLen: len, stiffness: 20, damping: 5, drag: 1.4, sway: 4 });

/** Dust: small splinters that come loose at the end of a strip. */
const dust = (): PartDef[] => {
  const q = rng(5);
  return STRIPS.flatMap(([, n], i) => [0, 1, 2].map((k): PartDef => { const x = (q() - 0.5) * 0.17; const y = -0.12 - k * 0.09 - q() * 0.05; return shard(`robe${i}_${n - 1}`, [x, y, 0], [x + (q() - 0.5) * 0.04, y - 0.08 + k * 0.012, 0], 0.017 - k * 0.003, 1040 + i * 3 + k, { color: k === 1 ? AM.crystalLight : AM.clothLight, sides: 3 }); }));
};

const conductor = (s: 'L' | 'R'): PartDef[] => {
  const d = s === 'L' ? 1 : -1;
  return [
    { shape: 'loft', bone: `upperarm_${s}`, path: [[0, 0.05, 0, 0.06, 0.066], [0, -0.16, 0, 0.05, 0.054], [0, -0.39, 0, 0.044, 0.048]], sides: 7, color: AM.cloth, mat: 'cloth' },
    { shape: 'loft', bone: `forearm_${s}`, path: [[0, 0.03, 0, 0.043, 0.047], [0, -0.16, 0, 0.044, 0.05], [0, -0.32, -0.01, 0.066, 0.076]], sides: 7, capEnd: 'none', color: AM.cloth, mat: 'cloth' }, ring(`forearm_${s}`, [0, -0.315, -0.01], 0.066, 0.012, [0, 0, 0], AM.clothLight, 9),
    { shape: 'loft', bone: `hand_${s}`, path: [[0, 0.09, 0, 0.022], [0, 0.0, 0, 0.022, 0.026], [0, -0.07, 0.004, 0.04, 0.02], [0, -0.11, 0.008, 0.032, 0.016]], sides: 6, color: 'skin', mat: 'skin' },
    ...[-0.026, -0.009, 0.01, 0.028].map((x, i): PartDef => ({ shape: 'loft', bone: `hand_${s}`, path: [[x, -0.09, 0.006, 0.0095], [x * 1.5, -0.17, 0.0 + i * 0.006, 0.0085], [x * 1.9, -0.25 + Math.abs(i - 1.2) * 0.016, 0.03 + i * 0.012, 0.004]], sides: 4, subdiv: 0, color: 'skin', mat: 'skin' })),
    { shape: 'loft', bone: `hand_${s}`, path: [[d * -0.03, -0.03, 0.01, 0.011], [d * -0.066, -0.09, 0.03, 0.009], [d * -0.07, -0.145, 0.045, 0.004]], sides: 4, subdiv: 0, color: 'skin', mat: 'skin' },
  ];
};

export const sereth: ModelRecipe = {
  archetype: 'floater',
  proportions: CANTOR,
  palette: { ...AB_PALETTE, base: AM.cloth, secondary: AM.clothDark, skin: 0xb3a9b8 },
  scale: 1.0,
  glow: 1.7,
  height: 2.05,
  shadowRadius: 0.5,
  anim: { set: 'ab_sereth', phases: ['ab_sereth', 'ab_sereth', 'ab_sereth3'], hover: 0.17, bob: 0.035, walkSpeed: 0.8, runSpeed: 2, lean: 3, tempo: 0.9, idleScale: 0.8 },
  chains: [...STRIPS.map(strip), { name: 'stole', bone: 'chest', pos: [0, 0.06, 0.12], dir: [0, -1, 0.04], segments: 5, segLen: 0.24, stiffness: 30, damping: 6, drag: 1, sway: 2, hang: 0.7 }],
  parts: [
    ...Array.from({ length: 9 }, (_, i) => pipe(i)).flat(),
    // the robe: a sheath over the hips, then only strips that end in dust
    { shape: 'loft', bone: 'hips', path: [[0, -0.42, 0, 0.13, 0.12], [0, -0.16, 0, 0.14, 0.12], [0, 0.06, 0, 0.115, 0.1], [0, 0.24, 0, 0.1, 0.085], [0, 0.42, 0.005, 0.135, 0.1], [0, 0.55, 0, 0.15, 0.09], [0, 0.62, 0, 0.06, 0.06]], bones: ['hips', 'hips', 'hips', 'chest', 'chest', 'chest', 'chest'], sides: 10, color: 'base', mat: 'cloth' },
    ...STRIPS.map((_, i): PartDef => ({ shape: 'ribbon', bone: '', chain: `robe${i}`, width: 0.17, width2: 0.13, cols: 4, folds: 1.5, foldDepth: 0.04, jag: 0.8, color: i % 3 === 0 ? AM.clothLight : i % 3 === 1 ? AM.cloth : AM.clothDark })), ...dust(),
    { shape: 'ribbon', bone: '', chain: 'stole', width: 0.1, width2: 0.12, cols: 3, folds: 1, foldDepth: 0.015, jag: 0.4, color: AM.stoneLight }, edge('chest', [[0.05, 0.2, 0.09], [0.045, 0.05, 0.125], [0.05, -0.04, 0.12]], 0.006, AM.gold, true),
    // collar: high, stiff, open in front, rising behind the skull
    { shape: 'shell', bone: 'chest', r: [0.2, 0.62, 0.19], az: [38, 322], pol: [40, 88], thickness: 0.016, segs: [13, 3], flare: 0.02, pos: [0, 0.12, -0.01], rot: [-10, 0, 0], color: 'secondary', mat: 'cloth' },
    ...[-126, -92, -56, 56, 92, 126].map((a, i) => { const s = Math.sin(((180 - a) * Math.PI) / 180); const c = Math.cos(((180 - a) * Math.PI) / 180); return shard('chest', [s * 0.17, 0.44, c * 0.16 - 0.05], [s * 0.2, 0.64 - (i === 0 || i === 5 ? 0.08 : 0), c * 0.2 - 0.09], 0.024, 1090 + i, { color: AM.crystalLight }); }),
    tufts('chest', [0, 0.2, 0], 0.16, 0.12, [{ y: 0, n: 11, len: 0.17, droop: 64, w: 0.42 }], { color: AM.clothLight, mat: 'cloth', seed: 44 }),
    // head: smooth, hairless, pale
    { shape: 'loft', bone: 'head', path: [[0, -0.12, 0.0, 0.036, 0.04], [0, -0.05, 0.02, 0.05, 0.062], [0, 0.04, 0.012, 0.078, 0.096], [0, 0.13, -0.006, 0.084, 0.106], [0, 0.21, -0.022, 0.056, 0.074]], sides: 10, subdiv: 1, color: 'skin', mat: 'skin' },
    // closed eyes: two drawn arcs, brow ridges over them
    { shape: 'loft', bone: 'head', path: [[0.014, 0.05, 0.1, 0.003], [0.034, 0.04, 0.098, 0.006, 0.005], [0.056, 0.05, 0.078, 0.003]], sides: 4, color: AM.void, mat: 'skin', mirror: true }, { shape: 'loft', bone: 'head', path: [[0.01, 0.082, 0.102, 0.008], [0.036, 0.09, 0.096, 0.011, 0.009], [0.062, 0.076, 0.07, 0.006]], sides: 4, color: 'skin', mat: 'skin', shade: 0.88, mirror: true },
    { shape: 'loft', bone: 'head', path: [[0, 0.084, 0.1, 0.009], [0, 0.03, 0.118, 0.012, 0.01], [0, 0.012, 0.11, 0.004]], sides: 4, color: 'skin', mat: 'skin' },
    // the tear
    { shape: 'loft', bone: 'head', path: [[0, 0.008, 0.106, 0.004], [0.004, -0.024, 0.104, 0.017, 0.013], [-0.003, -0.06, 0.09, 0.022, 0.014], [0.003, -0.1, 0.064, 0.013, 0.012], [0, -0.135, 0.044, 0.003]], sides: 5, subdiv: 0, color: 'accent', emissive: 1 },
    seam('head', [[0.012, -0.03, 0.1], [0.04, -0.02, 0.086], [0.056, 0.004, 0.07]], 0.0045, 0.8), seam('head', [[-0.012, -0.05, 0.095], [-0.036, -0.066, 0.076], [-0.044, -0.09, 0.056]], 0.0045, 0.8),
    { shape: 'loft', bone: 'neck', path: [[0, -0.05, 0, 0.044], [0, 0.03, 0.002, 0.036], [0, 0.09, 0.006, 0.038]], sides: 7, color: 'skin', mat: 'skin', shade: 0.94 }, ring('neck', [0, -0.03, 0], 0.056, 0.012, [0, 0, 0], AM.gold, 9),
    ...conductor('L'), ...conductor('R'),
    ring('hips', [0, 0.06, 0], 0.118, 0.012, [0, 0, 0], AM.gold, 14), shard('hips', [0, 0.05, 0.11], [0, -0.09, 0.13], 0.026, 1110, { color: AM.crystalLight }),
  ],
  portrait: { yaw: 14, center: 0.86, zoom: 1.35 },
};
