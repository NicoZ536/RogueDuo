/**
 * Deterministic playback rig for the SnapshotInterpolator: a host produces snapshots at a fixed rate, a lossy /
 * jittery "network" delivers them, and a client samples frames at a given display rate. The rig reports how
 * smooth the displayed motion of an entity moving with constant velocity is.
 */
import { SnapshotInterpolator, createFrameView } from '../../../../src/net/replication/interpolator';
import { EntKind, createSnapEntity, createSnapshot, type SnapEntity, type Snapshot } from '../../../../src/sim/api';

/** Small seeded PRNG (mulberry32) — tests must be deterministic. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface PlaybackOptions {
  /** Display rate in Hz (60 / 120). */
  fps: number;
  /** Snapshot rate in Hz (default 20). */
  snapshotHz?: number;
  duration: number;
  seed?: number;
  /** One-way latency in seconds for snapshot k (sim time t). Return a negative value to drop the datagram. */
  latency(k: number, t: number, rand: () => number): number;
  /** Speed of the test entity in m/s (default 5). */
  speed?: number;
  /** Frame timing noise: each frame time is off by up to ± this many seconds (default 0.0015). */
  frameNoise?: number;
  /** Frames before this presentation time are not measured (start-up / convergence). */
  warmup?: number;
  /** Deliver in arrival order (true, default) — otherwise in send order even if a later one overtakes. */
  reorder?: boolean;
  /** Deliver every snapshot a second time this many seconds later (duplicated datagrams). */
  duplicateAfter?: number;
  /** Relative speed difference of the host clock (5e-4 = host runs 500 ppm fast against the client). */
  drift?: number;
  /** One long frame: no frame is rendered in [hitchAt, hitchAt + hitchLength) (GC pause, app hitch). */
  hitchAt?: number;
  hitchLength?: number;
}

export interface PlaybackResult {
  frames: number;
  /** Frames in which the displayed position went backwards although the entity only moves forward. */
  backwards: number;
  /** Largest backwards step in metres. */
  maxBackwardStep: number;
  /** Frames in which displayedTime decreased. */
  timeBackwards: number;
  /** Frames in which the entity did not advance at all (visible hitch). */
  stalled: number;
  /** Longest run of stalled frames in seconds. */
  longestStall: number;
  /** RMS and maximum of |displayed speed / true speed − 1| per frame. */
  speedErrorRms: number;
  speedErrorMax: number;
  /** Frames whose speed was off by more than 25 %. */
  roughFrames: number;
  /** Mean displayed lag behind the host's true position, in seconds. */
  meanLag: number;
  maxLag: number;
  delay: number;
  jitter: number;
  /** Jumps of the playout clock after the warm-up. */
  clockJumps: number;
  /** Out-of-order snapshots the interpolator refused. */
  droppedStale: number;
}

function ent(id: number, x: number): SnapEntity {
  return { ...createSnapEntity(), id, kind: EntKind.Enemy, maxHp: 10, hp: 10, x };
}

function snap(tick: number, time: number, ents: SnapEntity[]): Snapshot {
  return { ...createSnapshot(), tick, time, ents, count: ents.length, playerEnt: [1, 2] };
}

export function playback(opts: PlaybackOptions): PlaybackResult {
  const rand = rng(opts.seed ?? 1);
  const hz = opts.snapshotHz ?? 20;
  const speed = opts.speed ?? 5;
  const noise = opts.frameNoise ?? 0.0015;
  const warmup = opts.warmup ?? 2;
  let wall = 0;
  const interp = new SnapshotInterpolator({ mode: 'client', localPlayer: 1, now: () => wall });
  const frame = createFrameView();

  // schedule all arrivals up front
  const arrivals: { at: number; k: number; t: number }[] = [];
  const count = Math.floor(opts.duration * hz);
  for (let k = 0; k <= count; k++) {
    const t = k / hz;
    const lat = opts.latency(k, t, rand);
    if (lat < 0) continue;
    // a host clock running fast produces its snapshots earlier in client time
    const sentAt = t / (1 + (opts.drift ?? 0));
    arrivals.push({ at: sentAt + lat, k, t });
    if (opts.duplicateAfter !== undefined) arrivals.push({ at: sentAt + lat + opts.duplicateAfter, k, t });
  }
  if (opts.reorder !== false) arrivals.sort((a, b) => a.at - b.at || a.k - b.k);

  const res: PlaybackResult = {
    frames: 0,
    backwards: 0,
    maxBackwardStep: 0,
    timeBackwards: 0,
    stalled: 0,
    longestStall: 0,
    speedErrorRms: 0,
    speedErrorMax: 0,
    roughFrames: 0,
    meanLag: 0,
    maxLag: 0,
    delay: 0,
    jitter: 0,
    clockJumps: 0,
    droppedStale: 0,
  };
  let next = 0;
  let lastX = NaN;
  let lastT = NaN;
  let lastDisplayed = -Infinity;
  let sumSq = 0;
  let lagSum = 0;
  let stallRun = 0;
  let jumpsBefore = 0;
  const frames = Math.floor(opts.duration * opts.fps);
  for (let i = 0; i < frames; i++) {
    const t = i / opts.fps + (rand() * 2 - 1) * noise;
    if (opts.hitchAt !== undefined && t >= opts.hitchAt && t < opts.hitchAt + (opts.hitchLength ?? 0)) continue;
    while (next < arrivals.length && arrivals[next]!.at <= t) {
      const a = arrivals[next++]!;
      wall = a.at;
      interp.push(snap(a.k, a.t, [ent(1, a.t * speed)]));
    }
    wall = t;
    interp.sample(t, frame);
    let x = NaN;
    for (let j = 0; j < frame.count; j++) if (frame.ents[j]!.id === 1) x = frame.ents[j]!.x;
    const displayed = interp.displayedTime;
    if (t < warmup) jumpsBefore = interp.stats.clockJumps;
    if (t >= warmup && x === x && lastX === lastX) {
      const dt = t - lastT;
      const dx = x - lastX;
      res.frames++;
      if (displayed < lastDisplayed - 1e-9) res.timeBackwards++;
      if (dx < -1e-9) {
        res.backwards++;
        if (-dx > res.maxBackwardStep) res.maxBackwardStep = -dx;
      }
      if (Math.abs(dx) < 1e-9) {
        res.stalled++;
        stallRun += dt;
        if (stallRun > res.longestStall) res.longestStall = stallRun;
      } else stallRun = 0;
      const err = Math.abs(dx / dt / speed - 1);
      sumSq += err * err;
      if (err > res.speedErrorMax) res.speedErrorMax = err;
      if (err > 0.25) res.roughFrames++;
      const lag = t - x / speed / (1 + (opts.drift ?? 0));
      lagSum += lag;
      if (lag > res.maxLag) res.maxLag = lag;
    }
    lastX = x;
    lastT = t;
    lastDisplayed = displayed;
  }
  res.speedErrorRms = res.frames > 0 ? Math.sqrt(sumSq / res.frames) : 0;
  res.meanLag = res.frames > 0 ? lagSum / res.frames : 0;
  res.delay = interp.stats.delay;
  res.jitter = interp.stats.jitter;
  res.clockJumps = interp.stats.clockJumps - jumpsBefore; // anchoring during start-up does not count
  res.droppedStale = interp.stats.droppedStale;
  return res;
}
