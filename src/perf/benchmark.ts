/**
 * Device benchmark: a reproducible synthetic scene (./benchScene.ts) driven through the public GameRenderer API
 * in a fixed sequence of stages. The benchmark owns its own requestAnimationFrame loop while it runs — the
 * caller must pause the app loop for that time (GameLoop.stop() / start()).
 *
 *   const report = await runBenchmark(renderer, { onProgress, signal, restore: { layout, dynamicResolution } });
 *
 * Stages, scoring and the preset recommendation are documented in docs/PERFORMANCE.md §3. The maths lives in
 * ./benchScore.ts. Afterwards the previous quality is restored; the previous layout and dynamic-resolution state
 * cannot be read through the render contract and are restored from `opts.restore` when given.
 */
import { QUALITY_PRESETS, cloneQuality } from '../render/index';
import type { GameRenderer, QualityPresets, QualitySettings } from '../render/api';
import type { RoomLayout } from '../sim/api';
import { benchContentFromRegistry } from './benchContent';
import { BENCH_SEED, BenchScene } from './benchScene';
import type { BenchContent } from './benchScene';
import { MAX_SUSPENDED_FRAMES, MIN_STAGE_FRAMES, PRESET_ORDER, analyzeBenchmark, createStageResult, summarizeStage } from './benchScore';
import type { BenchDeviceInfo, BenchMemory, BenchmarkReport, PresetName, StageResult } from './benchScore';

/** Everything the runner needs from the browser — injectable so the sequencing is testable without one. */
export interface BenchEnv {
  requestFrame(cb: (t: number) => void): number;
  cancelFrame(id: number): void;
  now(): number;
  isHidden(): boolean;
  /** Subscribe to "the page became hidden"; returns an unsubscribe function. */
  onHidden(cb: () => void): () => void;
  setTimer(cb: () => void, ms: number): number;
  clearTimer(id: number): void;
}

export interface BenchmarkOptions {
  /** Progress 0..1 and the German label of the running stage (called a few times per second). */
  onProgress?(fraction: number, label: string): void;
  /** Aborting restores the renderer state and rejects with an AbortError. */
  signal?: AbortSignal;
  seed?: number;
  /** Definitions and scene to use (default: derived from the content registry). */
  content?: BenchContent;
  /** Multiplier on all stage durations (default 1 ≈ 21 s of stages). Values < 1 are for automated checks only. */
  timeScale?: number;
  /** State the render contract cannot report, to put back after the run. */
  restore?: {
    layout?: RoomLayout | null;
    /** Default: dynamic resolution stays off after the run. */
    dynamicResolution?: { enabled: boolean; targetFps: number } | null;
  };
  presets?: QualityPresets;
  env?: BenchEnv;
}

export interface BenchStagePlan {
  id: string;
  label: string;
  actors: number;
  /** Scripted effect events per second on top of the scene's own combat events. */
  burst: number;
  preset: PresetName;
  quality: QualitySettings;
  /** Frames rendered but not measured after switching to this stage (shader compiles, pool growth). */
  settleMs: number;
  measureMs: number;
}

const PRESET_LABELS: Record<PresetName, string> = { low: 'Stufe Niedrig', medium: 'Stufe Mittel', high: 'Stufe Hoch', ultra: 'Stufe Ultra' };
const MAX_STAGE_FRAMES = 4096;
/** A stage that has not collected MIN_STAGE_FRAMES keeps running up to this factor of its planned time. */
const SLOW_DEVICE_FACTOR = 3;
const STALL_FRAME_MS = 250;
const SUSPEND_FRAME_MS = 1000;
const WATCHDOG_MS = 500;
const WATCHDOG_LIMIT_MS = 6000;

/** The fixed stage sequence. Pure — the documentation table in docs/PERFORMANCE.md mirrors this function. */
export function buildBenchPlan(presets: QualityPresets = QUALITY_PRESETS, timeScale = 1): BenchStagePlan[] {
  const k = Math.max(0.05, timeScale);
  const high = presets.high;
  const stage = (id: string, label: string, actors: number, burst: number, quality: QualitySettings, settleMs: number, measureMs: number): BenchStagePlan => ({
    id,
    label,
    actors,
    burst,
    preset: quality.preset,
    quality: cloneQuality(quality),
    settleMs: settleMs * k,
    measureMs: measureMs * k,
  });
  const plan: BenchStagePlan[] = [
    stage('warmup', 'Aufwärmen', 30, 12, high, 0, 1200),
    stage('refresh', 'Bildwiederholrate', 2, 0, presets.low, 300, 800),
    stage('actors_10', '10 Figuren', 10, 0, high, 350, 1250),
    stage('actors_60', '60 Figuren', 60, 0, high, 350, 1250),
    stage('actors_30', '30 Figuren', 30, 0, high, 350, 1250),
    stage('shadows_off', 'Schatten aus', 30, 0, { ...high, shadows: 'off' }, 350, 1250),
    stage('post_off', 'Nachbearbeitung aus', 30, 0, { ...high, bloom: false, antialias: 'none', vignette: false, colorGrading: false }, 350, 1250),
    stage('scale_low', 'Reduzierte Auflösung', 30, 0, { ...high, renderScale: high.renderScale * 0.6 }, 350, 1250),
    stage('effects', 'Effektgewitter', 30, 40, high, 350, 1250),
  ];
  for (const name of PRESET_ORDER) plan.push(stage('preset_' + name, PRESET_LABELS[name], 30, 0, presets[name], 500, 1250));
  return plan;
}

/** Planned duration of a plan in ms (settle + measure of every stage). */
export function planDuration(plan: readonly BenchStagePlan[]): number {
  let ms = 0;
  for (const s of plan) ms += s.settleMs + s.measureMs;
  return ms;
}

export function browserBenchEnv(): BenchEnv {
  return {
    requestFrame: (cb) => requestAnimationFrame(cb),
    cancelFrame: (id) => cancelAnimationFrame(id),
    now: () => performance.now(),
    isHidden: () => typeof document !== 'undefined' && document.visibilityState === 'hidden',
    onHidden: (cb) => {
      if (typeof document === 'undefined') return () => {};
      const handler = (): void => {
        if (document.visibilityState === 'hidden') cb();
      };
      document.addEventListener('visibilitychange', handler);
      return () => document.removeEventListener('visibilitychange', handler);
    },
    setTimer: (cb, ms) => setInterval(cb, ms) as unknown as number,
    clearTimer: (id) => clearInterval(id),
  };
}

function abortError(): Error {
  if (typeof DOMException !== 'undefined') return new DOMException('Benchmark aborted', 'AbortError');
  const e = new Error('Benchmark aborted');
  e.name = 'AbortError';
  return e;
}

function sameQuality(a: QualitySettings, b: QualitySettings): boolean {
  for (const key in a) if (a[key as keyof QualitySettings] !== b[key as keyof QualitySettings]) return false;
  return true;
}

/** Fields the renderer can only apply by rebuilding the room when the environment kit has no `setQuality`. */
function needsRoomRebuild(a: QualitySettings, b: QualitySettings): boolean {
  return a.envDetail !== b.envDetail || a.fog !== b.fog || a.liquids !== b.liquids || a.weather !== b.weather;
}

/** Device description from what the page can see. Uses the renderer's existing WebGL2 context for the GPU strings. */
export function collectDeviceInfo(renderer: GameRenderer): BenchDeviceInfo {
  const info: BenchDeviceInfo = {
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
    devicePixelRatio: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
    cssWidth: 0,
    cssHeight: 0,
    canvasWidth: 0,
    canvasHeight: 0,
    webglRenderer: '',
    webglVendor: '',
    softwareRenderer: false,
    gpuTimer: false,
    canvasVisible: true,
    hardwareConcurrency: typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 0 : 0,
    deviceMemory: typeof navigator !== 'undefined' ? (navigator as unknown as { deviceMemory?: number }).deviceMemory || 0 : 0,
  };
  const canvas = renderer.canvas as HTMLCanvasElement | undefined;
  if (!canvas) return info;
  info.cssWidth = canvas.clientWidth || 0;
  info.cssHeight = canvas.clientHeight || 0;
  info.canvasWidth = canvas.width || 0;
  info.canvasHeight = canvas.height || 0;
  try {
    // asking for the context type that already exists returns the renderer's own context
    const gl = typeof canvas.getContext === 'function' ? (canvas.getContext('webgl2') as WebGL2RenderingContext | null) : null;
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      info.webglRenderer = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
      info.webglVendor = String(gl.getParameter(ext ? ext.UNMASKED_VENDOR_WEBGL : gl.VENDOR) ?? '');
    }
  } catch {
    /* strings stay empty */
  }
  info.softwareRenderer = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(info.webglRenderer);
  return info;
}

/**
 * A canvas that is not presented does not measure the device: browsers may skip compositing it, and without
 * the present there is no back-pressure from the GPU. The app parks its canvas in a `visibility: hidden`
 * container outside the game screen — for the duration of the run the benchmark overrides that on the canvas
 * itself (a visible child of a hidden parent is rendered). `display: none`, a detached or a zero-sized canvas
 * cannot be fixed from here and makes the report invalid ('canvas_hidden').
 */
export function ensureCanvasVisible(canvas: HTMLCanvasElement | undefined): { visible: boolean; restore(): void } {
  const noop = { visible: true, restore: (): void => {} };
  if (!canvas || typeof getComputedStyle !== 'function' || !canvas.style || typeof canvas.getBoundingClientRect !== 'function') return noop;
  let restore = noop.restore;
  try {
    const hiddenBy = (v: string): boolean => v === 'hidden' || v === 'collapse';
    if (hiddenBy(getComputedStyle(canvas).visibility)) {
      const prev = canvas.style.visibility;
      canvas.style.visibility = 'visible';
      restore = () => {
        canvas.style.visibility = prev;
      };
    }
    const cs = getComputedStyle(canvas);
    let visible = canvas.isConnected !== false && cs.display !== 'none' && !hiddenBy(cs.visibility);
    if (visible && typeof canvas.checkVisibility === 'function') visible = canvas.checkVisibility();
    if (visible) {
      const r = canvas.getBoundingClientRect();
      // layout-less test DOMs report 0×0 for everything: only trust a zero size when the page has a size itself
      const pageHasLayout = typeof document !== 'undefined' && document.documentElement.getBoundingClientRect().width > 0;
      if (pageHasLayout && (r.width <= 0 || r.height <= 0)) visible = false;
    }
    return { visible, restore };
  } catch {
    return { visible: true, restore };
  }
}

export async function runBenchmark(renderer: GameRenderer, opts: BenchmarkOptions = {}): Promise<BenchmarkReport> {
  const env = opts.env ?? browserBenchEnv();
  const presets = opts.presets ?? QUALITY_PRESETS;
  const seed = opts.seed ?? BENCH_SEED;
  const signal = opts.signal;
  if (signal?.aborted) throw abortError();

  const plan = buildBenchPlan(presets, opts.timeScale ?? 1);
  const totalMs = planDuration(plan);
  const scene = new BenchScene(opts.content ?? benchContentFromRegistry(), seed);
  const prevQuality = renderer.getQuality();
  const startedAt = env.now();

  const intervals = new Float32Array(MAX_STAGE_FRAMES);
  const scratch = new Float32Array(MAX_STAGE_FRAMES);
  const stages: StageResult[] = [];
  const presetResults: Record<PresetName, StageResult | null> = { low: null, medium: null, high: null, ultra: null };

  let hidden = env.isHidden();
  let suspendedFrames = 0;
  let suspendedMs = 0;
  let contextLost = false;
  let aborted = false;
  let stalledMs = 0;
  let gpuTimer = false;
  const memory: BenchMemory = { heapMb: -1, geometries: 0, textures: 0, programs: 0 };
  let raf = 0;
  let lastTickWall = env.now();
  let bail: (() => void) | null = null;

  const stop = (): void => {
    if (raf) env.cancelFrame(raf);
    raf = 0;
    if (bail) bail();
  };
  const offHidden = env.onHidden(() => {
    hidden = true;
    stop();
  });
  const onAbort = (): void => {
    aborted = true;
    stop();
  };
  signal?.addEventListener('abort', onAbort);
  const canvas = renderer.canvas as HTMLCanvasElement | undefined;
  const shown = ensureCanvasVisible(canvas);
  const onLost = (): void => {
    contextLost = true;
    stop();
  };
  canvas?.addEventListener?.('webglcontextlost', onLost);
  // rAF never fires in a hidden / fully throttled page: the watchdog ends the run instead of hanging forever
  const watchdog = env.setTimer(() => {
    if (env.isHidden()) hidden = true;
    // only while a stage is waiting for frames (loading a layout legitimately blocks for a while)
    if (bail && env.now() - lastTickWall > 2 * WATCHDOG_MS) stalledMs += WATCHDOG_MS;
    if (hidden || stalledMs >= WATCHDOG_LIMIT_MS) stop();
  }, WATCHDOG_MS);
  // the third gap above one second makes the report invalid anyway — do not keep a stage running on such frames
  const giveUp = (): boolean => aborted || hidden || contextLost || suspendedFrames >= MAX_SUSPENDED_FRAMES || stalledMs >= WATCHDOG_LIMIT_MS;

  /** Render one stage; resolves when it has enough frames (or the run was stopped). */
  const runStage = (p: BenchStagePlan, doneBeforeMs: number): Promise<StageResult> =>
    new Promise<StageResult>((resolve) => {
      const result = createStageResult(p.id, p.label, p.actors, p.preset);
      let lastT = -1;
      let elapsed = 0;
      let settleFrames = 0;
      let measured = 0;
      let n = 0;
      let cpuSum = 0;
      let lastProgress = -1e9;
      const finish = (): void => {
        bail = null;
        raf = 0;
        summarizeStage(result, intervals, n, scratch, cpuSum, p.measureMs);
        const s = renderer.stats();
        result.gpuMs = s.gpuMs;
        result.drawCalls = s.drawCalls;
        result.triangles = s.triangles;
        result.particles = s.particles;
        result.lights = s.lights;
        result.width = s.width;
        result.height = s.height;
        result.scale = s.scale;
        if (s.gpuMs >= 0) gpuTimer = true;
        memory.heapMb = Math.max(memory.heapMb, s.heapMb);
        memory.geometries = Math.max(memory.geometries, s.geometries);
        memory.textures = Math.max(memory.textures, s.textures);
        memory.programs = Math.max(memory.programs, s.programs);
        resolve(result);
      };
      bail = finish;
      const tick = (t: number): void => {
        raf = 0;
        if (giveUp()) return finish();
        lastTickWall = env.now();
        const interval = lastT < 0 ? 0 : t - lastT;
        lastT = t;
        const dt = interval > 0 ? Math.min(0.1, interval / 1000) : 0;
        const c0 = env.now();
        scene.step(dt);
        const events = scene.events;
        for (let i = 0; i < events.length; i++) renderer.handleEvent(events[i]!);
        renderer.render(scene.frame, dt);
        const cpu = env.now() - c0;
        if (interval > 0) {
          elapsed += interval;
          if (elapsed < p.settleMs || settleFrames < 3) {
            settleFrames++;
          } else if (interval > SUSPEND_FRAME_MS) {
            // the page did not run at all for a while: not a frame time
            suspendedFrames++;
            suspendedMs += interval;
            if (giveUp()) return finish();
          } else {
            if (interval > STALL_FRAME_MS) result.stalls++;
            intervals[n++] = interval;
            cpuSum += cpu;
            measured += interval;
          }
        }
        if (opts.onProgress && c0 - lastProgress > 120) {
          lastProgress = c0;
          opts.onProgress(Math.min(0.99, (doneBeforeMs + Math.min(elapsed, p.settleMs + p.measureMs)) / totalMs), p.label);
        }
        const enough = measured >= p.measureMs && n >= MIN_STAGE_FRAMES;
        if (enough || measured >= p.measureMs * SLOW_DEVICE_FACTOR || n >= MAX_STAGE_FRAMES) return finish();
        raf = env.requestFrame(tick);
      };
      raf = env.requestFrame(tick);
    });

  let failure: unknown = null;
  try {
    opts.onProgress?.(0, 'Vorbereiten');
    renderer.setActive(true);
    renderer.setDynamicResolution(false, 60);
    renderer.setQuality(plan[0]!.quality);
    let applied = plan[0]!.quality;
    await renderer.setLayout(scene.layout);
    let doneMs = 0;
    for (const p of plan) {
      if (giveUp()) break;
      if (!sameQuality(applied, p.quality)) {
        renderer.setQuality(p.quality);
        // setQuality may start an un-awaited rebuild; load the room explicitly so no frame is measured without it
        if (needsRoomRebuild(applied, p.quality)) await renderer.setLayout(scene.layout);
        applied = p.quality;
        if (giveUp()) break;
      }
      scene.setActors(p.actors);
      scene.setBurst(p.burst);
      lastTickWall = env.now();
      const result = await runStage(p, doneMs);
      doneMs += p.settleMs + p.measureMs;
      if (giveUp()) break; // a stopped stage is incomplete: do not report it
      stages.push(result);
      if (p.id.startsWith('preset_')) presetResults[p.preset] = result;
    }
  } catch (err) {
    failure = err;
  } finally {
    env.clearTimer(watchdog);
    offHidden();
    signal?.removeEventListener('abort', onAbort);
    canvas?.removeEventListener?.('webglcontextlost', onLost);
    if (raf) env.cancelFrame(raf);
    shown.restore();
    // put the renderer back the way it was
    try {
      opts.onProgress?.(0.99, 'Wiederherstellen');
      renderer.setQuality(prevQuality);
      const dyn = opts.restore?.dynamicResolution;
      renderer.setDynamicResolution(dyn ? dyn.enabled : false, dyn ? dyn.targetFps : 60);
      if (opts.restore?.layout) await renderer.setLayout(opts.restore.layout);
    } catch (err) {
      failure = failure ?? err;
    }
  }
  if (failure) throw failure;
  if (aborted) throw abortError();

  const durationMs = env.now() - startedAt;
  const analysis = analyzeBenchmark({ stages, presets: presetResults, hidden, stalledMs, suspendedFrames, suspendedMs, contextLost, canvasHidden: !shown.visible, durationMs });
  const device = collectDeviceInfo(renderer);
  device.gpuTimer = gpuTimer;
  device.canvasVisible = shown.visible;
  opts.onProgress?.(1, 'Fertig');
  return { version: 1, seed, ...analysis, stages, presets: presetResults, device, memory, durationMs, finishedAt: Date.now() };
}
