/** Clip set of the tide weaver: both hands belong to the ball of water, everything else follows it. */
import { osc } from '../../../../anim/clip';
import { registerClipSet } from '../../../../anim/clipsets';
import { WEAVER } from '../drifters';
import { arms, at, patch, sink, strike, turn, type ArmKey, type Figure } from './kit';

/** Palms towards each other around the orb at chest height, half a metre in front. */
const L = (t: number, x = 0.27, y = 1.14, z = 0.44, e: 'in' | 'out' | null = null, lean = 0): ArmKey => at(t, x, y, z, [-50, -20, 20], e, lean, [1, -0.6, -0.3]);
const R = (t: number, x = -0.27, y = 1.26, z = 0.42, e: 'in' | 'out' | null = null, lean = 0): ArmKey => at(t, x, y, z, [-70, 20, -20], e, lean, [-1, -0.6, -0.3]);
const tw: Figure = { p: WEAVER, R: R(0), L: L(0) };
const both = (t: number, w: number, y: number, z: number, e: 'in' | 'out' | null = null, lean = 0): [ArmKey, ArmKey] => [R(t, -w, y, z, e, lean), L(t, w, y, z, e, lean)];
const S = (...k: [ArmKey, ArmKey][]): [ArmKey[], ArmKey[]] => [k.map((v) => v[0]), k.map((v) => v[1])];
registerClipSet('vr_weberin', {
  idle: patch('floater', 'idle', { hips: osc(4, [0, 0, 0], [2, 7, 2]), chest: osc(4, [2, 0, 0], [2, -4, 1], 0.1), head: turn([[0, 10, 0, 0], [1.4, 8, 9, 5], [2.8, 12, -8, -5], [4, 10, 0, 0]]), ...arms(tw, [R(0), R(1, -0.3, 1.2, 0.44), R(2, -0.27, 1.1, 0.44), R(3, -0.24, 1.2, 0.4), R(4)], [L(0), L(1, 0.24, 1.2, 0.4), L(2, 0.27, 1.28, 0.42), L(3, 0.3, 1.2, 0.46), L(4)]) }),
  walk: patch('floater', 'walk', { ...arms(tw, [R(0, -0.28, 1.2, 0.46, null, 14), R(0.8, -0.25, 1.24, 0.46, null, 14), R(1.6, -0.28, 1.2, 0.46, null, 14)], [L(0, 0.25, 1.24, 0.46, null, 14), L(0.8, 0.28, 1.2, 0.46, null, 14), L(1.6, 0.25, 1.24, 0.46, null, 14)]) }),
  // draws the water up out of the ground, hands from the knees to above the head
  cast_ground: (() => {
    const [r, l] = S(both(0.36, 0.34, 0.86, 0.34, 'out', 14), both(0.74, 0.3, 0.84, 0.36, null, 16), both(0.9, 0.36, 1.92, 0.24, 'in', -10), both(1.3, 0.42, 1.94, 0.16, null, -12));
    return strike(tw, 1.8, 0.9, r, l, { 'hips.p': sink([[0, 0, 0], [0.4, -0.2, 0, 'out'], [0.74, -0.22, 0], [0.9, 0.18, 0, 'in'], [1.3, 0.2, 0], [1.8, 0, 0]]), hips: turn([[0, 0, 0, 0], [0.4, 6, 0, 0], [0.9, -5, 0, 0, 'in'], [1.3, -6, 0, 0], [1.8, 0, 0, 0]]), chest: turn([[0, 2, 0, 0], [0.4, 14, 0, 0], [0.74, 16, 0, 0], [0.9, -10, 0, 0, 'in'], [1.3, -12, 0, 0], [1.8, 2, 0, 0]]), head: turn([[0, 10, 0, 0], [0.4, 14, 0, 0], [0.9, -22, 0, 0, 'in'], [1.3, -24, 0, 0], [1.8, 10, 0, 0]]) });
  })(),
  // gathers the wave at her hip, turns with it, pushes it away
  cast2: strike(tw, 1.7, 0.85, [R(0.4, -0.62, 1.06, -0.04, 'out', 0), R(0.7, -0.66, 1.1, -0.1), R(0.85, -0.2, 1.36, 0.6, 'in', 14), R(1.2, -0.24, 1.34, 0.58, null, 14)], [L(0.4, -0.1, 1.2, 0.36, 'out', 0), L(0.7, -0.14, 1.24, 0.34), L(0.85, 0.2, 1.3, 0.6, 'in', 14), L(1.2, 0.26, 1.28, 0.58, null, 14)],
    { 'hips.p': sink([[0, 0, 0], [0.7, 0.06, -0.26, 'out'], [0.85, -0.04, 0.24, 'in'], [1.2, -0.02, 0.2], [1.7, 0, 0]]), hips: turn([[0, 0, 0, 0], [0.7, -6, -44, 0, 'out'], [0.85, 12, 12, 0, 'in'], [1.2, 10, 10, 0], [1.7, 0, 0, 0]]), chest: turn([[0, 2, 0, 0], [0.7, -4, -28, 0, 'out'], [0.85, 12, 14, 0, 'in'], [1.2, 12, 12, 0], [1.7, 2, 0, 0]]), head: turn([[0, 10, 0, 0], [0.7, 0, 50, 0], [0.85, -14, -8, 0], [1.7, 10, 0, 0]]) }),
  // the ball has turned to ice in her hands: she hangs over it, too heavy to hold
  stunned: { dur: 2.2, loop: true, tracks: { 'hips.p': osc(2.2, [0, -0.26, 0], [0, 0.02, 0]), hips: osc(2.2, [12, 0, 0], [0, 4, 4]), chest: osc(2.2, [26, 0, 0], [2, 4, 0], 0.2), head: osc(2.2, [30, 0, 0], [4, 6, 8], 0.4), ...arms(tw, [R(0, -0.24, 0.84, 0.36, null, 38), R(1.1, -0.26, 0.86, 0.34, null, 38), R(2.2, -0.24, 0.84, 0.36, null, 38)], [L(0, 0.24, 0.84, 0.36, null, 38), L(1.1, 0.26, 0.86, 0.34, null, 38), L(2.2, 0.24, 0.84, 0.36, null, 38)]) } },
  // the arms open, the ball bursts, and the empty gown sinks down
  death: { dur: 1.7, hold: true, tracks: { 'root.p': sink([[0, 0, 0], [0.3, 0.16, -0.06, 'out'], [0.45, 0.16, -0.06], [1.3, -0.92, -0.04, 'in'], [1.7, -0.98, -0.02]]), 'root.s': turn([[0, 1, 1, 1], [0.45, 1, 1, 1], [1.3, 1.12, 0.74, 1.14, 'in'], [1.7, 1.18, 0.66, 1.2]]), hips: turn([[0, 0, 0, 0], [0.3, -14, 0, 0, 'out'], [1.3, 16, 20, 6]]), chest: turn([[0, 2, 0, 0], [0.3, -22, 0, 0, 'out'], [0.45, -22, 0, 0], [1.3, 40, 0, 0, 'in'], [1.7, 50, 0, 0]]), head: turn([[0, 10, 0, 0], [0.3, -30, 0, 0], [1.3, 30, 10, 0], [1.7, 40, 14, 0]]), ...arms(tw, [R(0), R(0.3, -0.62, 1.56, 0.2, 'out', -34), R(0.45, -0.64, 1.58, 0.16, null, -34), R(1.7, -0.5, 0.8, 0.4, null, 60)], [L(0), L(0.3, 0.62, 1.56, 0.2, 'out', -34), L(0.45, 0.64, 1.58, 0.16, null, -34), L(1.7, 0.5, 0.8, 0.4, null, 60)]) } },
}, { base: 'floater', alias: { run: 'walk', cast1: 'cast2', attack1: 'cast2', summon: 'cast_ground', roar: 'cast_ground' } });
