/**
 * Move sets of the Nekromant: slow hands, sudden ends. He never hurries — the scythe falls through its own weight, the
 * staff only nods and something dies, the book is fed with the ritual blade.
 */
import { HERO_BODY } from '../proportions';
import { cast2, castGround, commonMoves, roar, summon } from './actions';
import type { MoveContext, MoveSet } from './actions';
import { GAIT } from './loco';
import type { Gait, Stance } from './loco';
import { chainFrom, feet, rest, swing, thrust, whirl } from './moves';
import type { PoseClip } from './pose';
import type { V3 } from './solve';
import { registerMoves } from './register';

const B = HERO_BODY.nekromant;
/** He glides: short lift, no bounce, the coat hides the rest. */
const gait: Gait = { ...GAIT, bend: 22, twist: 9, bob: 0.014, sway: 0.006, sink: 0.06, kick: 0.14, width: 0.08, stride: 2.6, walkStride: 1.3 };

const ults = (c: MoveContext): MoveSet => ({ roar: roar(c, 0.38), special1: thrust(c.st, { w: 0.16, r: 0.2, back: [40, 60], out: [0, -30], hel: -30, reach: 0.9, power: 0.6 }), summon: summon(c, 0.24), special2: cast2(c, 0.3) });

// ── Knochensense ──────────────────────────────────────────────────────────────────────────────────────────
{
  const od = -0.46;
  const st: Stance = {
    mode: {},
    gait,
    // blade over the head from behind the shoulder
    idle: { hp: [-0.02, -0.05, 0], hr: [6, 16, 0], tb: [16, 4, 0], lk: [8, -10], R: [-30, -44, 0.8], Rd: [-74, 44], Rr: 180, on: 1, od, FL: [0.13, 0.12, 8], FR: [0.12, -0.12, 28] },
    run: { R: [-66, -46, 0.86], Rd: [-150, 26], Rr: 180, on: 0, L: [70, -56, 0.84] },
    swingL: 0.6,
    runSway: 4,
    idleDur: 5.2,
  };
  const c: MoveContext = { st, hold: 'two', od };
  const w = 0.18;
  const a1 = swing(st, { w, r: 0.2, az: [-164, 0, 120], el: [22, -8, -10], haz: [-68, -4, 56], hel: [6, -20, -26], reach: 0.82, foot: 'L', step: 0.4, power: 0.8, turn: 1.05, od, roll: [180, 180, 180] });
  const a2 = swing(st, { w, r: 0.2, az: [160, 4, -124], el: [-8, -8, 18], haz: [58, 4, -62], hel: [-24, -18, 2], reach: 0.82, foot: 'R', step: 0.4, power: 0.8, turn: 1.05, od, roll: [0, 0, 0], from: chainFrom(a1, w, 0.2) });
  // the harvest: once around, the blade at knee height
  const a3 = swing(st, { w: 0.22, r: 0.24, az: [-160, -10, 90], el: [18, -14, -10], haz: [-64, -8, 48], hel: [2, -28, -28], reach: 0.86, foot: 'N', power: 1, turn: 0.9, od, roll: [180, 180, 180], spin: 360, from: chainFrom(a2, w, 0.2) });
  registerMoves('hero_knochensense', B, st, { ...commonMoves(c), attack1: a1, attack2: a2, attack3: a3, attack_heavy: a3, spin: swing(st, { w: 0.45, r: 0.3, az: [-170, -10, 100], el: [30, -14, -10], haz: [-66, -8, 48], hel: [10, -28, -28], reach: 0.88, foot: 'N', power: 1, od, roll: [180, 180, 180], spin: 720 }), ...ults(c) });
}

// ── Seelenstab ────────────────────────────────────────────────────────────────────────────────────────────
{
  const st: Stance = {
    mode: { freeR: true, freeL: true },
    gait,
    idle: { hp: [0.02, -0.04, 0], hr: [4, -12, 0], tb: [14, -4, 0], lk: [8, 10], R: [-44, -34, 0.88], Rd: [-52, 60], L: [32, -20, 0.62], Ld: [10, 60], FL: [0.11, -0.06, 24], FR: [0.12, 0.1, 10] },
    run: { R: [-80, -44, 0.9], Rd: [-150, 30], L: [70, -50, 0.8] },
    swingL: 0.4,
    runSway: 3,
    idleDur: 5.2,
  };
  const c: MoveContext = { st, hold: 'staff', butt: 1 };
  const off: [V3, V3] = [[30, -10, 0.7], [70, 0, 0.92]];
  const nod = (w: number, r: number, pw: number): PoseClip => thrust(st, { w, r, back: [-70, 88], out: [2, 22], hel: 0, reach: 1.02, foot: 'R', step: 0.24, power: pw, L: off, recoil: [12, 0.1] });
  const sweep = swing(st, { w: 0.18, r: 0.2, az: [-150, 0, 100], el: [30, 4, 0], haz: [-80, -6, 50], hel: [6, -4, -16], foot: 'L', power: 0.5, od: null });
  registerMoves('hero_seelenstab', B, st, { ...commonMoves(c), shoot: nod(0.12, 0.14, 0.4), cast1: nod(0.16, 0.18, 0.9), attack1: sweep, cast2: cast2(c, 0.2), spin: whirl(st, { w: 0.45, r: 0.3 }), ...ults(c) });
}

// ── Ritualbuch ────────────────────────────────────────────────────────────────────────────────────────────
{
  const L0: V3 = [28, -30, 0.74];
  const st: Stance = {
    mode: { freeR: true, freeL: false },
    gait,
    idle: { hp: [0.01, -0.04, 0], hr: [4, 8, 0], tb: [16, 4, 0], lk: [24, 14], R: [-40, -24, 0.7], Rd: [40, -30], L: L0, Ld: [30, 58], FL: [0.12, 0.09, 8], FR: [0.12, -0.08, 26] },
    run: { R: [-84, -46, 0.86], Rd: [-130, 0], L: [32, -30, 0.7], Ld: [30, 54] },
    swingR: 0.3,
    runSway: 3,
    idleDur: 5.2,
  };
  const c: MoveContext = { st, hold: 'book' };
  // the blade goes up, comes down in front — the ground answers
  const rite: PoseClip = {
    dur: 0.66,
    impact: 0.18,
    keys: [
      rest(st, 0),
      { t: 0.1, e: 'out', hp: [0, 0.0, -0.05], hr: [-4, -14, 0], tb: [-12, -24, 0], lk: [4, 0], R: [-40, 60, 0.98], Rd: [-20, 130], L: [32, -20, 0.8], ...feet('N') },
      { t: 0.18, e: 'in', hp: [0, -0.22, 0.1], hr: [16, 10, 0], tb: [28, 16, 0], lk: [14, 0], R: [-6, -40, 1.02], Rd: [0, -62], L: [46, -24, 0.76], ...feet('R', 0.34, 0.16) },
      { t: 0.24, e: 'out', hp: [0, -0.24, 0.1], tb: [32, 18, 0], R: [-2, -44, 1], Rd: [4, -66], ...feet('R', 0.34, 0.16) },
      { t: 0.4, e: 'io', hp: [0, -0.2, 0.08], hr: [12, 8, 0], tb: [26, 12, 0], R: [-10, -36, 0.98], Rd: [0, -50], L: [40, -26, 0.76], ...feet('R', 0.34, 0.16) },
      rest(st, 0.66),
    ],
  };
  registerMoves('hero_ritualbuch', B, st, { ...commonMoves(c), cast_ground: rite, attack1: rite, shoot: thrust(st, { w: 0.14, r: 0.16, back: [-60, 70], out: [0, 4], hel: 0, reach: 1.04, L: [[34, -28, 0.7], [42, -34, 0.76]], step: 0.24 }), spin: castGround(c, 0.45), ...ults(c) });
}
