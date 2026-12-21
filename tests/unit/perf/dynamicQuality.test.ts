import { describe, expect, it } from 'vitest';
import { createDynamicQuality } from '../../../src/perf/dynamicQuality';
import type { DynamicQuality } from '../../../src/perf/dynamicQuality';
import { createPerfMonitor } from '../../../src/perf/monitor';
import type { PerfMonitor } from '../../../src/perf/monitor';
import { QUALITY_PRESETS, dynamicScaleRange } from '../../../src/render/index';
import { ManualClock, createFakeRenderer } from './helpers';
import type { FakeRenderer } from './helpers';

interface Rig {
  renderer: FakeRenderer;
  monitor: PerfMonitor;
  clock: ManualClock;
  dq: DynamicQuality;
  /** Run the "game loop" for `seconds`; the device model returns the frame time for the current level. */
  run(seconds: number, frameMs: (level: number) => number): void;
}

/** `displayHz`: the rate the monitor saw before the test starts (menus run at the display's refresh rate). */
function rig(opts: Parameters<typeof createDynamicQuality>[2], displayHz = 60, initial = QUALITY_PRESETS.high): Rig {
  const renderer = createFakeRenderer(initial);
  const clock = new ManualClock();
  const monitor = createPerfMonitor(renderer, { now: clock.now });
  monitor.sample(1 / 60);
  for (let i = 0; displayHz > 0 && i < displayHz; i++) {
    clock.advance(1000 / displayHz);
    monitor.sample(1 / displayHz);
  }
  const dq = createDynamicQuality(renderer, monitor, opts);
  renderer.log.length = 0;
  return {
    renderer,
    monitor,
    clock,
    dq,
    run(seconds, frameMs) {
      let t = 0;
      while (t < seconds * 1000) {
        const ms = frameMs(dq.level);
        t += ms;
        clock.advance(ms);
        // the renderer's own dynamic resolution bottoms out quickly once it is enabled
        renderer.fakeStats.scale = renderer.dynres?.enabled ? dynamicScaleRange(renderer.quality).min : renderer.quality.renderScale;
        monitor.sample(ms / 1000);
        dq.update(ms / 1000);
      }
    },
  };
}

const T60 = 1000 / 60;

describe('createDynamicQuality', () => {
  it('builds the ladder from the preset and starts at level 0 without touching the quality', () => {
    const renderer = createFakeRenderer(QUALITY_PRESETS.high);
    const monitor = createPerfMonitor(renderer, { now: new ManualClock().now });
    const dq = createDynamicQuality(renderer, monitor, { targetFps: 60, preset: 'high' });
    expect(dq.level).toBe(0);
    expect(dq.maxLevel).toBe(6);
    expect(dq.steps).toEqual(['scale', 'particles', 'shadows', 'bloom', 'envDetail', 'fog']);
    expect(dq.label).toBe('');
    expect(dq.effectiveTargetFps).toBeCloseTo(60, 5);
    // only the dynamic-resolution state is established; no setQuality call
    expect(renderer.log).toEqual(['dynres:false:60']);
    expect(monitor.snapshot()).toMatchObject({ qualityLevel: 0, qualityMax: 6, qualityLabel: '' });
    const low = createDynamicQuality(createFakeRenderer(QUALITY_PRESETS.low), monitor, { targetFps: 60, preset: 'low' });
    expect(low.steps).toEqual(['scale', 'particles', 'envDetail']);
  });

  it('holds still on a device that meets the target', () => {
    const r = rig({ targetFps: 60, preset: 'high' });
    r.run(60, () => T60);
    expect(r.dq.level).toBe(0);
    expect(r.renderer.log).toEqual([]);
  });

  it('walks down the ladder in order: dynamic resolution first, then one setting per level', () => {
    const r = rig({ targetFps: 60, preset: 'high' });
    r.run(40, (level) => 36 - 3 * level); // level 6 = 18 ms: within tolerance, no probing
    expect(r.dq.level).toBe(6);
    expect(r.renderer.log).toEqual([
      'dynres:true:60',
      'quality:high:1:high:bloom:0.5:1:volumetric',
      'quality:high:1:low:bloom:0.5:1:volumetric',
      'quality:high:1:low:nobloom:0.5:1:volumetric',
      'quality:high:1:low:nobloom:0.5:0.6:volumetric',
      'quality:high:1:low:nobloom:0.5:0.6:simple',
    ]);
    expect(r.dq.label).toBe('Nebel');
    expect(r.monitor.snapshot()).toMatchObject({ qualityLevel: 6, qualityMax: 6, qualityLabel: 'Nebel' });
    expect(r.dq.quality).toMatchObject({ particles: 0.5, shadows: 'low', bloom: false, fog: 'simple', renderScale: 1, preset: 'high' });
  });

  it('touches the renderer only when the level changes', () => {
    const r = rig({ targetFps: 60, preset: 'high' });
    r.run(30, (level) => (level < 2 ? 24 : 18));
    expect(r.dq.level).toBe(2);
    expect(r.renderer.log).toEqual(['dynres:true:60', 'quality:high:1:high:bloom:0.5:1:volumetric']);
    r.run(120, () => 18);
    expect(r.renderer.log.length).toBe(2);
  });

  it('gives the renderer\'s dynamic resolution time to work before it reduces features', () => {
    const r = rig({ targetFps: 60, preset: 'high' });
    // dynamic resolution never reaches its minimum in this model → features are never touched
    const stuck = (seconds: number): void => {
      let t = 0;
      while (t < seconds * 1000) {
        t += 24;
        r.clock.advance(24);
        r.renderer.fakeStats.scale = 0.9;
        r.monitor.sample(0.024);
        r.dq.update(0.024);
      }
    };
    stuck(30);
    expect(r.dq.level).toBe(1);
    expect(r.renderer.log).toEqual(['dynres:true:60']);
  });

  it('recovers in reverse order when the load goes away', () => {
    const r = rig({ targetFps: 60, preset: 'high' });
    r.run(20, (level) => 30 - 3 * level);
    expect(r.dq.level).toBe(4);
    r.renderer.log.length = 0;
    r.run(120, () => 9); // 110 fps: visible headroom
    expect(r.dq.level).toBe(0);
    expect(r.renderer.log).toEqual([
      'quality:high:1:low:bloom:0.5:1:volumetric',
      'quality:high:1:high:bloom:0.5:1:volumetric',
      'quality:high:1:high:bloom:1:1:volumetric',
      'dynres:false:60',
    ]);
    expect(r.renderer.quality).toEqual(QUALITY_PRESETS.high);
    expect(r.dq.label).toBe('');
  });

  it("scale mode 'always' keeps dynamic resolution on from level 0 and starts the ladder with particles", () => {
    const r = rig({ targetFps: 60, preset: 'high', scale: 'always' });
    expect(r.dq.steps).toEqual(['particles', 'shadows', 'bloom', 'envDetail', 'fog']);
    expect(r.renderer.dynres).toEqual({ enabled: true, targetFps: 60 });
    r.run(10, (level) => (level === 0 ? 24 : 18));
    expect(r.dq.level).toBe(1);
    expect(r.renderer.log).toEqual(['quality:high:1:high:bloom:0.5:1:volumetric']);
    r.dq.dispose();
    expect(r.renderer.dynres).toEqual({ enabled: true, targetFps: 60 }); // the user's setting stays on
  });

  it("scale mode 'never' never calls setDynamicResolution", () => {
    const renderer = createFakeRenderer(QUALITY_PRESETS.high);
    const clock = new ManualClock();
    const monitor = createPerfMonitor(renderer, { now: clock.now });
    monitor.sample(1 / 60);
    const dq = createDynamicQuality(renderer, monitor, { targetFps: 60, preset: 'high', scale: 'never' });
    expect(dq.steps).toEqual(['particles', 'shadows', 'bloom', 'envDetail', 'fog']);
    for (let i = 0; i < 3000; i++) {
      const ms = i < 60 ? 1000 / 60 : 26 - 2 * dq.level;
      clock.advance(ms);
      monitor.sample(ms / 1000);
      dq.update(ms / 1000);
    }
    expect(dq.level).toBeGreaterThan(0);
    expect(renderer.log.some((l) => l.startsWith('dynres'))).toBe(false);
    expect(renderer.log.some((l) => l.startsWith('quality'))).toBe(true);
  });

  it('target 0 follows the display rate the monitor has observed', () => {
    const r = rig({ targetFps: 0, preset: 'high' }, 0);
    expect(r.dq.effectiveTargetFps).toBeCloseTo(60, 5); // until known
    r.run(8, () => 1000 / 120);
    expect(r.monitor.snapshot().refreshHz).toBe(120);
    expect(r.dq.effectiveTargetFps).toBeCloseTo(120, 5);
    expect(r.dq.level).toBe(0);
    r.run(10, (level) => (level === 0 ? 11 : 9)); // cannot hold 120 at full quality
    expect(r.dq.level).toBe(1);
    expect(r.renderer.dynres).toEqual({ enabled: true, targetFps: 120 });
  });

  it('never aims above the display rate the monitor has seen (120 fps wanted, browser delivers 60)', () => {
    const r = rig({ targetFps: 120, preset: 'high' }, 60);
    r.run(60, () => T60);
    expect(r.dq.level).toBe(0);
    expect(r.dq.effectiveTargetFps).toBeCloseTo(60, 5);
    expect(r.dq.capped).toBe(false);
    expect(r.renderer.log).toEqual([]);
  });

  it('a frame-rate cap that appears later is detected: futile steps are undone and the overlay says so', () => {
    // 120 Hz seen in the menus, then Low Power Mode caps the browser at 60 fps
    const r = rig({ targetFps: 120, preset: 'high' }, 120);
    r.run(30, () => T60);
    expect(r.dq.capped).toBe(true);
    expect(r.dq.level).toBe(0);
    expect(r.dq.effectiveTargetFps).toBeCloseTo(60, 0);
    expect(r.renderer.quality).toEqual(QUALITY_PRESETS.high);
    expect(r.renderer.dynres!.enabled).toBe(false);
    expect(r.monitor.snapshot().qualityLabel).toBe('Limit');
    // three short steps down, then everything back
    expect(r.renderer.log.filter((l) => l.startsWith('quality')).length).toBe(3);
    // cap lifted again → back to chasing 120
    r.run(5, () => 1000 / 120);
    expect(r.dq.capped).toBe(false);
    expect(r.dq.effectiveTargetFps).toBeCloseTo(120, 5);
    expect(r.monitor.snapshot().qualityLabel).toBe('');
  });

  it('CPU-heavy frames are never mistaken for an external cap (vsync quantisation)', () => {
    const r = rig({ targetFps: 60, preset: 'high' }, 60);
    // 60 Hz display, CPU-bound: 20–24 ms of work shows up as steady 33 ms frames until the work fits one vsync
    r.renderer.fakeStats.cpuMs = 18;
    r.run(40, (level) => (level < 5 ? 33.3 : T60));
    expect(r.dq.capped).toBe(false);
    expect(r.dq.level).toBeGreaterThanOrEqual(5);
  });

  it('setPreset rebuilds the ladder and applies the new base; setTargetFps retargets', () => {
    const r = rig({ targetFps: 60, preset: 'high' });
    r.run(20, (level) => 30 - 3 * level);
    expect(r.dq.level).toBeGreaterThan(1);
    r.renderer.log.length = 0;
    r.dq.setPreset('low');
    expect(r.dq.level).toBe(0);
    expect(r.dq.steps).toEqual(['scale', 'particles', 'envDetail']);
    expect(r.renderer.quality).toEqual(QUALITY_PRESETS.low);
    expect(r.renderer.dynres).toEqual({ enabled: false, targetFps: 60 });
    r.dq.setTargetFps(30);
    expect(r.dq.effectiveTargetFps).toBeCloseTo(30, 5);
    r.run(30, () => 33.3);
    expect(r.dq.level).toBe(0);
    // explicit settings (preset + user overrides) work as a base too
    r.dq.setPreset({ ...QUALITY_PRESETS.medium, bloom: false });
    expect(r.dq.steps).toEqual(['scale', 'particles', 'shadows', 'envDetail']);
  });

  it('setEnabled(false) and dispose() restore the base quality and stop adapting', () => {
    const r = rig({ targetFps: 60, preset: 'high' });
    r.run(20, (level) => 30 - 3 * level);
    expect(r.dq.level).toBe(4);
    r.dq.setEnabled(false);
    expect(r.dq.enabled).toBe(false);
    expect(r.dq.level).toBe(0);
    expect(r.renderer.quality).toEqual(QUALITY_PRESETS.high);
    expect(r.renderer.dynres).toEqual({ enabled: false, targetFps: 60 });
    expect(r.monitor.snapshot().qualityLevel).toBe(-1);
    r.renderer.log.length = 0;
    r.run(20, () => 40);
    expect(r.renderer.log).toEqual([]);
    r.dq.setEnabled(true);
    r.run(10, (level) => 30 - 3 * level);
    expect(r.dq.level).toBeGreaterThan(0);
    r.dq.dispose();
    expect(r.renderer.quality).toEqual(QUALITY_PRESETS.high);
    expect(r.monitor.snapshot().qualityLevel).toBe(-1);
    r.renderer.log.length = 0;
    r.run(10, () => 40);
    expect(r.renderer.log).toEqual([]);
  });

  it('ignores calls without a new frame and frames after a pause', () => {
    const r = rig({ targetFps: 60, preset: 'high' });
    for (let i = 0; i < 1000; i++) r.dq.update(0.03); // no monitor.sample in between
    expect(r.dq.level).toBe(0);
    r.clock.advance(5000);
    r.monitor.sample(0.1);
    r.dq.update(0.1);
    expect(r.dq.level).toBe(0);
  });
});
