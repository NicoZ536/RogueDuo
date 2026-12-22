/**
 * Dynamic quality — pure decision logic (no renderer, no DOM; unit tested with synthetic frame-time traces).
 *
 * Two pieces:
 *   buildLadder / ladderQuality   which settings each ladder level changes, relative to a base preset
 *   QualityGovernor               when to move along the ladder
 *
 * Governor rules (numbers: DEFAULT_GOVERNOR, explained in docs/PERFORMANCE.md §4):
 *   - A time-based moving average of the frame time (τ = 0.25 s) is compared with the target interval.
 *   - Step DOWN only after the average stayed above target × 1.12 for `downHold` seconds. Single spikes decay
 *     out of the average long before that; isolated frames above 250 ms (tab switch, shader compile) are ignored.
 *   - Step UP only after the average stayed below target × 1.04 for `upHold` seconds (asymmetric: slow up,
 *     faster down), never sooner than `upDwell` after the last change, and — when the busy time is known —
 *     only if CPU+GPU time leaves headroom.
 *   - With vsync the frame interval cannot show headroom, so a step up is a probe: if it fails within
 *     `probation`, the governor goes back down and locks stepping up for 30 s, 60 s, 120 s, 240 s (maximum).
 *     The interval between failed probes grows exponentially, so the level cannot oscillate.
 *   - After every change the next `settle` seconds are ignored (shader recompiles, pool warm-up).
 *   - Futility guard: when three consecutive down steps did not improve the frame time by ≥ 5 %, the frame rate
 *     is capped by something quality cannot fix (display refresh below target, iOS Low Power Mode, thermal
 *     limit). The futile steps are undone and the measured rate becomes the target until the device gets
 *     faster on its own; the retry interval doubles (30 s … 300 s). Frames whose CPU time alone fills ≥ 40 %
 *     of the interval are load-bound by definition and never count as futile (vsync can quantise a real
 *     improvement away: 20 ms → 17.5 ms of work is still one 33 ms frame on a 60 Hz display).
 */
import type { QualitySettings, ShadowQuality } from '../render/api';

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────
// Ladder
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────

export type LadderStep = 'scale' | 'particles' | 'shadows' | 'bloom' | 'envDetail' | 'fog';
/** Order in which quality is given up (first = least visible). Stepping back up runs in reverse. */
export const LADDER_ORDER: readonly LadderStep[] = ['scale', 'particles', 'shadows', 'bloom', 'envDetail', 'fog'];
/**
 * Steps that change the set dressing. The ink environment applies them to the living room (setQuality: only the
 * affected parts are rebuilt, in the background), but plants that come and go in the middle of a fight are noticed,
 * and a kit without setQuality needs a new room. They are the tail of LADDER_ORDER, so a controller can hold them
 * back until the next room change (default) or apply them at once (`roomSteps: 'live'`).
 */
export const ROOM_STEPS: readonly LadderStep[] = ['envDetail', 'fog'];
/** German short names for the overlay. */
export const LADDER_LABELS: Readonly<Record<LadderStep, string>> = { scale: 'Auflösung', particles: 'Partikel', shadows: 'Schatten', bloom: 'Bloom', envDetail: 'Details', fog: 'Nebel' };

/**
 * How the render-scale step is used:
 *   'ladder'  dynamic resolution is switched on at level 1 (default)
 *   'always'  dynamic resolution is on from level 0 (the user setting), the ladder starts with particles
 *   'never'   the governor never touches the resolution
 */
export type ScaleMode = 'ladder' | 'always' | 'never';

function lowerShadows(s: ShadowQuality): ShadowQuality {
  return s === 'high' ? 'low' : s === 'low' ? 'blob' : s;
}

/** Apply one ladder step to `q` in place. Returns true when it changed anything. */
function applyStep(step: LadderStep, q: QualitySettings): boolean {
  switch (step) {
    case 'scale':
      return true; // handled through renderer.setDynamicResolution, not through QualitySettings
    case 'particles': {
      const next = Math.max(0.2, q.particles * 0.5);
      if (next >= q.particles) return false;
      q.particles = next;
      return true;
    }
    case 'shadows': {
      const next = lowerShadows(q.shadows);
      if (next === q.shadows) return false;
      q.shadows = next;
      q.shadowMapSize = Math.max(512, q.shadowMapSize >> 1);
      return true;
    }
    case 'bloom':
      if (!q.bloom) return false;
      q.bloom = false;
      return true;
    case 'envDetail': {
      const next = Math.max(0.2, q.envDetail * 0.6);
      if (next >= q.envDetail) return false;
      q.envDetail = next;
      return true;
    }
    case 'fog':
      if (q.fog !== 'volumetric') return false;
      q.fog = 'simple';
      return true;
    default:
      return false;
  }
}

/** The ladder steps that actually change something for this base preset (no-op steps are skipped). */
export function buildLadder(base: QualitySettings, scaleMode: ScaleMode = 'ladder'): LadderStep[] {
  const out: LadderStep[] = [];
  const probe: QualitySettings = { ...base };
  for (const step of LADDER_ORDER) {
    if (step === 'scale') {
      if (scaleMode === 'ladder') out.push(step);
      continue;
    }
    if (applyStep(step, probe)) out.push(step);
  }
  return out;
}

/**
 * Quality for a ladder level: `out` = base with the first `level` steps applied, plus `extra` steps starting at
 * index `extraFrom` (the room steps, which are applied independently). Returns whether dynamic resolution should be
 * enabled at this level.
 */
export function ladderQuality(base: QualitySettings, steps: readonly LadderStep[], level: number, scaleMode: ScaleMode, out: QualitySettings, extraFrom = steps.length, extra = 0): boolean {
  Object.assign(out, base);
  let dynres = scaleMode === 'always';
  const n = Math.max(0, Math.min(steps.length, level));
  for (let i = 0; i < n; i++) {
    const step = steps[i] as LadderStep;
    if (step === 'scale') dynres = true;
    else applyStep(step, out);
  }
  for (let i = Math.max(n, extraFrom); i < Math.min(steps.length, extraFrom + extra); i++) applyStep(steps[i] as LadderStep, out);
  return dynres;
}

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────
// Governor
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface GovernorConfig {
  /** Average frame time above target × missRatio counts as a miss. */
  missRatio: number;
  /** Below target × okRatio counts as on target; between the two nothing accumulates (dead band). */
  okRatio: number;
  /** Below target × headroomRatio there is visible headroom (frame rate above target): step up sooner. */
  headroomRatio: number;
  /** Time constant of the frame-time average in seconds. */
  emaTau: number;
  /** Sustained miss needed before stepping down, and minimum time since the last change. */
  downHold: number;
  downDwell: number;
  /** Sustained on-target time needed before stepping up (normal / with visible headroom), and minimum dwell. */
  upHold: number;
  upHoldHeadroom: number;
  upDwell: number;
  /** Seconds ignored after every level change. */
  settle: number;
  /** A step down within this many seconds after a step up counts as a failed probe. */
  probation: number;
  /** Up-lock after the first failed probe; doubles per consecutive failure up to lockMax. */
  lockBase: number;
  lockMax: number;
  /** When the busy time (CPU+GPU ms) is known it must be ≤ target × busyUpRatio to step up. */
  busyUpRatio: number;
  /** A down step that improves the frame time by less than this fraction is futile. */
  futileGain: number;
  /** Consecutive futile steps that trigger the rate cap (3 = resolution, particles and shadows were all tried). */
  futileSteps: number;
  /** CPU time ≥ this share of the frame interval marks the frame as load-bound (exempt from the futility guard). */
  cpuBoundShare: number;
  /** Seconds after a down step before its effect is judged (must be ≤ downDwell). */
  evalWindow: number;
  /** Cap retry interval: first value and maximum (doubles per repeated detection). */
  capHoldBase: number;
  capHoldMax: number;
  /** Frames longer than this are not fed into the average — unless `ignoreRun` of them come in a row. */
  ignoreAboveMs: number;
  ignoreRun: number;
}

export const DEFAULT_GOVERNOR: Readonly<GovernorConfig> = {
  missRatio: 1.12,
  okRatio: 1.04,
  headroomRatio: 0.85,
  emaTau: 0.25,
  downHold: 1.0,
  downDwell: 2.0,
  upHold: 6,
  upHoldHeadroom: 3,
  upDwell: 6,
  settle: 0.75,
  probation: 10,
  lockBase: 30,
  lockMax: 240,
  busyUpRatio: 0.8,
  futileGain: 0.05,
  futileSteps: 3,
  cpuBoundShare: 0.4,
  evalWindow: 1.5,
  capHoldBase: 30,
  capHoldMax: 300,
  ignoreAboveMs: 250,
  ignoreRun: 5,
};

export type GovernorChange = 'none' | 'down' | 'up' | 'cap';

export class QualityGovernor {
  readonly cfg: GovernorConfig;
  /** Current ladder level: 0 = full base quality, maxLevel = everything reduced. */
  level = 0;
  /** What the last update() did. */
  lastChange: GovernorChange = 'none';
  /** Total number of level changes since reset (diagnostics / tests). */
  changes = 0;

  private maxLevel: number;
  private targetMs: number;
  private displayMs = 0;
  private ema = 0;
  private overT = 0;
  private underT = 0;
  private sinceChange = 0;
  private settleT = 0;
  private probationT = 0;
  private lockT = 0;
  private fails = 0;
  private evalPending = false;
  private emaBeforeDown = 0;
  private futile = 0;
  private capMs = 0;
  private capT = 0;
  private capHold: number;
  private longRun = 0;

  constructor(targetFps: number, maxLevel: number, cfg?: Partial<GovernorConfig>) {
    this.cfg = { ...DEFAULT_GOVERNOR, ...cfg };
    this.maxLevel = Math.max(0, Math.floor(maxLevel));
    this.targetMs = 1000 / clampFps(targetFps);
    this.capHold = this.cfg.capHoldBase;
  }

  /** Back to level 0 with all timers and back-off state cleared. */
  reset(): void {
    this.level = 0;
    this.lastChange = 'none';
    this.changes = 0;
    this.ema = 0;
    this.overT = 0;
    this.underT = 0;
    this.sinceChange = 0;
    this.settleT = 0;
    this.probationT = 0;
    this.lockT = 0;
    this.fails = 0;
    this.evalPending = false;
    this.futile = 0;
    this.capMs = 0;
    this.capT = 0;
    this.capHold = this.cfg.capHoldBase;
    this.longRun = 0;
  }

  setTargetFps(fps: number): void {
    const ms = 1000 / clampFps(fps);
    if (ms === this.targetMs) return;
    this.targetMs = ms;
    this.capMs = 0;
    this.capHold = this.cfg.capHoldBase;
    this.overT = 0;
    this.underT = 0;
  }

  /** Something outside the ladder changed the load (new room): forget the average and wait out the settle time. */
  disturb(): void {
    this.ema = 0;
    this.overT = 0;
    this.underT = 0;
    this.evalPending = false;
    this.settleT = this.cfg.settle;
  }

  /** Known display refresh rate (0 = unknown): the governor never aims above it. */
  setDisplayHz(hz: number): void {
    this.displayMs = hz > 0 ? 1000 / hz : 0;
  }

  setMaxLevel(maxLevel: number): void {
    this.maxLevel = Math.max(0, Math.floor(maxLevel));
    if (this.level > this.maxLevel) this.level = this.maxLevel;
  }

  /** The frame interval the governor currently aims for (target, limited by display refresh and rate cap). */
  get effectiveTargetMs(): number {
    let t = this.targetMs;
    if (this.displayMs > t) t = this.displayMs;
    if (this.capMs > t) t = this.capMs;
    return t;
  }
  get effectiveTargetFps(): number {
    return 1000 / this.effectiveTargetMs;
  }
  /** True while the futility guard holds the target at the measured rate. */
  get capped(): boolean {
    return this.capMs > 0;
  }
  /** Smoothed frame time the decisions are based on (0 right after a change). */
  get averageMs(): number {
    return this.ema;
  }
  /** True while the average is above the tolerated range of the effective target. */
  get missing(): boolean {
    return this.ema > this.effectiveTargetMs * this.cfg.missRatio;
  }
  /** Seconds until stepping up is allowed again after failed probes (0 = not locked). */
  get upLock(): number {
    return this.lockT > 0 ? this.lockT : 0;
  }

  /**
   * Feed one frame. Allocation-free.
   * @param frameMs      real frame interval in ms
   * @param dt           the same interval in seconds (clamped by the caller is fine)
   * @param canStepDown  false while a faster mechanism still has room (renderer dynamic resolution not at its minimum)
   * @param busyMs       CPU+GPU time of the frame in ms, or -1 when unknown (no GPU timer)
   * @param cpuMs        CPU time of the frame in ms, or -1 when unknown (used by the futility guard only)
   * @param canStepUp    false while that faster mechanism has not recovered yet (stepping up could only fail)
   * @returns the (possibly changed) level; `lastChange` tells what happened
   */
  update(frameMs: number, dt: number, canStepDown = true, busyMs = -1, cpuMs = -1, canStepUp = true): number {
    const c = this.cfg;
    this.lastChange = 'none';
    if (!(frameMs > 0) || !(dt > 0)) return this.level;
    if (frameMs > c.ignoreAboveMs) {
      // an isolated hitch (tab switch, shader compile) is ignored; a run of them is the real frame rate
      if (++this.longRun < c.ignoreRun) return this.level;
    } else {
      this.longRun = 0;
    }
    if (this.settleT > 0) {
      this.settleT -= dt;
      return this.level;
    }
    this.ema = this.ema === 0 ? frameMs : this.ema + (frameMs - this.ema) * (1 - Math.exp(-dt / c.emaTau));
    this.sinceChange += dt;
    if (this.lockT > 0) this.lockT -= dt;
    if (this.probationT > 0) {
      this.probationT -= dt;
      if (this.probationT <= 0) this.fails = 0; // the probe held: forget earlier failures
    }
    if (this.capMs > 0) {
      this.capT -= dt;
      if (this.ema < this.capMs * 0.9) {
        // the device got faster on its own (Low Power Mode off, cooled down): the cap is obsolete
        this.capMs = 0;
        this.capHold = c.capHoldBase;
      } else if (this.capT <= 0) {
        this.capMs = 0; // retry the real target; a repeated detection doubles the hold
      }
    }

    const target = this.effectiveTargetMs;
    const ratio = this.ema / target;
    if (ratio > c.missRatio) {
      this.overT += dt;
      this.underT = 0;
    } else if (ratio < c.okRatio) {
      this.underT += dt;
      this.overT = 0;
    } else {
      this.overT = 0;
      this.underT = 0;
    }

    // judge the last down step once its effect is visible
    if (this.evalPending && this.sinceChange >= c.evalWindow) {
      this.evalPending = false;
      // a frame whose CPU work alone fills a large part of the interval is load-bound, whatever vsync
      // quantisation makes of the interval — never take that for an external cap
      const loadBound = cpuMs >= 0 && cpuMs >= this.ema * c.cpuBoundShare;
      if (!loadBound && this.ema > this.emaBeforeDown * (1 - c.futileGain)) this.futile++;
      else this.futile = 0;
      if (this.futile >= Math.min(c.futileSteps, this.maxLevel)) {
        this.capMs = this.ema;
        this.capT = this.capHold;
        this.capHold = Math.min(c.capHoldMax, this.capHold * 2);
        this.level = Math.max(0, this.level - this.futile);
        this.futile = 0;
        this.changed('cap');
        return this.level;
      }
    }

    if (this.overT >= c.downHold && this.sinceChange >= c.downDwell && this.level < this.maxLevel && canStepDown) {
      if (this.probationT > 0) {
        this.fails++;
        this.lockT = Math.min(c.lockMax, c.lockBase * Math.pow(2, this.fails - 1));
        this.probationT = 0;
      }
      this.emaBeforeDown = this.ema;
      this.evalPending = true;
      this.level++;
      this.changed('down');
    } else if (canStepUp && this.level > 0 && this.lockT <= 0 && this.sinceChange >= c.upDwell && this.underT >= (ratio < c.headroomRatio ? c.upHoldHeadroom : c.upHold) && (busyMs < 0 || busyMs <= target * c.busyUpRatio)) {
      this.level--;
      this.probationT = c.probation;
      this.evalPending = false;
      this.futile = 0;
      this.changed('up');
    }
    return this.level;
  }

  private changed(kind: GovernorChange): void {
    this.lastChange = kind;
    this.changes++;
    this.sinceChange = 0;
    this.overT = 0;
    this.underT = 0;
    this.settleT = this.cfg.settle;
    this.ema = 0; // the average belongs to the old level
  }
}

function clampFps(fps: number): number {
  return Math.max(15, Math.min(240, fps > 0 ? fps : 60));
}
