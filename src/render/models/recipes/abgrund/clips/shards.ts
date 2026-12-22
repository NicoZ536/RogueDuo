/** Clip sets of the things without a body: splinter beetle, seed, tear, tuned crystal. */
import { osc } from '../../../../anim/clip';
import { registerClipSet } from '../../../../anim/clipsets';
import { patch, sink, turn } from '../../versunkenes_reich/clips/kit';
import { shake, type K, type Tracks } from './kit';

const legs = (keys: [number, number, number][]): Tracks => {
  const out: Tracks = {};
  for (let i = 0; i < 3; i++) for (const s of ['L', 'R'] as const) out[`leg_${s}${i}_0`] = keys.map(([t, y, z]) => [t, 0, (s === 'L' ? 1 : -1) * y, (s === 'L' ? 1 : -1) * z, 'io']);
  return out;
};
/** The two halves: opening angle over time; they part at the back, the light shows. */
const halves = (keys: K[]): Tracks => ({ elytron_L: keys.map(([t, a, e]) => [t, 0, a * 0.5, a, e ?? 'io']), elytron_R: keys.map(([t, a, e]) => [t, 0, -a * 0.5, -a, e ?? 'io']) });

registerClipSet('ab_splitterling', {
  idle: patch('insectoid', 'idle', { body: osc(2.2, [0, 0, 0], [2, 0, 1.5]), ...halves([[0, 3], [1.1, 10], [2.2, 3]]), abdomen: osc(2.2, [0, 0, 0], [5, 8, 0], 0.2), head: turn([[0, 4, 0, 0], [0.8, 4, 0, 0], [0.9, 4, 26, 0, 'out'], [1.4, 4, 26, 0], [1.5, 4, -20, 0, 'out'], [1.9, 4, -20, 0], [2.2, 4, 0, 0]]) }, { dur: 2.2 }),
  walk: patch('insectoid', 'walk', { body: osc(0.5, [4, 0, 0], [0, 5, 4]), ...halves([[0, 2], [0.25, 6], [0.5, 2]]), abdomen: osc(0.5, [6, 0, 0], [0, -10, 0]) }, { dur: 0.5, stride: 0.95 }),
  // one stab with the whole arrowhead
  attack1: { dur: 0.75, impact: 0.34, tracks: { 'body.p': sink([[0, 0, 0], [0.22, 0.02, -0.2, 'out'], [0.34, 0.05, 0.36, 'in'], [0.5, 0.02, 0.24], [0.75, 0, 0]]), body: turn([[0, 0, 0, 0], [0.22, -26, 0, 0, 'out'], [0.34, 16, 0, 0, 'in'], [0.75, 0, 0, 0]]), ...halves([[0, 3], [0.22, 24, 'out'], [0.34, 0, 'in'], [0.75, 3]]), abdomen: turn([[0, 0, 0, 0], [0.22, 24, 0, 0], [0.34, -18, 0, 0, 'in'], [0.75, 0, 0, 0]]), ...legs([[0, 0, 0], [0.22, -10, -8], [0.34, 24, 10], [0.75, 0, 0]]) } },
  // aims with the spike, flies like a bolt, sticks for a moment
  leap: { dur: 1.2, impact: 0.45, tracks: { 'root.p': sink([[0, 0, 0], [0.4, 0, 0], [0.62, 0.55, 0, 'out'], [0.86, 0, 0, 'in'], [1.2, 0, 0]]), 'body.p': sink([[0, 0, 0], [0.38, -0.16, -0.12, 'out'], [0.5, 0.06, 0.1, 'in'], [0.86, -0.12, 0.1, 'in'], [1.2, 0, 0]]), body: turn([[0, 0, 0, 0], [0.38, -22, 0, 0], [0.55, -34, 0, 0], [0.8, 42, 0, 0], [0.9, 34, 0, 0, 'in'], [1.04, 34, 0, 0], [1.2, 0, 0, 0]]), ...halves([[0, 3], [0.36, 20], [0.5, -2, 'in'], [0.86, -2], [0.95, 30, 'out'], [1.2, 3]]), abdomen: turn([[0, 0, 0, 0], [0.38, 34, 0, 0], [0.55, -24, 0, 0], [1.2, 0, 0, 0]]), ...legs([[0, 0, 0], [0.38, -14, 20], [0.55, 40, -50], [0.8, 40, -40], [0.92, -6, 22], [1.2, 0, 0]]) } },
  hit: { dur: 0.35, impact: 0.05, tracks: { body: turn([[0, 0, 0, 0], [0.07, -14, 8, 8, 'out'], [0.35, 0, 0, 0]]), ...halves([[0, 3], [0.07, 26, 'out'], [0.35, 3]]) } },
  // assembled out of two halves that fly together
  spawn: { dur: 0.9, impact: 0.5, tracks: { 'root.p': sink([[0, 0.9, 0], [0.5, 0.06, 0, 'in'], [0.62, 0, 0], [0.9, 0, 0]]), 'elytron_L.p': turn([[0, 0.7, 0.3, 0.2], [0.42, 0.1, 0.02, 0, 'in'], [0.5, 0, 0, 0], [0.9, 0, 0, 0]]), 'elytron_R.p': turn([[0, -0.7, 0.1, -0.3], [0.42, -0.1, 0.02, 0, 'in'], [0.5, 0, 0, 0], [0.9, 0, 0, 0]]), elytron_L: turn([[0, 80, 60, 90], [0.5, 0, 0, 0, 'in'], [0.9, 0, 0, 3]]), elytron_R: turn([[0, -60, 80, -90], [0.5, 0, 0, 0, 'in'], [0.9, 0, 0, -3]]), body: turn([[0, 60, 0, 0], [0.5, 8, 0, 0], [0.9, 0, 0, 0]]), ...legs([[0, 0, -60], [0.45, 0, -40], [0.6, 0, 16], [0.9, 0, 0]]) } },
  // breaks along the crack: the halves fall apart, the light goes out between them
  death: { dur: 1.2, hold: true, tracks: { 'body.p': sink([[0, 0, 0], [0.16, 0.12, 0, 'out'], [0.45, -0.24, 0, 'in'], [1.2, -0.26, 0]]), 'elytron_L.p': turn([[0, 0, 0, 0], [0.16, 0.08, 0.08, 0, 'out'], [0.45, 0.42, -0.1, 0.1, 'in'], [1.2, 0.48, -0.12, 0.12]]), 'elytron_R.p': turn([[0, 0, 0, 0], [0.16, -0.08, 0.08, 0, 'out'], [0.42, -0.38, -0.1, -0.14, 'in'], [1.2, -0.42, -0.12, -0.16]]), elytron_L: turn([[0, 0, 0, 3], [0.16, 0, 14, 30, 'out'], [0.45, 0, 34, -86, 'in'], [0.56, 0, 36, -76], [1.2, 0, 40, -82]]), elytron_R: turn([[0, 0, 0, -3], [0.16, 0, -8, -30, 'out'], [0.42, 0, -20, 86, 'in'], [0.54, 0, -22, 74], [1.2, 0, -26, 80]]), abdomen: turn([[0, 0, 0, 0], [0.45, -50, 24, 0, 'in'], [1.2, -58, 30, 0]]), head: turn([[0, 0, 0, 0], [0.45, 30, -20, 0], [1.2, 34, -24, 0]]), ...legs([[0, 0, 0], [0.16, 0, 34], [0.45, 20, -24], [1.2, 26, -30]]) } },
}, { base: 'insectoid', alias: { run: 'walk', attack2: 'attack1', attack_heavy: 'leap', roar: 'attack1' } });

// ── seed ───────────────────────────────────────────────────────────────────────────────────────────────────
/** All eight blades: `o` degrees outwards, `d` metres away from the axis. */
const petals = (keys: [number, number, number, ('in' | 'out' | 'lin')?][]): Tracks => {
  const out: Tracks = {};
  for (let i = 0; i < 4; i++) {
    const sx = i % 2 === 0 ? 1 : -1;
    const sz = i < 2 ? 1 : -1;
    out[`lobe_${i}`] = keys.map(([t, o, , e]) => [t, sz * o * 0.7, 0, -sx * o * 0.7, e ?? 'io']);
    out[`lobe_${i}.p`] = keys.map(([t, , d, e]) => [t, sx * d * 0.7, 0, sz * d * 0.7, e ?? 'io']);
  }
  return out;
};
const still = turn([[0, 0, 0, 0]]);
registerClipSet('ab_keim', {
  idle: { dur: 3, loop: true, tracks: { root: still, body: osc(3, [6, 0, 0], [3, 0, 3]), 'core.s': osc(3, [1, 1, 1], [0.12, 0.12, 0.12]), ...petals([[0, 16, 0.02], [1.5, 26, 0.07], [3, 16, 0.02]]) } },
  walk: { dur: 1.6, loop: true, tracks: { root: still, body: osc(1.6, [16, 0, 0], [2, 0, 6]), 'core.s': osc(1.6, [1, 1, 1], [0.1, 0.1, 0.1]), ...petals([[0, 12, 0.02], [0.8, 20, 0.05], [1.6, 12, 0.02]]) } },
  // opens wide — that is the warning — and folds into itself; what remains is a point
  special1: { dur: 1.7, impact: 1.1, tracks: { root: [[0, 0, 0, 0, 'io'], [0.7, 0, 40, 0, 'io'], [1.1, 0, -340, 0, 'in'], [1.7, 0, -360, 0, 'out']], body: turn([[0, 6, 0, 0], [0.7, 0, 0, 0], [1.7, 6, 0, 0]]), 'body.s': turn([[0, 1, 1, 1], [0.7, 1.1, 0.94, 1.1], [1.02, 0.94, 1.12, 0.94, 'in'], [1.1, 0.16, 0.24, 0.16, 'in'], [1.16, 1.5, 1.2, 1.5, 'out'], [1.4, 0.9, 1, 0.9], [1.7, 1, 1, 1]]), 'core.s': turn([[0, 1, 1, 1], [0.7, 1.9, 1.7, 1.9], [1.0, 2.2, 2, 2.2], [1.1, 0.5, 0.5, 0.5, 'in'], [1.7, 1, 1, 1]]), ...petals([[0, 18, 0.03], [0.7, 66, 0.2, 'out'], [0.92, 72, 0.23], [1.08, -14, -0.1, 'in'], [1.18, 60, 0.2, 'out'], [1.7, 18, 0.03]]) } },
  attack1: { dur: 0.9, impact: 0.45, tracks: { 'body.p': sink([[0, 0, 0], [0.3, 0.05, -0.14], [0.45, 0, 0.3, 'in'], [0.9, 0, 0]]), body: turn([[0, 6, 0, 0], [0.3, -20, 0, 0], [0.45, 50, 0, 0, 'in'], [0.9, 6, 0, 0]]), ...petals([[0, 18, 0.03], [0.3, 40, 0.1], [0.45, -4, -0.04, 'in'], [0.9, 18, 0.03]]) } },
  hit: { dur: 0.35, impact: 0.05, tracks: { body: turn([[0, 6, 0, 0], [0.08, -16, 0, 12, 'out'], [0.35, 6, 0, 0]]), ...petals([[0, 18, 0.03], [0.08, 38, 0.08, 'out'], [0.35, 18, 0.03]]) } },
  stunned: { dur: 1.8, loop: true, tracks: { 'body.p': sink([[0, -0.5, 0]]), body: osc(1.8, [34, 0, 14], [4, 0, 6]), 'core.s': osc(1.8, [0.7, 0.7, 0.7], [0.08, 0.08, 0.08]), ...petals([[0, 48, 0.1], [0.9, 54, 0.12], [1.8, 48, 0.1]]) } },
  spawn: { dur: 1, impact: 0.6, tracks: { root: [[0, 0, 300, 0, 'io'], [0.7, 0, 0, 0, 'out'], [1, 0, 0, 0]], 'body.s': turn([[0, 0.05, 0.05, 0.05], [0.6, 1.2, 1.2, 1.2, 'in'], [0.8, 0.96, 0.96, 0.96], [1, 1, 1, 1]]), ...petals([[0, -14, -0.1], [0.5, -10, -0.08], [0.66, 50, 0.16, 'out'], [1, 18, 0.03]]) } },
  death: { dur: 1.3, hold: true, tracks: { 'body.p': sink([[0, 0, 0], [0.2, 0.14, 0, 'out'], [0.62, -0.86, 0, 'in'], [0.74, -0.8, 0], [1.3, -0.88, 0]]), body: turn([[0, 6, 0, 0], [0.62, 70, 30, 0], [1.3, 88, 34, 0]]), 'core.s': turn([[0, 1, 1, 1], [0.2, 1.6, 1.6, 1.6, 'out'], [0.6, 0.1, 0.1, 0.1, 'in'], [1.3, 0.05, 0.05, 0.05]]), ...petals([[0, 18, 0.03], [0.2, 60, 0.2, 'out'], [0.62, 78, 0.3], [1.3, 84, 0.34]]) } },
}, { base: 'blob', alias: { run: 'walk', attack2: 'attack1', cast1: 'special1', roar: 'special1' } });

// ── tear ───────────────────────────────────────────────────────────────────────────────────────────────────
/** How far the wound is open: 1 = as built, 0 = a line. */
const open = (keys: K[]): Tracks => ({ 'core.s': turn(keys.map(([t, k, e]) => [t, Math.max(0.03, k), 1, 1, e])), 'lobe_0.p': turn(keys.map(([t, k, e]) => [t, (k - 1) * 0.42, 0, 0, e])), 'lobe_1.p': turn(keys.map(([t, k, e]) => [t, (1 - k) * 0.42, 0, 0, e])), lobe_0: turn(keys.map(([t, k, e]) => [t, 0, (k - 1) * -16, (k - 1) * -5, e])), lobe_1: turn(keys.map(([t, k, e]) => [t, 0, (k - 1) * 16, (k - 1) * 5, e])) });
registerClipSet('ab_riss', {
  idle: { dur: 3.4, loop: true, tracks: { root: still, body: osc(3.4, [0, 0, 0], [0, 2, 1]), ...open([[0, 0.92], [0.9, 1.04], [1.7, 0.94], [2.5, 1.08], [3.4, 0.92]]) } },
  walk: { dur: 3.4, loop: true, tracks: { root: still, body: osc(3.4, [0, 0, 0], [0, 2, 1]), ...open([[0, 0.92], [1.7, 1.06], [3.4, 0.92]]) } },
  // gulps shut and is forced open from behind
  special1: { dur: 1.5, impact: 0.8, tracks: { 'body.s': turn([[0, 1, 1, 1], [0.6, 0.96, 0.94, 0.96], [0.8, 1.06, 1.08, 1.06, 'in'], [1.5, 1, 1, 1]]), body: turn([[0, 0, 0, 0], [0.6, -5, 0, 0], [0.8, 8, 0, 0, 'in'], [1.5, 0, 0, 0]]), ...open([[0, 0.95], [0.55, 0.35], [0.7, 0.3], [0.82, 1.5, 'in'], [1.1, 1.35], [1.5, 0.95]]) } },
  hit: { dur: 0.4, impact: 0.05, tracks: { ...open([[0, 0.95], [0.07, 0.6, 'out'], [0.2, 1.12], [0.4, 0.95]]), body: turn([[0, 0, 0, 0], [0.07, -4, 5, 0, 'out'], [0.4, 0, 0, 0]]) } },
  stunned: { dur: 1.6, loop: true, tracks: { root: still, ...open([[0, 0.3], [0.8, 0.38], [1.6, 0.3]]), body: osc(1.6, [0, 0, 0], [0, 0, 2]) } },
  // a line drawn upwards, then the lips part
  spawn: { dur: 1.3, impact: 0.8, tracks: { 'root.s': turn([[0, 1, 0.02, 1], [0.5, 1, 1.05, 1, 'out'], [1.3, 1, 1, 1]]), ...open([[0, 0], [0.55, 0.02], [0.85, 1.4, 'in'], [1.05, 0.85], [1.3, 0.95]]) } },
  // zips shut from below and drops as two dead halves
  death: { dur: 1.5, hold: true, tracks: { 'core.s': turn([[0, 0.95, 1, 1], [0.15, 1.5, 1, 1, 'out'], [0.45, 0.02, 1, 1, 'in'], [1.5, 0.02, 0.02, 1]]), 'lobe_0.p': turn([[0, 0, 0, 0], [0.15, 0.2, 0, 0, 'out'], [0.45, -0.42, 0, 0, 'in'], [0.6, -0.36, 0, 0], [1.05, 0.1, -0.1, 0, 'in'], [1.5, 0.1, -0.12, 0]]), 'lobe_1.p': turn([[0, 0, 0, 0], [0.15, -0.2, 0, 0, 'out'], [0.45, 0.42, 0, 0, 'in'], [0.6, 0.36, 0, 0], [1.1, -0.1, -0.1, 0, 'in'], [1.5, -0.1, -0.12, 0]]), lobe_0: turn([[0, 0, 0, 0], [0.6, 0, 0, 0], [1.05, 20, 0, -84, 'in'], [1.16, 20, 0, -76], [1.5, 20, 0, -82]]), lobe_1: turn([[0, 0, 0, 0], [0.62, 0, 0, 0], [1.1, -14, 0, 84, 'in'], [1.22, -14, 0, 76], [1.5, -14, 0, 82]]) } },
}, { base: 'blob', alias: { run: 'walk', cast1: 'special1', attack1: 'special1', summon: 'special1', roar: 'special1' } });

// ── tuned crystal: stands, and trembles when it is sung to ─────────────────────────────────────────────────
registerClipSet('ab_resonanz', {
  idle: { dur: 4, loop: true, tracks: { root: still, body: still, 'body.s': osc(4, [1, 1, 1], [0.008, 0.012, 0.008]) } },
  walk: { dur: 4, loop: true, tracks: { root: still, body: still } },
  hit: { dur: 0.6, impact: 0.05, tracks: { body: turn([[0, 0, 0, 0], ...shake(0.03, 0.45, 7, [0, 0, 0], [0, 0, 2.6]), [0.6, 0, 0, 0]]), 'body.s': turn([[0, 1, 1, 1], [0.08, 1.05, 1.03, 1.05, 'out'], [0.6, 1, 1, 1]]) } },
  special1: { dur: 1.2, impact: 0.4, tracks: { body: turn([[0, 0, 0, 0], ...shake(0.1, 0.9, 11, [0, 0, 0], [0, 0, 2]), [1.2, 0, 0, 0]]), 'body.s': turn([[0, 1, 1, 1], [0.4, 1.12, 1.08, 1.12, 'out'], [1.2, 1, 1, 1]]) } },
  spawn: { dur: 1.2, impact: 0.8, tracks: { 'root.p': sink([[0, -2.6, 0], [0.8, 0.08, 0, 'out'], [1.2, 0, 0]]) } },
  death: { dur: 1.4, hold: true, tracks: { body: turn([[0, 0, 0, 0], ...shake(0.05, 0.4, 6, [0, 0, 0], [0, 0, 3]), [0.8, 16, 0, 40, 'in'], [0.92, 14, 0, 34], [1.4, 16, 0, 38]]), 'body.p': turn([[0, 0, 0, 0], [0.4, 0, 0, 0], [0.8, -0.1, -0.3, 0.05, 'in'], [1.4, -0.1, -0.32, 0.05]]) } },
}, { base: 'blob', alias: { run: 'walk', attack1: 'special1', cast1: 'special1', roar: 'special1' } });
