/**
 * Theme fi_richthof — the court. Long axis from the entrance in the west to the desk in the east; what stands across
 * the hall is files.
 *   halle        a nave with two rows of piers, runner, record alcoves in both long walls, apse with the desk
 *   zweischiff   two aisles with a wall between them and three doorways, one aisle to wait and one to be judged
 *   registratur  shelves across the whole hall, their gaps never in line
 */
import { F, FRONT, PAVE, THIN, WALL, type Board } from './board';

/** Doors in the northern wall of the eastern half. */
const DOORS = { one: 0.86, two: [0.6, 0.88], three: [0.4, 0.64, 0.88] } as const;

function piers(s: Board, y: number, from: number, to: number, step: number): void {
  for (let x = from; x <= to; x += step) s.rect(x, y, x + 1, y + 1, WALL);
}
function alcoves(s: Board, y0: number, y1: number, from: number, to: number, step: number): void {
  const { rng } = s;
  let k = 0;
  for (let x = from; x <= to; x += step) {
    const d = rng.int(1, 3);
    const n = rng.int(3, 5);
    if (rng.chance(0.75)) s.rect(x, y0 - d, x + n, y0, F, { cut: d > 1 ? 1 : 0 });
    if (rng.chance(0.75)) s.rect(x + 3, y1, x + 3 + n, y1 + d, F, { cut: d > 1 ? 1 : 0 });
    if (k++ % 2 === 0) s.fix('fi_candle_field', x + 1.5, y0 + 0.6);
  }
}

export function halle(s: Board): void {
  const { w, h, rng, c } = s;
  const cy = Math.round(h / 2);
  const y0 = 5;
  const y1 = h - 6;
  s.rect(9, y0, w - 11, y1, F, { cut: 2 });
  // vestibule in the south-west, apse in the east
  s.rect(3, cy - 1, 9, h - 3, F, { cut: 2 });
  s.disc(w - 10, cy, 7.4, h * 0.36, F);
  alcoves(s, y0, y1, 13, w - 20, 9);
  piers(s, y0 + 3, 14, w - 17, 8);
  piers(s, y1 - 4, 14, w - 17, 8);
  const axis = [{ x: 6, y: h - 4 }, { x: 7, y: cy + 1 }, { x: 11, y: cy }, { x: w - 9, y: cy }];
  s.stroke(axis, 3, PAVE, { over: [F] });
  for (let k = 0; k < rng.int(3, 6); k++) s.set(rng.int(14, w - 18), rng.chance(0.5) ? y0 + 1 : y1 - 1, THIN, [F]);
  c.landmark = { x: w - 6.6, y: cy };
  s.nook(5.4, cy + 0.6, 2);
  s.scene(w - 9, cy - h * 0.27, 1.8);
  s.scene(w - 9, cy + h * 0.27, 1.8);
  s.start(6.5, h - 5);
  s.area('entry', 6.5, h - 5, 3.4, 3);
  s.area('heart', w * 0.5, cy, 10, 3.4);
  s.area('glade', w - 12, cy, 5, 5);
  s.exitsAt(DOORS, (x) => s.northRow(x));
  s.row(w - 19.5, cy + 2.4, w - 12, cy + 2.4);
  s.lamp([18.4, y0 + 5.6], [w - 15.4, y1 - 5], [w - 9, y0 + 2.4], [10.6, cy - 2.6], [w * 0.5 + 2, y1 - 1.6]);
  // files across the side aisles: cover against anybody who looks down the axis
  for (let x = 18; x < w - 16; x += 8) {
    s.fix('fi_register_shelf', x + 1, rng.chance(0.5) ? y0 + 1.4 : y0 + 4.2, 0);
    if (rng.chance(0.7)) s.fix('fi_register_shelf', x + 1, rng.chance(0.5) ? y1 - 1 : y1 - 4.4, 0);
  }
}

export function zweischiff(s: Board): void {
  const { w, h, rng, c } = s;
  const mid = Math.round(h * 0.5);
  s.rect(4, 4, w - 5, mid - 1, F, { cut: 2 });
  s.rect(4, mid + 2, w - 5, h - 4, F, { cut: 2 });
  // three doorways, each as wide as two people; two bays reach through the wall
  const gates = [w * 0.17, w * rng.range(0.44, 0.54), w * 0.84];
  for (const g of gates) s.rect(g - 1.5, mid - 1, g + 1.5, mid + 2, F);
  for (const g of [w * 0.31, w * 0.68]) {
    s.rect(g - 2, mid - 3, g + 2, mid - 1, WALL, { cut: 1 });
    s.rect(g - 2, mid + 2, g + 2, mid + 3, WALL, { cut: 1 });
  }
  // the western end is a stair hall, the eastern a chapel
  s.rect(3, mid - 3, 7, mid + 4, F, { cut: 1 });
  s.rect(4, 4, 8, 6, WALL, { cut: 1 });
  s.disc(w - 7, 8, 4.4, 4, F);
  s.rect(w - 9, h - 6, w - 5, h - 4, WALL, { cut: 1 });
  for (const x of [w * 0.4, w * 0.6]) s.rect(x, 3, x + 3, 4, F);
  for (const x of [w * 0.28, w * 0.56, w * 0.74]) s.rect(x, h - 4, x + 3, h - 3, F);
  s.stroke([{ x: 8, y: h - 7 }, { x: w - 9, y: h - 7 }, { x: w * 0.84, y: mid }, { x: w - 9, y: 8 }], 2.4, PAVE, { over: [F] });
  s.stroke([{ x: 9, y: 7.5 }, { x: w - 9, y: 7.5 }], 1.6, PAVE, { over: [F] });
  c.landmark = { x: w - 7, y: 7 };
  s.nook(5.4, mid + 0.5, 2);
  s.scene(w - 6, h - 8, 1.8);
  s.scene(w * 0.4 + 1.5, 4.8, 1.6);
  s.start(8, h - 6);
  s.area('entry', 8, h - 6, 4, 3);
  s.area('heart', w * 0.5, h - 7, 10, 3);
  s.area('glade', w * 0.5, 7, 12, 3);
  s.exitsAt({ one: 0.8, two: [0.5, 0.82], three: [0.24, 0.5, 0.8] }, (x) => s.northRow(x));
  s.row(w * 0.3, h - 4.8, w * 0.3 + 8, h - 4.8);
  s.row(w * 0.36, 5.4, w * 0.36 - 7.6, 5.4);
  s.lamp([w * 0.17 + 2.6, mid + 3], [w * 0.5 + 2.6, mid - 1.6], [w * 0.84 - 2.6, mid + 3], [w * 0.62, h - 5], [w * 0.24, 8], [w * 0.7, 8.4]);
  for (const x of [w * 0.24, w * 0.4, w * 0.58, w * 0.72]) {
    s.fix('fi_register_shelf', x, rng.chance(0.5) ? h - 9 : h - 5.4, 0);
    if (rng.chance(0.75)) s.fix('fi_register_shelf', x + 2, rng.chance(0.5) ? 5.4 : mid - 2.6, 0);
  }
  for (let k = 0; k < rng.int(2, 4); k++) s.set(rng.int(14, w - 14), rng.chance(0.5) ? 5 : h - 5, THIN, [F]);
}

export function registratur(s: Board): void {
  const { w, h, rng, c } = s;
  // the hall widens towards the desk
  const x0 = 4;
  for (let x = x0; x <= w - 5; x++) {
    const t = (x - x0) / (w - 9);
    const half = h * (0.26 + 0.17 * Math.min(1, t * 1.6));
    s.rect(x, h * 0.5 - half + (x % 9 < 4 ? 1 : 0), x, h * 0.5 + half - (x % 11 < 5 ? 1 : 0), F);
  }
  const mid = Math.round(h / 2);
  // stacks: walls of files with two gaps each, never in line
  let n = 0;
  for (let x = 12; x < w - 13; x += rng.int(7, 8)) {
    const high = n++ % 2 === 0;
    const gap = high ? rng.range(h * 0.3, h * 0.38) : rng.range(h * 0.62, h * 0.7);
    const other = high ? h * 0.8 : h * 0.2;
    for (let y = 3; y < h - 3; y++) {
      if (Math.abs(y + 0.5 - gap) < 1.9 || Math.abs(y + 0.5 - other) < 1.1) continue;
      s.set(x, y, WALL);
      s.set(x + 1, y, WALL);
    }
    s.fix('fi_register_shelf', x + 3.7, high ? h * 0.56 : h * 0.44, 0);
  }
  s.rect(w - 6, mid - 3, w - 4, mid + 3, F, { cut: 1 });
  s.stroke([{ x: w - 12, y: mid }, { x: w - 5, y: mid }], 3, PAVE, { over: [F] });
  s.stroke([{ x: 5, y: mid }, { x: 11, y: mid }], 3, PAVE, { over: [F] });
  c.landmark = { x: w - 8, y: mid };
  s.nook(w * 0.5, 4.8, 2);
  s.scene(w - 12, h - 6, 2);
  s.scene(w - 11, 6, 2);
  s.start(6, mid);
  s.area('entry', 6, mid, 3, 3);
  s.area('heart', w * 0.5, mid, 8, 6);
  s.area('glade', w - 10, mid, 4, 6);
  s.exitsAt({ one: 0.84, two: [0.52, 0.86], three: [0.36, 0.62, 0.88] }, (x) => s.northRow(x));
  s.row(w - 10.4, h - 5.6, w - 10.4, h - 12);
  s.lamp([10, mid - 3], [w * 0.4, h * 0.74], [w * 0.64, h * 0.28], [w - 7, mid + 4], [w - 13, h * 0.26]);
  for (let k = 0; k < rng.int(3, 6); k++) s.set(rng.int(13, w - 13), rng.int(5, h - 6), THIN, [F]);
  s.fix('fi_register_shelf', w - 13.4, h * 0.68, FRONT);
}
