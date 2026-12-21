/** Seeded 2D value noise for organic outlines, ground patches and clumped vegetation (generation time only). */
export class Noise {
  constructor(private readonly seed: number) {}

  private lattice(x: number, y: number): number {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(this.seed | 0, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 2147483648 - 1;
  }

  /** Smooth noise in [-1, 1]; one lattice cell per unit. */
  at(x: number, y: number): number {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = this.lattice(xi, yi);
    const b = this.lattice(xi + 1, yi);
    const c = this.lattice(xi, yi + 1);
    const d = this.lattice(xi + 1, yi + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }

  /** Two octaves, still within [-1, 1]. */
  fbm(x: number, y: number): number {
    return this.at(x, y) * 0.68 + this.at(x * 2.3 + 11.7, y * 2.3 - 5.1) * 0.32;
  }
}
