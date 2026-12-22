/**
 * „Schwebende Ruinen“ (ab_schwebende_ruinen, E-f4): rooms of a palace without the palace. Islands in the void, tied
 * together by chain bridges; pairs of rift fields are the short cuts.
 *   archipel   a ring of shards around nothing, one of them in the middle of it
 *   prunksaal  one great hall, broken into four pieces that no longer fit together
 *   wendel     islands climbing in a spiral around the remains of a tower
 */
import type { Point } from '../../../world/grid';
import { AbSite, F, PAVE, PIT, TAU, WALL, at, mix } from './site';

export function archipel(s: AbSite): void {
  const { w, h, rng } = s;
  const c = at(w * 0.5, h * 0.52);
  const n = rng.int(4, 5);
  const isles: Point[] = [];
  const from = Math.PI / 2;
  for (let i = 0; i < n; i++) {
    const a = from + (i / n) * TAU + (i === 0 ? 0 : rng.range(-0.12, 0.12));
    const p = at(c.x + Math.cos(a) * w * 0.335, c.y + Math.sin(a) * h * 0.33);
    isles.push(p);
    s.shard(p.x, p.y, rng.range(5.6, 7), rng.range(4.6, 5.8), { n: rng.int(7, 9), rough: 0.2 });
  }
  // remains of a mosaic on every other island
  isles.forEach((p, i) => i % 2 === 1 && s.shard(p.x, p.y, 3.6, 2.6, { n: 6, tile: PAVE, over: [F] }));
  s.pieces.length = n;
  for (let i = 0; i < n; i++) {
    const a = isles[i];
    const b = isles[(i + 1) % n];
    // one gap in the ring: that way leads over the middle or through a field
    if (n === 5 && i === 2) continue;
    s.span(mix(a, b, 0.12), mix(a, b, 0.88), i === 0 ? 3 : 2.6);
  }
  s.shard(c.x, c.y, 4.6, 3.8, { n: 8, rough: 0.12 });
  s.area('heart', c.x, c.y, 3.4, 3);
  s.span(mix(isles[0], c, 0.3), c, 2.6);
  s.span(c, mix(c, isles[n - 2], 0.75), 2.6);
  s.pair(mix(isles[1], c, -0.12), mix(isles[n - 1], c, -0.12));
  if (rng.chance(0.6)) s.pair(mix(isles[0], c, -0.02), at(isles[Math.floor(n / 2)].x + 1.5, isles[Math.floor(n / 2)].y + 0.5));
  s.c.landmark = c;
  s.c.spawn = at(isles[0].x, Math.min(h - 5, isles[0].y + 1.5));
  s.doorways({ one: 0.5, two: [0.32, 0.68], three: [0.22, 0.5, 0.78] }, () => 4.5, isles);
  isles.forEach((p, i) => {
    if (i === 0) return;
    s.area('glade', p.x, p.y, 4, 3.4);
    s.c.scenes.push({ x: p.x + (p.x < c.x ? -2.4 : 2.4), y: p.y + 1.4, r: 2 });
  });
  // something out of the way, behind the outermost island
  const o = isles[1].x < isles[n - 1].x ? isles[1] : isles[n - 1];
  const q = at(Math.max(5, o.x - 1), o.y + (o.y < c.y ? 1 : -1) * 9.4);
  if (q.y > 5 && q.y < h - 5) {
    s.isle(q.x, q.y, 3, 6);
    s.span(q, o, 2.2);
    s.nook(q.x, q.y, 1.9);
  } else s.nook(o.x - 3, o.y, 2);
  s.bubbles.push({ x: isles[2].x, y: isles[2].y, r: 3.6 }, { x: mix(isles[0], isles[1], 0.5).x, y: mix(isles[0], isles[1], 0.5).y, r: 3.2 });
}

export function prunksaal(s: AbSite): void {
  const { w, h, rng } = s;
  // the hall as it was: a long rectangle — as four pieces, each shifted and turned a little
  const x0 = Math.round(w * 0.14);
  const x1 = Math.round(w * 0.86);
  const y0 = Math.round(h * 0.2);
  const y1 = Math.round(h * 0.84);
  const mx = Math.round(w * rng.range(0.44, 0.54));
  const my = Math.round(h * 0.5);
  s.plaza(x0, my + 2, mx - 2, y1, 2, 2);
  s.plaza(mx + 2, my + 1 + rng.int(0, 1), x1 + 1, y1 - 2, 2, 3);
  s.plaza(x0 - 1, y0 + 1, mx - 3, my - 2, 2, 3);
  s.plaza(mx + 1, y0 - 1, x1, my - 3, 2, 2);
  // bare ground where the paving has come off
  for (const [u, v] of [[0.3, 0.68], [0.7, 0.66], [0.3, 0.34], [0.7, 0.32]]) s.shard(w * u, h * v, rng.range(3, 4.4), rng.range(2.4, 3.2), { n: 7, tile: F, over: [PAVE] });
  s.pieces.length = 4;
  // walls of the hall that are still standing (free, broken off at both ends)
  const wall = (ax: number, ay: number, bx: number, by: number): void => s.stroke([at(ax, ay), at(bx, by)], 1.3, WALL, { over: [F, PAVE, PIT] });
  wall(x0 + 0.5, y0 + 4, x0 + 0.5, my - 4);
  wall(x1 - 0.5, my + 4, x1 - 0.5, y1 - 5);
  wall(mx + 5, y0, mx + 9, y0);
  // the cracks: two hold together, two are bridged
  s.neck([at(mx - 5, my + 4), at(mx - 5.6, my - 4)], 4, F);
  s.span(at(mx - 4, h * 0.7), at(mx + 5, h * 0.68), 3);
  s.span(at(mx + 8, my + 4), at(mx + 9, my - 5), 2.6);
  s.neck([at(mx - 5, y0 + 4.5), at(mx + 4, y0 + 3.6)], 3.6, F);
  s.pair(at(x0 + 3, y1 - 3), at(x1 - 3.4, y0 + 3.4));
  if (rng.chance(0.5)) s.pair(at(x0 + 3.4, y0 + 7), at(x1 - 4, y1 - 6));
  s.c.spawn = at(mx - 8, Math.min(h - 5, y1 - 1.5));
  s.doorways({ one: 0.7, two: [0.28, 0.72], three: [0.22, 0.52, 0.8] }, () => 4.5, [at(w * 0.28, y0 + 4), at(mx + 4, y0 + 3.6), at(w * 0.76, y0 + 3)]);
  s.c.landmark = at(mx + 9, my + 7);
  s.area('heart', mx + 8, my + 7, 5, 4);
  s.area('glade', w * 0.3, h * 0.34, 5, 4);
  s.area('glade', w * 0.72, h * 0.32, 5, 4);
  s.area('glade', w * 0.3, h * 0.68, 5, 4);
  // columns in two rows, as far as there is still floor under them
  for (let x = x0 + 5; x < x1 - 2; x += 6) for (const y of [y0 + 4, my + 6]) if (Math.abs(x - mx) > 4 && Math.abs(x - s.c.spawn.x) > 3.4) s.put(rng.chance(0.5) ? 'ab_ruin_wall_tilted' : 'ab_crystal_spire', x, y, 0, 0.8);
  const o = at(4.5, h * 0.52);
  s.isle(o.x, o.y, 2.8, 6);
  s.span(o, at(x0 + 4, my + 5), 2.2);
  s.nook(o.x, o.y, 1.8);
  s.c.scenes.push({ x: x1 - 4, y: y1 - 6, r: 2.2 }, { x: x0 + 4, y: y0 + 5, r: 2.2 });
  s.bubbles.push({ x: mx - 6, y: my, r: 3.4 }, { x: w * 0.7, y: h * 0.3, r: 3.6 });
}

export function wendel(s: AbSite): void {
  const { w, h, rng } = s;
  const c = at(w * 0.5, h * 0.5);
  // islands on a spiral: every one a step further in, the last one carries the tower
  const n = 6;
  const pts: Point[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const a = Math.PI * 0.62 + t * TAU * 0.86;
    const k = 0.38 - t * 0.1;
    pts.push(at(c.x + Math.cos(a) * w * k, c.y + Math.sin(a) * h * (k + 0.01)));
  }
  pts.forEach((p, i) => s.shard(p.x, p.y, rng.range(4.8, 6) + (i === 0 ? 1 : 0), rng.range(4, 5), { n: rng.int(6, 8) }));
  for (let i = 1; i < n; i++) s.span(mix(pts[i - 1], pts[i], 0.15), mix(pts[i - 1], pts[i], 0.85), i % 2 === 0 ? 3 : 2.6);
  // the tower
  s.pulpit(c.x, c.y, 5.4, 1.8);
  s.span(pts[n - 1], c, 3);
  s.span(pts[1], c, 2.6);
  s.pair(at(pts[0].x + 2.6, pts[0].y - 1), at(pts[3].x + 1, pts[3].y - 0.4));
  if (rng.chance(0.6)) s.pair(at(pts[2].x - 1.6, pts[2].y), at(pts[4].x + 1.4, pts[4].y + 0.4));
  s.c.landmark = c;
  s.area('heart', c.x, c.y, 4, 4);
  for (let i = 1; i < n; i++) s.area('glade', pts[i].x, pts[i].y, 3.4, 3);
  s.c.spawn = at(pts[0].x, Math.min(h - 5, pts[0].y + 1));
  s.doorways({ one: 0.5, two: [0.34, 0.7], three: [0.2, 0.5, 0.78] }, () => 4.5, pts.slice(1));
  s.nook(pts[4].x + 2, pts[4].y + 1.4, 2);
  s.nook(pts[2].x - 2, pts[2].y - 1, 2);
  s.c.scenes.push({ x: pts[3].x, y: pts[3].y + 1.5, r: 2 }, { x: pts[1].x - 1.5, y: pts[1].y + 1, r: 2 }, { x: pts[5].x, y: pts[5].y, r: 2 });
  s.bubbles.push({ x: pts[3].x, y: pts[3].y, r: 3.6 }, { x: mix(pts[1], pts[2], 0.5).x, y: mix(pts[1], pts[2], 0.5).y, r: 3.2 });
}
