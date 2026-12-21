/**
 * Dynamic quality controller: binds the pure QualityGovernor (./governor.ts) to a renderer and a PerfMonitor.
 *
 *   const dq = createDynamicQuality(renderer, monitor, { targetFps: 60, preset: 'high' });
 *   // once per frame, after monitor.sample():
 *   dq.update(dt);
 *
 * Level 0 is the base preset. Each level down applies one more ladder step (render scale through the renderer's
 * own dynamic resolution → particles → shadows → bloom → environment detail → fog); steps that would not change
 * anything for the base preset are skipped. The renderer is only touched when the level changes.
 */
import { QUALITY_PRESETS, cloneQuality, dynamicScaleRange } from '../render/index';
import type { GameRenderer, QualitySettings } from '../render/api';
import { LADDER_LABELS, QualityGovernor, buildLadder, ladderQuality } from './governor';
import type { GovernorConfig, LadderStep, ScaleMode } from './governor';
import type { PerfMonitor } from './monitor';

export interface DynamicQualityOptions {
  /** Frame-rate target. 0 = follow the display: the highest vsync-locked rate the monitor has observed (60 until known). */
  targetFps: number;
  /** Base quality: a preset name or explicit settings (e.g. a preset with user overrides). */
  preset: QualitySettings['preset'] | QualitySettings;
  /** How the resolution step is used (default 'ladder'); pass 'always' when the user enabled dynamic resolution. */
  scale?: ScaleMode;
  /** Governor tuning overrides. */
  config?: Partial<GovernorConfig>;
  /** Start disabled (default enabled). */
  enabled?: boolean;
}

export interface DynamicQuality {
  /** Call once per frame after monitor.sample(). Allocation-free unless the level changes. */
  update(dt: number): void;
  /** Current ladder level (0 = base quality) and the lowest level available for this preset. */
  readonly level: number;
  readonly maxLevel: number;
  /** Ladder steps in the order they are given up, e.g. ['scale', 'particles', 'shadows', 'bloom']. */
  readonly steps: readonly LadderStep[];
  /** German label of the most recently reduced step ('' at level 0), as shown in the overlay. */
  readonly label: string;
  /** Frame rate the controller currently aims for (target limited by display refresh / detected rate cap). */
  readonly effectiveTargetFps: number;
  /** True while the futility guard holds the target at the measured rate (see governor.ts). */
  readonly capped: boolean;
  /** The settings currently applied to the renderer (pooled object — do not modify). */
  readonly quality: Readonly<QualitySettings>;
  setTargetFps(fps: number): void;
  /** New base quality (user changed the preset): resets to level 0 and applies it. */
  setPreset(preset: QualitySettings['preset'] | QualitySettings, scale?: ScaleMode): void;
  /** Disabling restores the base quality and stops adapting. */
  setEnabled(enabled: boolean): void;
  readonly enabled: boolean;
  /** Adapter for the app loop (add it AFTER the monitor's listener): `idle(dt)` → update(dt). */
  frameListener(): { idle(dt: number): void };
  /** Restores the base quality, switches the ladder's dynamic resolution off and detaches from the monitor. */
  dispose(): void;
}

function resolveBase(preset: QualitySettings['preset'] | QualitySettings): QualitySettings {
  return cloneQuality(typeof preset === 'string' ? QUALITY_PRESETS[preset] : preset);
}

class Controller implements DynamicQuality {
  enabled: boolean;
  steps: LadderStep[];
  label = '';

  private readonly renderer: GameRenderer;
  private readonly monitor: PerfMonitor;
  private readonly governor: QualityGovernor;
  private base: QualitySettings;
  private readonly current: QualitySettings;
  private scaleMode: ScaleMode;
  private requestedFps: number;
  private scaleMin = 0;
  private dynres = false;
  private dynresFps = 0;
  private dynresKnown = false;
  private shownCapped = false;
  private frameCpu = -1;
  private listener: { idle(dt: number): void } | null = null;
  private appliedLevel = 0;
  private lastFrames = -1;
  private sinceInfo = 0;
  private disposed = false;

  constructor(renderer: GameRenderer, monitor: PerfMonitor, opts: DynamicQualityOptions) {
    this.renderer = renderer;
    this.monitor = monitor;
    this.base = resolveBase(opts.preset);
    this.current = cloneQuality(this.base);
    this.scaleMode = opts.scale ?? 'ladder';
    this.requestedFps = opts.targetFps > 0 ? opts.targetFps : 0;
    this.steps = buildLadder(this.base, this.scaleMode);
    this.governor = new QualityGovernor(this.requestedFps || 60, this.steps.length, opts.config);
    this.enabled = opts.enabled !== false;
    this.scaleMin = dynamicScaleRange(this.base).min;
    this.syncDynres();
    this.publish();
  }

  get level(): number {
    return this.governor.level;
  }
  get maxLevel(): number {
    return this.steps.length;
  }
  get effectiveTargetFps(): number {
    return this.governor.effectiveTargetFps;
  }
  get capped(): boolean {
    return this.governor.capped;
  }
  get quality(): Readonly<QualitySettings> {
    return this.current;
  }

  update(dt: number): void {
    if (!this.enabled || this.disposed) return;
    const monitor = this.monitor;
    // one decision per sampled frame
    if (monitor.frames === this.lastFrames) return;
    this.lastFrames = monitor.frames;
    const frameMs = monitor.lastFrameMs;
    if (!(frameMs > 0)) return;

    // slow-changing inputs a few times per second (snapshot() is cheap but not free)
    this.sinceInfo += dt;
    let busy = -1;
    if (this.sinceInfo >= 0.25) {
      this.sinceInfo = 0;
      const snap = monitor.snapshot();
      this.frameCpu = snap.frameCpuMs;
      // The monitor's estimate is the highest vsync-locked rate it has seen (menus and light scenes show the
      // true display rate). Aiming above it would only burn quality: Safari capped at 60 fps, Low Power Mode …
      if (this.requestedFps <= 0 && snap.refreshHz > 0) this.governor.setTargetFps(snap.refreshHz);
      this.governor.setDisplayHz(snap.refreshHz);
      this.syncDynres();
      if (this.governor.capped !== this.shownCapped) this.publish();
    }
    const stats = this.renderer.stats();
    // CPU and GPU overlap in time, so their sum is a conservative "busy" estimate; without a GPU timer it is unknown
    if (stats.gpuMs >= 0) busy = stats.cpuMs + stats.gpuMs;
    // while the renderer's dynamic resolution still has room, let it work before giving up features
    const canStepDown = !this.dynres || stats.scale <= this.scaleMin + 0.026;

    const before = this.governor.level;
    const cpu = this.frameCpu > stats.cpuMs ? this.frameCpu : stats.cpuMs;
    const level = this.governor.update(frameMs, frameMs / 1000, canStepDown, busy, cpu);
    if (level !== before) this.apply();
  }

  /** Push the governor's level to the renderer. */
  private apply(): void {
    const level = this.governor.level;
    ladderQuality(this.base, this.steps, level, this.scaleMode, this.current);
    // setQuality only when a QualitySettings field differs (the scale step lives in setDynamicResolution)
    if (this.settingsLevel(level) !== this.settingsLevel(this.appliedLevel)) this.renderer.setQuality(this.current);
    this.appliedLevel = level;
    this.syncDynres();
    this.publish();
  }

  /** Number of applied ladder steps that live in QualitySettings (everything except 'scale'). */
  private settingsLevel(level: number): number {
    let n = 0;
    for (let i = 0; i < level && i < this.steps.length; i++) if (this.steps[i] !== 'scale') n++;
    return n;
  }

  /** Keep the renderer's dynamic resolution in line with the level and the effective target (calls it only on change). */
  private syncDynres(): void {
    if (this.scaleMode === 'never') return;
    const scaleStep = this.steps.indexOf('scale');
    const want = this.scaleMode === 'always' || (this.enabled && scaleStep >= 0 && scaleStep < this.governor.level);
    const fps = Math.round(this.governor.effectiveTargetFps);
    if (this.dynresKnown && want === this.dynres && (!want || fps === this.dynresFps)) return;
    this.dynresKnown = true;
    this.dynres = want;
    this.dynresFps = fps;
    this.renderer.setDynamicResolution(want, fps);
  }

  private publish(): void {
    const level = this.governor.level;
    this.shownCapped = this.governor.capped;
    this.label = level > 0 ? LADDER_LABELS[this.steps[level - 1] as LadderStep] : '';
    this.monitor.setQualityInfo(this.enabled ? level : -1, this.steps.length, this.governor.capped ? (this.label ? this.label + ' · Limit' : 'Limit') : this.label);
  }

  setTargetFps(fps: number): void {
    this.requestedFps = fps > 0 ? fps : 0;
    this.governor.setTargetFps(this.requestedFps || 60);
    this.syncDynres();
  }

  setPreset(preset: QualitySettings['preset'] | QualitySettings, scale?: ScaleMode): void {
    this.base = resolveBase(preset);
    if (scale) this.scaleMode = scale;
    this.steps = buildLadder(this.base, this.scaleMode);
    this.scaleMin = dynamicScaleRange(this.base).min;
    this.governor.reset();
    this.governor.setMaxLevel(this.steps.length);
    this.appliedLevel = 0;
    ladderQuality(this.base, this.steps, 0, this.scaleMode, this.current);
    this.renderer.setQuality(this.current);
    this.syncDynres();
    this.publish();
  }

  setEnabled(enabled: boolean): void {
    if (enabled === this.enabled) return;
    this.enabled = enabled;
    if (!enabled) {
      const reduced = this.settingsLevel(this.appliedLevel) > 0;
      this.governor.reset();
      this.appliedLevel = 0;
      ladderQuality(this.base, this.steps, 0, this.scaleMode, this.current);
      if (reduced) this.renderer.setQuality(this.current);
    }
    this.lastFrames = -1;
    this.syncDynres();
    this.publish();
  }

  frameListener(): { idle(dt: number): void } {
    if (!this.listener) this.listener = { idle: (dt: number) => this.update(dt) };
    return this.listener;
  }

  dispose(): void {
    if (this.disposed) return;
    this.setEnabled(false);
    this.disposed = true;
    this.monitor.setQualityInfo(-1, 0, '');
  }
}

export function createDynamicQuality(renderer: GameRenderer, monitor: PerfMonitor, opts: DynamicQualityOptions): DynamicQuality {
  return new Controller(renderer, monitor, opts);
}
