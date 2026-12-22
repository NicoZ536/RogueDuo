import { describe, expect, it } from 'vitest';
import { buildBenchPlan, planDuration, runBenchmark } from '../../../src/perf/benchmark';
import type { BenchEnv } from '../../../src/perf/benchmark';
import { MIN_STAGE_FRAMES } from '../../../src/perf/benchScore';
import { QUALITY_PRESETS } from '../../../src/render/index';
import type { RoomLayout } from '../../../src/sim/api';
import { TEST_CONTENT, createFakeRenderer } from './helpers';
import type { FakeRenderer } from './helpers';

const STAGE_IDS = ['warmup', 'refresh', 'actors_10', 'actors_60', 'actors_30', 'shadows_off', 'post_off', 'scale_low', 'effects', 'preset_low', 'preset_medium', 'preset_high', 'preset_ultra'];

interface FakeEnv extends BenchEnv {
  /** Virtual time in ms. */
  t: number;
  frames: number;
  hide(): void;
  /** Stop delivering animation frames (a fully throttled page). */
  freeze: boolean;
  hidden: boolean;
  timers: number;
}

/**
 * Virtual browser: every animation frame advances the clock by `frameMs(frameIndex)`. Frames are pumped with
 * setImmediate so the benchmark's promises can settle in between.
 */
function fakeEnv(frameMs: (frame: number) => number): FakeEnv {
  let hiddenCb: (() => void) | null = null;
  let nextId = 1;
  const pending = new Map<number, ReturnType<typeof setImmediate>>();
  const intervals = new Map<number, ReturnType<typeof setInterval>>();
  const env: FakeEnv = {
    t: 5000,
    frames: 0,
    freeze: false,
    hidden: false,
    timers: 0,
    requestFrame(cb) {
      const id = nextId++;
      if (env.freeze) return id;
      pending.set(
        id,
        setImmediate(() => {
          pending.delete(id);
          env.t += frameMs(env.frames++);
          cb(env.t);
        }),
      );
      return id;
    },
    cancelFrame(id) {
      const h = pending.get(id);
      if (h) clearImmediate(h);
      pending.delete(id);
    },
    now: () => env.t,
    isHidden: () => env.hidden,
    onHidden(cb) {
      hiddenCb = cb;
      return () => {
        hiddenCb = null;
      };
    },
    setTimer(cb, ms) {
      const id = nextId++;
      env.timers++;
      // real 1 ms ticks; while frames are frozen each tick stands for `ms` of virtual time
      intervals.set(
        id,
        setInterval(() => {
          if (env.freeze) env.t += ms;
          cb();
        }, 1),
      );
      return id;
    },
    clearTimer(id) {
      const h = intervals.get(id);
      if (h) clearInterval(h);
      intervals.delete(id);
      env.timers--;
    },
    hide() {
      env.hidden = true;
      hiddenCb?.();
    },
  };
  return env;
}

/** Device model for the fake renderer: draw calls follow the entity count, the render scale follows the quality. */
function instrument(renderer: FakeRenderer): void {
  renderer.onRender = (frame) => {
    renderer.fakeStats.drawCalls = 20 + frame.count;
    renderer.fakeStats.triangles = 1000 * frame.count;
    renderer.fakeStats.width = Math.round(1704 * renderer.quality.renderScale);
  };
}

describe('benchmark plan', () => {
  it('contains the documented stages in order', () => {
    const plan = buildBenchPlan();
    expect(plan.map((s) => s.id)).toEqual(STAGE_IDS);
    const by = Object.fromEntries(plan.map((s) => [s.id, s]));
    expect([by.actors_10!.actors, by.actors_30!.actors, by.actors_60!.actors]).toEqual([10, 30, 60]);
    expect(by.effects!.burst).toBeGreaterThan(0);
    expect(by.actors_30!.burst).toBe(0);
    expect(by.actors_30!.quality).toEqual(QUALITY_PRESETS.high);
    expect(by.shadows_off!.quality).toEqual({ ...QUALITY_PRESETS.high, shadows: 'off' });
    expect(by.post_off!.quality).toEqual({ ...QUALITY_PRESETS.high, bloom: false, antialias: 'none', vignette: false, colorGrading: false });
    expect(by.scale_low!.quality.renderScale).toBeCloseTo(QUALITY_PRESETS.high.renderScale * 0.6);
    for (const name of ['low', 'medium', 'high', 'ultra'] as const) {
      expect(by['preset_' + name]!.quality).toEqual(QUALITY_PRESETS[name]);
      expect(by['preset_' + name]!.actors).toBe(30);
    }
    // plans own copies of the presets
    expect(by.actors_30!.quality).not.toBe(QUALITY_PRESETS.high);
  });

  it('fits the 25 s budget and scales with timeScale', () => {
    const full = planDuration(buildBenchPlan());
    expect(full).toBeLessThanOrEqual(22000);
    expect(full).toBeGreaterThan(15000);
    expect(planDuration(buildBenchPlan(QUALITY_PRESETS, 0.5))).toBeCloseTo(full / 2, 6);
  });
});

describe('runBenchmark', () => {
  it('runs every stage, measures frame times and restores the renderer', async () => {
    const renderer = createFakeRenderer({ ...QUALITY_PRESETS.medium, particles: 0.55 }); // user-tweaked settings
    instrument(renderer);
    const before = renderer.getQuality();
    const env = fakeEnv(() => 1000 / 120);
    const previousLayout = { roomId: 77 } as RoomLayout;
    const progress: [number, string][] = [];
    const report = await runBenchmark(renderer, {
      env,
      content: TEST_CONTENT,
      restore: { layout: previousLayout, dynamicResolution: { enabled: true, targetFps: 120 } },
      onProgress: (f, label) => progress.push([f, label]),
    });

    expect(report.version).toBe(1);
    expect(report.stages.map((s) => s.id)).toEqual(STAGE_IDS);
    expect(report.valid).toBe(true);
    expect(report.invalidReason).toBe('');
    for (const s of report.stages) {
      expect(s.valid, s.id).toBe(true);
      expect(s.avgMs, s.id).toBeCloseTo(8.333, 2);
      expect(s.fps, s.id).toBeCloseTo(120, 0);
      expect(s.frames, s.id).toBeGreaterThanOrEqual(MIN_STAGE_FRAMES);
      expect(s.stalls).toBe(0);
    }
    // 1250 ms at 120 fps
    expect(report.stages.find((s) => s.id === 'actors_30')!.frames).toBe(150);
    expect(report.refreshHz).toBe(120);
    expect(report.refreshSnapped).toBe(true);
    expect(report.limitedBy).toBe('display');
    expect(report.score).toBe(100);
    expect(report.preset).toBe('ultra');
    expect(report.presets.low!.id).toBe('preset_low');
    expect(report.presets.ultra!.preset).toBe('ultra');
    expect(report.seed).toBeGreaterThan(0);
    expect(report.durationMs).toBeLessThanOrEqual(25000);
    expect(report.durationMs).toBeGreaterThan(15000);
    expect(report.device).toMatchObject({ canvasWidth: 1704, canvasHeight: 786, cssWidth: 852, cssHeight: 393, gpuTimer: false, softwareRenderer: false });

    expect(report.memory).toEqual({ heapMb: 42, geometries: 10, textures: 5, programs: 12 });

    // the stages really changed the load and the settings
    const by = Object.fromEntries(report.stages.map((s) => [s.id, s]));
    expect(by.actors_10!.drawCalls).toBeLessThan(by.actors_30!.drawCalls);
    expect(by.actors_30!.drawCalls).toBeLessThan(by.actors_60!.drawCalls);
    expect(by.scale_low!.width).toBeLessThan(by.actors_30!.width);
    expect(by.effects!.actors).toBe(30);
    expect(renderer.events).toBeGreaterThan(200);

    // restore: quality, dynamic resolution, layout — in that order, after the benchmark layout
    expect(renderer.getQuality()).toEqual(before);
    expect(renderer.dynres).toEqual({ enabled: true, targetFps: 120 });
    // one load plus one awaited rebuild for each of the five changes of detail / fog / liquids / weather
    expect(renderer.layouts.length).toBe(7);
    for (const l of renderer.layouts.slice(0, 6)) expect(l.roomId).toBe(9000);
    expect(renderer.layouts[6]).toBe(previousLayout);
    expect(renderer.log.slice(0, 3)).toEqual(['active:true', 'dynres:false:60', 'quality:high:1:high:bloom:1:1:volumetric']);
    expect(renderer.log.slice(-3)).toEqual(['quality:medium:0.8:low:bloom:0.55:0.65:simple', 'dynres:true:120', 'layout:77']);
    // setQuality only when the settings actually change between stages
    expect(renderer.log.filter((l) => l.startsWith('quality:')).length).toBe(12);
    expect(env.timers).toBe(0);

    // progress is monotonic, labelled and ends at 1
    expect(progress[0]).toEqual([0, 'Vorbereiten']);
    expect(progress[progress.length - 1]).toEqual([1, 'Fertig']);
    for (let i = 1; i < progress.length; i++) expect(progress[i]![0]).toBeGreaterThanOrEqual(progress[i - 1]![0]);
    const labels = new Set(progress.map((p) => p[1]));
    for (const l of ['Aufwärmen', '30 Figuren', 'Schatten aus', 'Effektgewitter', 'Stufe Ultra', 'Wiederherstellen']) expect(labels.has(l), l).toBe(true);
  });

  it('is reproducible: two runs feed the renderer identical scenes', async () => {
    const trace = async (): Promise<string> => {
      const renderer = createFakeRenderer();
      let sig = 0;
      renderer.onRender = (frame) => {
        // cheap rolling signature over what the renderer was asked to draw
        for (let i = 0; i < frame.count; i++) {
          const e = frame.ents[i]!;
          sig = (Math.imul(sig, 31) + e.id + Math.round(e.x * 1000) + Math.round(e.y * 1000) * 7 + e.anim * 13 + e.animSeq) | 0;
        }
      };
      await runBenchmark(renderer, { env: fakeEnv((f) => (f % 9 === 0 ? 12 : 8.33)), content: TEST_CONTENT, timeScale: 0.3 });
      return `${sig}:${renderer.renders}:${renderer.events}`;
    };
    expect(await trace()).toBe(await trace());
  });

  it('measures a slow device honestly and recommends accordingly', async () => {
    const renderer = createFakeRenderer();
    instrument(renderer);
    // frame time depends on the applied quality: high 25 ms, medium 17.5 ms, low 12 ms (vsync at 120 Hz ignored)
    const env = fakeEnv(() => {
      const q = renderer.quality;
      const base = q.preset === 'low' ? 12 : q.preset === 'medium' ? 17.5 : q.preset === 'ultra' ? 31 : 25;
      return base * (q.shadows === 'off' ? 0.8 : 1) * (q.renderScale / QUALITY_PRESETS[q.preset].renderScale < 0.9 ? 0.7 : 1);
    });
    const report = await runBenchmark(renderer, { env, content: TEST_CONTENT, timeScale: 0.4 });
    expect(report.valid).toBe(true);
    expect(report.preset).toBe('medium');
    expect(report.presets.high!.fps).toBeCloseTo(40, 0);
    expect(report.presets.medium!.fpsP95).toBeCloseTo(57.1, 0);
    expect(report.score).toBeLessThan(45);
    expect(report.score).toBeGreaterThan(25);
    expect(report.shadowCostMs).toBeCloseTo(5, 1);
    expect(report.scaleGain).toBeCloseTo(0.3, 2);
    expect(report.gpuBound).toBe(true);
    expect(report.limitedBy).not.toBe('display');
    expect(report.refreshSnapped).toBe(false);
  });

  it('extends stages on very slow devices instead of reporting nothing', async () => {
    const renderer = createFakeRenderer();
    instrument(renderer);
    const report = await runBenchmark(renderer, { env: fakeEnv(() => 400), content: TEST_CONTENT, timeScale: 0.5 });
    expect(report.valid).toBe(true);
    expect(report.preset).toBe('low');
    expect(report.score).toBeLessThanOrEqual(3);
    const base = report.stages.find((s) => s.id === 'actors_30')!;
    expect(base.frames).toBeLessThan(MIN_STAGE_FRAMES);
    expect(base.frames).toBeGreaterThanOrEqual(3);
    expect(base.stalls).toBe(base.frames); // every frame is longer than 250 ms
  });

  it('aborts: restores state and rejects with an AbortError', async () => {
    const renderer = createFakeRenderer(QUALITY_PRESETS.low);
    const before = renderer.getQuality();
    const env = fakeEnv(() => 8.33);
    const controller = new AbortController();
    const previousLayout = { roomId: 5 } as RoomLayout;
    let calls = 0;
    const promise = runBenchmark(renderer, {
      env,
      content: TEST_CONTENT,
      signal: controller.signal,
      restore: { layout: previousLayout },
      onProgress: (f) => {
        if (f > 0.3 && calls++ === 0) controller.abort();
      },
    });
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' });
    expect(renderer.getQuality()).toEqual(before);
    expect(renderer.layouts[renderer.layouts.length - 1]).toBe(previousLayout);
    expect(renderer.dynres).toEqual({ enabled: false, targetFps: 60 });
    expect(env.timers).toBe(0);
    const rendersAtAbort = renderer.renders;
    await new Promise((r) => setTimeout(r, 20));
    expect(renderer.renders).toBe(rendersAtAbort); // its loop is gone
    expect(env.t - 5000).toBeLessThan(planDuration(buildBenchPlan()) * 0.6);
  });

  it('rejects immediately when the signal is already aborted, without touching the renderer', async () => {
    const renderer = createFakeRenderer();
    const controller = new AbortController();
    controller.abort();
    await expect(runBenchmark(renderer, { env: fakeEnv(() => 8), content: TEST_CONTENT, signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
    expect(renderer.log).toEqual([]);
  });

  it('a tab that becomes hidden yields an invalid report, not nonsense numbers', async () => {
    const renderer = createFakeRenderer(QUALITY_PRESETS.medium);
    instrument(renderer);
    const before = renderer.getQuality();
    const env = fakeEnv(() => 8.33);
    let hiddenAt = -1;
    const report = await runBenchmark(renderer, {
      env,
      content: TEST_CONTENT,
      onProgress: (f) => {
        if (f > 0.5 && hiddenAt < 0) {
          hiddenAt = f;
          env.hide();
        }
      },
    });
    expect(report.valid).toBe(false);
    expect(report.invalidReason).toBe('hidden');
    expect(report.score).toBe(0);
    expect(report.preset).toBe('low');
    expect(report.stages.length).toBeGreaterThan(3);
    expect(report.stages.length).toBeLessThan(STAGE_IDS.length);
    expect(renderer.getQuality()).toEqual(before);
    expect(env.timers).toBe(0);
  });

  it('a page that is hidden from the start finishes quickly as invalid', async () => {
    const renderer = createFakeRenderer();
    const env = fakeEnv(() => 8.33);
    env.hidden = true;
    env.freeze = true;
    const report = await runBenchmark(renderer, { env, content: TEST_CONTENT });
    expect(report).toMatchObject({ valid: false, invalidReason: 'hidden', score: 0 });
    expect(report.stages).toEqual([]);
    expect(renderer.renders).toBe(0);
  });

  it('throttled requestAnimationFrame: the watchdog ends the run as invalid instead of hanging', async () => {
    const renderer = createFakeRenderer();
    instrument(renderer);
    const env = fakeEnv(() => 8.33);
    let frozen = false;
    const report = await runBenchmark(renderer, {
      env,
      content: TEST_CONTENT,
      onProgress: (f) => {
        if (f > 0.4 && !frozen) {
          frozen = true;
          env.freeze = true; // frames stop coming, the page is still "visible"
        }
      },
    });
    expect(report.valid).toBe(false);
    expect(report.invalidReason).toBe('throttled');
    expect(report.score).toBe(0);
    expect(env.timers).toBe(0);
    expect(renderer.getQuality()).toEqual(QUALITY_PRESETS.high);
  });

  it('single frame gaps above one second are not counted as frames', async () => {
    const renderer = createFakeRenderer();
    instrument(renderer);
    const report = await runBenchmark(renderer, { env: fakeEnv((f) => (f === 700 ? 1500 : 8.33)), content: TEST_CONTENT });
    expect(report.valid).toBe(true);
    for (const s of report.stages) expect(s.maxMs, s.id).toBeLessThan(20);
    // several of them invalidate the run
    const bad = await runBenchmark(createFakeRenderer(), { env: fakeEnv((f) => (f % 400 === 399 ? 1500 : 8.33)), content: TEST_CONTENT });
    expect(bad).toMatchObject({ valid: false, invalidReason: 'suspended', score: 0 });
  });

  it('a device that needs more than a second for every frame ends as invalid instead of running forever', async () => {
    const env = fakeEnv(() => 1300);
    const report = await runBenchmark(createFakeRenderer(), { env, content: TEST_CONTENT });
    expect(report).toMatchObject({ valid: false, invalidReason: 'suspended', score: 0 });
    expect(report.durationMs).toBeLessThan(20000);
    expect(env.timers).toBe(0);
  });

  it('no frame is measured while a stage change rebuilds the room', async () => {
    const renderer = createFakeRenderer();
    let loading = false;
    let renderedWhileLoading = 0;
    renderer.setLayout = async () => {
      loading = true;
      await new Promise((r) => setTimeout(r, 5));
      loading = false;
    };
    renderer.onRender = () => {
      if (loading) renderedWhileLoading++;
    };
    const report = await runBenchmark(renderer, { env: fakeEnv(() => 8.33), content: TEST_CONTENT, timeScale: 0.2 });
    expect(report.stages.length).toBe(STAGE_IDS.length);
    expect(renderedWhileLoading).toBe(0);
  });

  it('a renderer error is reported after restoring the state', async () => {
    const renderer = createFakeRenderer(QUALITY_PRESETS.low);
    const before = renderer.getQuality();
    renderer.setLayout = async () => {
      throw new Error('kit exploded');
    };
    const env = fakeEnv(() => 8.33);
    await expect(runBenchmark(renderer, { env, content: TEST_CONTENT })).rejects.toThrow('kit exploded');
    expect(renderer.getQuality()).toEqual(before);
    expect(env.timers).toBe(0);
  });
});
