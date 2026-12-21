/**
 * Clip set 'floater' — hovering casters. Inherits every arm / torso action from 'humanoid'.
 */
import './humanoid';
import type { ClipSrc } from '../clip';
import { osc, retime } from '../clip';
import { registerClipSet } from '../clipsets';
import { sinkBurrow } from './shared';

// ═════════════════════════════════════════════════════════════════════════════════════════════════════════
// floater — humanoid upper body (hips chest neck head arms) + tail_0..2 (trailing cloth, spring simulated).
// Inherits every arm / torso action from 'humanoid'; only body motion differs. Hover comes from recipe hints.
// ═════════════════════════════════════════════════════════════════════════════════════════════════════════

const fIdle: ClipSrc = {
  dur: 4,
  loop: true,
  tracks: {
    hips: osc(4, [4, 0, 0], [0, 5, 2]),
    chest: osc(4, [8, 0, 0], [2, -4, 0], 0.1),
    head: [[0, 4, 0, 0], [1.4, 0, 10, 4], [2.8, 6, -9, -4], [4, 4, 0, 0]],
    upperarm_L: osc(4, [-20, 0, 26], [4, 0, 5], 0),
    upperarm_R: osc(4, [-20, 0, -26], [4, 0, -5], 0.3),
    forearm_L: osc(4, [-50, 0, 0], [8, 0, 0], 0.2),
    forearm_R: osc(4, [-50, 0, 0], [8, 0, 0], 0.5),
    hand_L: osc(4, [20, 0, 0], [10, 0, 0], 0.4),
    hand_R: osc(4, [20, 0, 0], [10, 0, 0], 0.7),
    tail_0: osc(4, [4, 0, 0], [3, 0, 4], 0),
    tail_1: osc(4, [6, 0, 0], [4, 0, 6], 0.2),
    tail_2: osc(4, [8, 0, 0], [5, 0, 8], 0.4),
  },
};

const fGlide: ClipSrc = {
  dur: 1.6,
  loop: true,
  stride: 3,
  tracks: {
    hips: osc(1.6, [10, 0, 0], [2, 0, 3]),
    chest: osc(1.6, [8, 0, 0], [2, 3, 0], 0.2),
    head: [[0, -12, 0, 0]],
    upperarm_L: osc(1.6, [26, 0, 30], [5, 0, 4], 0),
    upperarm_R: osc(1.6, [26, 0, -30], [5, 0, -4], 0.5),
    forearm_L: [[0, -30, 0, 0]],
    forearm_R: [[0, -30, 0, 0]],
    tail_0: osc(1.6, [14, 0, 0], [4, 0, 3]),
    tail_1: osc(1.6, [16, 0, 0], [5, 0, 5], 0.25),
    tail_2: osc(1.6, [18, 0, 0], [6, 0, 7], 0.5),
  },
};

const fDeath: ClipSrc = {
  dur: 1.1,
  hold: true,
  tracks: {
    'root.p': [[0, 0, 0, 0], [0.2, 0, 0.12, -0.06, 'out'], [0.9, 0, -0.62, -0.1, 'in'], [1.1, 0, -0.6, -0.1]],
    'root.s': [[0, 1, 1, 1], [0.9, 1.12, 0.62, 1.12, 'in'], [1.1, 1.15, 0.55, 1.15]],
    hips: [[0, 4, 0, 0], [0.2, -16, 0, 0, 'out'], [0.9, 30, 0, 10, 'in']],
    chest: [[0, 8, 0, 0], [0.2, -24, 0, 0, 'out'], [0.9, 40, 0, 0, 'in']],
    head: [[0, 4, 0, 0], [0.2, -30, 0, 0, 'out'], [0.9, 40, 12, 0, 'in']],
    upperarm_L: [[0, -20, 0, 26], [0.2, -60, 0, 80, 'out'], [0.9, 10, 0, 30, 'in']],
    upperarm_R: [[0, -20, 0, -26], [0.2, -60, 0, -80, 'out'], [0.9, 10, 0, -30, 'in']],
    forearm_L: [[0, -50, 0, 0], [0.9, -10, 0, 0]],
    forearm_R: [[0, -50, 0, 0], [0.9, -10, 0, 0]],
    tail_0: [[0, 4, 0, 0], [0.9, 40, 0, 0]],
    tail_1: [[0, 6, 0, 0], [0.9, 50, 0, 0]],
  },
};

const fSpawn: ClipSrc = {
  dur: 0.8,
  impact: 0.5,
  tracks: {
    'root.p': [[0, 0, -1.0, 0], [0.5, 0, 0.1, 0, 'out'], [0.8, 0, 0, 0]],
    'root.s': [[0, 0.7, 0.4, 0.7], [0.5, 0.96, 1.1, 0.96, 'out'], [0.8, 1, 1, 1]],
    chest: [[0, 30, 0, 0], [0.5, -10, 0, 0, 'out'], [0.8, 8, 0, 0]],
    upperarm_L: [[0, -10, 0, 10], [0.5, -40, 0, 70, 'out'], [0.8, -20, 0, 26]],
    upperarm_R: [[0, -10, 0, -10], [0.5, -40, 0, -70, 'out'], [0.8, -20, 0, -26]],
  },
};

const fStunned: ClipSrc = {
  dur: 1.8,
  loop: true,
  tracks: {
    'root.p': osc(1.8, [0, -0.14, 0], [0, 0.03, 0]),
    hips: osc(1.8, [10, 0, 0], [0, 0, 7]),
    chest: osc(1.8, [26, 0, 0], [0, 5, 6], 0.2),
    head: osc(1.8, [36, 0, 0], [0, 8, 10], 0.35),
    upperarm_L: [[0, -6, 0, 10]],
    upperarm_R: [[0, -6, 0, -10]],
    forearm_L: [[0, -10, 0, 0]],
    forearm_R: [[0, -10, 0, 0]],
  },
};

const fDash: ClipSrc = {
  dur: 0.36,
  impact: 0.08,
  tracks: {
    hips: [[0, 4, 0, 0], [0.08, 46, 0, 0, 'out'], [0.26, 46, 0, 0], [0.36, 4, 0, 0]],
    chest: [[0, 8, 0, 0], [0.08, 16, 0, 0], [0.36, 8, 0, 0]],
    head: [[0, 4, 0, 0], [0.08, -44, 0, 0, 'out'], [0.26, -44, 0, 0], [0.36, 4, 0, 0]],
    upperarm_L: [[0, -20, 0, 26], [0.08, 70, 0, 20, 'out'], [0.26, 70, 0, 20], [0.36, -20, 0, 26]],
    upperarm_R: [[0, -20, 0, -26], [0.08, 70, 0, -20, 'out'], [0.26, 70, 0, -20], [0.36, -20, 0, -26]],
    'root.s': [[0, 1, 1, 1], [0.08, 0.9, 0.9, 1.25, 'out'], [0.26, 0.9, 0.9, 1.25], [0.36, 1, 1, 1]],
  },
};

registerClipSet(
  'floater',
  {
    idle: fIdle,
    walk: fGlide,
    run: retime(fGlide, 0.7, { stride: 3.6 }),
    death: fDeath,
    spawn: fSpawn,
    stunned: fStunned,
    dash: fDash,
    burrow: sinkBurrow(2.2),
    downed: fStunned,
    defeat: fDeath,
  },
  { base: 'humanoid', alias: { leap: 'cast_ground', revive: 'spawn' } },
);
