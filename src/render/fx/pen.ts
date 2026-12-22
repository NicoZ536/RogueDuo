/**
 * A tiny burin: helpers that draw engraved sprites into the cells of a 2D canvas. Cell space is x, y in -1..1 with
 * +y = forward / up. The canvas is a DATA texture, not a picture:
 *   red = coverage · green = ink line · blue = tone of the fill (0 shade … 1 white-hot)
 * so one drawing serves every element colour. Build-time only (allocations are fine).
 */
export type Pt = readonly [number, number];

/** Deterministic noise in 0..1. */
export function rnd(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

const tone = (t: number): string => `rgb(255,0,${Math.round(Math.max(0, Math.min(1, t)) * 255)})`;
const INK = 'rgb(255,255,0)';

export class Pen {
  constructor(
    readonly g: CanvasRenderingContext2D,
    readonly cell: number,
    readonly cols: number,
  ) {}

  /** Draw into cell `index`; the callback works in cell space. */
  at(index: number, draw: () => void, inset = 0.94): void {
    const { g, cell, cols } = this;
    const cx = ((index % cols) + 0.5) * cell;
    const cy = (Math.floor(index / cols) + 0.5) * cell;
    g.save();
    g.beginPath();
    g.rect(cx - cell / 2 + 1, cy - cell / 2 + 1, cell - 2, cell - 2);
    g.clip();
    g.translate(cx, cy);
    g.scale((cell / 2) * inset, (-cell / 2) * inset);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    draw();
    g.restore();
  }

  /** Closed or open smooth curve through points (Catmull-Rom). */
  curve(pts: readonly Pt[], closed: boolean, sharp?: readonly number[]): void {
    const g = this.g;
    const n = pts.length;
    const p = (i: number): Pt => (closed ? (pts[((i % n) + n) % n] as Pt) : (pts[Math.max(0, Math.min(n - 1, i))] as Pt));
    g.beginPath();
    g.moveTo(p(0)[0], p(0)[1]);
    const k = 1 / 6;
    const isSharp = (i: number): boolean => sharp !== undefined && sharp.includes(((i % n) + n) % n);
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = p(i - 1);
      const b = p(i);
      const c = p(i + 1);
      const d = p(i + 2);
      const kb = isSharp(i) ? 0 : k;
      const kc = isSharp(i + 1) ? 0 : k;
      g.bezierCurveTo(b[0] + (c[0] - a[0]) * kb, b[1] + (c[1] - a[1]) * kb, c[0] - (d[0] - b[0]) * kc, c[1] - (d[1] - b[1]) * kc, c[0], c[1]);
    }
    if (closed) g.closePath();
  }

  poly(pts: readonly Pt[], closed = true): void {
    const g = this.g;
    g.beginPath();
    pts.forEach((p, i) => (i === 0 ? g.moveTo(p[0], p[1]) : g.lineTo(p[0], p[1])));
    if (closed) g.closePath();
  }

  fill(t: number): void {
    this.g.fillStyle = tone(t);
    this.g.fill();
  }
  /** Fill with the current fillStyle ('#000' erases). */
  fillRaw(): void {
    this.g.fill();
  }
  fillInk(): void {
    this.g.fillStyle = INK;
    this.g.fill();
  }
  stroke(w: number): void {
    this.g.strokeStyle = INK;
    this.g.lineWidth = w;
    this.g.stroke();
  }
  strokeTone(t: number, w: number): void {
    this.g.strokeStyle = tone(t);
    this.g.lineWidth = w;
    this.g.stroke();
  }

  /** One engraved line: swells in the middle and runs out into points. */
  cut(pts: readonly Pt[], w: number, t = -1): void {
    const g = this.g;
    const n = 14;
    const m = pts.length - 1;
    const at = (u: number): Pt => {
      const f = Math.min(m - 1e-4, u * m);
      const i = Math.floor(f);
      const k = f - i;
      const a = pts[Math.max(0, i - 1)] as Pt;
      const b = pts[i] as Pt;
      const c = pts[Math.min(m, i + 1)] as Pt;
      const d = pts[Math.min(m, i + 2)] as Pt;
      const h = (q: 0 | 1): number => 0.5 * (2 * b[q] + (c[q] - a[q]) * k + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * k * k + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * k * k * k);
      return [h(0), h(1)];
    };
    const left: Pt[] = [];
    const right: Pt[] = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const p = at(u);
      const q = at(Math.min(1, u + 0.02));
      const o = at(Math.max(0, u - 0.02));
      let dx = q[0] - o[0];
      let dy = q[1] - o[1];
      const l = Math.hypot(dx, dy) || 1;
      dx /= l;
      dy /= l;
      const h = w * 0.5 * Math.pow(Math.sin(Math.PI * Math.min(0.98, Math.max(0.02, u))), 0.7);
      left.push([p[0] - dy * h, p[1] + dx * h]);
      right.push([p[0] + dy * h, p[1] - dx * h]);
    }
    this.poly([...left, ...right.reverse()]);
    g.fillStyle = t < 0 ? INK : tone(t);
    g.fill();
  }

  /** Parallel hatching clipped to the current shape drawn by `shape`. `pick` limits it to a half plane. */
  hatch(shape: () => void, angle: number, gap: number, w: number, from = -1.4, to = 1.4, len = 1.4): void {
    const g = this.g;
    g.save();
    shape();
    g.clip();
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    for (let d = from; d <= to; d += gap) {
      const wob = (rnd(d * 91.7) - 0.5) * gap * 0.35;
      const x = -s * (d + wob);
      const y = c * (d + wob);
      const a = len * (0.75 + 0.25 * rnd(d * 13.1));
      this.cut([[x - c * a, y - s * a], [x, y], [x + c * a, y + s * a]], w * (0.8 + 0.4 * rnd(d * 7.7)));
    }
    g.restore();
  }

  disc(x: number, y: number, r: number): void {
    this.g.beginPath();
    this.g.arc(x, y, r, 0, Math.PI * 2);
  }
}
