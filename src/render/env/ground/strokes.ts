/**
 * Drawing hand of the "Kupferstich" ground: burin strokes, washes, cut stones, leaves — 2D canvas helpers shared by
 * the painter (inkGround.ts) and the paving module. Build-time code, deterministic through the passed RNG.
 */
export type Canvas2D = HTMLCanvasElement | OffscreenCanvas;
export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export function createCanvas(w: number, h: number): Canvas2D | null {
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  return null;
}

/** Small deterministic generator (mulberry32). */
export class Rand {
  private s: number;
  constructor(seed: number) {
    this.s = (seed >>> 0) || 1;
  }
  n(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  r(a: number, b: number): number {
    return a + (b - a) * this.n();
  }
  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.n() * arr.length)] as T;
  }
}

/** Ink stroke through points (px) with a width tapering from w0 to w1. */
export function stroke(ctx: Ctx, pts: readonly number[], w0: number, w1: number, color: string, alpha = 1): void {
  const n = pts.length / 2;
  if (n < 2) return;
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < n - 1; i++) {
    const t = i / (n - 1);
    ctx.lineWidth = Math.max(0.35, w0 + (w1 - w0) * t);
    ctx.beginPath();
    ctx.moveTo(pts[i * 2] as number, pts[i * 2 + 1] as number);
    ctx.lineTo(pts[i * 2 + 2] as number, pts[i * 2 + 3] as number);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Filled brush stroke: thick in the middle, pointed at both ends (a single burin cut / blade of grass). */
export function cut(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, bend: number, w: number, color: string, alpha = 1): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l;
  const ny = dx / l;
  const mx = (x0 + x1) / 2 + nx * bend;
  const my = (y0 + y1) / 2 + ny * bend;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(mx + nx * w, my + ny * w, x1, y1);
  ctx.quadraticCurveTo(mx - nx * w, my - ny * w, x0, y0);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** Points of a wandering line from (x, y) in direction `a` (px). */
export function wander(rng: Rand, x: number, y: number, a: number, len: number, steps: number, wobble: number): number[] {
  const pts: number[] = [x, y];
  const seg = len / steps;
  for (let i = 0; i < steps; i++) {
    a += rng.r(-wobble, wobble);
    x += Math.cos(a) * seg;
    y += Math.sin(a) * seg;
    pts.push(x, y);
  }
  return pts;
}

/** Soft radial wash. */
export function blob(ctx: Ctx, x: number, y: number, r: number, color: string, alpha: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}

export function leaf(ctx: Ctx, x: number, y: number, len: number, rot: number, color: string, ink: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(-len / 2, 0);
  ctx.quadraticCurveTo(0, -len * 0.42, len / 2, 0);
  ctx.quadraticCurveTo(0, len * 0.42, -len / 2, 0);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = Math.max(0.6, len * 0.07);
  ctx.strokeStyle = ink;
  ctx.globalAlpha = 0.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-len / 2, 0);
  ctx.lineTo(len / 2, 0);
  ctx.globalAlpha = 0.4;
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
}

/** Path of a polygon (flat xy list, px) whose corners are rounded by `cutLen` px. */
export function roundedPath(ctx: Ctx, p: readonly number[], cutLen: number): void {
  const n = p.length / 2;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const ax = p[((i + n - 1) % n) * 2] as number;
    const ay = p[((i + n - 1) % n) * 2 + 1] as number;
    const bx = p[i * 2] as number;
    const by = p[i * 2 + 1] as number;
    const cx = p[((i + 1) % n) * 2] as number;
    const cy = p[((i + 1) % n) * 2 + 1] as number;
    const la = Math.hypot(ax - bx, ay - by) || 1;
    const lc = Math.hypot(cx - bx, cy - by) || 1;
    const ka = Math.min(0.45, cutLen / la);
    const kc = Math.min(0.45, cutLen / lc);
    const x0 = bx + (ax - bx) * ka;
    const y0 = by + (ay - by) * ka;
    if (i === 0) ctx.moveTo(x0, y0);
    else ctx.lineTo(x0, y0);
    ctx.quadraticCurveTo(bx, by, bx + (cx - bx) * kc, by + (cy - by) * kc);
  }
  ctx.closePath();
}
