/**
 * training_dummy — a straw body in a burst sack, stuffed around rune stones that count every blow. It rocks on its
 * post when hit, whirls when stunned, slumps and is set up again. Radius 0.6 m, about as tall as a player.
 */
import { registerClipSet } from '../../../anim/clipsets';
import { registerModelRecipe } from '../../registry';
import type { ModelRecipe } from '../../types';
import { DISC, eclipse, IRON, LEATHER, LINEN, place, radial, tufts, WOOD } from './kit';
import type { P } from './kit';

registerClipSet(
  'training_dummy',
  {
    idle: { dur: 5, loop: true, tracks: { hips: [[0, 0, 0, -1, 'io'], [2.5, 0.6, 2, 1, 'io'], [5, 0, 0, -1, 'io']], chest: [[0, 0, 0, 0, 'io'], [2.5, 0, -3, 0.6, 'io'], [5, 0, 0, 0, 'io']] } },
    hit: { dur: 0.6, tracks: { hips: [[0, 0, 0, 0], [0.06, -17, 5, 3, 'out'], [0.2, 9, -4, -2, 'io'], [0.36, -5, 2, 1, 'io'], [0.6, 0, 0, 0, 'io']], chest: [[0, 0, 0, 0], [0.05, -8, 16, 0, 'out'], [0.22, 5, -9, 0, 'io'], [0.6, 0, 0, 0, 'io']], head: [[0, 0, 0, 0], [0.07, -22, 0, 8, 'out'], [0.24, 16, 0, -6, 'io'], [0.6, 0, 0, 0, 'io']] } },
    stunned: { dur: 1.6, loop: true, tracks: { hips: [[0, 5, 0, 4], [0.4, 0, 0, -6, 'io'], [0.8, -5, 0, 4, 'io'], [1.2, 0, 0, 6, 'io'], [1.6, 5, 0, 4, 'io']], chest: [[0, 0, 0, 0], [1.6, 0, 360, 0]], head: [[0, 20, 0, 10], [0.8, 14, 0, -12, 'io'], [1.6, 20, 0, 10, 'io']] } },
    death: { dur: 0.9, hold: true, tracks: { hips: [[0, 0, 0, 0], [0.12, -14, 0, 0, 'out'], [0.6, 64, 8, 6, 'in'], [0.72, 56, 8, 6, 'out'], [0.9, 62, 8, 6, 'io']], head: [[0, 0, 0, 0], [0.6, 30, 0, 14, 'in'], [0.9, 40, 0, 14, 'io']] } },
    spawn: { dur: 0.7, tracks: { hips: [[0, 62, 0, 0], [0.4, -9, 0, 0, 'out'], [0.7, 0, 0, 0, 'io']] } },
  },
  { base: 'humanoid', alias: { downed: 'death', defeat: 'death', walk: 'idle', run: 'idle', attack1: 'idle', attack_heavy: 'idle', cast1: 'idle', cast2: 'idle' } },
);

const STRAW = 0xb0924f;
const rune = (i: number): [number, number][] => [
  [[-0.03, -0.09], [0, -0.05], [0.03, -0.09], [0.012, 0.0], [0.04, 0.05], [0, 0.03], [-0.04, 0.07], [-0.014, 0]],
  [[-0.012, -0.09], [0.012, -0.09], [0.012, 0.01], [0.05, 0.05], [0.03, 0.07], [0, 0.045], [-0.03, 0.07], [-0.05, 0.05], [-0.012, 0.01]],
][i % 2] as [number, number][];

registerModelRecipe('training_dummy', {
  archetype: 'humanoid',
  proportions: { hipY: 0.42, spineY: 0.78, chestY: 1.1, neckY: 1.42, headY: 1.5, shoulderW: 0.24, shoulderY: 1.32, upperArm: 0.27, foreArm: 0.25, hipW: 0.1, thigh: 0.2, shin: 0.18 },
  palette: { base: 0x9b8d74, secondary: STRAW, metal: 0x7a7886, skin: 0x9b8d74, accent: 0x5fe0ff, dark: LEATHER, bone: 0xe8dcc2 },
  glow: 1.9,
  height: 1.95,
  shadowRadius: 0.6,
  anim: { set: 'training_dummy', idleScale: 0.4 },
  held: { grip: 'none', parts: [], set: 'training_dummy' },
  chains: [{ name: 'rag', bone: 'chest', pos: [-0.12, 0.16, -0.12], dir: [-0.1, -1, -0.2], segments: 3, segLen: 0.18, stiffness: 26, damping: 4, drag: 1.4, sway: 5 }],
  parts: [
    // cross-shaped foot with iron cap, spring post
    ...[0, 90].map((a): P => ({ shape: 'rbox', bone: 'root', segs: 0, size: [1.06, 0.1, 0.15], pos: [0, 0.055, 0], rot: [0, a + 14, 0], round: 0.2, color: WOOD, mat: 'wood' })),
    { shape: 'lathe', bone: 'root', profile: [[0.15, 0.09], [0.14, 0.17], [0.1, 0.24], [0.09, 0.44]], sides: 12, color: IRON, mat: 'metal', gloss: 0.4 },
    ...[0.27, 0.33, 0.39].map((y): P => ({ shape: 'torus', bone: 'root', r: 0.1, tube: 0.018, segs: 14, sides: 5, pos: [0, y, 0], color: 0x8b8a98, mat: 'metal', gloss: 0.6 })),
    { shape: 'loft', bone: 'hips', path: [[0, -0.04, 0, 0.062], [0.01, 0.6, 0, 0.056], [0, 1.02, 0, 0.05]], sides: 8, color: WOOD, mat: 'wood' },
    // the sack body, burst at the belly
    { shape: 'loft', bone: 'hips', path: [[0, 0.2, 0, 0.13, 0.11], [0.012, 0.36, 0.012, 0.245, 0.2], [-0.01, 0.6, 0.01, 0.235, 0.185], [0, 0.82, 0, 0.29, 0.195], [0, 0.95, 0, 0.17, 0.14], [0, 1.0, 0, 0.09, 0.09]], bones: ['hips', 'hips', 'spine', 'chest', 'chest', 'chest'], sides: 16, subdiv: 1, noise: [0.012, 9, 4], color: 'base', mat: 'cloth' },
    tufts('hips', [0, 0.24, 0], 0.13, 0.115, [{ y: 0, n: 14, len: 0.22, droop: 66, w: 0.2 }, { y: 0.03, n: 12, len: 0.16, droop: 40, w: 0.2 }], { color: STRAW, seed: 2, vary: 0.4 }),
    tufts('spine', [0.06, 0.06, 0.16], 0.05, 0.03, [{ y: 0, n: 7, len: 0.12, droop: 10, w: 0.24 }, { y: -0.04, n: 6, len: 0.13, droop: 40, w: 0.24 }], { color: STRAW, seed: 7, arc: [-80, 80], vary: 0.4 }),
    // ropes, leather breast patch, stitched seam
    ...([['hips', 0.27, 0.228, 0.19], ['spine', 0.08, 0.246, 0.196], ['chest', -0.06, 0.262, 0.2]] as const).map(([b, y, rx, rz]): P => ({ shape: 'torus', bone: b, r: rx, tube: 0.02, segs: 22, sides: 5, pos: [0, y, 0.008], scale: [1, 1, rz / rx + 0.03], rot: [3, 0, -4], color: 0x7a6242, mat: 'cloth' })),
    { shape: 'loft', bone: 'chest', path: [[0, -0.02, 0.196, 0.12, 0.018], [0, 0.1, 0.205, 0.13, 0.018], [0, 0.2, 0.17, 0.09, 0.018]], side: [1, 0, 0], sides: 8, power: 4, color: 'dark', mat: 'leather' },
    ...eclipse('chest', 0.062, [0, 0.09, 0.226], [-4, 0, 0], 12),
    // rune stones that light up inside the straw
    ...place([{ shape: 'rbox', bone: 'x', segs: 0, size: [0.13, 0.19, 0.06], round: 0.3, color: 0x4a4656, mat: 'stone' }, { shape: 'extrude', bone: 'x', outline: rune(0), depth: 0.02, pos: [0, 0, 0.035], scale: 0.85, color: 'accent', emissive: 1, smooth: 0 }], { bone: 'spine', pos: [-0.12, -0.07, 0.175], rot: [4, -22, 8] }),
    ...place([{ shape: 'rbox', bone: 'x', segs: 0, size: [0.12, 0.16, 0.06], round: 0.3, color: 0x4a4656, mat: 'stone' }, { shape: 'extrude', bone: 'x', outline: rune(1), depth: 0.02, pos: [0, 0, 0.035], scale: 0.75, color: 'accent', emissive: 1, smooth: 0 }], { bone: 'spine', pos: [0.02, 0.02, -0.19], rot: [4, 180, -6] }),
    // crossbar arms with bundled straw hands, a battered buckler and a wooden club
    { shape: 'loft', bone: 'chest', path: [[-0.68, 0.16, 0.03, 0.036], [0, 0.18, 0, 0.04], [0.68, 0.24, 0.03, 0.036]], sides: 7, capStart: 'flat', capEnd: 'flat', color: WOOD, mat: 'wood' },
    ...[-1, 1].flatMap((s): P[] => [
      { shape: 'loft', bone: 'chest', path: [[s * 0.2, 0.19, 0.0, 0.105, 0.1], [s * 0.36, 0.2, 0.01, 0.092, 0.088], [s * 0.54, 0.2 + s * 0.02, 0.02, 0.066, 0.064]], side: [0, 0, 1], sides: 11, color: 'base', shade: 0.94, mat: 'cloth' },
      { shape: 'torus', bone: 'chest', r: 0.066, tube: 0.016, segs: 12, sides: 4, pos: [s * 0.52, 0.2 + s * 0.02, 0.02], rot: [0, 0, 90], color: 0x7a6242, mat: 'cloth' },
      ...place([tufts('x', [0, 0, 0], 0.03, 0.03, [{ y: 0, n: 9, len: 0.2, droop: -62, w: 0.2 }], { color: STRAW, seed: 4 + s, vary: 0.4 })], { bone: 'chest', pos: [s * 0.54, 0.2 + s * 0.02, 0.02], rot: [0, 0, s * -90] }),
    ]),
    ...place([{ shape: 'cyl', bone: 'x', r: 0.17, h: 0.035, sides: 18, rot: [90, 0, 0], color: WOOD, mat: 'wood' }, { shape: 'torus', bone: 'x', r: 0.17, tube: 0.019, segs: 20, sides: 4, rot: [90, 0, 0], color: 0x7a7886, mat: 'metal', gloss: 0.5 }, { shape: 'sphere', bone: 'x', r: 0.05, detail: 1, squash: [1, 1, 0.6], pos: [0, 0, 0.02], color: 0x7a7886, mat: 'metal', gloss: 0.6 }], { bone: 'chest', pos: [0.45, 0.1, 0.14], rot: [6, 14, 0] }),
    // head: stuffed sack with a painted ring and stitched mouth, dented pot helmet
    { shape: 'loft', bone: 'head', path: [[0, -0.09, 0, 0.06, 0.06], [0, 0.0, 0.01, 0.13, 0.125], [0.005, 0.12, 0.005, 0.145, 0.14], [0, 0.23, -0.01, 0.09, 0.09]], sides: 14, subdiv: 1, noise: [0.008, 12, 3], color: 'base', shade: 1.08, mat: 'cloth' },
    { shape: 'torus', bone: 'neck', r: 0.075, tube: 0.018, segs: 12, sides: 4, pos: [0, 0.0, 0], color: 0x7a6242, mat: 'cloth' },
    tufts('neck', [0, -0.01, 0], 0.07, 0.07, [{ y: 0, n: 11, len: 0.11, droop: 34, w: 0.22 }], { color: STRAW, seed: 6, vary: 0.4 }),
    { shape: 'cyl', bone: 'head', r: 0.028, h: 0.012, sides: 10, pos: [0.055, 0.1, 0.135], rot: [84, 20, 0], color: DISC, mat: 'leather', mirror: true },
    { shape: 'loft', bone: 'head', path: [[-0.06, 0.03, 0.124, 0.005], [0, 0.015, 0.142, 0.006], [0.06, 0.03, 0.124, 0.005]], side: [0, 0, 1], sides: 4, color: DISC, mat: 'leather' },
    ...[-0.036, -0.012, 0.012, 0.036].map((x): P => ({ shape: 'box', bone: 'head', size: [0.006, 0.034, 0.01], pos: [x, 0.02, 0.141], color: DISC, mat: 'leather' })),
    { shape: 'lathe', bone: 'head', profile: [[0.185, 0.13], [0.19, 0.145], [0.152, 0.16], [0.146, 0.24], [0.08, 0.3], [0, 0.315]], sides: 18, pos: [0.004, 0.01, -0.005], rot: [-8, 0, 9], color: 0x7a7886, mat: 'metal', gloss: 0.6 },
    ...radial({ shape: 'sphere', bone: 'head', r: 0.012, detail: 0, color: 0xa7a5b4, mat: 'metal', gloss: 0.7 } as P, 9, 0.17, { y: 0.158 }),
    { shape: 'ribbon', bone: '', chain: 'rag', width: 0.2, width2: 0.26, cols: 5, folds: 1.5, foldDepth: 0.03, rows: 2, jag: 1, color: 0x7d3f33, mat: 'cloth' },
    ...[-0.16, 0.16].map((x): P => ({ shape: 'loft', bone: 'chest', path: [[x, 0.27, 0.05, 0.02, 0.01], [x * 0.9, 0.2, 0.17, 0.022, 0.01], [x * 0.7, 0.1, 0.205, 0.02, 0.01]], sides: 5, color: LINEN, mat: 'cloth' })),
  ],
} satisfies ModelRecipe);
