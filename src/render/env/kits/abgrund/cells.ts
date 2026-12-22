/**
 * One small tileable map of broken plates, shared by everything the void layer draws: crystal columns, cracks, debris.
 * r = distance to the nearest fracture (in cells), g and b = random numbers of the plate, a = direction in which the
 * nearest fracture lies (turns), i.e. the facet a point belongs to. Computed once; a texture instead of a loop per pixel.
 */
import { DataTexture, LinearFilter, RGBAFormat, RepeatWrapping, UnsignedByteType } from 'three';
import { Rand } from '../../ground/strokes';

/** Plates per side and metres they span. */
export const CELLS = 8;
export const PERIOD = 14;
const N = 192;
let map: DataTexture | null = null;
let users = 0;

export function cellData(): Uint8Array {
  const rnd = new Rand(4711);
  const pt = Array.from({ length: CELLS * CELLS }, () => [0.5 + rnd.r(-0.36, 0.36), 0.5 + rnd.r(-0.36, 0.36), rnd.n(), rnd.n()] as const);
  const out = new Uint8Array(N * N * 4);
  const px = new Float32Array(25);
  const py = new Float32Array(25);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = ((i + 0.5) / N) * CELLS;
    const y = ((j + 0.5) / N) * CELLS;
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    let best = 0;
    let d0 = 1e9;
    for (let k = 0; k < 25; k++) {
      const gx = cx + (k % 5) - 2;
      const gy = cy + Math.floor(k / 5) - 2;
      const p = pt[((gy + CELLS * 2) % CELLS) * CELLS + ((gx + CELLS * 2) % CELLS)] as readonly [number, number, number, number];
      px[k] = gx + p[0];
      py[k] = gy + p[1];
      const d = Math.hypot((px[k] as number) - x, (py[k] as number) - y);
      if (d < d0) {
        d0 = d;
        best = k;
      }
    }
    const bx = px[best] as number;
    const by = py[best] as number;
    let edge = 9;
    let turn = 0;
    for (let k = 0; k < 25; k++) {
      if (k === best) continue;
      const nx = (px[k] as number) - bx;
      const ny = (py[k] as number) - by;
      const l = Math.hypot(nx, ny);
      const d = (((px[k] as number) + bx) / 2 - x) * (nx / l) + (((py[k] as number) + by) / 2 - y) * (ny / l);
      if (d < edge) {
        edge = d;
        turn = Math.atan2(ny, nx) / (Math.PI * 2);
      }
    }
    const id = pt[((Math.floor(by) + CELLS * 2) % CELLS) * CELLS + ((Math.floor(bx) + CELLS * 2) % CELLS)] as readonly [number, number, number, number];
    const o = (j * N + i) * 4;
    out[o] = Math.min(255, Math.max(0, edge) * 255);
    out[o + 1] = id[2] * 255;
    out[o + 2] = id[3] * 255;
    out[o + 3] = (turn - Math.floor(turn)) * 255;
  }
  return out;
}

export function acquireCells(): DataTexture {
  users++;
  if (map) return map;
  map = new DataTexture(cellData(), N, N, RGBAFormat, UnsignedByteType);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = LinearFilter;
  // no mipmaps: the march reads it at points that jump between neighbouring pixels
  map.minFilter = LinearFilter;
  map.name = 'ab.cells';
  map.needsUpdate = true;
  return map;
}
export function releaseCells(): void {
  if (--users > 0) return;
  users = 0;
  map?.dispose();
  map = null;
}
