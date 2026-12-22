/** Move sets of the humanoid summons: rattling and jerky for the dead, calm and heavy for the guardian of light. */
import type { Proportions } from '../../../types';
import { chainFrom, chop, swing, thrust } from '../anim/moves';
import { commonMoves } from '../anim/actions';
import type { MoveContext } from '../anim/actions';
import { GAIT } from '../anim/loco';
import type { Gait, Stance } from '../anim/loco';
import type { V3 } from '../anim/solve';
import { registerMoves } from '../anim/register';

export const SKELETON: Proportions = { hipY: 0.88, spineY: 0.98, chestY: 1.12, neckY: 1.36, headY: 1.43, shoulderW: 0.19, shoulderY: 1.31, upperArm: 0.27, foreArm: 0.26, hipW: 0.085, thigh: 0.42, shin: 0.38 };
export const GUARDIAN: Proportions = { hipY: 1.02, spineY: 1.16, chestY: 1.36, neckY: 1.62, headY: 1.7, shoulderW: 0.3, shoulderY: 1.56, upperArm: 0.32, foreArm: 0.31, hipW: 0.12, thigh: 0.47, shin: 0.45 };

const rattle: Gait = { ...GAIT, bend: 24, twist: 26, bob: 0.05, sway: 0.03, sink: 0.08, kick: 0.26, width: 0.1, stride: 2.4, walkStride: 1.2 };

{
  const st: Stance = {
    mode: {},
    gait: rattle,
    idle: { hp: [0.02, -0.09, 0], hr: [8, -20, 4], tb: [16, -12, -6], lk: [2, 8], R: [-58, -46, 0.86], Rd: [-24, 20], L: [34, -40, 0.72], Ld: [26, 8], FL: [0.13, 0.16, 14], FR: [0.15, -0.16, 36] },
    run: { R: [-70, -10, 0.9], Rd: [-60, 60], L: [36, -36, 0.7], Ld: [30, 8] },
    runSway: 14,
    idleDur: 2.6,
    idleAmp: 1.3,
  };
  const c: MoveContext = { st, hold: 'shield' };
  const guard: [V3, V3, V3] = [[20, -30, 0.66], [56, -36, 0.7], [66, -36, 0.7]];
  const a1 = swing(st, { w: 0.3, r: 0.25, az: [-140, 4, 100], el: [60, -8, -30], haz: [-66, -6, 50], hel: [34, -16, -36], foot: 'R', step: 0.36, power: 0.8, L: guard });
  registerMoves('summon_skelett', SKELETON, st, { ...commonMoves(c), attack1: a1, attack2: swing(st, { w: 0.3, r: 0.25, az: [140, 0, -110], el: [20, -4, 10], haz: [56, 0, -76], hel: [0, -14, -4], foot: 'L', power: 0.7, L: guard, from: chainFrom(a1, 0.3, 0.25) }), attack_heavy: chop(st, { w: 0.3, r: 0.25, od: null }) });
}

{
  const st: Stance = {
    mode: { freeR: true, freeL: true },
    gait: { ...rattle, bend: 16, twist: 12, bob: 0.03 },
    idle: { hp: [-0.02, -0.06, 0], hr: [6, 14, -3], tb: [18, 6, 4], lk: [6, -8], R: [-40, -34, 0.84], Rd: [-50, 62], L: [40, -34, 0.6], Ld: [10, 50], FL: [0.11, 0.09, 12], FR: [0.12, -0.1, 30] },
    run: { R: [-76, -44, 0.88], Rd: [-140, 34], L: [60, -50, 0.8] },
    swingL: 0.5,
    runSway: 8,
    idleDur: 3,
  };
  const c: MoveContext = { st, hold: 'staff', butt: 0.8 };
  const bolt = thrust(st, { w: 0.45, r: 0.25, back: [-80, 92], out: [2, 20], hel: 2, reach: 1.02, foot: 'L', step: 0.26, power: 0.8, L: [[36, 20, 0.9], [90, -10, 0.92]], recoil: [16, 0.12] });
  registerMoves('summon_skelettmagier', SKELETON, st, { ...commonMoves(c), shoot: bolt, cast1: bolt, attack1: bolt });
}

{
  const st: Stance = {
    mode: {},
    gait: { ...GAIT, bend: 8, twist: 9, bob: 0.03, sway: 0.02, sink: 0.05, kick: 0.18, width: 0.15, stride: 2.8, walkStride: 1.5 },
    // spear upright, tower shield in front
    idle: { hp: [0, -0.05, 0], hr: [2, -22, 0], tb: [2, -6, 0], lk: [4, 10], R: [-62, -34, 0.88], Rd: [-56, 62], L: [24, -34, 0.66], Ld: [12, 4], FL: [0.18, 0.16, 8], FR: [0.19, -0.16, 38] },
    run: { R: [-80, -40, 0.88], Rd: [-30, 34], L: [26, -34, 0.66], Ld: [16, 4] },
    runSway: 3,
    idleDur: 5.4,
    idleAmp: 0.7,
  };
  const c: MoveContext = { st, hold: 'shield' };
  const stab = thrust(st, { w: 0.4, r: 0.25, back: [-6, 6], out: [2, -6], hel: -16, reach: 1.04, foot: 'R', step: 0.46, power: 1, L: [[24, -26, 0.62], [58, -30, 0.64]], Ld: [[8, 4], [40, 4]], recoil: [3, 0.1] });
  registerMoves('summon_lichtwaechter', GUARDIAN, st, { ...commonMoves(c), attack1: stab, attack2: stab, attack3: stab });
}
