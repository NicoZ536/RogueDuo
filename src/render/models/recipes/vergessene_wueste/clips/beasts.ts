/** Clip sets of what crawls and digs: book beetle and dune breaker. */
import { osc } from '../../../../anim/clip';
import type { Key } from '../../../../anim/clip';
import { registerClipSet } from '../../../../anim/clipsets';
import { patch, sink, turn } from '../../versunkenes_reich/clips/kit';

const legs = (keys: [number, number, number][]): Record<string, Key[]> => {
  const out: Record<string, Key[]> = {};
  for (let i = 0; i < 3; i++) for (const s of ['L', 'R'] as const) out[`leg_${s}${i}_0`] = keys.map(([t, y, z]) => [t, 0, (s === 'L' ? 1 : -1) * y, (s === 'L' ? 1 : -1) * z, 'io']);
  return out;
};
/** Covers of the book: opening angle over time. */
const covers = (keys: [number, number, ('in' | 'out' | 'lin' | 'back')?][]): Record<string, Key[]> => ({ elytron_L: keys.map(([t, a, e]) => [t, 0, 0, a, e ?? 'io']), elytron_R: keys.map(([t, a, e]) => [t, 0, 0, -a, e ?? 'io']) });
const flap = (t0: number, t1: number, n: number, a: number, b: number): [number, number, 'lin'][] => Array.from({ length: n * 2 + 1 }, (_, i) => [t0 + ((t1 - t0) * i) / (n * 2), i % 2 === 0 ? a : b, 'lin'] as [number, number, 'lin']);

registerClipSet('vw_kaefer', {
  idle: patch('insectoid', 'idle', { body: osc(2.4, [0, 0, 0], [1.5, 0, 2]), ...covers([[0, 2], [1.3, 2], [1.42, 16, 'out'], [1.54, 2, 'in'], [1.62, 9, 'out'], [1.72, 2], [2.4, 2]]) }),
  walk: patch('insectoid', 'walk', { body: osc(0.6, [0, 0, 0], [0, 4, 5]), ...covers([[0, 3], [0.15, 7], [0.3, 3], [0.45, 7], [0.6, 3]]) }, { dur: 0.6, stride: 0.85 }),
  // snaps shut on whatever it bites
  attack1: { dur: 0.7, impact: 0.3, tracks: { 'body.p': sink([[0, 0, 0], [0.18, -0.03, -0.14, 'out'], [0.3, 0.05, 0.26, 'in'], [0.7, 0, 0]]), body: turn([[0, 0, 0, 0], [0.18, -20, 0, 0, 'out'], [0.3, 14, 0, 0, 'in'], [0.7, 0, 0, 0]]), ...covers([[0, 2], [0.2, 78, 'out'], [0.32, 0, 'in'], [0.7, 2]]), mandible_L: turn([[0, 0, 6, 0], [0.2, 0, 50, 0, 'out'], [0.31, 0, -10, 0, 'in'], [0.7, 0, 6, 0]]), mandible_R: turn([[0, 0, -6, 0], [0.2, 0, -50, 0, 'out'], [0.31, 0, 10, 0, 'in'], [0.7, 0, -6, 0]]) } },
  // the book flies open and beats its pages
  leap: { dur: 1.1, impact: 0.42, tracks: { 'root.p': sink([[0, 0, 0], [0.36, 0, 0], [0.6, 0.5, 0, 'out'], [0.84, 0, 0, 'in'], [1.1, 0, 0]]), 'body.p': sink([[0, 0, 0], [0.32, -0.12, -0.06, 'out'], [0.46, 0.06, 0.06, 'in'], [0.84, -0.1, 0, 'in'], [1.1, 0, 0]]), body: turn([[0, 0, 0, 0], [0.32, -10, 0, 0], [0.5, -30, 0, 0], [0.76, 26, 0, 0], [0.86, 0, 0, 0, 'in'], [1.1, 0, 0, 0]]), ...covers([[0, 2], [0.3, 4], [0.42, 128, 'out'], ...flap(0.48, 0.8, 3, 120, 62), [0.9, 0, 'in'], [1.1, 2]]), ...legs([[0, 0, 0], [0.32, 0, 24], [0.5, 14, -46], [0.8, -10, 16], [1.1, 0, 0]]) } },
  spawn: { dur: 0.9, impact: 0.55, tracks: { 'root.p': sink([[0, -0.6, 0], [0.4, -0.1, 0, 'out'], [0.56, 0.12, 0, 'out'], [0.7, 0, 0, 'in'], [0.9, 0, 0]]), body: turn([[0, -40, 0, 0], [0.4, -26, 20, 0], [0.7, 0, 0, 0], [0.9, 0, 0, 0]]), ...covers([[0, 0], [0.4, 0], [0.54, 90, 'out'], [0.7, 0, 'in'], [0.9, 2]]), ...legs([[0, 0, -40], [0.5, 0, -10], [0.7, 0, 12], [0.9, 0, 0]]) } },
  // falls on its back, open: an empty book
  death: { dur: 1.1, hold: true, tracks: { 'root.p': sink([[0, 0, 0], [0.24, 0.3, -0.06, 'out'], [0.5, 0.0, -0.1, 'in'], [1.1, 0.0, -0.1]]), body: turn([[0, 0, 0, 0], [0.24, 0, 0, 90, 'out'], [0.5, 0, 0, 178, 'in'], [1.1, 0, 0, 180]]), 'body.p': sink([[0, 0, 0], [0.5, -0.05, 0], [1.1, -0.07, 0]]), ...covers([[0, 0], [0.5, 40], [0.7, 14], [1.1, 14]]), ...legs([[0, 0, 0], [0.5, 0, 50], [0.8, 20, 74], [1.1, 0, 78]]) } },
}, { base: 'insectoid', alias: { run: 'walk', attack_heavy: 'leap', roar: 'attack1', cast1: 'attack1' } });

const slither: Record<string, Key[]> = { body: osc(1, [0, 0, 0], [0, 4, 3]), chest: osc(1, [0, 0, 0], [0, -6, 0], 0.1), hips: osc(1, [0, 0, 0], [0, 7, 0], 0.2), neck: osc(1, [4, 0, 0], [0, 6, 0], 0.4) };
const LEG = ['leg_FL', 'leg_FR', 'leg_BL', 'leg_BR'] as const;
/** All four legs folded against the body (side = roll) or dug in. */
const dig = (keys: [number, number, number][]): Record<string, Key[]> => {
  const out: Record<string, Key[]> = {};
  for (const l of LEG) {
    const s = l[5] === 'L' ? 1 : -1;
    out[l + '_0'] = keys.map(([t, a, b]) => [t, l[4] === 'F' ? -a : a, 0, s * b, 'io']);
  }
  return out;
};
registerClipSet('vw_brecher', {
  idle: { dur: 3.6, loop: true, tracks: { 'body.p': osc(3.6, [0, 0, 0], [0, 0.012, 0]), body: osc(3.6, [0, 0, 0], [0.6, 0, 1]), neck: turn([[0, 8, 0, 0], [1.6, 8, 0, 0], [2.0, 14, 16, 0], [2.4, 14, -14, 0], [2.9, 8, 0, 0], [3.6, 8, 0, 0]]), tail_0: osc(3.6, [0, 0, 0], [2, 10, 0]), tail_1: osc(3.6, [0, 0, 0], [3, 12, 0], 0.3), tail_2: osc(3.6, [-6, 0, 0], [6, 12, 0], 0.6) } },
  walk: patch('quadruped', 'walk', slither),
  run: patch('quadruped', 'walk', { ...slither, neck: osc(1, [12, 0, 0], [2, 6, 0]) }, { stride: 1.9 }),
  // down and up again: the plough goes first, the shovel last; long enough for the whole attack
  burrow: {
    dur: 2.4, impact: 1.5,
    tracks: {
      'root.p': sink([[0, 0, 0], [0.28, 0.14, -0.1, 'out'], [0.62, -1.2, 0.5, 'in'], [1.36, -1.5, -0.4], [1.5, 0.5, 0.2, 'in'], [1.72, 0.26, 0.2, 'out'], [1.9, 0, 0.1, 'in'], [2.4, 0, 0]]),
      body: turn([[0, 0, 0, 0], [0.28, -16, 0, 0, 'out'], [0.62, 62, 0, 0, 'in'], [1.36, -70, 0, 0], [1.5, -52, 0, 0], [1.72, -24, 0, 0], [1.9, 6, 0, 0, 'in'], [2.4, 0, 0, 0]]),
      neck: turn([[0, 8, 0, 0], [0.28, -24, 0, 0], [0.62, 20, 0, 0], [1.36, -20, 0, 0], [1.9, 16, 0, 0], [2.4, 8, 0, 0]]),
      hips: turn([[0, 0, 0, 0], [0.62, -30, 0, 0], [1.36, 24, 0, 0], [1.9, 0, 0, 0]]), tail_0: turn([[0, 0, 0, 0], [0.62, -34, 0, 0], [1.4, 30, 0, 0], [2.0, -10, 0, 0], [2.4, 0, 0, 0]]), tail_1: turn([[0, 0, 0, 0], [0.62, -34, 0, 0], [1.4, 30, 0, 0], [2.4, 0, 0, 0]]),
      ...dig([[0, 0, 0], [0.28, -20, 10], [0.62, 60, 20], [1.36, -30, 30], [1.5, -50, 40], [1.9, 14, 10], [2.4, 0, 0]]),
    },
  },
  // tail sweep: the whole body follows the shovel
  spin: { dur: 1.2, impact: 0.45, tracks: { root: [[0, 0, 0, 0], [0.32, 0, -50, 0, 'out'], [0.45, 0, 90, 0, 'in'], [0.62, 0, 260, 0, 'lin'], [0.8, 0, 360, 0, 'out'], [1.2, 0, 360, 0]], 'body.p': sink([[0, 0, 0], [0.32, -0.08, 0], [0.8, -0.05, 0], [1.2, 0, 0]]), hips: turn([[0, 0, 0, 0], [0.32, 0, 24, 0], [0.5, 0, -30, 0], [0.9, 0, 16, 0], [1.2, 0, 0, 0]]), tail_0: turn([[0, 0, 0, 0], [0.32, 0, 40, 0], [0.5, 0, -44, 0], [0.9, 0, 30, 0], [1.2, 0, 0, 0]]), tail_1: turn([[0, 0, 0, 0], [0.32, 0, 40, 0], [0.5, 0, -44, 0], [0.9, 0, 30, 0], [1.2, 0, 0, 0]]) } },
  // rears and drops the plough: a wave of sand
  attack_heavy: { dur: 1.5, impact: 0.7, tracks: { 'body.p': sink([[0, 0, 0], [0.55, 0.26, -0.2, 'out'], [0.7, -0.12, 0.2, 'in'], [1.0, -0.1, 0.18], [1.5, 0, 0]]), body: turn([[0, 0, 0, 0], [0.55, -36, 0, 0, 'out'], [0.7, 12, 0, 0, 'in'], [1.0, 10, 0, 0], [1.5, 0, 0, 0]]), neck: turn([[0, 8, 0, 0], [0.55, -26, 0, 0], [0.7, 26, 0, 0, 'in'], [0.86, -14, 0, 0, 'out'], [1.5, 8, 0, 0]]), hips: turn([[0, 0, 0, 0], [0.55, 26, 0, 0], [0.7, 0, 0, 0]]), leg_FL_0: turn([[0, 0, 0, 0], [0.55, -50, 0, 16], [0.7, 14, 0, 6, 'in'], [1.5, 0, 0, 0]]), leg_FR_0: turn([[0, 0, 0, 0], [0.55, -50, 0, -16], [0.7, 14, 0, -6, 'in'], [1.5, 0, 0, 0]]) } },
  // on its side, pale belly out, legs treading the air
  stunned: { dur: 1.8, loop: true, tracks: { 'root.p': sink([[0, 0.02, 0]]), body: osc(1.8, [0, 0, 98], [0, 3, 6]), 'body.p': turn([[0, 0.1, -0.02, 0]]), neck: osc(1.8, [-10, 14, 0], [8, 10, 0]), tail_0: osc(0.9, [0, 0, 0], [0, 18, 0]), tail_1: osc(0.9, [0, 0, 0], [0, 22, 0], 0.2), ...Object.fromEntries(LEG.map((l, i) => [l + '_0', osc(0.6, [0, 0, l[5] === 'L' ? 26 : -26], [28, 0, 0], i * 0.22)])) } },
  spawn: { dur: 1.2, impact: 0.7, tracks: { 'root.p': sink([[0, -1.4, -0.3], [0.7, 0.3, 0.1, 'out'], [0.92, 0, 0, 'in'], [1.2, 0, 0]]), body: turn([[0, -60, 0, 0], [0.7, -26, 0, 0], [0.92, 5, 0, 0], [1.2, 0, 0, 0]]) } },
  death: { dur: 1.7, hold: true, tracks: { 'body.p': sink([[0, 0, 0], [0.3, 0.16, 0, 'out'], [0.8, -0.18, 0, 'in'], [1.7, -0.22, 0]]), body: turn([[0, 0, 0, 0], [0.3, -20, 0, -10, 'out'], [0.8, 4, 0, 16, 'in'], [1.7, 4, 0, 20]]), neck: turn([[0, 8, 0, 0], [0.3, -30, 0, 0], [0.8, 26, 10, 0, 'in'], [1.7, 30, 14, 0]]), tail_0: turn([[0, 0, 0, 0], [0.8, 0, 26, 0], [1.7, -6, 30, 0]]), tail_1: turn([[0, 0, 0, 0], [0.8, 0, 30, 0], [1.7, -6, 34, 0]]), ...dig([[0, 0, 0], [0.8, 34, 44], [1.7, 40, 52]]) } },
}, { base: 'quadruped', alias: { attack1: 'attack_heavy', leap: 'attack_heavy', roar: 'attack_heavy', cast1: 'attack_heavy' } });
