/**
 * Performance harness (dev only, entry: /perf-harness.html): the real renderer showing the benchmark's synthetic
 * scene, with the PerfMonitor overlay, the dynamic quality controller and a button that runs the benchmark and
 * prints the report. Used by tests/e2e/perf/benchmark.mjs.
 *
 * Query parameters:
 *   preset   low | medium | high (default) | ultra       overlay  off | fps | detail (default)
 *   actors   characters in the idle scene (default 30)   burst    extra effect events per second (default 0)
 *   dq       1 = dynamic quality on                       target   target fps for dq (default 0 = display rate)
 *   scale    ladder (default) | always | never            auto     1 = start the benchmark right away
 *   rooms    change (default) | live: when dq may touch environment detail / fog
 *   quick    stage time scale for automated runs (e.g. 0.3)
 *   content  real (default; falls back to fixtures when the content modules fail to load) | fixtures
 *   anchor   top-left (default) | top-right | bottom-left | bottom-right
 *
 * Automation: window.__perf = { ready, errors, frames, renderer, monitor, dq, run(opts), abort(), report, state() }.
 * Numbers measured in headless Chromium come from SwiftShader (software rendering) and are NOT device numbers.
 */
import { QUALITY_PRESETS, createGameRenderer } from '../render/index';
import type { GameRenderer, QualitySettings } from '../render/api';
import { runBenchmark } from './benchmark';
import { benchContentFromRegistry } from './benchContent';
import { BenchScene } from './benchScene';
import type { BenchmarkReport } from './benchScore';
import { describeReport } from './benchScore';
import { createDynamicQuality } from './dynamicQuality';
import type { DynamicQuality } from './dynamicQuality';
import type { ScaleMode } from './governor';
import { createPerfMonitor } from './monitor';
import type { PerfMonitor, PerfSnapshot } from './monitor';
import type { OverlayAnchor, OverlayMode } from './overlay';
import { formatReportText } from './reportText';

interface PerfHarnessApi {
  ready: Promise<void>;
  errors: string[];
  frames: number;
  contentSource: string;
  /** Why the real content modules could not be loaded ('' = they were). */
  contentError: string;
  renderer: GameRenderer | null;
  monitor: PerfMonitor | null;
  dq: DynamicQuality | null;
  report: BenchmarkReport | null;
  running: boolean;
  run(opts?: { timeScale?: number }): Promise<BenchmarkReport>;
  abort(): void;
  state(): { frames: number; running: boolean; quality: QualitySettings | null; snapshot: PerfSnapshot | null; dqLevel: number; overlayMode: string; overlayUpdates: number };
}

const errors: string[] = [];
window.addEventListener('error', (e) => errors.push(String(e.error instanceof Error && e.error.stack ? e.error.stack : e.message)));
window.addEventListener('unhandledrejection', (e) => errors.push('unhandled: ' + String((e as PromiseRejectionEvent).reason)));

const params = new URLSearchParams(location.search);
const presetParam = (['low', 'medium', 'high', 'ultra'].includes(params.get('preset') ?? '') ? params.get('preset') : 'high') as QualitySettings['preset'];
const overlayParam = (['off', 'fps', 'detail'].includes(params.get('overlay') ?? '') ? params.get('overlay') : 'detail') as OverlayMode;
const scaleParam = (['ladder', 'always', 'never'].includes(params.get('scale') ?? '') ? params.get('scale') : 'ladder') as ScaleMode;
const anchorParam = (params.get('anchor') ?? 'top-left') as OverlayAnchor;
const quick = params.has('quick') ? Math.max(0.05, Number(params.get('quick')) || 1) : 1;

const canvas = document.getElementById('view') as HTMLCanvasElement;
const bar = document.getElementById('bar') as HTMLDivElement;
const reportEl = document.getElementById('report') as HTMLPreElement;
const progressEl = document.getElementById('progress') as HTMLDivElement;
const progressLabel = document.getElementById('progress-label') as HTMLSpanElement;
const progressFill = document.getElementById('progress-fill') as HTMLDivElement;

const api: PerfHarnessApi = {
  ready: Promise.resolve(),
  errors,
  frames: 0,
  contentSource: '',
  contentError: '',
  renderer: null,
  monitor: null,
  dq: null,
  report: null,
  running: false,
  run: () => Promise.reject(new Error('not ready')),
  abort: () => {},
  state: () => ({ frames: api.frames, running: api.running, quality: null, snapshot: null, dqLevel: -1, overlayMode: 'off', overlayUpdates: 0 }),
};
(window as unknown as { __perf: PerfHarnessApi }).__perf = api;

async function loadContent(): Promise<string> {
  if (params.get('content') !== 'fixtures') {
    try {
      await import('../data/index');
      return 'real';
    } catch (err) {
      api.contentError = String(err instanceof Error ? err.stack ?? err.message : err);
      console.warn('[perf-harness] content modules failed to load, using fixtures', err);
    }
  }
  (await import('./harnessFixtures')).registerPerfFixtures();
  return 'fixtures';
}

function button(label: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.addEventListener('click', onClick);
  bar.appendChild(b);
  return b;
}

async function start(): Promise<void> {
  api.contentSource = await loadContent();
  let base = QUALITY_PRESETS[presetParam];
  const renderer = createGameRenderer(canvas, { quality: base });
  api.renderer = renderer;
  const resize = (): void => renderer.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1);
  window.addEventListener('resize', resize);
  resize();
  renderer.setOptions({ damageNumbers: true, screenShake: 1, reducedEffects: false, showHealthBars: true });

  const scene = new BenchScene(benchContentFromRegistry());
  scene.setActors(params.has('actors') ? Number(params.get('actors')) : 30);
  scene.setBurst(params.has('burst') ? Number(params.get('burst')) : 0);
  await renderer.setLayout(scene.layout);

  const monitor = createPerfMonitor(renderer, { anchor: anchorParam });
  monitor.setOverlay(overlayParam);
  api.monitor = monitor;

  const targetFps = Number(params.get('target')) || 0;
  let dq: DynamicQuality | null = null;
  const setDq = (on: boolean): void => {
    if (on && !dq) dq = createDynamicQuality(renderer, monitor, { targetFps, preset: base, scale: scaleParam, roomSteps: params.get('rooms') === 'live' ? 'live' : 'onRoomChange' });
    else if (!on && dq) {
      dq.dispose();
      dq = null;
    }
    api.dq = dq;
    dqButton.textContent = dq ? 'Dyn. Qualität: an' : 'Dyn. Qualität: aus';
  };

  // ── idle loop: the synthetic scene with monitor (+ dynamic quality) ─────────────────────────────────
  let raf = 0;
  let last = 0;
  const loop = (now: number): void => {
    raf = requestAnimationFrame(loop);
    monitor.beginFrame();
    const dt = last > 0 ? Math.min(0.1, Math.max(0, (now - last) / 1000)) : 0;
    last = now;
    scene.step(dt);
    const events = scene.events;
    for (let i = 0; i < events.length; i++) renderer.handleEvent(events[i]!);
    renderer.render(scene.frame, dt);
    monitor.sample(dt);
    if (dq) dq.update(dt);
    api.frames++;
  };
  const startLoop = (): void => {
    last = 0;
    if (!raf) raf = requestAnimationFrame(loop);
  };
  const stopLoop = (): void => {
    cancelAnimationFrame(raf);
    raf = 0;
  };

  // ── benchmark ───────────────────────────────────────────────────────────────────────────────────────
  let controller: AbortController | null = null;
  api.abort = () => controller?.abort();
  api.run = async (opts) => {
    if (api.running) throw new Error('benchmark already running');
    api.running = true;
    runButton.disabled = true;
    const hadDq = dq !== null;
    setDq(false); // the controller must not fight the benchmark; this also restores the base quality
    stopLoop();
    controller = new AbortController();
    progressEl.style.display = 'block';
    reportEl.style.display = 'none';
    try {
      const report = await runBenchmark(renderer, {
        signal: controller.signal,
        timeScale: opts?.timeScale ?? quick,
        restore: { layout: scene.layout, dynamicResolution: { enabled: scaleParam === 'always', targetFps: targetFps || 60 } },
        onProgress: (fraction, label) => {
          progressLabel.textContent = `Leistungstest · ${label} · ${Math.round(fraction * 100)} %`;
          progressFill.style.width = `${(fraction * 100).toFixed(1)}%`;
        },
      });
      api.report = report;
      reportEl.textContent = formatReportText(report);
      reportEl.style.display = 'block';
      console.info('[perf-harness] ' + describeReport(report));
      return report;
    } finally {
      controller = null;
      progressEl.style.display = 'none';
      api.running = false;
      runButton.disabled = false;
      // the layout was rebuilt: every entity has to be announced as new again
      scene.reset();
      monitor.reset();
      setDq(hadDq);
      startLoop();
    }
  };

  // ── controls ────────────────────────────────────────────────────────────────────────────────────────
  const runButton = button('Leistungstest starten', () => {
    void api.run().catch((err) => {
      if ((err as Error)?.name !== 'AbortError') errors.push('benchmark failed: ' + String((err as Error)?.stack ?? err));
    });
  });
  button('Abbrechen', () => api.abort());
  const modes: OverlayMode[] = ['off', 'fps', 'detail'];
  const overlayButton = button('Overlay: ' + overlayParam, () => {
    const next = modes[(modes.indexOf(monitor.overlayMode) + 1) % modes.length] as OverlayMode;
    monitor.setOverlay(next);
    overlayButton.textContent = 'Overlay: ' + next;
  });
  const dqButton = button('Dyn. Qualität: aus', () => setDq(dq === null));
  const presetSelect = document.createElement('select');
  for (const name of ['low', 'medium', 'high', 'ultra'] as const) {
    const o = document.createElement('option');
    o.value = name;
    o.textContent = 'Stufe: ' + name;
    o.selected = name === presetParam;
    presetSelect.appendChild(o);
  }
  presetSelect.addEventListener('change', () => {
    base = QUALITY_PRESETS[presetSelect.value as QualitySettings['preset']];
    if (dq) dq.setPreset(base);
    else renderer.setQuality(base);
  });
  bar.appendChild(presetSelect);
  button('Bericht', () => {
    reportEl.style.display = reportEl.style.display === 'none' && api.report ? 'block' : 'none';
  });
  if (params.get('ui') === '0') bar.style.display = 'none';

  api.state = () => ({
    frames: api.frames,
    running: api.running,
    quality: renderer.getQuality(),
    snapshot: { ...monitor.snapshot() },
    dqLevel: dq ? dq.level : -1,
    overlayMode: monitor.overlayMode,
    overlayUpdates: monitor.overlayUpdates,
  });

  setDq(params.get('dq') === '1');
  startLoop();
  // "ready" = a few frames have been presented
  await new Promise<void>((resolve) => {
    const check = (): void => {
      if (api.frames >= 3) resolve();
      else requestAnimationFrame(check);
    };
    check();
  });
  if (params.get('auto') === '1') void api.run().catch((err) => errors.push('benchmark failed: ' + String(err)));
}

api.ready = start().catch((err) => {
  errors.push('start failed: ' + (err instanceof Error ? err.stack || err.message : String(err)));
  throw err;
});
