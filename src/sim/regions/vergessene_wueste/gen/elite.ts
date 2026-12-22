/**
 * Duelling grounds of the elites: a round place with four tall pieces in a square (cover and wind shadow), cut into
 * the ground of each theme. No traps here; the ways around the place differ from theme to theme.
 */
import { Tile } from '../../../api';
import type { Board } from './board';

const F = Tile.Floor;
const ALT = Tile.FloorAlt;
const WALL = Tile.Wall;
const PIT = Tile.Pit;
const PLANK = Tile.Bridge;

function square(s: Board, x: number, y: number, k: number, def: string, turn: number): void {
  for (let i = 0; i < 4; i++) {
    const a = turn + Math.PI / 4 + (i * Math.PI) / 2;
    s.fix(def, x + Math.cos(a) * k * 1.15, y + Math.sin(a) * k * 0.92, a + Math.PI);
  }
  s.area('heart', x, y, k + 3, k + 2);
  s.area('glade', x - k - 3, y, 3, 4);
}

/** Dune sea: the place lies in the lee of three crescents that lock into each other. */
export function mulde(s: Board): void {
  const { w, h, rng, c, n } = s;
  const cx = w * 0.5;
  const cy = h * 0.48;
  s.disc(cx, h * 0.5, w * 0.45, h * 0.43, F, { rough: 2.8 });
  s.disc(cx, cy, 12, 10.5, F);
  const a0 = rng.range(0, 6.28);
  for (let i = 0; i < 4; i++) {
    const a = a0 + (i / 4) * Math.PI * 2;
    if (Math.sin(a) > 0.8) continue;
    s.barchan(cx + Math.cos(a) * w * 0.32, cy + Math.sin(a) * h * 0.34, rng.range(3, 3.8), n.wind + rng.range(-0.3, 0.3), i % 2 === 0 ? 2.5 : 0);
  }
  s.disc(cx, cy, 5, 4, ALT, { rough: 1 });
  square(s, cx, cy, 6.4, 'vw_sandstone_pillar', rng.range(-0.2, 0.2));
  s.nook(w * 0.12, h * 0.4, 2.2);
  c.scenes.push({ x: w * 0.16, y: h * 0.7, r: 2 }, { x: w * 0.84, y: h * 0.3, r: 2 });
  n.devils.push({ x: w * 0.2, y: h * 0.5 }, { x: w * 0.8, y: h * 0.6 });
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt({ one: 0.5, two: [0.28, 0.72], three: [0.2, 0.5, 0.8] }, (x) => s.northRow(x) + 1);
}

/** Town: a market place, streets run out of it like spokes. */
export function markt(s: Board): void {
  const { w, h, rng, c } = s;
  const cx = w * 0.5;
  const cy = h * 0.47;
  const a0 = rng.range(0.1, 0.5);
  s.shard(cx, cy, 13.4, 11, 9, F, 0.06);
  s.shard(cx, cy, 8, 6.4, 8, ALT, 0.06);
  const ends: { x: number; y: number }[] = [];
  for (let i = 0; i < 5; i++) {
    const a = a0 + (i / 5) * Math.PI * 2;
    const p = { x: cx + Math.cos(a) * w * 0.44, y: cy + Math.sin(a) * h * 0.45 };
    p.x = Math.max(6, Math.min(w - 6, p.x));
    p.y = Math.max(6, Math.min(h - 6, p.y));
    s.stroke([{ x: cx, y: cy }, p], rng.range(4, 5), F);
    s.disc(p.x, p.y, 3.4, 2.8, F);
    ends.push(p);
  }
  // ring lane behind the first row of houses joins two of the streets
  s.stroke([ends[0], ends[1]], 3, F);
  s.stroke([ends[2], ends[3]], 3, F);
  s.quicksand(ends[4].x, ends[4].y, 2.5);
  s.nook(ends[1].x, ends[1].y, 2);
  c.scenes.push({ x: ends[2].x, y: ends[2].y, r: 2 }, { x: ends[0].x, y: ends[0].y, r: 2 });
  square(s, cx, cy, 6.6, rng.chance(0.5) ? 'vw_statue_scribe' : 'vw_sandstone_pillar', rng.range(-0.3, 0.3));
  s.stroke([{ x: cx, y: cy }, { x: cx, y: h - 4 }], 5, F);
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt({ one: rng.range(0.42, 0.58), two: [0.32, 0.68], three: [0.26, 0.5, 0.74] }, (x) => s.northRow(x));
}

/** Tombs: a domed hall with an ambulatory behind piers. */
export function kuppel(s: Board): void {
  const { w, h, c, rng } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.46) + 0.5;
  const rx = Math.min(w / 2 - 3, 13);
  const ry = h * 0.4;
  s.disc(cx, cy, rx, ry, F);
  // piers between hall and ambulatory
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    s.block(cx + Math.cos(a) * rx * 0.76, cy + Math.sin(a) * ry * 0.76, 0.9, 1.7, a, WALL);
  }
  for (const k of [-1, 1]) {
    s.rect(cx + k * (rx - 1), cy - 2, cx + k * (w / 2 - 2.6), cy + 2, F, { cut: 1 });
    c.scenes.push({ x: cx + k * (w / 2 - 4.4), y: cy, r: 1.6 });
  }
  s.nook(cx + rng.pick([-1, 1]) * (w / 2 - 4.4), cy, 1.8);
  s.disc(cx, cy, 3.6, 3, ALT);
  square(s, cx, cy, Math.min(4.4, ry * 0.46), 'vw_sandstone_pillar', 0);
  s.rect(cx - 3, h - 7, cx + 3, h - 3, F, { cut: 1 });
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt({ one: 0.5, two: [0.36, 0.64], three: [0.28, 0.5, 0.72] }, (x) => s.northRow(x));
}

/** Archive: a round reading room; one rail curves its shelves past the place, a shaft on the other side. */
export function lesering(s: Board): void {
  const { w, h, rng, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.48) + 0.5;
  s.disc(cx, cy, w * 0.37, h * 0.4, F);
  s.rect(5, cy - 4, w - 6, cy + 4, F, { cut: 2 });
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + (i / 6) * Math.PI * 2;
    s.disc(cx + Math.cos(a) * w * 0.36, cy + Math.sin(a) * h * 0.38, 2.4, 2.2, F);
  }
  s.ring(cx, cy, 8, 6.6, 1, ALT, { over: [F] });
  const k = rng.pick([-1, 1]);
  s.rail(cx + k * w * 0.3, cy, 1.5, h * 0.24, Math.PI / 2, 2);
  s.rect(cx - k * w * 0.34 - 1, cy - 3, cx - k * w * 0.34 + 1, cy + 2, PIT, { over: [F] });
  s.rect(cx - k * w * 0.34 - 1, cy - 1, cx - k * w * 0.34 + 1, cy, PLANK, { over: [PIT] });
  square(s, cx, cy, 5.6, 'vw_bookshelf', 0);
  s.nook(cx - k * (w * 0.5 - 6.4), cy + 2, 1.7);
  c.scenes.push({ x: cx, y: cy - h * 0.34, r: 1.8 });
  s.rect(cx - 3, h - 7, cx + 3, h - 3, F, { cut: 1 });
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt({ one: 0.5, two: [0.36, 0.64], three: [0.28, 0.5, 0.72] }, (x) => s.northRow(x));
}

/** Glass desert: a plate held between four crevices. */
export function scheibe(s: Board): void {
  const { w, h, rng, c, n } = s;
  const cx = w * 0.5;
  const cy = h * 0.47;
  s.shard(cx, h * 0.5, w * 0.48, h * 0.46, 8, F, 0.12);
  const a0 = rng.range(0.3, 0.7);
  for (let i = 0; i < 4; i++) {
    const a = a0 + (i / 4) * Math.PI * 2;
    if (Math.sin(a) > 0.85) continue;
    const p = (o: number, r: number): { x: number; y: number } => ({ x: cx + Math.cos(a + o) * r * 1.2, y: cy + Math.sin(a + o) * r });
    s.split(p(-0.34, 12), p(0.34, 12.6), 2.2, i % 2 === 0 ? PIT : WALL, [F]);
    n.shards.push({ ...p(0.75, 11), r: 2.3 });
  }
  s.shard(cx, cy, 9.4, 7.8, 8, F, 0.06);
  s.shard(cx, cy, 5, 4, 7, ALT, 0.08);
  square(s, cx, cy, 6.2, 'vw_obelisk_blank', rng.range(-0.3, 0.3));
  s.nook(w * 0.1 + 1, h * 0.5, 2);
  c.scenes.push({ x: w * 0.14, y: h * 0.62, r: 1.8 }, { x: w * 0.86, y: h * 0.4, r: 1.8 });
  c.spawn = { x: cx, y: h - 5 };
  s.poly([{ x: cx - 4, y: h - 3 }, { x: cx + 4, y: h - 3 }, { x: cx + 4, y: cy }, { x: cx - 4, y: cy }], F, [WALL, PIT]);
  s.exitsAt({ one: 0.5, two: [0.3, 0.7], three: [0.24, 0.5, 0.76] }, (x) => s.northRow(x) + 1);
}
