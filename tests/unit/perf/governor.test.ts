import { describe, expect, it } from 'vitest';
import { DEFAULT_GOVERNOR, LADDER_ORDER, QualityGovernor, buildLadder, ladderQuality } from '../../../src/perf/governor';
import type { GovernorChange } from '../../../src/perf/governor';
import { HIGH, LOW } from './helpers';

interface Change {
  t: number;
  level: number;
  kind: GovernorChange;
}

/**
 * Run a governor against a synthetic device: `frameMs(level, t)` is the frame time the device delivers at a
 * ladder level at time t (seconds). Returns every level change.
 */
function simulate(g: QualityGovernor, seconds: number, frameMs: (level: number, t: number, frame: number) => number, opts: { canStepDown?: (level: number, t: number) => boolean; busyMs?: (level: number) => number } = {}): Change[] {
  const changes: Change[] = [];
  let t = 0;
  let frame = 0;
  while (t < seconds) {
    const ms = frameMs(g.level, t, frame++);
    t += ms / 1000;
    const before = g.level;
    g.update(ms, ms / 1000, opts.canStepDown ? opts.canStepDown(before, t) : true, opts.busyMs ? opts.busyMs(before) : -1);
    if (g.level !== before) changes.push({ t, level: g.level, kind: g.lastChange });
  }
  return changes;
}

const T60 = 1000 / 60;

describe('quality ladder', () => {
  it('lists the steps in the documented order and skips steps that change nothing', () => {
    expect(LADDER_ORDER).toEqual(['scale', 'particles', 'shadows', 'bloom', 'envDetail', 'fog']);
    expect(buildLadder(HIGH)).toEqual(['scale', 'particles', 'shadows', 'bloom', 'envDetail', 'fog']);
    // low: no bloom to switch off, blob shadows cannot get cheaper, fog is already simple
    expect(buildLadder(LOW)).toEqual(['scale', 'particles', 'envDetail']);
    expect(buildLadder(HIGH, 'always')).toEqual(['particles', 'shadows', 'bloom', 'envDetail', 'fog']);
    expect(buildLadder(HIGH, 'never')).toEqual(['particles', 'shadows', 'bloom', 'envDetail', 'fog']);
  });

  it('applies the steps cumulatively and never modifies the base', () => {
    const steps = buildLadder(HIGH);
    const base = { ...HIGH };
    const out = { ...HIGH };
    expect(ladderQuality(base, steps, 0, 'ladder', out)).toBe(false);
    expect(out).toEqual(HIGH);
    expect(ladderQuality(base, steps, 1, 'ladder', out)).toBe(true);
    expect(out).toEqual(HIGH); // level 1 only switches dynamic resolution on
    ladderQuality(base, steps, 2, 'ladder', out);
    expect(out).toEqual({ ...HIGH, particles: 0.5 });
    ladderQuality(base, steps, 3, 'ladder', out);
    expect(out).toEqual({ ...HIGH, particles: 0.5, shadows: 'low', shadowMapSize: 1024 });
    ladderQuality(base, steps, 4, 'ladder', out);
    expect(out.bloom).toBe(false);
    ladderQuality(base, steps, 5, 'ladder', out);
    expect(out.envDetail).toBeCloseTo(0.6);
    expect(out.fog).toBe('volumetric');
    expect(ladderQuality(base, steps, 6, 'ladder', out)).toBe(true);
    expect(out).toEqual({ ...HIGH, particles: 0.5, shadows: 'low', shadowMapSize: 1024, bloom: false, envDetail: 0.6, fog: 'simple' });
    expect(ladderQuality(base, steps, 99, 'ladder', out)).toBe(true); // clamped
    expect(out.fog).toBe('simple');
    // going back up restores everything
    ladderQuality(base, steps, 0, 'ladder', out);
    expect(out).toEqual(HIGH);
    expect(base).toEqual(HIGH);
  });

  it('keeps presentation-critical fields untouched and respects the scale mode', () => {
    const out = { ...HIGH };
    const always = buildLadder(HIGH, 'always');
    expect(ladderQuality(HIGH, always, 0, 'always', out)).toBe(true);
    const never = buildLadder(HIGH, 'never');
    expect(ladderQuality(HIGH, never, never.length, 'never', out)).toBe(false);
    expect(out.renderScale).toBe(HIGH.renderScale);
    expect(out.maxDpr).toBe(HIGH.maxDpr);
    expect(out.maxLights).toBe(HIGH.maxLights);
    expect(out.preset).toBe('high');
    const low = { ...LOW };
    ladderQuality(LOW, buildLadder(LOW), 3, 'ladder', low);
    expect(low.particles).toBeCloseTo(0.2);
    expect(low.shadows).toBe('blob');
    expect(low.envDetail).toBeCloseTo(0.21);
  });
});

describe('QualityGovernor decisions on synthetic traces', () => {
  it('steady good: stays at level 0', () => {
    const g = new QualityGovernor(60, 6);
    expect(simulate(g, 120, () => T60)).toEqual([]);
    expect(simulate(g, 60, (_l, _t, f) => T60 + (f % 2 === 0 ? 0.8 : -0.8))).toEqual([]); // vsync jitter
    expect(g.level).toBe(0);
    expect(g.changes).toBe(0);
  });

  it('steady slightly slow but inside the tolerance: no reaction (dead band)', () => {
    const g = new QualityGovernor(60, 6);
    expect(simulate(g, 60, () => T60 * 1.1)).toEqual([]);
  });

  it('steady bad on a device that responds to quality: walks down until the target holds, then stays', () => {
    const g = new QualityGovernor(60, 6);
    // 27 ms at full quality, each level saves 3 ms → level 3 = 18 ms: inside the 12 % tolerance, but not so
    // comfortably on target that the governor would try to step back up (dead band)
    const changes = simulate(g, 300, (level) => 27 - 3 * level);
    expect(changes.map((c) => c.level)).toEqual([1, 2, 3]);
    expect(changes.every((c) => c.kind === 'down')).toBe(true);
    expect(g.level).toBe(3);
    // first reaction needs a sustained miss (≥ downHold), not a single frame
    expect(changes[0]!.t).toBeGreaterThanOrEqual(DEFAULT_GOVERNOR.downHold);
    expect(changes[0]!.t).toBeLessThan(DEFAULT_GOVERNOR.downDwell + 1);
    // successive steps respect settle + dwell
    for (let i = 1; i < changes.length; i++) expect(changes[i]!.t - changes[i - 1]!.t).toBeGreaterThanOrEqual(DEFAULT_GOVERNOR.downDwell);
    expect(g.capped).toBe(false);
  });

  it('steady bad beyond what the ladder can fix: ends at the lowest level without oscillating', () => {
    const g = new QualityGovernor(60, 4);
    const changes = simulate(g, 180, (level) => 60 - 6 * level);
    expect(changes.map((c) => c.level)).toEqual([1, 2, 3, 4]);
    expect(g.level).toBe(4);
  });

  it('spikes: isolated long frames never change the level', () => {
    const g = new QualityGovernor(60, 6);
    // a 100 ms hitch every 2 s, a 300 ms hitch (ignored outright) every 15 s
    const changes = simulate(g, 180, (_l, _t, f) => (f % 900 === 899 ? 300 : f % 120 === 119 ? 100 : T60));
    expect(changes).toEqual([]);
    // even a burst of three bad frames in a row is not "sustained"
    const g2 = new QualityGovernor(60, 6);
    expect(simulate(g2, 120, (_l, _t, f) => (f % 240 < 3 ? 50 : T60))).toEqual([]);
  });

  it('a sustained drop does trigger, even with good frames sprinkled in', () => {
    const g = new QualityGovernor(60, 6);
    const changes = simulate(g, 10, (_l, _t, f) => (f % 5 === 0 ? T60 : 24));
    expect(changes.length).toBeGreaterThan(0);
    expect(changes[0]!.kind).toBe('down');
  });

  it('respects canStepDown: waits while dynamic resolution still has room', () => {
    const g = new QualityGovernor(60, 6);
    // the resolution scaler needs 6 s to bottom out; until then only level 1 (scale) is allowed
    const changes = simulate(g, 20, () => 24, { canStepDown: (level, t) => level === 0 || t > 6 });
    expect(changes[0]).toMatchObject({ level: 1 });
    expect(changes[1]!.t).toBeGreaterThan(6);
  });

  it('recovery: steps back up one level at a time when there is visible headroom, slower than it went down', () => {
    const g = new QualityGovernor(60, 6);
    const heavy = simulate(g, 30, (level) => 30 - 3 * level);
    expect(g.level).toBe(4); // 18 ms
    const downSpan = heavy[heavy.length - 1]!.t - heavy[0]!.t;
    // the fight is over: the device now renders 9 ms frames at any level (display runs at 120 Hz)
    const recovery = simulate(g, 120, () => 9);
    expect(recovery.map((c) => c.level)).toEqual([3, 2, 1, 0]);
    expect(recovery.every((c) => c.kind === 'up')).toBe(true);
    for (let i = 1; i < recovery.length; i++) expect(recovery[i]!.t - recovery[i - 1]!.t).toBeGreaterThanOrEqual(DEFAULT_GOVERNOR.upDwell);
    const upSpan = recovery[recovery.length - 1]!.t - recovery[0]!.t;
    expect(upSpan).toBeGreaterThan(downSpan); // asymmetric: fast down, slow up
    expect(g.level).toBe(0);
  });

  it('oscillation attempt: a level that only holds one step down is probed with exponentially growing pauses', () => {
    const g = new QualityGovernor(60, 6);
    // level 0 = 21 ms (miss), level ≥ 1 = 16.7 ms (exactly on target, vsync hides any headroom)
    const changes = simulate(g, 600, (level) => (level === 0 ? 21 : T60));
    const ups = changes.filter((c) => c.kind === 'up');
    const downs = changes.filter((c) => c.kind === 'down');
    expect(g.level).toBe(1);
    expect(downs.length).toBe(ups.length + 1);
    // 10 minutes: without back-off there would be a probe every ~10 s (≈ 60); with it only a handful
    expect(ups.length).toBeGreaterThanOrEqual(2);
    expect(ups.length).toBeLessThanOrEqual(6);
    const gaps = ups.slice(1).map((u, i) => u.t - ups[i]!.t);
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]!).toBeGreaterThanOrEqual(gaps[i - 1]! - 0.5);
    expect(gaps[gaps.length - 1]!).toBeGreaterThanOrEqual(Math.min(DEFAULT_GOVERNOR.lockMax, DEFAULT_GOVERNOR.lockBase * 2 ** (gaps.length - 1)));
    // every failed probe is short: the bad level is left again within a few seconds
    for (const u of ups) {
      const back = downs.find((d) => d.t > u.t)!;
      expect(back.t - u.t).toBeLessThan(5);
    }
    expect(g.upLock).toBeGreaterThan(0);
  });

  it('a probe that holds clears the back-off', () => {
    const g = new QualityGovernor(60, 6);
    let heavy = true;
    simulate(g, 60, (level) => (heavy && level === 0 ? 21 : T60));
    expect(g.level).toBe(1);
    heavy = false; // load is gone, but vsync still shows exactly 16.7 ms
    const changes = simulate(g, 200, () => T60);
    expect(changes.map((c) => c.kind)).toEqual(['up']);
    expect(g.level).toBe(0);
    expect(g.upLock).toBe(0);
  });

  it('known busy time blocks probing when the device has no headroom, and allows it when it has', () => {
    const noRoom = new QualityGovernor(60, 6);
    simulate(noRoom, 20, (level) => (level === 0 ? 21 : T60));
    expect(noRoom.level).toBe(1);
    // CPU+GPU need 15.5 ms of the 16.7 ms budget: stepping up would miss → never tried
    expect(simulate(noRoom, 120, (level) => (level === 0 ? 21 : T60), { busyMs: () => 15.5 })).toEqual([]);
    const room = new QualityGovernor(60, 6);
    simulate(room, 5, (level) => (level === 0 ? 21 : T60));
    expect(room.level).toBe(1);
    const changes = simulate(room, 60, () => T60, { busyMs: () => 7 });
    expect(changes.map((c) => c.kind)).toEqual(['up']);
  });

  it('display or power-mode cap: quality steps that do not help are undone and the measured rate becomes the target', () => {
    const g = new QualityGovernor(120, 6);
    // Low Power Mode: the browser delivers 60 fps no matter what is rendered
    const changes = simulate(g, 25, () => T60);
    expect(changes.map((c) => c.kind)).toEqual(['down', 'down', 'down', 'cap']);
    expect(changes.map((c) => c.level)).toEqual([1, 2, 3, 0]);
    expect(g.capped).toBe(true);
    expect(g.effectiveTargetFps).toBeCloseTo(60, 0);
    // the retry interval doubles: 30 s, 60 s, 120 s … — a handful of short excursions in 10 minutes
    const more = simulate(g, 600, () => T60);
    const caps = more.filter((c) => c.kind === 'cap');
    expect(caps.length).toBeGreaterThanOrEqual(2);
    expect(caps.length).toBeLessThanOrEqual(4);
    const gaps = caps.slice(1).map((c, i) => c.t - caps[i]!.t);
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]!).toBeGreaterThan(gaps[i - 1]! * 1.5);
    expect(g.level).toBe(0);
  });

  it('the cap is lifted as soon as the device gets faster on its own', () => {
    const g = new QualityGovernor(120, 6);
    simulate(g, 25, () => T60);
    expect(g.capped).toBe(true);
    simulate(g, 3, () => 1000 / 120); // Low Power Mode switched off
    expect(g.capped).toBe(false);
    expect(g.effectiveTargetFps).toBeCloseTo(120, 5);
    expect(g.level).toBe(0);
  });

  it('never aims above the known display refresh rate', () => {
    const g = new QualityGovernor(120, 6);
    g.setDisplayHz(60);
    expect(g.effectiveTargetFps).toBeCloseTo(60, 5);
    expect(simulate(g, 60, () => T60)).toEqual([]);
    g.setDisplayHz(0);
    expect(g.effectiveTargetFps).toBeCloseTo(120, 5);
  });

  it('frames that are CPU-heavy are load-bound: no cap even when several steps change nothing', () => {
    const run = (cpuMs: number): QualityGovernor => {
      const g = new QualityGovernor(60, 6);
      let t = 0;
      while (t < 40) {
        const ms = g.level < 5 ? 33.3 : T60; // vsync-quantised: the first four steps do not cross a refresh interval
        t += ms / 1000;
        g.update(ms, ms / 1000, true, -1, cpuMs);
      }
      return g;
    };
    const heavy = run(18);
    expect(heavy.capped).toBe(false);
    expect(heavy.level).toBe(5);
    // the same trace with an idle CPU looks like an external cap
    expect(run(3).capped).toBe(true);
    expect(run(-1).capped).toBe(true);
  });

  it('a helpful step resets the futility count (shadows help where resolution and particles did not)', () => {
    const g = new QualityGovernor(60, 6);
    // CPU-bound by the shadow pass: levels 1–2 change nothing, level 3 (shadows) brings the frame to 17.5 ms
    const changes = simulate(g, 60, (level) => (level >= 3 ? 17.5 : 24));
    expect(changes.map((c) => c.level)).toEqual([1, 2, 3]);
    expect(g.capped).toBe(false);
    expect(g.level).toBe(3);
  });

  it('a run of very long frames is the real frame rate, not a hitch', () => {
    const g = new QualityGovernor(60, 6);
    const changes = simulate(g, 30, (level) => (level < 2 ? 400 : 17.5));
    expect(changes.map((c) => c.level)).toEqual([1, 2]);
  });

  it('behaves the same at 30, 60 and 120 fps targets (time based, not frame based)', () => {
    for (const fps of [30, 60, 120]) {
      const target = 1000 / fps;
      const g = new QualityGovernor(fps, 6);
      const changes = simulate(g, 60, (level) => target * (1.5 - 0.2 * level));
      expect(changes.map((c) => c.level), `${fps} fps`).toEqual([1, 2]);
      expect(changes[0]!.t, `${fps} fps`).toBeGreaterThan(0.9);
      expect(changes[0]!.t, `${fps} fps`).toBeLessThan(3);
    }
  });

  it('reset(), setTargetFps() and setMaxLevel() behave', () => {
    const g = new QualityGovernor(60, 6);
    simulate(g, 30, (level) => 30 - 3 * level);
    expect(g.level).toBeGreaterThan(0);
    g.setMaxLevel(2);
    expect(g.level).toBe(2);
    g.reset();
    expect(g.level).toBe(0);
    expect(g.changes).toBe(0);
    g.setTargetFps(30);
    expect(g.effectiveTargetFps).toBeCloseTo(30, 5);
    expect(simulate(g, 60, () => 30)).toEqual([]);
    g.setTargetFps(0); // nonsense → 60
    expect(g.effectiveTargetFps).toBeCloseTo(60, 5);
    // invalid frames are ignored
    expect(g.update(Number.NaN, 0.016)).toBe(0);
    expect(g.update(-5, 0.016)).toBe(0);
    expect(g.update(16, 0)).toBe(0);
  });
});
