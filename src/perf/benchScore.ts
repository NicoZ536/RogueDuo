/**
 * Benchmark report types and the pure maths behind them: stage statistics, refresh-rate estimate, bottleneck
 * hints, the 0–100 score and the preset recommendation. No DOM, no renderer — unit tested with fabricated data.
 * The derivations are documented for humans in docs/PERFORMANCE.md §3.
 */
import type { QualitySettings } from '../render/api';
import type { GraphicsSettings } from '../save/schema';
import { computeStats, createRingStats, snapRefreshRate } from './ring';

export type PresetName = QualitySettings['preset'];
export const PRESET_ORDER: readonly PresetName[] = ['low', 'medium', 'high', 'ultra'];

export type BenchInvalidReason = '' | 'hidden' | 'canvas_hidden' | 'throttled' | 'suspended' | 'too_few_frames' | 'context_lost' | 'not_rendering';

export interface StageResult {
  /** Stable id: warmup | refresh | actors_10 | actors_60 | actors_30 | shadows_off | post_off | scale_low | effects | preset_<name>. */
  id: string;
  /** German label for progress displays. */
  label: string;
  actors: number;
  preset: PresetName;
  /** Measured frames (after the settle period). */
  frames: number;
  durationMs: number;
  avgMs: number;
  p95Ms: number;
  p99Ms: number;
  maxMs: number;
  /** 1000 / avgMs and 1000 / p95Ms. */
  fps: number;
  fpsP95: number;
  /** JS time per frame inside the benchmark loop (scene step + events + render()), mean in ms. */
  cpuMs: number;
  /** Renderer GPU timer (smoothed) at the end of the stage, -1 when unavailable. */
  gpuMs: number;
  drawCalls: number;
  triangles: number;
  particles: number;
  lights: number;
  width: number;
  height: number;
  scale: number;
  /** Frames longer than 250 ms inside the measurement. */
  stalls: number;
  /** False when the stage did not collect enough frames to be meaningful. */
  valid: boolean;
}

export interface BenchDeviceInfo {
  userAgent: string;
  devicePixelRatio: number;
  cssWidth: number;
  cssHeight: number;
  canvasWidth: number;
  canvasHeight: number;
  webglRenderer: string;
  webglVendor: string;
  /** True when the WebGL renderer string names a software rasteriser (SwiftShader, llvmpipe …). */
  softwareRenderer: boolean;
  /** EXT_disjoint_timer_query_webgl2 delivered values during the run. */
  gpuTimer: boolean;
  /** The canvas was displayed during the run (see ensureCanvasVisible in ./benchmark.ts). */
  canvasVisible: boolean;
  hardwareConcurrency: number;
  /** navigator.deviceMemory in GB or 0 when unavailable. */
  deviceMemory: number;
}

export type BenchLimit = 'display' | 'gpu' | 'cpu' | 'mixed' | 'unknown';

export interface BenchAnalysis {
  valid: boolean;
  invalidReason: BenchInvalidReason;
  /** 0–100, see scoreFromStages(). 0 for invalid runs. */
  score: number;
  /** Recommended preset ('low' when nothing qualifies or the run is invalid — check `valid`). */
  preset: PresetName;
  /** Estimated display refresh rate in Hz (0 = unknown). */
  refreshHz: number;
  /** True when the estimate is a vsync-locked common rate; false = lower bound (device never reached its refresh). */
  refreshSnapped: boolean;
  cpuBound: boolean;
  gpuBound: boolean;
  limitedBy: BenchLimit;
  /** Average frame-time cost in ms of shadows / bloom+post at 30 actors on 'high' (can be ~0 when display-limited). */
  shadowCostMs: number;
  postCostMs: number;
  /** Relative frame-time gain of the lower render scale (0.2 = 20 % faster). */
  scaleGain: number;
}

/** Highest memory use seen at the end of a stage. The renderer's counters are always known, the JS heap only in Chrome. */
export interface BenchMemory {
  /** JS heap in MB, -1 = the browser does not tell. */
  heapMb: number;
  geometries: number;
  textures: number;
  programs: number;
}

export interface BenchmarkReport extends BenchAnalysis {
  version: 1;
  seed: number;
  stages: StageResult[];
  /** Per-preset measurement (30 actors), null when the stage did not run. */
  presets: Record<PresetName, StageResult | null>;
  device: BenchDeviceInfo;
  memory: BenchMemory;
  durationMs: number;
  /** Unix time in ms when the run finished. */
  finishedAt: number;
}

/** Frames a stage needs to be trusted (fewer are accepted only when they span the whole planned time). */
export const MIN_STAGE_FRAMES = 8;
export const MIN_SLOW_FRAMES = 3;
/** Number of > 1 s gaps inside measurements from which a run counts as interrupted. */
export const MAX_SUSPENDED_FRAMES = 3;
/** Recommendation thresholds (p95 fps of the 30-actor preset stage). */
export const PRESET_MIN_FPS_P95 = 55;
export const ULTRA_MIN_FPS_P95 = 100;
/** Score normalisation: p95/avg blend of 120 fps = 100 points. */
export const SCORE_REFERENCE_FPS = 120;
/** Weights of the scored stages (all on the 'high' preset). */
export const SCORE_WEIGHTS: Readonly<Record<string, number>> = { actors_10: 0.15, actors_30: 0.4, actors_60: 0.25, effects: 0.2 };

export function createStageResult(id: string, label: string, actors: number, preset: PresetName): StageResult {
  return { id, label, actors, preset, frames: 0, durationMs: 0, avgMs: 0, p95Ms: 0, p99Ms: 0, maxMs: 0, fps: 0, fpsP95: 0, cpuMs: 0, gpuMs: -1, drawCalls: 0, triangles: 0, particles: 0, lights: 0, width: 0, height: 0, scale: 1, stalls: 0, valid: false };
}

const scratchStats = createRingStats();

/**
 * Fill the timing fields of a stage from its recorded frame intervals. `scratch.length` must be ≥ n.
 * A stage is valid with MIN_STAGE_FRAMES frames, or — on very slow devices — with at least MIN_SLOW_FRAMES
 * frames that cover the planned measuring time (`plannedMs`; 0 = unknown).
 */
export function summarizeStage(out: StageResult, intervals: Float32Array, n: number, scratch: Float32Array, cpuSumMs: number, plannedMs = 0): StageResult {
  const s = computeStats(intervals, n, scratch, scratchStats);
  out.frames = n;
  out.avgMs = s.avg;
  out.p95Ms = s.p95;
  out.p99Ms = s.p99;
  out.maxMs = s.max;
  out.fps = s.avg > 0 ? 1000 / s.avg : 0;
  out.fpsP95 = s.p95 > 0 ? 1000 / s.p95 : 0;
  out.cpuMs = n > 0 ? cpuSumMs / n : 0;
  out.durationMs = s.avg * n;
  out.valid = n >= MIN_STAGE_FRAMES || (n >= MIN_SLOW_FRAMES && plannedMs > 0 && out.durationMs >= plannedMs);
  return out;
}

export function findStage(stages: readonly StageResult[], id: string): StageResult | null {
  for (let i = 0; i < stages.length; i++) if ((stages[i] as StageResult).id === id) return stages[i] as StageResult;
  return null;
}

/**
 * Display refresh estimate from the lightest stages: the shortest average frame interval of any valid stage,
 * snapped to a common rate. When it does not snap, the device never ran vsync-locked and the value is only a
 * lower bound of the real refresh rate.
 */
export function estimateRefresh(stages: readonly StageResult[]): { hz: number; snapped: boolean } {
  let best: StageResult | null = null;
  for (let i = 0; i < stages.length; i++) {
    const s = stages[i] as StageResult;
    if (!s.valid || !(s.avgMs > 0)) continue;
    if (!best || s.avgMs < best.avgMs) best = s;
  }
  if (!best) return { hz: 0, snapped: false };
  // a vsync-locked stage has a tight distribution; a loose one is load-bound and says little about the display
  const tight = best.p95Ms <= best.avgMs * 1.25;
  const snapped = tight ? snapRefreshRate(best.avgMs, 0.06) : 0;
  if (snapped > 0) return { hz: snapped, snapped: true };
  return { hz: Math.round(1000 / best.avgMs), snapped: false };
}

/** A stage runs at the display's pace when its average interval is within 6 % of the refresh interval. */
export function isDisplayLimited(stage: StageResult | null, refreshHz: number, refreshSnapped: boolean): boolean {
  if (!stage || !stage.valid || !refreshSnapped || refreshHz <= 0) return false;
  return stage.avgMs <= (1000 / refreshHz) * 1.06;
}

/**
 * 0–100 score: weighted mean over the scored stages of min(1, (0.4·avg fps + 0.6·p95 fps) / 120) · 100.
 * It measures the smoothness the device actually delivers, so a display capped at 60 Hz cannot exceed 50.
 * Missing or invalid stages count as 0 fps (their weight is kept).
 */
export function scoreFromStages(stages: readonly StageResult[]): number {
  let total = 0;
  let weightSum = 0;
  for (const id in SCORE_WEIGHTS) {
    const w = SCORE_WEIGHTS[id] as number;
    weightSum += w;
    const s = findStage(stages, id);
    if (!s || !s.valid) continue;
    const fps = 0.4 * s.fps + 0.6 * s.fpsP95;
    total += w * Math.min(1, Math.max(0, fps / SCORE_REFERENCE_FPS));
  }
  if (weightSum <= 0) return 0;
  return Math.round((100 * total) / weightSum);
}

/**
 * Highest preset whose 30-actor stage holds ≥ 55 fps at p95; 'ultra' additionally needs ≥ 100 fps at p95
 * (measured — a display capped below 100 Hz can therefore never be recommended 'ultra'). Falls back to 'low'.
 */
export function recommendPreset(presets: Readonly<Record<PresetName, StageResult | null>>): PresetName {
  for (let i = PRESET_ORDER.length - 1; i >= 0; i--) {
    const name = PRESET_ORDER[i] as PresetName;
    const s = presets[name];
    if (!s || !s.valid) continue;
    const need = name === 'ultra' ? ULTRA_MIN_FPS_P95 : PRESET_MIN_FPS_P95;
    // tolerate timer granularity: 54.96 fps is "55"
    if (s.fpsP95 + 0.05 >= need) return name;
  }
  return 'low';
}

export interface AnalyzeInput {
  stages: readonly StageResult[];
  presets: Readonly<Record<PresetName, StageResult | null>>;
  /** Tab was hidden at any time during the run. */
  hidden: boolean;
  /** Accumulated time without any animation frame (watchdog) in ms. */
  stalledMs: number;
  /**
   * Frame gaps above one second inside a measurement (system overlay, debugger, throttling): how many and how long
   * in total. Such gaps are never counted as frames; a single short one does not spoil a run, several do.
   */
  suspendedFrames: number;
  suspendedMs: number;
  contextLost: boolean;
  /** The canvas could not be displayed during the run (display: none, detached, zero size). */
  canvasHidden?: boolean;
  durationMs: number;
}

/** Turn raw stage results into validity, score, recommendation and bottleneck hints. */
export function analyzeBenchmark(input: AnalyzeInput): BenchAnalysis {
  const { stages, presets } = input;
  const base = findStage(stages, 'actors_30');
  const refresh = estimateRefresh(stages);

  let invalidReason: BenchInvalidReason = '';
  if (input.contextLost) invalidReason = 'context_lost';
  else if (input.hidden) invalidReason = 'hidden';
  else if (input.canvasHidden) invalidReason = 'canvas_hidden';
  else if (input.suspendedFrames >= MAX_SUSPENDED_FRAMES || input.suspendedMs > Math.max(3000, input.durationMs * 0.15)) invalidReason = 'suspended';
  else if (input.stalledMs > Math.max(3000, input.durationMs * 0.2)) invalidReason = 'throttled';
  else if (!base || !base.valid) invalidReason = 'too_few_frames';
  else if (base.drawCalls <= 0) invalidReason = 'not_rendering';
  const valid = invalidReason === '';

  const shadowsOff = findStage(stages, 'shadows_off');
  const postOff = findStage(stages, 'post_off');
  const scaleLow = findStage(stages, 'scale_low');
  const shadowCostMs = base && shadowsOff && shadowsOff.valid ? base.avgMs - shadowsOff.avgMs : 0;
  const postCostMs = base && postOff && postOff.valid ? base.avgMs - postOff.avgMs : 0;
  const scaleGain = base && scaleLow && scaleLow.valid && base.avgMs > 0 ? (base.avgMs - scaleLow.avgMs) / base.avgMs : 0;

  let limitedBy: BenchLimit = 'unknown';
  let cpuBound = false;
  let gpuBound = false;
  if (valid && base) {
    if (isDisplayLimited(base, refresh.hz, refresh.snapped)) {
      limitedBy = 'display';
    } else {
      // fill-rate bound: fewer pixels help a lot. CPU / geometry bound: the frame time ignores the resolution,
      // or JS alone already eats most of the frame.
      gpuBound = scaleGain >= 0.15;
      cpuBound = scaleGain < 0.07 || base.cpuMs >= base.avgMs * 0.6;
      limitedBy = gpuBound && cpuBound ? 'mixed' : gpuBound ? 'gpu' : cpuBound ? 'cpu' : 'mixed';
    }
  }

  return {
    valid,
    invalidReason,
    score: valid ? scoreFromStages(stages) : 0,
    preset: valid ? recommendPreset(presets) : 'low',
    refreshHz: refresh.hz,
    refreshSnapped: refresh.snapped,
    cpuBound,
    gpuBound,
    limitedBy,
    shadowCostMs,
    postCostMs,
    scaleGain,
  };
}

/** Recommended preset of a report, or null when the run was invalid (keep whatever was stored before). */
export function presetFromReport(report: Pick<BenchmarkReport, 'valid' | 'preset'>): PresetName | null {
  return report.valid ? report.preset : null;
}

/**
 * Store a benchmark result in the graphics settings (returns a copy; the input is not modified). An invalid
 * report changes nothing. The user's own `preset` choice is never touched — 'auto' resolves through `autoPreset`.
 */
export function applyAutoPreset(settings: GraphicsSettings, report: Pick<BenchmarkReport, 'valid' | 'preset' | 'score'>): GraphicsSettings {
  const out: GraphicsSettings = { ...settings };
  const preset = presetFromReport(report);
  if (preset === null) return out;
  out.autoPreset = preset;
  out.benchmarkScore = report.score;
  return out;
}

/** The preset the renderer should use for these settings ('auto' → last benchmark result, else `fallback`). */
export function resolvePreset(settings: Pick<GraphicsSettings, 'preset' | 'autoPreset'>, fallback: PresetName = 'medium'): PresetName {
  if (settings.preset !== 'auto') return settings.preset;
  return settings.autoPreset ?? fallback;
}

/** German one-line summary for logs and the harness. */
export function describeReport(r: BenchmarkReport): string {
  if (!r.valid) return `Leistungstest ungültig (${r.invalidReason})`;
  const limit = { display: 'Bildschirm-begrenzt', gpu: 'GPU-begrenzt', cpu: 'CPU-begrenzt', mixed: 'CPU+GPU', unknown: 'unbekannt' }[r.limitedBy];
  return `${r.score} Punkte · Empfehlung ${r.preset} · ~${r.refreshHz} Hz${r.refreshSnapped ? '' : ' (Untergrenze)'} · ${limit}${r.device.softwareRenderer ? ' · SOFTWARE-RENDERER (keine Gerätewerte)' : ''}`;
}
