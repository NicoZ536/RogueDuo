/**
 * Per-instance animation evaluation (no allocations per update):
 *
 *   base layer    idle ⊕ walk ⊕ run blended by ground speed; foot-cycle phase advances with distance travelled
 *   grip overlay  arm pose for the held item
 *   state loops   stunned / downed / death (held)
 *   action layer  clip for ViewEntity.anim, restarted on animSeq change, time-warped so the clip's impact marker
 *                 lands exactly at animDur (the sim's wind-up), blended out at its end
 *   transitions   every discrete change cross-fades from a snapshot of the previous final pose
 *   additive      breathing, lean into movement, hit flinch spring, hover bob, spring chains (cape / hair / tail),
 *                 spinners (orbiting runes)
 */
import { ANIM_IDS } from '../../data/types';
import type { ModelTemplate } from '../models/builder';
import { POSE_STRIDE, WORLD_STRIDE, computeWorld, resetPose, writeBoneMatrices } from '../models/rig';
import type { Rig, RigChain } from '../models/rig';
import { addEuler, blendPoses, postRotate, sampleClip } from './clip';
import type { CompiledClip } from './clip';
import { clipSetFor, getCompiledClip, getGripClip } from './clipsets';
import { HANG_STATE, ROPE_STATE, hang, hangTargets, thighSwing, updateRope } from './cloth';
import type { FrameMotion } from './cloth';

const A_IDLE = 0;
const A_WALK = 1;
const A_RUN = 2;
const A_HIT = ANIM_IDS.indexOf('hit');
const A_STUNNED = ANIM_IDS.indexOf('stunned');
const A_DEATH = ANIM_IDS.indexOf('death');
const A_DOWNED = ANIM_IDS.indexOf('downed');

const MODE_NORMAL = 0;
const MODE_DOWNED = 1;
const MODE_DEAD = 2;

const DEG = Math.PI / 180;

/** Default locomotion speeds (m/s at scale 1) and lean (degrees) per archetype. */
const LOCO_DEFAULTS: Record<string, { walk: number; run: number; lean: number }> = {
  humanoid: { walk: 1.7, run: 4.4, lean: 9 },
  heavy: { walk: 1.4, run: 3.4, lean: 6 },
  construct: { walk: 1.3, run: 3.0, lean: 3 },
  quadruped: { walk: 1.8, run: 5.2, lean: 7 },
  floater: { walk: 1.5, run: 4.0, lean: 8 },
  serpent: { walk: 1.5, run: 4.0, lean: 4 },
  insectoid: { walk: 1.6, run: 4.5, lean: 3 },
  plant: { walk: 0.8, run: 2.0, lean: 2 },
  blob: { walk: 1.2, run: 3.0, lean: 0 },
  winged: { walk: 2.0, run: 5.0, lean: 16 },
};

/** Inputs for one animation update (plain numbers so callers can reuse one object). */
export interface AnimInput {
  /** Index into ANIM_IDS reported by the sim. */
  anim: number;
  animSeq: number;
  animDur: number;
  /** Seconds from the start of the action to its contact; negative = unknown, animDur is used (see entities/impact.ts). */
  windup?: number;
  animTime: number;
  /** Velocity in the model's local frame, already divided by the visual scale (m/s): forward (+Z), left (+X). */
  forward: number;
  side: number;
  /** Yaw rate of the visual in rad/s (positive = turning left). */
  turnRate: number;
  mode: number; // MODE_*
  stunned: boolean;
  frozen: boolean;
}

export function createAnimInput(): AnimInput {
  return { anim: 0, animSeq: 0, animDur: 0, windup: -1, animTime: 0, forward: 0, side: 0, turnRate: 0, mode: 0, stunned: false, frozen: false };
}

export const AnimMode = { Normal: MODE_NORMAL, Downed: MODE_DOWNED, Dead: MODE_DEAD } as const;

function smooth01(v: number, lo: number, hi: number): number {
  if (hi <= lo) return v >= hi ? 1 : 0;
  let t = (v - lo) / (hi - lo);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return t * t * (3 - 2 * t);
}

export class Animator {
  readonly rig: Rig;
  readonly pose: Float32Array;
  readonly world: Float32Array;
  /** Seconds since death started (dissolve timing). */
  deadTime = 0;
  /** Length of the death clip in seconds after tempo. */
  deathLength = 1;
  /** Extra uniform playback multiplier (hit stop = 0). */
  timeScale = 1;

  private readonly last: Float32Array;
  private readonly snap: Float32Array;
  private set: string;
  private idle: CompiledClip;
  private walk: CompiledClip;
  private run: CompiledClip;
  /** Boss phase whose clip set is in use (−1 = the model's own set), see ModelAnimHints.phases. */
  private form = -1;
  private readonly grip: CompiledClip | null;
  private readonly walkSpeed: number;
  private readonly runSpeed: number;
  private readonly lean: number;
  private readonly hover: number;
  private readonly bob: number;
  private readonly idleScale: number;
  private readonly tempo: number;
  private readonly chainState: Float32Array;
  /** Hanging cloth (one block per chain) followed by the ropes (one block per bone); null = rig has neither. */
  private readonly clothState: Float32Array | null;
  private readonly motion: FrameMotion = { forward: 0, side: 0, turn: 0 };
  private readonly thighL: number;
  private readonly thighR: number;
  private clothFresh = true;
  private lastTau = 0;
  private seed = 0;
  private started = false;
  private idleT = 0;
  private phase = 0;
  private walkW = 0;
  private runW = 0;
  private curAnim = -1;
  private curSeq = -1;
  private mode = MODE_NORMAL;
  private action: CompiledClip | null = null;
  private localAnim = -1;
  private localT = 0;
  private localClip: CompiledClip | null = null;
  private stunW = 0;
  private transT = 1;
  private transDur = 0;
  private leanX = 0;
  private leanZ = 0;
  private flX = 0;
  private flZ = 0;
  private flVX = 0;
  private flVZ = 0;
  private clock = 0;

  constructor(readonly template: ModelTemplate) {
    const rig = template.rig;
    this.rig = rig;
    this.pose = new Float32Array(rig.count * POSE_STRIDE);
    this.last = new Float32Array(rig.count * POSE_STRIDE);
    this.snap = new Float32Array(rig.count * POSE_STRIDE);
    this.world = new Float32Array(rig.count * WORLD_STRIDE);
    const hints = template.recipe.anim;
    this.set = clipSetFor(rig.archetype, template.clipSet ?? hints?.set);
    this.idle = getCompiledClip(this.set, A_IDLE, rig);
    this.walk = getCompiledClip(this.set, A_WALK, rig);
    this.run = getCompiledClip(this.set, A_RUN, rig);
    // a move set made for the held item already carries it in its idle / walk / run
    this.grip = template.clipSet !== undefined && this.set === template.clipSet ? null : getGripClip(template.grip, rig);
    const d = LOCO_DEFAULTS[rig.archetype] ?? { walk: 1.7, run: 4.4, lean: 8 };
    this.walkSpeed = hints?.walkSpeed ?? d.walk;
    this.runSpeed = Math.max(this.walkSpeed + 0.5, hints?.runSpeed ?? d.run);
    this.lean = (hints?.lean ?? d.lean) * DEG;
    this.hover = hints?.hover ?? 0;
    this.bob = hints?.bob ?? 0;
    this.idleScale = hints?.idleScale ?? 1;
    this.tempo = hints?.tempo ?? 1;
    let chainBones = 0;
    for (const c of rig.chains) chainBones += c.bones.length;
    this.chainState = new Float32Array(chainBones * 4);
    this.clothState = rig.chains.some((c) => c.hang > 0 || c.rope) ? new Float32Array(rig.chains.length * HANG_STATE + chainBones * ROPE_STATE) : null;
    this.thighL = rig.index.get('thigh_L') ?? -1;
    this.thighR = rig.index.get('thigh_R') ?? -1;
    const death = getCompiledClip(this.set, A_DEATH, rig);
    this.deathLength = death.dur / this.tempo;
    resetPose(this.pose, rig.count);
    resetPose(this.last, rig.count);
    resetPose(this.snap, rig.count);
  }

  /** Reuse for a new entity. `seed` de-synchronises idle phases between instances. */
  reset(seed: number): void {
    this.seed = (seed * 0.6180339) % 1;
    this.started = false;
    this.idleT = this.seed * 7;
    this.phase = this.seed;
    this.walkW = 0;
    this.runW = 0;
    this.curAnim = -1;
    this.curSeq = -1;
    this.mode = MODE_NORMAL;
    this.action = null;
    this.localAnim = -1;
    this.localClip = null;
    this.stunW = 0;
    this.transT = 1;
    this.leanX = 0;
    this.leanZ = 0;
    this.flX = this.flZ = this.flVX = this.flVZ = 0;
    this.deadTime = 0;
    this.timeScale = 1;
    this.chainState.fill(0);
    this.clothState?.fill(0);
    this.clothFresh = true;
  }

  /** Play a one-shot clip that is not driven by the sim (spawn, local hit reaction). Sim actions override it. */
  playLocal(animIndex: number): void {
    this.localAnim = animIndex;
    this.localT = 0;
    this.localClip = getCompiledClip(this.set, animIndex, this.rig);
    this.beginTransition(0.06);
  }

  /** Switch to the clip set of a boss phase (0-based). Cross-fades; without `phases` in the recipe nothing happens. */
  setForm(phase: number): void {
    const sets = this.template.recipe.anim?.phases;
    if (!sets || phase === this.form || sets.length === 0) return;
    this.form = phase;
    const rig = this.rig;
    this.set = clipSetFor(rig.archetype, sets[Math.max(0, Math.min(sets.length - 1, phase))]);
    this.idle = getCompiledClip(this.set, A_IDLE, rig);
    this.walk = getCompiledClip(this.set, A_WALK, rig);
    this.run = getCompiledClip(this.set, A_RUN, rig);
    this.action = null;
    this.localClip = null;
    this.localAnim = -1;
    this.curSeq = -1;
    this.beginTransition(0.7);
  }

  /** Additive hit reaction. (pushX, pushZ) = push direction in model space, strength ~1 for a normal hit. */
  flinch(pushX: number, pushZ: number, strength: number): void {
    const s = Math.min(2.2, strength) * 5.5;
    this.flVX += pushZ * s;
    this.flVZ += -pushX * s;
  }

  private beginTransition(dur: number): void {
    if (!this.started) return;
    this.snap.set(this.last);
    this.transT = 0;
    this.transDur = dur;
  }

  /** Clip time for an action started `t` seconds ago with a planned wind-up of `windup` seconds. */
  static warp(clip: CompiledClip, t: number, windup: number, tempo: number): number {
    if (clip.loop) return t * tempo;
    if (windup > 1e-3 && clip.impact > 1e-3) {
      if (t <= windup) return (t * clip.impact) / windup;
      return clip.impact + (t - windup) * tempo;
    }
    return t * tempo;
  }

  /**
   * Advance and evaluate. Writes the skinning matrices into `boneMatrices` (16 floats per bone).
   * `dt` may cover several display frames (animation LOD).
   */
  update(dtIn: number, input: AnimInput, boneMatrices: Float32Array): void {
    const rig = this.rig;
    const pose = this.pose;
    const dt = dtIn * this.timeScale;
    if (input.frozen && this.started && input.mode !== MODE_DEAD) {
      // frozen solid: keep the pose, only keep skinning valid
      return;
    }
    this.clock += dt;

    // ── discrete state changes ────────────────────────────────────────────────────────────────────────
    if (input.mode !== this.mode) {
      this.beginTransition(input.mode === MODE_DEAD ? 0.08 : 0.14);
      this.mode = input.mode;
      if (this.mode === MODE_DEAD) this.deadTime = 0;
      this.action = null;
      this.localAnim = -1;
      this.localClip = null;
    }
    if (input.anim !== this.curAnim || input.animSeq !== this.curSeq) {
      const loco = input.anim <= A_RUN;
      const done = this.action;
      // the sim is through with the action: let the blow run out instead of dropping the pose
      if (loco && done && !done.loop && !done.hold && done.loopFrom < 0 && this.lastTau > Math.max(0.02, done.impact) && this.lastTau < done.dur - 0.03 && !input.stunned) {
        this.localClip = done;
        this.localAnim = this.curAnim;
        this.localT = this.lastTau;
      } else if (this.curAnim !== -1 && !(loco && this.action === null)) this.beginTransition(loco ? 0.16 : 0.07);
      this.curAnim = input.anim;
      this.curSeq = input.animSeq;
      if (loco) this.action = null;
      else {
        this.action = getCompiledClip(this.set, input.anim, rig);
        this.localAnim = -1;
        this.localClip = null;
      }
    }

    // ── locomotion state ──────────────────────────────────────────────────────────────────────────────
    const fwd = input.forward;
    const side = input.side;
    const speed = Math.sqrt(fwd * fwd + side * side);
    const k = 1 - Math.exp(-12 * dt);
    this.walkW += (smooth01(speed, 0.08, this.walkSpeed * 0.55) - this.walkW) * k;
    this.runW += (smooth01(speed, this.walkSpeed * 1.1, this.runSpeed * 0.85) - this.runW) * k;
    const strideW = this.walk.stride > 0 ? this.walk.stride : 1.4;
    const strideR = this.run.stride > 0 ? this.run.stride : strideW * 1.8;
    const stride = strideW + (strideR - strideW) * this.runW;
    const backwards = fwd < -0.35 * speed && speed > 0.2;
    this.phase += ((backwards ? -speed : speed) / stride) * dt;
    this.phase -= Math.floor(this.phase);
    this.idleT += dt;

    // ── base pose ─────────────────────────────────────────────────────────────────────────────────────
    resetPose(pose, rig.count);
    if (this.mode === MODE_DEAD) {
      this.deadTime += dt;
      sampleClip(getCompiledClip(this.set, A_DEATH, rig), this.deadTime * this.tempo, pose, 1);
    } else if (this.mode === MODE_DOWNED) {
      const downed = getCompiledClip(this.set, A_DOWNED, rig);
      // crawl: the loop runs faster while dragging itself along
      sampleClip(downed, this.idleT * (0.6 + Math.min(2, speed) * 0.9), pose, 1);
    } else {
      sampleClip(this.idle, this.idleT, pose, 1);
      if (this.walkW > 0.002) sampleClip(this.walk, this.phase * this.walk.dur, pose, this.walkW);
      if (this.runW > 0.002) sampleClip(this.run, this.phase * this.run.dur, pose, this.runW);
      if (this.grip) sampleClip(this.grip, 0, pose, 0.92);

      // stunned loop (status driven) when the sim does not send its own animation for it
      const wantStun = input.stunned && this.action === null ? 1 : 0;
      this.stunW += (wantStun - this.stunW) * (1 - Math.exp(-10 * dt));
      if (this.stunW > 0.01) sampleClip(getCompiledClip(this.set, A_STUNNED, rig), this.idleT, pose, this.stunW);

      // action from the sim
      const action = this.action;
      if (action) {
        const contact = input.windup !== undefined && input.windup >= 0 ? Math.max(0.045, input.windup) : input.animDur;
        let tau = Animator.warp(action, Math.max(0, input.animTime), contact, this.tempo);
        this.lastTau = tau;
        let w = 1;
        if (action.loopFrom >= 0) {
          if (tau > action.dur) tau = action.loopFrom + ((tau - action.loopFrom) % (action.dur - action.loopFrom));
        } else if (!action.loop && !action.hold) {
          const out = Math.min(0.2, action.dur * 0.3);
          w = 1 - smooth01(tau, action.dur - out, action.dur);
        }
        // legs keep walking under upper-body actions while the character is moving
        if (w > 0.001) sampleClip(action, tau, pose, w, 1 - Math.max(this.walkW * 0.9, this.runW));
      } else if (this.localClip) {
        const c = this.localClip;
        this.localT += dt * this.tempo;
        const out = Math.min(0.2, c.dur * 0.3);
        const w = 1 - smooth01(this.localT, c.dur - out, c.dur);
        if (this.localT >= c.dur) {
          this.localClip = null;
          this.localAnim = -1;
        } else sampleClip(c, this.localT, pose, w, 1 - Math.max(this.walkW * 0.9, this.runW));
      }
    }

    // ── transition cross-fade ─────────────────────────────────────────────────────────────────────────
    if (this.transT < 1 && this.transDur > 0) {
      this.transT = Math.min(1, this.transT + dt / this.transDur);
      const u = this.transT * this.transT * (3 - 2 * this.transT);
      if (u < 1) blendPoses(this.snap, pose, u, pose, rig.count);
    }
    this.last.set(pose);
    this.started = true;

    // ── additive procedural layers ────────────────────────────────────────────────────────────────────
    const alive = this.mode === MODE_NORMAL;
    const sem = rig.sem;
    const t = this.clock + this.seed * 10;
    if (alive) {
      // breathing
      if (sem.chest >= 0) {
        const b = Math.sin(t * 1.7) * 0.016 * this.idleScale;
        const o = sem.chest * POSE_STRIDE;
        pose[o + 7] = (pose[o + 7] as number) * (1 + b * 0.6);
        pose[o + 8] = (pose[o + 8] as number) * (1 + b);
        pose[o + 9] = (pose[o + 9] as number) * (1 + b * 1.4);
      }
      // lean into movement and turns
      const lk = 1 - Math.exp(-8 * dt);
      const fr = Math.max(-1, Math.min(1, fwd / this.runSpeed));
      const sr = Math.max(-1, Math.min(1, side / this.runSpeed));
      const turn = Math.max(-1, Math.min(1, input.turnRate / 9));
      this.leanX += (this.lean * fr - this.leanX) * lk;
      this.leanZ += (-this.lean * 0.8 * sr - this.lean * 0.7 * turn * Math.min(1, speed / this.walkSpeed) - this.leanZ) * lk;
      if (Math.abs(this.leanX) > 1e-4 || Math.abs(this.leanZ) > 1e-4) addEuler(pose, sem.root, this.leanX, 0, this.leanZ);
    }
    // hit flinch spring (also on corpses mid-fall it simply decays)
    {
      const steps = dt > 0.034 ? 2 : 1;
      const h = dt / steps;
      for (let s = 0; s < steps; s++) {
        this.flVX += (-170 * this.flX - 15 * this.flVX) * h;
        this.flVZ += (-170 * this.flZ - 15 * this.flVZ) * h;
        this.flX += this.flVX * h;
        this.flZ += this.flVZ * h;
      }
      if (Math.abs(this.flX) > 1e-4 || Math.abs(this.flZ) > 1e-4) {
        const target = sem.chest >= 0 ? sem.chest : sem.body;
        addEuler(pose, target, this.flX, 0, this.flZ);
        if (sem.head >= 0 && sem.head !== target) addEuler(pose, sem.head, this.flX * 0.6, 0, this.flZ * 0.6);
      }
    }
    // hover / bob
    if (this.hover !== 0 || this.bob !== 0) {
      const o = sem.root * POSE_STRIDE;
      const settle = this.mode === MODE_DEAD ? Math.max(0, 1 - this.deadTime * 2.5) : 1;
      pose[o + 5] = (pose[o + 5] as number) + (this.hover + Math.sin(t * 2.1) * this.bob) * settle;
    }
    if (this.clothState) computeWorld(rig, pose, this.world);
    this.updateChains(dt, t, fwd, side, input.turnRate);
    this.updateSpinners(t);

    computeWorld(rig, pose, this.world);
    writeBoneMatrices(rig, this.world, boneMatrices);
  }

  private updateChains(dt: number, t: number, fwd: number, side: number, turnRate: number): void {
    const chains = this.rig.chains;
    if (chains.length === 0) return;
    const st = this.chainState;
    const pose = this.pose;
    const steps = dt > 0.034 ? 2 : 1;
    const h = Math.min(0.05, dt) / steps;
    const f = Math.max(-7, Math.min(7, fwd));
    const sd = Math.max(-7, Math.min(7, side));
    const cloth = this.clothState;
    const motion = this.motion;
    motion.forward = fwd * dt;
    motion.side = side * dt;
    motion.turn = turnRate * dt;
    let ro = chains.length * HANG_STATE;
    let so = 0;
    for (let ci = 0; ci < chains.length; ci++) {
      const c = chains[ci] as RigChain;
      const n = c.bones.length;
      const rope = ro;
      ro += n * ROPE_STATE;
      if (c.rope && cloth) {
        updateRope(this.rig, c, pose, this.world, cloth, rope, this.clothFresh, dt, motion, t);
        so += n * 4;
        continue;
      }
      const vertical = Math.abs(c.dir[1]) > 0.7;
      const hangs = vertical && c.hang > 0 && cloth !== null && c.dir[1] < 0;
      let tr = Math.max(-10, Math.min(10, turnRate));
      if (hangs) {
        hangTargets(c, this.world, cloth, ci * HANG_STATE, dt);
        tr = Math.max(-14, Math.min(14, tr + hang.yawRate));
      }
      let t1: number;
      let t2: number;
      if (vertical) {
        const sy = c.dir[1] < 0 ? 1 : -1;
        t1 = sy * c.drag * f * 0.1;
        t2 = -sy * c.drag * sd * 0.1 - tr * 0.03 * c.drag;
      } else {
        const sz = c.dir[2] < 0 ? -1 : 1;
        t1 = c.sag * DEG * sz;
        t2 = -tr * 0.07 * c.drag - sz * sd * 0.06 * c.drag;
      }
      t1 = Math.max(-1.1, Math.min(1.1, t1));
      t2 = Math.max(-1.1, Math.min(1.1, t2));
      const sway = c.sway * DEG;
      // hanging: share of the swing per bone; into the body only the free end below the hips may follow
      let h1 = 0;
      let h2 = 0;
      let into = false;
      let push = 0;
      if (hangs) {
        const back = c.dir[2] < 0;
        h1 = hang.a1 * c.hang;
        h2 = hang.a2 * c.hang;
        into = back ? h1 < 0 : h1 > 0;
        // a fast turn throws the cloth outwards
        t1 += (back ? 1 : -1) * Math.min(0.7, Math.abs(tr) * 0.045);
        if (c.parent === this.rig.sem.body && this.thighL >= 0) {
          const l = thighSwing(pose, this.thighL);
          const r = thighSwing(pose, this.thighR);
          push = back ? Math.max(0, -Math.min(l, r)) * 0.9 : -Math.max(0, l, r) * 0.95;
        }
      }
      for (let i = 0; i < n; i++, so += 4) {
        const share = (0.7 + (n > 1 ? (0.6 * i) / (n - 1) : 0)) / n;
        let g1 = t1 * share + sway * Math.sin(t * 1.3 + i * 0.9 + ci * 2.1);
        let g2 = t2 * share + sway * 0.7 * Math.sin(t * 0.9 + i * 1.3 + ci * 1.3 + 1.7);
        const stiff = c.stiffness * (1 - 0.14 * i);
        let a1 = st[so] as number;
        let a2 = st[so + 1] as number;
        let v1 = st[so + 2] as number;
        let v2 = st[so + 3] as number;
        if (hangs) {
          const k1 = n === 1 ? 1 : into ? (i === 0 ? 0.12 : i === 1 ? 0.18 : 0.7 / (n - 2 || 1)) : i === 0 ? 0.6 : 0.4 / (n - 1);
          const k2 = n === 1 ? 1 : i === 0 ? 0.6 : 0.4 / (n - 1);
          g1 += h1 * k1;
          g2 += h2 * k2;
          // the cloth stays where it is while the body turns under it, then swings after
          a1 += hang.d1 * k1 * c.hang;
          a2 += hang.d2 * k2 * c.hang;
          if (push !== 0 && i === 0) {
            if (push < 0 ? g1 > push : g1 < push) g1 = push;
            if (push < 0 ? a1 > push * 0.85 : a1 < push * 0.85) a1 = push * 0.85;
          }
        }
        for (let s = 0; s < steps; s++) {
          v1 += (stiff * (g1 - a1) - c.damping * v1) * h;
          v2 += (stiff * (g2 - a2) - c.damping * v2) * h;
          a1 += v1 * h;
          a2 += v2 * h;
        }
        st[so] = a1;
        st[so + 1] = a2;
        st[so + 2] = v1;
        st[so + 3] = v2;
        const bone = c.bones[i] as number;
        // local rotation: about X, then about Z (vertical chains) or Y (horizontal chains)
        const s1 = Math.sin(a1 * 0.5);
        const c1 = Math.cos(a1 * 0.5);
        const s2 = Math.sin(a2 * 0.5);
        const c2 = Math.cos(a2 * 0.5);
        if (vertical) postRotate(pose, bone, s1 * c2, -s1 * s2, c1 * s2, c1 * c2);
        else postRotate(pose, bone, s1 * c2, c1 * s2, s1 * s2, c1 * c2);
      }
    }
    this.clothFresh = false;
  }

  private updateSpinners(t: number): void {
    const spinners = this.rig.spinners;
    const pose = this.pose;
    for (let i = 0; i < spinners.length; i++) {
      const s = spinners[i]!;
      const o = s.bone * POSE_STRIDE;
      const a = (s.spin * DEG * t + s.phase) * 0.5;
      pose[o] = 0;
      pose[o + 1] = Math.sin(a);
      pose[o + 2] = 0;
      pose[o + 3] = Math.cos(a);
      if (s.tiltX !== 0 || s.tiltZ !== 0) addEuler(pose, s.bone, s.tiltX * DEG, 0, s.tiltZ * DEG);
      if (s.bob !== 0) pose[o + 5] = Math.sin(t * s.bobHz * Math.PI * 2 + s.phase) * s.bob;
    }
  }

  /** Evaluate the current pose again without advancing time (after external pose edits). */
  get clipSet(): string {
    return this.set;
  }

  /** Model-space position of a bone after the last update. */
  bonePosition(bone: number, out: { x: number; y: number; z: number }): void {
    const o = bone * WORLD_STRIDE;
    out.x = this.world[o + 9] as number;
    out.y = this.world[o + 10] as number;
    out.z = this.world[o + 11] as number;
  }
}

export { A_HIT, A_STUNNED, A_DEATH, A_DOWNED, A_IDLE, A_WALK, A_RUN };
