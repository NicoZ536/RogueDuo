/**
 * Move sets of the Paladin: upright, square, inevitable. The feet are planted before the arms move; the shield is always
 * between him and the enemy.
 */
import { HERO_BODY } from '../proportions';
import { castGround, commonMoves, leap, roar, spin, summon } from './actions';
import type { MoveContext, MoveSet } from './actions';
import { GAIT } from './loco';
import type { Gait, Stance } from './loco';
import { chainFrom, chop, feet, rest, swing } from './moves';
import type { PoseClip } from './pose';
import type { V3 } from './solve';
import { registerMoves } from './register';

const B = HERO_BODY.paladin;
const gait: Gait = { ...GAIT, bend: 11, twist: 14, bob: 0.04, sway: 0.022, sink: 0.06, kick: 0.22, width: 0.14, stride: 2.75, walkStride: 1.45 };

const ults = (c: MoveContext): MoveSet => ({ special1: summon(c, 0.45), special2: roar(c, 0.2), cast_ground: castGround(c, 0.2), summon: summon(c, 0.25), leap: leap(c, 0.32), roar: roar(c, 0.14) });

/** Shoulder behind the shield, one hard step, the plate at arm's length. */
function bash(st: Stance, w: number, r: number, L1: V3, Ld: [number, number]): PoseClip {
  const f = feet('L', 0.46, 0.18);
  return {
    dur: w + r + 0.26,
    impact: w,
    keys: [
      rest(st, 0),
      { t: w * 0.58, e: 'out', hp: [0, -0.12, -0.09], hr: [4, 26, 0], tb: [8, 34, 0], lk: [4, 0], L: [44, -18, 0.5], Ld: [28, 8], ...feet('R', 0.12) },
      { t: w, e: 'in', hp: [0, -0.18, 0.2], hr: [12, -18, 0], tb: [16, -26, 0], lk: [4, 0], L: L1, Ld, R: [-120, -34, 0.9], Rd: [-150, 20], ...f },
      { t: w + 0.06, e: 'out', hp: [0, -0.17, 0.22], hr: [12, -20, 0], tb: [14, -30, 0], L: [L1[0], L1[1] + 4, L1[2] - 0.05], Ld, R: [-128, -34, 0.92], Rd: [-160, 20], ...f },
      { t: w + r, e: 'io', hp: [0, -0.16, 0.16], hr: [8, -10, 0], tb: [12, -18, 0], L: [L1[0] + 4, L1[1], L1[2] - 0.12], Ld, ...f },
      rest(st, w + r + 0.26),
    ],
  };
}

// ── Hammer ────────────────────────────────────────────────────────────────────────────────────────────────
{
  const od = 0.36;
  const st: Stance = {
    mode: { freeR: true },
    gait,
    // head on the right shoulder, one hand low on the haft, chest open
    idle: { hp: [0.02, -0.04, 0], hr: [0, -14, 0], tb: [0, -6, 0], lk: [4, 8], R: [-34, -58, 0.84], Rd: [58, 34], on: 1, od, FL: [0.18, 0.13, 18], FR: [0.18, -0.13, 28] },
    run: { R: [-40, -56, 0.84], Rd: [60, 30], on: 1, od },
    runSway: 5,
    idleAmp: 0.8,
  };
  const c: MoveContext = { st, hold: 'two', od };
  const w = 0.26;
  const a1 = swing(st, { w, r: 0.28, az: [-156, -2, 100], el: [46, -8, -20], haz: [-58, -4, 48], hel: [20, -20, -30], reach: 0.82, foot: 'L', step: 0.42, power: 0.9, od: -0.2 });
  const a2 = swing(st, { w, r: 0.28, az: [146, 4, -112], el: [-22, -2, 40], haz: [52, 4, -52], hel: [-32, -16, 18], reach: 0.82, foot: 'R', step: 0.42, power: 0.9, od: -0.2, from: chainFrom(a1, w, 0.28) });
  const a3 = chop(st, { w: 0.3, r: 0.32, power: 1, hop: 0.2, od: -0.2, step: 0.5, el: [150, -34, -28], from: chainFrom(a2, w, 0.28) });
  registerMoves('hero_hammer', B, st, { ...commonMoves(c), attack1: a1, attack2: a2, attack3: a3, attack_heavy: a3, spin: spin(c, 0.15, 0.36), ...ults(c) });
}

// ── Schwert & Schild ──────────────────────────────────────────────────────────────────────────────────────
{
  const L: V3 = [22, -30, 0.7];
  const st: Stance = {
    mode: {},
    gait: { ...gait, twist: 10 },
    idle: { hp: [0, -0.07, 0], hr: [3, -28, 0], tb: [5, -8, 0], lk: [3, 14], R: [-62, -46, 0.86], Rd: [-44, 24], L, Ld: [18, 10], FL: [0.17, 0.2, 6], FR: [0.18, -0.2, 40] },
    run: { R: [-92, -52, 0.92], Rd: [-140, 18], L: [30, -34, 0.68], Ld: [26, 12] },
    runSway: 4,
    idleAmp: 0.8,
  };
  const c: MoveContext = { st, hold: 'shield' };
  const w = 0.14;
  const guard: [V3, V3, V3] = [[14, -20, 0.66], [52, -26, 0.66], [66, -30, 0.68]];
  const gd: [[number, number], [number, number], [number, number]] = [[4, 8], [48, 8], [60, 8]];
  const a1 = swing(st, { w, r: 0.16, az: [-156, 4, 104], el: [34, -4, -18], haz: [-80, -6, 52], hel: [18, -14, -28], foot: 'R', step: 0.38, power: 0.6, L: guard, Ld: gd });
  const a2 = swing(st, { w, r: 0.16, az: [140, -4, -116], el: [6, -4, 14], haz: [56, 0, -80], hel: [-10, -12, 0], foot: 'L', step: 0.36, power: 0.55, L: [[60, -30, 0.62], [40, -24, 0.7], [30, -26, 0.7]], Ld: [[60, 8], [34, 8], [22, 8]], from: chainFrom(a1, w, 0.16) });
  const push = bash(st, 0.14, 0.2, [4, -14, 1.02], [2, 6]);
  registerMoves('hero_schwert_schild', B, st, { ...commonMoves(c), attack1: a1, attack2: a2, attack3: push, block: push, attack_heavy: chop(st, { w: 0.24, r: 0.26, power: 0.9, hop: 0.12, od: null, L: [[34, -10, 0.7], [70, -30, 0.7]] }), ...ults(c) });
}

// ── Morgenstern ───────────────────────────────────────────────────────────────────────────────────────────
{
  const st: Stance = {
    mode: { freeR: true, freeL: true },
    gait,
    idle: { hp: [0.02, -0.06, 0], hr: [2, -20, 0], tb: [4, -10, 0], lk: [4, 12], R: [-52, -30, 0.9], Rd: [-40, 26], L: [48, -46, 0.76], Ld: [20, 10], FL: [0.17, 0.16, 12], FR: [0.18, -0.16, 34] },
    run: { R: [-70, -36, 0.92], Rd: [-70, 26], L: [70, -56, 0.84] },
    swingL: 0.7,
    runSway: 6,
  };
  const c: MoveContext = { st, hold: 'one' };
  const w = 0.18;
  // long, round arcs: the ball needs the way
  const a1 = swing(st, { w, r: 0.2, az: [-160, 10, 130], el: [40, -2, 0], haz: [-92, -4, 72], hel: [22, -4, -10], foot: 'R', step: 0.4, power: 0.8, turn: 1.15, L: [[30, -20, 0.8], [100, -30, 0.86], [126, -30, 0.9]] });
  const a2 = swing(st, { w, r: 0.2, az: [160, -6, -140], el: [14, 0, 24], haz: [70, 0, -90], hel: [2, -2, 10], foot: 'L', step: 0.4, power: 0.8, turn: 1.15, L: [[70, -40, 0.8], [90, -20, 0.92], [70, -14, 0.96]], from: chainFrom(a1, w, 0.2) });
  registerMoves('hero_morgenstern', B, st, { ...commonMoves(c), attack1: a1, attack2: a1, attack3: { ...a2 }, attack_heavy: chop(st, { w: 0.24, r: 0.28, power: 1, hop: 0.16, od: null }), spin: spin(c, 0.15, 0.3), ...ults(c) });
}
