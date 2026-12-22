/**
 * Secondary motion beyond the spring chains of the animator (no allocations per update):
 *
 *   hang   cloth on a leaning, turning, twisting body keeps pointing at the ground, lags behind fast turns, is thrown
 *          outwards by spins and is pushed by the legs below it
 *   rope   free chains (scarves, flails): a small Verlet rope in model space. The frame of the figure moves and turns
 *          around it, so a scarf really trails behind the run and a flail keeps swinging when the hand stops
 */
import { POSE_STRIDE, WORLD_STRIDE } from '../models/rig';
import type { Rig, RigChain } from '../models/rig';

/** Floats per chain with `hang`: previous local swing about X / Z, previous parent yaw, valid flag. */
export const HANG_STATE = 4;
/** Floats per rope bone: position and previous position of the bone's far end. */
export const ROPE_STATE = 6;

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

/** Result of hangTargets(): swing about X and Z the chain needs to point at the ground, and how it changed. */
export const hang = { a1: 0, a2: 0, d1: 0, d2: 0, yawRate: 0 };

/**
 * Where the ground is for a vertical chain, seen from its parent bone. `world` must hold the current pose. The state
 * block `st[o..]` remembers the last frame for the lag.
 */
export function hangTargets(c: RigChain, world: Float32Array, st: Float32Array, o: number, dt: number): void {
  const w = c.parent * WORLD_STRIDE;
  const xx = world[w] as number;
  const xy = world[w + 1] as number;
  const xz = world[w + 2] as number;
  const yx = world[w + 3] as number;
  const yy = world[w + 4] as number;
  const yz = world[w + 5] as number;
  const zx = world[w + 6] as number;
  const zy = world[w + 7] as number;
  const zz = world[w + 8] as number;
  // heading of the parent from its side axis: stays valid when the body bends forward
  const l = Math.sqrt(xx * xx + xz * xz) || 1;
  const cy = xx / l;
  const sy = -xz / l;
  const d = c.dir;
  // rest direction turned with the heading only …
  const wx = cy * d[0] + sy * d[2];
  const wy = d[1];
  const wz = -sy * d[0] + cy * d[2];
  // … seen in the parent's frame
  const lx = xx * wx + xy * wy + xz * wz;
  const ly = yx * wx + yy * wy + yz * wz;
  const lz = zx * wx + zy * wy + zz * wz;
  let a1 = Math.atan2(-lz, -ly) - Math.atan2(-d[2], -d[1]);
  if (a1 > Math.PI) a1 -= Math.PI * 2;
  else if (a1 < -Math.PI) a1 += Math.PI * 2;
  const a2 = Math.asin(clamp(lx, -1, 1)) - Math.asin(clamp(d[0], -1, 1));
  const yaw = Math.atan2(sy, cy);
  if (st[o + 3] === 0) {
    hang.d1 = 0;
    hang.d2 = 0;
    hang.yawRate = 0;
  } else {
    hang.d1 = clamp(a1 - (st[o] as number), -0.5, 0.5);
    hang.d2 = clamp(a2 - (st[o + 1] as number), -0.5, 0.5);
    let dy = yaw - (st[o + 2] as number);
    if (dy > Math.PI) dy -= Math.PI * 2;
    else if (dy < -Math.PI) dy += Math.PI * 2;
    hang.yawRate = dt > 1e-4 ? clamp(dy / dt, -16, 16) : 0;
  }
  st[o] = a1;
  st[o + 1] = a2;
  st[o + 2] = yaw;
  st[o + 3] = 1;
  hang.a1 = clamp(a1, -1.5, 1.5);
  hang.a2 = clamp(a2, -1.2, 1.2);
}

/** Forward swing of a thigh (radians, + = forwards) from its local rotation in the pose. */
export function thighSwing(pose: Float32Array, bone: number): number {
  const o = bone * POSE_STRIDE;
  const x = pose[o] as number;
  const y = pose[o + 1] as number;
  const z = pose[o + 2] as number;
  const w = pose[o + 3] as number;
  // −Y axis of the thigh in the hips' frame
  return Math.atan2(-2 * (y * z + w * x), 1 - 2 * (x * x + z * z));
}

/** Motion of the figure during this frame, in its own frame: metres forward / left, radians turned left. */
export interface FrameMotion {
  forward: number;
  side: number;
  turn: number;
}

const rot = new Float32Array(9);

/**
 * Advance one rope and write the local rotations of its bones into the pose.
 * `st[o..]` holds ROPE_STATE floats per bone; `fresh` starts it in its rest shape.
 */
export function updateRope(rig: Rig, c: RigChain, pose: Float32Array, world: Float32Array, st: Float32Array, o: number, fresh: boolean, dt: number, mo: FrameMotion, t: number): void {
  const rope = c.rope;
  if (!rope) return;
  const n = c.bones.length;
  const len = c.segLen;
  const w = c.parent * WORLD_STRIDE;
  const m = world;
  // anchor = first bone of the chain
  const r0 = (c.bones[0] as number) * 3;
  const rx = rig.restLocal[r0] as number;
  const ry = rig.restLocal[r0 + 1] as number;
  const rz = rig.restLocal[r0 + 2] as number;
  const ax = (m[w] as number) * rx + (m[w + 3] as number) * ry + (m[w + 6] as number) * rz + (m[w + 9] as number);
  const ay = (m[w + 1] as number) * rx + (m[w + 4] as number) * ry + (m[w + 7] as number) * rz + (m[w + 10] as number);
  const az = (m[w + 2] as number) * rx + (m[w + 5] as number) * ry + (m[w + 8] as number) * rz + (m[w + 11] as number);
  const d = c.dir;
  const dx = (m[w] as number) * d[0] + (m[w + 3] as number) * d[1] + (m[w + 6] as number) * d[2];
  const dy = (m[w + 1] as number) * d[0] + (m[w + 4] as number) * d[1] + (m[w + 7] as number) * d[2];
  const dz = (m[w + 2] as number) * d[0] + (m[w + 5] as number) * d[1] + (m[w + 8] as number) * d[2];
  if (fresh) {
    for (let i = 0; i < n; i++) {
      const p = o + i * ROPE_STATE;
      st[p] = st[p + 3] = ax + dx * len * (i + 1);
      st[p + 1] = st[p + 4] = ay + dy * len * (i + 1);
      st[p + 2] = st[p + 5] = az + dz * len * (i + 1);
    }
  } else if (dt > 0) {
    // the world slides and turns past the figure
    const ct = Math.cos(-mo.turn);
    const sn = Math.sin(-mo.turn);
    const fx = clamp(mo.side, -0.6, 0.6);
    const fz = clamp(mo.forward, -0.6, 0.6);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 6; k += 3) {
        const p = o + i * ROPE_STATE + k;
        const x = (st[p] as number) - fx;
        const z = (st[p + 2] as number) - fz;
        st[p] = ct * x + sn * z;
        st[p + 2] = -sn * x + ct * z;
      }
    }
    const steps = clamp(Math.round(dt * 90), 1, 4);
    const h = Math.min(dt, 0.07) / steps;
    const keep = Math.exp(-rope.air * h);
    const g = rope.gravity * h * h;
    const shape = 1 - Math.exp(-rope.shape * h);
    for (let s = 0; s < steps; s++) {
      const flutter = rope.flutter * h * h;
      for (let i = 0; i < n; i++) {
        const p = o + i * ROPE_STATE;
        const x = st[p] as number;
        const y = st[p + 1] as number;
        const z = st[p + 2] as number;
        const wave = Math.sin(t * 5.2 - i * 1.1) * flutter;
        st[p] = x + (x - (st[p + 3] as number)) * keep + wave;
        st[p + 1] = y + (y - (st[p + 4] as number)) * keep - g + wave * 0.6 * Math.sin(t * 3.1 + i);
        st[p + 2] = z + (z - (st[p + 5] as number)) * keep;
        st[p + 3] = x;
        st[p + 4] = y;
        st[p + 5] = z;
      }
      if (shape > 0) {
        // pull towards the rest shape at the anchor, weaker towards the end
        for (let i = 0; i < n; i++) {
          const p = o + i * ROPE_STATE;
          const k = shape * (1 - i / n);
          const l = len * (i + 1);
          st[p] = (st[p] as number) + (ax + dx * l - (st[p] as number)) * k;
          st[p + 1] = (st[p + 1] as number) + (ay + dy * l - (st[p + 1] as number)) * k;
          st[p + 2] = (st[p + 2] as number) + (az + dz * l - (st[p + 2] as number)) * k;
        }
      }
      // out of the body, off the ground
      const rad = rope.body;
      for (let i = 0; i < n; i++) {
        const p = o + i * ROPE_STATE;
        if ((st[p + 1] as number) < rope.floor) st[p + 1] = rope.floor;
        if (rad > 0) {
          const x = st[p] as number;
          const z = st[p + 2] as number;
          const q = x * x + z * z;
          if (q < rad * rad && (st[p + 1] as number) < 1.55) {
            const k = rad / (Math.sqrt(q) || 1e-3);
            st[p] = x * k;
            st[p + 2] = z * k;
          }
        }
      }
      // segment lengths, heavy end: the last link moves less than its neighbour
      for (let it = 0; it < 5; it++) {
        let px = ax;
        let py = ay;
        let pz = az;
        for (let i = 0; i < n; i++) {
          const p = o + i * ROPE_STATE;
          const ex = (st[p] as number) - px;
          const ey = (st[p + 1] as number) - py;
          const ez = (st[p + 2] as number) - pz;
          const l = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1e-4;
          const e = (l - len) / l;
          const heavy = i === n - 1 ? rope.weight : 0.5;
          const own = i === 0 ? 1 : 1 - heavy;
          st[p] = (st[p] as number) - ex * e * own;
          st[p + 1] = (st[p + 1] as number) - ey * e * own;
          st[p + 2] = (st[p + 2] as number) - ez * e * own;
          if (i > 0) {
            const q = p - ROPE_STATE;
            st[q] = (st[q] as number) + ex * e * heavy;
            st[q + 1] = (st[q + 1] as number) + ey * e * heavy;
            st[q + 2] = (st[q + 2] as number) + ez * e * heavy;
          }
          px = st[p] as number;
          py = st[p + 1] as number;
          pz = st[p + 2] as number;
        }
      }
    }
  }
  // positions → local rotations: each bone takes the shortest turn from the rest direction, seen from its parent
  for (let k = 0; k < 9; k++) rot[k] = m[w + k] as number;
  let px = ax;
  let py = ay;
  let pz = az;
  for (let i = 0; i < n; i++) {
    const p = o + i * ROPE_STATE;
    let ex = (st[p] as number) - px;
    let ey = (st[p + 1] as number) - py;
    let ez = (st[p + 2] as number) - pz;
    const l = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1e-4;
    ex /= l;
    ey /= l;
    ez /= l;
    px = st[p] as number;
    py = st[p + 1] as number;
    pz = st[p + 2] as number;
    const lx = (rot[0] as number) * ex + (rot[1] as number) * ey + (rot[2] as number) * ez;
    const ly = (rot[3] as number) * ex + (rot[4] as number) * ey + (rot[5] as number) * ez;
    const lz = (rot[6] as number) * ex + (rot[7] as number) * ey + (rot[8] as number) * ez;
    let qx = d[1] * lz - d[2] * ly;
    let qy = d[2] * lx - d[0] * lz;
    let qz = d[0] * ly - d[1] * lx;
    let qw = 1 + d[0] * lx + d[1] * ly + d[2] * lz;
    if (qw < 1e-3) {
      // folded back completely: turn about any axis across the rest direction
      qx = d[1];
      qy = -d[0];
      qz = 0;
      if (qx * qx + qy * qy < 1e-4) qx = 1;
      qw = 0;
    }
    const q = 1 / Math.sqrt(qx * qx + qy * qy + qz * qz + qw * qw);
    qx *= q;
    qy *= q;
    qz *= q;
    qw *= q;
    const b = (c.bones[i] as number) * POSE_STRIDE;
    pose[b] = qx;
    pose[b + 1] = qy;
    pose[b + 2] = qz;
    pose[b + 3] = qw;
    // rot ← rot · q
    const l00 = 1 - 2 * (qy * qy + qz * qz);
    const l10 = 2 * (qx * qy + qw * qz);
    const l20 = 2 * (qx * qz - qw * qy);
    const l01 = 2 * (qx * qy - qw * qz);
    const l11 = 1 - 2 * (qx * qx + qz * qz);
    const l21 = 2 * (qy * qz + qw * qx);
    const l02 = 2 * (qx * qz + qw * qy);
    const l12 = 2 * (qy * qz - qw * qx);
    const l22 = 1 - 2 * (qx * qx + qy * qy);
    for (let k = 0; k < 3; k++) {
      const a = rot[k] as number;
      const e = rot[3 + k] as number;
      const f = rot[6 + k] as number;
      rot[k] = a * l00 + e * l10 + f * l20;
      rot[3 + k] = a * l01 + e * l11 + f * l21;
      rot[6 + k] = a * l02 + e * l12 + f * l22;
    }
  }
}
