/** al_mb_schlackenbestie — warden: a hill of cast slag on four legs, chain links as big as cart wheels in its flanks. */
import { tine } from '../../anatomy';
import type { ModelRecipe, PartDef, Vec3Tuple } from '../../types';
import { AL, AL_PALETTE, chunk, ring, seam, shard, slab } from './shared';

const OBS = AL.obsidian;
const IRON = AL.iron;
const leg = (k: 'F' | 'B'): PartDef[] => {
  const b = `leg_${k}L_`;
  const f = k === 'F' ? 1 : 0.88;
  return [
    { shape: 'loft', bone: b + '0', path: [[0, 0.1, 0, 0.15 * f], [0, -0.2, 0.02, 0.13 * f], [0, -0.42, -0.02, 0.1 * f], [0, -0.72, 0.0, 0.1 * f]], bones: [b + '0', b + '0', b + '1', b + '1'], sides: 6, subdiv: 0, color: 'accent', emissive: 0.8, mirror: true },
    chunk(b + '0', [0.05, 0.02, 0], [0.23 * f, 0.27 * f, 0.26 * f], [0, 20, -10], 11, AL.slag, { mirror: true }),
    chunk(b + '0', [0.05, -0.24, 0.04], [0.17 * f, 0.15 * f, 0.18 * f], [0, 60, 0], 15, OBS, { mirror: true, gloss: 0.35 }),
    chunk(b + '1', [0.02, -0.16, 0.0], [0.18 * f, 0.2 * f, 0.18 * f], [0, 0, 6], 19, AL.slagDark, { mirror: true }),
    chunk(b + '2', [0.01, 0.02, 0.05], [0.21 * f, 0.11, 0.25 * f], [0, 0, 0], 23, AL.slag, { mirror: true }),
    ...[-0.11, 0.0, 0.11].map((x): PartDef => shard(b + '2', [[x, 0.03, 0.22], [x * 1.25, 0.03, 0.33], [x * 1.3, -0.05, 0.41]], 0.055, { sides: 5, mirror: true })),
  ];
};
const ridge = (bone: string, p: Vec3Tuple, tip: Vec3Tuple, r: number): PartDef => shard(bone, [p, [p[0] * 0.5 + tip[0] * 0.5, p[1] * 0.45 + tip[1] * 0.55, p[2] * 0.62 + tip[2] * 0.38], tip], r, { sides: 5 });

export const schlackenbestie: ModelRecipe = {
  archetype: 'quadruped',
  proportions: { bodyY: 1.02, bodyLen: 1.2, legW: 0.37, upperLeg: 0.44, lowerLeg: 0.4, neckLen: 0.3, headRise: -0.08, tailSeg: 0.3 },
  palette: { ...AL_PALETTE, base: AL.slag, dark: OBS },
  scale: 1.18,
  glow: 1.35,
  height: 2.2,
  shadowRadius: 1.15,
  anim: { set: 'al_bestie', walkSpeed: 1.1, runSpeed: 4.2, lean: 4, tempo: 0.75 },
  chains: [
    { name: 'whip', bone: 'chest', pos: [0.12, 0.66, -0.12], dir: [0.4, 0.1, -1], segments: 5, segLen: 0.36, stiffness: 9, damping: 3.2, drag: 1.3, sway: 5, hang: 0.55 },
    { name: 'drag_l', bone: 'hips', pos: [0.46, 0.0, -0.1], dir: [0.4, -0.6, -1], segments: 4, segLen: 0.32, stiffness: 9, damping: 3, drag: 1.3, sway: 3, hang: 0.8 },
    { name: 'drag_r', bone: 'chest', pos: [-0.5, -0.05, 0.0], dir: [-0.5, -0.9, -0.5], segments: 3, segLen: 0.32, stiffness: 10, damping: 3, drag: 1.3, sway: 3, hang: 0.85 },
  ],
  parts: [
    // core fire, hidden by the casting
    { shape: 'loft', bone: 'body', path: [[0, -0.02, -0.74, 0.18, 0.2], [0, 0.02, -0.4, 0.32, 0.3], [0, 0.04, 0.0, 0.33, 0.31], [0, 0.08, 0.42, 0.41, 0.4], [0, 0.04, 0.8, 0.24, 0.28]], bones: ['hips', 'hips', 'body', 'chest', 'chest'], side: [1, 0, 0], sides: 9, subdiv: 0, color: 'accent', emissive: 0.85 },
    // the casting: lumps that cooled over each other, a hump over the shoulders
    chunk('chest', [0.27, 0.22, 0.02], [0.4, 0.4, 0.42], [0, 20, -12], 3, AL.slag),
    chunk('chest', [-0.27, 0.26, -0.02], [0.4, 0.42, 0.44], [0, -34, 14], 6, AL.slagDark),
    chunk('chest', [0.02, 0.5, -0.04], [0.32, 0.26, 0.36], [8, 0, 4], 9, AL.slag, { shade: 1.12 }),
    chunk('chest', [0.0, -0.22, 0.06], [0.36, 0.24, 0.4], [0, 0, 0], 12, AL.slagDark),
    chunk('chest', [0.02, 0.3, 0.32], [0.28, 0.24, 0.22], [20, 30, 0], 14, AL.slag),
    chunk('body', [0.0, 0.3, 0.02], [0.24, 0.2, 0.3], [0, 70, 0], 16, AL.slagDark),
    chunk('body', [0.22, 0.16, -0.05], [0.3, 0.3, 0.3], [0, 40, 0], 18, OBS, { gloss: 0.3 }),
    chunk('body', [-0.22, 0.12, -0.02], [0.3, 0.32, 0.28], [0, 0, 20], 21, AL.slag),
    chunk('hips', [0.2, 0.12, 0.0], [0.31, 0.3, 0.34], [0, 10, -10], 25, AL.slag),
    chunk('hips', [-0.2, 0.1, -0.02], [0.32, 0.32, 0.33], [0, 50, 10], 28, OBS, { gloss: 0.3 }),
    chunk('hips', [0.0, 0.24, -0.02], [0.26, 0.2, 0.3], [0, 0, 0], 33, AL.slagDark),
    chunk('hips', [0.0, -0.1, -0.26], [0.26, 0.24, 0.18], [0, 0, 0], 36, AL.slag),
    ridge('chest', [0.02, 0.62, 0.12], [0.06, 1.0, -0.06], 0.11),
    ridge('chest', [-0.18, 0.54, -0.16], [-0.3, 0.98, -0.42], 0.12),
    ridge('body', [0.06, 0.36, -0.06], [0.1, 0.72, -0.34], 0.1),
    ridge('hips', [-0.06, 0.34, 0.06], [-0.1, 0.68, -0.22], 0.09),
    ridge('hips', [0.1, 0.24, -0.18], [0.18, 0.46, -0.44], 0.075),
    // links of the great chain, cast in with the beast
    ring('chest', [0.52, 0.34, 0.08], [10, 62, 16], 0.27, { color: IRON, tube: 0.068, segs: 12, sides: 5 }),
    ring('chest', [-0.55, 0.42, -0.14], [-14, -58, -22], 0.26, { color: AL.ironLight, tube: 0.066, segs: 12, sides: 5 }),
    ring('hips', [0.48, 0.16, 0.0], [0, 76, 30], 0.23, { color: AL.ironLight, tube: 0.06, segs: 12, sides: 5 }),
    ring('hips', [-0.44, 0.3, -0.12], [20, -70, -40], 0.22, { color: IRON, tube: 0.058, segs: 12, sides: 5 }),
    ring('chest', [0.1, 0.7, -0.1], [0, 82, 12], 0.22, { color: IRON, tube: 0.06, segs: 12, sides: 5 }),
    ...(['whip', 'drag_l', 'drag_r'] as const).flatMap((c, j): PartDef[] => [
      { shape: 'chain', bone: '', chain: c, link: { shape: 'torus', bone: '', r: 0.13, tube: 0.04, segs: 8, sides: 4, pos: [0, -0.17, 0], rot: [90, 45 + j * 20, 0], scale: [1, 1, 1.6], color: j === 0 ? AL.ironLight : IRON, mat: 'metal' } },
    ]),
    // no neck: a brow of slag, the maw a glowing crack with teeth of glass
    chunk('head', [0, 0.1, -0.06], [0.33, 0.24, 0.3], [0, 10, 0], 40, AL.slag),
    chunk('head', [0.0, 0.13, 0.2], [0.27, 0.14, 0.24], [10, 0, 3], 43, AL.slagDark),
    slab('head', [[-0.27, 0.0], [-0.05, -0.05], [0.24, 0.0], [0.28, 0.14], [0.06, 0.22], [-0.3, 0.16]], 0.13, [0, 0.13, 0.32], [-28, 0, 3], OBS),
    { shape: 'loft', bone: 'head', path: [[0, 0.0, -0.08, 0.16, 0.08], [0, 0.0, 0.18, 0.22, 0.09], [0, 0.0, 0.34, 0.15, 0.05]], side: [1, 0, 0], sides: 8, color: 'accent', emissive: 1 },
    ...([[-0.18, 0.28], [-0.08, 0.37], [0.03, 0.4], [0.13, 0.36], [0.2, 0.26]] as const).map(([x, z], i): PartDef => shard('head', [[x, 0.08, z], [x * 1.02, -0.02, z + 0.03], [x, -0.11 - (i % 2) * 0.04, z + 0.01]], 0.045, { sides: 4 })),
    { shape: 'extrude', bone: 'head', outline: [[-0.06, -0.012], [0.06, -0.022], [0.035, 0.022], [-0.045, 0.026]], depth: 0.05, pos: [0.15, 0.17, 0.355], rot: [-20, 24, -14], color: 'accent', emissive: 1, smooth: 0, mirror: true },
    ridge('head', [0.2, 0.2, 0.02], [0.44, 0.44, -0.16], 0.1),
    ridge('head', [-0.2, 0.2, 0.02], [-0.5, 0.36, -0.12], 0.1),
    chunk('jaw', [0, -0.06, 0.12], [0.24, 0.1, 0.26], [0, 0, 0], 50, AL.slagDark),
    ...([[-0.15, 0.27], [-0.03, 0.34], [0.1, 0.31]] as const).map(([x, z]): PartDef => shard('jaw', [[x, -0.04, z], [x, 0.05, z + 0.03], [x, 0.12, z]], 0.04, { sides: 4 })),
    ...leg('F'),
    ...leg('B'),
    // tail: a string of cooled drops
    chunk('tail_0', [0, 0, -0.12], [0.16, 0.15, 0.2], [0, 0, 0], 60, AL.slag),
    chunk('tail_1', [0, 0, -0.12], [0.12, 0.11, 0.17], [0, 0, 30], 63, OBS, { gloss: 0.35 }),
    shard('tail_2', [[0, 0, 0.02], [0, 0.03, -0.2], [0, 0.14, -0.42]], 0.09, { sides: 5 }),
    seam('chest', [[0.05, 0.6, 0.3], [0.1, 0.44, 0.37], [0.0, 0.3, 0.4], [0.08, 0.12, 0.44]], 0.03),
    seam('hips', [[-0.02, 0.4, 0.18], [0.06, 0.38, 0.0], [-0.02, 0.36, -0.2]], 0.026),
  ],
  portrait: { yaw: 40, center: 0.5, zoom: 1.0 },
};
