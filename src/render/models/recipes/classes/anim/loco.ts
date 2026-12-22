/**
 * Idle, walk and run of the heroes, generated from a stance (how the weapon is carried) and a gait (who walks).
 * Feet are planted: during contact they travel back exactly as fast as the ground (`stride`).
 */
import type { V3 } from './solve';
import type { HandMode, PoseClip, PoseKey } from './pose';

/** Hands and items of a pose. */
export type Arms = Pick<PoseKey, 'R' | 'L' | 'Rd' | 'Rr' | 'Ld' | 'Lr' | 'on' | 'od' | 'eR' | 'eL'>;

export interface Gait {
  /** Forward bend of hips / torso while running. */
  bend: number;
  /** Shoulder counter-rotation, vertical bob (m), sideways sway (m). */
  twist: number;
  bob: number;
  sway: number;
  /** Lower the hips while running (m); height of the heel kick (m); half distance between the feet (m). */
  sink: number;
  kick: number;
  width: number;
  /** Metres per run / walk cycle. */
  stride: number;
  walkStride: number;
}

export const GAIT: Gait = { bend: 14, twist: 20, bob: 0.036, sway: 0.012, sink: 0.05, kick: 0.3, width: 0.1, stride: 2.9, walkStride: 1.5 };

export interface Stance {
  mode: HandMode;
  gait: Gait;
  /** Complete idle pose. */
  idle: Omit<PoseKey, 't'>;
  /** Arms while running (defaults to the idle arms) and how much each arm swings (0 = carried, 1 = free). */
  run?: Arms;
  swingR?: number;
  swingL?: number;
  /** Item sway in the run: degrees around the carried direction. */
  runSway?: number;
  /** Seconds of one idle breath-and-shift loop, amplitude multiplier. */
  idleDur?: number;
  idleAmp?: number;
}

const TAU = Math.PI * 2;
const frac = (v: number): number => v - Math.floor(v);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const v3 = (a: V3 | undefined, b: V3): V3 => (a ? [a[0], a[1], a[2]] : [b[0], b[1], b[2]]);

/** Slow, asymmetric life: breath, weight from one foot to the other, a look around, the weapon settling. */
export function idleClip(st: Stance): PoseClip {
  const dur = st.idleDur ?? 4.4;
  const a = st.idleAmp ?? 1;
  const p = st.idle;
  const n = 16;
  const keys: PoseKey[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const breath = Math.sin(TAU * u * 2);
    const shift = Math.sin(TAU * u + 0.6);
    const slow = Math.sin(TAU * u + 2.2);
    // the head holds two looks and moves between them quickly
    const look = Math.max(-1, Math.min(1, 1.9 * Math.sin(TAU * u - 0.8)));
    const hp = v3(p.hp, [0, -0.03, 0]);
    const hr = v3(p.hr, [0, 0, 0]);
    const tb = v3(p.tb, [2, 0, 0]);
    const R = v3(p.R, [-38, -62, 0.86]);
    const L = v3(p.L, [38, -62, 0.86]);
    const k: PoseKey = {
      ...p,
      t: u * dur,
      e: 'lin',
      hp: [hp[0] + 0.014 * a * shift, hp[1] + 0.007 * a * breath, hp[2]],
      hr: [hr[0], hr[1] + 1.8 * a * shift, hr[2] - 1.2 * a * shift],
      tb: [tb[0] - 1.5 * a * breath, tb[1] - 2.4 * a * shift, tb[2] + 1.4 * a * shift],
      lk: [(p.lk?.[0] ?? 4) + 1.5 * a * slow, (p.lk?.[1] ?? 0) + 11 * a * look],
      R: [R[0] + 1.5 * a * slow, R[1] + 1.6 * a * breath, R[2]],
      L: [L[0] - 1.5 * a * slow, L[1] + 1.6 * a * breath, L[2]],
      Rd: [(p.Rd?.[0] ?? 0) + 2.4 * a * slow, (p.Rd?.[1] ?? 0) + 2 * a * shift],
      Ld: [(p.Ld?.[0] ?? 0) - 2.4 * a * slow, (p.Ld?.[1] ?? 0) + 2 * a * shift],
    };
    keys.push(k);
  }
  return { dur, loop: true, samples: n, keys };
}

/** Foot path in the figure's frame at phase `f` (0 = contact): [forward, lift, pitch]. */
function foot(f: number, contact: number, front: number, travel: number, kick: number, heel: number): [number, number, number] {
  if (f < contact) {
    const u = f / contact;
    // heel strike rolls down at once, heel lifts at the end of the contact
    const pitch = u < 0.2 ? mix(-14, 0, u / 0.2) : u > 0.6 ? heel * ((u - 0.6) / 0.4) ** 1.5 : 0;
    return [front - travel * u, pitch > 0 ? pitch * 0.0022 : 0, pitch];
  }
  const u = (f - contact) / (1 - contact);
  const s = u * u * (3 - 2 * u);
  const lift = kick * Math.sin(Math.PI * Math.min(1, u * 1.05) ** 0.8) ** 1.2 + heel * 0.0022 * (1 - u) ** 2;
  const pitch = mix(heel, -14, Math.min(1, u * 1.15) ** 1.4) + 22 * Math.sin(Math.PI * Math.min(1, u * 1.6)) * (kick > 0.15 ? 1 : 0.3);
  return [mix(front - travel, front, s), Math.max(0, lift), pitch];
}

function gaitClip(st: Stance, run: boolean): PoseClip {
  const g = st.gait;
  const p = st.idle;
  const arms: Arms = run ? { ...pickArms(p), ...st.run } : pickArms(p);
  const stride = run ? g.stride : g.walkStride;
  const contact = run ? 0.3 : 0.6;
  const travel = stride * contact;
  const front = travel * (run ? 0.42 : 0.5);
  const kick = run ? g.kick : 0.1;
  const heel = run ? 52 : 30;
  const n = 20;
  const keys: PoseKey[] = [];
  const swR = (st.swingR ?? 0) * (run ? 1 : 0.55);
  const swL = (st.swingL ?? 0) * (run ? 1 : 0.55);
  const amp = run ? 1 : 0.5;
  const w = run ? g.width * 0.75 : g.width;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const fl = foot(frac(u), contact, front, travel, kick, heel);
    const fr = foot(frac(u + 0.5), contact, front, travel, kick, heel);
    // +1 while the left leg is in front
    const s = Math.cos(TAU * (u - contact * 0.25));
    const bounce = -Math.cos(2 * TAU * (u - contact * 0.5));
    const sway = Math.sin(TAU * (u + 0.25 - contact * 0.5));
    const R = v3(arms.R, [-38, -62, 0.86]);
    const L = v3(arms.L, [38, -62, 0.86]);
    const Rd = arms.Rd ?? [0, 0];
    const Ld = arms.Ld ?? [0, 0];
    const rs = (st.runSway ?? 5) * amp;
    const free = (base: V3, side: number, phase: number, k: number): V3 => {
      // a free arm pendulum beside the body: forward and across, back and out
      const f = phase;
      const az = side * (82 - 62 * f);
      const el = -74 + 30 * Math.abs(f) + (f > 0 ? 8 * f : 0);
      return [mix(base[0], az, k), mix(base[1], el, k), mix(base[2], run ? 0.8 : 0.93, k)];
    };
    keys.push({
      ...arms,
      t: u,
      e: 'lin',
      hp: [g.sway * amp * sway, -(run ? g.sink : 0.035) + g.bob * (run ? 1 : 0.42) * bounce, 0],
      hr: [(run ? g.bend : 3) * 0.55, -9 * amp * s - (run ? 0 : 1), 3 * amp * sway],
      tb: [(run ? g.bend : 3) * 0.6 + 2.5 * amp * -bounce, g.twist * amp * s + (p.tb?.[1] ?? 0) * (run ? 0.35 : 0.6), -2 * amp * sway],
      lk: [run ? 6 : 4, 0],
      R: swR > 0 ? free(R, -1, s, swR) : [R[0] + 3 * amp * s, R[1] - 4 * amp * bounce, R[2]],
      L: swL > 0 ? free(L, 1, -s, swL) : [L[0] + 3 * amp * s, L[1] - 4 * amp * bounce, L[2]],
      Rd: [Rd[0] + rs * s, Rd[1] - rs * 0.7 * bounce],
      Ld: [Ld[0] + rs * s, Ld[1] - rs * 0.7 * bounce],
      FL: [w, fl[0], run ? 3 : 8],
      fl: [fl[1], fl[2]],
      FR: [w, fr[0], run ? 3 : 8],
      fr: [fr[1], fr[2]],
    });
  }
  return { dur: 1, loop: true, stride, samples: n, keys };
}

export const runClip = (st: Stance): PoseClip => gaitClip(st, true);
export const walkClip = (st: Stance): PoseClip => gaitClip(st, false);

export function pickArms(p: Omit<PoseKey, 't'>): Arms {
  const { R, L, Rd, Rr, Ld, Lr, on, od, eR, eL } = p;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries({ R, L, Rd, Rr, Ld, Lr, on, od, eR, eL })) if (v !== undefined) out[k] = v;
  return out as Arms;
}
