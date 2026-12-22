/** Clip sets of those who mourn: snow weaver, keening woman, cold light; and the block of ice around a prisoner. */
import type { Key } from '../../../../anim/clip';
import { osc } from '../../../../anim/clip';
import { registerClipSet } from '../../../../anim/clipsets';
import { arms, patch, sink, strike, turn, type ArmKey, type Figure, type V3 } from '../../aschelande/clips/kit';
import { klagefrau } from '../klagefrau';
import { schneeweberin } from '../schneeweberin';

// ── fk_weberin: two hands that never stop weaving ─────────────────────────────────────────────────────────
const we: Figure = { p: { ...schneeweberin.proportions!, spineY: schneeweberin.proportions!.hipY! }, R: [0, [-0.46, 1.44, 0.34], [-64, 0, -26]], L: [0, [0.46, 1.44, 0.34], [-64, 0, 26]] };
/** Hand of one side: x outward, fingers pitched by `rx` (−90 = ahead, −180 = up), spread sideways by `rz`. */
const h = (s: 1 | -1, t: number, x: number, y: number, z: number, rx: number, rz: number, e?: 'in' | 'out', lean?: number): ArmKey => [t, [s * x, y, z], [rx, 0, s * rz], { ...(e ? { e } : {}), ...(lean !== undefined ? { lean } : {}) }];
const loop = (s: 1 | -1, off: number): ArmKey[] => [0, 1, 2, 3, 4].map((i): ArmKey => { const a = (i / 4 + off) * Math.PI * 2; return h(s, i, 0.46 + Math.cos(a) * 0.07, 1.44 + Math.sin(a) * 0.1, 0.34 + Math.cos(a) * 0.05, -64 + Math.sin(a) * 18, 26); });
registerClipSet('fk_weberin', {
  idle: patch('floater', 'idle', { chest: osc(4, [6, 0, 0], [2, 4, 0]), head: turn([[0, 8, -8, 6], [2, 8, 8, -6], [4, 8, -8, 6]]), ...arms(we, loop(-1, 0), loop(1, 0.5)) }, { dur: 4, loop: true }),
  walk: patch('floater', 'walk', arms(we, [h(-1, 0, 0.5, 1.4, 0.16, -40, 40)], [h(1, 0, 0.5, 1.4, 0.16, -40, 40)])),
  // hands close over the breast, then all threads fly at once
  cast1: strike(we, 1.05, 0.5, [h(-1, 0.32, 0.1, 1.5, 0.3, -120, -30, 'out'), h(-1, 0.44, 0.1, 1.5, 0.28, -120, -30), h(-1, 0.5, 0.2, 1.52, 0.66, -96, 24, 'in', 14), h(-1, 0.76, 0.22, 1.5, 0.64, -90, 28, undefined, 14)], [h(1, 0.32, 0.1, 1.5, 0.3, -120, -30, 'out'), h(1, 0.44, 0.1, 1.5, 0.28, -120, -30), h(1, 0.5, 0.2, 1.52, 0.66, -96, 24, 'in', 14), h(1, 0.76, 0.22, 1.5, 0.64, -90, 28, undefined, 14)], { 'hips.p': sink([[0, 0, 0], [0.32, 0.05, -0.14], [0.5, -0.04, 0.16, 'in'], [1.05, 0, 0]]), chest: turn([[0, 6, 0, 0], [0.32, -14, 0, 0], [0.5, 14, 0, 0, 'in'], [0.76, 12, 0, 0], [1.05, 6, 0, 0]]), head: turn([[0, 8, 0, 0], [0.32, 14, 0, 0], [0.5, -8, 0, 0], [1.05, 8, 0, 0]]) }),
  // the wall: she reaches down to the ground and pulls it up like a curtain
  cast2: strike(we, 1.5, 0.74, [h(-1, 0.4, 0.34, 0.98, 0.42, -20, 10, 'out', 34), h(-1, 0.52, 0.34, 0.94, 0.42, -20, 10, undefined, 34), h(-1, 0.74, 0.52, 2.06, 0.3, -170, 14, 'in', -6), h(-1, 1.12, 0.54, 2.08, 0.26, -172, 18, undefined, -6)], [h(1, 0.4, 0.34, 0.98, 0.42, -20, 10, 'out', 34), h(1, 0.52, 0.34, 0.94, 0.42, -20, 10, undefined, 34), h(1, 0.74, 0.52, 2.06, 0.3, -170, 14, 'in', -6), h(1, 1.12, 0.54, 2.08, 0.26, -172, 18, undefined, -6)], { 'hips.p': sink([[0, 0, 0], [0.45, -0.28, 0.0], [0.74, 0.18, 0, 'in'], [1.12, 0.16, 0], [1.5, 0, 0]]), hips: turn([[0, 0, 0, 0], [0.45, 14, 0, 0], [0.74, -4, 0, 0, 'in'], [1.5, 0, 0, 0]]), chest: turn([[0, 6, 0, 0], [0.45, 20, 0, 0], [0.74, -14, 0, 0, 'in'], [1.12, -12, 0, 0], [1.5, 6, 0, 0]]), head: turn([[0, 8, 0, 0], [0.45, 14, 0, 0], [0.74, -16, 0, 0], [1.5, 8, 0, 0]]) }),
  // threads go into the ground: both palms press down, wide
  cast_ground: strike(we, 1.3, 0.62, [h(-1, 0.36, 0.44, 1.96, 0.24, -170, 10, 'out', -10), h(-1, 0.62, 0.5, 1.02, 0.46, -58, 34, 'in', 26), h(-1, 0.95, 0.52, 1.0, 0.44, -56, 36, undefined, 26)], [h(1, 0.36, 0.44, 1.96, 0.24, -170, 10, 'out', -10), h(1, 0.62, 0.5, 1.02, 0.46, -58, 34, 'in', 26), h(1, 0.95, 0.52, 1.0, 0.44, -56, 36, undefined, 26)], { 'hips.p': sink([[0, 0, 0], [0.36, 0.12, -0.04], [0.62, -0.2, 0.06, 'in'], [0.95, -0.18, 0.05], [1.3, 0, 0]]), hips: turn([[0, 0, 0, 0], [0.62, 10, 0, 0], [1.3, 0, 0, 0]]), chest: turn([[0, 6, 0, 0], [0.36, -14, 0, 0], [0.62, 16, 0, 0, 'in'], [0.95, 15, 0, 0], [1.3, 6, 0, 0]]) }),
  stunned: patch('floater', 'stunned', arms(we, [h(-1, 0, 0.34, 0.98, 0.1, 10, 6)], [h(1, 0, 0.3, 1.0, 0.24, -20, 0)])),
}, { base: 'floater', alias: { attack1: 'cast1', special1: 'cast2', attack_heavy: 'cast_ground', summon: 'cast2' } });

// ── fk_klage: bent, the lantern always first ──────────────────────────────────────────────────────────────
const LAMP: V3 = [-0.2, 1.24, 0.44];
const kw: Figure = { p: klagefrau.proportions!, R: [0, LAMP, [0, 0, 0], { lean: 26 }], L: [0, [0.08, 1.1, 0.3], [-60, 0, -50], { lean: 26 }] };
const BENT = { spine: turn([[0, 13, 0, 0]]), chest: turn([[0, 13, 0, 0]]) };
/** Where the hidden light has to go: from the resting foot to the middle of the raised lantern. */
const RAISED: V3 = [-0.24, 1.66, 0.46];
const CORE: V3 = [RAISED[0] + 0.09, RAISED[1] - 0.36, RAISED[2] + 0.3];
const still: Record<string, Key[]> = { thigh_R: turn([[0, 0, 0, 0]]), shin_R: turn([[0, 0, 0, 0]]), foot_R: turn([[0, 0, 0, 0]]), hips: turn([[0, 0, 0, 0]]) };
registerClipSet('fk_klage', {
  idle: patch('humanoid', 'idle', { ...BENT, hips: osc(5, [0, 0, 0], [0, 3, 1]), head: turn([[0, 14, 0, 0], [1.6, 18, -10, -4], [3.4, 12, 12, 4], [5, 14, 0, 0]]), ...arms(kw, [[0, LAMP, [0, 0, 0], { lean: 26 }], [1.6, [-0.24, 1.27, 0.43], [0, -10, 0], { lean: 26 }], [3.4, [-0.12, 1.25, 0.45], [0, 14, 0], { lean: 26 }], [5, LAMP, [0, 0, 0], { lean: 26 }]], [kw.L]) }, { dur: 5 }),
  // small shuffling steps, the gown hardly moves
  walk: patch('humanoid', 'walk', { ...BENT, 'hips.p': osc(1, [0, 0, 0], [0.012, 0.008, 0]), head: turn([[0, 10, 0, 0]]), thigh_L: osc(1, [-6, 0, 2], [-14, 0, 0]), thigh_R: osc(1, [-6, 0, -2], [-14, 0, 0], 0.5), shin_L: turn([[0, 10, 0, 0]]), shin_R: turn([[0, 10, 0, 0]]), ...arms(kw, [[0, LAMP, [0, 0, 0], { lean: 26 }], [0.5, [-0.2, 1.27, 0.45], [0, 0, 0], { lean: 26 }], [1, LAMP, [0, 0, 0], { lean: 26 }]], [kw.L]) }),
  // she lifts the lantern and for once it burns
  summon: { dur: 2.1, impact: 1.15, tracks: { ...still, 'foot_R.p': turn([[0, 0, 0, 0], [0.6, 0, 0, 0], [0.61, CORE[0], CORE[1], CORE[2]], [1.6, CORE[0], CORE[1], CORE[2]], [1.76, CORE[0], CORE[1], CORE[2]], [1.77, 0, 0, 0], [2.1, 0, 0, 0]]), 'foot_R.s': turn([[0, 1, 1, 1], [0.3, 0.02, 0.02, 0.02], [0.62, 0.02, 0.02, 0.02], [0.9, 2.6, 2.6, 2.6, 'out'], [1.15, 4, 4, 4, 'in'], [1.5, 3.4, 3.4, 3.4], [1.75, 0.02, 0.02, 0.02], [1.9, 0.02, 0.02, 0.02], [2.1, 1, 1, 1]]), spine: turn([[0, 13, 0, 0], [0.6, 0, 0, 0], [1.6, -2, 0, 0], [2.1, 13, 0, 0]]), chest: turn([[0, 13, 0, 0], [0.6, 0, 0, 0], [1.6, -3, 0, 0], [2.1, 13, 0, 0]]), head: turn([[0, 14, 0, 0], [0.6, 0, -8, 0], [1.15, -14, -8, 0], [1.6, -14, -8, 0], [2.1, 14, 0, 0]]), ...arms(kw, [[0, LAMP, [0, 0, 0], { lean: 26 }], [0.6, RAISED, [0, 0, 0], { e: 'out' }], [1.6, RAISED, [0, 0, 0]], [2.1, LAMP, [0, 0, 0], { lean: 26 }]], [[0, [0.08, 1.1, 0.3], [-60, 0, -50], { lean: 26 }], [0.7, [0.44, 1.24, 0.2], [-90, 0, 40]], [1.6, [0.46, 1.28, 0.18], [-90, 0, 44]], [2.1, [0.08, 1.1, 0.3], [-60, 0, -50], { lean: 26 }]]) } },
  // the cry: folds up over herself, then everything is thrown open
  roar: { dur: 1.7, impact: 0.72, tracks: { 'hips.p': sink([[0, 0, 0], [0.5, -0.12, -0.03], [0.72, 0.05, 0.03, 'in'], [1.25, 0.03, 0.02], [1.7, 0, 0]]), spine: turn([[0, 13, 0, 0], [0.5, 24, 0, 0, 'out'], [0.72, -14, 0, 0, 'in'], [1.25, -12, 0, 0], [1.7, 13, 0, 0]]), chest: turn([[0, 13, 0, 0], [0.5, 26, 0, 0, 'out'], [0.72, -18, 0, 0, 'in'], [0.86, -14, 4, 0], [1.0, -17, -4, 0], [1.25, -14, 0, 0], [1.7, 13, 0, 0]]), head: turn([[0, 14, 0, 0], [0.5, 34, 0, 0], [0.72, -38, 0, 0, 'in'], [0.84, -34, 6, 0], [0.96, -38, -6, 0], [1.08, -34, 6, 0], [1.25, -36, 0, 0], [1.7, 14, 0, 0]]), ...arms(kw, [[0, LAMP, [0, 0, 0], { lean: 26 }], [0.5, [-0.12, 0.98, 0.42], [20, 20, 0], { e: 'out', lean: 50 }], [0.72, [-0.6, 1.34, 0.1], [0, -70, 0], { e: 'in', lean: -30 }], [1.25, [-0.6, 1.3, 0.08], [0, -74, 0], { lean: -26 }], [1.7, LAMP, [0, 0, 0], { lean: 26 }]], [[0, [0.08, 1.1, 0.3], [-60, 0, -50], { lean: 26 }], [0.5, [0.06, 1.2, 0.36], [-150, 0, -30], { e: 'out', lean: 50 }], [0.72, [0.6, 1.36, 0.06], [-60, 0, 80], { e: 'in', lean: -30 }], [1.25, [0.6, 1.32, 0.04], [-60, 0, 80], { lean: -26 }], [1.7, [0.08, 1.1, 0.3], [-60, 0, -50], { lean: 26 }]]) } },
  cast1: { dur: 1.1, impact: 0.5, tracks: { spine: turn([[0, 13, 0, 0], [0.34, 2, 0, 0], [0.5, 14, 0, 0, 'in'], [1.1, 13, 0, 0]]), chest: turn([[0, 13, 0, 0], [0.34, 0, -20, 0], [0.5, 16, 14, 0, 'in'], [0.75, 15, 14, 0], [1.1, 13, 0, 0]]), ...arms(kw, [[0, LAMP, [0, 0, 0], { lean: 26 }], [0.34, [-0.36, 1.3, 0.2], [0, -40, 0], { e: 'out' }], [0.5, [-0.08, 1.2, 0.56], [0, 16, 0], { e: 'in', lean: 30 }], [0.75, [-0.06, 1.18, 0.54], [0, 20, 0], { lean: 30 }], [1.1, LAMP, [0, 0, 0], { lean: 26 }]], [[0, [0.08, 1.1, 0.3], [-60, 0, -50], { lean: 26 }], [0.5, [0.3, 1.06, 0.2], [-60, 0, 0], { lean: 30 }], [1.1, [0.08, 1.1, 0.3], [-60, 0, -50], { lean: 26 }]]) } },
  // sinks into her gown until only cloth is left
  death: patch('humanoid', 'death', { 'hips.p': sink([[0, 0, 0], [0.3, 0.03, -0.02], [1.0, -0.62, 0.05, 'in'], [1.4, -0.66, 0.05]]), hips: turn([[0, 0, 0, 0], [1.0, 16, 0, 0]]), 'hips.s': turn([[0, 1, 1, 1], [0.4, 1, 1, 1], [1.4, 1.2, 0.6, 1.2, 'in']]), spine: turn([[0, 13, 0, 0], [1.0, 34, 0, 0]]), chest: turn([[0, 13, 0, 0], [1.0, 40, 0, 0]]), head: turn([[0, 14, 0, 0], [0.3, -14, 0, 0], [1.0, 40, 0, 0]]) }, { dur: 1.4, hold: true }),
}, { base: 'humanoid', alias: { attack1: 'cast1', cast2: 'cast1', special1: 'roar', attack_heavy: 'cast1', channel: 'summon' } });

// ── fk_licht: a thing on an invisible hook; the crystal (upperarm_L) turns on its own ─────────────────────
const drift = (dur: number, turns: number): Key[] => [[0, 0, 0, 0, 'lin'], [dur, 0, 360 * turns, 0, 'lin']];
const quiet: Record<string, Key[]> = { hips: turn([[0, 0, 0, 0]]), head: turn([[0, 0, 0, 0]]) };
registerClipSet('fk_licht', {
  idle: { dur: 8, loop: true, tracks: { ...quiet, chest: osc(4, [0, 0, 0], [5, 0, 7]), neck: osc(4, [0, 0, 0], [4, 0, -10], 0.12), head: osc(4, [0, 0, 0], [6, 0, -18], 0.22), upperarm_L: drift(8, 1) } },
  walk: { dur: 2, loop: true, stride: 3, tracks: { ...quiet, chest: osc(2, [-12, 0, 0], [4, 0, 6]), neck: osc(2, [-8, 0, 0], [4, 0, -8], 0.15), upperarm_L: drift(2, 1) } },
  // tips back like a bell, strikes forward
  cast1: { dur: 0.95, impact: 0.42, tracks: { ...quiet, 'hips.p': sink([[0, 0, 0], [0.3, 0.1, -0.16, 'out'], [0.42, -0.02, 0.2, 'in'], [0.95, 0, 0]]), chest: turn([[0, 0, 0, 0], [0.3, -34, 0, 0, 'out'], [0.42, 30, 0, 0, 'in'], [0.6, -10, 0, 0], [0.78, 6, 0, 0], [0.95, 0, 0, 0]]), upperarm_L: [[0, 0, 0, 0, 'in'], [0.42, 0, 540, 0, 'out'], [0.95, 0, 720, 0]], 'upperarm_L.s': turn([[0, 1, 1, 1], [0.3, 0.72, 0.72, 0.72], [0.42, 1.4, 1.4, 1.4, 'in'], [0.95, 1, 1, 1]]) } },
  // draws the cold in, drops, and lets it out in a ring
  cast2: { dur: 1.2, impact: 0.6, tracks: { ...quiet, 'hips.p': sink([[0, 0, 0], [0.42, 0.34, 0, 'out'], [0.6, -0.3, 0, 'in'], [0.8, -0.24, 0], [1.2, 0, 0]]), chest: turn([[0, 0, 0, 0], [0.42, 0, -70, 0], [0.6, 0, 120, 0, 'in'], [1.2, 0, 360, 0]]), upperarm_L: [[0, 0, 0, 0, 'in'], [0.6, 0, 720, 0, 'out'], [1.2, 0, 1080, 0]], 'upperarm_L.s': turn([[0, 1, 1, 1], [0.42, 0.6, 0.6, 0.6], [0.6, 1.55, 1.55, 1.55, 'in'], [1.2, 1, 1, 1]]) } },
  // eats fire: the cage stands dead still, the crystal races
  channel: { dur: 0.5, loop: true, tracks: { ...quiet, chest: osc(0.25, [6, 0, 0], [1.2, 0, 1.2]), upperarm_L: drift(0.5, 1), 'upperarm_L.s': osc(0.25, [1.24, 1.3, 1.24], [0.07, 0.07, 0.07]) } },
  hit: { dur: 0.45, impact: 0.05, tracks: { chest: turn([[0, 0, 0, 0], [0.07, -28, 0, 16, 'out'], [0.2, 14, 0, -10], [0.32, -6, 0, 4], [0.45, 0, 0, 0]]) } },
  stunned: { dur: 1.4, loop: true, tracks: { ...quiet, 'hips.p': turn([[0, 0, -0.34, 0]]), chest: osc(1.4, [18, 0, 24], [6, 0, 10]), 'upperarm_L.s': turn([[0, 0.6, 0.6, 0.6]]) } },
  // the hook lets go: falls, rolls on an edge, the light goes out
  death: { dur: 1.1, hold: true, tracks: { ...quiet, 'hips.p': turn([[0, 0, 0, 0], [0.14, 0, 0.08, 0, 'out'], [0.5, 0, -0.76, 0, 'in'], [0.62, 0.05, -0.66, 0.04, 'out'], [0.76, 0.08, -0.77, 0.06, 'in'], [1.1, 0.1, -0.77, 0.06]]), chest: turn([[0, 0, 0, 0], [0.5, 30, 20, 40], [0.76, 60, 40, 74], [1.1, 64, 44, 82]]), 'upperarm_L.s': turn([[0, 1, 1, 1], [0.14, 1.6, 1.6, 1.6, 'out'], [0.6, 0.5, 0.5, 0.5], [1.1, 0.05, 0.05, 0.05]]) } },
  spawn: { dur: 0.9, impact: 0.6, tracks: { ...quiet, 'root.s': turn([[0, 0.1, 0.1, 0.1], [0.6, 1.06, 1.06, 1.06, 'out'], [0.9, 1, 1, 1]]), chest: turn([[0, 0, -220, 0], [0.6, 0, 10, 0, 'out'], [0.9, 0, 0, 0]]), 'upperarm_L.s': turn([[0, 0.05, 0.05, 0.05], [0.4, 0.05, 0.05, 0.05], [0.65, 1.5, 1.5, 1.5, 'in'], [0.9, 1, 1, 1]]) } },
}, { base: 'floater', alias: { run: 'walk', attack1: 'cast1', attack_heavy: 'cast2', special1: 'cast2', cast_ground: 'cast2', summon: 'cast2', roar: 'cast2' } });

// ── fk_block: stands; every blow drives the light deeper into the cracks (chest) ──────────────────────────
registerClipSet('fk_block', {
  idle: { dur: 2, loop: true, tracks: { 'chest.s': osc(2, [0.72, 0.72, 0.96], [0.02, 0.02, 0]) } },
  hit: { dur: 0.45, impact: 0.05, tracks: { 'root.p': turn([[0, 0, 0, 0], [0.05, 0.05, 0, -0.03, 'out'], [0.12, -0.04, 0, 0.02], [0.2, 0.02, 0, 0], [0.45, 0, 0, 0]]), 'chest.s': turn([[0, 0.72, 0.72, 0.96], [0.06, 1.3, 1.25, 1.05, 'out'], [0.45, 0.72, 0.72, 0.96]]) } },
  spawn: { dur: 0.5, impact: 0.3, tracks: { 'root.s': turn([[0, 0.7, 0.02, 0.7], [0.22, 1.05, 1.12, 1.05, 'out'], [0.34, 0.98, 0.97, 0.98], [0.5, 1, 1, 1]]), 'chest.s': turn([[0, 0.72, 0.72, 0.96]]) } },
  death: { dur: 0.5, hold: true, tracks: { 'chest.s': turn([[0, 1.4, 1.4, 1.06]]), 'root.s': turn([[0, 1, 1, 1], [0.08, 1.12, 1.06, 1.12, 'out'], [0.36, 1.35, 0.1, 1.35, 'in'], [0.5, 1.4, 0.02, 1.4]]), root: turn([[0, 0, 0, 0], [0.36, 0, 24, 0]]) } },
}, { base: null, alias: { walk: 'idle', run: 'idle', attack1: 'hit', stunned: 'idle', downed: 'idle' } });
