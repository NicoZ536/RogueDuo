/**
 * PerfMonitor — allocation-free per-frame sampling of the running game.
 *
 *   const monitor = createPerfMonitor(renderer);
 *   loop.add(monitor.frameListener());          // or call monitor.sample(dt) once per frame yourself
 *   monitor.setOverlay('fps' | 'detail' | 'off');
 *
 * `sample()` pushes the real frame interval (wall clock between two calls; `dt` is only the fallback) into a ring
 * buffer and counts long frames. Everything that needs a sort or touches the DOM (percentiles, overlay) happens
 * at most `refreshMs` apart (default 250 ms = 4×/s). `snapshot()` returns one pooled object.
 */
import type { GameRenderer, RenderStats } from '../render/api';
import { PerfOverlay } from './overlay';
import type { OverlayAnchor, OverlayData, OverlayMode } from './overlay';
import { DisplayRate } from './displayRate';
import { FrameRing, createRingStats } from './ring';

export interface PerfMonitorOptions {
  /** Ring buffer size in frames (default 240 ≈ 4 s at 60 fps, 2 s at 120 fps). */
  window?: number;
  /** Frame-rate target for the long-frame threshold and overlay colours; 0 = adapt to the median (default). */
  targetFps?: number;
  /** A frame is "long" when it takes more than this factor of the target (or median) interval. Default 1.5. */
  longFrameFactor?: number;
  /** Minimum time between statistic / overlay refreshes in ms (default 250). */
  refreshMs?: number;
  /** Overlay parent (default document.body) and corner (default 'bottom-left': the HUD keeps health and objective in the top corners). */
  parent?: HTMLElement | null;
  anchor?: OverlayAnchor;
  /** Clock in ms (default performance.now) — injectable for tests. */
  now?: () => number;
}

export interface PerfSnapshot extends OverlayData {
  /** Frames sampled since creation / reset(). */
  frames: number;
  /** Samples currently in the window. */
  windowFrames: number;
  /** Mean frame time of the window in ms and the matching fps. */
  frameMs: number;
  fps: number;
  frameMsP50: number;
  frameMsP95: number;
  frameMsP99: number;
  frameMsMax: number;
  /** 1 % low: fps of the mean of the slowest 1 % of frames in the window. */
  low1Fps: number;
  /** Long frames (jank) since creation / reset(), and the threshold currently used. */
  longFrames: number;
  longFrameMs: number;
  /** Isolated gaps above one second (tab in background, debugger) — not counted as frames. */
  pauses: number;
  /** CPU time inside renderer.render() (smoothed by the renderer). */
  cpuMs: number;
  /** CPU time between beginFrame() and sample() (smoothed), -1 when beginFrame() is not used. */
  frameCpuMs: number;
  /** GPU time from EXT_disjoint_timer_query_webgl2 via RenderStats, -1 when unavailable. */
  gpuMs: number;
  drawCalls: number;
  triangles: number;
  particles: number;
  lights: number;
  visibleEnts: number;
  totalEnts: number;
  /** Internal resolution and effective render scale. */
  width: number;
  height: number;
  renderScale: number;
  /** JS heap in MB (Chrome only), else -1. */
  heapMb: number;
  /** Highest vsync-locked rate observed so far in Hz (0 = none yet): a lower bound of the display refresh. */
  refreshHz: number;
  /** Refresh rate of the display in Hz as far as it is established (0 = unknown), see ./displayRate.ts. */
  displayHz: number;
  /** Dynamic quality level (-1 = no controller attached), its maximum and the last reduced step. */
  qualityLevel: number;
  qualityMax: number;
  qualityLabel: string;
}

/** Structurally compatible with the app's FrameListener (src/app/loop.ts). */
export interface PerfFrameListener {
  frame(): void;
  idle(dt: number): void;
}

export interface PerfMonitor {
  /** Optional: mark the start of the frame's JS work (enables `frameCpuMs`). */
  beginFrame(): void;
  /** Call once per presented frame, after rendering. `dt` in seconds. */
  sample(dt: number): void;
  /**
   * Every animation frame of the browser, also those the frame cap skips: teaches the display refresh rate. `idle` =
   * no game is drawn (menus). Without this feed the sampled frames serve as evidence under load.
   */
  observeDisplay(intervalMs: number, idle: boolean): void;
  /** Take over a display rate established elsewhere (benchmark, reductions without effect). */
  acceptDisplayHz(hz: number): void;
  /** Current statistics. The returned object is reused — copy it if you keep it. */
  snapshot(): PerfSnapshot;
  setOverlay(mode: OverlayMode): void;
  readonly overlayMode: OverlayMode;
  /** Overlay root element (null while it was never shown) and the number of DOM refreshes so far. */
  readonly overlayElement: HTMLElement | null;
  readonly overlayUpdates: number;
  /** Interval of the most recent frame in ms (0 before the first frame and after a pause). */
  readonly lastFrameMs: number;
  readonly frames: number;
  /** Change the target used for the long-frame threshold and overlay colours (0 = adaptive). */
  setTargetFps(fps: number): void;
  /** Published by the dynamic quality controller for the overlay; level -1 hides the line. */
  setQualityInfo(level: number, max: number, label: string): void;
  /** Clear the window and all counters (e.g. after a room change). What is known about the display stays. */
  reset(): void;
  /** Adapter for the app loop: `frame` → beginFrame(), `idle(dt)` → sample(dt). */
  frameListener(): PerfFrameListener;
  dispose(): void;
}

const PAUSE_MS = 1000;
/** This many gaps in a row are no longer pauses: the device really needs that long per frame. */
const PAUSE_RUN = 3;
const DEFAULT_LONG_MS = 25;

class Monitor implements PerfMonitor {
  lastFrameMs = 0;
  frames = 0;

  private readonly renderer: GameRenderer;
  private readonly ring: FrameRing;
  private readonly ringStats = createRingStats();
  private readonly display = new DisplayRate();
  /** observeDisplay() is in use: sampled frames (possibly capped) are no evidence any more. */
  private displayFed = false;
  private readonly overlay: PerfOverlay;
  private readonly now: () => number;
  private readonly refreshMs: number;
  private readonly longFactor: number;
  private targetFps: number;
  private lastSampleAt = 0;
  private lastRefreshAt = 0;
  private frameStartAt = 0;
  private frameCpu = -1;
  private longFrames = 0;
  private longMs = DEFAULT_LONG_MS;
  private pauses = 0;
  private pauseRun = 0;
  private dirty = true;
  private disposed = false;
  private listener: PerfFrameListener | null = null;
  private readonly snap: PerfSnapshot = {
    frames: 0,
    windowFrames: 0,
    frameMs: 0,
    fps: 0,
    frameMsP50: 0,
    frameMsP95: 0,
    frameMsP99: 0,
    frameMsMax: 0,
    low1Fps: 0,
    longFrames: 0,
    longFrameMs: DEFAULT_LONG_MS,
    pauses: 0,
    cpuMs: 0,
    frameCpuMs: -1,
    gpuMs: -1,
    drawCalls: 0,
    triangles: 0,
    particles: 0,
    lights: 0,
    visibleEnts: 0,
    totalEnts: 0,
    width: 0,
    height: 0,
    renderScale: 1,
    heapMb: -1,
    refreshHz: 0,
    displayHz: 0,
    qualityLevel: -1,
    qualityMax: 0,
    qualityLabel: '',
  };

  constructor(renderer: GameRenderer, opts: PerfMonitorOptions) {
    this.renderer = renderer;
    this.ring = new FrameRing(opts.window ?? 240);
    this.overlay = new PerfOverlay(opts.parent, opts.anchor);
    this.now = opts.now ?? (() => performance.now());
    this.refreshMs = Math.max(0, opts.refreshMs ?? 250);
    this.longFactor = Math.max(1.05, opts.longFrameFactor ?? 1.5);
    this.targetFps = opts.targetFps && opts.targetFps > 0 ? opts.targetFps : 0;
    if (this.targetFps > 0) this.longMs = (1000 / this.targetFps) * this.longFactor;
  }

  get overlayMode(): OverlayMode {
    return this.overlay.mode;
  }
  get overlayElement(): HTMLElement | null {
    return this.overlay.element;
  }
  get overlayUpdates(): number {
    return this.overlay.updates;
  }

  beginFrame(): void {
    this.frameStartAt = this.now();
  }

  sample(dt: number): void {
    if (this.disposed) return;
    const now = this.now();
    let ms = this.lastSampleAt > 0 ? now - this.lastSampleAt : 0;
    if (!(ms > 0)) ms = dt > 0 ? dt * 1000 : 0;
    this.lastSampleAt = now;
    if (this.frameStartAt > 0) {
      const cpu = now - this.frameStartAt;
      this.frameStartAt = 0;
      if (cpu >= 0) this.frameCpu = this.frameCpu < 0 ? cpu : this.frameCpu + (cpu - this.frameCpu) * 0.1;
    }
    if (ms <= PAUSE_MS) this.pauseRun = 0;
    if (ms > PAUSE_MS && ++this.pauseRun < PAUSE_RUN) {
      // the loop was suspended (background tab, debugger): not a frame
      this.pauses++;
      this.lastFrameMs = 0;
    } else if (ms > 0) {
      this.ring.push(ms);
      this.frames++;
      this.lastFrameMs = ms;
      if (!this.displayFed) this.display.observe(ms, false);
      if (ms > this.longMs) this.longFrames++;
      this.dirty = true;
    }
    if (now - this.lastRefreshAt >= this.refreshMs) {
      this.lastRefreshAt = now;
      // also without an overlay: keeps the adaptive long-frame threshold and the refresh estimate current
      const s = this.snapshot();
      if (this.overlay.mode !== 'off') this.overlay.update(s, this.ring, this.targetMs());
    }
  }

  observeDisplay(intervalMs: number, idle: boolean): void {
    this.displayFed = true;
    this.display.observe(intervalMs, idle);
  }

  acceptDisplayHz(hz: number): void {
    this.display.accept(hz);
  }

  /** Frame budget in ms for colouring: explicit target, else the observed refresh rate, else 60 fps. */
  private targetMs(): number {
    if (this.targetFps > 0) return 1000 / this.targetFps;
    if (this.snap.refreshHz > 0) return 1000 / this.snap.refreshHz;
    return 1000 / 60;
  }

  snapshot(): PerfSnapshot {
    const s = this.snap;
    if (this.dirty) {
      this.dirty = false;
      const r = this.ring.stats(this.ringStats);
      s.windowFrames = r.count;
      s.frameMs = r.avg;
      s.fps = r.avg > 0 ? 1000 / r.avg : 0;
      s.frameMsP50 = r.p50;
      s.frameMsP95 = r.p95;
      s.frameMsP99 = r.p99;
      s.frameMsMax = r.max;
      s.low1Fps = r.low1Ms > 0 ? 1000 / r.low1Ms : 0;
      if (this.targetFps <= 0 && r.count >= 30) this.longMs = Math.max(r.p50 * this.longFactor, r.p50 + 4);
    }
    s.refreshHz = this.display.seenHz;
    s.displayHz = this.display.hz;
    s.frames = this.frames;
    s.longFrames = this.longFrames;
    s.longFrameMs = this.longMs;
    s.pauses = this.pauses;
    s.frameCpuMs = this.frameCpu;
    const rs: RenderStats = this.renderer.stats();
    s.cpuMs = rs.cpuMs;
    s.gpuMs = rs.gpuMs;
    s.drawCalls = rs.drawCalls;
    s.triangles = rs.triangles;
    s.particles = rs.particles;
    s.lights = rs.lights;
    s.visibleEnts = rs.visibleEnts;
    s.totalEnts = rs.totalEnts;
    s.width = rs.width;
    s.height = rs.height;
    s.renderScale = rs.scale;
    s.heapMb = rs.heapMb;
    return s;
  }

  setOverlay(mode: OverlayMode): void {
    if (this.disposed) return;
    this.overlay.setMode(mode);
    this.lastRefreshAt = 0; // show values on the next sample
  }

  setTargetFps(fps: number): void {
    this.targetFps = fps > 0 ? fps : 0;
    if (this.targetFps > 0) this.longMs = (1000 / this.targetFps) * this.longFactor;
    else this.dirty = true;
  }

  setQualityInfo(level: number, max: number, label: string): void {
    this.snap.qualityLevel = level;
    this.snap.qualityMax = max;
    this.snap.qualityLabel = label;
  }

  reset(): void {
    this.ring.clear();
    this.frames = 0;
    this.lastFrameMs = 0;
    this.lastSampleAt = 0;
    this.longFrames = 0;
    this.pauses = 0;
    this.pauseRun = 0;
    this.frameCpu = -1;
    this.frameStartAt = 0;
    this.dirty = true;
    this.display.clear();
  }

  frameListener(): PerfFrameListener {
    if (!this.listener) {
      this.listener = {
        frame: () => this.beginFrame(),
        idle: (dt: number) => this.sample(dt),
      };
    }
    return this.listener;
  }

  dispose(): void {
    this.disposed = true;
    this.overlay.dispose();
  }
}

export function createPerfMonitor(renderer: GameRenderer, opts: PerfMonitorOptions = {}): PerfMonitor {
  return new Monitor(renderer, opts);
}
