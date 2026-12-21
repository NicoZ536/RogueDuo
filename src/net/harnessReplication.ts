/**
 * Replication test rig for net-harness.html (development / automated tests only — never part of the game):
 *
 *   HostStream   synthetic scene (harnessScene.ts) → SnapshotEncoder → session.sendBinary at 20 Hz;
 *                decodes the partner's input packets
 *   ClientView   session 'binary' → SnapshotDecoder → SnapshotInterpolator, sampled once per animation frame;
 *                measures how smooth the displayed motion of the probe entity is; sends inputs at 30 Hz
 *   Impairment   artificially bad network on the receiving side (drop / delay / jitter / stalls), plugged into
 *                the session's debug hook so heartbeats suffer as well
 */
import type { NetSession } from './api';
import type { FrameView } from '../render/api';
import { createSnapshot, type PlayerInput, type Snapshot } from '../sim/api';
import { PROBE_ID, SyntheticScene, type SceneOptions } from './harnessScene';
import { InputDecoder, InputEncoder, quantizeInput } from './replication/inputCodec';
import { SnapshotInterpolator, createFrameView } from './replication/interpolator';
import { SnapshotDecoder, SnapshotEncoder } from './replication/snapshotCodec';

const SIM_DT = 1 / 60;
const SNAPSHOT_EVERY = 3; // 20 Hz
const INPUT_EVERY = 2; // 30 Hz

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Impairment
// ─────────────────────────────────────────────────────────────────────────────

export interface ImpairOptions {
  /** Probability 0..1 that an inbound datagram is dropped. */
  drop?: number;
  /** Fixed extra delay in ms. */
  delayMs?: number;
  /** Additional random delay 0..jitterMs (datagrams may overtake each other). */
  jitterMs?: number;
  /** Every `stallEveryMs` nothing is delivered for `stallMs`; what arrived meanwhile is released at once. */
  stallEveryMs?: number;
  stallMs?: number;
  seed?: number;
}

type ImpairHook = (data: ArrayBuffer, deliver: (data: ArrayBuffer) => void) => void;

export class Impairment {
  readonly stats = { seen: 0, dropped: 0, delayed: 0, stalled: 0 };
  private readonly rand: () => number;
  private readonly started = performance.now();

  constructor(private readonly opts: ImpairOptions) {
    this.rand = mulberry32(opts.seed ?? 99);
  }

  readonly hook: ImpairHook = (data, deliver) => {
    const o = this.opts;
    this.stats.seen++;
    if (o.drop && this.rand() < o.drop) {
      this.stats.dropped++;
      return;
    }
    let delay = (o.delayMs ?? 0) + (o.jitterMs ? this.rand() * o.jitterMs : 0);
    if (o.stallEveryMs && o.stallMs) {
      const into = (performance.now() - this.started) % o.stallEveryMs;
      if (into < o.stallMs) {
        delay += o.stallMs - into;
        this.stats.stalled++;
      }
    }
    if (delay <= 0) {
      deliver(data);
      return;
    }
    this.stats.delayed++;
    setTimeout(() => deliver(data), delay);
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Host side
// ─────────────────────────────────────────────────────────────────────────────

export class HostStream {
  readonly scene: SyntheticScene;
  readonly encoder = new SnapshotEncoder();
  readonly inputs = new InputDecoder();
  readonly stats = { ticks: 0, snapshots: 0, skippedBackpressure: 0, encodeMs: 0, inputPackets: 0, inputBytes: 0, startedAt: 0 };
  private readonly snap: Snapshot = createSnapshot();
  private timer: ReturnType<typeof setInterval> | null = null;
  private last = 0;
  private acc = 0;
  private readonly off: () => void;
  private readonly onInput = (input: PlayerInput): void => {
    this.scene.ackSeq1 = input.seq;
  };
  private readonly sendDatagram = (d: Uint8Array): void => this.session.sendBinary(d);

  constructor(
    private readonly session: NetSession,
    opts: SceneOptions = {},
  ) {
    this.scene = new SyntheticScene(opts);
    const offBinary = session.on('binary', (b) => {
      this.stats.inputPackets++;
      this.stats.inputBytes += b.byteLength;
      this.inputs.decode(b, this.onInput);
    });
    // a new connection knows nothing: send everything in full again
    const offConnected = session.on('connected', () => this.encoder.reset());
    this.off = () => {
      offBinary();
      offConnected();
    };
  }

  start(): void {
    if (this.timer) return;
    this.last = performance.now();
    this.stats.startedAt = this.last;
    // a fine-grained timer + accumulator gives a steady 60 Hz step independent of rendering
    this.timer = setInterval(() => this.pump(), 4);
  }

  private pump(): void {
    const now = performance.now();
    this.acc += (now - this.last) / 1000;
    this.last = now;
    if (this.acc > 0.25) this.acc = 0.25;
    while (this.acc >= SIM_DT) {
      this.acc -= SIM_DT;
      this.scene.step();
      this.stats.ticks++;
      if (this.scene.tick % SNAPSHOT_EVERY !== 0) continue;
      if (!this.session.canSendBinary()) {
        this.stats.skippedBackpressure++;
        continue;
      }
      this.scene.write(this.snap);
      const t0 = performance.now();
      this.encoder.encode(this.snap, this.sendDatagram);
      this.stats.encodeMs += performance.now() - t0;
      this.stats.snapshots++;
    }
  }

  report(): Record<string, number> {
    const e = this.encoder.stats;
    const seconds = (performance.now() - this.stats.startedAt) / 1000;
    return {
      entities: this.scene.entityCount,
      seconds,
      snapshots: e.snapshots,
      datagrams: e.datagrams,
      snapshotBytes: e.bytes,
      bytesPerSnapshot: e.snapshots ? e.bytes / e.snapshots : 0,
      snapshotBytesPerSecond: seconds > 0 ? e.bytes / seconds : 0,
      encodeMsPerSnapshot: this.stats.snapshots ? this.stats.encodeMs / this.stats.snapshots : 0,
      skippedBackpressure: this.stats.skippedBackpressure,
      inputPackets: this.stats.inputPackets,
      inputBytes: this.stats.inputBytes,
      inputBytesPerSecond: seconds > 0 ? this.stats.inputBytes / seconds : 0,
      inputsDelivered: this.inputs.stats.delivered,
      inputsRecovered: this.inputs.stats.recovered,
      inputsLost: this.inputs.stats.lost,
    };
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.off();
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Client side
// ─────────────────────────────────────────────────────────────────────────────

export interface SmoothnessReport {
  /** Frames in which the probe was measured (shown in this and the previous frame). */
  frames: number;
  /** Animation frames per second in the window, and the longest gap between two frames (machine hiccups). */
  fps: number;
  longestFrameGapMs: number;
  /** Frames in which the displayed simulation time decreased. */
  timeBackwards: number;
  /** Frames in which the probe moved backwards although it only ever moves forward. */
  backwards: number;
  maxBackwardStepM: number;
  /** Frames in which the probe did not move at all, and the longest such run in ms. */
  stalledFrames: number;
  longestStallMs: number;
  /** |displayed speed / true speed − 1| per frame: RMS, maximum, frames above 25 %. */
  speedErrorRms: number;
  speedErrorMax: number;
  roughFrames: number;
  /** Frames in which the probe was not displayed although it had been shown before. */
  missingFrames: number;
  entitiesShown: number;
  delayMs: number;
  jitterMs: number;
  clockJumps: number;
  datagrams: number;
  malformed: number;
  stale: number;
  decodeMsPerDatagram: number;
  bytes: number;
}

export class ClientView {
  readonly decoder = new SnapshotDecoder();
  readonly interp = new SnapshotInterpolator({ mode: 'client', localPlayer: 1 });
  private readonly inputEncoder = new InputEncoder();
  private readonly snap: Snapshot = createSnapshot();
  private readonly frame: FrameView = createFrameView();
  private readonly input: PlayerInput = { seq: 0, mx: 0, my: 0, buttons: 0, ax: 0, ay: 0 };
  private raf = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private last = 0;
  private acc = 0;
  private tick = 0;
  private running = false;
  private readonly off: () => void;
  private probeSpeed = 3;

  // measurement window
  private m = ClientView.emptyWindow();
  private lastX = NaN;
  private lastT = NaN;
  private probeSeen = false;
  private lastDisplayed = -Infinity;
  private stallRun = 0;
  private jumpsAtReset = 0;
  private decodeMs = 0;
  private datagrams = 0;
  private bytes = 0;

  private static emptyWindow() {
    return { raf: 0, frames: 0, first: 0, lastAt: 0, maxGap: 0, timeBackwards: 0, backwards: 0, maxBack: 0, stalled: 0, longestStall: 0, sumSq: 0, errMax: 0, rough: 0, missing: 0, shown: 0 };
  }

  constructor(
    private readonly session: NetSession,
    opts: { probeSpeed?: number } = {},
  ) {
    if (opts.probeSpeed) this.probeSpeed = opts.probeSpeed;
    const offBinary = session.on('binary', (b) => {
      const t0 = performance.now();
      const part = this.decoder.decode(b, this.snap);
      this.decodeMs += performance.now() - t0;
      this.datagrams++;
      this.bytes += b.byteLength;
      if (part) this.interp.push(this.snap, part);
    });
    const offConnected = session.on('connected', () => this.decoder.reset());
    this.off = () => {
      offBinary();
      offConnected();
    };
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.timer = setInterval(() => this.pump(), 4);
    const loop = (ts: number): void => {
      if (!this.running) return;
      this.sample(ts / 1000);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  /** 60 Hz input ticks, sent at 30 Hz like the game client does. */
  private pump(): void {
    const now = performance.now();
    this.acc += (now - this.last) / 1000;
    this.last = now;
    if (this.acc > 0.25) this.acc = 0.25;
    while (this.acc >= SIM_DT) {
      this.acc -= SIM_DT;
      this.tick++;
      const input = this.input;
      input.seq = this.tick;
      input.mx = Math.cos(this.tick / 40);
      input.my = Math.sin(this.tick / 40);
      input.buttons = this.tick % 50 < 5 ? 1 : 0;
      quantizeInput(input);
      if (this.tick % INPUT_EVERY === 0) this.session.sendBinary(this.inputEncoder.encode(input));
    }
  }

  private sample(t: number): void {
    const frame = this.frame;
    this.interp.sample(t, frame);
    let x = NaN;
    for (let i = 0; i < frame.count; i++) {
      const e = frame.ents[i]!;
      if (e.id === PROBE_ID) {
        x = e.x;
        break;
      }
    }
    const displayed = this.interp.displayedTime;
    const m = this.m;
    if (m.raf === 0) m.first = t;
    else if (t - this.lastT > m.maxGap) m.maxGap = t - this.lastT;
    m.raf++;
    m.lastAt = t;
    if (x === x) this.probeSeen = true;
    else if (this.probeSeen) m.missing++;
    if (x === x && this.lastX === this.lastX) {
      const dt = t - this.lastT;
      const dx = x - this.lastX;
      m.frames++;
      m.shown = frame.count;
      if (displayed < this.lastDisplayed - 1e-9) m.timeBackwards++;
      if (dx < -1e-6) {
        m.backwards++;
        if (-dx > m.maxBack) m.maxBack = -dx;
      }
      if (dx < 1e-6 && dx > -1e-6) {
        m.stalled++;
        this.stallRun += dt;
        if (this.stallRun > m.longestStall) m.longestStall = this.stallRun;
      } else this.stallRun = 0;
      if (dt > 0) {
        const err = Math.abs(dx / dt / this.probeSpeed - 1);
        m.sumSq += err * err;
        if (err > m.errMax) m.errMax = err;
        if (err > 0.25) m.rough++;
      }
    }
    this.lastX = x;
    this.lastT = t;
    this.lastDisplayed = displayed;
  }

  /** Start a new measurement window. */
  resetWindow(): void {
    this.m = ClientView.emptyWindow();
    this.stallRun = 0;
    this.jumpsAtReset = this.interp.stats.clockJumps;
    this.decodeMs = 0;
    this.datagrams = 0;
    this.bytes = 0;
    this.decoder.stats.malformed = 0;
    this.decoder.stats.stale = 0;
  }

  report(): SmoothnessReport {
    const m = this.m;
    const seconds = m.lastAt - m.first;
    return {
      frames: m.frames,
      fps: seconds > 0 ? (m.raf - 1) / seconds : 0,
      longestFrameGapMs: m.maxGap * 1000,
      timeBackwards: m.timeBackwards,
      backwards: m.backwards,
      maxBackwardStepM: m.maxBack,
      stalledFrames: m.stalled,
      longestStallMs: m.longestStall * 1000,
      speedErrorRms: m.frames > 0 ? Math.sqrt(m.sumSq / m.frames) : 0,
      speedErrorMax: m.errMax,
      roughFrames: m.rough,
      missingFrames: m.missing,
      entitiesShown: m.shown,
      delayMs: this.interp.stats.delay * 1000,
      jitterMs: this.interp.stats.jitter * 1000,
      clockJumps: this.interp.stats.clockJumps - this.jumpsAtReset,
      datagrams: this.datagrams,
      malformed: this.decoder.stats.malformed,
      stale: this.decoder.stats.stale,
      decodeMsPerDatagram: this.datagrams ? this.decodeMs / this.datagrams : 0,
      bytes: this.bytes,
    };
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.off();
  }
}
