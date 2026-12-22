/** Telegraph geometry shared by the test bots (no side effects). */
import type { TelegraphShape } from '../../../../src/sim/api';

/** Is the point (with padding) inside the telegraph shape anchored at (ox, oy)? */
export function shapeContains(shape: TelegraphShape, ox: number, oy: number, dir: number, px: number, py: number, pad: number): boolean {
  const dx = px - ox;
  const dy = py - oy;
  const d = Math.sqrt(dx * dx + dy * dy);
  switch (shape.k) {
    case 'circle':
      return d <= shape.r + pad;
    case 'ring':
      return d <= shape.r + pad && d >= shape.inner - pad;
    case 'cone': {
      if (d > shape.r + pad) return false;
      if (d < pad + 0.05) return true;
      let rel = Math.atan2(dy, dx) - dir;
      rel = Math.abs(((rel + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      return rel <= shape.half + Math.asin(Math.min(1, pad / d));
    }
    case 'rect': {
      const c = Math.cos(dir);
      const s = Math.sin(dir);
      const along = dx * c + dy * s;
      const lat = -dx * s + dy * c;
      return along >= -pad && along <= shape.len + pad && Math.abs(lat) <= shape.width / 2 + pad;
    }
  }
  return false;
}
