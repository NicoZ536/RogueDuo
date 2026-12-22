/**
 * „Die Kanzel“ (ab_kanzel, E-f7): platforms for a choir that sings across the void. Octagons on chains, balustrades on
 * a part of their rims — where a rail stands nobody is thrown over.
 *   chor       a half circle of platforms around the largest one
 *   aufgang    platforms like the steps of a stair, from the south to the north
 *   gegenchor  two choirs that face each other, a narrow bridge of song between them
 */
import type { Point } from '../../../world/grid';
import { AbSite, TAU, at, mix } from './site';

/** Balustrade along `share` of the rim, never where a way begins. */
function rails(s: AbSite, p: Point, r: number, share: number, open: readonly Point[]): void {
  const n = 8;
  const rr = r * 0.95;
  const from = s.rng.int(0, 7);
  let left = Math.round(n * share);
  for (let i = 0; i < n && left > 0; i++) {
    const a = ((((from + i * 3) % n) + 0.0) / n) * TAU;
    const x = p.x + Math.cos(a) * rr;
    const y = p.y + Math.sin(a) * rr;
    if (open.some((o) => Math.abs(angle(Math.atan2(o.y - p.y, o.x - p.x) - a)) < 0.62)) continue;
    for (let k = -1; k <= 1; k++) s.rails.push({ x: x - Math.sin(a) * k * 1.25, y: y + Math.cos(a) * k * 1.25, rot: a + Math.PI / 2 });
    left--;
  }
}
function angle(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
/** Wedges of a platform whose floor comes and goes. */
function wedges(s: AbSite, p: Point, r: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TAU;
    s.panels.push({ x: Math.round(p.x + Math.cos(a) * r * 0.62), y: Math.round(p.y + Math.sin(a) * r * 0.62), r: 1.5, h: 1.5 });
  }
}

export function chor(s: AbSite): void {
  const { w, h, rng } = s;
  const c = at(w * 0.5, h * 0.56);
  s.pulpit(c.x, c.y, 8, 2);
  const south = at(c.x, h - 6);
  s.pulpit(south.x, south.y, 4.6, 1.4);
  const side = [at(w * 0.16, h * 0.42), at(w * 0.5, h * 0.2), at(w * 0.84, h * 0.42)];
  side.forEach((p, i) => s.pulpit(p.x, p.y, i === 1 ? 5.4 : 5, 1.6));
  s.span(south, c, 3.2);
  for (const p of side) s.span(p, c, 3);
  // the choir's own way behind the great platform
  s.span(side[0], side[1], 2.4);
  s.span(side[1], side[2], 2.4);
  rails(s, c, 8, 0.4, [south, ...side]);
  rails(s, side[0], 5, 0.5, [c, side[1]]);
  rails(s, side[2], 5, 0.5, [c, side[1]]);
  wedges(s, c, 8, 4);
  s.c.landmark = c;
  s.c.spawn = at(south.x, south.y + 1);
  s.doorways({ one: 0.5, two: [0.3, 0.7], three: [0.18, 0.5, 0.82] }, () => 4.5, side);
  s.area('heart', c.x, c.y, 5, 5);
  for (const p of side) s.area('glade', p.x, p.y, 3.4, 3.4);
  s.nook(side[0].x - 1.4, side[0].y + 1.6, 1.8);
  s.nook(side[2].x + 1.4, side[2].y + 1.6, 1.8);
  s.c.scenes.push({ x: side[1].x + 2.4, y: side[1].y + 1.6, r: 1.8 }, { x: c.x - 4.6, y: c.y + 3.4, r: 1.8 });
  s.bells.push({ x: side[1].x, y: side[1].y, r: 3.8 });
  s.bubbles.push({ x: side[rng.chance(0.5) ? 0 : 2].x, y: side[0].y, r: 3.4 });
}

export function aufgang(s: AbSite): void {
  const { w, h } = s;
  const p = [at(w * 0.3, h - 7.5), at(w * 0.7, h * 0.68), at(w * 0.29, h * 0.43), at(w * 0.7, h * 0.25)];
  const r = [5.6, 7, 7.2, 6];
  p.forEach((q, i) => s.pulpit(q.x, q.y, r[i], 1.7));
  for (let i = 1; i < 4; i++) s.span(p[i - 1], p[i], 3.2);
  // the way of the acolytes: straight up on one side, narrow
  s.span(p[0], p[2], 2.3);
  s.span(p[1], p[3], 2.3);
  rails(s, p[1], r[1], 0.4, [p[0], p[2], p[3]]);
  rails(s, p[2], r[2], 0.4, [p[1], p[3], p[0]]);
  rails(s, p[3], r[3], 0.3, [p[2], p[1], at(p[3].x, 0)]);
  wedges(s, p[2], r[2], 4);
  s.c.landmark = p[2];
  s.c.spawn = at(p[0].x, p[0].y + 2);
  s.doorways({ one: 0.68, two: [0.3, 0.72], three: [0.2, 0.48, 0.76] }, () => 4.5, [p[3], at(p[2].x, p[2].y - 3)]);
  s.area('heart', p[2].x, p[2].y, 4.6, 4.6);
  s.area('glade', p[1].x, p[1].y, 4.6, 4.6);
  s.area('glade', p[3].x, p[3].y, 4, 4);
  s.nook(p[1].x + 3.4, p[1].y + 2.4, 1.9);
  s.nook(p[2].x - 3.6, p[2].y - 2, 1.9);
  s.c.scenes.push({ x: p[3].x + 3, y: p[3].y + 2.4, r: 1.8 }, { x: p[1].x - 1, y: p[1].y + 4.2, r: 1.8 });
  s.bells.push({ x: p[1].x, y: p[1].y, r: 4 });
  s.bubbles.push({ x: p[3].x, y: p[3].y, r: 3.6 });
  s.hang('ab_chain_link_giant', w * 0.16, h * 0.68, 1.7, 0.4);
}

export function gegenchor(s: AbSite): void {
  const { w, h } = s;
  const a = at(w * 0.24, h * 0.5);
  const b = at(w * 0.76, h * 0.5);
  const south = at(w * 0.5, h - 6.5);
  const north = at(w * 0.5, h * 0.2);
  s.pulpit(a.x, a.y, 7.2, 1.8);
  s.pulpit(b.x, b.y, 7.2, 1.8);
  s.pulpit(south.x, south.y, 4.8, 1.4);
  s.pulpit(north.x, north.y, 4.8, 1.4);
  s.span(a, b, 2.6);
  s.span(south, mix(south, a, 0.75), 3);
  s.span(south, mix(south, b, 0.75), 3);
  s.span(north, mix(north, a, 0.75), 3);
  s.span(north, mix(north, b, 0.75), 3);
  s.pair(at(a.x - 3.4, a.y + 0.5), at(b.x + 3.4, b.y + 0.5));
  rails(s, a, 7.2, 0.4, [b, south, north]);
  rails(s, b, 7.2, 0.4, [a, south, north]);
  wedges(s, a, 7.2, 3);
  s.c.landmark = b;
  s.c.spawn = at(south.x, south.y + 1);
  s.doorways({ one: 0.5, two: [0.3, 0.7], three: [0.2, 0.5, 0.8] }, () => 4.5, [north, at(a.x, a.y - 4), at(b.x, b.y - 4)]);
  s.area('heart', b.x, b.y, 4.6, 4.6);
  s.area('glade', a.x, a.y, 4.6, 4.6);
  s.area('glade', north.x, north.y, 3, 3);
  s.nook(a.x - 2, a.y - 3.6, 1.8);
  s.nook(b.x + 2, b.y + 3.6, 1.8);
  s.c.scenes.push({ x: north.x + 2.2, y: north.y + 1.8, r: 1.7 }, { x: a.x - 2, y: a.y + 4, r: 1.8 });
  s.bells.push({ x: b.x, y: b.y, r: 4.2 });
  s.bubbles.push({ x: w * 0.5, y: h * 0.5, r: 3 });
}
