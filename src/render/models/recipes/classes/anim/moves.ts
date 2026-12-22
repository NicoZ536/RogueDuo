/**
 * Building blocks for hero actions: swings, chops and thrusts with anticipation → contact → follow-through → settle.
 * Times are the real wind-ups of the abilities, so nothing is warped at normal attack speed. A strike's settle pose is
 * the start pose of the next strike in the chain (`chainFrom`), which is what makes three single blows one phrase.
 */
import type { PoseClip, PoseKey } from './pose';
import type { V3 } from './solve';
import type { Stance } from './loco';

/** Feet of a strike: front foot, step length (m), width. */
export function feet(front: 'L' | 'R' | 'N', step = 0.34, w = 0.15): Pick<PoseKey, 'FL' | 'FR' | 'fl' | 'fr'> {
  if (front === 'N') return { FL: [w + 0.04, 0.05, 20], FR: [w + 0.04, -0.05, 20], fl: [0, 0], fr: [0, 0] };
  const f: V3 = [w * 0.8, step, 4];
  const b: V3 = [w, -step * 0.9, 30];
  return front === 'L' ? { FL: f, FR: b, fl: [0, 0], fr: [0.035, 16] } : { FR: f, FL: b, fr: [0, 0], fl: [0.035, 16] };
}

/** The idle pose as a key (every channel an action may have touched is brought home). */
export const rest = (st: Stance, t: number, over: Partial<PoseKey> = {}): PoseKey => ({ on: 0, Rr: 0, Lr: 0, fl: [0, 0], fr: [0, 0], rt: [0, 0, 0], rp: [0, 0, 0], eR: [0.7, -0.7, -0.45], eL: [0.7, -0.7, -0.45], ...st.idle, ...over, t });

export interface SwingOpts {
  /** Wind-up and recovery of the ability in seconds. */
  w: number;
  r: number;
  /** Weapon azimuth at the top of the wind-up, at contact and at the end of the follow-through. */
  az: [number, number, number];
  /** Weapon elevation at the same three moments. */
  el: [number, number, number];
  /** Hand azimuth / elevation at the same moments; reach at contact (wind-up and end are derived). */
  haz: [number, number, number];
  hel: [number, number, number];
  reach?: number;
  /** Which foot steps into the blow, how far; how deep the body goes (0..1); how much it turns (0..1). */
  foot: 'L' | 'R' | 'N';
  step?: number;
  power?: number;
  turn?: number;
  /** Start pose = settle pose of the previous strike (default: the idle). */
  from?: PoseKey | null;
  /** Off hand: on the haft (distance) or free. */
  od?: number | null;
  /** Blade roll at the three moments. */
  roll?: [number, number, number];
  /** Left hand path when free: at wind-up, contact, end. */
  L?: [V3, V3, V3];
  Ld?: [[number, number], [number, number], [number, number]];
  /** Full body turn during the blow (degrees, + = left), hop height. */
  spin?: number;
  hop?: number;
  /** Extra seconds the clip runs after the recovery (return to idle). */
  tail?: number;
}

const L_FREE: [V3, V3, V3] = [[30, -30, 0.7], [96, -28, 0.8], [130, -38, 0.85]];

/** The generic blow with the main hand (or both hands). */
export function swing(st: Stance, o: SwingOpts): PoseClip {
  const pw = o.power ?? 0.6;
  const tn = o.turn ?? 1;
  const dir = Math.sign(o.az[2] - o.az[0]) || 1;
  const tA = o.w * 0.58;
  const tI = o.w;
  const tF = o.w + 0.055 + 0.04 * pw;
  const tH = o.w + o.r;
  const end = tH + (o.tail ?? 0.26);
  const reach = o.reach ?? 0.98;
  const two = o.od !== null && o.od !== undefined;
  const arm = (i: 0 | 1 | 2): Partial<PoseKey> => {
    const lead = i === 0 ? 0.82 : i === 1 ? 1 : 0.94;
    const out: Partial<PoseKey> = { R: [o.haz[i], o.hel[i], reach * lead], Rd: [o.az[i], o.el[i]], Rr: o.roll ? o.roll[i] : 0 };
    if (two) {
      out.on = 1;
      out.od = o.od as number;
    } else {
      out.on = 0;
      out.L = (o.L ?? L_FREE)[i];
      if (o.Ld) out.Ld = o.Ld[i];
    }
    return out;
  };
  const f0 = feet(o.foot === 'L' ? 'R' : o.foot === 'R' ? 'L' : 'N', 0.12, 0.16);
  const f1 = feet(o.foot, o.step ?? 0.34);
  const sp = o.spin ?? 0;
  const keys: PoseKey[] = [
    { ...(o.from ?? rest(st, 0)), t: 0 },
    // anticipation: weight back, everything coils against the blow
    { t: tA, e: 'out', hp: [0, -0.03 - 0.05 * pw, -0.05 - 0.05 * pw], hr: [-2, -dir * 24 * tn, 0], tb: [-2 - 6 * pw, -dir * 40 * tn, dir * 3], lk: [4, 0], ...arm(0), ...f0, rt: [0, -sp * 0.06, 0], rp: [0, 0, 0] },
    // contact: hips are already through, chest square, weapon at full reach in front
    { t: tI, e: 'in', hp: [0, -0.06 - 0.09 * pw + (o.hop ?? 0) * 0.2, 0.08 + 0.09 * pw], hr: [4 + 5 * pw, dir * 10 * tn, 0], tb: [8 + 12 * pw, dir * 12 * tn, 0], lk: [8, 0], ...arm(1), ...f1, rt: [0, sp * 0.55, 0], rp: [0, 0, 0] },
    // follow-through: the mass runs on, the figure goes with it
    { t: tF, e: 'out', hp: [0, -0.07 - 0.1 * pw, 0.1 + 0.1 * pw], hr: [4 + 6 * pw, dir * 28 * tn, 0], tb: [8 + 13 * pw, dir * 38 * tn, -dir * 4], lk: [8, -dir * 4], ...arm(2), ...f1, rt: [0, sp, 0] },
    // settle: a breath of weight before the next blow or the way home
    { t: tH, e: 'io', hp: [0, -0.05 - 0.07 * pw, 0.06 + 0.08 * pw], hr: [3, dir * 24 * tn, 0], tb: [5 + 6 * pw, dir * 34 * tn, -dir * 2], lk: [6, 0], ...settle(arm(2), dir), ...f1, rt: [0, sp, 0] },
    { ...rest(st, end), rt: [0, sp, 0] },
  ];
  if (o.hop) keys.push({ t: (tA + tI) / 2, e: 'out', rp: [0, o.hop, 0] });
  return { dur: end, impact: tI, keys };
}

function settle(a: Partial<PoseKey>, dir: number): Partial<PoseKey> {
  const R = a.R as V3;
  const Rd = a.Rd as [number, number];
  return { ...a, R: [R[0] + dir * 5, R[1] - 4, R[2] * 0.95], Rd: [Rd[0] + dir * 9, Rd[1] - 7] };
}

/** Settle pose of a clip (key at wind-up + recovery) as the start of the next one. */
export function chainFrom(c: PoseClip, w: number, r: number): PoseKey {
  const k = c.keys.find((q) => Math.abs(q.t - (w + r)) < 1e-6);
  const base = k ?? (c.keys[c.keys.length - 1] as PoseKey);
  return { ...base, t: 0, rt: [0, 0, 0], rp: [0, 0, 0] };
}

export interface ChopOpts {
  w: number;
  r: number;
  /** Elevation of the weapon at the top (> 90 = behind the head), at contact and after the bounce. */
  el?: [number, number, number];
  az?: number;
  reach?: number;
  /** Hand elevation at the top and at contact. */
  hel?: [number, number];
  foot?: 'L' | 'R' | 'N';
  step?: number;
  power?: number;
  hop?: number;
  from?: PoseKey | null;
  od?: number | null;
  roll?: number;
  L?: [V3, V3];
  tail?: number;
}

/** Overhead blow in the middle of the view: up on the toes, then everything down in front of the feet. */
export function chop(st: Stance, o: ChopOpts): PoseClip {
  const pw = o.power ?? 0.8;
  const el = o.el ?? [150, -34, -28];
  const hel = o.hel ?? [52, -36];
  const az = o.az ?? 0;
  const tA = o.w * 0.6;
  const tI = o.w;
  const tB = tI + 0.05;
  const tH = tI + o.r + 0.06 * pw;
  const end = tH + (o.tail ?? 0.28);
  const two = o.od !== null && o.od !== undefined;
  const hands = (h: number, reach: number, e: number, i: 0 | 1): Partial<PoseKey> => ({
    R: [az - (two ? 8 : 22), h, reach],
    Rd: [az, e],
    Rr: o.roll ?? 52,
    ...(two ? { on: 1, od: o.od as number } : { on: 0, L: (o.L ?? [[50, 14, 0.85], [104, -36, 0.85]])[i] as V3 }),
  });
  const f1 = feet(o.foot ?? 'L', o.step ?? 0.38, 0.17);
  const keys: PoseKey[] = [
    { ...(o.from ?? rest(st, 0)), t: 0 },
    { t: tA, e: 'out', hp: [0, 0.02, -0.06], hr: [-6, -8, 0], tb: [-16 - 8 * pw, -14, 0], lk: [2, 0], ...hands(hel[0], 0.92, el[0], 0), ...feet('N'), fl: [0.03, 18], fr: [0.03, 18], rp: [0, 0, 0] },
    { t: tI, e: 'in', hp: [0, -0.14 - 0.14 * pw, 0.12 + 0.08 * pw], hr: [16 + 6 * pw, 4, 0], tb: [22 + 14 * pw, 8, 0], lk: [14, 0], ...hands(hel[1], (o.reach ?? 1) * 0.98, el[1], 1), ...f1, rp: [0, 0, 0] },
    // bounce of the blow, then the weight sinks in
    { t: tB, e: 'out', hp: [0, -0.12 - 0.13 * pw, 0.12 + 0.08 * pw], tb: [18 + 12 * pw, 6, 0], ...hands(hel[1] + 5, (o.reach ?? 1) * 0.95, el[2], 1), ...f1 },
    { t: tH, e: 'io', hp: [0, -0.13 - 0.12 * pw, 0.1 + 0.08 * pw], hr: [14, 4, 0], tb: [20 + 10 * pw, 8, 0], lk: [8, 0], ...hands(hel[1] + 1, (o.reach ?? 1) * 0.95, el[1] + 2, 1), ...f1 },
    rest(st, end),
  ];
  if (o.hop) keys.push({ t: tA + (tI - tA) * 0.45, e: 'out', rp: [0, o.hop, 0.02], fl: [0.1, 40], fr: [0.12, 40] });
  return { dur: end, impact: tI, keys };
}

export interface ThrustOpts {
  w: number;
  r: number;
  /** Item direction while pulled back and at full stretch; hand elevation at the stretch. */
  back: [number, number];
  out: [number, number];
  hel?: number;
  reach?: number;
  foot?: 'L' | 'R' | 'N';
  step?: number;
  power?: number;
  from?: PoseKey | null;
  L?: [V3, V3];
  Ld?: [[number, number], [number, number]];
  od?: number | null;
  /** Recoil after contact (deg of hand elevation, reach lost). */
  recoil?: [number, number];
  tail?: number;
}

/** Pull back, then a straight line to the target: shots, thrusts, one-handed casts. */
export function thrust(st: Stance, o: ThrustOpts): PoseClip {
  const pw = o.power ?? 0.4;
  const tA = o.w * 0.55;
  const tI = o.w;
  const tR = tI + 0.05;
  const tH = tI + o.r;
  const end = tH + (o.tail ?? 0.22);
  const two = o.od !== null && o.od !== undefined;
  const hel = o.hel ?? -8;
  const reach = o.reach ?? 1.02;
  const rec = o.recoil ?? [10, 0.1];
  const off = (i: 0 | 1): Partial<PoseKey> => (two ? { on: 1, od: o.od as number } : { on: 0, L: (o.L ?? [[24, -26, 0.8], [118, -42, 0.86]])[i] as V3, ...(o.Ld ? { Ld: o.Ld[i] as [number, number] } : {}) });
  const f1 = feet(o.foot ?? 'R', o.step ?? 0.26);
  return {
    dur: end,
    impact: tI,
    keys: [
      { ...(o.from ?? rest(st, 0)), t: 0 },
      { t: tA, e: 'out', hp: [0, -0.04 - 0.02 * pw, -0.05], hr: [0, -14 - 8 * pw, 0], tb: [-3 - 5 * pw, -30 - 10 * pw, 0], lk: [4, 0], R: [-72, -26, 0.7], Rd: o.back, ...off(0), ...feet(o.foot === 'L' ? 'R' : 'L', 0.1) },
      { t: tI, e: 'in', hp: [0, -0.06 - 0.06 * pw, 0.08 + 0.06 * pw], hr: [4, 12 + 6 * pw, 0], tb: [8 + 8 * pw, 22 + 10 * pw, 0], lk: [6, 0], R: [-10, hel, reach], Rd: o.out, ...off(1), ...f1 },
      { t: tR, e: 'out', hp: [0, -0.05 - 0.05 * pw, 0.05 + 0.04 * pw], tb: [2 + 5 * pw, 16 + 8 * pw, 0], R: [-12, hel + rec[0], reach - rec[1]], Rd: [o.out[0], o.out[1] + rec[0] * 1.4], ...off(1), ...f1 },
      { t: tH, e: 'io', hp: [0, -0.05 - 0.04 * pw, 0.05 + 0.04 * pw], hr: [3, 10, 0], tb: [5 + 5 * pw, 18, 0], lk: [5, 0], R: [-14, hel - 2, reach - 0.06], Rd: o.out, ...off(1), ...f1 },
      rest(st, end),
    ],
  };
}

/** The same blow with the other hand. First and last key (chain start, idle) are not mirrored but replaced. */
export function mirrored(st: Stance, c: PoseClip, from: PoseKey | null): PoseClip {
  const v = (a: V3 | undefined, s: readonly [number, number, number]): V3 | undefined => (a ? [a[0] * s[0], a[1] * s[1], a[2] * s[2]] : undefined);
  const az = (a: [number, number] | undefined): [number, number] | undefined => (a ? [-a[0], a[1]] : undefined);
  const n = c.keys.length;
  const keys = c.keys.slice().sort((a, b) => a.t - b.t);
  const out: PoseKey[] = keys.map((k, i) => {
    if (i === 0) return { ...(from ?? rest(st, 0)), t: 0 };
    if (i === n - 1) return { ...rest(st, k.t), rt: v(k.rt, [1, -1, -1]) };
    const q: Record<string, unknown> = { ...k, hp: v(k.hp, [-1, 1, 1]), hr: v(k.hr, [1, -1, -1]), tb: v(k.tb, [1, -1, -1]), lk: k.lk ? [k.lk[0], -k.lk[1]] : undefined, R: v(k.L, [-1, 1, 1]), L: v(k.R, [-1, 1, 1]), Rd: az(k.Ld), Ld: az(k.Rd), Rr: k.Lr === undefined ? undefined : -k.Lr, Lr: k.Rr === undefined ? undefined : -k.Rr, eR: k.eL, eL: k.eR, FL: k.FR, FR: k.FL, fl: k.fr, fr: k.fl, rt: v(k.rt, [1, -1, -1]), rp: v(k.rp, [-1, 1, 1]) };
    for (const name of Object.keys(q)) if (q[name] === undefined) delete q[name];
    return q as unknown as PoseKey;
  });
  return { ...c, keys: out };
}

export interface CrossOpts {
  w: number;
  r: number;
  from?: PoseKey | null;
  power?: number;
  hop?: number;
  step?: number;
}

/** Both blades from above, crossing in front of the figure. */
export function crossCut(st: Stance, o: CrossOpts): PoseClip {
  const pw = o.power ?? 0.6;
  const tA = o.w * 0.56;
  const tI = o.w;
  const tF = tI + 0.06;
  const tH = tI + o.r;
  const end = tH + 0.26;
  const f1 = feet('R', o.step ?? 0.4, 0.17);
  const keys: PoseKey[] = [
    { ...(o.from ?? rest(st, 0)), t: 0 },
    { t: tA, e: 'out', hp: [0, 0, -0.07], hr: [-6, 0, 0], tb: [-18 - 6 * pw, 0, 0], lk: [4, 0], R: [-66, 44, 0.92], Rd: [-70, 104], Rr: 0, L: [66, 44, 0.92], Ld: [70, 104], Lr: 0, on: 0, ...feet('N'), fl: [0.02, 12], fr: [0.02, 12], rp: [0, 0, 0] },
    { t: tI, e: 'in', hp: [0, -0.16 - 0.08 * pw, 0.14], hr: [14, 0, 0], tb: [24 + 10 * pw, 0, 0], lk: [10, 0], R: [8, -22, 1], Rd: [26, -16], Rr: 30, L: [-8, -26, 0.96], Ld: [-26, -20], Lr: -30, ...f1, rp: [0, 0, 0] },
    { t: tF, e: 'out', hp: [0, -0.18 - 0.08 * pw, 0.16], hr: [16, 0, 0], tb: [30 + 10 * pw, 0, 0], R: [52, -44, 0.94], Rd: [104, -26], L: [-52, -48, 0.92], Ld: [-104, -30], ...f1 },
    { t: tH, e: 'io', hp: [0, -0.16, 0.12], hr: [12, 0, 0], tb: [26, 0, 0], lk: [6, 0], R: [48, -48, 0.9], Rd: [110, -30], L: [-48, -50, 0.9], Ld: [-110, -34], ...f1 },
    rest(st, end),
  ];
  if (o.hop) keys.push({ t: (tA + tI) / 2, e: 'out', rp: [0, o.hop, 0] });
  return { dur: end, impact: tI, keys };
}

export interface WhirlOpts {
  w: number;
  r: number;
  from?: PoseKey | null;
  /** Degrees of the whole turn (negative = to the right). */
  spin?: number;
  el?: number;
  hop?: number;
  /** Left hand holds something else than a blade (shield, book). */
  L?: V3;
  Ld?: [number, number];
}

/** Coil, then a full turn with the arms stretched: the blades draw a circle around the figure. */
export function whirl(st: Stance, o: WhirlOpts): PoseClip {
  const s = o.spin ?? 360;
  const dir = Math.sign(s);
  const el = o.el ?? -6;
  const tA = o.w * 0.55;
  const tI = o.w;
  const tE = tI + 0.16;
  const tH = Math.max(tE + 0.03, tI + o.r);
  const end = tH + 0.26;
  const wide = feet('N', 0.2, 0.22);
  // the blades trail the turn
  const R: V3 = dir > 0 ? [-84, el, 1] : [-70, el, 1];
  const Rd: [number, number] = dir > 0 ? [-116, el] : [-40, el];
  const L: V3 = o.L ?? (dir > 0 ? [70, el, 1] : [84, el, 1]);
  const Ld: [number, number] = o.Ld ?? (dir > 0 ? [40, el] : [116, el]);
  const turning = (t: number, a: number, e: PoseKey['e']): PoseKey => ({ t, e, hp: [0, -0.16, 0.02], hr: [6, 0, 0], tb: [8, dir * 14, 0], lk: [4, dir * 20], R, Rd, Rr: 0, L, Ld, Lr: 0, on: 0, eR: [0.4, -0.8, -0.4], eL: [0.4, -0.8, -0.4], ...wide, rt: [0, a, 0] });
  const keys: PoseKey[] = [
    { ...(o.from ?? rest(st, 0)), t: 0 },
    { t: tA, e: 'out', hp: [0, -0.22, -0.02], hr: [10, -dir * 30, 0], tb: [14, -dir * 46, 0], lk: [6, 0], R: dir > 0 ? [-120, -20, 0.8] : [40, -16, 0.8], Rd: dir > 0 ? [-170, 0] : [100, 0], L: o.L ?? (dir > 0 ? [-40, -20, 0.8] : [120, -20, 0.8]), Ld: o.Ld ?? (dir > 0 ? [-100, 0] : [170, 0]), on: 0, ...wide, rt: [0, -s * 0.05, 0] },
    turning(tI, s * 0.5, 'in'),
    turning(tI + 0.07, s * 0.82, 'lin'),
    turning(tE, s, 'out'),
    { ...turning(tH, s, 'io'), hp: [0, -0.2, 0.03], tb: [12, dir * 24, 0] },
    { ...rest(st, end), rt: [0, s, 0] },
  ];
  if (o.hop) keys.push({ t: tI + 0.02, e: 'out', rp: [0, o.hop, 0] }, { t: tE, e: 'in', rp: [0, 0, 0] });
  return { dur: end, impact: tI, rate: 50, keys };
}
