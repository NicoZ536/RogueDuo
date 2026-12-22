/**
 * Procedural animation clips: authoring format (ClipSrc — plain data, Euler degrees), compiled format
 * (typed arrays with quaternions) and the allocation-free sampler.
 *
 * Rotation convention: Euler degrees [rx, ry, rz] applied X, then Y, then Z in the bone's parent frame
 * (all rest rotations are identity, so axes are the model axes in the bind pose):
 *   limbs hang along −Y:  rx < 0 swings forward (+Z), rx > 0 backward; left limb rz > 0 lifts outward,
 *                          right limb rz < 0 lifts outward
 *   torso / head:          rx > 0 bends forward (nod), ry > 0 turns to the character's left, rz > 0 tilts right
 */
import type { AnimId } from '../../data/types';
import { POSE_STRIDE } from '../models/rig';
import { mirrorBoneName } from '../models/rig';

export type Ease = 'lin' | 'in' | 'out' | 'io' | 'step' | 'back';
/** [time, a, b, c, ease?] — rotation keys are Euler degrees, position keys metres, scale keys factors. */
export type Key = [t: number, a: number, b: number, c: number, ease?: Ease];

export interface ClipSrc {
  /** Natural length in seconds. */
  dur: number;
  loop?: boolean;
  /** Keep the final pose after the end (death, defeat). */
  hold?: boolean;
  /** Impact marker in clip seconds: the moment the sim's wind-up ends (see time warp in animator.ts). */
  impact?: number;
  /** One-shot clips only: once the end is reached, repeat from this time until the action ends (long channels). */
  loopFrom?: number;
  /** Locomotion loops: ground distance in metres covered by one full cycle at scale 1. */
  stride?: number;
  /**
   * Tracks by bone name. `<bone>` = rotation, `<bone>.p` = position offset from rest, `<bone>.s` = scale.
   * Bones missing in a rig are skipped, so clip sets can be shared between related archetypes.
   */
  tracks: Record<string, Key[]>;
}

export type ClipSet = Partial<Record<AnimId, ClipSrc>>;

export const TRACK_ROT = 0;
export const TRACK_POS = 1;
export const TRACK_SCALE = 2;

export interface CompiledTrack {
  bone: number;
  kind: number;
  count: number;
  times: Float32Array;
  /** 4 floats per key for rotations (xyzw), 3 for position / scale. */
  values: Float32Array;
  ease: Uint8Array;
  /** Leg track: faded out while the character is moving so the walk cycle shows through upper-body actions. */
  lower: boolean;
}

export interface CompiledClip {
  src: ClipSrc;
  dur: number;
  loop: boolean;
  hold: boolean;
  /** Impact marker (seconds); defaults to 40 % of the clip. */
  impact: number;
  stride: number;
  /** Repeat section start for one-shot clips (−1 = none), see ClipSrc.loopFrom. */
  loopFrom: number;
  tracks: CompiledTrack[];
}

const EASE_CODE: Record<Ease, number> = { lin: 0, in: 1, out: 2, io: 3, step: 4, back: 5 };
const DEG = Math.PI / 180;

/** Euler XYZ degrees (v' = Rz·Ry·Rx·v) → quaternion written to out[o..o+3]. */
export function eulerToQuat(rx: number, ry: number, rz: number, out: Float32Array | number[], o: number): void {
  const hx = rx * DEG * 0.5;
  const hy = ry * DEG * 0.5;
  const hz = rz * DEG * 0.5;
  const cx = Math.cos(hx);
  const sx = Math.sin(hx);
  const cy = Math.cos(hy);
  const sy = Math.sin(hy);
  const cz = Math.cos(hz);
  const sz = Math.sin(hz);
  // q = qz * qy * qx
  out[o] = sx * cy * cz - cx * sy * sz;
  out[o + 1] = cx * sy * cz + sx * cy * sz;
  out[o + 2] = cx * cy * sz - sx * sy * cz;
  out[o + 3] = cx * cy * cz + sx * sy * sz;
}

export function compileClip(src: ClipSrc, boneIndex: ReadonlyMap<string, number>, maxBone: number): CompiledClip {
  const tracks: CompiledTrack[] = [];
  for (const name of Object.keys(src.tracks)) {
    const keys = src.tracks[name] as Key[];
    if (!keys || keys.length === 0) continue;
    let bone = name;
    let kind = TRACK_ROT;
    if (name.endsWith('.p')) {
      bone = name.slice(0, -2);
      kind = TRACK_POS;
    } else if (name.endsWith('.s')) {
      bone = name.slice(0, -2);
      kind = TRACK_SCALE;
    }
    const bi = boneIndex.get(bone);
    if (bi === undefined || bi >= maxBone) continue;
    const sorted = keys.slice().sort((a, b) => a[0] - b[0]);
    const n = sorted.length;
    const stride = kind === TRACK_ROT ? 4 : 3;
    const times = new Float32Array(n);
    const values = new Float32Array(n * stride);
    const ease = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const k = sorted[i] as Key;
      times[i] = k[0];
      ease[i] = EASE_CODE[k[4] ?? 'io'] ?? 3;
      if (kind === TRACK_ROT) {
        eulerToQuat(k[1], k[2], k[3], values, i * 4);
        if (i > 0) {
          // keep neighbouring keys in the same hemisphere so nlerp takes the short way
          const o = i * 4;
          const p = o - 4;
          const dot = (values[o] as number) * (values[p] as number) + (values[o + 1] as number) * (values[p + 1] as number) + (values[o + 2] as number) * (values[p + 2] as number) + (values[o + 3] as number) * (values[p + 3] as number);
          if (dot < 0) {
            values[o] = -(values[o] as number);
            values[o + 1] = -(values[o + 1] as number);
            values[o + 2] = -(values[o + 2] as number);
            values[o + 3] = -(values[o + 3] as number);
          }
        }
      } else {
        values[i * 3] = k[1];
        values[i * 3 + 1] = k[2];
        values[i * 3 + 2] = k[3];
      }
    }
    tracks.push({ bone: bi, kind, count: n, times, values, ease, lower: /^(thigh|shin|foot|leg_)/.test(bone) });
  }
  return {
    src,
    dur: Math.max(1e-3, src.dur),
    loop: !!src.loop,
    hold: !!src.hold,
    impact: src.impact !== undefined ? src.impact : src.dur * 0.4,
    stride: src.stride ?? 0,
    loopFrom: src.loopFrom !== undefined && src.loopFrom < src.dur ? src.loopFrom : -1,
    tracks,
  };
}

function applyEase(u: number, code: number): number {
  switch (code) {
    case 0:
      return u;
    case 1:
      return u * u;
    case 2:
      return 1 - (1 - u) * (1 - u);
    case 4:
      return u < 1 ? 0 : 1;
    case 5: {
      const c = u - 1;
      return 1 + 2.70158 * c * c * c + 1.70158 * c * c;
    }
    default:
      return u * u * (3 - 2 * u);
  }
}

/**
 * Sample a clip at `time` (seconds) into a pose buffer. weight >= 1 overwrites the animated channels, otherwise
 * the sample is blended over what is already in the pose. `lowerScale` additionally scales leg tracks.
 * Deterministic and allocation-free.
 */
export function sampleClip(clip: CompiledClip, time: number, pose: Float32Array, weightIn: number, lowerScale = 1): void {
  if (weightIn <= 0) return;
  let t = time;
  if (clip.loop) {
    t = t % clip.dur;
    if (t < 0) t += clip.dur;
  } else if (t > clip.dur) t = clip.dur;
  else if (t < 0) t = 0;
  const tracks = clip.tracks;
  for (let ti = 0; ti < tracks.length; ti++) {
    const tr = tracks[ti] as CompiledTrack;
    const weight = tr.lower ? weightIn * lowerScale : weightIn;
    if (weight <= 0.001) continue;
    const full = weight >= 0.999;
    const times = tr.times;
    const n = tr.count;
    let i1 = 0;
    while (i1 < n && (times[i1] as number) <= t) i1++;
    let i0 = i1 - 1;
    let u = 0;
    if (i0 < 0) {
      i0 = 0;
      i1 = 0;
    } else if (i1 >= n) {
      i1 = n - 1;
      i0 = i1;
    } else {
      const t0 = times[i0] as number;
      const t1 = times[i1] as number;
      u = t1 > t0 ? (t - t0) / (t1 - t0) : 0;
      u = applyEase(u, tr.ease[i1] as number);
    }
    const v = tr.values;
    const po = tr.bone * POSE_STRIDE;
    if (tr.kind === TRACK_ROT) {
      const a = i0 * 4;
      const b = i1 * 4;
      let x = (v[a] as number) + ((v[b] as number) - (v[a] as number)) * u;
      let y = (v[a + 1] as number) + ((v[b + 1] as number) - (v[a + 1] as number)) * u;
      let z = (v[a + 2] as number) + ((v[b + 2] as number) - (v[a + 2] as number)) * u;
      let w = (v[a + 3] as number) + ((v[b + 3] as number) - (v[a + 3] as number)) * u;
      if (!full) {
        const px = pose[po] as number;
        const py = pose[po + 1] as number;
        const pz = pose[po + 2] as number;
        const pw = pose[po + 3] as number;
        const s = px * x + py * y + pz * z + pw * w < 0 ? -weight : weight;
        const k = 1 - weight;
        x = px * k + x * s;
        y = py * k + y * s;
        z = pz * k + z * s;
        w = pw * k + w * s;
      }
      const l = Math.sqrt(x * x + y * y + z * z + w * w) || 1;
      pose[po] = x / l;
      pose[po + 1] = y / l;
      pose[po + 2] = z / l;
      pose[po + 3] = w / l;
    } else {
      const a = i0 * 3;
      const b = i1 * 3;
      const off = tr.kind === TRACK_POS ? 4 : 7;
      const x = (v[a] as number) + ((v[b] as number) - (v[a] as number)) * u;
      const y = (v[a + 1] as number) + ((v[b + 1] as number) - (v[a + 1] as number)) * u;
      const z = (v[a + 2] as number) + ((v[b + 2] as number) - (v[a + 2] as number)) * u;
      if (full) {
        pose[po + off] = x;
        pose[po + off + 1] = y;
        pose[po + off + 2] = z;
      } else {
        pose[po + off] = (pose[po + off] as number) + (x - (pose[po + off] as number)) * weight;
        pose[po + off + 1] = (pose[po + off + 1] as number) + (y - (pose[po + off + 1] as number)) * weight;
        pose[po + off + 2] = (pose[po + off + 2] as number) + (z - (pose[po + off + 2] as number)) * weight;
      }
    }
  }
}

/** Blend pose buffers: out = lerp(a, b, t) with quaternion nlerp. `out` may alias `b`. */
export function blendPoses(a: Float32Array, b: Float32Array, t: number, out: Float32Array, count: number): void {
  const k = 1 - t;
  for (let i = 0, o = 0; i < count; i++, o += POSE_STRIDE) {
    const ax = a[o] as number;
    const ay = a[o + 1] as number;
    const az = a[o + 2] as number;
    const aw = a[o + 3] as number;
    const bx = b[o] as number;
    const by = b[o + 1] as number;
    const bz = b[o + 2] as number;
    const bw = b[o + 3] as number;
    const s = ax * bx + ay * by + az * bz + aw * bw < 0 ? -t : t;
    const x = ax * k + bx * s;
    const y = ay * k + by * s;
    const z = az * k + bz * s;
    const w = aw * k + bw * s;
    const l = Math.sqrt(x * x + y * y + z * z + w * w) || 1;
    out[o] = x / l;
    out[o + 1] = y / l;
    out[o + 2] = z / l;
    out[o + 3] = w / l;
    for (let c = 4; c < POSE_STRIDE; c++) out[o + c] = (a[o + c] as number) * k + (b[o + c] as number) * t;
  }
}

/** pose.q[bone] = pose.q[bone] * q  (rotation in the bone's local frame, applied before the existing one). */
export function postRotate(pose: Float32Array, bone: number, qx: number, qy: number, qz: number, qw: number): void {
  const o = bone * POSE_STRIDE;
  const ax = pose[o] as number;
  const ay = pose[o + 1] as number;
  const az = pose[o + 2] as number;
  const aw = pose[o + 3] as number;
  pose[o] = aw * qx + ax * qw + ay * qz - az * qy;
  pose[o + 1] = aw * qy - ax * qz + ay * qw + az * qx;
  pose[o + 2] = aw * qz + ax * qy - ay * qx + az * qw;
  pose[o + 3] = aw * qw - ax * qx - ay * qy - az * qz;
}

/** pose.q[bone] = q * pose.q[bone]  (rotation in the parent frame, applied after the existing one). */
export function preRotate(pose: Float32Array, bone: number, qx: number, qy: number, qz: number, qw: number): void {
  const o = bone * POSE_STRIDE;
  const bx = pose[o] as number;
  const by = pose[o + 1] as number;
  const bz = pose[o + 2] as number;
  const bw = pose[o + 3] as number;
  pose[o] = qw * bx + qx * bw + qy * bz - qz * by;
  pose[o + 1] = qw * by - qx * bz + qy * bw + qz * bx;
  pose[o + 2] = qw * bz + qx * by - qy * bx + qz * bw;
  pose[o + 3] = qw * bw - qx * bx - qy * by - qz * bz;
}

/** Rotate a bone by small Euler angles (radians) in its parent frame: Rz·Ry·Rx applied after the pose. */
export function addEuler(pose: Float32Array, bone: number, rx: number, ry: number, rz: number): void {
  if (bone < 0) return;
  const hx = rx * 0.5;
  const hy = ry * 0.5;
  const hz = rz * 0.5;
  const cx = Math.cos(hx);
  const sx = Math.sin(hx);
  const cy = Math.cos(hy);
  const sy = Math.sin(hy);
  const cz = Math.cos(hz);
  const sz = Math.sin(hz);
  preRotate(pose, bone, sx * cy * cz - cx * sy * sz, cx * sy * cz + sx * cy * sz, cx * cy * sz - sx * sy * cz, cx * cy * cz + sx * sy * sz);
}

// ── authoring helpers (pure data transforms) ──────────────────────────────────────────────────────────────

/** Mirror a clip left ↔ right: swaps `_L`/`_R` tracks and negates ry / rz (rotations) and x (positions). */
export function mirrorClip(src: ClipSrc): ClipSrc {
  const tracks: Record<string, Key[]> = {};
  for (const name of Object.keys(src.tracks)) {
    const isPos = name.endsWith('.p');
    const isScale = name.endsWith('.s');
    const bone = isPos || isScale ? name.slice(0, -2) : name;
    const target = mirrorBoneName(bone) + (isPos ? '.p' : isScale ? '.s' : '');
    tracks[target] = (src.tracks[name] as Key[]).map((k) => {
      if (isScale) return [k[0], k[1], k[2], k[3], k[4]] as Key;
      if (isPos) return [k[0], -k[1], k[2], k[3], k[4]] as Key;
      return [k[0], k[1], -k[2], -k[3], k[4]] as Key;
    });
  }
  return { ...src, tracks };
}

/** Copy of a clip with different timing / flags. */
export function retime(src: ClipSrc, scale: number, patch?: Partial<ClipSrc>): ClipSrc {
  const tracks: Record<string, Key[]> = {};
  for (const name of Object.keys(src.tracks)) tracks[name] = (src.tracks[name] as Key[]).map((k) => [k[0] * scale, k[1], k[2], k[3], k[4]] as Key);
  return { ...src, dur: src.dur * scale, impact: src.impact !== undefined ? src.impact * scale : undefined, ...patch, tracks: { ...tracks, ...(patch?.tracks ?? {}) } };
}

/** Merge extra tracks into a clip (later tracks replace earlier ones). */
export function withTracks(src: ClipSrc, tracks: Record<string, Key[]>, patch?: Partial<ClipSrc>): ClipSrc {
  return { ...src, ...patch, tracks: { ...src.tracks, ...tracks } };
}

/**
 * Sinusoidal loop keys: value(t) = base + amp · cos(2π (t/dur − phase)), sampled at `n` + 1 points.
 * Use for walk cycles, bobbing, breathing.
 */
export function osc(dur: number, base: [number, number, number], amp: [number, number, number], phase = 0, n = 8): Key[] {
  const keys: Key[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const c = Math.cos(Math.PI * 2 * (u - phase));
    keys.push([u * dur, base[0] + amp[0] * c, base[1] + amp[1] * c, base[2] + amp[2] * c, 'lin']);
  }
  return keys;
}
