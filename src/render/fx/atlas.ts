/**
 * The engraving plate of all effects: 64 hand-composed sprites in one 1024² data texture (see pen.ts for the channel
 * layout). Animated matter has several plates (flame, smoke, splash, wisp) that are flipped "on twos", which gives the
 * effects the jumpy life of drawn animation instead of a soft digital blur.
 */
import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, UnsignedByteType } from 'three';
import type { Texture } from 'three';
import { CELLS } from './cells';
import { Pen } from './pen';
import { drawMatter } from './plateMatter';
import { drawObjects } from './plateObjects';

export { Cell, CELLS } from './cells';

const CELL_PX = 128;

let shared: Texture | null = null;

/** The plate (built once per page). Without a DOM (unit tests, workers) a 1x1 stand-in is returned. */
export function fxAtlas(): Texture {
  if (shared) return shared;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = CELLS * CELL_PX;
    const g = canvas.getContext('2d');
    if (g) {
      g.fillStyle = '#000';
      g.fillRect(0, 0, canvas.width, canvas.height);
      const pen = new Pen(g, CELL_PX, CELLS);
      drawMatter(pen);
      drawObjects(pen);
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
