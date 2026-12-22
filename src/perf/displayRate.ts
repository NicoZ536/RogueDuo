/**
 * Learns the refresh rate of the display from the intervals between animation frames. Pure, allocation-free.
 *
 * Two kinds of evidence:
 *   idle    nothing heavy runs (menus): the browser delivers every refresh, so the measured rate IS the display rate
 *   loaded  a game is drawn: a device that is too slow locks to 60, 40 or 30 fps on a faster display just as steadily,
 *           so the measured rate only proves that the display is AT LEAST that fast
 *
 * `hz` is therefore only set by idle frames, by the benchmark or once quality reductions proved useless (`accept`);
 * loaded frames can raise a known rate but never establish one. Rates below MIN_DISPLAY_HZ are never taken for a
 * display: 30 fps is what an overloaded device or a power saving mode looks like.
 */
import { snapRefreshRate } from './ring';

export const MIN_DISPLAY_HZ = 55;

const WINDOW = 60;
const EVALUATE_EVERY = 30;
/** Share of the window that has to run at the same short interval. */
const IDLE_SHARE = 0.6;
const LOADED_SHARE = 0.9;
/** The shortest intervals of the window (this quantile) are the candidate for one refresh. */
const ANCHOR = 0.05;
/** Safari rounds time stamps to 1 ms: 120 Hz arrives as a mix of 8 and 9 ms. */
const JITTER_MS = 1.1;

export class DisplayRate {
  /** Refresh rate of the display in Hz, 0 = not known yet. */
  hz = 0;
  /** Highest steady rate seen, whatever the load was (0 = none yet): the display is at least this fast. */
  seenHz = 0;

  private readonly data = new Float32Array(WINDOW);
  private readonly sorted = new Float32Array(WINDOW);
  private filled = 0;
  private cursor = 0;
  private fresh = 0;
  private idle = false;

  /** One interval between two animation frames in ms. */
  observe(ms: number, idle: boolean): void {
    if (idle !== this.idle) {
      // never judge a window that mixes menu and game
      this.idle = idle;
      this.clear();
    }
    if (!(ms > 0) || ms > 250) return;
    this.data[this.cursor] = ms;
    this.cursor = (this.cursor + 1) % WINDOW;
    if (this.filled < WINDOW) this.filled++;
    if (++this.fresh < EVALUATE_EVERY || this.filled < WINDOW) return;
    this.fresh = 0;
    const hz = this.measure(idle ? IDLE_SHARE : LOADED_SHARE);
    if (hz < MIN_DISPLAY_HZ) return;
    if (hz > this.seenHz) this.seenHz = hz;
    if (hz > this.hz && (idle || this.hz > 0)) this.hz = hz;
  }

  /** A rate established by other means (benchmark, reductions without effect). Too low rates are ignored. */
  accept(hz: number): void {
    if (hz < MIN_DISPLAY_HZ) return;
    if (hz > this.seenHz) this.seenHz = hz;
    if (this.seenHz > this.hz) this.hz = this.seenHz;
  }

  /** Forget the running window (pause, new session); what was learned stays. */
  clear(): void {
    this.filled = 0;
    this.cursor = 0;
    this.fresh = 0;
  }

  private measure(share: number): number {
    const s = this.sorted;
    s.set(this.data);
    s.sort();
    const limit = (s[Math.floor(WINDOW * ANCHOR)] as number) + JITTER_MS;
    let sum = 0;
    let count = 0;
    while (count < WINDOW && (s[count] as number) <= limit) sum += s[count++] as number;
    return count >= WINDOW * share ? snapRefreshRate(sum / count) : 0;
  }
}
