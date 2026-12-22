/**
 * The engraving plate of all effects: 81 hand-composed sprites in one 1024 x 1408 data texture (see pen.ts for the channel
 * layout). Animated matter has several plates (flame, smoke, splash, wisp) that are flipped "on twos", which gives the
 * effects the jumpy life of drawn animation instead of a soft digital blur.
 */
import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, UnsignedByteType } from 'three';
import type { Texture } from 'three';
import { CELLS, ROWS } from './cells';
import { Pen } from './pen';
import { drawMatter } from './plateMatter';
import { drawObjects } from './plateObjects';
import { drawSigns } from './plateSigns';

export { Cell, CELLS, ROWS } from './cells';

const CELL_PX = 128;

let shared: Texture | null = null;

/** The plate (built once per page). Without a DOM (unit tests, workers) a 1x1 stand-in is returned. */
export function fxAtlas(): Texture {
  if (shared) return shared;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = CELLS * CELL_PX;
    canvas.height = ROWS * CELL_PX;
    const g = canvas.getContext('2d');
    if (g) {
      g.fillStyle = '#000';
      g.fillRect(0, 0, canvas.width, canvas.height);
      const pen = new Pen(g, CELL_PX, CELLS);
      drawMatter(pen);
      drawObjects(pen);
      drawSigns(pen);
      const tex = new CanvasTexture(canvas);
      tex.generateMipmaps = true;
      tex.minFilter = LinearMipmapLinearFilter;
      tex.magFilter = LinearFilter;
      tex.flipY = false;
      tex.anisotropy = 2;
      tex.name = 'rde.fxAtlas';
      shared = tex;
      return tex;
    }
  }
  const tex = new DataTexture(new Uint8Array([255, 0, 160, 255]), 1, 1, RGBAFormat, UnsignedByteType);
  tex.needsUpdate = true;
  shared = tex;
  return tex;
}
