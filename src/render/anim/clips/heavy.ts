/**
 * Clip sets 'heavy' (hunched, long arms, slow and weighty) and 'construct' (stiff, stepped motion).
 * Both inherit every clip they do not override from 'humanoid'.
 */
import type { ClipSrc } from '../clip';
import { osc, retime } from '../clip';
import { registerClipSet } from '../clipsets';
import { attackHeavy, roar } from './humanoid';

const heavyIdle: ClipSrc = {
  dur: 4.6,
  loop: true,
  tracks: {
    'hips.p': osc(4.6, [0, -0.05, 0], [0, 0.016, 0]),
    hips: [[0, 6, 0, 0]],
    spine: osc(4.6, [10, 0, 0], [1.5, 2, 0]),
    chest: osc(4.6, [12, 0, 0], [2, -3, 0], 0.1),
    head: [[0, -14, 0, 0], [1.6, -12, 8, 0], [3.2, -15, -7, 0], [4.6, -14, 0, 0]],
    upperarm_L: osc(4.6, [-14, 0, 16], [2, 0, 2]),
    upperarm_R: osc(4.6, [-14, 0, -16], [2, 0, -2]),
    forearm_L: [[0, -26, 0, 0]],
    forearm_R: [[0, -26, 0, 0]],
    thigh_L: [[0, -16, 0, 10]],
    thigh_R: [[0, -12, 0, -10]],
    shin_L: [[0, 28, 0, 0]],
    shin_R: [[0, 24, 0, 0]],
    foot_L: [[0, -12, -10, -8]],
    foot_R: [[0, -12, 10, 8]],
  },
};

const heavyWalk: ClipSrc = {
  dur: 1,
  loop: true,
  stride: 1.9,
  tracks: {
    'hips.p': [[0, 0, -0.07, 0, 'lin'], [0.25, 0, 0.0, 0], [0.5, 0, -0.07, 0], [0.75, 0, 0.0, 0], [1, 0, -0.07, 0]],
    hips: osc(1, [8, 0, 0], [0, -10, 5], 0),
    spine: [[0, 10, 0, 0]],
    chest: osc(1, [12, 0, 0], [0, 12, -4], 0),
    head: osc(1, [-16, 0, 0], [0, -5, 2], 0),
    thigh_L: osc(1, [-12, 0, 8], [-26, 0, 0], 0),
    thigh_R: osc(1, [-12, 0, -8], [-26, 0, 0], 0.5),
    shin_L: [[0, 22, 0, 0, 'lin'], [0.15, 16, 0, 0], [0.5, 30, 0, 0], [0.72, 66, 0, 0], [0.9, 34, 0, 0], [1, 22, 0, 0]],
    shin_R: [[0, 30, 0, 0, 'lin'], [0.22, 66, 0, 0], [0.4, 34, 0, 0], [0.5, 22, 0, 0], [0.65, 16, 0, 0], [1, 30, 0, 0]],
    upperarm_L: osc(1, [-10, 0, 16], [20, 0, 0], 0),
    upperarm_R: osc(1, [-10, 0, -16], [20, 0, 0], 0.5),
    forearm_L: osc(1, [-28, 0, 0], [8, 0, 0], 0),
    forearm_R: osc(1, [-28, 0, 0], [8, 0, 0], 0.5),
  },
};

registerClipSet(
  'heavy',
  {
    idle: heavyIdle,
    walk: heavyWalk,
    run: retime(heavyWalk, 1, { stride: 2.6 }),
    attack_heavy: retime(attackHeavy, 1.2),
    roar: retime(roar, 1.25),
  },
  { base: 'humanoid' },
);

const constructIdle: ClipSrc = {
  dur: 3,
  loop: true,
  tracks: {
    'hips.p': [[0, 0, -0.02, 0, 'step'], [1.5, 0, -0.03, 0, 'out'], [3, 0, -0.02, 0, 'out']],
    spine: [[0, 4, 0, 0]],
    chest: [[0, 4, 0, 0], [1.5, 4, 4, 0, 'out'], [3, 4, 0, 0, 'out']],
    head: [[0, -6, 0, 0], [0.9, -6, 12, 0, 'out'], [1.4, -6, 12, 0], [2.2, -6, -12, 0, 'out'], [2.7, -6, -12, 0], [3, -6, 0, 0, 'out']],
    upperarm_L: [[0, -8, 0, 14]],
    upperarm_R: [[0, -8, 0, -14]],
    forearm_L: [[0, -20, 0, 0]],
    forearm_R: [[0, -20, 0, 0]],
    thigh_L: [[0, -6, 0, 8]],
    thigh_R: [[0, -4, 0, -8]],
    shin_L: [[0, 10, 0, 0]],
    shin_R: [[0, 8, 0, 0]],
  },
};
registerClipSet('construct', { idle: constructIdle }, { base: 'heavy' });
