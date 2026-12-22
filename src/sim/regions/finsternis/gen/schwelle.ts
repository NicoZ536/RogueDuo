/**
 * Theme fi_schwelle — no ground, only pieces of the corona over nothing. The islands are arcs and shards of rings,
 * tied together with strips of light.
 *   bahn    three arcs of the same ring around an empty middle, the great island inside the bend
 *   saat    shards strewn along a diagonal, each smaller than the one before
 *   waage   two equal islands and a beam between them, a way round on either side
 */
import { FRONT, PAVE, PIT, RIB, THIN, type Board } from './board';

const LIGHT = 3;
function span(s: Board, x0: number, y0: number, x1: number, y1: number, tile: number = RIB): void {
  s.stroke([{ x: x0, y: y0 }, { x: x1, y: y1 }], LIGHT, tile, { over: [PIT] });
}

export function bahn(s: Board): void {
  const { w, h, rng, c } = s;
  s.void();
  const cx = w * 0.5;
  const cy = h * 0.5;
  // outer ring in three pieces
  const rx = w * 0.39;
  const ry = h * 0.36;
  s.ring(cx, cy, rx, ry, 7, PAVE, { from: 0.35, arc: 1.55 });
  s.ring(cx, cy, rx, ry, 7, PAVE, { from: 2.45, arc: 1.5 });
  s.ring(cx, cy, rx, ry, 7, PAVE, { from: 4.5, arc: 1.5 });
  // the great island hangs inside the bend
  s.disc(cx + 1, cy + 0.5, 9.4, 6.4, PAVE, { rough: 1 });
  span(s, cx + 5, cy + 4, cx + rx * 0.72, cy + ry * 0.72);
  span(s, cx - 6, cy, cx - rx + 1, cy);
  span(s, cx + 3, cy - 4, cx + rx * 0.3, cy - ry);
  span(s, cx - rx * 0.24, cy + ry, cx - rx * 0.72, cy + ry * 0.7);
  span(s, cx - rx * 0.62, cy - ry * 0.76, cx - rx * 0.1, cy - ry);
  if (rng.chance(0.7)) span(s, cx + rx * 0.97, cy - ry * 0.3, cx + rx * 0.97, cy + ry * 0.4, THIN);
  s.start(cx + rx * 0.22, cy + ry + 0.5);
  s.area('entry', s.c.spawn.x, s.c.spawn.y, 3, 3);
  s.area('heart', cx + 1, cy, 8, 5);
  s.exitsAt({ one: 0.6, two: [0.24, 0.62], three: [0.24, 0.54, 0.8] }, (x) => s.northRow(x));
  c.landmark = { x: cx - rx + 0.5, y: cy };
  s.nook(cx + rx * 0.94, cy + ry * 0.42, 2);
  s.scene(cx - rx * 0.62, cy + ry * 0.76, 2);
  s.row(cx - 6.4, cy + 2.6, cx + 4.4, cy - 4.2);
  s.lamp([cx + 4, cy + 3.4], [cx + rx * 0.7, cy + ry * 0.76], [cx - rx + 2.6, cy + 3], [cx + rx * 0.44, cy - ry + 1.4]);
  s.pool([cx - 1, cy - 1.4], [cx - rx, cy + 1]);
  s.drain([cx + 3, cy], [cx + rx * 0.5, cy - ry * 0.9]);
}

export function saat(s: Board): void {
  const { w, h, rng, c } = s;
  s.void();
  s.disc(w * 0.22, h * 0.72, 7.4, 5.6, PAVE, { rough: 1.4 });
  s.disc(w * 0.5, h * 0.52, 10, 7, PAVE, { rough: 1.8 });
  s.disc(w * 0.79, h * 0.68, 6.4, 5, PAVE, { rough: 1.2 });
  s.disc(w * 0.76, h * 0.25, 6.6, 4.6, PAVE, { rough: 1.2 });
  s.disc(w * 0.26, h * 0.26, 6.4, 4.8, PAVE, { rough: 1.2 });
  span(s, w * 0.24, h * 0.7, w * 0.46, h * 0.58);
  span(s, w * 0.52, h * 0.54, w * 0.78, h * 0.68);
  span(s, w * 0.52, h * 0.5, w * 0.74, h * 0.28);
  span(s, w * 0.46, h * 0.5, w * 0.28, h * 0.28);
  span(s, w * 0.79, h * 0.68, w * 0.79, h * 0.26, rng.chance(0.6) ? THIN : RIB);
  span(s, w * 0.2, h * 0.7, w * 0.22, h * 0.28, rng.chance(0.6) ? THIN : RIB);
  s.start(w * 0.2, h * 0.75);
  s.area('entry', w * 0.2, h * 0.75, 4, 3);
  s.area('heart', w * 0.5, h * 0.5, 8, 5);
  s.exitsAt({ one: 0.77, two: [0.26, 0.77], three: [0.2, 0.32, 0.77] }, (x) => s.northRow(x));
  c.landmark = { x: w * 0.79, y: h * 0.7 };
  s.nook(w * 0.87, h * 0.7, 2);
  s.scene(w * 0.18, h * 0.24, 2);
  s.row(w * 0.42, h * 0.42, w * 0.42 + 8, h * 0.42 - 2.2);
  s.lamp([w * 0.5, h * 0.62], [w * 0.74, h * 0.2 + 2], [w * 0.28, h * 0.3], [w * 0.28, h * 0.66], [w * 0.74, h * 0.64]);
  s.pool([w * 0.54, h * 0.5], [w * 0.74, h * 0.7]);
  s.drain([w * 0.44, h * 0.5]);
}

export function waage(s: Board): void {
  const { w, h, rng, c } = s;
  s.void();
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.5) + 0.5;
  // the beam: a broad blade that carries the fight
  s.rect(cx - 9, cy - 6, cx + 9, cy + 6, PAVE, { cut: 4 });
  for (const k of [-1, 1]) {
    const px = cx + k * w * 0.35;
    s.disc(px, cy + k, 6, 5.6, PAVE, { rough: 0.6 });
    s.disc(px, cy + k, 1.6, 1.4, PIT);
    span(s, cx + k * 7, cy, px - k * 4, cy + k);
    span(s, px, cy + k - 3, cx + k * w * 0.2, 7, k > 0 && rng.chance(0.6) ? THIN : RIB);
    span(s, px, cy + k + 3, cx + k * 3, h - 6);
  }
  s.rect(cx - w * 0.28, 4, cx + w * 0.28, 9, PAVE, { cut: 3 });
  s.rect(cx - 5, h - 9, cx + 5, h - 3, PAVE, { cut: 2 });
  span(s, cx, cy - 5, cx, 8);
  span(s, cx, cy + 5, cx, h - 8);
  s.start(cx, h - 6);
  s.area('entry', cx, h - 6, 3.4, 3);
  s.area('heart', cx, cy, 8, 5);
  s.exitsAt({ one: 0.5, two: [0.34, 0.66], three: [0.3, 0.5, 0.7] }, () => 4);
  c.landmark = { x: cx + w * 0.2, y: 6.4 };
  s.nook(cx - w * 0.35 - 3.6, cy - 1, 1.8);
  s.scene(cx + w * 0.35 + 3.4, cy + 2, 1.8);
  s.row(cx - 1.9, cy + 4, cx - 1.9, cy - 5);
  s.lamp([cx + 6, cy + 3], [cx - w * 0.35 + 3, cy - 4], [cx + w * 0.35 - 3, cy + 5], [cx - w * 0.18, 6]);
  s.pool([cx + 3.6, cy - 1], [cx - 5.6, cy]);
  s.drain([cx + 1.4, cy + 1.6]);
  s.fix('fi_chain_anchor', cx - 8, cy - 2, FRONT, 0.8);
}
