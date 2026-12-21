/**
 * Frame-time ring buffer with allocation-free statistics.
 *
 * `push()` is O(1) and never allocates. `stats()` copies the window into a scratch buffer and sorts it with the
 * native typed-array sort (no garbage), so call it a few times per second, not per frame.
 *
 * Definitions (documented in docs/PERFORMANCE.md):
 *   percentile  nearest rank — the smallest sample such that at least p·n samples are ≤ it
 *   1 % low     mean of the slowest max(1, ceil(n / 100)) frames, reported as a frame time (fps = 1000 / ms)
 */

export interface RingStats {
  /** Number of samples in the window. */
  count: number;
  avg: number;
  min: number;
  max: number;
  p50: number;
  p95: number;
  p99: number;
  /** Mean frame time of the slowest 1 % of the window in ms. */
  low1Ms: number;
}

export function createRingStats(): RingStats {
  return { count: 0, avg: 0, min: 0, max: 0, p50: 0, p95: 0, p99: 0, low1Ms: 0 };
}

/** Nearest-rank percentile of the first `n` entries of an ascending array. `p` in 0..1. */
export function percentileOfSorted(sorted: ArrayLike<number>, n: number, p: number): number {
  if (n <= 0) return 0;
  // the epsilon keeps 0.95 * 20 = 19.000000000000004 from rounding up a rank
  let rank = Math.ceil(p * n - 1e-9);
  if (rank < 1) rank = 1;
  if (rank > n) rank = n;
  return sorted[rank - 1] as number;
}

/** Mean of the largest max(1, ceil(n * fraction)) entries of an ascending array. */
export function meanOfSlowest(sorted: ArrayLike<number>, n: number, fraction: number): number {
  if (n <= 0) return 0;
  const k = Math.min(n, Math.max(1, Math.ceil(n * fraction - 1e-9)));
  let sum = 0;
  for (let i = n - k; i < n; i++) sum += sorted[i] as number;
  return sum / k;
}

/**
 * Statistics of the first `n` values of `values`. `scratch` must be at least as long as `n`; entries beyond `n`
 * are overwritten. Allocation-free.
 */
export function computeStats(values: Float32Array, n: number, scratch: Float32Array, out: RingStats): RingStats {
  out.count = n;
  if (n <= 0) {
    out.avg = out.min = out.max = out.p50 = out.p95 = out.p99 = out.low1Ms = 0;
    return out;
  }
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const v = values[i] as number;
    scratch[i] = v;
    sum += v;
  }
  // pad with +Infinity so a full-array native sort leaves the valid samples in [0, n)
  for (let i = n; i < scratch.length; i++) scratch[i] = Infinity;
  scratch.sort();
  out.avg = sum / n;
  out.min = scratch[0] as number;
  out.max = scratch[n - 1] as number;
  out.p50 = percentileOfSorted(scratch, n, 0.5);
  out.p95 = percentileOfSorted(scratch, n, 0.95);
  out.p99 = percentileOfSorted(scratch, n, 0.99);
  out.low1Ms = meanOfSlowest(scratch, n, 0.01);
  return out;
}

export class FrameRing {
  readonly capacity: number;
  private readonly data: Float32Array;
  private readonly scratch: Float32Array;
  private cursor = 0;
  private filled = 0;

  constructor(capacity = 240) {
    this.capacity = Math.max(1, Math.floor(capacity));
    this.data = new Float32Array(this.capacity);
    this.scratch = new Float32Array(this.capacity);
  }

  get count(): number {
    return this.filled;
  }

  push(ms: number): void {
    this.data[this.cursor] = ms;
    this.cursor = (this.cursor + 1) % this.capacity;
    if (this.filled < this.capacity) this.filled++;
  }

  clear(): void {
    this.cursor = 0;
    this.filled = 0;
  }

  /** Sample by age: 0 = newest. Returns 0 outside the window. */
  at(age: number): number {
    if (age < 0 || age >= this.filled) return 0;
    let i = this.cursor - 1 - age;
    if (i < 0) i += this.capacity;
    return this.data[i] as number;
  }

  /** Window statistics (order of samples is irrelevant, so the raw storage is used). */
  stats(out: RingStats): RingStats {
    return computeStats(this.data, this.filled, this.scratch, out);
  }
}

/** Deliberately sparse: the denser the list, the more often a load-bound frame rate would be mistaken for a display rate. */
const COMMON_REFRESH_RATES = [30, 60, 90, 120, 144, 165, 240];

/**
 * Snap a measured frame interval to a common display refresh rate. Returns 0 when the interval is not within
 * `tolerance` (relative) of any common rate — the caller then knows the value is not a vsync-locked rate.
 */
export function snapRefreshRate(intervalMs: number, tolerance = 0.05): number {
  if (!(intervalMs > 0)) return 0;
  const hz = 1000 / intervalMs;
  let best = 0;
  let bestErr = tolerance;
  for (let i = 0; i < COMMON_REFRESH_RATES.length; i++) {
    const r = COMMON_REFRESH_RATES[i] as number;
    const err = Math.abs(hz - r) / r;
    if (err <= bestErr) {
      bestErr = err;
      best = r;
    }
  }
  return best;
}
