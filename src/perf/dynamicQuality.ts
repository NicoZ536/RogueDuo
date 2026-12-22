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
 *
 * Room steps: environment detail and fog make the renderer rebuild the room when the environment kit has no
 * `setQuality` — floor, entities and telegraphs disappear for a moment. By default they are therefore only given
 * up (or back) at a room change: call `roomChanged()` right before `renderer.setLayout()`, or register
 * `frameListener()`, which watches FrameView.roomId.
 */
import { QUALITY_PRESETS, cloneQuality, dynamicScaleRange } from '../render/index';
import type { GameRenderer, QualitySettings } from '../render/api';
import { LADDER_LABELS, ROOM_STEPS, QualityGovernor, buildLadder, ladderQuality } from './governor';
import type { GovernorConfig, LadderStep, ScaleMode } from './governor';
import type { PerfMonitor, PerfSnapshot } from './monitor';
import { snapRefreshRate } from './ring';

export interface DynamicQualityOptions {
  /**
   * Frame-rate target. 0 = follow the display. While its rate is unknown (PerfSnapshot.displayHz) the controller aims for
   * UNKNOWN_DISPLAY_FPS: a rate reached under load is no proof that the display cannot do more.
   */
  targetFps: number;
  /** Base quality: a preset name or explicit settings (e.g. a preset with user overrides). */
  preset: QualitySettings['preset'] | QualitySettings;
  /** How the resolution step is used (default 'ladder'); pass 'always' when the user enabled dynamic resolution. */
  scale?: ScaleMode;
  /** When environment detail / fog may change: only between rooms (default) or at any time like the other steps. */
  roomSteps?: 'onRoomChange' | 'live';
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
  /** A new room is about to be shown: the moment to change room steps; the load hitch is not judged. */
  roomChanged(): void;
  /** Adapter for the app loop (add it AFTER the monitor's listener): `idle(dt)` → update(dt), new roomId → roomChanged(). */
  frameListener(): DynamicQualityListener;
  /** Restores the base quality, switches the ladder's dynamic resolution off and detaches from the monitor. */
  dispose(): void;
}

/** Structurally compatible with the app's FrameListener (src/app/loop.ts). */
export interface DynamicQualityListener {
  frame(dt: number, frame: { roomId: number }): void;
  idle(dt: number): void;
}

/** Target without a frame cap while the display rate is unknown: the fastest rate common on phones. */
export const UNKNOWN_DISPLAY_FPS = 120;
/** Tolerance when comparing the render scale with its limits (half a quantisation step of the renderer). */
const SCALE_EPS = 0.026;
/** Time a room must have missed the target with every live step used before a room step is given up. */
const ROOM_MISS_S = 3;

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
  private listener: DynamicQualityListener | null = null;
  /** Number of ladder steps the governor moves through; the rest are room steps. */
  private live = 0;
  private readonly roomLive: boolean;
  /** Room steps currently given up, and how long this room missed the target with all live steps used. */
  private room = 0;
  private roomMissT = 0;
  private lastRoom = -1;
  private appliedSettings = 0;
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
    this.roomLive = opts.roomSteps === 'live';
    this.live = this.countLive();
    this.governor = new QualityGovernor(this.requestedFps || 60, this.live, opts.config);
    this.enabled = opts.enabled !== false;
    this.scaleMin = dynamicScaleRange(this.base).min;
    this.syncDynres();
    this.publish();
  }

  get level(): number {
    return this.governor.level + this.room;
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
      // Aiming above the display would only burn quality (Safari held at 60 fps), so an ESTABLISHED display rate limits
      // the target. A rate merely seen under load does not: an overloaded device locks to 60 or 30 fps just as steadily.
      if (this.requestedFps <= 0) this.governor.setTargetFps(this.uncappedGoal(snap));
      this.governor.setDisplayHz(snap.displayHz);
      this.syncDynres();
      if (this.governor.capped !== this.shownCapped) this.publish();
      if (snap.displayHz <= 0) this.learnFromExhaustion(snap.refreshHz);
    }
    const stats = this.renderer.stats();
    // CPU and GPU overlap in time, so their sum is a conservative "busy" estimate; without a GPU timer it is unknown
    if (stats.gpuMs >= 0) busy = stats.cpuMs + stats.gpuMs;
    // while the renderer's dynamic resolution still has room, let it work before giving up features
    const canStepDown = !this.dynres || stats.scale <= this.scaleMin + SCALE_EPS;

    const before = this.governor.level;
    const cpu = this.frameCpu > stats.cpuMs ? this.frameCpu : stats.cpuMs;
    const level = this.governor.update(frameMs, frameMs / 1000, canStepDown, busy, cpu, this.canStepUp(stats.scale));
    if (this.governor.lastChange === 'cap') this.learnFromCap();
    if (level !== before) this.apply();
    else if (level >= this.live && canStepDown && this.governor.missing) this.roomMissT += frameMs / 1000;
  }

  private uncappedGoal(snap: PerfSnapshot): number {
    if (snap.displayHz > 0) return snap.displayHz;
    return snap.windowFrames >= 30 ? Math.max(UNKNOWN_DISPLAY_FPS, snap.refreshHz) : 60;
  }

  /** Reductions did not make the device any faster: with an unknown display its steady rate is now taken for the display's. */
  private learnFromCap(): void {
    if (this.monitor.snapshot().displayHz <= 0) this.monitor.acceptDisplayHz(snapRefreshRate(this.governor.effectiveTargetMs));
  }

  /**
   * Everything is reduced and the goal is still missed. The futility guard exempts devices with much CPU work, so without
   * this a healthy 60 Hz display that was never seen in a menu would keep its picture reduced for good, chasing 120 fps.
   */
  private learnFromExhaustion(seenHz: number): void {
    if (seenHz <= 0 || this.roomMissT < ROOM_MISS_S) return;
    this.monitor.acceptDisplayHz(seenHz);
    this.roomMissT = 0;
  }

  /**
   * While dynamic resolution is held down there is no headroom: giving a feature back could only fail. Features
   * return once the resolution has left its minimum, dynamic resolution itself is switched off once it is back at
   * the maximum.
   */
  private canStepUp(scale: number): boolean {
    if (!this.dynres || this.governor.level <= 0) return true;
    const max = this.base.renderScale;
    if (max - this.scaleMin <= 2 * SCALE_EPS) return true; // no usable range
    if (this.steps[this.governor.level - 1] === 'scale') return scale >= max - SCALE_EPS;
    return scale > this.scaleMin + SCALE_EPS;
  }

  roomChanged(): void {
    if (!this.enabled || this.disposed) return;
    const missed = this.roomMissT;
    this.roomMissT = 0;
    const before = this.room;
    if (missed >= ROOM_MISS_S && this.live + this.room < this.steps.length) this.room++;
    // give a room step back only after the governor proved headroom by returning at least one live step
    else if (missed === 0 && this.room > 0 && this.governor.level < this.live) this.room--;
    this.governor.disturb();
    if (this.room !== before) this.apply();
  }

  private countLive(): number {
    if (this.roomLive) return this.steps.length;
    let n = 0;
    for (let i = 0; i < this.steps.length; i++) if (!ROOM_STEPS.includes(this.steps[i] as LadderStep)) n++;
    return n;
  }

  /** Push the current level to the renderer. */
  private apply(): void {
    ladderQuality(this.base, this.steps, this.governor.level, this.scaleMode, this.current, this.live, this.room);
    // setQuality only when a QualitySettings field differs (the scale step lives in setDynamicResolution)
    const settings = this.settingsCount();
    if (settings !== this.appliedSettings) this.renderer.setQuality(this.current);
    this.appliedSettings = settings;
    this.syncDynres();
    this.publish();
  }

  /** Number of applied ladder steps that live in QualitySettings (everything except 'scale'). */
  private settingsCount(): number {
    let n = this.room;
    for (let i = 0; i < this.governor.level && i < this.steps.length; i++) if (this.steps[i] !== 'scale') n++;
    return n;
  }

  /** Back to the base quality (bookkeeping only). */
  private resetLevels(): void {
    this.governor.reset();
    this.room = 0;
    this.roomMissT = 0;
    this.appliedSettings = 0;
    ladderQuality(this.base, this.steps, 0, this.scaleMode, this.current);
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
    const level = this.level;
    this.shownCapped = this.governor.capped;
    const last = this.room > 0 ? this.live + this.room : level;
    this.label = last > 0 ? LADDER_LABELS[this.steps[last - 1] as LadderStep] : '';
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
    this.live = this.countLive();
    this.resetLevels();
    this.governor.setMaxLevel(this.live);
    this.renderer.setQuality(this.current);
    this.syncDynres();
    this.publish();
  }

  setEnabled(enabled: boolean): void {
    if (enabled === this.enabled) return;
    this.enabled = enabled;
    if (!enabled) {
      const reduced = this.appliedSettings > 0;
      this.resetLevels();
      if (reduced) this.renderer.setQuality(this.current);
    }
    this.lastFrames = -1;
    this.syncDynres();
    this.publish();
  }

  frameListener(): DynamicQualityListener {
    if (!this.listener) {
      this.listener = {
        frame: (_dt, frame) => {
          if (frame.roomId === this.lastRoom) return;
          const first = this.lastRoom < 0;
          this.lastRoom = frame.roomId;
          if (!first) this.roomChanged();
        },
        idle: (dt) => this.update(dt),
      };
    }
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
