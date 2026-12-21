// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { createPerfMonitor } from '../../../src/perf/monitor';
import type { PerfMonitor } from '../../../src/perf/monitor';
import { formatDetail, formatFps } from '../../../src/perf/overlay';
import { GameLoop } from '../../../src/app/loop';
import type { FrameListener } from '../../../src/app/loop';
import { ManualClock, createFakeRenderer } from './helpers';

let monitor: PerfMonitor | null = null;
afterEach(() => {
  monitor?.dispose();
  monitor = null;
  document.body.innerHTML = '';
});

/** Feed `count` frames of `ms` each. */
function run(m: PerfMonitor, clock: ManualClock, count: number, ms: number): void {
  for (let i = 0; i < count; i++) {
    clock.advance(ms);
    m.sample(ms / 1000);
  }
}

describe('PerfMonitor sampling', () => {
  it('reports average, percentiles and 1 % low from real frame intervals', () => {
    const clock = new ManualClock();
    monitor = createPerfMonitor(createFakeRenderer(), { now: clock.now, window: 200 });
    monitor.sample(1 / 120); // first call only starts the clock → uses dt as fallback
    run(monitor, clock, 197, 1000 / 120);
    run(monitor, clock, 2, 40);
    const s = monitor.snapshot();
    expect(s.frames).toBe(200);
    expect(s.windowFrames).toBe(200);
    expect(s.frameMs).toBeCloseTo((198 * (1000 / 120) + 80) / 200, 3);
    expect(s.fps).toBeCloseTo(1000 / s.frameMs, 6);
    expect(s.frameMsP50).toBeCloseTo(8.333, 2);
    expect(s.frameMsP95).toBeCloseTo(8.333, 2);
    expect(s.frameMsP99).toBeCloseTo(8.333, 2);
    expect(s.frameMsMax).toBeCloseTo(40, 4);
    expect(s.low1Fps).toBeCloseTo(25, 4); // slowest 2 of 200 frames = 40 ms
    expect(monitor.lastFrameMs).toBeCloseTo(40, 4);
  });

  it('uses the wall clock, not the (clamped) dt argument', () => {
    const clock = new ManualClock();
    monitor = createPerfMonitor(createFakeRenderer(), { now: clock.now });
    monitor.sample(0.016);
    clock.advance(180);
    monitor.sample(0.1); // the app loop clamps dt to 0.1 s
    expect(monitor.lastFrameMs).toBe(180);
  });

  it('falls back to dt when the clock does not move', () => {
    const clock = new ManualClock();
    monitor = createPerfMonitor(createFakeRenderer(), { now: clock.now });
    monitor.sample(0.02);
    monitor.sample(0.02);
    expect(monitor.lastFrameMs).toBeCloseTo(20, 6);
    expect(monitor.frames).toBe(2);
  });

  it('counts long frames against an explicit target', () => {
    const clock = new ManualClock();
    monitor = createPerfMonitor(createFakeRenderer(), { now: clock.now, targetFps: 60 });
    monitor.sample(1 / 60);
    run(monitor, clock, 50, 16.7);
    run(monitor, clock, 1, 24.9); // below 1.5 × 16.67 = 25 ms
    run(monitor, clock, 1, 25.5);
    run(monitor, clock, 1, 70);
    run(monitor, clock, 20, 16.7);
    const s = monitor.snapshot();
    expect(s.longFrameMs).toBeCloseTo(25, 6);
    expect(s.longFrames).toBe(2);
  });

  it('adapts the long-frame threshold to the median when no target is set', () => {
    const clock = new ManualClock();
    monitor = createPerfMonitor(createFakeRenderer(), { now: clock.now });
    monitor.sample(1 / 120);
    run(monitor, clock, 120, 1000 / 120);
    const s = monitor.snapshot();
    expect(s.longFrameMs).toBeCloseTo(Math.max(8.333 * 1.5, 8.333 + 4), 2);
    const before = s.longFrames;
    run(monitor, clock, 1, 16.7); // a dropped vsync at 120 Hz is a long frame
    expect(monitor.snapshot().longFrames).toBe(before + 1);
  });

  it('treats gaps above one second as a pause, not as a frame', () => {
    const clock = new ManualClock();
    monitor = createPerfMonitor(createFakeRenderer(), { now: clock.now, targetFps: 60 });
    monitor.sample(1 / 60);
    run(monitor, clock, 30, 16.7);
    run(monitor, clock, 1, 5000);
    expect(monitor.lastFrameMs).toBe(0);
    run(monitor, clock, 30, 16.7);
    const s = monitor.snapshot();
    expect(s.pauses).toBe(1);
    expect(s.frames).toBe(61);
    expect(s.longFrames).toBe(0);
    expect(s.frameMsMax).toBeLessThan(20);
  });

  it('gaps above one second in a row are the real frame rate, not pauses', () => {
    const clock = new ManualClock();
    monitor = createPerfMonitor(createFakeRenderer(), { now: clock.now });
    monitor.sample(1 / 60);
    run(monitor, clock, 12, 1250);
    const s = monitor.snapshot();
    expect(s.pauses).toBe(2);
    expect(s.frames).toBe(11);
    expect(monitor.lastFrameMs).toBe(1250);
    expect(s.fps).toBeLessThan(1);
    expect(s.fps).toBeGreaterThan(0.5);
  });

  it('plugs into the app loop: one sample per loop step, with and without a session', () => {
    const clock = new ManualClock();
    const renderer = createFakeRenderer();
    monitor = createPerfMonitor(renderer, { now: clock.now });
    const listener: FrameListener = monitor.frameListener();
    const loop = new GameLoop({ renderer, getGame: () => null, now: clock.now });
    const remove = loop.add(listener);
    for (let i = 0; i < 10; i++) {
      clock.advance(8);
      loop.step(0.008);
    }
    expect(monitor.frames).toBe(10);
    remove();
    loop.step(0.008);
    expect(monitor.frames).toBe(10);
  });

  it('estimates the refresh rate from a vsync-locked window and keeps the highest one seen', () => {
    const clock = new ManualClock();
    monitor = createPerfMonitor(createFakeRenderer(), { now: clock.now, window: 60 });
    monitor.sample(1 / 60);
    expect(monitor.snapshot().refreshHz).toBe(0);
    run(monitor, clock, 60, 16.67);
    expect(monitor.snapshot().refreshHz).toBe(60);
    run(monitor, clock, 60, 8.33);
    expect(monitor.snapshot().refreshHz).toBe(120);
    run(monitor, clock, 60, 22); // load-bound 45 fps: not a display rate, estimate stays
    expect(monitor.snapshot().refreshHz).toBe(120);
  });

  it('copies renderer statistics into the snapshot and reuses one object', () => {
    const clock = new ManualClock();
    const renderer = createFakeRenderer();
    monitor = createPerfMonitor(renderer, { now: clock.now });
    monitor.sample(1 / 60);
    run(monitor, clock, 5, 16.7);
    renderer.fakeStats.drawCalls = 133;
    renderer.fakeStats.triangles = 212345;
    renderer.fakeStats.gpuMs = 4.5;
    renderer.fakeStats.scale = 0.85;
    const a = monitor.snapshot();
    expect(a).toMatchObject({ drawCalls: 133, triangles: 212345, gpuMs: 4.5, cpuMs: 3, particles: 120, lights: 4, width: 1704, height: 786, renderScale: 0.85, heapMb: 42, visibleEnts: 30, totalEnts: 40 });
    expect(monitor.snapshot()).toBe(a);
    expect(a.qualityLevel).toBe(-1);
    monitor.setQualityInfo(2, 6, 'Partikel');
    expect(monitor.snapshot()).toMatchObject({ qualityLevel: 2, qualityMax: 6, qualityLabel: 'Partikel' });
  });

  it('measures frame CPU time between beginFrame() and sample(), also through the loop adapter', () => {
    const clock = new ManualClock();
    monitor = createPerfMonitor(createFakeRenderer(), { now: clock.now });
    expect(monitor.snapshot().frameCpuMs).toBe(-1);
    const listener = monitor.frameListener();
    expect(monitor.frameListener()).toBe(listener);
    for (let i = 0; i < 50; i++) {
      clock.advance(10.7);
      listener.frame();
      clock.advance(6); // work
      listener.idle(1 / 60);
    }
    expect(monitor.snapshot().frameCpuMs).toBeCloseTo(6, 6);
    expect(monitor.snapshot().frameMs).toBeCloseTo(16.7, 1);
    expect(monitor.frames).toBe(50);
  });

  it('reset() clears window and counters', () => {
    const clock = new ManualClock();
    monitor = createPerfMonitor(createFakeRenderer(), { now: clock.now, targetFps: 60 });
    monitor.sample(1 / 60);
    run(monitor, clock, 10, 50);
    monitor.reset();
    const s = monitor.snapshot();
    expect(s.frames).toBe(0);
    expect(s.windowFrames).toBe(0);
    expect(s.longFrames).toBe(0);
    expect(s.fps).toBe(0);
  });
});

describe('PerfMonitor overlay', () => {
  it('creates no DOM until an overlay mode is requested', () => {
    const clock = new ManualClock();
    monitor = createPerfMonitor(createFakeRenderer(), { now: clock.now });
    monitor.sample(1 / 60);
    run(monitor, clock, 100, 16.7);
    expect(document.querySelector('.rd-perf')).toBeNull();
    expect(monitor.overlayElement).toBeNull();
    expect(monitor.overlayUpdates).toBe(0);
  });

  it('shows the compact FPS counter and the detailed panel', () => {
    const clock = new ManualClock();
    monitor = createPerfMonitor(createFakeRenderer(), { now: clock.now, targetFps: 60 });
    monitor.setOverlay('fps');
    monitor.sample(1 / 60);
    run(monitor, clock, 120, 1000 / 60);
    const el = document.querySelector('.rd-perf') as HTMLElement;
    expect(el).not.toBeNull();
    expect(monitor.overlayElement).toBe(el);
    expect(el.dataset.mode).toBe('fps');
    expect(el.dataset.anchor).toBe('bottom-left'); // clear of the health bars and the objective
    expect(el.dataset.state).toBe('ok');
    expect(el.getAttribute('aria-hidden')).toBe('true');
    expect(el.querySelector('.rd-perf-fps')!.textContent).toBe('60 fps');
    expect(el.querySelector('.rd-perf-text')!.textContent).toBe(''); // not filled in fps mode

    monitor.setOverlay('detail');
    run(monitor, clock, 30, 1000 / 60);
    expect(el.dataset.mode).toBe('detail');
    const text = el.querySelector('.rd-perf-text')!.textContent!;
    expect(text).toContain('p95 16.7');
    expect(text).toContain('Draws 90');
    expect(text).toContain('Dreiecke 50.0k');
    expect(text).toContain('1704×786 @ 1.00');
    expect(text).toContain('GPU – ms');
    expect(el.querySelector('canvas.rd-perf-graph')).not.toBeNull();
    expect(document.querySelectorAll('.rd-perf').length).toBe(1);
    expect(document.getElementById('rd-perf-style')!.textContent).toContain('pointer-events:none');
    expect(document.getElementById('rd-perf-style')!.textContent).toContain('safe-area-inset-top');

    monitor.setOverlay('off');
    expect(el.style.display).toBe('none');
    monitor.setOverlay('fps');
    expect(el.style.display).toBe('');
    expect(monitor.overlayMode).toBe('fps');
  });

  it('colours the headline by how far p95 is from the target', () => {
    const clock = new ManualClock();
    monitor = createPerfMonitor(createFakeRenderer(), { now: clock.now, targetFps: 60, window: 60 });
    monitor.setOverlay('fps');
    monitor.sample(1 / 60);
    run(monitor, clock, 60, 16.7);
    const el = document.querySelector('.rd-perf') as HTMLElement;
    expect(el.dataset.state).toBe('ok');
    run(monitor, clock, 60, 22);
    expect(el.dataset.state).toBe('warn');
    run(monitor, clock, 60, 40);
    expect(el.dataset.state).toBe('bad');
  });

  it('updates the DOM at most 4 times per second regardless of the frame rate', () => {
    for (const frameMs of [1000 / 120, 1000 / 60, 1000 / 30]) {
      const clock = new ManualClock();
      const m = createPerfMonitor(createFakeRenderer(), { now: clock.now });
      m.setOverlay('detail');
      m.sample(frameMs / 1000);
      const start = m.overlayUpdates;
      const seconds = 5;
      run(m, clock, Math.round((seconds * 1000) / frameMs), frameMs);
      const updates = m.overlayUpdates - start;
      expect(updates).toBeLessThanOrEqual(seconds * 4);
      expect(updates).toBeGreaterThanOrEqual(seconds * 4 - 3);
      m.dispose();
    }
  });

  it('does not rewrite text nodes when nothing changed', () => {
    const clock = new ManualClock();
    monitor = createPerfMonitor(createFakeRenderer(), { now: clock.now, targetFps: 60 });
    monitor.setOverlay('detail');
    monitor.sample(1 / 60);
    run(monitor, clock, 300, 16.7); // window full of identical frames
    const node = document.querySelector('.rd-perf-text')!.firstChild as Text;
    let writes = 0;
    // intercept writes to CharacterData.data on this node
    let proto: object | null = Object.getPrototypeOf(node);
    let desc: PropertyDescriptor | undefined;
    while (proto && !desc) {
      desc = Object.getOwnPropertyDescriptor(proto, 'data');
      proto = Object.getPrototypeOf(proto);
    }
    expect(desc?.set).toBeTypeOf('function');
    const { get, set } = desc as { get: () => string; set: (v: string) => void };
    Object.defineProperty(node, 'data', {
      configurable: true,
      get(): string {
        return get.call(this);
      },
      set(v: string) {
        writes++;
        set.call(this, v);
      },
    });
    node.data = node.data + '';
    expect(writes).toBe(1); // the hook works
    writes = 0;
    const updatesBefore = monitor.overlayUpdates;
    run(monitor, clock, 120, 16.7);
    expect(monitor.overlayUpdates).toBeGreaterThan(updatesBefore);
    expect(writes).toBe(0);
  });

  it('respects the configured refresh interval and anchor, and dispose() removes the element', () => {
    const clock = new ManualClock();
    const host = document.createElement('div');
    document.body.appendChild(host);
    const m = createPerfMonitor(createFakeRenderer(), { now: clock.now, refreshMs: 1000, parent: host, anchor: 'bottom-right' });
    m.setOverlay('fps');
    m.sample(1 / 60);
    const start = m.overlayUpdates;
    run(m, clock, 300, 16.7); // 5 s
    expect(m.overlayUpdates - start).toBeLessThanOrEqual(5);
    expect(host.querySelector('.rd-perf')).not.toBeNull();
    expect((host.querySelector('.rd-perf') as HTMLElement).dataset.anchor).toBe('bottom-right');
    m.dispose();
    expect(host.querySelector('.rd-perf')).toBeNull();
    m.sample(1 / 60); // harmless after dispose
    m.setOverlay('detail');
    expect(host.querySelector('.rd-perf')).toBeNull();
  });
});

describe('overlay text', () => {
  const base = {
    fps: 118.4, frameMs: 8.45, frameMsP95: 9.12, frameMsP99: 12.4, low1Fps: 71.6, longFrames: 3, cpuMs: 3.14, frameCpuMs: -1, gpuMs: 4.2,
    drawCalls: 95, triangles: 78123, particles: 240, lights: 4, visibleEnts: 31, totalEnts: 44, width: 2556, height: 1179, renderScale: 0.85,
    heapMb: -1, refreshHz: 120, qualityLevel: -1, qualityMax: 0, qualityLabel: '',
  };

  it('formats the headline', () => {
    expect(formatFps(base)).toBe('118 fps');
    expect(formatFps({ ...base, fps: 9.7 })).toBe('9.7 fps');
    expect(formatFps({ ...base, fps: 9.96 })).toBe('10 fps');
    expect(formatFps({ ...base, fps: 0 })).toBe('– fps');
  });

  it('formats the detail block and omits what is unavailable', () => {
    expect(formatDetail(base)).toBe(
      ['Ø 8.4 · p95 9.1 · p99 12.4 ms', '1%-Low 72 fps · Ruckler 3 · 120 Hz', 'CPU 3.1 · GPU 4.2 ms', 'Draws 95 · Dreiecke 78.1k', 'Effekte 240 · Lichter 4 · Ent 31/44', '2556×1179 @ 0.85'].join('\n'),
    );
    const full = formatDetail({ ...base, gpuMs: -1, frameCpuMs: 5.02, heapMb: 61.7, qualityLevel: 2, qualityMax: 6, qualityLabel: 'Partikel', triangles: 250400, refreshHz: 0 });
    expect(full).toContain('CPU 3.1 (Frame 5.0) · GPU – ms');
    expect(full).toContain('Dreiecke 250k');
    expect(full).toContain('Dyn. Qualität 2/6 Partikel');
    expect(full).toContain('Heap 62 MB');
    expect(full).toContain('Ruckler 3\n');
  });
});
