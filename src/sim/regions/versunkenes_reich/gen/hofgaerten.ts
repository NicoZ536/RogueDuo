/**
 * Theme vr_hofgaerten — the royal gardens: parterres, ponds, coral hedges, everything drawn with a compass.
 *   rosette     a round basin, a ring walk, petals of lawn and water around it, a promenade behind them
 *   serpentine  a winding lake through the garden with necks to cross and a pavilion on an island
 *   terrassen   three garden steps, retaining walls with stairs, cascades running down between them
 */
import { Tile } from '../../../api';
import type { Site } from './site';

const F = Tile.Floor;
const LOW = Tile.FloorAlt;
const SEA = Tile.Water;
const DEEP = Tile.Pit;
const WALL = Tile.Wall;
const PLANK = Tile.Bridge;

/** A row of coral stocks: destructible hedge along a line, with gaps. */
function hedge(s: Site, x0: number, y0: number, x1: number, y1: number, gapAt: number): void {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.floor(len / 1.35);
  for (let i = 0; i <= n; i++) {
    const t = n > 0 ? i / n : 0;
    if (Math.abs(t - gapAt) * len < 1.9) continue;
    s.c.fixtures.push({ def: 'vr_coral_cluster', x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, scale: s.rng.range(0.85, 1.15) });
  }
}

export function rosette(s: Site): void {
  const { w, h, rng, c } = s;
  const cx = w / 2 + rng.range(-1.5, 1.5);
  const cy = h * 0.5;
  const RX = w * 0.42;
  const RY = h * 0.39;
  // promenade with lobes: the outline follows the petals
  const petals = rng.int(5, 6);
  const start = rng.range(0, Math.PI * 2);
  s.disc(cx, cy, RX * 0.86, RY * 0.86, F);
  for (let i = 0; i < petals; i++) {
    const a = start + (i / petals) * Math.PI * 2;
    s.disc(cx + Math.cos(a) * RX * 0.68, cy + Math.sin(a) * RY * 0.68, RX * 0.36, RY * 0.4, F);
  }
  // petals: alternating lawn (floods), pond and hedge garden
  for (let i = 0; i < petals; i++) {
    const a = start + (i / petals) * Math.PI * 2;
    const px = cx + Math.cos(a) * RX * 0.62;
    const py = cy + Math.sin(a) * RY * 0.62;
    const rx = RX * 0.19;
    const ry = RY * 0.23;
    if (i % 2 === 0) {
      s.disc(px, py, rx + 1, ry + 0.8, LOW, { over: [F] });
      s.disc(px, py, rx - 0.4, ry - 0.4, SEA, { over: [LOW, F] });
      if (c.basins.length < 2) c.basins.push({ x0: Math.ceil(px - rx + 0.6), y0: Math.ceil(py - ry + 0.6), x1: Math.floor(px + rx - 1.6), y1: Math.floor(py + ry - 1.6) });
    } else {
      s.disc(px, py, rx + 1.2, ry + 1, LOW, { over: [F] });
      const nx = -Math.sin(a);
      const ny = Math.cos(a);
      hedge(s, px - nx * rx * 1.1, py - ny * ry * 1.2, px + nx * rx * 1.1, py + ny * ry * 1.2, rng.range(0.35, 0.65));
    }
    // radial walk between two petals
    const b = a + Math.PI / petals;
    c.fixtures.push({ def: 'vr_bench_court', x: cx + Math.cos(b) * RX * 0.86, y: cy + Math.sin(b) * RY * 0.84, rot: b + Math.PI });
  }
  // ring walk and the basin in the middle
  s.ring(cx, cy, RX * 0.3, RY * 0.36, 2.4, F, { over: [LOW, SEA] });
  s.disc(cx, cy, RX * 0.16, RY * 0.2, LOW, { over: [F] });
  c.landmark = { x: cx, y: cy };
  // belvederes behind the promenade
  const west = { x: Math.max(5, cx - RX * 1.0), y: cy + RY * rng.range(-0.45, 0.45) };
  s.disc(west.x, west.y, 3, 2.7, F);
  s.stroke([west, { x: cx - RX * 0.7, y: cy + (west.y - cy) * 0.6 }], 3, F);
  s.nook(west.x, west.y, 2.4);
  const east = { x: Math.min(w - 5, cx + RX * 1.0), y: cy + RY * rng.range(-0.5, 0.5) };
  s.disc(east.x, east.y, 3, 2.7, F);
  s.stroke([east, { x: cx + RX * 0.7, y: cy + (east.y - cy) * 0.6 }], 3, F);
  s.nook(east.x, east.y, 2.4);
  c.scenes.push({ x: west.x, y: west.y, r: 2.2 }, { x: east.x, y: east.y, r: 2.2 });
  s.area('heart', cx, cy, RX * 0.4, RY * 0.4);
  c.spawn = { x: Math.round(cx + rng.range(-5, 5)) + 0.5, y: h - 4.5 };
  s.stroke([c.spawn, { x: c.spawn.x, y: cy + RY * 0.7 }], 6, F);
  s.exitsAt({ one: rng.range(0.4, 0.6), two: [0.3, 0.7], three: [0.22, 0.5, 0.78] }, () => 3 + rng.int(0, 1));
  for (const e of c.exits) s.stroke([{ x: e.x, y: e.y + 1 }, { x: cx + (e.x - cx) * 0.75, y: cy - RY * 0.6 }], 4, F);
}

export function serpentine(s: Site): void {
  const { w, h, rng, c } = s;
  const deep = rng.chance(0.45);
  const water = deep ? DEEP : SEA;
  // garden ground: two overlapping glades
  s.disc(w * 0.34, h * 0.46, w * 0.29, h * 0.37, F, { rough: 2 });
  s.disc(w * 0.66, h * 0.54, w * 0.3, h * 0.37, F, { rough: 2 });
  s.rect(w * 0.2, h * 0.3, w * 0.8, h * 0.72, F, { cut: 5 });
  // lawns
  s.each((x, y, t) => (t === F && s.noise.fbm(x * 0.13 + 30, y * 0.13) > 0.04 ? LOW : t));
  // the lake winds from the west rim to the east rim
  const amp = h * rng.range(0.13, 0.17);
  const pts = [
    { x: 1, y: h * 0.44 + amp },
    { x: w * 0.24, y: h * 0.48 - amp },
    { x: w * 0.5, y: h * 0.5 + amp * 0.9 },
    { x: w * 0.76, y: h * 0.5 - amp },
    { x: w - 1, y: h * 0.54 + amp },
  ];
  const line = s.curve(pts, 10);
  s.stroke(line, 7.4, F, { over: [LOW] });
  s.stroke(line, 4.8, water, { over: [F, LOW], wobble: 0.7 });
  // necks: stepping stones and bridges where the paths meet the water
  const necks = [line[6], line[line.length - 9]];
  for (const n of necks) s.rect(n.x - 1.5, n.y - 4.5, n.x + 1, n.y + 4, deep ? PLANK : F, { over: [water] });
  if (!deep) {
    const mid = line[13];
    s.rect(mid.x - 1, mid.y - 4, mid.x + 1, mid.y + 4, LOW, { over: [water] });
  }
  // the pavilion island in the widest bend
  const m = line[20];
  s.disc(m.x, m.y, 5.4, 4.6, water, { over: [F, LOW, water] });
  s.disc(m.x, m.y, 2.7, 2.3, F);
  s.rect(m.x - 1, m.y - 6, m.x + 1, m.y - 1, PLANK, { over: [water] });
  s.rect(m.x - 1, m.y + 1, m.x + 1, m.y + 6, PLANK, { over: [water] });
  c.landmark = { x: m.x, y: m.y };
  c.scenes.push({ x: w * 0.2, y: h * 0.26, r: 2.4 }, { x: w * 0.82, y: h * 0.76, r: 2.4 });
  // walks
  const walk = (a: { x: number; y: number }[]): void => s.stroke(s.curve(a, 6), 3, F, { over: [LOW] });
  walk([{ x: w * 0.4, y: h - 4 }, { x: w * 0.3, y: h * 0.76 }, necks[0], { x: w * 0.28, y: h * 0.24 }, { x: w * 0.45, y: 6 }]);
  walk([{ x: w * 0.5, y: h - 5 }, { x: w * 0.68, y: h * 0.8 }, necks[1], { x: w * 0.72, y: h * 0.24 }, { x: w * 0.55, y: 6 }]);
  hedge(s, w * 0.4, h * 0.2, w * 0.54, h * 0.27, 0.5);
  hedge(s, w * 0.5, h * 0.8, w * 0.62, h * 0.74, 0.45);
  hedge(s, w * 0.12, h * 0.62, w * 0.2, h * 0.72, 2);
  // summer houses
  s.disc(5.5, h * 0.3, 3, 2.8, F);
  s.stroke([{ x: 6, y: h * 0.3 }, { x: w * 0.24, y: h * 0.33 }], 3, F);
  s.nook(5.6, h * 0.3, 2.3);
  s.disc(w - 5.5, h * 0.72, 3, 2.8, F);
  s.stroke([{ x: w - 6, y: h * 0.72 }, { x: w * 0.76, y: h * 0.7 }], 3, F);
  s.nook(w - 5.6, h * 0.72, 2.3);
  if (!deep) {
    const a = line[1];
    c.lanes.push({ x0: Math.round(necks[0].x + 3), y0: Math.round(line[10].y - 1), x1: Math.round(necks[0].x + 9), y1: Math.round(line[10].y + 1), dir: rng.chance(0.5) ? 0 : Math.PI });
    c.sluices.push({ x: necks[0].x + 3, y: Math.min(h - 6, necks[0].y + 5.5) });
    c.basins.push({ x0: Math.round(m.x + 3), y0: Math.round(m.y - 3), x1: Math.round(m.x + 6), y1: Math.round(m.y + 2) });
    void a;
  }
  s.area('heart', w * 0.36, h * 0.72, 6, 4);
  s.area('heart', w * 0.62, h * 0.26, 6, 4);
  c.spawn = { x: Math.round(w * rng.range(0.4, 0.52)) + 0.5, y: h - 4.5 };
  s.stroke([c.spawn, { x: c.spawn.x, y: h * 0.72 }], 6, F, { over: [WALL, LOW] });
  s.exitsAt({ one: rng.range(0.44, 0.6), two: [0.3, 0.7], three: [0.2, 0.5, 0.8] }, () => 3 + rng.int(0, 1));
  for (const e of c.exits) s.stroke([{ x: e.x, y: e.y + 1 }, { x: w / 2 + (e.x - w / 2) * 0.8, y: h * 0.26 }], 4, F, { over: [WALL, LOW] });
}

export function terrassen(s: Site): void {
  const { w, h, rng, c } = s;
  // three steps, each shifted against the one below; the walls between them have two stairs each
  const y1 = Math.round(h * rng.range(0.33, 0.36));
  const y2 = Math.round(h * rng.range(0.62, 0.66));
  const inset = [rng.int(4, 6), 0, rng.int(3, 5)];
  const slant = rng.chance(0.5) ? 1 : -1;
  const wallY = (base: number, x: number): number => base + Math.round(slant * ((x - w / 2) / w) * 5);
  for (let x = 2; x < w - 2; x++) {
    const lo = wallY(y1, x);
    const hi = wallY(y2, x);
    for (let y = 3; y < h - 2; y++) {
      const step = y < lo ? 0 : y < hi ? 1 : 2;
      const left = 2 + (step === 0 ? inset[0] : step === 2 ? inset[2] : 0) + Math.round(s.noise.at(y * 0.3, step * 9) * 1.4 + 1);
      const right = w - 3 - (step === 0 ? inset[2] : step === 2 ? inset[0] : 0) - Math.round(s.noise.at(y * 0.3, step * 9 + 50) * 1.4 + 1);
      if (x < left || x > right) continue;
      // lawns in the middle of every step, a walk along the walls
      const near = Math.min(Math.abs(y - lo), Math.abs(y - hi));
      s.set(x, y, y === lo || y === hi ? WALL : near > 2 && y > 6 && y < h - 6 ? LOW : F);
    }
  }
  const stair = (base: number, x: number, wide: number): void => {
    for (let k = -Math.floor(wide / 2); k <= Math.floor(wide / 2); k++) {
      const y = wallY(base, x + k);
      for (const o of [-1, 0, 1]) s.set(x + k, y + o, F);
    }
    c.fixtures.push({ def: 'vr_bronze_statue', x: x - wide / 2 - 1.4, y: wallY(base, x) - 1.2, rot: Math.PI / 2 }, { def: 'vr_bronze_statue', x: x + wide / 2 + 2.4, y: wallY(base, x) - 1.2, rot: Math.PI / 2 });
  };
  stair(y1, Math.round(w * 0.28), 5);
  stair(y1, Math.round(w * 0.8), 3);
  stair(y2, Math.round(w * 0.2), 3);
  stair(y2, Math.round(w * 0.68), 5);
  // the cascade: water runs from the upper pool over both walls into the lower one
  const kx = Math.round(w * rng.range(0.47, 0.53));
  s.rect(kx - 1, 7, kx + 2, h - 8, SEA, { over: [LOW, F, WALL] });
  s.disc(kx + 0.5, 8, 5.2, 2.6, SEA, { over: [LOW, F] });
  s.disc(kx + 0.5, (y1 + y2) / 2, 3.8, 2.6, SEA, { over: [LOW, F] });
  s.disc(kx + 0.5, h - 9, 5.4, 2.8, SEA, { over: [LOW, F] });
  c.lanes.push({ x0: kx - 1, y0: y1 - 3, x1: kx + 2, y1: y1 + 3, dir: Math.PI / 2 }, { x0: kx - 1, y0: y2 - 3, x1: kx + 2, y1: y2 + 3, dir: Math.PI / 2 });
  c.basins.push({ x0: kx - 4, y0: h - 11, x1: kx + 4, y1: h - 8 }, { x0: kx - 4, y0: 6, x1: kx + 4, y1: 9 });
  // foot bridges across the cascade
  const my = Math.round((y1 + y2) / 2);
  s.rect(kx - 4, my - 1, kx + 5, my + 1, F, { over: [SEA] });
  c.landmark = { x: kx - 7, y: my + 0.5 };
  c.sluices.push({ x: kx + 4.5, y: wallY(y1, kx + 4) + 2.6 });
  hedge(s, w * 0.12, my, w * 0.3, my, 0.55);
  hedge(s, w * 0.72, my + 1, w * 0.9, my + 1, 0.4);
  hedge(s, w * 0.62, 7, w * 0.74, 7, 0.5);
  hedge(s, w * 0.3, h - 8, w * 0.42, h - 8, 0.5);
  // grottos in the retaining walls and at the rim
  s.rect(2, my - 2, 4, my + 2, F);
  s.nook(4.4, my + 0.5, 2.1);
  s.rect(w - 6, y2 + 3, w - 3, y2 + 6, F);
  s.nook(w - 4.8, y2 + 5, 2.1);
  c.scenes.push({ x: 4.4, y: my + 0.5, r: 1.8 }, { x: w - 4.8, y: y2 + 5, r: 1.8 });
  s.area('heart', w * 0.3, my, 7, 4);
  s.area('glade', w * 0.75, my, 6, 4);
  c.spawn = { x: Math.round(w * rng.range(0.3, 0.38)) + 0.5, y: h - 4.5 };
  s.exitsAt({ one: rng.range(0.62, 0.74), two: [0.3, 0.72], three: [0.24, 0.5, 0.76] }, (x) => Math.max(3, s.northRow(x)));
}
