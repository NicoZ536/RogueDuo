/**
 * Clip set of the last King. `idle` exists twice with identical tracks and key times, seated and standing; the arena
 * blends between them (kingStance.ts). What he does on the throne (cast1, summon, special2) moves the upper body only.
 */
import { ANIM_IDS } from '../../../../../data/types';
import { osc, eulerToQuat } from '../../../../anim/clip';
import type { ClipSrc, CompiledClip, Key } from '../../../../anim/clip';
import { getCompiledClip, registerClipSet } from '../../../../anim/clipsets';
import { getModel } from '../../../registry';
import type { Rig } from '../../../rig';
import { CROWN_BONE, KING } from '../koenig';
import { kingStance } from '../kingStance';
import { arms, at, brace, patch, sink, strike, turn, UP, type ArmKey, type Figure, type V3 } from './kit';

export const KING_ID = 'boss_letzter_koenig';
export const KING_SET = 'vr_king';
const PR: V3 = [-1, -0.7, -0.4];
const PL: V3 = [1, -0.7, -0.4];
const R = (t: number, x = -0.52, y = 1.0, z = 0.24, h: V3 = UP, e: 'in' | 'out' | null = null, lean = 0): ArmKey => at(t, x, y, z, h, e, lean, PR);
const L = (t: number, x = 0.42, y = 0.98, z = 0.24, h: V3 = [-30, 0, 10], e: 'in' | 'out' | null = null, lean = 0): ArmKey => at(t, x, y, z, h, e, lean, PL);
const kg: Figure = { p: KING, R: R(0), L: L(0) };
const DUR = 6;

/** Idle in one of the two stances; both must have the same tracks with the same times. */
export function idleOf(seated: boolean): ClipSrc {
  const hold = (v: V3): Key[] => turn([[0, v[0], v[1], v[2]]]);
  const breathe = (y: number, z: number, a: number): Key[] => sink([[0, y, z], [DUR / 2, y + a, z], [DUR, y, z]]);
  const legs = seated
    ? { thigh_L: hold([-74, 0, 12]), shin_L: hold([66, 0, 0]), foot_L: hold([6, 6, -10]), thigh_R: hold([-70, 0, -14]), shin_R: hold([76, 0, 0]), foot_R: hold([-4, -8, 12]) }
    : { thigh_L: hold([-12, 10, 6]), shin_L: hold([14, 0, 0]), foot_L: hold([-2, 6, -6]), thigh_R: hold([5, 0, -6]), shin_R: hold([6, 0, 0]), foot_R: hold([-10, -10, 6]) };
  return {
    dur: DUR, loop: true,
    tracks: {
      'hips.p': seated ? breathe(-0.23, -0.54, 0.003) : breathe(-0.01, 0, 0.006),
      hips: hold(seated ? [-6, 0, 0] : [0, -8, 0]),
      spine: hold(seated ? [8, 4, 3] : [5, 2, 0]),
      chest: seated ? turn([[0, 10, 4, 3], [DUR / 2, 8, 4, 3], [DUR, 10, 4, 3]]) : turn([[0, 8, 5, 0], [DUR / 2, 6, 5, 0], [DUR, 8, 5, 0]]),
      // on the throne the head is propped up; standing it is only heavy
      head: seated ? turn([[0, 8, 2, 0], [1.8, 7, 14, 4], [3.6, 10, -10, 0], [DUR, 8, 2, 0]]) : turn([[0, 8, 0, 0], [1.8, 7, 12, 3], [3.6, 9, -12, -2], [DUR, 8, 0, 0]]),
      ...arms(kg, seated ? [R(0, -0.46, 1.2, 0.34, [-88, 0, 8], null, 14), R(DUR, -0.46, 1.2, 0.34, [-88, 0, 8], null, 14)] : [R(0, -0.52, 0.98, 0.26, UP, null, 12), R(DUR, -0.52, 0.98, 0.26, UP, null, 12)], seated ? [L(0, 0.44, 1.14, 0.36, [-88, 0, 0], null, 14), L(DUR, 0.44, 1.14, 0.36, [-88, 0, 0], null, 14)] : [L(0, 0.44, 0.96, 0.2, [-34, 0, 12], null, 12), L(DUR, 0.44, 0.96, 0.2, [-34, 0, 12], null, 12)]),
    },
  };
}
const N = 8; // standing offsets used by the full-body clips
const body = { spine: 5, chest: 8, head: N };

registerClipSet(KING_SET, {
  idle: idleOf(false),
  // an old man wading: the scepter goes first
  walk: patch('humanoid', 'walk', { 'hips.p': [[0, 0, -0.035, 0, 'lin'], [0.25, 0.015, 0.01, 0], [0.5, 0, -0.035, 0], [0.75, -0.015, 0.01, 0], [1, 0, -0.035, 0]], hips: osc(1, [2, 0, 0], [0, -5, 2.5]), spine: turn([[0, 6, 0, 0]]), chest: osc(1, [10, 0, 0], [0, 6, -2]), head: turn([[0, 0, 0, 0]]), thigh_L: osc(1, [-8, 0, 4], [-20, 0, 0]), thigh_R: osc(1, [-8, 0, -4], [-20, 0, 0], 0.5), ...arms(kg, [R(0, -0.5, 1.02, 0.42, [-80, 0, 0], null, 14), R(0.5, -0.54, 0.98, 0.04, [-104, 0, 0], null, 14), R(0.75, -0.54, 1.12, 0.24, [-90, 0, 0], null, 14), R(1, -0.5, 1.02, 0.42, [-80, 0, 0], null, 14)], [L(0, 0.42, 0.98, 0.0, [-10, 0, 10], null, 14), L(0.5, 0.42, 1.0, 0.24, [-20, 0, 10], null, 14), L(1, 0.42, 0.98, 0.0, [-10, 0, 10], null, 14)]) }, { stride: 1.2 }),
  // ── from the throne: upper body only ──────────────────────────────────────────────────────────────────
  cast1: { dur: 1.9, impact: 0.9, tracks: { spine: turn([[0, 6, 3, 0], [0.7, -2, -8, 0], [0.9, 12, 6, 0, 'in'], [1.4, 12, 6, 0], [1.9, 6, 3, 0]]), chest: turn([[0, 9, 4, 0], [0.7, -4, -16, 0], [0.9, 14, 10, 0, 'in'], [1.4, 14, 10, 0], [1.9, 9, 4, 0]]), head: turn([[0, 8, 0, 0], [0.7, 6, 22, 0], [0.9, -10, -12, 0], [1.4, -10, -12, 0], [1.9, 8, 0, 0]]), ...arms(kg, [R(0, -0.48, 1.12, 0.3, UP, null, 13), R(0.6, -0.5, 1.5, 0.12, [-100, 0, 0], 'out', -4), R(0.78, -0.5, 1.52, 0.08, [-104, 0, 0], null, -6), R(0.9, -0.24, 1.44, 0.6, [4, 0, 0], 'in', 24), R(1.4, -0.24, 1.42, 0.58, [5, 0, 0], null, 24), R(1.9, -0.48, 1.12, 0.3, UP, null, 13)], null) } },
  // a wave of the hand, as for a servant
  summon: { dur: 1.7, impact: 0.85, tracks: { chest: turn([[0, 9, 4, 0], [0.5, 4, 10, 0], [0.85, 10, 0, 0], [1.7, 9, 4, 0]]), head: turn([[0, 8, 0, 0], [0.5, 2, 16, 6], [0.85, 12, 10, 0], [1.7, 8, 0, 0]]), ...arms(kg, null, [L(0, 0.44, 1.08, 0.3, [-60, 0, 0], null, 13), L(0.5, 0.44, 1.6, 0.36, [-160, 0, 20], 'out', 6), L(0.68, 0.36, 1.66, 0.4, [-170, 0, -20], null, 6), L(0.85, 0.5, 1.42, 0.5, [-80, 0, 30], 'in', 14), L(1.2, 0.52, 1.36, 0.48, [-70, 0, 34], null, 14), L(1.7, 0.44, 1.08, 0.3, [-60, 0, 0], null, 13)]) } },
  // the decree: the flat hand goes up and forbids
  special2: { dur: 2.1, impact: 1.0, tracks: { spine: turn([[0, 6, 3, 0], [0.6, -4, 0, 0], [1.6, -4, 0, 0], [2.1, 6, 3, 0]]), chest: turn([[0, 9, 4, 0], [0.6, -8, -4, 0], [1.0, -6, 6, 0, 'in'], [1.6, -6, 6, 0], [2.1, 9, 4, 0]]), head: turn([[0, 8, 0, 0], [0.6, -8, 0, 0], [1.0, 2, 0, 0, 'in'], [1.6, 2, 0, 0], [2.1, 8, 0, 0]]), ...arms(kg, [R(0, -0.48, 1.12, 0.3, UP, null, 13), R(0.6, -0.5, 1.3, 0.3, UP, null, -8), R(1.0, -0.5, 1.12, 0.32, UP, 'in', -8), R(1.6, -0.5, 1.12, 0.32, UP, null, -8), R(2.1, -0.48, 1.12, 0.3, UP, null, 13)], [L(0, 0.44, 1.08, 0.3, [-60, 0, 0], null, 13), L(0.6, 0.42, 1.94, 0.3, [180, 0, 0], 'out', -10), L(0.88, 0.42, 1.98, 0.26, [180, 0, 0], null, -10), L(1.0, 0.24, 1.74, 0.62, [190, 0, 0], 'in', -8), L(1.6, 0.24, 1.72, 0.62, [190, 0, 0], null, -8), L(2.1, 0.44, 1.08, 0.3, [-60, 0, 0], null, 13)]) } },
  // ── on his feet ───────────────────────────────────────────────────────────────────────────────────────
  // the scepter is dragged low through the water, right to left: the flood goes with it
  special1: strike(kg, 2.0, 0.95, [R(0.6, -0.72, 1.0, -0.3, [36, -120, 0], 'out', 10), R(0.8, -0.72, 1.0, -0.34, [36, -126, 0], null, 10), R(0.95, -0.2, 0.92, 0.56, [34, -4, 0], 'in', 28), R(1.12, 0.3, 1.0, 0.46, [26, 70, 0], 'out', 26), R(1.5, 0.34, 1.06, 0.42, [18, 78, 0], null, 24)], [L(0.7, 0.5, 1.1, 0.3), L(1.1, 0.6, 1.2, -0.16), L(1.5, 0.6, 1.2, -0.16)],
    { ...brace([[0, 0.1], [0.8, 0.5], [0.95, 0.9, 'in'], [1.5, 0.8], [2.0, 0.1]]), 'hips.p': sink([[0, 0, 0], [0.8, -0.1, -0.1], [0.95, -0.18, 0.16, 'in'], [1.5, -0.16, 0.14], [2.0, 0, 0]]), hips: turn([[0, 0, -8, 0], [0.8, 0, -44, 0, 'out'], [0.97, 6, 10, 0, 'in'], [1.12, 6, 30, 0], [1.5, 6, 30, 0], [2.0, 0, -8, 0]]), spine: turn([[0, 5, 2, 0], [0.8, 10, -10, 0], [0.97, 16, 6, 0, 'in'], [1.5, 14, 8, 0], [2.0, 5, 2, 0]]), chest: turn([[0, 8, 5, 0], [0.8, 8, -22, 0], [0.97, 16, 10, 0, 'in'], [1.12, 14, 22, 0], [1.5, 14, 22, 0], [2.0, 8, 5, 0]]), head: turn([[0, N, 0, 0], [0.8, -6, 48, 0], [0.97, -18, -8, 0], [1.5, -14, -26, 0], [2.0, N, 0, 0]]) }),
  // the teeth of the crown come loose: he lifts his face and lets them go
  cast2: strike(kg, 2.0, 1.0, [R(0.7, -0.56, 1.16, 0.2, UP, null, -4), R(1.5, -0.58, 1.18, 0.18, UP, null, -8)], [L(0.5, 0.2, 1.72, 0.24, [-150, 0, -20], 'out', 4), L(0.8, 0.18, 1.74, 0.22, [-150, 0, -20], null, 0), L(1.0, 0.7, 1.84, 0.26, [-130, 0, 50], 'in', -10), L(1.5, 0.72, 1.86, 0.22, [-130, 0, 54], null, -10)],
    { ...brace([[0, 0.1], [2.0, 0.1]]), 'hips.p': sink([[0, 0, 0], [0.8, -0.04, 0], [1.0, 0.03, 0, 'in'], [2.0, 0, 0]]), spine: turn([[0, 5, 2, 0], [0.8, 8, 0, 0], [1.0, -6, 0, 0, 'in'], [1.5, -6, 0, 0], [2.0, 5, 2, 0]]), chest: turn([[0, 8, 5, 0], [0.8, 12, 4, 0], [1.0, -10, 0, 0, 'in'], [1.5, -10, 0, 0], [2.0, 8, 5, 0]]), head: turn([[0, N, 0, 0], [0.8, 26, 0, 0], [1.0, -26, 0, 0, 'in'], [1.5, -26, 0, 0], [2.0, N, 0, 0]]) }),
  // both hands on the scepter, down into the floor
  cast_ground: strike(kg, 1.9, 0.95, [R(0.6, -0.12, 1.66, 0.4, UP, 'out', -4), R(0.8, -0.12, 1.7, 0.38, UP, null, -6), R(0.95, -0.1, 1.02, 0.52, UP, 'in', 22), R(1.45, -0.1, 1.0, 0.52, UP, null, 22)], [L(0.6, 0.08, 1.46, 0.4, [-70, -30, 0], 'out', -4), L(0.8, 0.08, 1.5, 0.38, [-70, -30, 0], null, -6), L(0.95, 0.1, 0.86, 0.52, [-70, -30, 0], 'in', 22), L(1.45, 0.1, 0.84, 0.52, [-70, -30, 0], null, 22)],
    { ...brace([[0, 0.1], [0.8, 0], [0.95, 0.7, 'in'], [1.45, 0.68], [1.9, 0.1]]), 'hips.p': sink([[0, 0, 0], [0.8, 0.03, -0.04, 'out'], [0.95, -0.14, 0.04, 'in'], [1.45, -0.14, 0.04], [1.9, 0, 0]]), hips: turn([[0, 0, -8, 0], [0.8, 0, 0, 0], [1.9, 0, -8, 0]]), spine: turn([[0, 5, 2, 0], [0.8, -6, 0, 0], [0.95, 14, 0, 0, 'in'], [1.45, 14, 0, 0], [1.9, 5, 2, 0]]), chest: turn([[0, 8, 5, 0], [0.8, -8, 0, 0], [0.95, 14, 0, 0, 'in'], [1.45, 14, 0, 0], [1.9, 8, 5, 0]]), head: turn([[0, N, 0, 0], [0.8, -10, 0, 0], [0.95, 20, 0, 0, 'in'], [1.45, 4, 0, 0], [1.9, N, 0, 0]]) }),
  // goes under and comes up behind the scepter
  special3: { dur: 2.4, impact: 1.5, tracks: { 'root.p': sink([[0, 0, 0], [0.3, 0.02, 0], [0.8, -2.3, 0, 'in'], [1.2, -2.3, 0], [1.44, 0.06, 0, 'out'], [1.56, 0, 0, 'in'], [2.4, 0, 0]]), root: turn([[0, 0, 0, 0], [0.8, 0, 110, 0, 'in'], [1.0, 0, 200, 0], [1.2, 0, 300, 0], [1.36, 0, 360, 0]]), ...brace([[0, 0.1], [1.3, 0.4], [1.5, 1, 'in'], [1.95, 0.9], [2.4, 0.1]]), 'hips.p': sink([[0, 0, 0], [1.36, 0, -0.1], [1.5, -0.16, 0.26, 'in'], [1.95, -0.15, 0.24], [2.4, 0, 0]]), hips: turn([[0, 0, -8, 0], [1.36, 0, -30, 0], [1.5, 6, 6, 0, 'in'], [1.95, 6, 6, 0], [2.4, 0, -8, 0]]), spine: turn([[0, 5, 2, 0], [1.36, -4, 0, 0], [1.5, 14, 0, 0, 'in'], [1.95, 14, 0, 0], [2.4, 5, 2, 0]]), chest: turn([[0, 8, 5, 0], [1.36, -6, -16, 0], [1.5, 12, 14, 0, 'in'], [1.95, 12, 14, 0], [2.4, 8, 5, 0]]), head: turn([[0, N, 0, 0], [0.3, 24, 0, 0], [1.36, 0, 20, 0], [1.5, -18, -14, 0], [2.4, N, 0, 0]]), ...arms(kg, [R(0), R(0.4, -0.3, 1.3, 0.3, UP), R(1.34, -0.5, 1.3, -0.24, [0, 0, 0], 'out', -6), R(1.5, -0.14, 1.4, 0.64, [2, 0, 0], 'in', 24), R(1.95, -0.14, 1.38, 0.62, [3, 0, 0], null, 24), R(2.4)], [L(0), L(0.4, 0.2, 1.2, 0.3), L(1.34, 0.3, 1.3, 0.4), L(1.5, 0.6, 1.3, -0.2, [0, 0, 20], 'in', 24), L(1.95, 0.6, 1.3, -0.2, [0, 0, 20], null, 24), L(2.4)]) } },
  // conductor: the scepter at arm's length to the ceiling, held as long as the storm lasts
  channel: { dur: 3.2, impact: 0.9, loopFrom: 1.2, tracks: { ...brace([[0, 0.1], [0.9, 0.35]]), 'hips.p': sink([[0, 0, 0], [0.5, -0.06, 0], [0.9, 0.0, 0.02, 'in'], [1.2, -0.02, 0.02], [2.2, 0.0, 0.02], [3.2, -0.02, 0.02]]), spine: turn([[0, 5, 2, 0], [0.5, 10, 0, 0], [0.9, -8, 0, 0, 'in'], [3.2, -8, 0, 0]]), chest: turn([[0, 8, 5, 0], [0.5, 12, 0, 0], [0.9, -10, -12, 0, 'in'], [1.2, -10, -12, 0], [2.2, -12, -9, 2], [3.2, -10, -12, 0]]), head: turn([[0, N, 0, 0], [0.5, 20, 0, 0], [0.9, -24, -6, 0, 'in'], [3.2, -24, -6, 0]]), ...arms(kg, [R(0), R(0.5, -0.46, 1.1, 0.3, UP, null, 14), R(0.9, -0.42, 2.12, 0.14, [-94, 0, 0], 'in', -14), R(1.2, -0.42, 2.12, 0.14, [-94, 0, 0], null, -14), R(2.2, -0.4, 2.14, 0.12, [-97, 0, 3], null, -14), R(3.2, -0.42, 2.12, 0.14, [-94, 0, 0], null, -14)], [L(0), L(0.9, 0.62, 1.34, -0.1, [-60, 0, 40], 'in', -14), L(3.2, 0.62, 1.34, -0.1, [-60, 0, 40], null, -14)]) } },
  attack_heavy: strike(kg, 1.9, 0.95, [R(0.6, -0.36, 2.0, -0.14, [-130, 0, 0], 'out', -10), R(0.8, -0.3, 2.06, -0.14, [-138, 0, 0], null, -14), R(0.95, -0.08, 1.16, 0.62, [26, 0, 0], 'in', 28), R(1.45, -0.08, 1.14, 0.6, [27, 0, 0], null, 28)], [L(0.6, -0.1, 1.94, -0.06, [-90, 0, 0], 'out', -10), L(0.8, -0.06, 2.0, -0.06, [-90, 0, 0], null, -14), L(0.95, 0.1, 1.1, 0.5, [-40, 0, 0], 'in', 28), L(1.45, 0.1, 1.08, 0.48, [-40, 0, 0], null, 28)],
    { ...brace([[0, 0.1], [0.8, 0], [0.95, 0.95, 'in'], [1.45, 0.9], [1.9, 0.1]]), 'hips.p': sink([[0, 0, 0], [0.8, 0.03, -0.12, 'out'], [0.95, -0.18, 0.2, 'in'], [1.45, -0.18, 0.19], [1.9, 0, 0]]), spine: turn([[0, 5, 2, 0], [0.8, -10, 0, 0, 'out'], [0.95, 16, 0, 0, 'in'], [1.45, 16, 0, 0], [1.9, 5, 2, 0]]), chest: turn([[0, 8, 5, 0], [0.8, -14, -8, 0, 'out'], [0.95, 16, 6, 0, 'in'], [1.45, 16, 6, 0], [1.9, 8, 5, 0]]), head: turn([[0, N, 0, 0], [0.8, -4, 8, 0], [0.95, -24, 0, 0, 'in'], [1.45, -22, 0, 0], [1.9, N, 0, 0]]) }),
  // the wide blow, at full arm's length through three quarters of the circle
  spin: strike(kg, 1.9, 0.85, [R(0.6, -0.66, 1.4, -0.26, [0, -140, 90], 'out', 0), R(0.74, -0.66, 1.4, -0.28, [0, -146, 90]), R(0.85, -0.44, 1.32, 0.52, [6, -40, 90], 'in', 10), R(1.3, -0.4, 1.3, 0.54, [6, -34, 90], null, 10)], [L(0.7, 0.2, 1.3, 0.4), L(0.9, 0.66, 1.4, -0.1, [0, 0, 60], 'in'), L(1.3, 0.66, 1.4, -0.14, [0, 0, 60])],
    { root: turn([[0, 0, 0, 0], [0.74, 0, -50, 0, 'out'], [0.85, 0, -10, 0, 'in'], [0.98, 0, 90, 0, 'lin'], [1.12, 0, 170, 0, 'out'], [1.3, 0, 180, 0], [1.6, 0, 280, 0, 'in'], [1.9, 0, 360, 0, 'out']]), ...brace([[0, 0.1], [0.74, 0.5], [0.9, 0.7], [1.3, 0.65], [1.9, 0.1]]), 'hips.p': sink([[0, 0, 0], [0.74, -0.1, 0], [1.3, -0.12, 0], [1.9, 0, 0]]), chest: turn([[0, 8, 5, 0], [0.74, 2, -34, 0, 'out'], [0.88, 10, 16, 0, 'in'], [1.3, 10, 24, 0], [1.9, 8, 5, 0]]), head: turn([[0, N, 0, 0], [0.74, 0, 50, 0], [0.88, -6, 0, 0], [1.9, N, 0, 0]]) }),
  // he runs as if the floor were a ship
  dash: { dur: 2.0, impact: 0.8, loopFrom: 1.0, tracks: { 'hips.p': [[0, 0, 0, 0], [0.55, 0, -0.08, -0.16, 'out'], [0.8, 0, -0.06, 0.12, 'in'], [1.0, 0.04, -0.09, 0.08], [1.25, 0.06, 0.01, 0.08], [1.5, -0.04, -0.09, 0.08], [1.75, -0.07, 0.01, 0.08], [2.0, 0.04, -0.09, 0.08]], hips: turn([[0, 0, -8, 0], [0.8, 8, -14, 0, 'in'], [1.25, 8, -16, 7], [1.75, 8, 10, -7], [2.0, 8, -14, 0]]), spine: turn([[0, 5, 2, 0], [0.8, 12, 0, 0, 'in'], [2.0, 12, 0, 0]]), chest: turn([[0, 8, 5, 0], [0.8, 14, 8, 0, 'in'], [1.25, 14, 10, -8], [1.75, 14, -6, 8], [2.0, 14, 8, 0]]), head: turn([[0, N, 0, 0], [0.8, -16, 0, 0], [1.25, -16, 0, 6], [1.75, -16, 0, -6], [2.0, -16, 0, 0]]), thigh_L: turn([[0, -12, 0, 5], [0.55, -40, 0, 5], [1.0, 24, 0, 4, 'lin'], [1.5, -50, 0, 4, 'lin'], [2.0, 24, 0, 4, 'lin']]), thigh_R: turn([[0, 5, 0, -5], [0.55, 20, 0, -5], [1.0, -50, 0, -4, 'lin'], [1.5, 24, 0, -4, 'lin'], [2.0, -50, 0, -4, 'lin']]), shin_L: turn([[0, 14, 0, 0], [0.55, 46, 0, 0], [1.0, 24, 0, 0], [1.25, 70, 0, 0], [1.5, 16, 0, 0], [2.0, 24, 0, 0]]), shin_R: turn([[0, 6, 0, 0], [0.55, 26, 0, 0], [1.0, 16, 0, 0], [1.5, 24, 0, 0], [1.75, 70, 0, 0], [2.0, 16, 0, 0]]), ...arms(kg, [R(0), R(0.55, -0.62, 1.3, -0.2, [-40, -40, 0], 'out'), R(0.8, -0.36, 1.36, 0.52, [-20, -10, 0], 'in', 26), R(1.25, -0.42, 1.44, 0.46, [-34, -14, 0], null, 26), R(1.75, -0.32, 1.32, 0.54, [-12, -6, 0], null, 26), R(2.0, -0.36, 1.36, 0.52, [-20, -10, 0], null, 26)], [L(0), L(0.8, 0.5, 1.36, 0.5, [-80, 0, 10], 'in', 26), L(1.25, 0.6, 1.3, 0.3, [-60, 0, 30], null, 26), L(1.75, 0.46, 1.44, 0.54, [-90, 0, 0], null, 26), L(2.0, 0.5, 1.36, 0.5, [-80, 0, 10], null, 26)]) } },
  // he does not threaten, he calls: head back, arms open
  roar: { dur: 2.6, impact: 1.0, tracks: { spine: turn([[0, 5, 2, 0], [0.5, 12, 0, 0], [1.0, -8, 0, 0, 'in'], [2.0, -9, 0, 0], [2.6, 5, 2, 0]]), chest: turn([[0, 8, 5, 0], [0.5, 16, 0, 0], [1.0, -12, 0, 0, 'in'], [2.0, -14, 0, 0], [2.6, 8, 5, 0]]), head: turn([[0, N, 0, 0], [0.5, 26, 0, 0], [1.0, -34, 0, 0, 'in'], [1.35, -32, 9, 0], [1.7, -34, -9, 0], [2.0, -34, 0, 0], [2.6, N, 0, 0]]), ...arms(kg, [R(0, -0.5, 1.06, 0.28, UP, null, 13), R(0.5, -0.34, 1.16, 0.36, UP, null, 24), R(1.0, -0.72, 1.62, 0.2, [-86, 0, 24], 'in', -18), R(2.0, -0.74, 1.64, 0.16, [-86, 0, 28], null, -20), R(2.6, -0.5, 1.06, 0.28, UP, null, 13)], [L(0, 0.44, 1.02, 0.24, [-40, 0, 8], null, 13), L(0.5, 0.2, 1.2, 0.36, [-60, 0, 0], null, 24), L(1.0, 0.74, 1.64, 0.2, [-110, 0, 60], 'in', -18), L(2.0, 0.76, 1.66, 0.16, [-110, 0, 64], null, -20), L(2.6, 0.44, 1.02, 0.24, [-40, 0, 8], null, 13)]) } },
  // the everlasting audience: both arms spread wide, everything is his
  special4: { dur: 3.4, impact: 1.2, loopFrom: 1.6, tracks: { ...brace([[0, 0.1], [1.2, 0.2]]), 'hips.p': sink([[0, 0, 0], [0.6, -0.1, 0], [1.2, 0.03, 0, 'in'], [1.6, 0.02, 0], [2.5, 0.035, 0], [3.4, 0.02, 0]]), spine: turn([[0, 5, 2, 0], [0.6, 14, 0, 0], [1.2, -8, 0, 0, 'in'], [3.4, -8, 0, 0]]), chest: turn([[0, 8, 5, 0], [0.6, 18, 0, 0], [1.2, -12, 0, 0, 'in'], [3.4, -12, 0, 0]]), head: turn([[0, N, 0, 0], [0.6, 30, 0, 0], [1.2, -14, 0, 0, 'in'], [2.5, -10, 10, 0], [3.4, -14, 0, 0]]), ...arms(kg, [R(0), R(0.6, -0.18, 1.2, 0.4, [-80, 0, -30], null, 28), R(1.2, -0.9, 1.72, 0.1, [-88, 0, 34], 'in', -18), R(2.5, -0.9, 1.76, 0.06, [-88, 0, 38], null, -18), R(3.4, -0.9, 1.72, 0.1, [-88, 0, 34], null, -18)], [L(0), L(0.6, 0.18, 1.2, 0.4, [-80, 0, 0], null, 28), L(1.2, 0.9, 1.72, 0.1, [-110, 0, 74], 'in', -18), L(2.5, 0.9, 1.76, 0.06, [-110, 0, 78], null, -18), L(3.4, 0.9, 1.72, 0.1, [-110, 0, 74], null, -18)]) } },
  hit: { dur: 0.4, impact: 0.05, tracks: { chest: turn([[0, body.chest, 0, 0], [0.09, -2, 10, 0, 'out'], [0.4, body.chest, 0, 0]]), head: turn([[0, body.head, 0, 0], [0.09, -8, 12, 6, 'out'], [0.4, body.head, 0, 0]]) } },
  // grounded: one knee, both hands on the scepter
  stunned: { dur: 3, loop: true, tracks: { 'hips.p': osc(3, [0, -0.44, 0.02], [0, 0.012, 0]), hips: turn([[0, 0, 0, 0]]), thigh_L: turn([[0, -92, 0, 10]]), shin_L: turn([[0, 90, 0, 0]]), foot_L: turn([[0, 2, 0, -8]]), thigh_R: turn([[0, 10, 0, -8]]), shin_R: turn([[0, 82, 0, 0]]), foot_R: turn([[0, 36, 0, 0]]), spine: turn([[0, 14, 0, 0]]), chest: osc(3, [18, 0, 0], [4, 0, 2]), head: osc(3, [28, 0, 0], [5, 6, 0], 0.2), ...arms(kg, [R(0, -0.2, 1.36, 0.46, UP, null, 32), R(1.5, -0.2, 1.38, 0.46, UP, null, 32), R(3, -0.2, 1.36, 0.46, UP, null, 32)], [L(0, 0.04, 1.22, 0.46, [-60, -40, 0], null, 32), L(1.5, 0.04, 1.24, 0.46, [-60, -40, 0], null, 32), L(3, 0.04, 1.22, 0.46, [-60, -40, 0], null, 32)]) } },
  // he sits down on the steps, lays the scepter aside and reaches for the small chair beside him
  death: { dur: 5, hold: true, tracks: { 'hips.p': sink([[0, 0, 0], [0.6, 0.0, -0.05], [1.8, -0.62, -0.16, 'io'], [2.0, -0.6, -0.16], [5, -0.63, -0.16]]), hips: turn([[0, 0, -8, 0], [1.8, -8, 0, 0], [5, -6, 8, 0]]), thigh_L: turn([[0, -12, 0, 6], [1.8, -88, 0, 16], [5, -88, 0, 18]]), shin_L: turn([[0, 14, 0, 0], [1.8, 62, 0, 0], [5, 58, 0, 0]]), foot_L: turn([[0, 0, 0, 0], [1.8, 20, 0, 0]]), thigh_R: turn([[0, 5, 0, -6], [1.8, -98, 0, -14], [5, -98, 0, -14]]), shin_R: turn([[0, 6, 0, 0], [1.8, 88, 0, 0], [5, 86, 0, 0]]), foot_R: turn([[0, 0, 0, 0], [1.8, 6, 0, 0]]), spine: turn([[0, 5, 0, 0], [0.6, -6, 0, 0], [1.8, 12, 0, 0], [3.4, 10, 6, -6], [5, 14, 10, -10]]), chest: turn([[0, 8, 0, 0], [0.6, -8, 8, 0], [1.8, 16, 0, 0], [3.4, 10, 14, -8], [5, 16, 18, -12]]), head: turn([[0, N, 0, 0], [0.6, -16, 0, 0], [1.8, 20, 0, 0], [3.0, 6, 34, 0], [5, 22, 38, 8]]), ...arms(kg, [R(0), R(0.6, -0.56, 1.24, 0.2, UP), R(1.8, -0.46, 1.3, 0.36, UP, null, 22), R(2.9, -0.46, 1.06, 0.46, [-20, -40, 0], null, 20), R(3.6, -0.44, 1.0, 0.44, [0, -56, 0], null, 24), R(5, -0.44, 0.98, 0.42, [0, -56, 0], null, 30)], [L(0), L(1.8, 0.34, 1.1, 0.4, [-60, 0, 0], null, 22), L(3.4, 0.7, 1.3, 0.3, [-70, 40, 20], null, 16), L(5, 0.82, 1.16, 0.26, [-60, 60, 30], null, 22)]) } },
}, { base: 'humanoid', alias: { run: 'walk', attack1: 'spin', attack2: 'attack_heavy', attack3: 'spin', shoot: 'cast1' } });

// ── stance: the shared idle clip is blended in place ─────────────────────────────────────────────────────
const IDLE = ANIM_IDS.indexOf('idle');
let clip: CompiledClip | null = null;
let rig: Rig | null = null;
let from: Float32Array[] = [];
let to: Float32Array[] = [];
let crownRest = 0;

/** Compiled values of a stance in the track order of `c`. */
function values(c: CompiledClip, r: Rig, src: ClipSrc): Float32Array[] {
  return c.tracks.map((t) => {
    const name = r.names[t.bone]! + (t.kind === 1 ? '.p' : t.kind === 2 ? '.s' : '');
    const keys = src.tracks[name]!;
    const w = t.kind === 0 ? 4 : 3;
    const out = new Float32Array(t.values.length);
    keys.forEach((k, i) => {
      if (w === 4) eulerToQuat(k[1], k[2], k[3], out, i * 4);
      else out.set([k[1], k[2], k[3]], i * 3);
    });
    return out;
  });
}
function resolve(): boolean {
  const r = getModel(KING_ID).rig;
  if (r === rig && clip) return true;
  rig = r;
  clip = getCompiledClip(KING_SET, IDLE, r);
  from = values(clip, r, idleOf(true));
  to = values(clip, r, idleOf(false));
  const b = r.index.get(CROWN_BONE);
  crownRest = b === undefined ? 0 : r.restLocal[b * 3 + 1]!;
  return true;
}
kingStance.bind({
  blend(k) {
    // getModel() allocates, so only the slow path looks the template up again (crown() runs at every reset)
    if (!clip && !resolve()) return;
    if (!clip) return;
    for (let i = 0; i < clip.tracks.length; i++) {
      const t = clip.tracks[i]!;
      const a = from[i]!;
      const b = to[i]!;
      const v = t.values;
      if (t.kind !== 0) {
        for (let q = 0; q < v.length; q++) v[q] = a[q]! + (b[q]! - a[q]!) * k;
        continue;
      }
      for (let q = 0; q < v.length; q += 4) {
        const s = a[q]! * b[q]! + a[q + 1]! * b[q + 1]! + a[q + 2]! * b[q + 2]! + a[q + 3]! * b[q + 3]! < 0 ? -1 : 1;
        let l = 0;
        for (let j = 0; j < 4; j++) {
          const x = a[q + j]! + (b[q + j]! * s - a[q + j]!) * k;
          v[q + j] = x;
          l += x * x;
        }
        l = 1 / Math.sqrt(l || 1);
        for (let j = 0; j < 4; j++) v[q + j] = v[q + j]! * l;
      }
    }
  },
  crown(on) {
    if (!resolve() || !rig) return;
    const b = rig.index.get(CROWN_BONE);
    // laid down: the bone goes far below the floor
    if (b !== undefined) rig.restLocal[b * 3 + 1] = on ? crownRest : crownRest - 40;
  },
});
