/**
 * Move sets of the Vernichter. Everything is mass: long wind-ups, the hips drag the weapon, the follow-through carries
 * the whole figure. Greatsword = great arcs, hammer = short vertical weight, double axe = fast, turning, never still.
 */
import { HERO_BODY } from '../proportions';
import { commonMoves, leap, roar, spin } from './actions';
import type { MoveContext } from './actions';
import { GAIT } from './loco';
import type { Gait, Stance } from './loco';
import { chainFrom, chop, swing } from './moves';
import { registerMoves } from './register';

const B = HERO_BODY.vernichter;
const gait: Gait = { ...GAIT, bend: 17, twist: 17, bob: 0.042, sway: 0.03, sink: 0.07, kick: 0.24, width: 0.17, stride: 2.8, walkStride: 1.5 };
const FEET = { FL: [0.2, 0.17, 18], FR: [0.2, -0.17, 34] } as const;

// ── Grossschwert ──────────────────────────────────────────────────────────────────────────────────────────
{
  const od = -0.17;
  const st: Stance = {
    mode: {},
    gait,
    idle: { hp: [-0.02, -0.06, -0.02], hr: [2, -16, 0], tb: [7, -8, 0], lk: [6, 4], R: [-16, -50, 0.78], Rd: [-66, -13], on: 1, od, FL: [...FEET.FL], FR: [...FEET.FR] },
    run: { R: [-84, -56, 0.95], Rd: [-162, 9], on: 0, L: [60, -60, 0.8] },
    swingL: 0.85,
    runSway: 4,
  };
  const c: MoveContext = { st, hold: 'two', od };
  const w = 0.22;
  const a1 = swing(st, { w, r: 0.22, az: [-168, -2, 116], el: [24, -4, -14], haz: [-66, -4, 54], hel: [8, -18, -26], reach: 0.84, foot: 'L', step: 0.42, power: 0.9, od });
  const a2 = swing(st, { w, r: 0.22, az: [154, 8, -126], el: [-14, 0, 26], haz: [56, 6, -58], hel: [-26, -14, 10], reach: 0.84, foot: 'R', step: 0.42, power: 0.9, od, from: chainFrom(a1, w, 0.22) });
  const a3 = chop(st, { w, r: 0.24, power: 1, hop: 0.16, od, step: 0.46, from: chainFrom(a2, w, 0.22) });
  registerMoves('hero_grossschwert', B, st, { ...commonMoves(c), attack1: a1, attack2: a2, attack3: a3, special2: roar(c, 0.2), special3: spin(c, 0.35, 0.42) });
}

// ── Kriegshammer ──────────────────────────────────────────────────────────────────────────────────────────
{
  const od = -0.24;
  const st: Stance = {
    mode: { freeR: true },
    gait: { ...gait, bend: 13, bob: 0.05, stride: 2.7 },
    // the head rests on the ground beside the front foot
    idle: { hp: [-0.03, -0.05, -0.02], hr: [2, -12, 0], tb: [8, -12, 0], lk: [4, 8], R: [-30, -66, 0.95], Rd: [-52, -42], on: 1, od, FL: [...FEET.FL], FR: [...FEET.FR] },
    // shouldered on the march
    run: { R: [-46, -34, 0.66], Rd: [-172, 38], on: 0, L: [60, -60, 0.8] },
    swingL: 0.8,
    runSway: 3,
    idleAmp: 0.8,
  };
  const c: MoveContext = { st, hold: 'two', od };
  const w = 0.3;
  // dropped from the right shoulder, dragged back up from the left, then the ground gets it
  const a1 = swing(st, { w, r: 0.3, az: [-150, -4, 78], el: [62, -16, -44], haz: [-52, -4, 40], hel: [34, -26, -44], reach: 0.84, foot: 'L', step: 0.44, power: 1, turn: 0.85, od });
  const a2 = swing(st, { w, r: 0.3, az: [128, 4, -96], el: [-44, -4, 58], haz: [48, 4, -44], hel: [-46, -16, 34], reach: 0.84, foot: 'R', step: 0.42, power: 1, turn: 0.9, od, from: chainFrom(a1, w, 0.3) });
  const a3 = chop(st, { w, r: 0.34, power: 1, hop: 0.24, od, step: 0.5, el: [158, -40, -33], from: chainFrom(a2, w, 0.3) });
  registerMoves('hero_kriegshammer', B, st, { ...commonMoves(c), attack1: a1, attack2: a2, attack3: a3, special2: roar(c, 0.2), leap: leap(c, 0.34), special3: spin(c, 0.35, 0.46) });
}

// ── Doppelaxt ─────────────────────────────────────────────────────────────────────────────────────────────
{
  const od = 0.36;
  const st: Stance = {
    mode: {},
    gait: { ...gait, bend: 21, twist: 24, stride: 2.9 },
    // across the body, head high on the left: ready to go either way
    idle: { hp: [0.01, -0.09, 0], hr: [3, 12, 0], tb: [11, -14, 0], lk: [4, 0], R: [-34, -62, 0.86], Rd: [64, 27], on: 1, od, FL: [0.21, 0.2, 14], FR: [0.21, -0.2, 34] },
    run: { R: [-46, -62, 0.86], Rd: [66, 24], on: 1, od },
    runSway: 9,
  };
  const c: MoveContext = { st, hold: 'two', od };
  const w = 0.15;
  const a1 = swing(st, { w, r: 0.17, az: [-140, 0, 128], el: [20, -6, -4], haz: [-58, -4, 58], hel: [0, -18, -18], reach: 0.8, foot: 'L', step: 0.36, power: 0.7, od: -0.2 });
  const a2 = swing(st, { w, r: 0.17, az: [156, 0, -128], el: [4, -8, 14], haz: [58, 4, -58], hel: [-14, -18, -4], reach: 0.8, foot: 'R', step: 0.36, power: 0.7, od: -0.2, from: chainFrom(a1, w, 0.17) });
  // the third blow is a whole turn with the axe at arm's length
  const a3 = swing(st, { w: 0.17, r: 0.2, az: [-120, -18, 60], el: [6, -8, -6], haz: [-50, -10, 40], hel: [-8, -16, -18], reach: 0.84, foot: 'N', power: 0.9, turn: 0.7, od: -0.2, spin: 360, hop: 0.1, from: chainFrom(a2, w, 0.17) });
  registerMoves('hero_doppelaxt', B, st, { ...commonMoves(c), attack1: a1, attack2: a2, attack3: a3, special2: roar(c, 0.2), special3: spin(c, 0.35, 0.3), spin: spin(c, 0.14, 0.28) });
}
