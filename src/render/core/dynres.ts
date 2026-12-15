/**
 * Frame-time driven dynamic resolution controller. Pure logic (unit tested).
 *
 * Behaviour: an exponential moving average of the frame time is compared with the target. Sustained overload
 * lowers the scale proportionally (fast), sustained headroom raises it in small steps (slow). After a drop the
 * scale that failed becomes a temporary ceiling so the controller does not oscillate ("probe" cool-down).
 * The scale is quantised so the viewport does not shimmer between nearly identical sizes.
 */
export class DynamicResolution {
  enabled = false;
  private targetMs = 1000 / 60;
  private min = 0.5;
  private max = 1;
  private scale = 1;
  private ema = 0;
  private overT = 0;
  private underT = 0;
  private ceiling = Infinity;
  private ceilingT = 0;
  private sinceChange = 0;

  static readonly STEP = 0.05;

  configure(min: number, max: number): void {
    this.min = Math.min(min, max);
    this.max = max;
    if (!this.enabled) this.scale = max;
    else this.scale = Math.min(this.max, Math.max(this.min, this.scale));
    this.ceiling = Infinity;
  }

  setEnabled(enabled: boolean, targetFps: number): void {
    this.enabled = enabled;
    this.targetMs = 1000 / Math.max(15, Math.min(240, targetFps || 60));
    this.ema = 0;
    this.overT = 0;
    this.underT = 0;
    this.ceiling = Infinity;
    if (!enabled) this.scale = this.max;
  }

  get value(): number {
    return this.scale;
  }

  /** Feed one frame; returns the (possibly changed) scale. `frameMs` is the real frame interval. */
  update(frameMs: number, dt: number): number {
    if (!this.enabled) return (this.scale = this.max);
    if (!(frameMs > 0) || frameMs > 250) return this.scale; // tab switch / hitch: ignore
    this.ema = this.ema === 0 ? frameMs : this.ema + (frameMs - this.ema) * 0.1;
    this.sinceChange += dt;
    if (this.ceilingT > 0) {
      this.ceilingT -= dt;
      if (this.ceilingT <= 0) this.ceiling = Infinity;
    }
    const ratio = this.ema / this.targetMs;
    if (ratio > 1.12) {
      this.overT += dt;
      this.underT = 0;
    } else if (ratio < 1.04) {
      this.underT += dt;
      this.overT = 0;
    } else {
      this.overT = 0;
      this.underT = 0;
    }

    if (this.overT > 0.35 && this.sinceChange > 0.35 && this.scale > this.min) {
      // pixel cost ~ scale²: aim a little below the break-even point
      const wanted = this.scale * Math.sqrt(1 / ratio) * 0.97;
      const next = quantize(Math.max(this.min, Math.min(this.scale - DynamicResolution.STEP, wanted)));
      this.ceiling = this.scale - DynamicResolution.STEP * 0.5;
      this.ceilingT = 8;
      this.apply(Math.max(this.min, next));
    } else if (this.underT > 2 && this.sinceChange > 2 && this.scale < this.max) {
      const next = Math.min(this.max, quantize(this.scale + DynamicResolution.STEP));
      if (next <= this.ceiling) this.apply(next);
      else this.underT = 0;
    }
    return this.scale;
  }

  private apply(next: number): void {
    if (next === this.scale) return;
    this.scale = next;
    this.sinceChange = 0;
    this.overT = 0;
    this.underT = 0;
    // the measured average belongs to the old resolution
    this.ema = 0;
  }
}

function quantize(v: number): number {
  return Math.round(v / DynamicResolution.STEP) * DynamicResolution.STEP;
}
