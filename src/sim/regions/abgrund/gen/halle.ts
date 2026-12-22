/**
 * „Spiegelhalle“ (ab_spiegelhalle, E-f6): the only place with walls. A floor of polished plates over the void, laid out
 * exactly symmetrical — left is what right is. Plates fade, mirrors throw shots back, bells repeat what is done
 * beneath them.
 *   achse       a long hall with two rows of mirror niches, the axis is a strip of polished ice
 *   vierung     four wings around a crossing, mirrors in the corners
 *   kabinett    three chambers behind each other, open towards both sides
 */
import type { Point } from '../../../world/grid';
import { AbSite, F, ICE, PAVE, PIT, WALL, at } from './site';

/** Turn a rectangle of the hall into plates of `size` cells with a fixed seam between them; `share` of them can fade. */
export function plates(s: AbSite, x0: number, y0: number, cols: number, rows: number, size: number, share: number, keep: readonly Point[]): void {
  const cand: { x: number; y: number }[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const px = x0 + c * (size + 1);
      const py = y0 + r * (size + 1);
      let whole = true;
      for (let y = py; y < py + size; y++) for (let x = px; x < px + size; x++) {
        const t = s.get(x, y);
        if (t !== F && t !== PAVE) whole = false;
      }
      for (let y = py; y < py + size; y++) for (let x = px; x < px + size; x++) s.set(x, y, PAVE, [F]);
      if (!whole) continue;
      const mx = px + size / 2;
      const my = py + size / 2;
      if (keep.some((k) => Math.abs(k.x - mx) < size / 2 + 2 && Math.abs(k.y - my) < size / 2 + 2)) continue;
      cand.push({ x: mx, y: my });
    }
  }
  const want = Math.round(cols * rows * share);
  for (const p of s.rng.shuffle(cand).slice(0, want)) s.panels.push({ x: p.x, y: p.y, r: size / 2, h: size / 2 });
}
/** The void behind the walls does not show: a hall is closed. */
function closed(s: AbSite): void {
  s.each((_x, _y, t) => (t === PIT ? WALL : t));
  const { w, h, l } = s;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) l.tiles[y * w + x] = WALL;
}

export function achse(s: AbSite): void {
  const { w, h } = s;
  const cx = Math.floor(w / 2);
  s.rect(4, 4, w - 5, h - 5, F, { cut: 4 });
  // mirror niches along both long sides; every niche faces another one
  for (let k = 0; k < 4; k++) {
    const x = Math.round(7 + (k * (w - 15)) / 3);
    if (Math.abs(x - cx) < 3) continue;
    s.rect(x - 1, 2, x + 1, 4, F);
    s.rect(x - 1, h - 5, x + 1, h - 3, F);
    s.put('ab_mirror_broken', x + 0.5, h - 3.2, 0);
  }
  // piers that divide the hall into nave and aisles
  for (const u of [0.27, 0.73]) for (const v of [0.34, 0.66]) {
    const x = Math.round(w * u);
    const y = Math.round(h * v);
    s.rect(x - 1, y, x + 1, y, WALL);
    s.rect(x, y - 1, x, y + 1, WALL);
  }
  s.pieces.push({ kind: 'hall', x: w / 2, y: h / 2, r: h * 0.36 });
  s.c.spawn = at(cx, h - 5);
  const bell = [at(w * 0.27, h * 0.5), at(w * 0.73, h * 0.5)];
  plates(s, 6, 6, Math.floor((w - 11) / 5), Math.floor((h - 12) / 5), 4, 0.36, [s.c.spawn, ...bell, at(cx, 5)]);
  // the polished axis
  s.each((x, y, t) => ((t === PAVE || t === F) && Math.abs(x + 0.5 - w / 2) < 1.1 && y > h * 0.22 && y < h * 0.76 ? ICE : t));
  s.bells.push({ ...bell[s.rng.int(0, 1)], r: 4 });
  for (const [u, v, r] of [[0.4, 0.3, 0.8], [0.6, 0.3, -0.8], [0.4, 0.7, -0.8], [0.6, 0.7, 0.8], [0.14, 0.5, 0], [0.86, 0.5, 0]]) s.slabs.push({ x: w * u, y: h * v, rot: r });
  s.exitsAt({ one: 0.5, two: [0.32, 0.68], three: [0.22, 0.5, 0.78] }, (x) => s.northRow(x));
  closed(s);
  s.c.landmark = at(w / 2, h * 0.5);
  s.area('heart', w / 2, h * 0.5, 5, 4);
  for (const u of [0.15, 0.85]) for (const v of [0.25, 0.75]) s.area('glade', w * u, h * v, 3, 3);
  s.nook(6.5, h * 0.5, 2);
  s.nook(w - 6.5, h * 0.5, 2);
  s.c.scenes.push({ x: 7, y: h - 7, r: 2 }, { x: w - 7, y: h - 7, r: 2 });
}

export function vierung(s: AbSite): void {
  const { w, h } = s;
  const cx = w / 2;
  const cy = h / 2;
  // a cross whose corners are cut in: four wings, the crossing in the middle
  s.rect(3, cy - 5.5, w - 4, cy + 4.5, F, { cut: 2 });
  s.rect(cx - 8, 3, cx + 7, h - 4, F, { cut: 2 });
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    // chambers in the corners, each open to two wings
    s.rect(cx + sx * 12.5 - 3, cy + sy * 8.5 - 2, cx + sx * 12.5 + 2, cy + sy * 8.5 + 1, F, { cut: 1 });
    s.stroke([at(cx + sx * 12, cy + sy * 8), at(cx + sx * 12, cy + sy * 4)], 3, F);
    s.stroke([at(cx + sx * 12, cy + sy * 8.6), at(cx + sx * 6, cy + sy * 8.6)], 3, F);
    s.slabs.push({ x: cx + sx * 5.6, y: cy + sy * 3.6, rot: Math.atan2(sy * 3.6, sx * 5.6) });
    s.nook(cx + sx * 12.8, cy + sy * 8.8, 1.9);
  }
  s.slabs.push({ x: cx - 13, y: cy, rot: 0 }, { x: cx + 13, y: cy, rot: 0 });
  s.pieces.push({ kind: 'hall', x: cx, y: cy, r: 8 });
  s.c.spawn = at(cx, h - 5);
  const bell = at(cx, cy);
  plates(s, Math.round(cx - 7), 5, 3, Math.floor((h - 10) / 5), 4, 0.34, [s.c.spawn, bell, at(cx, 4)]);
  plates(s, 5, Math.round(cy - 4), Math.floor((cx - 12) / 5), 2, 4, 0.5, [bell]);
  plates(s, Math.round(cx + 9), Math.round(cy - 4), Math.floor((cx - 12) / 5), 2, 4, 0.5, [bell]);
  s.bells.push({ ...bell, r: 4.2 });
  // two strips of ice through the long wings
  s.each((x, y, t) => ((t === PAVE || t === F) && Math.abs(y + 0.5 - cy) < 1.1 && Math.abs(x + 0.5 - cx) > 9 && Math.abs(x + 0.5 - cx) < w * 0.38 ? ICE : t));
  s.exitsAt({ one: 0.5, two: [0.4, 0.6], three: [0.2, 0.5, 0.8] }, (x) => s.northRow(x));
  closed(s);
  s.c.landmark = at(cx, cy);
  s.area('heart', cx, cy, 5, 4);
  s.area('glade', cx - 14, cy, 3, 3);
  s.area('glade', cx + 14, cy, 3, 3);
  s.area('glade', cx, h * 0.24, 4, 3);
  s.c.scenes.push({ x: cx - 6, y: h - 7, r: 1.8 }, { x: cx + 6, y: h - 7, r: 1.8 });
}

export function kabinett(s: AbSite): void {
  const { w, h } = s;
  const cx = w / 2;
  // three chambers on a line, joined by wide passages; galleries run around behind the mirrors
  s.rect(3, 4, w - 4, h - 5, F, { cut: 5 });
  for (const v of [0.36, 0.66]) {
    const y = Math.round(h * v);
    for (const sx of [-1, 1]) {
      s.rect(cx + sx * 4.5, y, cx + sx * (w * 0.33), y + 1, WALL);
      s.slabs.push({ x: cx + sx * (w * 0.33 + 1.6), y: y + 1, rot: Math.PI / 2 });
    }
  }
  for (const sx of [-1, 1]) {
    s.rect(cx + sx * (w * 0.33), h * 0.36, cx + sx * (w * 0.33), h * 0.44, WALL);
    s.rect(cx + sx * (w * 0.33), h * 0.6, cx + sx * (w * 0.33), h * 0.66, WALL);
    s.slabs.push({ x: cx + sx * 5, y: h * 0.52, rot: sx * 0.6 });
    s.nook(cx + sx * (w * 0.41), h * 0.5, 1.8);
  }
  s.pieces.push({ kind: 'hall', x: cx, y: h * 0.5, r: 5 });
  s.c.spawn = at(cx, h - 5);
  const bells = [at(cx - 7, h * 0.22), at(cx + 7, h * 0.8)];
  plates(s, 5, 5, Math.floor((w - 9) / 5), Math.floor((h - 9) / 5), 4, 0.36, [s.c.spawn, ...bells, at(cx, 4)]);
  s.bells.push({ ...bells[s.rng.int(0, 1)], r: 3.8 });
  s.each((x, y, t) => ((t === PAVE || t === F) && Math.abs(x + 0.5 - cx) < 1.1 && ((y > h * 0.3 && y < h * 0.44) || (y > h * 0.6 && y < h * 0.74)) ? ICE : t));
  s.exitsAt({ one: 0.5, two: [0.3, 0.7], three: [0.22, 0.5, 0.78] }, (x) => s.northRow(x));
  closed(s);
  s.c.landmark = at(cx, h * 0.52);
  s.area('heart', cx, h * 0.5, 5, 3);
  s.area('glade', cx - 8, h * 0.2, 4, 3);
  s.area('glade', cx + 8, h * 0.2, 4, 3);
  s.area('glade', cx - 9, h * 0.8, 4, 3);
  s.c.scenes.push({ x: w * 0.12, y: h * 0.3, r: 1.8 }, { x: w * 0.88, y: h * 0.3, r: 1.8 });
}
