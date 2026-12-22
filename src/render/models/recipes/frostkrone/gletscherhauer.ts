/** fk_gletscherhauer — a glacier that learned to charge: walls of ice blocks, riveted steel on brow and shoulders, two tusks far ahead. */
import { tine } from '../../anatomy';
import type { ModelRecipe, PartDef } from '../../types';
import { FK_PALETTE, FM, block, drip, hoar, ice, rim, type P3 } from './shared';

const leg = (k: 'F' | 'B'): PartDef[] => {
  const b = `leg_${k}L_`;
  const f = k === 'F' ? 1 : 0.92;
  return [
    block(b + '0', [0.03, -0.1, 0], [0.36 * f, 0.56, 0.4 * f], [0, 10, 4], k === 'F' ? 5 : 15, FM.iceMid, { mirror: true }),
    block(b + '1', [0.02, -0.13, 0.0], [0.3 * f, 0.42, 0.33 * f], [0, -20, -3], k === 'F' ? 6 : 16, FM.ice, { mirror: true, top: 0.8 }),
    block(b + '2', [0.02, 0.0, 0.03], [0.4 * f, 0.24, 0.44 * f], [0, 30, 0], k === 'F' ? 7 : 17, FM.iceDeep, { mirror: true }),
    ...[-0.12, 0.01, 0.14].map((x, i): PartDef => ice(b + '2', [x, 0.02, 0.16], [x * 1.25, -0.07, 0.32], 0.055, i === 1 ? FM.white : FM.frost, { sides: 5, mirror: true })),
    // seam of light at the knee
    { shape: 'loft', bone: b + '1', path: [[0.02, 0.1, 0, 0.105 * f], [0.02, 0.03, 0, 0.115 * f]], sides: 5, color: 'accent', emissive: 0.6, mirror: true },
  ];
};
/** Riveted plate, slightly domed, facing +Z. */
const plate = (bone: string, o: [number, number][], pos: P3, rot: P3, mirror = false): PartDef[] => [
  { shape: 'extrude', bone, outline: o, depth: 0.06, bevel: 0.02, pos, rot, color: FM.steel, mat: 'metal', smooth: 0, mirror },
];
const rivet = (bone: string, p: P3, mirror = false): PartDef => ({ shape: 'sphere', bone, r: 0.02, detail: 0, pos: p, color: FM.steelLight, mat: 'metal', mirror });

export const gletscherhauer: ModelRecipe = {
  archetype: 'quadruped',
  proportions: { bodyY: 0.94, bodyLen: 1.16, legW: 0.3, upperLeg: 0.42, lowerLeg: 0.38, neckLen: 0.28, headRise: -0.06, tailSeg: 0.2 },
  palette: { ...FK_PALETTE, base: FM.ice },
  scale: 1,
  glow: 1.2,
  height: 1.5,
  shadowRadius: 1.0,
  anim: { set: 'fk_hauer', walkSpeed: 1.0, runSpeed: 3.6, lean: 2, tempo: 0.85 },
  parts: [
    // light between the blocks: a dim heart that shows only through the gaps
    { shape: 'loft', bone: 'body', path: [[0, 0.02, -0.52, 0.22, 0.24], [0, 0.04, 0, 0.27, 0.29], [0, 0.08, 0.42, 0.27, 0.3]], bones: ['hips', 'body', 'chest'], side: [1, 0, 0], sides: 8, color: 'accent', emissive: 0.55 },
    // shoulders: the highest point, blocks pushed up against each other like a pressure ridge
    block('chest', [0.0, 0.3, 0.0], [0.5, 0.52, 0.56], [-12, 8, 3], 21, FM.ice, { lean: [0.02, -0.1] }), block('chest', [0.27, 0.12, 0.02], [0.36, 0.6, 0.6], [0, 14, -16], 22, FM.iceMid), block('chest', [-0.27, 0.1, 0.0], [0.36, 0.58, 0.62], [0, -10, 17], 23, FM.ice), block('chest', [0.0, -0.18, 0.05], [0.5, 0.3, 0.56], [4, 40, 0], 24, FM.iceDeep),
    block('chest', [0.15, 0.36, -0.26], [0.32, 0.4, 0.36], [-24, 30, -10], 25, FM.frost), block('chest', [-0.17, 0.32, -0.24], [0.34, 0.42, 0.36], [-20, -36, 12], 26, FM.iceMid),
    // barrel and haunches fall away behind it
    block('body', [0.18, 0.14, -0.08], [0.42, 0.52, 0.48], [0, 10, -12], 31, FM.ice), block('body', [-0.19, 0.12, -0.06], [0.42, 0.5, 0.5], [0, -16, 12], 32, FM.iceMid), block('body', [0.0, -0.18, -0.05], [0.5, 0.28, 0.6], [0, 0, 0], 33, FM.iceDeep), block('body', [0.02, 0.28, -0.14], [0.36, 0.34, 0.42], [-14, 50, 0], 34, FM.frost),
    block('hips', [0.17, 0.06, 0.02], [0.42, 0.5, 0.48], [0, -8, -14], 41, FM.iceMid), block('hips', [-0.17, 0.06, 0.0], [0.42, 0.48, 0.5], [0, 12, 15], 42, FM.ice), block('hips', [0.0, 0.14, -0.14], [0.36, 0.4, 0.34], [-26, 0, 0], 43, FM.ice),
    // splinters along the ridge
    ice('chest', [0.05, 0.46, 0.02], [0.08, 0.72, -0.18], 0.1, FM.white), ice('chest', [-0.12, 0.44, -0.12], [-0.2, 0.66, -0.34], 0.09, FM.ice), ice('body', [0.1, 0.36, -0.14], [0.14, 0.56, -0.34], 0.08, FM.frost), ice('body', [-0.08, 0.34, -0.26], [-0.12, 0.5, -0.46], 0.07, FM.white), ice('hips', [0.05, 0.26, -0.12], [0.07, 0.42, -0.36], 0.07, FM.ice),
    // steel: pauldrons bolted into the ice
    ...plate('chest', [[-0.22, -0.26], [0.14, -0.3], [0.24, -0.06], [0.16, 0.2], [-0.08, 0.26], [-0.26, 0.08]], [0.46, 0.14, 0.05], [-14, 78, 0], true),
    ...([[0.485, 0.0, 0.2], [0.485, 0.0, -0.1], [0.45, 0.3, 0.12], [0.46, 0.28, -0.08]] as P3[]).map((p) => rivet('chest', p, true)),
    ...leg('F'), ...leg('B'),
    // neck, skull: short, sunk between the shoulders, a steel brow like a ram
    block('neck', [0, 0.0, 0.04], [0.46, 0.46, 0.4], [20, 0, 0], 51, FM.iceMid), block('head', [0, 0.02, 0.03], [0.44, 0.46, 0.44], [14, 0, 0], 52, FM.ice), block('head', [0, -0.14, 0.2], [0.3, 0.26, 0.32], [10, 20, 0], 53, FM.iceDeep),
    { shape: 'extrude', bone: 'head', outline: [[-0.13, -0.3], [0.13, -0.3], [0.2, -0.02], [0.24, 0.22], [0.1, 0.32], [0, 0.26], [-0.1, 0.32], [-0.24, 0.22], [-0.2, -0.02]], depth: 0.08, bevel: 0.028, pos: [0, 0.07, 0.27], rot: [-24, 0, 0], color: FM.steel, mat: 'metal', smooth: 0 },
    { shape: 'extrude', bone: 'head', outline: [[-0.03, -0.28], [0.03, -0.28], [0.045, 0.22], [0, 0.3], [-0.045, 0.22]], depth: 0.05, bevel: 0.015, pos: [0, 0.085, 0.315], rot: [-24, 0, 0], color: FM.steelLight, mat: 'metal', smooth: 0 },
    ...([[0.13, 0.24, 0.24], [0.16, 0.06, 0.32], [0.1, -0.12, 0.395]] as P3[]).map((p) => rivet('head', p, true)),
    // eyes: two dark sockets, only a glint in them
    { shape: 'sphere', bone: 'head', r: 0.05, detail: 0, pos: [0.215, 0.04, 0.19], color: FM.black, mat: 'cloth', mirror: true }, { shape: 'sphere', bone: 'head', r: 0.024, detail: 0, pos: [0.235, 0.045, 0.21], color: 'accent', emissive: 1, mirror: true },
    // tusks: out, down, far forward and up again, with grooves and an iron collar
    tine('head', [[0.15, -0.16, 0.14], [0.27, -0.32, 0.36], [0.33, -0.36, 0.68], [0.28, -0.22, 0.98], [0.17, 0.02, 1.16]], 0.1, { color: FM.white, sides: 7, subdiv: 1, mirror: true }),
    rim('head', [[0.21, -0.22, 0.33], [0.33, -0.27, 0.66], [0.3, -0.14, 0.94]], 0.012, { mirror: true, color: FM.iceMid }), { shape: 'torus', bone: 'head', r: 0.098, tube: 0.024, segs: 7, sides: 4, pos: [0.205, -0.235, 0.24], rot: [55, 28, 0], color: FM.steel, mat: 'metal', mirror: true },
    // beard of icicles, hoarfrost mane, stump of a tail
    ...drip('head', [-0.14, -0.24, 0.2], [0.14, -0.24, 0.22], 6, 0.3, 3, 0.03), ...drip('body', [-0.24, -0.26, 0.2], [0.24, -0.26, -0.3], 6, 0.22, 9, 0.028),
    hoar('neck', [0, 0.16, 0.0], 0.24, 0.18, 14, 0.24, 12, 6, { arc: [70, 290], w: 0.28, color: FM.white }),
    block('tail_0', [0, -0.04, -0.06], [0.16, 0.26, 0.2], [30, 0, 0], 61, FM.iceMid), ice('tail_1', [0, 0, 0.02], [0, -0.2, -0.16], 0.06, FM.frost),
  ],
  portrait: { yaw: 34, center: 0.55, zoom: 1.0 },
};
