import { describe, expect, it } from 'vitest';
import {
  MIN_STAGE_FRAMES,
  analyzeBenchmark,
  applyAutoPreset,
  createStageResult,
  describeReport,
  estimateRefresh,
  isDisplayLimited,
  presetFromReport,
  recommendPreset,
  resolvePreset,
  scoreFromStages,
  summarizeStage,
} from '../../../src/perf/benchScore';
import type { AnalyzeInput, BenchmarkReport, PresetName, StageResult } from '../../../src/perf/benchScore';
import { formatReportText } from '../../../src/perf/reportText';
import type { GraphicsSettings } from '../../../src/save/schema';

/** Fabricated stage: `avg` and `p95` in ms. */
function stage(id: string, avg: number, p95 = avg * 1.05, extra: Partial<StageResult> = {}): StageResult {
  const preset = (id.startsWith('preset_') ? id.slice(7) : 'high') as PresetName;
  return { ...createStageResult(id, id, 30, preset), frames: 100, durationMs: avg * 100, avgMs: avg, p95Ms: p95, p99Ms: p95 * 1.1, maxMs: p95 * 1.3, fps: 1000 / avg, fpsP95: 1000 / p95, cpuMs: avg * 0.3, drawCalls: 90, triangles: 50000, valid: true, ...extra };
}

interface Device {
  /** Frame time in ms on 'high' with 30 actors, before vsync. */
  base: number;
  refresh: number;
  /** Share of the frame that scales with the pixel count. */
  fill?: number;
  cpuShare?: number;
}

/** A simple device model → the full set of stages the benchmark would record. */
function fabricate(d: Device): { stages: StageResult[]; presets: Record<PresetName, StageResult | null> } {
  const vsync = 1000 / d.refresh;
  const fill = d.fill ?? 0.5;
  // frame time = max(work, vsync interval); p95 a little above the average
  const mk = (id: string, work: number): StageResult => {
    const avg = Math.max(work, vsync);
    return stage(id, avg, avg * (work > vsync ? 1.12 : 1.03), { cpuMs: work * (d.cpuShare ?? 0.3) });
  };
  const b = d.base;
  const stages = [
    mk('warmup', b * 1.1),
    mk('refresh', b * 0.15),
    mk('actors_10', b * 0.6),
    mk('actors_60', b * 1.6),
    mk('actors_30', b),
    mk('shadows_off', b * 0.8),
    mk('post_off', b * 0.9),
    mk('scale_low', b * (1 - fill * 0.64)),
    mk('effects', b * 1.25),
  ];
  const presets = { low: mk('preset_low', b * 0.4), medium: mk('preset_medium', b * 0.65), high: mk('preset_high', b), ultra: mk('preset_ultra', b * 1.3) };
  stages.push(presets.low, presets.medium, presets.high, presets.ultra);
  return { stages, presets };
}

function input(d: Device, extra: Partial<AnalyzeInput> = {}): AnalyzeInput {
  return { ...fabricate(d), hidden: false, stalledMs: 0, suspendedFrames: 0, suspendedMs: 0, contextLost: false, durationMs: 21000, ...extra };
}

describe('stage summary', () => {
  it('turns recorded intervals into avg / p95 / fps', () => {
    const intervals = new Float32Array(64);
    for (let i = 0; i < 40; i++) intervals[i] = i === 39 ? 30 : 10;
    const s = summarizeStage(createStageResult('actors_30', '30 Figuren', 30, 'high'), intervals, 40, new Float32Array(64), 120);
    expect(s.frames).toBe(40);
    expect(s.avgMs).toBeCloseTo(10.5, 5);
    expect(s.p95Ms).toBe(10);
    expect(s.p99Ms).toBe(30);
    expect(s.maxMs).toBe(30);
    expect(s.fps).toBeCloseTo(1000 / 10.5, 5);
    expect(s.fpsP95).toBe(100);
    expect(s.cpuMs).toBe(3);
    expect(s.durationMs).toBeCloseTo(420, 3);
    expect(s.valid).toBe(true);
  });

  it('marks stages with too few frames invalid unless they span the planned time', () => {
    const intervals = new Float32Array(16).fill(20);
    const scratch = new Float32Array(16);
    expect(summarizeStage(createStageResult('x', 'x', 30, 'high'), intervals, MIN_STAGE_FRAMES - 1, scratch, 0).valid).toBe(false);
    expect(summarizeStage(createStageResult('x', 'x', 30, 'high'), intervals, MIN_STAGE_FRAMES, scratch, 0).valid).toBe(true);
    // a 2 fps device: 4 frames of 500 ms cover a 1.25 s stage
    intervals.fill(500);
    expect(summarizeStage(createStageResult('x', 'x', 30, 'high'), intervals, 4, scratch, 0, 1250).valid).toBe(true);
    expect(summarizeStage(createStageResult('x', 'x', 30, 'high'), intervals, 2, scratch, 0, 1250).valid).toBe(false);
    expect(summarizeStage(createStageResult('x', 'x', 30, 'high'), intervals, 0, scratch, 0, 1250)).toMatchObject({ valid: false, fps: 0, fpsP95: 0, avgMs: 0 });
  });
});

describe('score', () => {
  it('is 100 for a device that holds 120 fps everywhere and 50 for a 60 Hz-capped one', () => {
    expect(scoreFromStages(fabricate({ base: 5, refresh: 120 }).stages)).toBeGreaterThanOrEqual(98);
    const sixty = scoreFromStages(fabricate({ base: 5, refresh: 60 }).stages);
    expect(sixty).toBeGreaterThanOrEqual(48);
    expect(sixty).toBeLessThanOrEqual(50);
  });

  it('is monotonic in device speed and stays within 0..100', () => {
    let prev = 101;
    for (const base of [2, 6, 9, 14, 20, 33, 60, 150, 500]) {
      const score = scoreFromStages(fabricate({ base, refresh: 120 }).stages);
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(100);
      expect(Number.isInteger(score)).toBe(true);
      expect(score).toBeLessThanOrEqual(prev);
      prev = score;
    }
    expect(prev).toBeLessThan(5);
  });

  it('weights the stages as documented (30 actors count most)', () => {
    const only = (id: string): number => scoreFromStages([stage(id, 1000 / 120, 1000 / 120)]);
    expect(only('actors_10')).toBe(15);
    expect(only('actors_30')).toBe(40);
    expect(only('actors_60')).toBe(25);
    expect(only('effects')).toBe(20);
    expect(only('preset_ultra')).toBe(0); // not a scored stage
    // 60 fps average with 40 fps at p95 → (0.4·60 + 0.6·40) / 120 = 0.4
    expect(scoreFromStages([stage('actors_30', 1000 / 60, 25)])).toBe(16);
  });

  it('treats missing or invalid stages as zero', () => {
    expect(scoreFromStages([])).toBe(0);
    expect(scoreFromStages([stage('actors_30', 8.33, 8.33, { valid: false })])).toBe(0);
  });
});

describe('preset recommendation', () => {
  const rec = (d: Device): PresetName => recommendPreset(fabricate(d).presets);

  it('picks the highest preset that holds 55 fps at p95 with 30 actors', () => {
    expect(rec({ base: 60, refresh: 60 })).toBe('low'); // even low: 24 ms · 1.12 → 37 fps
    expect(rec({ base: 36, refresh: 60 })).toBe('low'); // low 14.4 ms ok, medium 23.4 ms not
    expect(rec({ base: 22, refresh: 60 })).toBe('medium'); // medium 14.3 ms, high 22 ms
    expect(rec({ base: 14, refresh: 60 })).toBe('high'); // high vsync-locked at 16.7 · 1.03 = 58 fps
  });

  it('recommends ultra only when the ultra stage really reaches 100 fps at p95', () => {
    expect(rec({ base: 5, refresh: 120 })).toBe('ultra'); // 6.5 ms work, vsync 8.33 · 1.03 → 116 fps
    expect(rec({ base: 5, refresh: 60 })).toBe('high'); // same device behind a 60 Hz cap: not provable → high
    expect(rec({ base: 7.5, refresh: 120 })).toBe('high'); // ultra 9.75 ms · 1.12 → 91 fps
    expect(rec({ base: 5, refresh: 90 })).toBe('high');
  });

  it('uses exact thresholds with a small tolerance for timer granularity', () => {
    const at = (p95: number): Record<PresetName, StageResult | null> => ({ low: stage('preset_low', 8, 8), medium: stage('preset_medium', p95 * 0.9, p95), high: null, ultra: null });
    expect(recommendPreset(at(1000 / 55))).toBe('medium');
    expect(recommendPreset(at(1000 / 54.97))).toBe('medium');
    expect(recommendPreset(at(1000 / 54.5))).toBe('low');
    const ultra = (p95: number): Record<PresetName, StageResult | null> => ({ low: null, medium: null, high: stage('preset_high', 8, 9), ultra: stage('preset_ultra', 8.4, p95) });
    expect(recommendPreset(ultra(10))).toBe('ultra');
    expect(recommendPreset(ultra(10.2))).toBe('high');
  });

  it('skips invalid or missing preset stages and falls back to low', () => {
    expect(recommendPreset({ low: null, medium: null, high: null, ultra: null })).toBe('low');
    expect(recommendPreset({ low: stage('preset_low', 8), medium: stage('preset_medium', 8), high: stage('preset_high', 8, 8, { valid: false }), ultra: null })).toBe('medium');
  });
});

describe('refresh estimate and bottleneck hints', () => {
  it('snaps the fastest stable stage to a display rate', () => {
    expect(estimateRefresh(fabricate({ base: 5, refresh: 120 }).stages)).toEqual({ hz: 120, snapped: true });
    expect(estimateRefresh(fabricate({ base: 5, refresh: 60 }).stages)).toEqual({ hz: 60, snapped: true });
    // slow device that never reaches its display rate: lower bound only
    const slow = estimateRefresh(fabricate({ base: 150, refresh: 60 }).stages);
    expect(slow.snapped).toBe(false);
    expect(slow.hz).toBe(Math.round(1000 / (150 * 0.15)));
    expect(estimateRefresh([])).toEqual({ hz: 0, snapped: false });
    // a jittery stage near 60 fps is load-bound, not vsync-locked
    expect(estimateRefresh([stage('refresh', 16.6, 24)]).snapped).toBe(false);
  });

  it('detects display-limited, GPU-bound and CPU-bound devices', () => {
    const display = analyzeBenchmark(input({ base: 6, refresh: 120 }));
    expect(display).toMatchObject({ valid: true, limitedBy: 'display', cpuBound: false, gpuBound: false, refreshHz: 120, refreshSnapped: true });

    const gpu = analyzeBenchmark(input({ base: 25, refresh: 120, fill: 0.7, cpuShare: 0.2 }));
    expect(gpu).toMatchObject({ limitedBy: 'gpu', gpuBound: true, cpuBound: false });
    expect(gpu.scaleGain).toBeCloseTo(0.448, 3);

    const cpu = analyzeBenchmark(input({ base: 25, refresh: 120, fill: 0.05, cpuShare: 0.8 }));
    expect(cpu).toMatchObject({ limitedBy: 'cpu', gpuBound: false, cpuBound: true });

    const mixed = analyzeBenchmark(input({ base: 25, refresh: 120, fill: 0.5, cpuShare: 0.7 }));
    expect(mixed).toMatchObject({ limitedBy: 'mixed', gpuBound: true, cpuBound: true });
  });

  it('reports the cost of shadows and post processing', () => {
    const a = analyzeBenchmark(input({ base: 20, refresh: 120 }));
    expect(a.shadowCostMs).toBeCloseTo(4, 5);
    expect(a.postCostMs).toBeCloseTo(2, 5);
    // display-limited: both variants run at vsync → no measurable cost
    const b = analyzeBenchmark(input({ base: 5, refresh: 60 }));
    expect(b.shadowCostMs).toBeCloseTo(0, 5);
  });

  it('isDisplayLimited needs a snapped refresh rate', () => {
    const s = stage('actors_30', 16.7);
    expect(isDisplayLimited(s, 60, true)).toBe(true);
    expect(isDisplayLimited(s, 60, false)).toBe(false);
    expect(isDisplayLimited(stage('actors_30', 19), 60, true)).toBe(false);
    expect(isDisplayLimited(null, 60, true)).toBe(false);
  });
});

describe('validity', () => {
  it('flags hidden tabs, throttling, suspension, context loss and missing frames instead of scoring nonsense', () => {
    const good: Device = { base: 6, refresh: 120 };
    expect(analyzeBenchmark(input(good))).toMatchObject({ valid: true, invalidReason: '' });
    for (const [extra, reason] of [
      [{ hidden: true }, 'hidden'],
      [{ canvasHidden: true }, 'canvas_hidden'],
      [{ stalledMs: 6000 }, 'throttled'],
      [{ suspendedFrames: 3, suspendedMs: 3600 }, 'suspended'],
      [{ suspendedFrames: 1, suspendedMs: 9000 }, 'suspended'],
      [{ contextLost: true }, 'context_lost'],
    ] as const) {
      const a = analyzeBenchmark(input(good, extra));
      expect(a, reason).toMatchObject({ valid: false, invalidReason: reason, score: 0, preset: 'low', limitedBy: 'unknown' });
    }
    // one short interruption is tolerated (the gap itself is never counted as a frame)
    expect(analyzeBenchmark(input(good, { suspendedFrames: 1, suspendedMs: 1400 })).valid).toBe(true);
    expect(analyzeBenchmark(input(good, { stalledMs: 1000 })).valid).toBe(true);
  });

  it('needs a valid 30-actor stage that actually drew something', () => {
    const noBase = input({ base: 6, refresh: 120 });
    noBase.stages = noBase.stages.filter((s) => s.id !== 'actors_30');
    expect(analyzeBenchmark(noBase).invalidReason).toBe('too_few_frames');
    const idle = input({ base: 6, refresh: 120 });
    idle.stages.find((s) => s.id === 'actors_30')!.drawCalls = 0;
    expect(analyzeBenchmark(idle).invalidReason).toBe('not_rendering');
    expect(analyzeBenchmark({ stages: [], presets: { low: null, medium: null, high: null, ultra: null }, hidden: false, stalledMs: 0, suspendedFrames: 0, suspendedMs: 0, contextLost: false, durationMs: 0 })).toMatchObject({ valid: false, score: 0, refreshHz: 0 });
  });
});

describe('settings integration', () => {
  const settings: GraphicsSettings = { preset: 'auto', autoPreset: null, benchmarkScore: null, fpsCap: 0, dynamicResolution: true, showFps: false, showPerfOverlay: false, screenShake: 1, damageNumbers: true, reducedEffects: false, cameraZoom: 1 };

  it('presetFromReport returns null for invalid runs', () => {
    expect(presetFromReport({ valid: true, preset: 'high' })).toBe('high');
    expect(presetFromReport({ valid: false, preset: 'low' })).toBeNull();
  });

  it('applyAutoPreset stores preset and score without touching the user choice or the input object', () => {
    const next = applyAutoPreset(settings, { valid: true, preset: 'high', score: 73 });
    expect(next).toEqual({ ...settings, autoPreset: 'high', benchmarkScore: 73 });
    expect(next).not.toBe(settings);
    expect(settings.autoPreset).toBeNull();
    const manual = applyAutoPreset({ ...settings, preset: 'low' }, { valid: true, preset: 'ultra', score: 99 });
    expect(manual.preset).toBe('low');
    expect(manual.autoPreset).toBe('ultra');
  });

  it('applyAutoPreset keeps the previous result when the run was invalid', () => {
    const prev = { ...settings, autoPreset: 'medium' as const, benchmarkScore: 41 };
    expect(applyAutoPreset(prev, { valid: false, preset: 'low', score: 0 })).toEqual(prev);
  });

  it('resolvePreset maps auto to the stored recommendation', () => {
    expect(resolvePreset({ preset: 'ultra', autoPreset: 'low' })).toBe('ultra');
    expect(resolvePreset({ preset: 'auto', autoPreset: 'high' })).toBe('high');
    expect(resolvePreset({ preset: 'auto', autoPreset: null })).toBe('medium');
    expect(resolvePreset({ preset: 'auto', autoPreset: null }, 'low')).toBe('low');
  });
});

describe('report text', () => {
  const device = { userAgent: 'UA', devicePixelRatio: 3, cssWidth: 852, cssHeight: 393, canvasWidth: 1704, canvasHeight: 786, webglRenderer: 'Apple GPU', webglVendor: 'Apple', softwareRenderer: false, gpuTimer: false, canvasVisible: true, hardwareConcurrency: 6, deviceMemory: 0 };
  let memory = { heapMb: 61.7, geometries: 120, textures: 40, programs: 12 };
  const make = (d: Device, extra: Partial<AnalyzeInput> = {}, dev = device): BenchmarkReport => {
    const inp = input(d, extra);
    return { version: 1, seed: 1, ...analyzeBenchmark(inp), stages: inp.stages as StageResult[], presets: inp.presets as Record<PresetName, StageResult | null>, device: dev, memory, durationMs: 21000, finishedAt: 0 };
  };

  it('names the memory use, and says so when the browser hides the heap', () => {
    expect(formatReportText(make({ base: 5, refresh: 120 }))).toContain('Speicher: JS-Heap bis 62 MB · Grafik 120 Geometrien, 40 Texturen, 12 Shader');
    memory = { ...memory, heapMb: -1 };
    expect(formatReportText(make({ base: 5, refresh: 120 }))).toContain('Speicher: JS-Heap nicht messbar');
  });

  it('summarises valid and invalid reports in German and labels software rendering', () => {
    const ok = make({ base: 5, refresh: 120 });
    expect(describeReport(ok)).toBe(`${ok.score} Punkte · Empfehlung ultra · ~120 Hz · Bildschirm-begrenzt`);
    const text = formatReportText(ok);
    expect(text).toContain('Empfohlene Stufe: Ultra');
    expect(text).toContain('preset_ultra');
    expect(text).toContain('Apple GPU');
    expect(text).not.toContain('Software-Renderer');
    const bad = make({ base: 5, refresh: 120 }, { hidden: true });
    expect(describeReport(bad)).toBe('Leistungstest ungültig (hidden)');
    expect(formatReportText(bad)).toContain('UNGÜLTIG (hidden)');
    const soft = make({ base: 200, refresh: 60 }, {}, { ...device, softwareRenderer: true, webglRenderer: 'SwiftShader' });
    expect(describeReport(soft)).toContain('SOFTWARE-RENDERER (keine Gerätewerte)');
    expect(describeReport(soft)).toContain('(Untergrenze)');
    expect(formatReportText(soft).startsWith('ACHTUNG: Software-Renderer')).toBe(true);
  });
});
