/**
 * Theme vw_duenenmeer — the open dune sea. Every ridge obeys the wind of the room: crescents with their horns
 * down-wind and a hollow of quicksand in the lee, long seif dunes with saddles to cross, one dried basin.
 *   sicheln    a staggered field of crescent dunes; the caravan way winds between their horns
 *   windgasse  two long dunes make three lanes; saddles connect them at different depths
 *   senke      a dried well in a bowl: ring valley around a rock island, four ways up through the crest
 */
import { Tile } from '../../../api';
import type { Board } from './board';

const F = Tile.Floor;
const ALT = Tile.FloorAlt;
const WALL = Tile.Wall;

/** Wind-blown outline: a big rough field with bays; the crest of the surrounding dunes is its rim. */
function field(s: Board, k = 1): void {
  const { w, h, rng } = s;
  s.disc(w / 2, h / 2, w * 0.46 * k, h * 0.44 * k, F, { rough: 3.4 });
  for (const [u, v, a, b] of [[0.2, 0.26, 0.16, 0.2], [0.8, 0.3, 0.17, 0.22], [0.2, 0.74, 0.16, 0.2], [0.79, 0.74, 0.17, 0.2]]) {
    s.disc(w * (u + rng.range(-0.03, 0.03)), h * (v + rng.range(-0.03, 0.03)), w * a, h * b, F, { rough: 2.4 });
  }
}
/** Bed rock breaking through: a hard two-lobed block that never moves. */
function rock(s: Board, x: number, y: number, r: number): void {
  const { rng } = s;
  s.shard(x, y, r, r * 0.8, 7, WALL, 0.25);
  s.shard(x + r * rng.pick([-0.8, 0.8]), y + r * 0.4, r * 0.65, r * 0.6, 6, WALL, 0.25);
}

export function sicheln(s: Board): void {
  const { w, h, rng, c, n } = s;
  field(s);
  const dir = n.wind;
  const cols = 3;
  const list: { x: number; y: number; r: number }[] = [];
  for (let i = 0; i < cols; i++) {
    for (let k = 0; k < 2; k++) {
      const x = w * (0.2 + i * 0.29) + rng.range(-1.4, 1.4);
      const y = h * ((i % 2 === 0 ? 0.33 : 0.24) + k * (i % 2 === 0 ? 0.36 : 0.5)) + rng.range(-1, 1);
      if (i === 1 && k === 0 && s.doors % 2 === 1 && rng.chance(0.4)) continue;
      list.push({ x, y, r: rng.range(3.4, 5) });
    }
  }
  const sinks = rng.shuffle(list.map((_, i) => i)).slice(0, rng.int(2, 3));
  list.forEach((d, i) => s.barchan(d.x, d.y, d.r, dir + rng.range(-0.25, 0.25), sinks.includes(i) ? rng.range(2.5, 3.2) : 0));
  rock(s, w * 0.5, h * rng.range(0.48, 0.53), rng.range(2, 2.6));
  const mid = { x: w * 0.5, y: h * 0.62 };
  c.landmark = { x: w * rng.range(0.34, 0.4), y: h * 0.52 };
  s.caravan([{ x: w * 0.5, y: h - 4 }, { x: w * 0.55, y: h * 0.7 }, { x: w * 0.62, y: h * 0.5 }, { x: w * 0.5, y: h * 0.36 }, { x: w * 0.5, y: 5 }], 2.8);
  s.caravan([{ x: w * 0.55, y: h * 0.68 }, { x: w * 0.36, y: h * 0.6 }, { x: w * 0.12, y: h * 0.52 }], 2.2);
  s.area('heart', w * 0.62, h * 0.52, 6, 5);
  s.area('glade', mid.x - w * 0.14, h * 0.5, 5, 4);
  s.nook(w * 0.1, h * 0.52, 2.6);
  s.nook(w * 0.9, h * rng.range(0.4, 0.6), 2.6);
  s.disc(w * 0.1, h * 0.52, 4, 3.4, F, { over: [WALL], rough: 1 });
  s.disc(w * 0.9, h * 0.5, 4, 3.6, F, { over: [WALL], rough: 1 });
  c.scenes.push({ x: w * 0.28, y: h * 0.86, r: 2.2 }, { x: w * 0.74, y: h * 0.84, r: 2.2 });
  n.devils.push({ x: w * 0.38, y: h * 0.42 }, { x: w * 0.68, y: h * 0.62 }, { x: w * 0.8, y: h * 0.3 });
  c.spawn = { x: w * 0.5, y: h - 5 };
  s.exitsAt({ one: rng.range(0.4, 0.6), two: [0.28, 0.74], three: [0.2, 0.5, 0.8] }, (x) => s.northRow(x) + 1);
}

export function windgasse(s: Board): void {
  const { w, h, rng, c, n } = s;
  field(s);
  const tilt = rng.range(0.05, 0.1);
  // two long dunes from the south-west to the north-east; they never touch the rim
  const a = [{ x: w * 0.3, y: h * 0.87 }, { x: w * (0.27 + tilt), y: h * 0.62 }, { x: w * 0.36, y: h * 0.4 }, { x: w * (0.33 + tilt), y: h * 0.17 }];
  const b = [{ x: w * 0.63, y: h * 0.84 }, { x: w * (0.6 + tilt), y: h * 0.6 }, { x: w * 0.7, y: h * 0.38 }, { x: w * (0.66 + tilt), y: h * 0.16 }];
  const wide = rng.range(3.6, 4.6);
  s.seif(a, wide);
  s.seif(b, wide);
  // saddles: two in each dune, never opposite each other
  const cut = (list: { x: number; y: number }[], v: number): void => {
    const y = h * v;
    let x = list[0].x;
    for (const p of s.curve(list)) if (Math.abs(p.y - y) < 1.2) x = p.x;
    s.stroke([{ x: x - 5, y: y + 1.5 }, { x: x + 5, y: y - 1.5 }], 3.4, F, { over: [WALL] });
  };
  cut(a, rng.range(0.3, 0.36));
  cut(a, rng.range(0.64, 0.7));
  cut(b, rng.range(0.46, 0.52));
  cut(b, rng.range(0.22, 0.27));
  // lee hollows on the down-wind side
  s.quicksand(w * 0.5, h * rng.range(0.3, 0.36), rng.range(2.8, 3.4));
  s.quicksand(w * 0.83, h * rng.range(0.6, 0.66), rng.range(2.6, 3.2));
  if (rng.chance(0.6)) s.quicksand(w * 0.17, h * 0.42, 2.6);
  rock(s, w * 0.49, h * 0.58, 1.9);
  rock(s, w * 0.86, h * 0.36, 1.9);
  s.caravan([{ x: w * 0.47, y: h - 4 }, { x: w * 0.44, y: h * 0.74 }, { x: w * 0.55, y: h * 0.48 }, { x: w * 0.5, y: h * 0.2 }, { x: w * 0.5, y: 5 }], 2.8);
  c.landmark = { x: w * 0.17, y: h * rng.range(0.56, 0.62) };
  s.area('heart', w * 0.5, h * 0.44, 6, 5);
  s.area('glade', w * 0.82, h * 0.48, 4, 5);
  s.nook(w * 0.16, h * 0.24, 2.6);
  s.nook(w * 0.84, h * 0.82, 2.6);
  c.scenes.push({ x: w * 0.18, y: h * 0.78, r: 2.2 }, { x: w * 0.84, y: h * 0.2, r: 2 });
  n.devils.push({ x: w * 0.5, y: h * 0.42 }, { x: w * 0.8, y: h * 0.48 }, { x: w * 0.2, y: h * 0.5 });
  c.spawn = { x: w * 0.47, y: h - 5 };
  s.exitsAt({ one: rng.pick([0.5, 0.8]), two: [0.2, 0.52], three: [0.18, 0.5, 0.84] }, (x) => s.northRow(x) + 1);
}

export function senke(s: Board): void {
  const { w, h, rng, c, n } = s;
  field(s, 1.02);
  const cx = w * 0.5 + rng.range(-3.5, 3.5);
  const cy = h * 0.48;
  const rx = Math.min(w * rng.range(0.24, 0.31), 14);
  const ry = Math.min(h * rng.range(0.26, 0.32), 11);
  // the crest around the bowl, broken by four saddles of different width
  const a0 = rng.range(-0.3, 0.3);
  s.ring(cx, cy, rx, ry, 2.6, WALL);
  for (const [k, wide] of [[0, 4], [1, 3], [2, 5], [3, 3.2]] as const) {
    const a = a0 + Math.PI / 2 + (k * Math.PI) / 2 + rng.range(-0.25, 0.25);
    s.stroke([{ x: cx + Math.cos(a) * (rx - 4), y: cy + Math.sin(a) * (ry - 3.4) }, { x: cx + Math.cos(a) * (rx + 4), y: cy + Math.sin(a) * (ry + 3.6) }], wide, F, { over: [WALL] });
  }
  s.disc(cx, cy, rx - 1.6, ry - 1.6, F);
  s.disc(cx, cy, rx * 0.62, ry * 0.62, ALT, { rough: 1 });
  // mud plates turned to sand: a crescent of quicksand around half of the well
  const q = rng.range(0, 6.28);
  for (const o of [-0.62, 0.62]) s.quicksand(cx + Math.cos(q + o) * rx * 0.56, cy + Math.sin(q + o) * ry * 0.56, rng.range(2.5, 3));
  s.quicksand(w * rng.pick([0.13, 0.87]), h * 0.7, 2.6);
  // smaller dunes on the outer walk close the view lines
  for (const [u, v] of [[0.14, 0.34], [0.87, 0.4], [0.3, 0.86], [0.74, 0.84]]) s.barchan(w * u, h * v, rng.range(2.6, 3.3), n.wind, 0);
  c.landmark = { x: cx - Math.cos(q) * rx * 0.12, y: cy - Math.sin(q) * ry * 0.12 };
  s.area('heart', cx - Math.cos(q) * rx * 0.5, cy - Math.sin(q) * ry * 0.45, 5, 4);
  s.area('glade', cx, h * 0.86, 5, 3);
  s.nook(w * 0.09, h * 0.52, 2.4);
  s.nook(w * 0.91, h * 0.55, 2.4);
  s.disc(w * 0.09, h * 0.52, 3.6, 3, F, { over: [WALL] });
  s.disc(w * 0.91, h * 0.55, 3.6, 3, F, { over: [WALL] });
  c.scenes.push({ x: w * 0.2, y: h * 0.2, r: 2.2 }, { x: w * 0.8, y: h * 0.19, r: 2.2 });
  n.devils.push({ x: w * 0.15, y: h * 0.6 }, { x: w * 0.85, y: h * 0.25 }, { x: cx, y: cy + 4 });
  s.caravan([{ x: w * 0.5, y: h - 4 }, { x: cx + 1, y: h * 0.76 }, { x: cx, y: cy + ry * 0.5 }], 2.6);
  c.spawn = { x: w * 0.5, y: h - 4.5 };
  s.exitsAt({ one: rng.range(0.44, 0.56), two: [0.26, 0.74], three: [0.2, 0.5, 0.8] }, (x) => s.northRow(x) + 1);
}
