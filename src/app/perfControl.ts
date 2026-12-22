/**
 * Performance side of the app: the monitor (overlay, display rate) and the dynamic quality, fed by the frame loop and
 * configured by the graphics settings. Everything that touches the renderer's quality goes through here, otherwise the
 * settings and the controller would overwrite each other.
 */
import { createDynamicQuality, createPerfMonitor, type BenchmarkReport, type DynamicQuality, type PerfMonitor, type PerfMonitorOptions } from '../perf';
import { QUALITY_PRESETS, cloneQuality } from '../render';
import type { GameRenderer, QualitySettings } from '../render/api';
import type { GraphicsSettings } from '../save/schema';

export function qualityFor(g: GraphicsSettings): QualitySettings {
  const preset = g.preset === 'auto' ? (g.autoPreset ?? 'medium') : g.preset;
  return cloneQuality(QUALITY_PRESETS[preset]);
}

export class PerfControl {
  readonly monitor: PerfMonitor;
  readonly quality: DynamicQuality;

  constructor(renderer: GameRenderer, graphics: GraphicsSettings, opts?: PerfMonitorOptions) {
    this.monitor = createPerfMonitor(renderer, opts);
    this.quality = createDynamicQuality(renderer, this.monitor, { targetFps: 0, preset: qualityFor(graphics) });
  }

  apply(g: GraphicsSettings): void {
    this.quality.setPreset(qualityFor(g), g.dynamicResolution ? 'always' : 'never');
    this.quality.setTargetFps(g.fpsCap);
    this.quality.setEnabled(g.dynamicResolution || g.preset === 'auto');
    this.monitor.setTargetFps(g.fpsCap > 0 ? g.fpsCap : 60);
    this.monitor.setOverlay(g.showPerfOverlay ? 'detail' : g.showFps ? 'fps' : 'off');
  }

  /** Every animation frame of the browser. Without a game nothing holds it back: that is the rate of the display. */
  display(intervalMs: number, inGame: boolean): void {
    this.monitor.observeDisplay(intervalMs, !inGame);
  }

  /** After every rendered frame. Menus do not draw the scene: only frames of a running session steer the quality. */
  frame(dt: number, inGame: boolean): void {
    if (!inGame) return;
    this.monitor.sample(dt);
    this.quality.update(dt);
  }

  sessionStarted(): void {
    this.monitor.reset();
  }

  /** The performance test measured the display as well; an estimate that never locked is only a lower bound. */
  benchmarkDone(report: Pick<BenchmarkReport, 'refreshHz' | 'refreshSnapped'>): void {
    if (report.refreshSnapped) this.monitor.acceptDisplayHz(report.refreshHz);
  }
}
