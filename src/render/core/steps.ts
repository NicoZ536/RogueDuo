/**
 * Resumable work: long build jobs (painting a room's ground, planting, packing geometry, GPU uploads) are written as
 * generators that `yield` between small pieces, and a StepRunner spreads them over animation frames so that no frame
 * loses more than a few milliseconds. The same generator can be drained in one go where nobody watches (unit tests,
 * tools), so there is exactly one implementation of every job.
 */

/**
 * A job in pieces. `yield` = "a good place to stop"; keep the work between two yields well under a millisecond.
 * `yield 'wait'` = nothing to do before something else (a worker) answers: the rest of the frame is given back.
 */
export type Steps<T = void> = Generator<void | 'wait', T, void>;

/** Run a job to its end right now (jobs that wait for a worker cannot be drained). */
export function drainSteps<T>(job: Steps<T>): T {
  for (;;) {
    const r = job.next();
    if (r.done) return r.value;
  }
}

/** Rejection reason of jobs that were cancelled (superseded room, disposed renderer). */
export class StepsCancelled extends Error {
  constructor() {
    super('cancelled');
    this.name = 'StepsCancelled';
  }
}

export interface StepRunnerOptions {
  /** Main thread time per frame in ms (default 6). */
  budgetMs?: number;
  now?: () => number;
  /** Calls back once, in the next frame. */
  schedule?: (cb: () => void) => void;
}

/** Next animation frame, or a timer when the page is hidden and gets no frames. */
function nextFrame(cb: () => void): void {
  if (typeof requestAnimationFrame !== 'function') {
    setTimeout(cb, 0);
    return;
  }
  let done = false;
  let raf = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const fire = (): void => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    cancelAnimationFrame(raf);
    cb();
  };
  raf = requestAnimationFrame(fire);
  timer = setTimeout(fire, 120);
}

interface Job {
  steps: Steps<unknown>;
  resolve(v: unknown): void;
  reject(e: unknown): void;
}

/** Works through a queue of jobs, one slice per frame. */
export class StepRunner {
  /** Longest slice so far in ms (tooling). */
  longestSlice = 0;
  slices = 0;
  private readonly budget: number;
  private readonly now: () => number;
  private readonly schedule: (cb: () => void) => void;
  private readonly queue: Job[] = [];
  private scheduled = false;
  private cancelled = false;
  private failure: unknown = null;
  private waiters: { resolve(): void; reject(e: unknown): void }[] = [];

  constructor(o: StepRunnerOptions = {}) {
    // a slice ends once ~70 % of the budget is spent, so the piece that crosses the line still fits
    this.budget = (o.budgetMs ?? 6) * 0.7;
    this.now = o.now ?? (() => performance.now());
    this.schedule = o.schedule ?? nextFrame;
  }

  get busy(): boolean {
    return this.queue.length > 0;
  }

  /** Queue a job. The promise settles with its result, its error, or StepsCancelled. */
  run<T>(steps: Steps<T>): Promise<T> {
    if (this.cancelled) return Promise.reject(new StepsCancelled());
    return new Promise<T>((resolve, reject) => {
      this.queue.push({ steps, resolve: resolve as (v: unknown) => void, reject });
      this.wake();
    });
  }

  /** Resolves when the queue is empty; rejects with the first job error since the last call. */
  idle(): Promise<void> {
    if (this.cancelled) return Promise.reject(new StepsCancelled());
    if (this.failure !== null) {
      const e = this.failure;
      this.failure = null;
      return Promise.reject(e);
    }
    if (this.queue.length === 0) return Promise.resolve();
    return new Promise((resolve, reject) => this.waiters.push({ resolve, reject }));
  }

  /** Stop everything; generators run their `finally` blocks, later jobs are refused. */
  cancel(): void {
    if (this.cancelled) return;
    this.cancelled = true;
    const jobs = this.queue.splice(0);
    for (const j of jobs) {
      try {
        j.steps.return(undefined);
      } catch {
        /* a failing clean-up must not keep the others from running */
      }
      j.reject(new StepsCancelled());
    }
    this.settle(new StepsCancelled());
  }

  private wake(): void {
    if (this.scheduled) return;
    this.scheduled = true;
    this.schedule(() => {
      this.scheduled = false;
      this.slice();
    });
  }

  private slice(): void {
    if (this.cancelled || this.queue.length === 0) return;
    const start = this.now();
    let spent = 0;
    while (this.queue.length > 0 && spent < this.budget) {
      const job = this.queue[0] as Job;
      try {
        const r = job.steps.next();
        if (r.done) {
          this.queue.shift();
          job.resolve(r.value);
        } else if (r.value === 'wait') {
          spent = this.now() - start;
          break;
        }
      } catch (e) {
        this.queue.shift();
        if (this.failure === null) this.failure = e;
        job.reject(e);
      }
      if (this.cancelled) return;
      spent = this.now() - start;
    }
    this.slices++;
    if (spent > this.longestSlice) this.longestSlice = spent;
    if (this.queue.length > 0) this.wake();
    else {
      const e = this.waiters.length > 0 ? this.failure : null;
      if (e !== null) this.failure = null;
      this.settle(e);
    }
  }

  private settle(error: unknown): void {
    const w = this.waiters;
    this.waiters = [];
    for (const x of w) {
      if (error !== null) x.reject(error);
      else x.resolve();
    }
  }
}
