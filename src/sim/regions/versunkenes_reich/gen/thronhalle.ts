/**
 * Theme vr_thronhalle — the palace: symmetry that the water has broken.
 *   basilika   nave, aisles behind rows of columns, transept and apse; one aisle has sunk
 *   enfilade   a row of salons — octagon, oval, square — with a servants' corridor behind them
 *   rotunde    a domed hall, an ambulatory between two rings of columns, four cabinets in the corners
 */
import { Tile } from '../../../api';
import type { Site } from './site';

const F = Tile.Floor;
const LOW = Tile.FloorAlt;
const SEA = Tile.Water;
const DEEP = Tile.Pit;
const WALL = Tile.Wall;
const PLANK = Tile.Bridge;

function columns(s: Site, x0: number, y0: number, x1: number, y1: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0.5;
    s.c.columns.push({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t });
  }
}

export function basilika(s: Site): void {
  const { w, h, rng, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const nave = 7; // half width
  const aisle = 5;
  const outer = nave + 1 + aisle;
  const ty = Math.round(h * 0.34); // transept
  // nave and apse
  s.rect(cx - nave, 5, cx + nave, h - 3, F);
  s.disc(cx, 7.5, nave + 0.6, 5, F);
  // aisles, open to the nave between the columns
  const ruin = rng.chance(0.5) ? -1 : 1;
  for (const side of [-1, 1]) s.rect(cx + side * (nave + 1), ty - 2, cx + side * outer, h - 5 - (side === ruin ? 0 : 2), F);
  // transept arms reach to the outer walls and end in chapels
  s.rect(4, ty - 3, w - 5, ty + 3, F);
  s.disc(5.5, ty, 3.4, 4.6, F);
  s.disc(w - 5.5, ty, 3.4, 4.6, F);
  // outer galleries beside the aisles, reached from the transept and from the west front
  const g0 = ty + 6;
  s.rect(3, g0, cx - outer - 2, h - 6, F, { cut: 1 });
  s.rect(cx + outer + 2, g0, w - 4, h - 6, F, { cut: 1 });
  for (const side of [-1, 1]) {
    const gx = side < 0 ? (3 + cx - outer - 2) / 2 : (cx + outer + 2 + w - 4) / 2;
    s.rect(gx - 1, ty + 3, gx + 1, g0, F);
    s.rect(cx + side * (outer - 1), h - 10, cx + side * (outer + 3), h - 8, F);
    s.nook(gx, h - 7.5, 2);
    c.scenes.push({ x: gx, y: h - 8, r: 2 });
  }
  // arcades: walls between the columns are open, the bases stand on the line
  for (const side of [-1, 1]) {
    const x = cx + side * (nave + 0.6);
    columns(s, x, ty + 5.5, x, h - 7, 4);
    columns(s, x, ty - 2.5, x, ty - 2.5, 1);
    // short walls that close every second arch
    const y = ty + 5.5 + ((h - 12.5 - ty) / 3) * (side > 0 ? 1 : 0);
    s.rect(cx + side * (nave + 1), y + 1.5, cx + side * (nave + 1), y + (h - 12.5 - ty) / 3 - 2.2, WALL);
  }
  // the runner, and what the water has taken: one aisle has caved in, the nave stands ankle-deep in two bays
  s.rect(cx - 1.5, 8, cx + 1.5, h - 5, LOW, { over: [F] });
  s.rect(cx + ruin * (nave + 2), ty + 7, cx + ruin * outer, h - 11, DEEP, { over: [F], cut: 1 });
  s.rect(cx + ruin * (nave + 2), Math.round((ty + h) / 2) - 1, cx + ruin * outer, Math.round((ty + h) / 2) + 1, PLANK, { over: [DEEP] });
  s.rect(cx - nave + 1, ty + 5, cx + nave - 1, h - 8, LOW, { over: [F], cut: 2 });
  s.rect(cx - nave + 1, ty - 1, cx - 3, ty + 3, SEA, { over: [F, LOW], cut: 1 });
  s.rect(cx + 3, ty - 1, cx + nave - 1, ty + 3, SEA, { over: [F, LOW], cut: 1 });
  s.rect(cx - ruin * (nave + 2), ty + 7, cx - ruin * outer, h - 11, SEA, { over: [F], cut: 1 });
  const wet = [cx - ruin * (nave + 2), cx - ruin * outer].sort((a, b) => a - b);
  c.basins.push({ x0: Math.round(wet[0]), y0: ty + 7, x1: Math.round(wet[1]), y1: h - 11 });
  c.landmark = { x: cx, y: ty + 9 };
  s.area('heart', cx, ty + 8, nave, 6);
  s.area('glade', 7, ty, 3, 3);
  s.area('glade', w - 7, ty, 3, 3);
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt({ one: 0.5, two: [0.36, 0.64], three: [0.12, 0.5, 0.88] }, (x) => s.northRow(x));
}

export function enfilade(s: Site): void {
  const { w, h, rng, c } = s;
  const y = h * 0.52;
  // servants' corridor along the north, the state rooms in front of it
  s.rect(4, 4, w - 5, 6, F);
  const r1 = { x: w * 0.19, rx: w * 0.15, ry: h * 0.27 };
  const r2 = { x: w * 0.5, rx: w * 0.155, ry: h * 0.3 };
  const r3 = { x: w * 0.81, rx: w * 0.15, ry: h * 0.27 };
  s.rect(r1.x - r1.rx, y - r1.ry, r1.x + r1.rx, y + r1.ry, F, { cut: 5 });
  s.disc(r2.x, y + 0.5, r2.rx, r2.ry + 1, F);
  s.rect(r3.x - r3.rx, y - r3.ry + 1, r3.x + r3.rx, y + r3.ry - 1, F, { cut: 1 });
  // double doors: the first pair high, the second low; a jib door each
  const d1 = (r1.x + r1.rx + r2.x - r2.rx) / 2;
  const d2 = (r2.x + r2.rx + r3.x - r3.rx) / 2;
  s.rect(d1 - 3.4, y - 5, d1 + 3.4, y - 2, F);
  s.rect(d1 - 3, y + 4, d1 + 4, y + 5, LOW);
  s.rect(d2 - 3.4, y + 2, d2 + 3.4, y + 5, F);
  s.rect(d2 - 4, y - 5, d2 + 3, y - 4, LOW);
  for (const [x, wide] of [[r1.x - 2, 1], [r2.x + 1, 2], [r3.x + 2, 1]]) s.rect(x - wide, 6, x + wide, y - r2.ry * 0.7, F);
  // peristyles and pools: every salon has its own floor
  const oct = r1.rx * 0.5;
  s.rect(r1.x - oct, y - 2.4, r1.x + oct, y + 2.4, SEA, { cut: 2 });
  c.basins.push({ x0: Math.round(r1.x - oct + 1), y0: Math.round(y - 2), x1: Math.round(r1.x + oct - 1), y1: Math.round(y + 2) });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    c.columns.push({ x: r2.x + Math.cos(a) * r2.rx * 0.74, y: y + 0.5 + Math.sin(a) * r2.ry * 0.74 });
  }
  s.disc(r2.x, y + 0.5, r2.rx * 0.5, r2.ry * 0.46, LOW, { over: [F] });
  c.landmark = { x: r2.x, y: y + 0.5 };
  // the third salon lost half its floor
  const half = rng.chance(0.5);
  s.rect(r3.x - (half ? 1 : r3.rx - 2), y - 1, r3.x + (half ? r3.rx - 1 : 1), y + r3.ry - 4, half ? DEEP : SEA, { over: [F], cut: 2 });
  if (half) s.rect(r3.x + 1, y + 1, r3.x + 3, y + r3.ry - 1, PLANK, { over: [DEEP] });
  columns(s, r3.x - r3.rx + 1.8, y - r3.ry + 3, r3.x + r3.rx - 1.8, y - r3.ry + 3, 3);
  // cabinets
  s.rect(4, h - 7, 8, h - 4, F);
  s.rect(6, y + r1.ry - 3, 7, h - 6, F);
  s.nook(6.4, h - 5, 2);
  s.rect(w - 9, h - 7, w - 5, h - 4, F);
  s.rect(w - 8, y + r3.ry - 3, w - 7, h - 6, F);
  s.nook(w - 6.6, h - 5, 2);
  c.scenes.push({ x: 6.4, y: h - 5, r: 1.8 }, { x: w - 6.6, y: h - 5, r: 1.8 });
  s.area('heart', r2.x, y, r2.rx * 0.8, r2.ry * 0.7);
  s.area('glade', r1.x, y + r1.ry - 2, 3, 2.4);
  c.spawn = { x: Math.floor(r2.x) + 0.5, y: h - 4.5 };
  s.stroke([c.spawn, { x: r2.x, y: y + 4 }], 5, F);
  s.exitsAt({ one: rng.range(0.18, 0.3), two: [0.18, 0.82], three: [0.16, 0.5, 0.84] }, () => 3);
}

export function rotunde(s: Site): void {
  const { w, h, rng, c } = s;
  const cx = w / 2;
  const cy = h * 0.52;
  const rx = w * 0.25;
  const ry = h * 0.31;
  // ambulatory and dome
  s.disc(cx, cy, rx + 5.4, ry + 4.4, F);
  s.ring(cx, cy, rx + 0.6, ry + 0.5, 1.5, WALL);
  for (let i = 0; i < 8; i++) {
    // eight arches into the dome, every second one half fallen in
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const wide = i % 2 === 0 ? 3.6 : 2.6;
    const p = { x: cx + Math.cos(a) * (rx - 1.2), y: cy + Math.sin(a) * (ry - 1.2) };
    const q = { x: cx + Math.cos(a) * (rx + 2.6), y: cy + Math.sin(a) * (ry + 2.4) };
    s.stroke([p, q], wide, F, { over: [WALL] });
  }
  s.ring(cx, cy, rx * 0.62, ry * 0.62, 1.8, LOW, { over: [F] });
  // the sunken quarter
  const from = rng.pick([0, Math.PI / 2, Math.PI, -Math.PI / 2]) + 0.2;
  s.ring(cx, cy, rx * 0.6, ry * 0.6, rx * 0.5, SEA, { from, arc: 1.2, over: [F, LOW] });
  s.ring(cx, cy, rx * 0.6, ry * 0.6, rx * 0.42, SEA, { from: from + Math.PI, arc: 1.2, over: [F, LOW] });
  const bx = cx + Math.cos(from + 0.6) * rx * 0.6;
  const by = cy + Math.sin(from + 0.6) * ry * 0.6;
  c.basins.push({ x0: Math.round(bx - 2.5), y0: Math.round(by - 2), x1: Math.round(bx + 2), y1: Math.round(by + 2) });
  s.disc(cx, cy, rx * 0.26, ry * 0.28, F);
  c.landmark = { x: cx, y: cy };
  // cabinets in the corners, two of them open to a side gallery
  const cab = (x0: number, y0: number, x1: number, y1: number, tx: number, ty: number): void => {
    s.rect(x0, y0, x1, y1, F, { cut: 1 });
    s.stroke([{ x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, { x: tx, y: ty }], 2.8, F);
    s.nook((x0 + x1 + 1) / 2, (y0 + y1 + 1) / 2, 2);
    c.scenes.push({ x: (x0 + x1 + 1) / 2, y: (y0 + y1 + 1) / 2, r: 2 });
  };
  cab(3, 4, 8, 9, cx - rx - 2, cy - ry * 0.7);
  cab(w - 9, h - 9, w - 4, h - 5, cx + rx + 2, cy + ry * 0.7);
  if (rng.chance(0.6)) {
    s.rect(3, h - 9, 7, h - 5, F, { cut: 1 });
    s.stroke([{ x: 5, y: h - 7 }, { x: cx - rx - 2, y: cy + ry * 0.7 }], 2.8, LOW, { over: [WALL] });
    s.area('glade', 5, h - 7, 2.4, 2.4);
  }
  s.rect(w - 9, 5, w - 4, 8, DEEP);
  s.stroke([{ x: w - 6, y: 9 }, { x: cx + rx + 2, y: cy - ry * 0.6 }], 3, F);
  s.area('heart', cx, cy, rx * 0.7, ry * 0.7);
  c.spawn = { x: Math.floor(cx) + 0.5, y: h - 4.5 };
  s.stroke([c.spawn, { x: cx, y: cy + ry }], 5, F);
  s.exitsAt({ one: rng.range(0.44, 0.56), two: [0.34, 0.66], three: [0.28, 0.5, 0.72] }, () => 3);
  for (const e of c.exits) s.stroke([{ x: e.x, y: e.y + 1 }, { x: cx + (e.x - cx) * 0.8, y: cy - ry - 2 }], 4, F);
}
