/** al_magmakoloss — obsidian over a molten heart: twice as wide above as below, anvils for forearms, hardly a head. */
import { arm, tine, torso } from '../../anatomy';
import type { ModelRecipe, PartDef, Vec3Tuple } from '../../types';
import { AL, AL_PALETTE, chunk, seam, shard, slab } from './shared';

const OBS = AL.obsidian;
const HI = AL.obsidianLight;
/** Spike of volcanic glass growing out of the shoulders. */
const spike = (bone: string, p: Vec3Tuple, tip: Vec3Tuple, r: number, mirror = false): PartDef => shard(bone, [p, [(p[0] * 2 + tip[0]) / 3 + 0.02, (p[1] * 2 + tip[1]) / 3 + 0.02, (p[2] * 2 + tip[2]) / 3], tip], r, { sides: 5, mirror });

export const magmakoloss: ModelRecipe = {
  archetype: 'heavy',
  proportions: { hipY: 0.72, hipW: 0.2, spineY: 0.86, chestY: 1.2, chestZ: 0.1, neckY: 1.58, headY: 1.6, headZ: 0.3, shoulderW: 0.68, shoulderY: 1.54, upperArm: 0.56, foreArm: 0.62, thigh: 0.34, shin: 0.3 },
  palette: { ...AL_PALETTE, base: OBS, secondary: AL.slag },
  scale: 1.0,
  glow: 1.35,
  height: 2.15,
  shadowRadius: 0.98,
  anim: { set: 'al_koloss', walkSpeed: 0.8, runSpeed: 2.2, lean: 6, tempo: 0.8, idleScale: 0.8 },
  chains: [
    { name: 'shackle_l', bone: 'forearm_L', pos: [0.18, -0.2, 0.0], dir: [0.1, -1, -0.1], segments: 3, segLen: 0.13, stiffness: 16, damping: 3, drag: 1.4, sway: 2, hang: 0.9 },
    { name: 'shackle_r', bone: 'forearm_R', pos: [-0.18, -0.2, 0.0], dir: [-0.1, -1, -0.1], segments: 4, segLen: 0.13, stiffness: 16, damping: 3, drag: 1.4, sway: 2, hang: 0.9 },
  ],
  parts: [
    // molten core: visible only where the plates do not meet
    { ...torso([[0, -0.1, 0, 0.17, 0.16], [0, 0.1, 0.02, 0.19, 0.18], [0, 0.32, 0.06, 0.3, 0.24], [0, 0.6, 0.08, 0.5, 0.3], [0, 0.84, 0.04, 0.34, 0.24]], ['hips', 'spine', 'spine', 'chest', 'chest'], { color: 'accent', sides: 9 }), emissive: 0.85 } as PartDef,
    // breast: plates like broken floes with fire between them
    slab('chest', [[-0.03, -0.26], [0.2, -0.3], [0.44, -0.1], [0.5, 0.12], [0.3, 0.28], [0.03, 0.22]], 0.16, [0.02, 0.06, 0.32], [-8, 20, 0], OBS),
    slab('chest', [[0.03, -0.24], [-0.24, -0.32], [-0.46, -0.06], [-0.48, 0.16], [-0.26, 0.3], [0.0, 0.26]], 0.16, [-0.02, 0.05, 0.33], [-8, -20, 0], HI),
    slab('spine', [[-0.2, -0.12], [0.02, -0.17], [0.2, -0.1], [0.24, 0.1], [0.06, 0.17], [-0.23, 0.12]], 0.12, [0.01, 0.06, 0.21], [6, 0, 4], OBS),
    slab('hips', [[-0.2, -0.14], [0, -0.24], [0.2, -0.13], [0.19, 0.08], [-0.2, 0.09]], 0.11, [0, -0.02, 0.18], [8, 0, 0], AL.slagDark, { gloss: 0.15 }),
    // back: three ridged masses
    chunk('chest', [0.26, 0.16, -0.16], [0.33, 0.34, 0.24], [10, 20, -14], 3, OBS, { gloss: 0.4 }),
    chunk('chest', [-0.26, 0.2, -0.16], [0.34, 0.32, 0.25], [10, -30, 16], 8, OBS, { gloss: 0.4 }),
    chunk('chest', [0.02, -0.14, -0.17], [0.3, 0.26, 0.2], [0, 10, 0], 14, AL.slag),
    chunk('chest', [0.0, 0.33, -0.02], [0.24, 0.14, 0.2], [14, 40, 0], 19, OBS, { gloss: 0.4 }),
    chunk('hips', [0, 0.0, -0.12], [0.23, 0.2, 0.17], [0, 0, 0], 17, AL.slagDark),
    spike('chest', [0.2, 0.36, -0.2], [0.34, 0.82, -0.42], 0.1),
    spike('chest', [-0.06, 0.4, -0.22], [-0.08, 0.98, -0.44], 0.11),
    spike('chest', [-0.32, 0.36, -0.2], [-0.52, 0.72, -0.4], 0.095),
    spike('chest', [0.06, 0.1, -0.32], [0.1, 0.38, -0.62], 0.085),
    // head: a wedge sunk between the shoulders, one burning crack for a face
    chunk('head', [0, 0.05, -0.02], [0.17, 0.17, 0.18], [0, 20, 0], 5, HI, { gloss: 0.4 }),
    slab('head', [[-0.13, -0.02], [0.13, 0.0], [0.16, 0.1], [0.03, 0.17], [-0.15, 0.13]], 0.1, [0, 0.06, 0.12], [-14, 0, 0], OBS),
    slab('head', [[-0.11, -0.13], [0.0, -0.17], [0.11, -0.13], [0.13, -0.02], [-0.13, -0.02]], 0.1, [0, 0.02, 0.12], [10, 0, 0], AL.slagDark, { gloss: 0.15 }),
    { shape: 'extrude', bone: 'head', outline: [[-0.11, 0.0], [0.11, 0.015], [0.07, 0.045], [-0.07, 0.035]], depth: 0.08, pos: [0, 0.03, 0.13], color: 'accent', emissive: 1, smooth: 0 },
    // shoulders: boulders of glass
    chunk('upperarm_L', [0.02, 0.03, 0], [0.27, 0.25, 0.28], [0, 30, -20], 22, OBS, { gloss: 0.45 }),
    chunk('upperarm_R', [-0.02, 0.05, 0], [0.31, 0.27, 0.3], [0, -20, 24], 27, OBS, { gloss: 0.45 }),
    spike('upperarm_R', [-0.1, 0.18, 0], [-0.3, 0.52, -0.08], 0.09),
    spike('upperarm_L', [0.12, 0.16, -0.05], [0.3, 0.38, -0.14], 0.075),
    { ...arm(0.56, 0.4, [0.13, 0.12, 0.09, 0.12, 0.1], { color: 'accent', sides: 6 }), emissive: 0.85 } as PartDef,
    slab('upperarm_L', [[-0.12, -0.2], [0.1, -0.22], [0.15, 0.0], [0.09, 0.18], [-0.12, 0.14]], 0.13, [0.04, -0.3, 0.09], [0, 24, 0], AL.slagDark, { mirror: true, gloss: 0.2 }),
    chunk('upperarm_L', [0.02, -0.3, -0.05], [0.13, 0.18, 0.12], [0, 0, 0], 31, OBS, { mirror: true, gloss: 0.4 }),
    // anvils: forged blocks with a horn, dragging on the ground
    ...(['L', 'R'] as const).flatMap((k): PartDef[] => {
      const s = k === 'L' ? 1 : -1;
      const b = 'forearm_' + k;
      return [
        { shape: 'loft', bone: b, path: [[0, -0.02, 0, 0.12, 0.13], [0.01 * s, -0.16, 0.01, 0.2, 0.21], [0.02 * s, -0.32, 0.02, 0.19, 0.2], [0.02 * s, -0.42, 0.03, 0.26, 0.29], [0.02 * s, -0.66, 0.03, 0.27, 0.3], [0.02 * s, -0.72, 0.03, 0.22, 0.25]], sides: 7, subdiv: 0, power: 3.2, noise: [0.025, 4, s + 3], smooth: 8, color: k === 'L' ? AL.slag : AL.slagDark, mat: 'stone', gloss: 0.3 },
        tine(b, [[0.02 * s, -0.54, 0.24], [0.02 * s, -0.53, 0.42], [0.03 * s, -0.47, 0.6]], 0.15, { color: AL.iron, mat: 'metal', sides: 7, subdiv: 0 }),
        { shape: 'torus', bone: b, r: 0.215, tube: 0.04, segs: 10, sides: 4, pos: [0.015 * s, -0.24, 0.015], color: AL.iron, mat: 'metal' },
        seam(b, [[0.2 * s, -0.44, 0.24], [0.12 * s, -0.5, 0.34], [0.14 * s, -0.6, 0.345], [0.04 * s, -0.7, 0.32]], 0.02),
        seam(b, [[0.24 * s, -0.42, 0.1], [0.29 * s, -0.54, 0.04], [0.28 * s, -0.66, -0.08]], 0.018),
      ];
    }),
    ...(['shackle_l', 'shackle_r'] as const).map((c): PartDef => ({ shape: 'chain', bone: '', chain: c, link: { shape: 'torus', bone: '', r: 0.055, tube: 0.018, segs: 8, sides: 3, pos: [0, -0.065, 0], rot: [90, 0, 0], scale: [1, 1, 1.5], color: AL.iron, mat: 'metal' } })),
    // short pillars of legs
    { shape: 'loft', bone: 'thigh_L', path: [[0, 0.04, 0, 0.13], [0, -0.3, 0.02, 0.11], [0, -0.38, 0.02, 0.1], [0, -0.58, 0, 0.1]], bones: ['thigh_L', 'thigh_L', 'shin_L', 'shin_L'], sides: 6, color: 'accent', emissive: 0.85, mirror: true },
    chunk('thigh_L', [0.03, -0.1, 0.01], [0.19, 0.21, 0.19], [0, 0, 8], 41, OBS, { mirror: true, gloss: 0.4 }),
    chunk('shin_L', [0.02, -0.16, 0.0], [0.17, 0.18, 0.18], [0, 40, 0], 44, AL.slag, { mirror: true }),
    chunk('foot_L', [0.02, 0.0, 0.06], [0.2, 0.09, 0.25], [0, 0, 0], 48, OBS, { mirror: true, gloss: 0.4 }),
  ],
  portrait: { yaw: 26, center: 0.62, zoom: 1.05 },
};
