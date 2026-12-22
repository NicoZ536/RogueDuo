/**
 * „Der Rand“ (ab_rand, E-f3): where the palace quarter ends. One heavy body of ground with a torn edge, terraces of
 * paving running along the break, pieces that have already come off drifting in front of it.
 *   abbruch    the body lies in the south west, the break runs diagonally through the room
 *   landzunge  a hook of ground around a bay of nothing, the isle lies inside the hook
 *   terrassen  three plates that have slipped against each other, stairs of rubble between them
 */
import type { Point } from '../../../world/grid';
import { AbSite, F, PAVE, PIT, at, mix } from './site';

/** Torn edge between two points: a zigzag with uneven teeth. */
function tear(s: AbSite, a: Point, b: Point, teeth: number, depth: number): Point[] {
  const out: Point[] = [a];
  const nx = -(b.y - a.y);
  const ny = b.x - a.x;
  const len = Math.hypot(nx, ny);
  for (let i = 1; i < teeth; i++) {
    const m = mix(a, b, (i + s.rng.range(-0.25, 0.25)) / teeth);
    const d = (i % 2 === 0 ? -1 : 1) * depth * s.rng.range(0.45, 1);
    out.push({ x: m.x + (nx / len) * d, y: m.y + (ny / len) * d });
  }
  out.push(b);
  return out;
}

export function abbruch(s: AbSite): void {
  const { w, h, rng } = s;
  // body: everything south west of the tear
  const edge = tear(s, at(w * 0.52, 4), at(w - 4, h * 0.82), rng.int(6, 8), 2.4);
  s.poly([at(2, 5), at(w * 0.16, 2.5), at(w * 0.36, 3.5), ...edge, at(w - 6, h - 3), at(w * 0.72, h - 2.5), at(w * 0.4, h - 3.5), at(w * 0.14, h - 2.5), at(2.5, h * 0.7), at(4.5, h * 0.45)], F);
  s.pieces.push({ kind: 'shard', x: w * 0.36, y: h * 0.55, r: Math.min(w, h) * 0.36 });
  // terraces parallel to the break
  for (const [k, wd] of [[5.2, 2.2], [11.5, 3]] as const) s.band(edge.map((p) => at(p.x - k * 0.86, p.y + k * 0.5)), wd);
  // notches from the south and the west: the body is no slab
  s.shard(w * 0.27, h - 3, 3.4, 4.2, { n: 5, tile: PIT, over: [F, PAVE] });
  s.shard(3, h * 0.4, 4, 2.6, { n: 5, tile: PIT, over: [F, PAVE] });
  s.pieces.length = 1;
  // a hole in the middle: the first of the wounds
  s.shard(w * 0.36, h * 0.6, 2.6, 1.9, { n: 6, tile: PIT, over: [F, PAVE] });
  s.pieces.length = 1;
  // drifting pieces
  const i1 = at(w * 0.84, h * 0.24);
  s.isle(i1.x, i1.y, rng.range(3.6, 4.4));
  s.span(i1, at(w * 0.58, h * 0.36));
  s.nook(i1.x + 0.6, i1.y - 0.4, 2.2);
  if (rng.chance(0.55)) {
    const i2 = at(w * 0.9, h * 0.47);
    s.isle(i2.x, i2.y, 2.8, 6);
    s.span(i2, i1, 2.2);
    s.hang('ab_floating_rock', i2.x + 2.6, i2.y + 3, 1.3);
  }
  s.c.spawn = at(w * 0.52, h - 5);
  s.exitsAt({ one: 0.3, two: [0.18, 0.42], three: [0.12, 0.28, 0.45] }, (x) => s.northRow(x));
  s.c.landmark = at(w * 0.26, h * 0.34);
  s.area('heart', w * 0.42, h * 0.42, 6, 5);
  s.area('glade', w * 0.66, h * 0.76, 5, 4);
  s.area('glade', w * 0.18, h * 0.76, 4, 4);
  s.c.scenes.push({ x: w * 0.14, y: h * 0.72, r: 2.4 }, { x: w * 0.8, y: h * 0.86, r: 2.2 }, { x: w * 0.46, y: h * 0.24, r: 2 });
  s.bubbles.push({ x: w * 0.54, y: h * 0.56, r: 3.6 });
  s.nook(w * 0.1, h * 0.58, 2.2);
}

export function landzunge(s: AbSite): void {
  const { w, h, rng } = s;
  // the hook: from the entrance in the south west around the bay to the north east
  const line = s.curve([at(w * 0.2, h - 6), at(w * 0.14, h * 0.5), at(w * 0.24, h * 0.24), at(w * 0.5, h * 0.18), at(w * 0.78, h * 0.26), at(w * 0.86, h * 0.52), at(w * 0.74, h * 0.76)], 6);
  for (let i = 0; i < line.length; i += 3) s.shard(line[i].x, line[i].y, rng.range(5, 6.6), rng.range(4.2, 5.4), { n: 6 });
  s.neck(line, 6.4);
  s.pieces.length = 0;
  s.pieces.push({ kind: 'shard', x: w * 0.24, y: h * 0.3, r: 5 }, { kind: 'shard', x: w * 0.82, y: h * 0.4, r: 5 });
  s.shard(w * 0.2, h - 6, 7, 4.2);
  s.band(line, 2.4);
  // the isle in the bay: two bridges make it the short way through the room
  const c = at(w * 0.5, h * 0.56);
  s.isle(c.x, c.y, rng.range(5, 6), 8);
  s.span(at(w * 0.2, h * 0.62), c);
  s.span(c, at(w * 0.8, h * 0.58));
  s.c.landmark = c;
  s.area('heart', c.x, c.y, 4, 4);
  // out in front of the hook
  const o = at(w * 0.56, h * 0.86);
  s.isle(o.x, o.y, 3.2, 6);
  s.span(o, at(w * 0.72, h * 0.78), 2.2);
  s.nook(o.x, o.y, 2);
  s.c.spawn = at(w * 0.2, h - 5.5);
  s.exitsAt({ one: 0.62, two: [0.34, 0.74], three: [0.22, 0.48, 0.76] }, (x) => s.northRow(x));
  s.area('glade', w * 0.2, h * 0.32, 4, 4);
  s.area('glade', w * 0.84, h * 0.5, 4, 5);
  s.c.scenes.push({ x: w * 0.1, y: h * 0.38, r: 2 }, { x: w * 0.9, y: h * 0.36, r: 2.2 }, { x: w * 0.86, y: h * 0.7, r: 2 });
  s.bubbles.push({ x: w * 0.5, y: h * 0.2, r: 3.4 });
  s.hang('ab_chain_link_giant', w * 0.36, h * 0.82, 1.7, 0.5);
}

export function terrassen(s: AbSite): void {
  const { w, h, rng } = s;
  // three plates slipped against each other from the south west to the north east
  const p1 = at(w * 0.24, h * 0.68);
  const p2 = at(w * 0.52, h * 0.48);
  const p3 = at(w * 0.78, h * 0.32);
  s.shard(p1.x, p1.y, w * 0.21, h * 0.27, { n: 9 });
  s.shard(p2.x, p2.y, w * 0.17, h * 0.33, { n: 9 });
  s.shard(p3.x, p3.y, w * 0.18, h * 0.24, { n: 9 });
  // the first plate still carries its paving
  s.poly([at(p1.x - 7, p1.y - 3), at(p1.x + 5, p1.y - 5), at(p1.x + 6, p1.y - 1.6), at(p1.x - 6, p1.y + 0.6)], PAVE, [F]);
  s.poly([at(p3.x - 6, p3.y + 1), at(p3.x + 6, p3.y - 2), at(p3.x + 6.4, p3.y + 1), at(p3.x - 5, p3.y + 3.6)], PAVE, [F]);
  // stairs of rubble: narrow necks, two between every pair of plates (one to hold, one to flank)
  s.neck([at(p1.x + 4, p1.y - 3), at(p2.x - 3, p2.y + 1)], 4.2, PAVE);
  s.span(at(p1.x + 4, p1.y + 5), at(p2.x, p2.y + 7), 2.6);
  s.neck([at(p2.x + 2, p2.y - 2), at(p3.x - 4, p3.y + 1)], 4.2, PAVE);
  s.span(at(p2.x + 2, p2.y + 6.5), at(p3.x + 3, p3.y + 3), 2.6);
  s.put('ab_stair_fragment', p1.x + 7.4, p1.y - 6.4, -0.5);
  s.put('ab_stair_fragment', p2.x + 6.6, p2.y - 5.4, -0.5);
  // a piece the third plate has lost
  const o = at(w * 0.87, h * 0.76);
  s.isle(o.x, o.y, 3.8, 7);
  s.span(o, at(p3.x + 3, p3.y + 5), 2.4);
  s.nook(o.x, o.y, 2.2);
  const n = at(w * 0.14, h * 0.22);
  s.isle(n.x, n.y, 4, 7);
  s.span(n, at(p1.x - 2, p1.y - 5), 2.4);
  s.nook(n.x, n.y, 2.4);
  s.c.spawn = at(p1.x, h - 5.5);
  s.shard(p1.x, h - 5.5, 5, 3, { n: 7 });
  s.doorways({ one: 0.76, two: [0.52, 0.82], three: [0.3, 0.56, 0.82] }, () => 4.5, [at(p2.x, p2.y - 7), at(p3.x, p3.y - 2), at(n.x, n.y), at(p2.x + 2, p2.y - 4)]);
  s.c.landmark = at(p2.x + rng.range(-1, 1), p2.y);
  s.area('heart', p2.x, p2.y, 5, 6);
  s.area('glade', p3.x, p3.y, 5, 4);
  s.area('glade', p1.x, p1.y, 6, 4);
  s.c.scenes.push({ x: p1.x - 5, y: p1.y + 3, r: 2.2 }, { x: p3.x + 5, y: p3.y - 2, r: 2.2 }, { x: p2.x - 1, y: p2.y + 8, r: 2 });
  s.bubbles.push({ x: p2.x, y: p2.y + 4, r: 3.4 });
}
