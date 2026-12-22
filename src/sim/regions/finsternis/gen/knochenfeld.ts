/**
 * Theme fi_knochenfeld — open ground between walls of bones. The pits give it its shape: paths run between and over
 * them.
 *   gruben   two great pits, a causeway between them, ribs across, the field runs around both
 *   wirbel   a spine: one winding ridge with pits in its bends
 *   kessel   a bowl around a bone hill with four mouths, pits in the diagonals
 */
import { F, FRONT, PAVE, PIT, RIB, THIN, WALL, type Board } from './board';

/** A pit with a rim that gives way in places. */
function pit(s: Board, x: number, y: number, rx: number, ry: number): void {
  s.disc(x, y, rx, ry, PIT, { rough: 1.1, over: [F, PAVE] });
  const a = s.rng.range(0, 6.28);
  s.ring(x, y, rx + 0.9, ry + 0.9, 1.3, THIN, { from: a, arc: 0.8, over: [F] });
}

export function gruben(s: Board): void {
  const { w, h, rng, c } = s;
  const cx = w / 2;
  const cy = h * 0.47;
  s.disc(cx, cy, w * 0.43, h * 0.4, F, { rough: 3 });
  s.disc(w * 0.25, h * 0.74, w * 0.2, h * 0.17, F, { rough: 2 });
  s.disc(w * 0.76, h * 0.22, w * 0.18, h * 0.15, F, { rough: 2 });
  s.stroke([{ x: cx, y: h - 4 }, { x: cx - 3, y: h * 0.72 }], 6, F, { wobble: 1 });
  // bone walls that reach into the field
  s.stroke([{ x: 2, y: h * 0.52 }, { x: w * 0.17, y: h * 0.47 }], 3, WALL, { wobble: 1 });
  s.stroke([{ x: w - 3, y: h * 0.6 }, { x: w * 0.84, y: h * 0.56 }], 3, WALL, { wobble: 1 });
  s.stroke([{ x: cx - 1, y: 2 }, { x: cx + 1, y: h * 0.17 }], 3, WALL, { wobble: 1 });
  const lx = w * 0.32;
  const rx = w * 0.68;
  const py = cy + rng.range(-1, 1);
  pit(s, lx, py - 1, 5.4, 6);
  pit(s, rx, py + 2, 5.6, 5.4);
  // ribs across both pits
  s.rect(lx - 8, py - 2, lx + 8, py - 1, RIB, { over: [PIT] });
  s.rect(rx - 1, py - 6, rx, py + 10, RIB, { over: [PIT] });
  const path = s.curve([{ x: cx, y: h - 5 }, { x: cx - 2, y: h * 0.72 }, { x: cx, y: cy }, { x: cx + 3, y: h * 0.24 }, { x: w * 0.72, y: 6 }]);
  s.stroke(path, 2.6, PAVE, { over: [F], wobble: 0.6 });
  s.stroke([{ x: cx - 2, y: h * 0.7 }, { x: w * 0.18, y: h * 0.72 }, { x: w * 0.13, y: h * 0.3 }, { x: w * 0.3, y: h * 0.17 }], 1.8, PAVE, { over: [F], wobble: 0.6 });
  c.landmark = { x: w * 0.2, y: h * 0.74 };
  s.nook(w * 0.86, h * 0.2, 2.2);
  s.scene(w * 0.17, h * 0.26, 2.2);
  s.scene(w * 0.83, h * 0.46, 2);
  s.start(cx, h - 5);
  s.area('entry', cx, h - 5, 4, 3);
  s.area('heart', cx, cy, 4, 6);
  s.area('glade', w * 0.25, h * 0.74, 7, 4);
  s.exitsAt({ one: 0.7, two: [0.3, 0.72], three: [0.22, 0.4, 0.74] }, (x) => s.northRow(x));
  s.lamp([cx + 2, cy + 1], [w * 0.14, h * 0.46]);
  s.pool([w * 0.5, h * 0.3], [w * 0.2, h * 0.3], [w * 0.82, h * 0.34], [w * 0.36, h * 0.72], [w * 0.7, h * 0.66]);
  s.drain([cx, cy + 2], [w * 0.5, h * 0.24]);
  s.fix('fi_bone_arch', lx - 7.4, py - 4, 0.2);
  s.fix('fi_bone_arch', rx + 2.6, py + 9, FRONT);
}

export function wirbel(s: Board): void {
  const { w, h, rng, c } = s;
  const path = s.curve([{ x: w * 0.18, y: h - 5 }, { x: w * 0.3, y: h * 0.74 }, { x: w * 0.72, y: h * 0.7 }, { x: w * 0.76, y: h * 0.46 }, { x: w * 0.32, y: h * 0.42 }, { x: w * 0.26, y: h * 0.22 }, { x: w * 0.6, y: h * 0.16 }, { x: w * 0.82, y: 5.5 }], 10);
  s.stroke(path, 9.5, F, { wobble: 2.4 });
  s.disc(w * 0.76, h * 0.58, w * 0.17, h * 0.17, F, { rough: 2 });
  s.disc(w * 0.26, h * 0.32, w * 0.17, h * 0.16, F, { rough: 2 });
  s.disc(w * 0.5, h * 0.56, w * 0.14, h * 0.13, F, { rough: 1.6 });
  // pits inside the bends; whoever wants to be quick goes over the ribs
  pit(s, w * 0.48, h * 0.57, 5, 3.4);
  pit(s, w * 0.46, h * 0.29, 4.8, 3.2);
  pit(s, w * 0.86, h * 0.42, 3.2, 3.6);
  const a = Math.round(w * 0.5);
  s.rect(a - 1, h * 0.38, a, h * 0.76, RIB, { over: [PIT] });
  s.rect(w * 0.44, h * 0.16, w * 0.44 + 1, h * 0.42, RIB, { over: [PIT] });
  s.stroke(path, 2.6, PAVE, { over: [F], wobble: 0.7 });
  c.landmark = { x: w * 0.79, y: h * 0.62 };
  s.nook(w * 0.12, h * 0.36, 2.2);
  s.stroke([{ x: w * 0.12, y: h * 0.36 }, { x: w * 0.28, y: h * 0.36 }], 4, F, { over: [WALL] });
  s.scene(w * 0.87, h * 0.7, 2);
  s.scene(w * 0.2, h * 0.24, 2);
  s.start(w * 0.18, h - 5);
  s.area('entry', w * 0.18, h - 5, 4, 3);
  s.area('heart', w * 0.72, h * 0.58, 7, 6);
  s.area('glade', w * 0.28, h * 0.32, 7, 5);
  s.exitsAt({ one: 0.82, two: [0.3, 0.82], three: [0.24, 0.52, 0.84] }, (x) => s.northRow(x));
  s.lamp([w * 0.64, h * 0.62], [w * 0.34, h * 0.36]);
  s.pool([w * 0.34, h * 0.68], [w * 0.68, h * 0.46], [w * 0.24, h * 0.4], [w * 0.64, h * 0.2], [w * 0.74, h * 0.7]);
  s.drain([w * 0.56, h * 0.44], [w * 0.4, h * 0.2]);
  // vertebrae: arches that stand across the ridge, out of the way
  for (const k of [0.24, 0.5, 0.78]) {
    const i = Math.floor(path.length * k);
    const p = path[i];
    const q = path[Math.min(path.length - 1, i + 1)];
    const d = Math.atan2(q.y - p.y, q.x - p.x);
    const o = rng.chance(0.5) ? 3.6 : -3.6;
    s.fix('fi_bone_arch', p.x - Math.sin(d) * o, p.y + Math.cos(d) * o, d);
  }
}

export function kessel(s: Board): void {
  const { w, h, rng, c } = s;
  const cx = w * 0.5;
  const cy = h * 0.48;
  s.disc(cx, cy, w * 0.37, h * 0.35, F, { rough: 2.6 });
  // mouths: valleys that lead away from the bowl
  s.stroke([{ x: cx, y: cy }, { x: cx + 3, y: h - 4 }], 7, F, { wobble: 1.4 });
  s.stroke([{ x: cx, y: cy }, { x: 5, y: h * 0.36 }], 7, F, { wobble: 1.4 });
  s.stroke([{ x: cx, y: cy }, { x: w - 6, y: h * 0.66 }], 7, F, { wobble: 1.4 });
  s.stroke([{ x: cx, y: cy }, { x: w * 0.36, y: 5 }], 7, F, { wobble: 1.4 });
  s.stroke([{ x: cx + 4, y: cy }, { x: w * 0.78, y: 5 }], 6, F, { wobble: 1.4 });
  s.disc(w * 0.12, h * 0.36, 5, 4.6, F, { rough: 1 });
  s.disc(w * 0.88, h * 0.66, 5, 4.6, F, { rough: 1 });
  // the hill of bones in the middle: nobody sees through it
  s.disc(cx, cy, 4.6, 3.4, WALL, { rough: 1.2 });
  const p = [[-0.24, -0.22], [0.25, -0.2], [-0.23, 0.24]] as const;
  for (const [ox, oy] of p) pit(s, cx + w * ox, cy + h * oy, rng.range(3, 4), rng.range(2.6, 3.4));
  s.rect(cx - w * 0.24 - 5, cy - h * 0.22 - 1, cx - w * 0.24 + 5, cy - h * 0.22, RIB, { over: [PIT] });
  s.ring(cx, cy, 7.4, 6.2, 2, PAVE, { over: [F] });
  s.stroke([{ x: cx + 3, y: h - 5 }, { x: cx + 1, y: cy + 6 }], 2.2, PAVE, { over: [F] });
  s.stroke([{ x: cx + 3, y: cy - 5 }, { x: w * 0.78, y: 5 }], 2.2, PAVE, { over: [F] });
  c.landmark = { x: w * 0.88, y: h * 0.66 };
  s.nook(w * 0.12, h * 0.36, 2.4);
  s.scene(cx + w * 0.27, cy + h * 0.02, 2);
  s.scene(cx - w * 0.3, cy + 1, 2);
  s.start(cx + 3, h - 5);
  s.area('entry', cx + 3, h - 5, 4, 3);
  s.area('heart', cx, cy + 7, 7, 3);
  s.area('glade', cx, cy - 7.4, 7, 3);
  s.exitsAt({ one: 0.78, two: [0.36, 0.78], three: [0.2, 0.42, 0.8] }, (x) => s.northRow(x));
  s.lamp([cx - 6.6, cy + 1.4], [cx + 6.8, cy - 1.6]);
  s.pool([cx, cy + 9], [cx, cy - 8.8], [cx + 11, cy + 4], [cx - 11, cy - 1], [w * 0.74, h * 0.2]);
  s.drain([cx + 8, cy + 5], [cx - 8.4, cy - 4]);
  for (const [ox, oy, r] of [[-3, -4.8, 0.4], [3.6, 4.6, -0.5]] as const) s.fix('fi_bone_arch', cx + ox, cy + oy, r);
}
