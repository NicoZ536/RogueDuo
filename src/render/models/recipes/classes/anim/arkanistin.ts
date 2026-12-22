/**
 * Move sets of the Arkanistin: light feet, long lines, the weapon draws figures in the air. The wand flicks, the great
 * staff swings from the shoulder and lets go at the top, the tome is conducted with the free hand.
 */
import { HERO_BODY } from '../proportions';
import { cast2, commonMoves, roar, summon } from './actions';
import type { MoveContext, MoveSet } from './actions';
import { GAIT } from './loco';
import type { Gait, Stance } from './loco';
import { chainFrom, swing, thrust } from './moves';
import type { V3 } from './solve';
import { registerMoves } from './register';

const B = HERO_BODY.arkanistin;
const gait: Gait = { ...GAIT, bend: 10, twist: 13, bob: 0.024, sway: 0.01, sink: 0.05, kick: 0.2, width: 0.08, stride: 2.7, walkStride: 1.35 };

const ults = (c: MoveContext): MoveSet => ({ special1: summon(c, 0.4), special2: cast2(c, 0.4), special3: roar(c, 0.4) });

// ── Zauberstab: fencing with a spark ──────────────────────────────────────────────────────────────────────
{
  const st: Stance = {
    mode: { freeR: true, freeL: true },
    gait,
    idle: { hp: [0.02, -0.03, 0], hr: [0, -18, 0], tb: [-2, -8, 0], lk: [4, 14], R: [-34, -34, 0.86], Rd: [16, 44], L: [100, -60, 0.92], FL: [0.12, -0.09, 24], FR: [0.09, 0.12, 6] },
    run: { R: [-52, -46, 0.86], Rd: [-28, 30], L: [90, -50, 0.9] },
    swingL: 0.55,
    swingR: 0.25,
    runSway: 8,
  };
  const c: MoveContext = { st, hold: 'one' };
  const off: [V3, V3] = [[70, -10, 0.85], [142, -22, 0.96]];
  registerMoves('hero_zauberstab', B, st, { ...commonMoves(c), shoot: thrust(st, { w: 0.12, r: 0.14, back: [-120, 62], out: [2, 6], hel: 2, reach: 1.04, L: off, step: 0.3, recoil: [16, 0.12] }), cast1: thrust(st, { w: 0.16, r: 0.18, back: [-140, 70], out: [2, 4], hel: 0, reach: 1.05, L: off, step: 0.36, power: 0.8, recoil: [20, 0.14] }), ...ults(c) });
}

// ── Magierstab: a great arc, released at the top ──────────────────────────────────────────────────────────
{
  const st: Stance = {
    mode: { freeR: true, freeL: true },
    gait,
    idle: { hp: [-0.02, -0.03, 0], hr: [0, 14, 0], tb: [-2, 6, 0], lk: [4, -6], R: [-50, -28, 0.9], Rd: [-34, 74], L: [58, -58, 0.86], FL: [0.09, 0.12, 6], FR: [0.12, -0.08, 26] },
    run: { R: [-74, -40, 0.9], Rd: [-146, 34], L: [90, -50, 0.9] },
    swingL: 0.6,
    runSway: 4,
  };
  const c: MoveContext = { st, hold: 'staff', butt: 1 };
  const w = 0.24;
  const sweep = swing(st, { w, r: 0.26, az: [-140, 6, 52], el: [58, 34, 12], haz: [-86, -14, 40], hel: [14, 12, -10], reach: 1.0, foot: 'L', step: 0.34, power: 0.6, turn: 0.8, od: null, L: [[34, 12, 0.96], [110, -14, 0.96], [140, -30, 0.92]] });
  registerMoves('hero_magierstab', B, st, { ...commonMoves(c), cast2: sweep, attack1: sweep, attack2: swing(st, { w, r: 0.26, az: [130, 0, -70], el: [40, 30, 20], haz: [50, 0, -60], hel: [0, 8, 0], foot: 'R', power: 0.6, turn: 0.8, od: null, from: chainFrom(sweep, w, 0.26) }), shoot: thrust(st, { w: 0.16, r: 0.18, back: [-120, 70], out: [4, 40], hel: 4, reach: 1.02 }), ...ults(c) });
}

// ── Runenbuch: one hand holds the world open, the other turns it ──────────────────────────────────────────
{
  const L0: V3 = [28, -34, 0.76];
  const st: Stance = {
    mode: { freeR: true, freeL: false },
    gait: { ...gait, twist: 8 },
    idle: { hp: [0.02, -0.03, 0], hr: [0, 10, 0], tb: [2, 4, 0], lk: [20, 14], R: [-34, -12, 0.74], Rd: [10, 60], L: L0, Ld: [30, 58], FL: [0.09, 0.1, 6], FR: [0.12, -0.08, 26] },
    run: { R: [-70, -46, 0.86], Rd: [-20, 0], L: [30, -30, 0.72], Ld: [30, 54] },
    swingR: 0.6,
    runSway: 3,
  };
  const c: MoveContext = { st, hold: 'book' };
  const off: [V3, V3] = [[20, -22, 0.62], [62, -34, 0.84]];
  const flick = (back: [number, number], w: number, r: number, pw: number) => thrust(st, { w, r, back, out: [0, 10], hel: 4, reach: 1.05, L: off, step: 0.22, power: pw, recoil: [14, 0.1] });
  registerMoves('hero_runenbuch', B, st, { ...commonMoves(c), cast1: flick([-150, 60], 0.18, 0.2, 1.5), shoot: flick([-130, 60], 0.12, 0.14, 1.1), ...ults(c) });
}
