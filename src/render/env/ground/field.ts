/**
 * Smooth scalar fields from the tile grid: the sim thinks in square metres, the picture must not. A TileField is
 * the binomially blurred, bilinearly sampled indicator of a tile class, so outlines become soft curves that stay
 * within a quarter of a metre of the collision edge. Build-time code.
 */
import { Tile } from '../../../sim/api';

export class TileField {
  private readonly v: Float32Array;

  constructor(
    tiles: Uint8Array,
    private readonly w: number,
    private readonly h: number,
    test: (t: number) => boolean,
    blur = 1,
    private readonly outside = test(Tile.Void) ? 1 : 0,
  ) {
    let a = new Float32Array(w * h);
    for (let i = 0; i < a.length; i++) a[i] = test(tiles[i] as number) ? 1 : 0;
    for (let pass = 0; pass < blur; pass++) {
      const b = new Float32Array(w * h);
      const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= w || y >= h ? this.outside : (a[y * w + x] as number));
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let s = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += at(x + dx, y + dy) * (dx === 0 ? 2 : 1) * (dy === 0 ? 2 : 1);
        b[y * w + x] = s / 16;
      }
      a = b;
    }
    this.v = a;
  }

  /** Value at a world position (metres). */
  at(x: number, y: number): number {
    const fx = x - 0.5;
    const fy = y - 0.5;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = fx - x0;
    const ty = fy - y0;
    const g = (ix: number, iy: number): number => (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h ? this.outside : (this.v[iy * this.w + ix] as number));
    const a = g(x0, y0) * (1 - tx) + g(x0 + 1, y0) * tx;
    const b = g(x0, y0 + 1) * (1 - tx) + g(x0 + 1, y0 + 1) * tx;
    return a * (1 - ty) + b * ty;
  }

  /** Gradient (points towards increasing values), not normalised. */
  grad(x: number, y: number): [number, number] {
    const e = 0.35;
    return [this.at(x + e, y) - this.at(x - e, y), this.at(x, y + e) - this.at(x, y - e)];
  }
}

export const isFloor = (t: number): boolean => t !== Tile.Wall && t !== Tile.Void && t !== Tile.Pit;
export const isMass = (t: number): boolean => t === Tile.Wall || t === Tile.Void;
