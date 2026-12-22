/** al_mb_schlackenbestie — warden: a hill of cast slag on four legs, chain links as big as cart wheels in its flanks. */
import { tine } from '../../anatomy';
import type { ModelRecipe, PartDef, Vec3Tuple } from '../../types';
import { crust, grow } from './crust';
import { still } from './seed';
import { AL, AL_PALETTE, chunk, ring, shard, slab } from './shared';

const OBS = AL.obsidian;
const IRON = AL.iron;
/** Masses of the body (bone space) and the tones of its floes. */
const HUMP = { c: [0, 0.22, -0.02] as Vec3Tuple, r: [0.56, 0.52, 0.5] as Vec3Tuple };
const SADDLE = { c: [0, 0.08, 0.0] as Vec3Tuple, r: [0.46, 0.4, 0.44] as Vec3Tuple };
const HAUNCH = { c: [0, 0.06, -0.04] as Vec3Tuple, r: [0.47, 0.42, 0.44] as Vec3Tuple };
const SLAG = 0x504a4d;
const SLAG_DARK = 0x3b373c;
/** Ash that settled and baked on the brow. */
const MASK = 0xb3aa9f;
const TONES = [SLAG, SLAG_DARK, OBS] as const;
const leg = (k: 'F' | 'B'): PartDef[] => {
  const b = `leg_${k}L_`;
  const f = k === 'F' ? 1 : 0.88;
  return [
    { shape: 'loft', bone: b + '0', path: [[0, 0.1, 0, 0.15 * f], [0, -0.2, 0.02, 0.13 * f], [0, -0.42, -0.02, 0.1 * f], [0, -0.72, 0.0, 0.1 * f]], bones: [b + '0', b + '0', b + '1', b + '1'], sides: 6, subdiv: 0, color: 'accent', emissive: 0.8, mirror: true },
    ...crust(b + '0', [0.05, 0.0, 0.01], [0.24 * f, 0.29 * f, 0.26 * f], { n: 12, hollow: true, seed: k === 'F' ? 22 : 31, colors: TONES, gap: 0.025, lift: 0.03, floor: -0.75, mirror: true }),
    ...crust(b + '1', [0.02, -0.12, 0.0], [0.19 * f, 0.22 * f, 0.19 * f], { n: 9, hollow: true, seed: k === 'F' ? 27 : 35, colors: [SLAG_DARK, OBS, SLAG], gap: 0.025, lift: 0.025, floor: -0.75, mirror: true }),
    chunk(b + '2', [0.01, 0.02, 0.05], [0.23 * f, 0.12, 0.27 * f], [0, 0, 0], 23, SLAG, { mirror: true, detail: 1 }),
    ...[-0.11, 0.0, 0.11].map((x): PartDef => shard(b + '2', [[x, 0.03, 0.22], [x * 1.25, 0.03, 0.33], [x * 1.3, -0.05, 0.41]], 0.055, { sides: 5, mirror: true })),
  ];
};
const ridge = (bone: string, p: Vec3Tuple, tip: Vec3Tuple, r: number): PartDef => shard(bone, [p, [p[0] * 0.5 + tip[0] * 0.5, p[1] * 0.45 + tip[1] * 0.55, p[2] * 0.62 + tip[2] * 0.38], tip], r, { sides: 5 });

/** Cast plates over a mass: few, thick, cold. */
const plates = (bone: string, r: Vec3Tuple, n: number, seed: number): PartDef[] =>
  crust(bone, [0, 0, 0], [r[0] * 1.1, r[1] * 1.12, r[2] * 1.1], { n, seed, colors: [0x5d575b, SLAG, 0x6a6366], gap: 0.05, lift: 0.07, floor: -0.05, hollow: true, cuts: 4, gloss: 0.2, rough: 0.05 });

export const schlackenbestie: ModelRecipe = {
  archetype: 'quadruped',
  proportions: { bodyY: 1.02, bodyLen: 1.2, legW: 0.37, upperLeg: 0.44, lowerLeg: 0.4, neckLen: 0.3, headRise: -0.08, tailSeg: 0.3, bodyZ: -0.42 },
  palette: { ...AL_PALETTE, base: SLAG, dark: OBS },
  scale: 1.18,
  glow: 1.35,
  height: 2.2,
  shadowRadius: 1.15,
  anim: { set: 'al_bestie', phases: ['al_bestie', 'al_bestie_offen'], walkSpeed: 1.1, runSpeed: 4.2, lean: 4, tempo: 0.75 },
  chains: [
    { name: 'whip', bone: 'chest', pos: [0.12, 0.66, -0.12], dir: [0.4, 0.1, -1], segments: 5, segLen: 0.36, stiffness: 9, damping: 3.2, drag: 1.3, sway: 5, hang: 0.55 },
    { name: 'drag_l', bone: 'hips', pos: [0.46, 0.0, -0.1], dir: [0.4, -0.6, -1], segments: 4, segLen: 0.32, stiffness: 9, damping: 3, drag: 1.3, sway: 3, hang: 0.8 },
    { name: 'drag_r', bone: 'chest', pos: [-0.5, -0.05, 0.0], dir: [-0.5, -0.9, -0.5], segments: 3, segLen: 0.32, stiffness: 10, damping: 3, drag: 1.3, sway: 3, hang: 0.85 },
  ],
  // the cold plates of the first phase: bones that stand still and fold away (forms.ts)
  spinners: [
    { name: 'panzer_brust', bone: 'chest', pos: HUMP.c, spin: 0 },
    { name: 'panzer_ruecken', bone: 'body', pos: SADDLE.c, spin: 0 },
    { name: 'panzer_huefte', bone: 'hips', pos: HAUNCH.c, spin: 0 },
  ],
  parts: [
    ...still(0, plates('panzer_brust', HUMP.r, 11, 71)),
    ...still(1, plates('panzer_ruecken', SADDLE.r, 8, 77)),
    ...still(2, plates('panzer_huefte', HAUNCH.r, 7, 83)),
    // three masses that cooled over each other: a hump over the shoulders, a saddle, the haunches
    ...crust('chest', HUMP.c, HUMP.r, { cuts: 2, n: 24, seed: 4, colors: TONES, gap: 0.045, lift: 0.045, floor: -0.5, hot: [{ d: [0.1, 0.75, 0.6], a: 78 }], hidden: [{ c: [0, -0.1, -0.45], r: SADDLE.r }] }),
    ...crust('body', SADDLE.c, SADDLE.r, { cuts: 2, n: 19, seed: 9, colors: TONES, gap: 0.045, lift: 0.04, floor: -0.35, hot: [{ d: [0.2, 1, 0], a: 75 }], hidden: [{ c: [0, 0.24, 0.43], r: HUMP.r }, { c: [0, 0.06, -0.62], r: HAUNCH.r }] }),
    ...crust('hips', HAUNCH.c, HAUNCH.r, { cuts: 2, n: 19, seed: 15, colors: TONES, gap: 0.045, lift: 0.045, floor: -0.45, hot: [{ d: [0.1, 0.9, -0.4], a: 70 }], hidden: [{ c: [0, 0.12, 0.6], r: SADDLE.r }] }),
    ridge('chest', [0.02, 0.62, 0.12], [0.06, 1.0, -0.06], 0.11),
    ridge('chest', [-0.18, 0.54, -0.16], [-0.3, 0.98, -0.42], 0.12),
    ridge('body', [0.06, 0.36, -0.06], [0.1, 0.72, -0.34], 0.1),
    ridge('hips', [-0.06, 0.34, 0.06], [-0.1, 0.68, -0.22], 0.09),
    ridge('hips', [0.1, 0.24, -0.18], [0.18, 0.46, -0.44], 0.075),
    // links of the great chain, cast in with the beast
    ring('chest', [0.52, 0.34, 0.08], [10, 62, 16], 0.27, { color: IRON, tube: 0.068, segs: 11, sides: 4 }),
    ring('chest', [-0.55, 0.42, -0.14], [-14, -58, -22], 0.26, { color: AL.ironLight, tube: 0.066, segs: 11, sides: 4 }),
    ring('hips', [0.48, 0.16, 0.0], [0, 76, 30], 0.23, { color: AL.ironLight, tube: 0.06, segs: 11, sides: 4 }),
    ring('hips', [-0.44, 0.3, -0.12], [20, -70, -40], 0.22, { color: IRON, tube: 0.058, segs: 11, sides: 4 }),
    ring('chest', [0.1, 0.7, -0.1], [0, 82, 12], 0.22, { color: IRON, tube: 0.06, segs: 11, sides: 4 }),
    ...(['whip', 'drag_l', 'drag_r'] as const).flatMap((c, j): PartDef[] => [
      { shape: 'chain', bone: '', chain: c, link: { shape: 'torus', bone: '', r: 0.13, tube: 0.042, segs: 8, sides: 3, pos: [0, -0.17, 0], rot: [90, 45 + j * 20, 0], scale: [1, 1, 1.95], color: j === 0 ? AL.ironLight : IRON, mat: 'metal' } },
    ]),
    // no neck: the head hangs under the hump. A pale brow of settled ash is its mask, the maw a glowing crack
    ...grow(1.28, [
      ...crust('head', [0, 0.08, -0.04], [0.3, 0.22, 0.3], { n: 13, hollow: true, seed: 44, colors: [SLAG, SLAG_DARK], gap: 0.02, lift: 0.025, floor: -0.3, keep: (d) => d[2] < 0.72 }),
      slab('head', [[-0.27, 0.0], [-0.07, -0.05], [0.22, 0.0], [0.29, 0.13], [0.16, 0.25], [-0.06, 0.29], [-0.3, 0.15]], 0.12, [0, 0.13, 0.3], [-34, 0, 3], MASK, { gloss: 0.1 }),
      slab('head', [[-0.06, -0.02], [0.03, -0.05], [0.07, 0.1], [0.03, 0.3], [-0.05, 0.27]], 0.08, [0.0, 0.17, 0.33], [-34, 0, 6], SLAG_DARK, { gloss: 0.2 }),
      { shape: 'loft', bone: 'head', path: [[0, 0.0, -0.08, 0.16, 0.08], [0, 0.0, 0.18, 0.22, 0.09], [0, 0.0, 0.36, 0.16, 0.05]], side: [1, 0, 0], sides: 8, subdiv: 0, color: 'accent', emissive: 0.75 },
      ...([[-0.18, 0.28], [-0.08, 0.37], [0.03, 0.4], [0.13, 0.36], [0.2, 0.26]] as const).map(([x, z], i): PartDef => shard('head', [[x, 0.08, z], [x * 1.02, -0.02, z + 0.03], [x, -0.11 - (i % 2) * 0.04, z + 0.01]], 0.045, { sides: 4 })),
      { shape: 'extrude', bone: 'head', outline: [[-0.07, -0.02], [0.05, -0.03], [0.06, 0.012], [-0.05, 0.035]], depth: 0.07, pos: [0.14, 0.2, 0.33], rot: [-34, 14, -16], color: 'accent', emissive: 0.8, smooth: 0, mirror: true },
      ridge('head', [0.2, 0.2, 0.02], [0.52, 0.42, 0.06], 0.11),
      ridge('head', [-0.2, 0.2, 0.02], [-0.42, 0.44, -0.18], 0.11),
      chunk('jaw', [0, -0.06, 0.12], [0.25, 0.1, 0.27], [0, 0, 0], 50, SLAG_DARK),
      ...([[-0.15, 0.27], [-0.03, 0.34], [0.1, 0.31]] as const).map(([x, z]): PartDef => shard('jaw', [[x, -0.04, z], [x, 0.05, z + 0.03], [x, 0.12, z]], 0.04, { sides: 4 })),
    ]),
    ...leg('F'),
    ...leg('B'),
    // tail: a string of cooled drops
    chunk('tail_0', [0, 0, -0.12], [0.16, 0.15, 0.2], [0, 0, 0], 60, SLAG),
    chunk('tail_1', [0, 0, -0.12], [0.12, 0.11, 0.17], [0, 0, 30], 63, OBS, { gloss: 0.35 }),
    shard('tail_2', [[0, 0, 0.02], [0, 0.03, -0.2], [0, 0.14, -0.42]], 0.09, { sides: 5 }),
  ],
  portrait: { yaw: 40, center: 0.5, zoom: 1.0 },
};
