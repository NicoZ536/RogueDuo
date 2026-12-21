import { describe, expect, it } from 'vitest';
import { FrameRing, computeStats, createRingStats, meanOfSlowest, percentileOfSorted, snapRefreshRate } from '../../../src/perf/ring';

describe('percentile math (nearest rank)', () => {
  const sorted = Array.from({ length: 100 }, (_, i) => i + 1); // 1..100

  it('returns the value at rank ceil(p·n)', () => {
    expect(percentileOfSorted(sorted, 100, 0.5)).toBe(50);
    expect(percentileOfSorted(sorted, 100, 0.95)).toBe(95);
    expect(percentileOfSorted(sorted, 100, 0.99)).toBe(99);
    expect(percentileOfSorted(sorted, 100, 1)).toBe(100);
    expect(percentileOfSorted(sorted, 100, 0)).toBe(1);
  });

  it('is exact at rank boundaries despite floating point (0.95 · 20 = 19)', () => {
    const twenty = Array.from({ length: 20 }, (_, i) => i + 1);
    expect(percentileOfSorted(twenty, 20, 0.95)).toBe(19);
    expect(percentileOfSorted(twenty, 20, 0.96)).toBe(20);
    expect(percentileOfSorted(twenty, 20, 0.5)).toBe(10);
  });

  it('handles tiny and empty inputs', () => {
    expect(percentileOfSorted([], 0, 0.95)).toBe(0);
    expect(percentileOfSorted([7], 1, 0.95)).toBe(7);
    expect(percentileOfSorted([3, 9], 2, 0.5)).toBe(3);
    expect(percentileOfSorted([3, 9], 2, 0.51)).toBe(9);
    // only the first n entries count
    expect(percentileOfSorted([1, 2, 3, 999], 3, 1)).toBe(3);
  });

  it('1 % low = mean of the slowest max(1, ceil(n/100)) samples', () => {
    expect(meanOfSlowest(sorted, 100, 0.01)).toBe(100);
    const big = Array.from({ length: 250 }, (_, i) => i + 1);
    expect(meanOfSlowest(big, 250, 0.01)).toBe((248 + 249 + 250) / 3);
    expect(meanOfSlowest([4, 6], 2, 0.01)).toBe(6);
    expect(meanOfSlowest([], 0, 0.01)).toBe(0);
  });
});

describe('computeStats', () => {
  it('computes average, extremes and percentiles of an unsorted window without touching the input', () => {
    const values = new Float32Array([16, 18, 16, 50, 16, 16, 17, 16, 16, 16]);
    const copy = Float32Array.from(values);
    const scratch = new Float32Array(16);
    const s = computeStats(values, values.length, scratch, createRingStats());
    expect(s.count).toBe(10);
    expect(s.avg).toBeCloseTo(19.7, 5);
    expect(s.min).toBe(16);
    expect(s.max).toBe(50);
    expect(s.p50).toBe(16);
    expect(s.p95).toBe(50);
    expect(s.p99).toBe(50);
    expect(s.low1Ms).toBe(50);
    expect(Array.from(values)).toEqual(Array.from(copy));
  });

  it('ignores entries beyond n and reports zeros for an empty window', () => {
    const values = new Float32Array([10, 20, 30, 999, 999]);
    const s = computeStats(values, 3, new Float32Array(5), createRingStats());
    expect(s.max).toBe(30);
    expect(s.avg).toBe(20);
    const empty = computeStats(values, 0, new Float32Array(5), createRingStats());
    expect(empty).toEqual({ count: 0, avg: 0, min: 0, max: 0, p50: 0, p95: 0, p99: 0, low1Ms: 0 });
  });
});

describe('FrameRing', () => {
  it('keeps the newest `capacity` samples', () => {
    const ring = new FrameRing(4);
    expect(ring.count).toBe(0);
    for (const v of [1, 2, 3]) ring.push(v);
    expect(ring.count).toBe(3);
    expect([ring.at(0), ring.at(1), ring.at(2), ring.at(3)]).toEqual([3, 2, 1, 0]);
    for (const v of [4, 5, 6]) ring.push(v);
    expect(ring.count).toBe(4);
    expect([ring.at(0), ring.at(1), ring.at(2), ring.at(3)]).toEqual([6, 5, 4, 3]);
    expect(ring.at(4)).toBe(0);
    expect(ring.at(-1)).toBe(0);
  });

  it('statistics cover exactly the window, before and after wrap-around', () => {
    const ring = new FrameRing(5);
    const out = createRingStats();
    ring.push(10);
    ring.push(30);
    expect(ring.stats(out)).toMatchObject({ count: 2, avg: 20, min: 10, max: 30, p50: 10, p95: 30 });
    for (const v of [100, 100, 100, 8, 8, 8, 8, 8]) ring.push(v);
    expect(ring.stats(out)).toMatchObject({ count: 5, avg: 8, min: 8, max: 8, p95: 8, p99: 8, low1Ms: 8 });
  });

  it('a single spike moves p99 and the 1 % low but not the median', () => {
    const ring = new FrameRing(200);
    for (let i = 0; i < 199; i++) ring.push(8.33);
    ring.push(120);
    const s = ring.stats(createRingStats());
    expect(s.p50).toBeCloseTo(8.33, 2);
    expect(s.p95).toBeCloseTo(8.33, 2);
    expect(s.p99).toBeCloseTo(8.33, 2); // rank 198 of 200
    expect(s.max).toBe(120);
    expect(s.low1Ms).toBeCloseTo((120 + 8.33) / 2, 2); // slowest 2 of 200
  });

  it('clear() empties the window', () => {
    const ring = new FrameRing(8);
    ring.push(5);
    ring.clear();
    expect(ring.count).toBe(0);
    expect(ring.stats(createRingStats()).count).toBe(0);
  });

  it('push and stats do not allocate typed arrays per call (same backing buffers)', () => {
    const ring = new FrameRing(16);
    const out = createRingStats();
    for (let i = 0; i < 100; i++) ring.push(i);
    const a = ring.stats(out);
    const b = ring.stats(out);
    expect(a).toBe(b);
    expect(a).toBe(out);
  });
});

describe('snapRefreshRate', () => {
  it('snaps vsync-locked intervals to common display rates', () => {
    expect(snapRefreshRate(16.67)).toBe(60);
    expect(snapRefreshRate(8.33)).toBe(120);
    expect(snapRefreshRate(8.5)).toBe(120);
    expect(snapRefreshRate(33.3)).toBe(30);
    expect(snapRefreshRate(11.11)).toBe(90);
    expect(snapRefreshRate(6.94)).toBe(144);
  });

  it('returns 0 for intervals that are not near a common rate', () => {
    expect(snapRefreshRate(22)).toBe(0); // 45 fps: load-bound
    expect(snapRefreshRate(13)).toBe(0); // 77 fps
    expect(snapRefreshRate(9.6)).toBe(0); // 104 fps
    expect(snapRefreshRate(0)).toBe(0);
    expect(snapRefreshRate(-5)).toBe(0);
    expect(snapRefreshRate(Number.NaN)).toBe(0);
  });
});
