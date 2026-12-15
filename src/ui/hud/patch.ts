/**
 * Compare-and-patch cells for the HUD. Each cell remembers the last value it wrote and touches the DOM only
 * when the value really changed, so a frame in which nothing changed performs zero DOM writes. All cells are
 * created once at mount; the per-frame path allocates nothing.
 */
import { fmtInt } from '../core/format';

/** Number of DOM writes performed through cells since start (tests assert that idle frames add none). */
export const domStats = { writes: 0 };

export class TextCell {
  private v: string | null = null;
  constructor(readonly el: Element) {}
  set(text: string): void {
    if (text === this.v) return;
    this.v = text;
    this.el.textContent = text;
    domStats.writes++;
  }
}

/** Integer text; the number is compared first so no string is built when it did not change. */
export class IntCell {
  private v = NaN;
  constructor(
    readonly el: Element,
    private readonly fmt: (n: number) => string = fmtInt,
  ) {}
  set(n: number): void {
    if (n === this.v) return;
    this.v = n;
    this.el.textContent = this.fmt(n);
    domStats.writes++;
  }
}

export class ClassCell {
  private v: boolean | null = null;
  constructor(
    readonly el: Element,
    private readonly cls: string,
  ) {}
  set(on: boolean): void {
    if (on === this.v) return;
    this.v = on;
    this.el.classList.toggle(this.cls, on);
    domStats.writes++;
  }
  get value(): boolean {
    return this.v === true;
  }
}

/** `hidden` attribute. */
export class ShowCell {
  private v: boolean | null = null;
  constructor(readonly el: HTMLElement) {}
  set(visible: boolean): void {
    if (visible === this.v) return;
    this.v = visible;
    this.el.hidden = !visible;
    domStats.writes++;
  }
  get visible(): boolean {
    return this.v === true;
  }
}

/** data-* / plain attribute with a string value. */
export class AttrCell {
  private v: string | null = null;
  constructor(
    readonly el: Element,
    private readonly name: string,
  ) {}
  set(value: string): void {
    if (value === this.v) return;
    this.v = value;
    this.el.setAttribute(this.name, value);
    domStats.writes++;
  }
}

/** Numeric CSS custom property, quantised to `steps` per unit (default 1/200) to avoid sub-visible writes. */
export class VarCell {
  private q = NaN;
  constructor(
    readonly el: HTMLElement,
    private readonly name: string,
    private readonly steps = 200,
  ) {}
  set(value: number): void {
    const q = Math.round(value * this.steps);
    if (q === this.q) return;
    this.q = q;
    this.el.style.setProperty(this.name, String(q / this.steps));
    domStats.writes++;
  }
}

/** CSS custom property with a string value (colours). */
export class StyleVarCell {
  private v: string | null = null;
  constructor(
    readonly el: HTMLElement,
    private readonly name: string,
  ) {}
  set(value: string): void {
    if (value === this.v) return;
    this.v = value;
    this.el.style.setProperty(this.name, value);
    domStats.writes++;
  }
}

/** Horizontal bar fill via transform: scaleX (compositor only, no layout). Quantised to 1/400. */
export class BarCell {
  private q = NaN;
  constructor(readonly el: HTMLElement) {}
  set(fraction: number): void {
    const f = fraction < 0 ? 0 : fraction > 1 ? 1 : fraction;
    const q = Math.round(f * 400);
    if (q === this.q) return;
    this.q = q;
    this.el.style.transform = `scaleX(${q / 400})`;
    domStats.writes++;
  }
}

/** Absolute position via transform: translate3d, quantised to half pixels. Optional rotation in radians. */
export class PosCell {
  private qx = NaN;
  private qy = NaN;
  private qr = NaN;
  constructor(readonly el: HTMLElement) {}
  set(x: number, y: number, rot = 0): void {
    const qx = Math.round(x * 2);
    const qy = Math.round(y * 2);
    const qr = Math.round(rot * 100);
    if (qx === this.qx && qy === this.qy && qr === this.qr) return;
    this.qx = qx;
    this.qy = qy;
    this.qr = qr;
    this.el.style.transform = qr === 0 ? `translate3d(${qx / 2}px,${qy / 2}px,0)` : `translate3d(${qx / 2}px,${qy / 2}px,0) rotate(${qr / 100}rad)`;
    domStats.writes++;
  }
}
