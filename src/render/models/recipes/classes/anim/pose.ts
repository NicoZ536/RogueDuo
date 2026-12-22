/**
 * Pose baker for the heroes: actions are authored as sparse key poses in *body space* — where the feet stand, how the
 * torso turns, where the hands are and where the weapon points — and baked with IK into ordinary bone clips
 * (anim/clip.ts). Compared to hand-written joint angles this keeps feet planted, both hands on the haft and the weapon
 * on a true arc, for every body proportion.
 *
 * Directions are polar around the middle of the shoulders, in the figure's facing frame:
 *   azimuth 0 = forward, + = the character's left, ±180 = behind · elevation + = up
 * Distances of hands are in arm lengths (1 = stretched), feet / hips in metres of a 1 m hip height.
 *
 * Channels are sparse: a key only lists what changes, every channel interpolates between its own keys.
 */
import type { ClipSrc, Key } from '../../../../anim/clip';
import type { Proportions } from '../../../types';
import { add, cross, dot, euler, len, mT, mm, mulS, mv, norm, polar, reject, sub, toEuler, twoBone } from './solve';
import type { M3, V3 } from './solve';

export type PoseEase = 'lin' | 'in' | 'out' | 'io' | 'in3' | 'out3' | 'step';

export interface PoseKey {
  t: number;
  /** Ease of the span that ends at this key (default 'io'). */
  e?: PoseEase;
  /** Hips offset [x, y, z] and rotation [bend, turn, tilt]. */
  hp?: V3;
  hr?: V3;
  /** Torso against the hips [bend forward, turn left, tilt right] (split over spine and chest). */
  tb?: V3;
  /** Where the head looks, in the facing frame: [pitch (+ = down), yaw (+ = left)]. */
  lk?: [number, number];
  /** Main / off hand: [azimuth, elevation, reach]. */
  R?: V3;
  L?: V3;
  /** Direction of the item in the hand: [azimuth, elevation] and roll around it. */
  Rd?: [number, number];
  Rr?: number;
  Ld?: [number, number];
  Lr?: number;
  /** Off hand on the main weapon: weight 0..1 and distance along the weapon from the main hand (m). */
  on?: number;
  od?: number;
  /** Elbow direction [side (+ = outward), up, forward]. */
  eR?: V3;
  eL?: V3;
  /** Feet: [side, forward, yaw (toes outward)] and [lift, pitch (+ = heel up)]. */
  FL?: V3;
  FR?: V3;
  fl?: [number, number];
  fr?: [number, number];
  /** Whole figure: rotation and offset (falls, spins, leaps). */
  rt?: V3;
  rp?: V3;
}

export interface PoseClip {
  dur: number;
  impact?: number;
  loop?: boolean;
  hold?: boolean;
  stride?: number;
  /** After the end repeat from this time instead of holding (long channels), see ClipSrc.loopFrom. */
  loopFrom?: number;
  keys: PoseKey[];
  /** Samples per second (default 40; loops use `samples`). */
  rate?: number;
  samples?: number;
  /** Seconds the hips lead and the weapon trails the hands (overlapping action). Default 0.018. */
  lead?: number;
  /** Extra raw tracks. */
  extra?: Record<string, Key[]>;
}

/** Body measures of a hero (from the recipe proportions). */
export interface Body {
  hipY: number;
  spineY: number;
  chestY: number;
  shoulderW: number;
  shoulderY: number;
  upperArm: number;
  foreArm: number;
  hipW: number;
  thigh: number;
  shin: number;
}

export function bodyOf(p: Proportions): Body {
  const g = (k: string, d: number): number => (typeof p[k] === 'number' ? (p[k] as number) : d);
  return { hipY: g('hipY', 0.98), spineY: g('spineY', 1.12), chestY: g('chestY', 1.3), shoulderW: g('shoulderW', 0.24), shoulderY: g('shoulderY', 1.5), upperArm: g('upperArm', 0.29), foreArm: g('foreArm', 0.27), hipW: g('hipW', 0.11), thigh: g('thigh', 0.46), shin: g('shin', 0.43) };
}

export interface HandMode {
  /** true: the hand follows the forearm, roll does not matter (staffs, hafts, free hands); false: blade kept flat. */
  freeR?: boolean;
  freeL?: boolean;
  /** Extra roll of a flat blade (degrees), e.g. 180 to flip a single-edged weapon. */
  rollR?: number;
  rollL?: number;
}

type Num = readonly number[];
interface Channel {
  t: number[];
  v: Num[];
  e: PoseEase[];
}

const DEFAULTS: Record<string, Num> = {
  hp: [0, 0, 0],
  hr: [0, 0, 0],
  tb: [2, 0, 0],
  lk: [4, 0],
  R: [-38, -62, 0.86],
  L: [38, -62, 0.86],
  Rd: [0, 0],
  Rr: [0],
  Ld: [0, 0],
  Lr: [0],
  on: [0],
  od: [0.3],
  eR: [0.7, -0.7, -0.45],
  eL: [0.7, -0.7, -0.45],
  FL: [0.14, 0.04, 14],
  FR: [0.14, -0.04, 14],
  fl: [0, 0],
  fr: [0, 0],
  rt: [0, 0, 0],
  rp: [0, 0, 0],
};
const NAMES = Object.keys(DEFAULTS);

function ease(u: number, e: PoseEase): number {
  switch (e) {
    case 'lin':
      return u;
    case 'in':
      return u * u;
    case 'in3':
      return u * u * u;
    case 'out':
      return 1 - (1 - u) * (1 - u);
    case 'out3':
      return 1 - (1 - u) * (1 - u) * (1 - u);
    case 'step':
      return u < 1 ? 0 : 1;
    default:
      return u * u * (3 - 2 * u);
  }
}

function channels(keys: readonly PoseKey[]): Record<string, Channel> {
  const out: Record<string, Channel> = {};
  const sorted = keys.slice().sort((a, b) => a.t - b.t);
  for (const name of NAMES) {
    const c: Channel = { t: [], v: [], e: [] };
    for (const k of sorted) {
      const raw = (k as unknown as Record<string, number | Num | undefined>)[name];
      if (raw === undefined) continue;
      c.t.push(k.t);
      c.v.push(typeof raw === 'number' ? [raw] : raw);
      c.e.push(k.e ?? 'io');
    }
    if (c.t.length === 0) {
      c.t.push(0);
      c.v.push(DEFAULTS[name] as Num);
      c.e.push('lin');
    }
    out[name] = c;
  }
  return out;
}

function at(c: Channel, t: number): number[] {
  const n = c.t.length;
  let i = 0;
  while (i < n && (c.t[i] as number) <= t) i++;
  if (i === 0) return [...(c.v[0] as Num)];
  if (i === n) return [...(c.v[n - 1] as Num)];
  const t0 = c.t[i - 1] as number;
  const t1 = c.t[i] as number;
  const u = ease((t - t0) / Math.max(1e-6, t1 - t0), c.e[i] as PoseEase);
  const a = c.v[i - 1] as Num;
  const b = c.v[i] as Num;
  return a.map((x, k) => x + ((b[k] as number) - x) * u);
}

/**
 * Frame of an item: Z = its direction, Y = back of the hand. Flat items keep their width (X) horizontal; the frame is
 * derived from the polar angles, so it stays continuous when a swing passes over the top (elevation > 90).
 */
function itemFrame(az: number, el: number, fore: V3, free: boolean, roll: number): M3 {
  const dir = polar(az, el);
  let y: V3 = polar(az, el + 90);
  if (free) {
    // fingers continue the forearm; when the item lines up with the arm the flat frame takes over
    y = norm(add(mulS(reject(fore, dir), -1), mulS(y, 0.3)), y);
  }
  let x = cross(y, dir);
  if (roll !== 0) {
    const c = Math.cos((roll * Math.PI) / 180);
    const s = Math.sin((roll * Math.PI) / 180);
    const nx = add(mulS(x, c), mulS(y, s));
    y = add(mulS(y, c), mulS(x, -s));
    x = nx;
  }
  return [x[0], y[0], dir[0], x[1], y[1], dir[1], x[2], y[2], dir[2]];
}

/** Grip point in hand space (see inHand() in models/weapons.ts). */
const GRIP: V3 = [0, -0.07, 0.03];

export interface SolvedPose {
  rot: Record<string, V3>;
  pos: Record<string, V3>;
}

/** Solve one sample. Exported for the unit tests (feet stay planted, hands stay on the haft). */
export function solvePose(ch: Record<string, Channel>, t: number, body: Body, mode: HandMode, lead: number): SolvedPose {
  const k = body.hipY;
  const g = (n: string, dt = 0): number[] => at(ch[n] as Channel, t + dt);
  const hp = mulS(g('hp', lead) as V3, k);
  const hr = g('hr', lead);
  const tb = g('tb', lead * 0.5);
  const lk = g('lk');
  const A = body.upperArm + body.foreArm;
  const rot: Record<string, V3> = {};
  const pos: Record<string, V3> = { root: mulS(g('rp') as V3, k), hips: hp };
  rot.root = g('rt') as V3;

  const H = euler(hr[0]!, hr[1]!, hr[2]!);
  const sp: V3 = [tb[0]! * 0.45, tb[1]! * 0.42, tb[2]! * 0.45];
  const cp: V3 = [tb[0]! * 0.55, tb[1]! * 0.58, tb[2]! * 0.55];
  const SP = mm(H, euler(...sp));
  const CH = mm(SP, euler(...cp));
  rot.hips = [hr[0]!, hr[1]!, hr[2]!];
  rot.spine = sp;
  rot.chest = cp;
  // head: look direction in the facing frame, the neck shares a part of it
  const want = euler(lk[0]!, lk[1]!, tb[2]! * 0.3);
  const local = toEuler(mm(mT(CH), want));
  const lim = (v: number, m: number): number => Math.max(-m, Math.min(m, v));
  rot.neck = [lim(local[0] * 0.3, 18), lim(local[1] * 0.3, 24), lim(local[2] * 0.3, 12)];
  rot.head = [lim(local[0] * 0.7, 42), lim(local[1] * 0.7, 56), lim(local[2] * 0.7, 24)];

  const hips: V3 = [hp[0], body.hipY + hp[1], hp[2]];
  const spine = add(hips, mv(H, [0, body.spineY - body.hipY, 0]));
  const chest = add(spine, mv(SP, [0, body.chestY - body.spineY, 0]));
  const sy = body.shoulderY - body.chestY;
  const shR = add(chest, mv(CH, [-body.shoulderW, sy, 0]));
  const shL = add(chest, mv(CH, [body.shoulderW, sy, 0]));
  const mid = mulS(add(shR, shL), 0.5);
  const yaw = euler(0, (hr[1]! + tb[1]!) * 0.6, 0);

  const solveArm = (sideName: 'R' | 'L', shoulder: V3, grip: V3, az: number, el: number, free: boolean, roll: number): void => {
    const s = sideName === 'R' ? -1 : 1;
    const e = g('e' + sideName);
    const pole = mv(yaw, [s * e[0]!, e[1]!, e[2]!]);
    let fore: V3 = norm(sub(grip, shoulder));
    let frame: M3 = itemFrame(az, el, fore, free, roll);
    let res = twoBone(shoulder, sub(grip, mv(frame, GRIP)), body.upperArm, body.foreArm, pole, -1);
    for (let i = 0; i < 2; i++) {
      fore = mulS([res.lower[1], res.lower[4], res.lower[7]], -1);
      frame = itemFrame(az, el, fore, free, roll);
      res = twoBone(shoulder, sub(grip, mv(frame, GRIP)), body.upperArm, body.foreArm, pole, -1);
    }
    rot['upperarm_' + sideName] = toEuler(mm(mT(CH), res.upper));
    rot['forearm_' + sideName] = toEuler(mm(mT(res.upper), res.lower));
    rot['hand_' + sideName] = toEuler(mm(mT(res.lower), frame));
  };

  const r = g('R');
  const rd = g('Rd', -lead * 0.6);
  let gripR = add(mid, mulS(polar(r[0]!, r[1]!), r[2]! * A));
  const dirR = polar(rd[0]!, rd[1]!);
  const on = g('on')[0]!;
  if (on > 0.001) {
    // both hands on the haft: pull the grip in until the off hand really reaches it
    const over = sub(add(gripR, mulS(dirR, g('od')[0]!)), shL);
    const excess = len(over) - A * 1.02;
    if (excess > 0) gripR = sub(gripR, mulS(norm(over), excess * on));
  }
  solveArm('R', shR, gripR, rd[0]!, rd[1]!, !!mode.freeR, g('Rr')[0]! + (mode.rollR ?? 0));

  const l = g('L');
  const ld = g('Ld', -lead * 0.6);
  let gripL = add(mid, mulS(polar(l[0]!, l[1]!), l[2]! * A));
  let ldAz = ld[0]!;
  let ldEl = ld[1]!;
  let freeL = !!mode.freeL;
  if (on > 0.001) {
    gripL = add(mulS(gripL, 1 - on), mulS(add(gripR, mulS(dirR, g('od')[0]!)), on));
    if (on > 0.5) {
      ldAz = rd[0]!;
      ldEl = rd[1]!;
      freeL = true;
    }
  }
  solveArm('L', shL, gripL, ldAz, ldEl, freeL, on > 0.5 ? 0 : g('Lr')[0]! + (mode.rollL ?? 0));

  // legs
  const ankle = Math.max(0.05, body.hipY - 0.03 - body.thigh - body.shin);
  for (const s of ['L', 'R'] as const) {
    const sg = s === 'L' ? 1 : -1;
    const f = g('F' + s, lead * 0.4);
    const u = g(s === 'L' ? 'fl' : 'fr', lead * 0.4);
    const hip = add(hips, mv(H, [sg * body.hipW, -0.03, 0]));
    const target: V3 = [sg * f[0]! * k, ankle + u[0]! * k, f[1]! * k];
    const knee = norm(add(polar(sg * f[2]! * 0.8, 0), mulS(polar(hr[1]!, 0), 0.6)));
    const res = twoBone(hip, target, body.thigh, body.shin, [knee[0] + sg * 0.12, 0.05, knee[2]], 1);
    rot['thigh_' + s] = toEuler(mm(mT(H), res.upper));
    rot['shin_' + s] = toEuler(mm(mT(res.upper), res.lower));
    rot['foot_' + s] = toEuler(mm(mT(res.lower), euler(u[1]!, sg * f[2]!, 0)));
  }
  return { rot, pos };
}

/** Check helper: do the two directions roughly agree (used by tests). */
export const aligned = (a: V3, b: V3): number => dot(norm(a), norm(b));

export function solverFor(clip: PoseClip): (t: number, body: Body, mode: HandMode) => SolvedPose {
  const ch = channels(clip.keys);
  return (t, body, mode) => solvePose(ch, t, body, mode, clip.loop ? 0 : (clip.lead ?? 0.018));
}

/** Bake a pose clip into bone tracks. */
export function bake(clip: PoseClip, body: Body, mode: HandMode): ClipSrc {
  const solve = solverFor(clip);
  const n = clip.samples ?? Math.max(4, Math.ceil(clip.dur * (clip.rate ?? 40)));
  const times: number[] = [];
  for (let i = 0; i <= n; i++) times.push((clip.dur * i) / n);
  // the exact key times carry the contrast (top of the wind-up, contact)
  if (!clip.loop) for (const k of clip.keys) if (k.t > 0 && k.t < clip.dur && !times.some((t) => Math.abs(t - k.t) < 0.004)) times.push(k.t);
  times.sort((a, b) => a - b);
  const tracks: Record<string, Key[]> = {};
  const push = (name: string, t: number, v: V3): void => {
    (tracks[name] ??= []).push([t, v[0], v[1], v[2], 'lin']);
  };
  for (const t of times) {
    const s = solve(t, body, mode);
    for (const b of Object.keys(s.rot)) push(b, t, s.rot[b] as V3);
    for (const b of Object.keys(s.pos)) push(b + '.p', t, s.pos[b] as V3);
  }
  // constant channels collapse to one key
  for (const name of Object.keys(tracks)) {
    const ks = tracks[name] as Key[];
    const a = ks[0] as Key;
    if (ks.every((q) => Math.abs(q[1] - a[1]) < 1e-3 && Math.abs(q[2] - a[2]) < 1e-3 && Math.abs(q[3] - a[3]) < 1e-3)) tracks[name] = [a];
  }
  const out: ClipSrc = { dur: clip.dur, tracks: { ...tracks, ...(clip.extra ?? {}) } };
  if (clip.impact !== undefined) out.impact = clip.impact;
  if (clip.loop) out.loop = true;
  if (clip.hold) out.hold = true;
  if (clip.stride !== undefined) out.stride = clip.stride;
  if (clip.loopFrom !== undefined) out.loopFrom = clip.loopFrom;
  return out;
}
