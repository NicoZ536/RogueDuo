/**
 * Performance tooling entry point: monitor + overlay, device benchmark, dynamic quality.
 * Guide: docs/PERFORMANCE.md. Uses only the public renderer API (src/render/api.ts, src/render/index.ts).
 */
export { createPerfMonitor } from './monitor';
export type { PerfMonitor, PerfMonitorOptions, PerfSnapshot, PerfFrameListener } from './monitor';
export { PerfOverlay, formatDetail, formatFps } from './overlay';
export type { OverlayMode, OverlayAnchor, OverlayData } from './overlay';
export { FrameRing, computeStats, createRingStats, percentileOfSorted, meanOfSlowest, snapRefreshRate } from './ring';
export type { RingStats } from './ring';
export { DisplayRate, MIN_DISPLAY_HZ } from './displayRate';

export { runBenchmark, buildBenchPlan, planDuration, browserBenchEnv, collectDeviceInfo, ensureCanvasVisible } from './benchmark';
export type { BenchmarkOptions, BenchStagePlan, BenchEnv } from './benchmark';
export {
  analyzeBenchmark,
  applyAutoPreset,
  describeReport,
  estimateRefresh,
  presetFromReport,
  recommendPreset,
  resolvePreset,
  scoreFromStages,
  summarizeStage,
  createStageResult,
  findStage,
  isDisplayLimited,
  MIN_STAGE_FRAMES,
  MIN_SLOW_FRAMES,
  PRESET_MIN_FPS_P95,
  PRESET_ORDER,
  SCORE_REFERENCE_FPS,
  SCORE_WEIGHTS,
  ULTRA_MIN_FPS_P95,
} from './benchScore';
export type { BenchmarkReport, BenchAnalysis, BenchDeviceInfo, BenchMemory, BenchInvalidReason, BenchLimit, PresetName, StageResult, AnalyzeInput } from './benchScore';
export { formatReportText } from './reportText';
export { BenchScene, createBenchLayout, createFrameView, createViewEntity, hash01, BENCH_SEED, BENCH_MAX_ACTORS, BENCH_ROOM } from './benchScene';
export type { BenchContent } from './benchScene';
export { benchContentFromRegistry } from './benchContent';
export type { BenchContentOptions } from './benchContent';

export { createDynamicQuality, UNKNOWN_DISPLAY_FPS } from './dynamicQuality';
export type { DynamicQuality, DynamicQualityListener, DynamicQualityOptions } from './dynamicQuality';
export { QualityGovernor, buildLadder, ladderQuality, DEFAULT_GOVERNOR, LADDER_ORDER, LADDER_LABELS, ROOM_STEPS } from './governor';
export type { GovernorConfig, GovernorChange, LadderStep, ScaleMode } from './governor';
