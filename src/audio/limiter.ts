/**
 * Rate limiting for event-driven sounds: 30 simultaneous hits must not stack into noise.
 *
 * Two mechanisms per request:
 *  - per id:    the same event id is not restarted within `perId` seconds
 *  - per group: a token bucket (`burst` sounds per `window` seconds) shared by all ids of a group (hits, deaths …)
 * Dropped requests are counted per group; the next accepted sound of the group is played slightly louder
 * (takeBoost) so a big simultaneous impact still feels bigger than a single hit.
 */
export interface LimitGroup {
  readonly perId: number;
  readonly burst: number;
  readonly window: number;
  tokens: number;
  last: number;
  dropped: number;
}

export function limitGroup(perId: number, burst: number, window: number): LimitGroup {
  return { perId, burst, window, tokens: burst, last: -1, dropped: 0 };
}

export class RateLimiter {
  private readonly lastById = new Map<string, number>();
  /** Total number of rejected requests (diagnostics). */
  rejected = 0;

  allow(id: string, g: LimitGroup, now: number): boolean {
    if (g.last < 0 || now < g.last) {
      g.tokens = g.burst;
    } else if (now > g.last) {
      const t = g.tokens + ((now - g.last) * g.burst) / g.window;
      g.tokens = t > g.burst ? g.burst : t;
    }
    g.last = now;
    const prev = this.lastById.get(id);
    if (prev !== undefined && now >= prev && now - prev < g.perId) {
      g.dropped++;
      this.rejected++;
      return false;
    }
    if (g.tokens < 1) {
      g.dropped++;
      this.rejected++;
      return false;
    }
    g.tokens -= 1;
    this.lastById.set(id, now);
    return true;
  }

  /** Volume factor (1..1.35) compensating for requests dropped since the last accepted sound of the group. */
  takeBoost(g: LimitGroup): number {
    const d = g.dropped;
    g.dropped = 0;
    if (d <= 0) return 1;
    const b = 1 + d * 0.07;
    return b > 1.35 ? 1.35 : b;
  }

  reset(): void {
    this.lastById.clear();
    this.rejected = 0;
  }
}
