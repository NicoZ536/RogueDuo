/** fk_mb_frostwyrm — warden: fourteen metres of ice floes over a dark belly, wingless, an antler of six icicles. It guards a door. */
import { tine } from '../../anatomy';
import { place } from '../../compose';
import type { ModelRecipe, PartDef } from '../../types';
import { FK_PALETTE, FM, block, drip, hoar, ice, slab, type P3 } from './shared';

const SEG = 0.48;
/** Length of a tail end segment. */
const END_LEN = 0.25;
const Y = 0.27;
/** The simulation knows one circle for him, and it is his head: the body trails behind it. */
const BEHIND = -0.8;
const RISE = 1.12;
/** Bones of the front half (relative to `body`) with pitch and girth; the tail follows below. */
const FRONT: readonly [string, number, number][] = [['body', 0, 0.3], ['spine_0', 30, 0.3], ['spine_1', 64, 0.265], ['neck', 66, 0.225]];
const TAIL: readonly [string, number, number][] = [['tail_0', 0, 0.3], ['tail_1', 0, 0.285], ['tail_2', 0, 0.26], ['tail_3', 0, 0.235]];
const END: readonly [number, number][] = [[0, 0.205], [1, 0.175], [2, 0.14], [3, 0.1], [4, 0.06]];

/** Armour of one segment around the origin, travelling along +Z: ridge floe, two flank floes per side, a fin of splinters. */
function armour(r: number, len: number, seed: number, fin: number): PartDef[] {
  const w = r * 0.86;
  const ridge: [number, number][] = [[-w * 0.7, -len * 0.5], [w * 0.6, -len * 0.56], [w * 0.86, -len * 0.06], [w * 0.42, len * 0.42], [0.02, len * 0.7], [-w * 0.5, len * 0.4], [-w * 0.84, len * 0.02]];
  const flank: [number, number][] = [[-r * 0.5, -len * 0.46], [r * 0.44, -len * 0.5], [r * 0.6, len * 0.02], [r * 0.22, len * 0.52], [-r * 0.36, len * 0.44], [-r * 0.58, len * 0.06]];
  const pale = seed % 2 === 0;
  return [
    ...slab('', ridge, 0.1, [0, r * 0.95, 0], [-76, 0, 0], { pane: pale ? FM.iceDeep : FM.iceMid, color: pale ? FM.ice : FM.iceMid, inset: 0.2 }),
    ...[1, -1].flatMap((s): PartDef[] => [
      ...place(slab('', flank, 0.085, [0, r * 0.98, 0.02 * s], [-78, 0, 0], { pane: s > 0 === pale ? FM.iceDark : FM.iceDeep, color: FM.iceMid, inset: 0.18, bevel: seed < 10 }), { bone: '', rot: [0, 0, -58 * s] }),
      ...place(slab('', flank.map(([x, y]): [number, number] => [x * 0.9, y * 0.86]), 0.07, [0, r * 0.93, 0], [-80, 0, 0], { pane: FM.iceDark, color: FM.iceDeep, inset: 0.16, bevel: false }), { bone: '', rot: [0, 0, -106 * s] }),
    ]),
    ...(fin > 0 ? [ice('', [0.02, r * 0.95, 0.04], [0.05 * (pale ? 1 : -1), r + fin, -len * 0.55], r * 0.3, FM.white, { sides: 5 }), ice('', [-0.07, r * 0.9, -0.1], [-0.12, r + fin * 0.6, -len * 0.66], r * 0.2, FM.ice, { sides: 4 })] : []),
  ];
}
/** Antler of the left side: three tines, the last the longest. */
const antler = (): PartDef[] => [
  tine('head', [[0.13, 0.14, -0.1], [0.27, 0.32, -0.26], [0.48, 0.5, -0.42], [0.6, 0.78, -0.5]], 0.062, { color: FM.ice, mat: 'crystal', sides: 6, subdiv: 1, mirror: true }),
  tine('head', [[0.24, 0.28, -0.22], [0.42, 0.34, -0.22], [0.62, 0.46, -0.14]], 0.042, { color: FM.white, mat: 'crystal', sides: 5, subdiv: 1, mirror: true }),
  tine('head', [[0.42, 0.46, -0.38], [0.66, 0.5, -0.5], [0.86, 0.62, -0.66]], 0.042, { color: FM.white, mat: 'crystal', sides: 5, subdiv: 1, mirror: true }),
  ...drip('head', [0.3, 0.3, -0.25], [0.7, 0.48, -0.45], 4, 0.22, 3, 0.022), ...drip('head', [-0.3, 0.3, -0.25], [-0.7, 0.48, -0.45], 4, 0.22, 7, 0.022),
];
const HEAD: P3 = [0, 0, 0];

export const frostwyrm: ModelRecipe = {
  archetype: 'serpent',
  proportions: { seg: SEG, rise: RISE, bodyY: Y, bodyZ: BEHIND },
  palette: { ...FK_PALETTE, base: FM.iceDeep },
  scale: 1.2,
  glow: 1.5,
  height: 2.1,
  shadowRadius: 1.3,
  anim: { set: 'fk_wyrm', walkSpeed: 1.0, runSpeed: 2.6, lean: 0, tempo: 0.85 },
  chains: [{ name: 'schweif', bone: 'tail_3', pos: [0, -0.02, -END_LEN], dir: [0, 0, -1], segments: 5, segLen: END_LEN, stiffness: 34, damping: 6, drag: 1.1, sway: 3 }],
  parts: [
    // belly: one dark, smooth body from throat to tail
    { shape: 'loft', bone: 'body', path: [[0, 0, -SEG * 0.6, 0.27, 0.23], [0, 0, 0, 0.28, 0.24], [0, 0.04, SEG * 0.6, 0.27, 0.24], [0, 0.4, SEG * 1.27, 0.23, 0.21], [0, 0.8, SEG * 1.5, 0.19, 0.18], [0, RISE, SEG * 1.72, 0.15, 0.15]], bones: ['tail_0', 'body', 'spine_0', 'spine_1', 'neck', 'head'], side: [1, 0, 0], sides: 8, subdiv: 1, color: FM.iceDark, mat: 'skin', gloss: 0.5 },
    { shape: 'loft', bone: 'tail_0', path: [[0, 0, 0.05, 0.27, 0.23], [0, 0, -SEG, 0.26, 0.23], [0, -0.03, -SEG * 1.9, 0.23, 0.21], [0, -0.06, -SEG * 2.7, 0.2, 0.18], [0, -0.08, -SEG * 2.7 - END_LEN, 0.17, 0.15], [0, -0.08, -SEG * 2.7 - END_LEN * 2, 0.14, 0.12], [0, -0.08, -SEG * 2.7 - END_LEN * 3, 0.11, 0.09], [0, -0.08, -SEG * 2.7 - END_LEN * 4, 0.07, 0.06], [0, -0.08, -SEG * 2.7 - END_LEN * 5, 0.02, 0.02]], bones: ['tail_0', 'tail_1', 'tail_2', 'tail_3', 'schweif_0', 'schweif_1', 'schweif_2', 'schweif_3', 'schweif_4'], side: [1, 0, 0], sides: 8, subdiv: 0, color: FM.iceDark, mat: 'skin', gloss: 0.5 },
    // belly scales up the raised neck
    ...[0.02, 0.2, 0.4, 0.6, 0.78].map((u, i): PartDef => ({ shape: 'loft', bone: u < 0.3 ? 'spine_1' : 'neck', path: [[-0.15 + i * 0.01, (u < 0.3 ? 0 : -0.4) + u * 0.75, 0.17 - i * 0.006 + (u < 0.3 ? 0.03 : 0), 0.02, 0.05], [0, (u < 0.3 ? 0 : -0.4) + u * 0.75 - 0.03, 0.235 - i * 0.012 + (u < 0.3 ? 0.03 : 0), 0.024, 0.07], [0.15 - i * 0.01, (u < 0.3 ? 0 : -0.4) + u * 0.75, 0.17 - i * 0.006 + (u < 0.3 ? 0.03 : 0), 0.02, 0.05]], side: [0, 0, 1], sides: 5, subdiv: 1, color: FM.iceDeep, mat: 'skin', gloss: 0.4 })),
    ...FRONT.flatMap(([bone, pitch, r], i) => place(armour(r, 0.44, i, 0.2 + i * 0.03), { bone, pos: [0, i === 3 ? 0.1 : i === 2 ? 0.06 : 0, 0], rot: [-pitch, 0, 0] })),
    ...TAIL.flatMap(([bone, pitch, r], i) => place(armour(r, 0.5, i + 5, 0.18 - i * 0.02), { bone, rot: [-pitch, 0, 0] })),
    ...END.flatMap(([i, r]) => place(armour(r, 0.32, i + 10, i < 3 ? 0.1 : 0), { bone: 'schweif_' + i, pos: [0, -0.01, -0.08] })),
    // tail end: a morning star of icicles
    ...[0, 72, 144, 216, 288].map((a, i): PartDef => ice('schweif_4', [Math.sin(a / 57.3) * 0.03, Math.cos(a / 57.3) * 0.03, -0.12], [Math.sin(a / 57.3) * 0.24, Math.cos(a / 57.3) * 0.24 + 0.03, -0.38 - (i % 2) * 0.1], 0.055, i % 2 ? FM.ice : FM.white)),
    // head: a wedge of stacked floes, long and flat
    { shape: 'loft', bone: 'head', path: [[HEAD[0], 0.02, -0.16, 0.19, 0.17], [0, 0.05, 0.04, 0.225, 0.165], [0, 0.02, 0.26, 0.16, 0.105], [0, -0.01, 0.48, 0.085, 0.06], [0, -0.03, 0.58, 0.04, 0.03]], side: [1, 0, 0], sides: 8, subdiv: 0, power: 2.6, smooth: 24, color: FM.iceDeep, mat: 'crystal', gloss: 0.35 },
    ...slab('head', [[-0.13, -0.34], [0.13, -0.34], [0.21, -0.02], [0.13, 0.22], [0, 0.32], [-0.13, 0.22], [-0.21, -0.02]], 0.08, [0, 0.165, 0.08], [-98, 0, 0], { color: FM.ice, pane: FM.iceDeep, inset: 0.26 }),
    ...slab('head', [[-0.07, -0.18], [0.07, -0.18], [0.09, 0.06], [0, 0.2], [-0.09, 0.06]], 0.06, [0, 0.1, 0.42], [-106, 180, 0], { color: FM.iceMid, pane: FM.iceDark, inset: 0.26 }),
    block('head', [0.17, 0.05, 0.06], [0.14, 0.2, 0.38], [0, 12, -24], 71, FM.iceMid, { mirror: true }),
    // brow ridge over sunken eyes
    { shape: 'sphere', bone: 'head', r: 0.066, detail: 0, squash: [0.8, 0.7, 1.35], pos: [0.158, 0.105, 0.27], color: FM.black, mat: 'cloth', mirror: true }, { shape: 'sphere', bone: 'head', r: 0.026, detail: 0, squash: [0.75, 0.8, 2.1], pos: [0.176, 0.128, 0.285], color: 'accent', emissive: 1, mirror: true },
    ice('head', [0.1, 0.17, 0.36], [0.24, 0.3, 0.02], 0.045, FM.white, { mirror: true }),
    ...antler(),
    hoar('head', [0, 0.06, -0.14], 0.2, 0.12, 13, 0.34, 18, 6, { arc: [92, 268], w: 0.17, color: FM.ice }), hoar('neck', [0, 0.16, -0.04], 0.2, 0.18, 14, 0.3, 46, 8, { arc: [90, 270], w: 0.2, color: FM.frost }),
    // jaw, teeth, the light in the throat
    { shape: 'loft', bone: 'jaw', path: [[0, 0.0, -0.2, 0.15, 0.07], [0, -0.03, 0.05, 0.14, 0.055], [0, -0.03, 0.26, 0.08, 0.04], [0, -0.01, 0.38, 0.03, 0.025]], side: [1, 0, 0], sides: 8, subdiv: 0, color: FM.iceDeep, mat: 'crystal', gloss: 0.3 },
    { shape: 'loft', bone: 'head', path: [[0, -0.07, -0.08, 0.09, 0.06], [0, -0.075, 0.12, 0.1, 0.05], [0, -0.06, 0.32, 0.05, 0.025]], side: [1, 0, 0], sides: 6, color: 'accent', emissive: 0.85 },
    ...[0.12, 0.22, 0.32, 0.42].flatMap((z, i): PartDef[] => [ice('head', [0.125 - i * 0.026, -0.04, z], [0.13 - i * 0.028, -0.17 + i * 0.012, z + 0.03], 0.022, FM.white, { sides: 3, mirror: true, mid: 0.2 }), ...(i < 3 ? [ice('jaw', [0.115 - i * 0.03, 0.01, z - 0.13], [0.125 - i * 0.03, 0.11, z - 0.11], 0.018, FM.white, { sides: 3, mirror: true, mid: 0.2 })] : [])]),
    ...drip('jaw', [-0.1, -0.06, 0.1], [0.1, -0.06, 0.12], 3, 0.18, 5, 0.018),
  ],
  portrait: { yaw: 32, center: 0.7, zoom: 1.35 },
};
