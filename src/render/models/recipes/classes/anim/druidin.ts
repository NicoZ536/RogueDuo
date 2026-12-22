/**
 * Move sets of the Druidin: rooted and swaying. Casts start in the ground and end in the hands, the sickle reaps in wide
 * even arcs, the sceptre is cracked like a whip.
 */
import { HERO_BODY } from '../proportions';
import { castGround, commonMoves, leap, roar, summon } from './actions';
import type { MoveContext, MoveSet } from './actions';
import { GAIT } from './loco';
import type { Gait, Stance } from './loco';
import { chainFrom, swing, thrust, whirl } from './moves';
import type { V3 } from './solve';
import { registerMoves } from './register';

const B = HERO_BODY.druidin;
const gait: Gait = { ...GAIT, bend: 15, twist: 20, bob: 0.04, sway: 0.016, sink: 0.07, kick: 0.28, width: 0.09, stride: 2.9, walkStride: 1.4 };

const ults = (c: MoveContext): MoveSet => ({ special1: roar(c, 0.45), special2: roar(c, 0.4), special3: castGround(c, 0.4), roar: roar(c, 0.16), summon: summon(c, 0.22), leap: leap(c, 0.3) });

// ── Naturstab ─────────────────────────────────────────────────────────────────────────────────────────────
{
  const st: Stance = {
    mode: { freeR: true, freeL: true },
    gait,
    // leaning on the staff, hip out, the free hand open at the side
    idle: { hp: [-0.035, -0.04, 0], hr: [2, 22, -3], tb: [3, 4, 4], lk: [4, -12], R: [-46, -36, 0.88], Rd: [-62, 64], L: [74, -52, 0.84], Ld: [40, 0], FL: [0.13, 0.13, 8], FR: [0.11, -0.12, 30] },
    run: { R: [-84, -44, 0.9], Rd: [-150, 26], L: [80, -50, 0.86] },
    swingL: 0.75,
    runSway: 6,
  };
  const c: MoveContext = { st, hold: 'staff', butt: 1 };
  // the crown swings under and up into the shot
  const shot = thrust(st, { w: 0.16, r: 0.19, back: [-150, 40], out: [2, 14], hel: -4, reach: 1.04, foot: 'L', step: 0.32, power: 0.7, L: [[40, 6, 0.9], [128, -26, 0.95]], recoil: [16, 0.12] });
  const sweep = swing(st, { w: 0.18, r: 0.2, az: [-150, 0, 100], el: [30, 4, 0], haz: [-80, -6, 50], hel: [6, -4, -16], foot: 'L', power: 0.6, od: null });
  registerMoves('hero_naturstab', B, st, { ...commonMoves(c), shoot: shot, attack1: sweep, attack2: swing(st, { w: 0.18, r: 0.2, az: [130, 0, -110], el: [10, 4, 10], haz: [50, 0, -70], hel: [-10, -4, -6], foot: 'R', power: 0.6, od: null, from: chainFrom(sweep, 0.18, 0.2) }), ...ults(c) });
}

// ── Sichel ────────────────────────────────────────────────────────────────────────────────────────────────
{
  const st: Stance = {
    mode: {},
    gait: { ...gait, bend: 20 },
    idle: { hp: [0.02, -0.09, 0], hr: [6, -24, 2], tb: [9, -12, -3], lk: [3, 10], R: [-66, -44, 0.86], Rd: [-32, 26], L: [36, -36, 0.8], Ld: [20, 20], FL: [0.14, 0.18, 8], FR: [0.14, -0.18, 34] },
    run: { R: [-100, -50, 0.92], Rd: [-126, 10], L: [80, -50, 0.86] },
    swingL: 0.7,
    runSway: 8,
  };
  const c: MoveContext = { st, hold: 'one' };
  const w = 0.12;
  const off: [V3, V3, V3] = [[18, -14, 0.92], [92, -34, 0.86], [126, -26, 0.94]];
  const a1 = swing(st, { w, r: 0.14, az: [-150, 10, 112], el: [20, -6, -14], haz: [-86, -4, 60], hel: [8, -16, -26], foot: 'R', step: 0.36, power: 0.6, turn: 1.05, L: off });
  const a2 = swing(st, { w, r: 0.14, az: [150, -4, -128], el: [-4, -4, 12], haz: [64, 0, -84], hel: [-14, -12, -2], foot: 'L', step: 0.34, power: 0.55, turn: 1, roll: [180, 180, 180], L: [[60, -30, 0.8], [96, -20, 0.92], [70, -10, 0.96]], from: chainFrom(a1, w, 0.14) });
  // the reaper: the body turns with the blade, all the way around
  const a3 = whirl(st, { w, r: 0.18, spin: 360, el: -10, from: chainFrom(a2, w, 0.14) });
  registerMoves('hero_sichel', B, st, { ...commonMoves(c), attack1: a1, attack2: a2, attack3: a3, ...ults(c) });
}

// ── Dornenzepter ──────────────────────────────────────────────────────────────────────────────────────────
{
  const st: Stance = {
    mode: { freeR: true, freeL: true },
    gait: { ...gait, bend: 12, twist: 16 },
    // held up like a judge's sceptre, chin high
    idle: { hp: [0.03, -0.03, 0], hr: [0, -20, 3], tb: [-2, -8, -4], lk: [2, 14], R: [-40, -22, 0.8], Rd: [-50, 48], L: [92, -56, 0.88], Ld: [60, 0], FL: [0.13, -0.08, 26], FR: [0.1, 0.12, 8] },
    run: { R: [-62, -42, 0.86], Rd: [-70, 30], L: [90, -50, 0.88] },
    swingL: 0.7,
    swingR: 0.3,
    runSway: 8,
  };
  const c: MoveContext = { st, hold: 'one' };
  const crack = thrust(st, { w: 0.2, r: 0.24, back: [-160, 80], out: [4, 2], hel: 0, reach: 1.05, foot: 'R', step: 0.4, power: 1, L: [[36, 24, 0.95], [140, -20, 0.98]], recoil: [22, 0.16] });
  registerMoves('hero_dornenzepter', B, st, { ...commonMoves(c), cast1: crack, shoot: thrust(st, { w: 0.16, r: 0.19, back: [-120, 70], out: [2, 6], hel: 2, reach: 1.04, L: [[40, 0, 0.9], [120, -30, 0.92]] }), ...ults(c) });
}
