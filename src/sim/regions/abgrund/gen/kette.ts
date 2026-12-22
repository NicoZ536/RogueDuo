/**
 * „Kettengrube“ (ab_kettengrube, E-f5): one walks on the chains. Links the size of houses, alternately turned, with
 * holes in the middle; anchor rings where the chains are held. Upright rooms.
 *   doppelkette  two chains side by side, cross bridges between them
 *   kreuzung     a chain comes in from each side and meets at one great anchor ring
 *   schlaufe     a single chain that hangs through in a loop
 */
import type { Point } from '../../../world/grid';
import { AbSite, F, PAVE, TAU, at } from './site';

const HALF = Math.PI / 2;

/** A piece of the chain: a link (with its direction) or a round platform. */
interface Node extends Point {
  /** Half axes; a platform has the same twice. */
  a: number;
  b: number;
  dir: number;
}
/** Anchor ring: round platform, wedges of its floor may go. */
function ring(s: AbSite, p: Point, r: number, wedges = 3): Node {
  s.disc(p.x, p.y, r, r, F);
  s.ring(p.x, p.y, r - 1.4, r - 1.4, 1.2, PAVE, { over: [F] });
  s.pieces.push({ kind: 'pulpit', x: p.x, y: p.y, r });
  const from = s.rng.range(0, TAU);
  for (let i = 0; i < wedges; i++) {
    const a = from + (i / wedges) * TAU;
    s.panels.push({ x: Math.round(p.x + Math.cos(a) * (r - 1.6)), y: Math.round(p.y + Math.sin(a) * (r - 1.6)), r: 1.5, h: 1.5 });
  }
  return { ...p, a: r, b: r, dir: 0 };
}
/** One link of the chain; `half` turned links show their narrow side. */
function link(s: AbSite, p: Point, dir: number, a = 5.6, b = 3.9): Node {
  s.link(p.x, p.y, dir, a, b, 2.6);
  return { ...p, a, b, dir };
}
/** How far a piece reaches in a direction. */
function extent(n: Node, dir: number): number {
  return Math.abs(Math.cos(dir - n.dir)) * (n.a - n.b) + n.b;
}
/** Bridge from rim to rim; the holes of the links stay open. */
function tie(s: AbSite, p: Node, q: Node, width = 2.8): void {
  const d = Math.atan2(q.y - p.y, q.x - p.x);
  const e = extent(p, d) - 1.1;
  const f = extent(q, d) - 1.1;
  s.span(at(p.x + Math.cos(d) * e, p.y + Math.sin(d) * e), at(q.x - Math.cos(d) * f, q.y - Math.sin(d) * f), width);
}

export function doppelkette(s: AbSite): void {
  const { w, h, rng } = s;
  const xl = w * 0.24;
  const xr = w * 0.76;
  const south = ring(s, at(w * 0.5, h - 7), 5.2, 0);
  const north = [ring(s, at(xl, 9), 4.9), ring(s, at(xr, 9), 4.9)];
  // each chain: a link along, a link across, the ring that holds it
  const low = [link(s, at(xl, h * 0.72), HALF, 5.2), link(s, at(xr, h * 0.72), HALF, 5.2)];
  const high = [link(s, at(xl, h * 0.46), 0, 5.6), link(s, at(xr, h * 0.46), 0, 5.6)];
  for (let i = 0; i < 2; i++) {
    tie(s, south, low[i], 3);
    tie(s, low[i], high[i], 3);
    tie(s, high[i], north[i], 3);
  }
  // cross ways: one at the height of the middle links, sometimes a second one
  tie(s, high[0], high[1], 2.8);
  if (rng.chance(0.6)) tie(s, north[0], north[1], 2.4);
  s.c.spawn = at(south.x, south.y + 1.4);
  const k = rng.int(0, 1);
  s.pylons.push(at(north[k].x, north[k].y + 1));
  s.c.landmark = at(north[1 - k].x, north[1 - k].y);
  s.doorways({ one: 0.5, two: [0.27, 0.73], three: [0.24, 0.5, 0.76] }, () => 4.5, [at(xl, 8), at(xr, 8)]);
  s.area('heart', high[k].x, high[k].y, 4, 2);
  for (const p of [...low, ...high]) s.area('glade', p.x, p.y, 4.5, 3);
  s.nook(xl - 2.6, low[0].y, 1.6);
  s.nook(xr + 2.6, low[1].y, 1.6);
  s.c.scenes.push({ x: north[1].x + 2.4, y: north[1].y + 2, r: 1.8 }, { x: xl - 4.2, y: high[0].y + 1, r: 1.6 });
  s.bubbles.push({ x: w * 0.5, y: high[0].y, r: 3.2 });
  for (const [x, y, q] of [[w * 0.5, h * 0.6, 1.5], [w * 0.5, h * 0.33, 1.4], [3, h * 0.93, 1.6]]) s.hang('ab_chain_link_giant', x, y, q, rng.range(0, 3));
}

export function kreuzung(s: AbSite): void {
  const { w, h, rng } = s;
  const c = ring(s, at(w * 0.5, h * 0.46), 6.4, 4);
  const south = ring(s, at(w * 0.5 + rng.range(-2, 2), h - 6), 4.6, 0);
  const stem = link(s, at(w * 0.5, h * 0.7), 0, 5, 3.4);
  tie(s, south, stem, 3);
  tie(s, stem, c, 3);
  const ends = [
    link(s, at(w * 0.17, h * 0.27), 0.75, 5, 3.7),
    link(s, at(w * 0.83, h * 0.27), Math.PI - 0.75, 5, 3.7),
    link(s, at(w * 0.16, h * 0.62), HALF, 5.4, 3.7),
    link(s, at(w * 0.84, h * 0.62), HALF, 5.4, 3.7),
  ];
  for (const e of ends) tie(s, c, e, 2.8);
  // the links of one side hang together; one of them has let go
  const loose = rng.chance(0.5);
  if (loose) tie(s, ends[0], ends[2], 2.4);
  else tie(s, ends[1], ends[3], 2.4);
  tie(s, ends[loose ? 3 : 2], stem, 2.4);
  const top = ring(s, at(w * 0.5, 8.6), 4.2, 0);
  tie(s, c, top, 3);
  s.c.landmark = at(c.x, c.y);
  s.pylons.push(at(c.x + 3.6, c.y + 2.6));
  s.c.spawn = at(south.x, south.y + 0.5);
  s.doorways({ one: 0.5, two: [0.28, 0.72], three: [0.2, 0.5, 0.8] }, () => 4.5, [at(ends[0].x - 2, ends[0].y - 2.6), at(ends[1].x + 2, ends[1].y - 2.6), at(top.x, top.y - 2)]);
  s.area('heart', c.x, c.y, 5, 5);
  for (const e of ends) s.area('glade', e.x, e.y, 4, 3);
  s.nook(ends[2].x - 2.4, ends[2].y + 2.4, 1.7);
  s.nook(ends[3].x + 2.4, ends[3].y + 2.4, 1.7);
  s.c.scenes.push({ x: ends[1].x + 2.4, y: ends[1].y + 1.4, r: 1.6 }, { x: top.x + 1.8, y: top.y + 1, r: 1.6 });
  s.bubbles.push({ x: ends[0].x, y: ends[0].y, r: 3.2 }, { x: ends[3].x, y: ends[3].y, r: 3.2 });
  s.hang('ab_chain_link_giant', w * 0.2, h * 0.9, 1.7, 0.9);
  s.hang('ab_chain_link_giant', w * 0.8, h * 0.9, 1.5, 2.2);
}

export function schlaufe(s: AbSite): void {
  const { w, h, rng } = s;
  // the chain hangs through: from the entrance in the south west up, over and down again to the middle
  const start = ring(s, at(w * 0.25, h - 7), 5, 0);
  const way: Node[] = [
    start,
    link(s, at(w * 0.19, h * 0.58), HALF, 5, 3.7),
    link(s, at(w * 0.22, h * 0.31), 0.3, 5.2, 3.7),
    link(s, at(w * 0.53, h * 0.21), 0, 5.4, 3.7),
    link(s, at(w * 0.82, h * 0.34), HALF, 5.2, 3.7),
    link(s, at(w * 0.8, h * 0.6), 0.2, 5, 3.7),
  ];
  const end = ring(s, at(w * 0.7, h - 7), 5.4, 3);
  way.push(end);
  for (let i = 1; i < way.length; i++) tie(s, way[i - 1], way[i], 3);
  // the free middle: a drifting plate, bridges to both arms
  const c: Node = { ...at(w * 0.5, h * 0.47), a: 4.2, b: 3.4, dir: 0 };
  s.shard(c.x, c.y, 4.8, 3.9, { n: 8 });
  tie(s, c, way[1], 2.5);
  tie(s, c, way[3], 2.5);
  if (rng.chance(0.5)) tie(s, c, way[5], 2.4);
  tie(s, start, end, 2.4);
  s.c.landmark = at(end.x, end.y);
  s.pylons.push(at(end.x + 1.5, end.y - 2.6), at(c.x + 1, c.y));
  s.c.spawn = at(start.x, start.y + 1.4);
  s.doorways({ one: 0.54, two: [0.3, 0.76], three: [0.24, 0.52, 0.8] }, () => 4.5, [at(way[2].x, way[2].y - 2.4), at(way[3].x, way[3].y - 2.4), at(way[4].x, way[4].y - 3.4)]);
  s.area('heart', c.x, c.y, 3.4, 3);
  for (let i = 1; i < 6; i++) s.area('glade', way[i].x, way[i].y, 3.6, 3);
  s.nook(way[4].x + 2.4, way[4].y - 1, 1.6);
  s.nook(way[2].x - 3, way[2].y - 1, 1.6);
  s.c.scenes.push({ x: way[5].x + 3, y: way[5].y + 1.6, r: 1.6 }, { x: end.x - 2.2, y: end.y + 2, r: 1.8 });
  s.bubbles.push({ x: way[4].x, y: way[4].y, r: 3.4 }, { x: way[2].x, y: way[2].y, r: 3.2 });
  s.hang('ab_chain_link_giant', w * 0.48, h * 0.7, 1.4, rng.range(0, 3));
}
