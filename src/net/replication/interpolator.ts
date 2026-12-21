/**
 * SnapshotInterpolator — turns a stream of snapshots into the FrameView the renderer draws. Used by the host
 * (fed with its own 60 Hz snapshots, one sim tick of delay) and by the client (fed with decoded network
 * datagrams, adaptive delay ≈ 2 snapshot intervals + jitter). One presentation path for both.
 *
 * Time bases: `presentationTime` (seconds, monotonic, whatever clock the game loop uses) and the host's
 * simulation time carried by snapshots. The interpolator estimates offset = simTime − presentationTime from
 * arrivals; the wanted display time is  presentationTime + offset − delay.
 *
 * Client playout clock — the displayed simulation time (`displayedTime`):
 *   • advances with the frame time and is steered towards the wanted display time by speeding up (at most
 *     1.5×) or slowing down (down to a standstill). It NEVER runs backwards, except across a room change or a
 *     restarted simulation.
 *   • never runs further than `maxExtrapolation` past the newest snapshot: when the stream stalls (Wi-Fi
 *     hiccup, host hitch, partner in the background) the picture holds instead of the clock running away, and
 *     resumes without a jump when data flows again.
 *   • a single late datagram or a burst that was stuck in a buffer does not move the clock estimate; only a
 *     shift that persists for RE_ANCHOR_AFTER seconds does (the host paused, the route changed).
 *
 * While a stall is bridged, entities continue along their last velocity for a moment. Where that guess was wrong
 * (the entity stopped or turned meanwhile) the error is eased out over ~0.2 s instead of snapping in one frame.
 *
 * Every entity has its own short sample history, so partial snapshots (a datagram covering only an id range,
 * see snapshotCodec.ts) can be pushed directly: entities outside the range are simply not touched.
 */
import type { FrameView, ViewEntity } from '../../render/api';
import { copySnapEntity, createSnapEntity, type SnapEntity, type Snapshot } from '../../sim/api';
import type { SnapshotPart } from './snapshotCodec';

export interface InterpolatorOptions {
  mode: 'host' | 'client';
  /** Player index of this device (0 host / solo, 1 client). */
  localPlayer: number;
  /** Simulation step in seconds (default 1/60) — the host mode delay. */
  simDt?: number;
  /** Extrapolate at most this long past the newest sample, then freeze (default 0.1 s). */
  maxExtrapolation?: number;
  /** Jumps larger than max(teleportDistance, teleportSpeed · Δt) snap instead of interpolating. */
  teleportDistance?: number;
  teleportSpeed?: number;
  /** Wall clock in seconds, used to time arrivals between frames (default performance.now()/1000). */
  now?: () => number;
}

export interface InterpolatorStats {
  /** Current interpolation delay in seconds. */
  delay: number;
  /** Measured snapshot interval in seconds (0 until known). */
  interval: number;
  /** Arrival jitter in seconds. */
  jitter: number;
  entities: number;
  /** Entities that had to be extrapolated in the last sample() (buffer under-run). */
  extrapolated: number;
  /** Snapshots / datagrams dropped because they were older than what is already applied. */
  droppedStale: number;
  /** Wanted display time − displayed time in seconds (> 0: catching up, < 0: waiting). */
  timeError: number;
  /** How often the playout clock had to jump (long stall, re-anchored host clock, room change). */
  clockJumps: number;
}

const RING = 8;
const TAU = Math.PI * 2;
/** Client: a clock shift must persist this long (seconds of arrival time) before the estimate is re-anchored. */
const RE_ANCHOR_AFTER = 0.4;
/** Client: fraction of the time error removed per second by adjusting the playout speed. */
const CATCH_UP_RATE = 5;
/** Client: the playout clock runs at most this much faster than real time while catching up. */
const MAX_SPEED_UP = 0.5;
/** Client: further behind than this → jump forward instead of fast-forwarding for seconds. */
const SNAP_FORWARD = 0.5;
/** Client: further ahead than this → the host clock really went back (should be handled in push) → jump. */
const SNAP_BACK = 1.5;
/** Client: rate (1/s) at which the error of an extrapolated position is eased out once real data is back. */
const EASE_RATE = 10;
/** Client: larger extrapolation errors are not eased (the entity was moved, not mispredicted). */
const EASE_MAX = 2;

interface Track {
  id: number;
  kind: number;
  def: number;
  samples: SnapEntity[];
  times: Float64Array;
  /** Index of the newest sample in the ring. */
  head: number;
  count: number;
  /** Sim time at which the entity disappears (-1 = alive). */
  removeAt: number;
  shown: boolean;
  touch: number;
  animSeq: number;
  animStart: number;
  vx: number;
  vy: number;
  /** Displayed − real position, decaying (see EASE_RATE). */
  easeX: number;
  easeY: number;
  /** The last frame showed a guess: based on the sample of `guessTime`, at (guessX, guessY), moving with (guessVx, guessVy). */
  guessing: boolean;
  guessTime: number;
  guessX: number;
  guessY: number;
  guessVx: number;
  guessVy: number;
}

function createTrack(): Track {
  const samples: SnapEntity[] = [];
  for (let i = 0; i < RING; i++) samples.push(createSnapEntity());
  return { id: 0, kind: 0, def: 0, samples, times: new Float64Array(RING), head: 0, count: 0, removeAt: -1, shown: false, touch: 0, animSeq: -1, animStart: 0, vx: 0, vy: 0, easeX: 0, easeY: 0, guessing: false, guessTime: 0, guessX: 0, guessY: 0, guessVx: 0, guessVy: 0 };
}

export function createViewEntity(): ViewEntity {
  return { ...createSnapEntity(), animTime: 0, vx: 0, vy: 0, isNew: false };
}

export function createFrameView(): FrameView {
  return { time: 0, roomId: 0, count: 0, ents: [], localEnt: 0, partnerEnt: 0, removed: [], soulEnergy: 0, bossHp: -1 };
}

function defaultNow(): number {
  return (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now()) / 1000;
}

export class SnapshotInterpolator {
  readonly stats: InterpolatorStats = { delay: 0, interval: 0, jitter: 0, entities: 0, extrapolated: 0, droppedStale: 0, timeError: 0, clockJumps: 0 };

  private readonly mode: 'host' | 'client';
  private localPlayer: number;
  private readonly simDt: number;
  private readonly maxExtrap: number;
  private readonly teleportDist: number;
  private readonly teleportSpeed: number;
  private readonly now: () => number;

  private readonly tracks: Track[] = [];
  private trackCount = 0;
  private readonly slot = new Int32Array(65536).fill(-1);
  private readonly pendingRemoved: number[] = [];
  private stamp = 0;

  private hasData = false;
  private roomId = 0;
  private newestTick = 0;
  private newestTime = 0;
  private playerEnt0 = 0;
  private playerEnt1 = 0;
  private soulEnergy = 0;
  private bossHp = -1;

  // clock sync
  private offset = 0;
  private offsetKnown = false;
  private interval = 0;
  private jitter = 0;
  private delay = -1;
  private renderTime = 0;
  private resync = true;
  /** Consecutive snapshots whose arrival did not fit the clock estimate, and when the first of them arrived. */
  private outliers = 0;
  private outlierSince = 0;
  private outlierSign = 0;
  /** presentation clock − wall clock, learnt in sample(). */
  private clockOffset = 0;
  private clockKnown = false;
  private explicitArrival = false;
  private lastPresent = 0;

  // local player override (prediction)
  private overrideOn = false;
  private overrideX = 0;
  private overrideY = 0;
  private overrideVx = 0;
  private overrideVy = 0;
  private overrideFacing = NaN;

  constructor(opts: InterpolatorOptions) {
    this.mode = opts.mode;
    this.localPlayer = opts.localPlayer;
    this.simDt = opts.simDt ?? 1 / 60;
    this.maxExtrap = opts.maxExtrapolation ?? 0.1;
    this.teleportDist = opts.teleportDistance ?? 4;
    this.teleportSpeed = opts.teleportSpeed ?? 60;
    this.now = opts.now ?? defaultNow;
  }

  setLocalPlayer(index: number): void {
    this.localPlayer = index;
  }

  /**
   * Replace the interpolated position of the local player entity (client-side prediction). Pass `facing` only if
   * the caller predicts it as well; otherwise the snapshot facing is kept.
   */
  setLocalOverride(x: number, y: number, vx = 0, vy = 0, facing = NaN): void {
    this.overrideOn = true;
    this.overrideX = x;
    this.overrideY = y;
    this.overrideVx = vx;
    this.overrideVy = vy;
    this.overrideFacing = facing;
  }

  clearLocalOverride(): void {
    this.overrideOn = false;
  }

  /** Drop everything (session ended / scene torn down). All visible entities are reported as removed. */
  reset(): void {
    this.clearTracks();
    this.hasData = false;
    this.offsetKnown = false;
    this.interval = 0;
    this.jitter = 0;
    this.delay = -1;
    this.resync = true;
    this.outliers = 0;
  }

  private clearTracks(): void {
    for (let i = 0; i < this.trackCount; i++) {
      const t = this.tracks[i]!;
      if (t.shown) this.pendingRemoved.push(t.id);
      this.slot[t.id] = -1;
    }
    this.trackCount = 0;
  }

  private allocTrack(e: SnapEntity): Track {
    const i = this.trackCount++;
    if (i >= this.tracks.length) this.tracks.push(createTrack());
    const t = this.tracks[i]!;
    this.slot[e.id] = i;
    t.id = e.id;
    t.kind = e.kind;
    t.def = e.def;
    t.head = 0;
    t.count = 0;
    t.removeAt = -1;
    t.shown = false;
    t.animSeq = -1;
    t.animStart = 0;
    t.vx = 0;
    t.vy = 0;
    t.easeX = 0;
    t.easeY = 0;
    t.guessing = false;
    return t;
  }

  private freeTrack(i: number): void {
    const gone = this.tracks[i]!;
    this.slot[gone.id] = -1;
    const last = --this.trackCount;
    if (i !== last) {
      const moved = this.tracks[last]!;
      this.tracks[i] = moved;
      this.tracks[last] = gone;
      this.slot[moved.id] = i;
    }
  }

  /**
   * Feed a snapshot.
   * @param part    for network datagrams: the id range this datagram covers (from decodeSnapshot). Omit for a
   *                complete snapshot (host / solo).
   * @param arrival presentation time (s) at which the snapshot became available. Omit to let the interpolator
   *                estimate it from the wall clock. Host loop: pass `presentationTime − accumulatorRemainder`.
   */
  push(snap: Snapshot, part?: SnapshotPart | null, arrival?: number): void {
    const tick = snap.tick;
    if (this.hasData) {
      if (snap.roomId !== this.roomId) {
        if (tick < this.newestTick && this.newestTick - tick < 600) {
          this.stats.droppedStale++; // straggler from the previous room
          return;
        }
        this.clearTracks();
        this.resync = true;
      } else if (tick < this.newestTick) {
        if (this.newestTick - tick < 600) {
          this.stats.droppedStale++; // out of order: something newer is already applied
          return;
        }
        // simulation restarted (new scene with the same room index)
        this.clearTracks();
        this.offsetKnown = false;
        this.resync = true;
      } else if (snap.time < this.newestTime) {
        // The tick counter runs on but the scene clock started over: a new scene whose room index equals the old
        // one, with a datagram of the old scene still in here. Its samples lie in the "future" of everything that
        // follows and would freeze every entity whose id is reused.
        this.clearTracks();
        this.offsetKnown = false;
        this.resync = true;
      }
    }

    const isNewTick = !this.hasData || tick !== this.newestTick || snap.roomId !== this.roomId;
    if (isNewTick) {
      this.explicitArrival = arrival !== undefined;
      const at = arrival ?? this.now() + this.clockOffset;
      if (this.hasData && snap.roomId === this.roomId) {
        const dt = snap.time - this.newestTime;
        if (dt > 0 && dt < 1) this.interval = this.interval === 0 ? dt : this.interval + (dt - this.interval) * 0.1;
      }
      const o = snap.time - at;
      if (!this.offsetKnown) {
        this.offset = o;
        this.offsetKnown = true;
        this.jitter = 0;
        this.resync = true;
        this.outliers = 0;
      } else {
        const dev = o - this.offset;
        const limit = Math.max(0.12, 4 * this.interval);
        if (dev > limit || dev < -limit) {
          if (this.mode === 'host') {
            // exact arrival times, no network in between: the simulation clock itself jumped (pause, tab stall)
            this.offset = o;
            this.resync = true;
          } else {
            // Client: one late datagram, or a burst that was stuck in a buffer and arrives at once, says nothing
            // about the host clock. Only a shift that persists (every snapshot for RE_ANCHOR_AFTER seconds of
            // arrival time, all on the same side) moves the estimate.
            const sign = dev > 0 ? 1 : -1;
            if (this.outliers === 0 || sign !== this.outlierSign) {
              this.outliers = 1;
              this.outlierSince = at;
              this.outlierSign = sign;
            } else {
              this.outliers++;
            }
            const a = dev < 0 ? -dev : dev;
            this.jitter += ((a > 0.1 ? 0.1 : a) - this.jitter) * 0.1; // a rough path deserves a larger buffer
            if (this.outliers >= 4 && at - this.outlierSince >= RE_ANCHOR_AFTER) {
              this.offset = o;
              this.outliers = 0;
            }
          }
        } else {
          this.outliers = 0;
          this.jitter += (Math.abs(dev) - this.jitter) * 0.1;
          this.offset += dev * (this.mode === 'host' ? 0.2 : 0.1);
        }
      }
    }
    this.hasData = true;
    this.roomId = snap.roomId;
    this.newestTick = tick;
    this.newestTime = snap.time;
    this.playerEnt0 = snap.playerEnt[0];
    this.playerEnt1 = snap.playerEnt[1];
    this.soulEnergy = snap.soulEnergy;
    this.bossHp = snap.bossHp;

    const stamp = ++this.stamp;
    const time = snap.time;
    const ents = snap.ents;
    for (let i = 0; i < snap.count; i++) {
      const e = ents[i]!;
      const id = e.id;
      if (id <= 0 || id > 65535) continue;
      let idx = this.slot[id]!;
      let t: Track;
      if (idx >= 0) {
        t = this.tracks[idx]!;
        if (t.kind !== e.kind || t.def !== e.def) {
          // the id was reused for something else: end the old entity, start a new one
          if (t.shown) this.pendingRemoved.push(id);
          this.freeTrack(idx);
          t = this.allocTrack(e);
        } else if (t.removeAt >= 0) {
          t.removeAt = -1;
        }
      } else {
        t = this.allocTrack(e);
      }
      idx = this.slot[id]!;
      t.touch = stamp;
      if (t.count > 0 && t.times[t.head] === time) {
        copySnapEntity(t.samples[t.head]!, e); // same tick again
      } else if (t.count === 0 || time > t.times[t.head]!) {
        t.head = t.count === 0 ? 0 : (t.head + 1) % RING;
        if (t.count < RING) t.count++;
        t.times[t.head] = time;
        copySnapEntity(t.samples[t.head]!, e);
      }
    }

    // alive, but the decoder could not reconstruct them (their full state was lost): keep what is shown
    if (part && part.keep && part.keepCount) {
      const keep = part.keep;
      for (let i = 0; i < part.keepCount; i++) {
        const idx = this.slot[keep[i]!]!;
        if (idx >= 0) {
          const t = this.tracks[idx]!;
          t.touch = stamp;
          if (t.removeAt >= 0) t.removeAt = -1;
        }
      }
    }

    // ids in the covered range that were not listed do not exist any more (at this snapshot's time)
    const lo = part ? part.idLo : 0;
    const hi = part ? part.idHi : 65535;
    for (let i = 0; i < this.trackCount; i++) {
      const t = this.tracks[i]!;
      if (t.touch !== stamp && t.removeAt < 0 && t.id >= lo && t.id <= hi) t.removeAt = time;
    }
  }

  /** Produce the frame for `presentationTime` (seconds). `out` is reused: pooled entities, `removed` rewritten. */
  sample(presentationTime: number, out: FrameView): void {
    // Keep the wall-clock mapping current (only used to time arrivals between frames). If the presentation
    // clock stalls or jumps against the wall clock, the offset estimate moves with it.
    const co = presentationTime - this.now();
    if (!this.clockKnown) {
      this.clockKnown = true;
      if (this.offsetKnown && !this.explicitArrival) this.offset -= co - this.clockOffset;
      this.clockOffset = co;
    } else {
      let d = co - this.clockOffset;
      if (d < 0.02 && d > -0.02) d *= 0.02; // ordinary frame timing noise: follow slowly
      if (this.offsetKnown && !this.explicitArrival) this.offset -= d;
      this.clockOffset += d;
    }
    let frameDt = presentationTime - this.lastPresent;
    if (!(frameDt > 0)) frameDt = 0;
    else if (frameDt > 0.1) frameDt = 0.1;
    this.lastPresent = presentationTime;

    // delay
    let target: number;
    if (this.mode === 'host') target = this.simDt;
    else {
      const iv = this.interval > 0 ? this.interval : 0.05;
      target = 2 * iv + 2 * this.jitter;
      if (target > 0.35) target = 0.35;
    }
    if (this.delay < 0) this.delay = target;
    else this.delay += (target - this.delay) * Math.min(1, frameDt * 2);

    // playout clock
    const want = presentationTime + this.offset - this.delay;
    let rt: number;
    if (this.resync) {
      rt = want; // first frame, new room, restarted simulation: the only places where time may jump back
      this.stats.clockJumps++;
    } else if (this.mode === 'host') {
      rt = want < this.renderTime ? this.renderTime : want; // never run backwards
    } else {
      // steer towards the wanted time by playing a little faster or slower — never backwards
      const err = want - (this.renderTime + frameDt);
      if (err > SNAP_FORWARD || err < -SNAP_BACK) {
        rt = want;
        this.stats.clockJumps++;
      } else {
        let adj = err * (frameDt * CATCH_UP_RATE > 1 ? 1 : frameDt * CATCH_UP_RATE);
        if (adj < -frameDt) adj = -frameDt;
        else if (adj > frameDt * MAX_SPEED_UP) adj = frameDt * MAX_SPEED_UP;
        rt = this.renderTime + frameDt + adj;
      }
    }
    if (this.hasData && !this.resync) {
      // do not run away from the data: hold shortly after the newest snapshot until the stream continues
      const horizon = this.newestTime + this.maxExtrap;
      if (rt > horizon) rt = horizon > this.renderTime ? horizon : this.renderTime;
    }
    this.stats.timeError = want - rt;
    const advance = rt > this.renderTime ? rt - this.renderTime : 0;
    this.renderTime = rt;
    this.resync = false;

    out.time = presentationTime;
    out.roomId = this.roomId;
    out.localEnt = this.localPlayer === 0 ? this.playerEnt0 : this.playerEnt1;
    out.partnerEnt = this.localPlayer === 0 ? this.playerEnt1 : this.playerEnt0;
    out.soulEnergy = this.soulEnergy;
    out.bossHp = this.bossHp;
    const removed = out.removed;
    removed.length = 0;
    for (let i = 0; i < this.pendingRemoved.length; i++) removed.push(this.pendingRemoved[i]!);
    this.pendingRemoved.length = 0;

    const ents = out.ents;
    let n = 0;
    let extrapolated = 0;
    const smooth = Math.min(1, frameDt * 20);
    const easeKeep = Math.exp(-EASE_RATE * frameDt);
    const ready = this.hasData && this.offsetKnown;
    for (let i = 0; ready && i < this.trackCount; i++) {
      const t = this.tracks[i]!;
      if (t.removeAt >= 0 && rt >= t.removeAt) {
        if (t.shown) removed.push(t.id);
        this.freeTrack(i);
        i--;
        continue;
      }
      if (t.count === 0) continue;
      // newest sample with time <= rt
      let ai = -1;
      let bi = -1;
      for (let k = 0; k < t.count; k++) {
        const idx = (t.head - k + RING) % RING;
        if (t.times[idx]! <= rt) {
          ai = idx;
          break;
        }
        bi = idx;
      }
      if (ai < 0) {
        if (!t.shown) continue; // not born yet in render time
        ai = bi; // history too short (delay grew): hold the oldest sample
        bi = -1;
      }
      const a = t.samples[ai]!;
      const ta = t.times[ai]!;
      if (n >= ents.length) ents.push(createViewEntity());
      const v = ents[n++]!;
      copySnapEntity(v, a);
      let svx = 0;
      let svy = 0;
      let guess = false;
      if (bi >= 0) {
        const b = t.samples[bi]!;
        const span = t.times[bi]! - ta;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const lim = Math.max(this.teleportDist, this.teleportSpeed * span);
        if (span > 0 && dx * dx + dy * dy <= lim * lim) {
          const f = (rt - ta) / span;
          v.x = a.x + dx * f;
          v.y = a.y + dy * f;
          v.z = a.z + (b.z - a.z) * f;
          let df = (b.facing - a.facing) % TAU;
          if (df > Math.PI) df -= TAU;
          else if (df < -Math.PI) df += TAU;
          v.facing = a.facing + df * f;
          svx = dx / span;
          svy = dy / span;
        }
        // else teleport: stay on `a` until render time reaches `b`, then appear there
      } else if (rt > ta && t.count > 1) {
        // newer data has not arrived: extrapolate briefly along the last known velocity, then freeze
        const pi = (ai - 1 + RING) % RING;
        const p = t.samples[pi]!;
        const span = ta - t.times[pi]!;
        const dx = a.x - p.x;
        const dy = a.y - p.y;
        const lim = Math.max(this.teleportDist, this.teleportSpeed * span);
        const ahead = rt - ta;
        if (span > 0 && span < 0.25 && dx * dx + dy * dy <= lim * lim && t.removeAt < 0) {
          const ext = ahead > this.maxExtrap ? this.maxExtrap : ahead;
          v.x = a.x + (dx / span) * ext;
          v.y = a.y + (dy / span) * ext;
          if (ahead < this.maxExtrap - 1e-6) {
            // only while it is actually still moving on screen (a held picture must report zero velocity)
            svx = dx / span;
            svy = dy / span;
          }
          if (dx !== 0 || dy !== 0) {
            extrapolated++;
            guess = true;
          }
        }
      }
      if (this.mode === 'client') {
        t.easeX *= easeKeep;
        t.easeY *= easeKeep;
        if (t.guessing && t.times[t.head] !== t.guessTime) {
          // real data is back: go on from what is on screen and ease the difference out
          const ex = t.guessX + t.guessVx * advance - v.x;
          const ey = t.guessY + t.guessVy * advance - v.y;
          const small = ex * ex + ey * ey <= EASE_MAX * EASE_MAX;
          t.easeX = small ? ex : 0;
          t.easeY = small ? ey : 0;
        }
        v.x += t.easeX;
        v.y += t.easeY;
        t.guessing = guess;
        if (guess) {
          t.guessTime = t.times[t.head]!;
          t.guessX = v.x;
          t.guessY = v.y;
          t.guessVx = svx;
          t.guessVy = svy;
        }
      }
      if (!t.shown) {
        t.shown = true;
        v.isNew = true;
        t.vx = svx;
        t.vy = svy;
        t.animSeq = a.animSeq;
        t.animStart = ta;
      } else {
        v.isNew = false;
        t.vx += (svx - t.vx) * smooth;
        t.vy += (svy - t.vy) * smooth;
        if (a.animSeq !== t.animSeq) {
          t.animSeq = a.animSeq;
          t.animStart = ta;
        }
      }
      v.vx = t.vx;
      v.vy = t.vy;
      const at = rt - t.animStart;
      v.animTime = at > 0 ? at : 0;
      if (this.overrideOn && t.id === out.localEnt) {
        v.x = this.overrideX;
        v.y = this.overrideY;
        v.vx = this.overrideVx;
        v.vy = this.overrideVy;
        if (this.overrideFacing === this.overrideFacing) v.facing = this.overrideFacing;
      }
    }
    out.count = n;

    this.stats.delay = this.delay;
    this.stats.interval = this.interval;
    this.stats.jitter = this.jitter;
    this.stats.entities = this.trackCount;
    this.stats.extrapolated = extrapolated;
  }

  /** Simulation time currently being displayed (seconds). */
  get displayedTime(): number {
    return this.renderTime;
  }
}
