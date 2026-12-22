/**
 * Move sets of the Schatten: always low, always on the balls of the feet. Blows come in pairs, the off hand strikes as
 * often as the main hand, and nothing ever stops completely.
 */
import { HERO_BODY } from '../proportions';
import { commonMoves, spin, summon } from './actions';
import type { MoveContext, MoveSet } from './actions';
import { GAIT } from './loco';
import type { Gait, Stance } from './loco';
import { chainFrom, crossCut, feet, mirrored, rest, swing, thrust, whirl } from './moves';
import type { PoseClip, PoseKey } from './pose';
import { registerMoves } from './register';

const B = HERO_BODY.schatten;
const gait: Gait = { ...GAIT, bend: 30, twist: 14, bob: 0.03, sway: 0.012, sink: 0.13, kick: 0.32, width: 0.08, stride: 3.2, walkStride: 1.4 };

/** Fold up under the scarf and be gone. */
function vanish(st: Stance): PoseClip {
  return {
    dur: 0.42,
    impact: 0.08,
    lead: 0,
    keys: [
      rest(st, 0),
      { t: 0.08, e: 'out3', hp: [0, -0.4, 0], hr: [22, 24, 0], tb: [40, 30, 0], lk: [30, -20], R: [30, -30, 0.6], Rd: [110, -10], L: [-24, -20, 0.6], Ld: [-100, 0], on: 0, ...feet('N', 0.1, 0.16), rt: [0, 0, 0] },
      { t: 0.24, e: 'io', hp: [0, -0.34, 0.02], hr: [18, -20, 0], tb: [34, -24, 0], lk: [10, 0], R: [-60, -40, 0.8], Rd: [-120, -10], L: [60, -40, 0.8], Ld: [120, -10], ...feet('N', 0.1, 0.16) },
      rest(st, 0.42),
    ],
  };
}

/** Both blades straight down into the target: the execution. */
function execute(st: Stance): PoseClip {
  const down: PoseKey = { t: 0.22, e: 'in', hp: [0, -0.3, 0.16], hr: [24, 0, 0], tb: [36, 0, 0], lk: [16, 0], R: [-10, -40, 1], Rd: [4, -66], L: [10, -40, 1], Ld: [-4, -66], on: 0, ...feet('L', 0.42, 0.17), rp: [0, 0, 0] };
  return {
    dur: 0.74,
    impact: 0.22,
    keys: [
      rest(st, 0),
      { t: 0.13, e: 'out', hp: [0, 0.04, -0.02], hr: [-10, 0, 0], tb: [-22, 0, 0], lk: [16, 0], R: [-22, 62, 0.96], Rd: [-10, 170], L: [22, 62, 0.96], Ld: [10, 170], on: 0, rp: [0, 0.2, 0], FL: [0.13, 0.1, 8], fl: [0.2, 40], FR: [0.13, -0.26, 8], fr: [0.26, 70] },
      down,
      { ...down, t: 0.28, e: 'out', hp: [0, -0.33, 0.16], tb: [40, 0, 0] },
      { ...down, t: 0.46, e: 'io', hp: [0, -0.28, 0.12], tb: [32, 0, 0] },
      rest(st, 0.74),
    ],
  };
}

const shared = (c: MoveContext): MoveSet => ({
  special1: thrust(c.st, { w: 0.06, r: 0.16, back: [-60, 20], out: [0, -2], hel: -8, reach: 1.05, foot: 'R', step: 0.5, power: 1, L: [[60, -30, 0.8], [150, -20, 0.98]], Ld: [[60, 0], [170, 6]] }),
  special2: vanish(c.st),
  special3: spin(c, 0.2, 0.24),
  special4: summon(c, 0.3),
  attack_heavy: execute(c.st),
  summon: vanish(c.st),
});

// ── Dolche: cut, cut, cross ───────────────────────────────────────────────────────────────────────────────
{
  const st: Stance = {
    mode: {},
    gait,
    idle: { hp: [0.01, -0.19, 0.02], hr: [16, -26, 0], tb: [19, -10, 0], lk: [2, 6], R: [-62, -48, 0.78], Rd: [-26, 8], L: [22, -26, 0.74], Ld: [-52, 14], FL: [0.16, 0.24, 8], FR: [0.17, -0.24, 38], fr: [0.03, 14] },
    run: { R: [-132, -44, 0.9], Rd: [-166, 14], L: [132, -44, 0.9], Ld: [166, 14] },
    runSway: 8,
    idleDur: 3.4,
    idleAmp: 1.2,
  };
  const c: MoveContext = { st, hold: 'dual' };
  const w = 0.11;
  const cut = swing(st, { w, r: 0.12, az: [-140, 14, 108], el: [18, -4, -12], haz: [-84, -4, 58], hel: [4, -16, -26], reach: 0.98, foot: 'R', step: 0.4, power: 0.55, turn: 1.1, L: [[14, -20, 0.6], [96, -30, 0.8], [118, -30, 0.86]], Ld: [[-60, 10], [140, 4], [160, 0]] });
  const a2 = mirrored(st, cut, chainFrom(cut, w, 0.12));
  const a3 = crossCut(st, { w: 0.12, r: 0.14, power: 0.8, hop: 0.08, from: chainFrom(a2, w, 0.12) });
  registerMoves('hero_dolche', B, st, { ...commonMoves(c), attack1: cut, attack2: a2, attack3: a3, ...shared(c) });
}

// ── Katanas: longer lines, then the circle ────────────────────────────────────────────────────────────────
{
  const st: Stance = {
    mode: {},
    gait: { ...gait, bend: 27 },
    // one blade low in front, one over the shoulder
    idle: { hp: [0, -0.17, 0], hr: [12, -30, 0], tb: [15, -8, 0], lk: [2, 8], R: [-46, -56, 0.9], Rd: [-34, -20], L: [70, 4, 0.7], Ld: [-52, 32], FL: [0.17, 0.26, 6], FR: [0.18, -0.26, 42] },
    run: { R: [-128, -46, 0.94], Rd: [-164, 10], L: [128, -46, 0.94], Ld: [170, 20] },
    runSway: 5,
    idleDur: 4,
  };
  const c: MoveContext = { st, hold: 'dual' };
  const w = 0.18;
  const a1 = swing(st, { w, r: 0.2, az: [-160, 4, 118], el: [30, -4, -16], haz: [-80, -6, 60], hel: [16, -14, -28], foot: 'R', step: 0.44, power: 0.7, turn: 1.1, L: [[50, 10, 0.7], [104, -20, 0.9], [122, -20, 0.95]], Ld: [[-30, 50], [150, 20], [168, 14]] });
  const a2 = mirrored(st, a1, chainFrom(a1, w, 0.2));
  const a3 = whirl(st, { w, r: 0.24, hop: 0.12, from: chainFrom(a2, w, 0.2) });
  registerMoves('hero_katanas', B, st, { ...commonMoves(c), attack1: a1, attack2: a2, attack3: a3, ...shared(c), special3: spin(c, 0.2, 0.28) });
}

// ── Armbrust: shoulder, breath, release ───────────────────────────────────────────────────────────────────
{
  const od = 0.36;
  const st: Stance = {
    mode: {},
    gait: { ...gait, bend: 22, twist: 9 },
    idle: { hp: [0, -0.15, 0], hr: [10, -26, 0], tb: [14, -10, 0], lk: [2, 10], R: [-44, -46, 0.62], Rd: [40, -8], on: 1, od, FL: [0.16, 0.22, 8], FR: [0.17, -0.22, 40] },
    run: { R: [-52, -50, 0.66], Rd: [48, 4], on: 1, od },
    runSway: 6,
  };
  const c: MoveContext = { st, hold: 'bow', od };
  const aim = (w: number, r: number, kick: number): PoseClip => {
    const hold: Partial<PoseKey> = { on: 1, od, L: [20, -20, 0.8] };
    return {
      dur: w + r + 0.24,
      impact: w,
      keys: [
        rest(st, 0),
        { t: w * 0.6, e: 'out', hp: [0, -0.17, -0.02], hr: [8, -30, 0], tb: [8, -12, 0], lk: [4, 0], R: [-26, -14, 0.5], Rd: [2, 3], ...hold, ...feet('L', 0.28, 0.17) },
        { t: w, e: 'io', hp: [0, -0.18, 0.02], hr: [10, -30, 0], tb: [12, -12, 0], lk: [4, 0], R: [-24, -14, 0.54], Rd: [0, 0], ...hold, ...feet('L', 0.3, 0.17) },
        // the string lets go: the whole upper body takes it
        { t: w + 0.045, e: 'out3', hp: [0, -0.15, -0.09 * kick], hr: [4, -34, 0], tb: [-4 * kick, -20, 0], lk: [0, 0], R: [-34, -8, 0.46], Rd: [-4, 22 * kick], ...hold, ...feet('L', 0.3, 0.17) },
        // reload over the knee
        { t: w + r * 0.8, e: 'io', hp: [0, -0.2, 0], hr: [14, -20, 0], tb: [22, -14, 0], lk: [24, 4], R: [-30, -40, 0.6], Rd: [22, -24], ...hold, od: 0.2, ...feet('L', 0.26, 0.17) },
        rest(st, w + r + 0.24),
      ],
    };
  };
  registerMoves('hero_armbrust', B, st, { ...commonMoves(c), ...shared(c), shoot: aim(0.2, 0.24, 1), attack1: aim(0.18, 0.2, 0.8), attack3: aim(0.12, 0.2, 1.2), special1: vanish(st) });
}
