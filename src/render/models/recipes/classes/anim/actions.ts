/**
 * Actions every hero has, generated from the stance so the item in the hands is always carried correctly: dash, hit,
 * downed, revive, victory, casts, roar, leap, spin, block … Weapon move sets override what they do in their own way.
 */
import type { AnimId } from '../../../../../data/types';
import type { PoseClip, PoseKey } from './pose';
import type { V3 } from './solve';
import type { Stance } from './loco';
import { chop, feet, rest, swing, thrust } from './moves';

export type Hold = 'one' | 'two' | 'dual' | 'staff' | 'book' | 'bow' | 'shield';

export interface MoveContext {
  st: Stance;
  hold: Hold;
  /** Off-hand position on the haft for two-handed carries (m along the weapon). */
  od?: number;
  /** Metres from the grip to the lower end of the item (staff butt); 0 = nothing to plant. */
  butt?: number;
}

export type MoveSet = Partial<Record<AnimId, PoseClip>>;

const both = (c: MoveContext): Partial<PoseKey> => (c.hold === 'two' ? { on: 1, od: c.od ?? 0.34 } : { on: 0 });

/** Low, fast lunge; the figure becomes an arrow and the cloth does the rest. */
function dash(c: MoveContext): PoseClip {
  const arms: Partial<PoseKey> = c.hold === 'two' ? { R: [-78, -58, 0.92], Rd: [-168, 4], ...both(c) } : { R: [-128, -34, 0.9], Rd: [-172, 10], L: [128, -34, 0.9], Ld: [172, 10], on: 0 };
  if (c.hold === 'shield') Object.assign(arms, { L: [14, -28, 0.72], Ld: [6, -12] });
  if (c.hold === 'book') Object.assign(arms, { L: [40, -34, 0.6], Ld: [20, 40] });
  const low: PoseKey = { t: 0.045, e: 'out3', hp: [0, -0.24, 0.12], hr: [40, 10, 0], tb: [20, -14, 0], lk: [-6, 0], ...arms, FL: [0.1, 0.42, 0], fl: [0.12, -10], FR: [0.1, -0.62, 0], fr: [0.24, 70] };
  return {
    dur: 0.36,
    impact: 0.05,
    lead: 0,
    keys: [
      rest(c.st, 0),
      low,
      { ...low, t: 0.19, e: 'lin', hp: [0, -0.2, 0.1], hr: [34, 4, 0], FL: [0.1, 0.5, 0], fl: [0.05, -14] },
      // landing: the front foot catches the body
      { ...low, t: 0.245, e: 'out', hp: [0, -0.17, 0.02], hr: [14, 0, 0], tb: [16, -6, 0], lk: [4, 0], FL: [0.13, 0.32, 6], fl: [0, 0], FR: [0.13, -0.42, 18], fr: [0.08, 36] },
      rest(c.st, 0.36),
    ],
  };
}

function hit(c: MoveContext): PoseClip {
  const n = c.st.idle;
  const R = n.R ?? [-38, -62, 0.86];
  const L = n.L ?? [38, -62, 0.86];
  return {
    dur: 0.34,
    impact: 0.05,
    lead: 0,
    keys: [
      rest(c.st, 0),
      { t: 0.05, e: 'out3', hp: [0.02, -0.07, -0.13], hr: [-10, 12, 4], tb: [-16, 18, 8], lk: [-14, 16], R: [R[0] - 26, R[1] + 18, R[2]], Rd: [(n.Rd?.[0] ?? 0) - 16, (n.Rd?.[1] ?? 0) + 14], ...both(c), L: [L[0] + 34, L[1] + 26, L[2]], FL: [0.15, 0.14, 10], FR: [0.18, -0.34, 26] },
      { t: 0.14, e: 'io', hp: [0.01, -0.1, -0.08], hr: [4, 6, 0], tb: [14, 8, 2], lk: [12, 6], R: [R[0] - 8, R[1], R[2]], L: [L[0] + 10, L[1] + 6, L[2]], FL: [0.15, 0.14, 10], FR: [0.18, -0.34, 26] },
      rest(c.st, 0.34),
    ],
  };
}

/** On one knee, leaning on the weapon, trying to get up — the loop runs faster while the figure drags itself along. */
function downed(c: MoveContext): PoseClip {
  const keys: PoseKey[] = [];
  const n = 12;
  const crutch: Partial<PoseKey> = c.hold === 'two' || c.hold === 'staff' ? { R: [-16, -30, 0.86], Rd: [-12, c.hold === 'staff' ? 74 : -72] } : c.hold === 'one' || c.hold === 'shield' ? { R: [-24, -52, 0.95], Rd: [-10, -64] } : { R: [-20, -60, 1], Rd: [-30, -30] };
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * Math.PI * 2;
    const s = Math.sin(u);
    const b = Math.sin(u * 2 + 0.5);
    keys.push({
      t: (i / n) * 2,
      e: 'lin',
      hp: [0.03 * s, -0.5 + 0.02 * b, -0.06 + 0.03 * s],
      hr: [16, 6 * s, 3 * s],
      tb: [30 + 5 * b, -8 * s, 5 * s],
      lk: [30 + 8 * b, 10 * s],
      ...crutch,
      on: 0,
      L: [30 + 4 * s, -66, 1],
      Ld: [10, -30],
      FL: [0.17, 0.3 + 0.05 * s, 12],
      fl: [0, 0],
      FR: [0.14, -0.42 + 0.05 * s, 10],
      fr: [0.05, 78],
    });
  }
  return { dur: 2, loop: true, samples: n, keys };
}

/** 0.8 s: from the knee up into the guard, chest open — "back in the fight". */
function revive(c: MoveContext): PoseClip {
  const d = downed(c).keys[0] as PoseKey;
  return {
    dur: 0.95,
    impact: 0.4,
    keys: [
      { ...d, t: 0 },
      { ...d, t: 0.16, e: 'out', hp: [0, -0.56, -0.04], tb: [40, 0, 0], lk: [36, 0] },
      { t: 0.44, e: 'out', hp: [0, 0.02, 0.04], hr: [-6, 0, 0], tb: [-18, 0, 0], lk: [-20, 0], R: [-40, 46, 0.98], Rd: [-24, 82], ...both(c), L: [70, 14, 0.92], Ld: [40, 60], ...feet('L', 0.2), fl: [0, 0], fr: [0.05, 24] },
      { t: 0.6, e: 'io', hp: [0, -0.03, 0.02], hr: [-2, 0, 0], tb: [-10, 0, 0], lk: [-8, 0], R: [-40, 40, 0.95], Rd: [-24, 78], L: [66, 0, 0.9], ...feet('L', 0.2) },
      rest(c.st, 0.95),
    ],
  };
}

function victory(c: MoveContext): PoseClip {
  const up: PoseKey = { t: 0.5, e: 'out', hp: [0.02, 0, 0.02], hr: [-3, -10, 0], tb: [-14, -8, 0], lk: [-24, 8], R: [-26, 66, 1], Rd: [-20, 78], on: 0, L: [64, -52, 0.8], Ld: [30, 0], eL: [1, -0.1, -0.2], ...feet('L', 0.16, 0.18) };
  if (c.hold === 'dual') Object.assign(up, { L: [42, 58, 1], Ld: [30, 70], R: [-42, 58, 1] });
  if (c.hold === 'shield') Object.assign(up, { L: [46, -20, 0.8], Ld: [26, 0] });
  if (c.hold === 'book') Object.assign(up, { L: [30, -14, 0.8], Ld: [10, 60] });
  return {
    dur: 2.6,
    impact: 0.42,
    loopFrom: 0.8,
    keys: [
      rest(c.st, 0),
      { t: 0.2, e: 'out', hp: [0, -0.1, -0.03], hr: [8, -14, 0], tb: [16, -20, 0], lk: [22, -6], R: [-50, -40, 0.7], Rd: [-60, -10], ...both(c), L: [40, -46, 0.75] },
      up,
      { ...up, t: 0.8, e: 'io', R: [-26, 60, 0.97], hp: [0.02, -0.02, 0.02] },
      { ...up, t: 1.7, e: 'io', R: [-24, 64, 0.99], Rd: [-16, 82], hp: [0.01, -0.01, 0.02], tb: [-15, -5, 1], lk: [-26, -8] },
      { ...up, t: 2.6, e: 'io', R: [-26, 60, 0.97], hp: [0.02, -0.02, 0.02] },
    ],
  };
}

/** Curl up, then tear the chest open: war cries, commands, auras. */
function roar(c: MoveContext, w = 0.3): PoseClip {
  return {
    dur: w + 0.62,
    impact: w,
    keys: [
      rest(c.st, 0),
      { t: w * 0.6, e: 'out', hp: [0, -0.18, 0.02], hr: [14, 0, 0], tb: [34, -10, 0], lk: [34, 0], R: [-30, -44, 0.66], Rd: [-20, 10], ...both(c), L: [30, -44, 0.66], Ld: [20, 10], ...feet('N') },
      { t: w, e: 'in', hp: [0, -0.06, 0.04], hr: [-8, 0, 0], tb: [-24, 0, 0], lk: [-34, 0], R: [-92, 4, 0.98], Rd: [-84, 40], on: 0, L: [92, 4, 0.98], Ld: [84, 40], eR: [0.4, -0.9, -0.2], eL: [0.4, -0.9, -0.2], ...feet('N', 0.2, 0.24) },
      { t: w + 0.07, e: 'out', hp: [0, -0.08, 0.05], tb: [-28, 0, 0], lk: [-38, 0], R: [-100, 10, 1], Rd: [-90, 48], L: [100, 10, 1], Ld: [90, 48] },
      { t: w + 0.3, e: 'io', hp: [0, -0.07, 0.03], tb: [-22, 4, 0], lk: [-28, 6], R: [-96, 2, 0.96], L: [96, 2, 0.96], ...feet('N', 0.2, 0.24) },
      rest(c.st, w + 0.62),
    ],
  };
}

/** Jump and land with everything: impact = landing. */
function leap(c: MoveContext, w = 0.3): PoseClip {
  const two = both(c);
  const raise: Partial<PoseKey> = c.hold === 'dual' ? { R: [-30, 60, 0.95], Rd: [-20, 140], L: [30, 60, 0.95], Ld: [20, 140], on: 0 } : { R: [-14, 62, 0.94], Rd: [0, 150], ...two, L: [44, 34, 0.9] };
  const slam: Partial<PoseKey> = c.hold === 'dual' ? { R: [-26, -40, 0.98], Rd: [-12, -40], L: [26, -40, 0.98], Ld: [12, -40], on: 0 } : { R: [-8, -42, 0.98], Rd: [0, -34], Rr: 52, ...two, L: [100, -20, 0.9] };
  return {
    dur: w + 0.5,
    impact: w,
    keys: [
      rest(c.st, 0),
      { t: w * 0.2, e: 'out', hp: [0, -0.24, 0], hr: [18, 0, 0], tb: [22, 0, 0], ...feet('N') },
      { t: w * 0.6, e: 'out', hp: [0, 0.06, 0], hr: [-8, 0, 0], tb: [-20, -6, 0], lk: [16, 0], ...raise, rp: [0, 0.35, 0], FL: [0.15, 0.16, 6], fl: [0.36, 30], FR: [0.15, -0.3, 6], fr: [0.3, 70] },
      { t: w, e: 'in', hp: [0, -0.32, 0.12], hr: [22, 0, 0], tb: [34, 0, 0], lk: [6, 0], ...slam, rp: [0, 0, 0], ...feet('L', 0.4, 0.2) },
      { t: w + 0.06, e: 'out', hp: [0, -0.35, 0.12], tb: [38, 0, 0], ...slam, ...feet('L', 0.4, 0.2) },
      { t: w + 0.2, e: 'io', hp: [0, -0.28, 0.1], hr: [16, 0, 0], tb: [30, 0, 0], ...slam, ...feet('L', 0.4, 0.2) },
      rest(c.st, w + 0.5),
    ],
  };
}

/** One fast turn after the wind-up, then the same turn again for as long as the ability channels. */
function spin(c: MoveContext, w = 0.15, turn = 0.34): PoseClip {
  const a: Partial<PoseKey> = { hp: [0, -0.13, 0], hr: [8, 0, 0], tb: [10, -10, 0], lk: [6, 0], R: [-84, -8, 1], Rd: [-98, 2], Rr: 0, eR: [0.4, -0.8, -0.4], ...feet('N', 0.2, 0.2) };
  if (c.hold === 'two') Object.assign(a, { R: [-34, -12, 0.94], Rd: [-40, 0], ...both(c) });
  else Object.assign(a, { on: 0, L: [84, -8, 1], Ld: [98, 2] });
  if (c.hold === 'shield') Object.assign(a, { L: [40, -14, 0.8], Ld: [40, 0] });
  const keys: PoseKey[] = [
    rest(c.st, 0),
    { t: w * 0.6, e: 'out', hp: [0, -0.1, 0], hr: [4, 30, 0], tb: [4, 44, 0], R: [-10, -10, 0.8], Rd: [70, 6], ...both(c), L: [70, -6, 0.8], ...feet('N', 0.2, 0.2) },
    { t: w, e: 'in', ...a, rt: [0, -30, 0] },
  ];
  for (let i = 1; i <= 8; i++) keys.push({ t: w + (turn * i) / 8, e: 'lin', ...a, rt: [0, -30 - 45 * i, 0], hp: [0, -0.13 + 0.02 * Math.sin((i / 8) * Math.PI * 2), 0] });
  return { dur: w + turn, impact: w, loopFrom: w, rate: 48, lead: 0, keys };
}

function castGround(c: MoveContext, w = 0.2): PoseClip {
  if (c.butt && c.hold === 'staff') {
    // the staff goes up and its foot comes down
    const y = -34;
    return {
      dur: w + 0.5,
      impact: w,
      keys: [
        rest(c.st, 0),
        { t: w * 0.58, e: 'out', hp: [0, 0.02, -0.02], hr: [-4, -10, 0], tb: [-12, -12, 0], lk: [-6, 0], R: [-18, 22, 0.94], Rd: [-8, 88], L: [60, 0, 0.8], ...feet('N'), fl: [0.02, 14], fr: [0.02, 14] },
        { t: w, e: 'in', hp: [0, -0.2, 0.06], hr: [12, 4, 0], tb: [18, 6, 0], lk: [16, 0], R: [-14, y, 0.96], Rd: [-4, 86], L: [84, -34, 0.92], ...feet('L', 0.26) },
        { t: w + 0.05, e: 'out', hp: [0, -0.18, 0.06], tb: [15, 6, 0], R: [-14, y + 5, 0.95], L: [92, -26, 0.95] },
        { t: w + 0.22, e: 'io', hp: [0, -0.19, 0.06], hr: [10, 4, 0], tb: [16, 6, 0], lk: [12, 0], R: [-14, y, 0.95], L: [86, -34, 0.92], ...feet('L', 0.26) },
        rest(c.st, w + 0.5),
      ],
    };
  }
  if (c.hold === 'two' || c.hold === 'one' || c.hold === 'shield') return chop(c.st, { w, r: 0.2, power: 0.9, el: [130, -58, -52], hel: [44, -40], od: c.hold === 'two' ? (c.od ?? 0.34) : null, L: [[50, 10, 0.8], [70, -50, 0.95]], roll: 40 });
  // book, dual, crossbow: sweep a hand from high down to the ground in front
  return {
    dur: w + 0.5,
    impact: w,
    keys: [
      rest(c.st, 0),
      { t: w * 0.58, e: 'out', hp: [0, 0, -0.04], hr: [-4, -12, 0], tb: [-14, -20, 0], lk: [0, 0], R: [-42, 50, 0.94], Rd: [-30, 80], ...feet('N') },
      { t: w, e: 'in', hp: [0, -0.3, 0.1], hr: [18, 8, 0], tb: [30, 14, 0], lk: [14, 0], R: [-10, -52, 1], Rd: [-4, -40], ...feet('L', 0.34, 0.18) },
      { t: w + 0.06, e: 'out', hp: [0, -0.32, 0.1], tb: [32, 14, 0], R: [-6, -54, 1], ...feet('L', 0.34, 0.18) },
      { t: w + 0.2, e: 'io', hp: [0, -0.28, 0.1], hr: [14, 8, 0], tb: [26, 14, 0], R: [-10, -50, 0.98], ...feet('L', 0.34, 0.18) },
      rest(c.st, w + 0.5),
    ],
  };
}

/** Gather at the hip, then push with both hands / both items: the big single release. */
function cast2(c: MoveContext, w = 0.18): PoseClip {
  const book = c.hold === 'book';
  const staff = c.hold === 'staff';
  const L0: V3 = book ? [36, -30, 0.7] : [44, -44, 0.6];
  const L1: V3 = book ? [24, -16, 0.86] : [16, -4, 1.02];
  const R1: V3 = staff ? [-20, 6, 1] : [-16, -4, 1.02];
  const free = c.hold === 'two';
  return {
    dur: w + 0.48,
    impact: w,
    keys: [
      rest(c.st, 0),
      { t: w * 0.58, e: 'out', hp: [0, -0.12, -0.08], hr: [-2, -16, 0], tb: [2, -26, 0], lk: [6, 0], R: [-58, -40, 0.62], Rd: staff ? [-30, 70] : [-50, 30], ...(free ? both(c) : {}), L: L0, ...(book ? {} : { Ld: [30, 40] as [number, number] }), ...feet('R', 0.12) },
      { t: w, e: 'in', hp: [0, -0.1, 0.14], hr: [6, 4, 0], tb: [12, 8, 0], lk: [2, 0], R: R1, Rd: staff ? [6, 46] : [-4, 8], L: L1, ...(book ? {} : { Ld: [6, 10] as [number, number] }), ...feet('L', 0.36) },
      { t: w + 0.06, e: 'out', hp: [0, -0.09, 0.1], tb: [4, 6, 0], R: [R1[0], R1[1] + 12, R1[2] - 0.08], Rd: staff ? [6, 60] : [-4, 26], L: [L1[0], L1[1] + 10, L1[2] - 0.06], ...feet('L', 0.36) },
      { t: w + 0.22, e: 'io', hp: [0, -0.08, 0.1], hr: [4, 4, 0], tb: [8, 8, 0], R: [R1[0], R1[1], R1[2] - 0.05], L: [L1[0], L1[1], L1[2] - 0.05], ...feet('L', 0.36) },
      rest(c.st, w + 0.48),
    ],
  };
}

/** Raise something out of the ground: low scoop, then both hands climb. */
function summon(c: MoveContext, w = 0.22): PoseClip {
  const book = c.hold === 'book';
  return {
    dur: w + 0.6,
    impact: w,
    keys: [
      rest(c.st, 0),
      { t: w * 0.5, e: 'out', hp: [0, -0.24, 0.04], hr: [18, -6, 0], tb: [26, -8, 0], lk: [24, 0], R: [-26, -58, 1], Rd: c.hold === 'staff' ? [-20, 60] : [-20, -20], ...both(c), L: book ? [34, -34, 0.74] : [30, -60, 1], ...feet('N') },
      { t: w, e: 'in', hp: [0, 0, 0.02], hr: [-4, 0, 0], tb: [-14, 0, 0], lk: [-16, 0], R: [-34, 44, 1], Rd: c.hold === 'staff' ? [-10, 92] : [-20, 70], on: 0, L: book ? [30, -4, 0.88] : [38, 40, 1], ...(book ? {} : { Ld: [20, 70] as [number, number] }), ...feet('N', 0.2, 0.2), fl: [0.03, 16], fr: [0.03, 16] },
      { t: w + 0.1, e: 'out', hp: [0, 0.01, 0.02], tb: [-18, 0, 0], lk: [-20, 0], R: [-38, 52, 1], L: book ? [30, 2, 0.88] : [42, 48, 1] },
      { t: w + 0.3, e: 'io', hp: [0, -0.04, 0.01], tb: [-10, 0, 0], lk: [-8, 0], R: [-38, 40, 0.97], L: book ? [30, -8, 0.86] : [42, 36, 0.97], fl: [0, 0], fr: [0, 0] },
      rest(c.st, w + 0.6),
    ],
  };
}

function channel(c: MoveContext): PoseClip {
  const w = 0.2;
  const staff = c.hold === 'staff';
  const book = c.hold === 'book';
  const base = (t: number, s: number): PoseKey => ({ t, e: 'io', hp: [0, -0.08 + 0.012 * s, 0.03], hr: [0, -8, 0], tb: [-6 - 2 * s, -8, 0], lk: [-4 + 3 * s, 0], R: [-30, 26 + 5 * s, 0.98], Rd: staff ? [-8, 80] : [-10, 60 + 6 * s], on: 0, L: book ? [28, -12 + 3 * s, 0.84] : [26, 14 - 5 * s, 0.98], ...(book ? {} : { Ld: [10, 40] as [number, number] }), ...feet('L', 0.24, 0.17) });
  return { dur: w + 0.9, impact: w, loopFrom: w, keys: [rest(c.st, 0), base(w, 1), base(w + 0.45, -1), base(w + 0.9, 1)] };
}

function block(c: MoveContext): PoseClip {
  const g: PoseKey = { t: 0.08, e: 'out3', hp: [0, -0.14, -0.02], hr: [4, 14, 0], tb: [8, 14, 0], lk: [2, -8], R: [-34, -14, 0.72], Rd: [62, 34], ...both(c), L: [22, -14, 0.7], Ld: [-50, 40], ...feet('L', 0.24, 0.18) };
  return { dur: 0.75, impact: 0.08, keys: [rest(c.st, 0), g, { ...g, t: 0.4, e: 'io', hp: [0, -0.16, -0.03] }, rest(c.st, 0.75)] };
}

/** Bent over something with the free hand at work; goes on for as long as the sim says so (hold button, revive). */
function interact(c: MoveContext): PoseClip {
  const w = 0.24;
  const at = (t: number, az: number, el: number, r: number, nod: number): PoseKey => ({ t, e: 'io', hp: [0, -0.2, 0.08], hr: [14, 16, 0], tb: [24 + nod * 0.4, 16, 0], lk: [22 + nod, 0], on: 0, L: [az, el, r], Ld: [az * 0.6, -16], ...feet('L', 0.3) });
  return { dur: w + 1.2, impact: w, loopFrom: w, keys: [rest(c.st, 0), { ...at(w, 6, -36, 1, 0), e: 'out' }, at(w + 0.35, 22, -30, 0.86, 4), at(w + 0.7, -8, -40, 0.96, -2), at(w + 0.95, 12, -34, 0.88, 2), at(w + 1.2, 6, -36, 1, 0)] };
}

function spawn(c: MoveContext): PoseClip {
  const d = leap(c, 0.3);
  return { dur: 0.7, impact: 0.3, keys: d.keys.filter((k) => k.t >= 0.3).map((k): PoseKey => ({ ...k, t: k.t - 0.3 + (k.t > 0.6 ? 0.2 : 0) })) };
}

/** All shared actions of a stance. */
export function commonMoves(c: MoveContext): MoveSet {
  const od = c.hold === 'two' ? (c.od ?? 0.34) : null;
  return {
    dash: dash(c),
    hit: hit(c),
    downed: downed(c),
    revive: revive(c),
    victory: victory(c),
    roar: roar(c),
    leap: leap(c),
    spin: spin(c),
    block: block(c),
    interact: interact(c),
    spawn: spawn(c),
    cast1: thrust(c.st, { w: 0.14, r: 0.16, back: [-60, 40], out: [0, 6], od: null, power: 0.4, ...(c.hold === 'book' ? { L: [[36, -30, 0.7], [44, -34, 0.74]] as [V3, V3] } : {}) }),
    cast2: cast2(c),
    cast_ground: castGround(c),
    summon: summon(c),
    channel: channel(c),
    shoot: thrust(c.st, { w: 0.16, r: 0.19, back: [-50, 50], out: [0, 4], od: null, ...(c.hold === 'book' ? { L: [[36, -30, 0.7], [44, -34, 0.74]] as [V3, V3] } : {}) }),
    attack1: swing(c.st, { w: 0.16, r: 0.18, az: [-150, 6, 120], el: [16, -6, -10], haz: [-80, -8, 70], hel: [2, -14, -20], foot: 'L', od }),
    attack_heavy: chop(c.st, { w: 0.3, r: 0.3, power: 1, hop: 0.12, od }),
    special1: chop(c.st, { w: 0.42, r: 0.3, power: 1, hop: 0.24, od, step: 0.44 }),
    special2: roar(c, 0.22),
    special3: summon(c, 0.35),
    special4: roar(c, 0.3),
  };
}

export { roar, leap, spin, summon, cast2, castGround, channel, block, dash };
