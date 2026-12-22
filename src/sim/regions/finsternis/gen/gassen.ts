/**
 * Theme fi_auren_gassen — the undamaged city. Streets with fronts on both sides, all of them for one direction.
 *   zeilen    three streets side by side, two lanes between them that never meet at the same height, backyards
 *   markt     the procession street touches a market whose rows of stalls make streets of their own
 *   knick     one street folded twice through the whole room, with narrow passages that cut the folds short
 */
import { F, FRONT, PAVE, WALL, type Board } from './board';

export function zeilen(s: Board): void {
  const { w, h, rng, c } = s;
  const x1 = Math.round(w * 0.15);
  const x2 = Math.round(w * 0.48) + 0.5;
  const x3 = Math.round(w * 0.83);
  const jog = rng.int(3, 4);
  const up = Math.round(h * 0.3);
  const low = Math.round(h * 0.67);
  // the procession street steps aside once, half way
  const main = [{ x: x2, y: h - 4 }, { x: x2, y: h * 0.52 }, { x: x2 + jog, y: h * 0.46 }, { x: x2 + jog, y: 4 }];
  s.stroke(main, 7, F);
  s.stroke([{ x: x1, y: h - 6 }, { x: x1, y: h * 0.5 }, { x: x1 + 2, y: h * 0.42 }, { x: x1 + 2, y: 5 }], 5, F);
  s.stroke([{ x: x3, y: h - 7 }, { x: x3 - 2, y: h * 0.55 }, { x: x3, y: h * 0.3 }, { x: x3, y: 5 }], 5.4, F);
  // cross lanes, broken at the procession street
  s.stroke([{ x: x1, y: up }, { x: x2 + jog, y: up }], 4, F);
  s.stroke([{ x: x2 + jog, y: up + 4 }, { x: x3, y: up + 4 }], 4, F);
  s.stroke([{ x: x1, y: low + 1 }, { x: x2, y: low + 1 }], 4, F);
  s.stroke([{ x: x2, y: low - 3 }, { x: x3 - 1, y: low - 3 }], 4, F);
  // a little square at the end of the eastern street, a smithy yard in the west
  s.disc(x3 - 1, h - 8, 5.4, 4.6, F);
  s.rect(3, h - 9, x1 + 3, h - 4, F, { cut: 2 });
  // backyards: a passage of two cells, then four by four
  const yx = Math.round((x1 + x2) / 2) + 1;
  s.rect(yx - 2, h * 0.42, yx + 2, h * 0.42 + 3, F, { cut: 1 });
  s.rect(yx, h * 0.42 + 3, yx + 1, low, F);
  const zx = Math.round((x2 + jog + x3) / 2);
  s.rect(zx - 2, 4, zx + 2, 7, F, { cut: 1 });
  s.rect(zx - 1, 7, zx, up + 3, F);
  s.stroke(main, 3, PAVE, { over: [F] });
  s.stroke([{ x: x3 - 1, y: h - 8 }, { x: x2, y: h - 7 }], 4, F, { over: [WALL] });
  s.nook(yx, h * 0.42 + 1.4, 2);
  s.nook(zx, 5.6, 2);
  c.landmark = { x: x3 - 1, y: h - 8 };
  s.scene(5, h - 6.4);
  s.scene(x1 + 2, 6);
  s.start(x2, h - 4);
  s.area('entry', x2, h - 5, 4, 3);
  s.area('heart', x2 + jog * 0.5, h * 0.48, 5, 4);
  s.area('glade', x3 - 1, h - 8, 5, 4);
  s.exitsAt({ one: (x2 + jog) / w, two: [(x1 + 2) / w, (x2 + jog) / w], three: [(x1 + 2) / w, (x2 + jog) / w, x3 / w] }, () => 4);
  s.row(x2 + jog + 2.3, h * 0.46 + 3, x2 + jog + 2.3, 7.5);
  s.row(x1 - 1.2, h - 11, x1 - 1.2, h * 0.5 - 0.5);
  s.lamp([x2 - 2.6, low - 1], [x2 + jog - 2.6, up + 2.6], [x1 + 3.4, up - 2.2], [x3 - 1.8, up + 6.6], [x3 - 5, h - 9], [x1 + 1.6, low + 3.4]);
  s.drain([x2 + jog, up + 1.5], [x1 + 1, low + 1], [x3 - 1, low - 3]);
  s.n.bread = { x: x2 - 4.6, y: low + 0.2 };
  s.fix('fi_cart', x3 + 1.2, h * 0.42, 0.5);
  s.fix('fi_statue_headless', x1 + 2, h * 0.36, FRONT);
}

export function markt(s: Board): void {
  const { w, h, rng, c } = s;
  const mx = w * 0.6;
  const my = h * 0.46;
  const px = Math.round(w * 0.27) + 0.5;
  // the market, a little too large for the houses around it
  s.disc(mx, my, 12, 8, F);
  s.rect(mx - 3, my - 10, mx + 3, my, F, { cut: 1 });
  s.disc(mx + 9, my + 5, 4.5, 4, F);
  // the procession street in the west touches it
  const main = [{ x: px, y: h - 4 }, { x: px, y: h * 0.66 }, { x: px + 3, y: h * 0.5 }, { x: px, y: h * 0.32 }, { x: px, y: 4 }];
  s.stroke(main, 7, F);
  // alleys behind the houses
  s.stroke([{ x: px, y: h - 5 }, { x: mx, y: h - 5 }, { x: w - 7, y: h - 7 }, { x: w - 5.5, y: my + 2 }, { x: w - 6, y: 6 }, { x: mx, y: 5 }], 4.4, F);
  s.stroke([{ x: mx - 2, y: my + 6 }, { x: mx - 3, y: h - 5 }], 4, F);
  s.stroke([{ x: 5, y: h - 8 }, { x: 5, y: h * 0.4 }, { x: px, y: h * 0.32 }], 4, F);
  s.stroke([{ x: 5, y: h - 8 }, { x: px, y: h - 7 }], 4, F);
  s.rect(3, 4, 8, 8, F, { cut: 1 });
  s.rect(6, 8, 7, 12, F);
  s.stroke(main, 3, PAVE, { over: [F] });
  s.ring(mx, my, 5.6, 4.4, 1.4, PAVE, { over: [F] });
  s.stroke([{ x: px + 3, y: h * 0.5 }, { x: mx, y: my }], 2.4, PAVE, { over: [F] });
  c.landmark = { x: mx, y: my };
  // two rows of stalls: the aisles of the market
  for (const [dx, dy, rot] of [[-7.5, -4.6, FRONT], [6.6, -5, FRONT], [-6.2, 5.4, -FRONT], [4.4, 5.8, -FRONT], [9.6, 0.4, Math.PI]] as const) if (rng.chance(0.85)) s.fix('fi_market_stall', mx + dx, my + dy, rot + rng.range(-0.15, 0.15));
  s.fix('fi_cart', mx + 9.5, my + 6, 0.8);
  s.nook(5.6, 6, 2.2);
  s.scene(mx + 10, my + 6.4, 2);
  s.scene(w - 6, 6.4, 2);
  s.start(px, h - 4);
  s.area('entry', px, h - 5, 4, 3);
  s.area('heart', mx, my, 11, 7);
  s.exitsAt({ one: px / w, two: [px / w, (mx + 1) / w], three: [px / w, mx / w, (w - 6) / w] }, (x) => s.northRow(x));
  s.row(px - 2.3, h * 0.72, px - 2.3, h * 0.36 + 1);
  s.row(mx - 8, my - 1.8, mx + 1.6, my - 5.2);
  s.lamp([px + 5, h * 0.42], [mx + 7.4, my - 2.6], [mx - 1, my + 7], [w - 7.5, h - 8.4], [px + 2.4, 7], [6.4, h - 9.6], [w - 4.6, 8.6]);
  s.drain([px + 5.5, h * 0.5], [mx - 3, h - 6], [w - 6, my + 1]);
  s.n.bread = { x: mx + 1.4, y: my + 6.6 };
  s.fix('fi_sun_dial', mx + 5.4, my + 1.6, FRONT);
}

export function knick(s: Board): void {
  const { w, h, rng, c } = s;
  const y1 = h - 6;
  const y2 = Math.round(h * 0.5);
  const y3 = 6;
  const west = 7;
  const east = w - 8;
  // the street folds twice
  const main = [{ x: west, y: y1 }, { x: east - 4, y: y1 }, { x: east, y: y1 - 3 }, { x: east, y: y2 + 2 }, { x: east - 3, y: y2 }, { x: west + 3, y: y2 }, { x: west, y: y2 - 2 }, { x: west, y: y3 + 2 }, { x: west + 3, y: y3 }, { x: w * 0.62, y: y3 }];
  s.stroke(main, 5.8, F);
  s.disc(w * 0.62, y3 + 0.5, 6, 4, F);
  // passages through the blocks: short, narrow, and they come out behind somebody
  const a = Math.round(w * rng.range(0.34, 0.4));
  const b = Math.round(w * rng.range(0.6, 0.66));
  s.stroke([{ x: a, y: y1 }, { x: a + 2, y: y2 }], 3.4, F);
  s.stroke([{ x: b + 3, y: y2 }, { x: b, y: y3 }], 3.4, F);
  s.stroke([{ x: w * 0.24, y: y2 }, { x: w * 0.27, y: y3 }], 3, F);
  // courts
  const kx = Math.round(w * 0.5);
  s.rect(kx - 3, y2 + 4, kx + 3, y2 + 7, F, { cut: 1 });
  s.rect(kx, y2 + 2, kx + 1, y2 + 5, F);
  s.rect(kx + 3, y2 + 5, b + 3, y2 + 6, F);
  s.disc(east - 1, y3 + 3, 4.6, 4, F);
  s.stroke([{ x: east - 1, y: y3 + 3 }, { x: w * 0.62, y: y3 + 0.5 }], 3.6, F);
  s.stroke([{ x: east - 1, y: y3 + 4 }, { x: east, y: y2 }], 3, F);
  s.stroke(main, 2.4, PAVE, { over: [F] });
  c.landmark = { x: east - 1, y: y3 + 3 };
  s.nook(kx, y2 + 5.6, 2.4);
  s.scene(west - 1, y3 + 0.6, 2);
  s.scene(east + 1, y1, 2);
  s.start(west, y1);
  s.area('entry', west, y1, 4, 3);
  s.area('heart', w * 0.5, y2, 8, 3);
  s.area('glade', w * 0.62, y3 + 0.5, 6, 4);
  s.exitsAt({ one: 0.62, two: [0.27, 0.62], three: [0.14, 0.4, 0.66] }, (x) => s.northRow(x));
  s.row(w * 0.66, y2 - 1.9, w * 0.66 - 11, y2 - 1.9);
  s.row(w * 0.46, y1 + 1.9, w * 0.46 + 9, y1 + 1.9);
  s.lamp([a - 1.8, y1 - 1.8], [b + 4.8, y2 + 1.9], [east - 1.8, y1 - 5], [west + 2, y2 - 3.6], [w * 0.62 - 4.6, y3 + 2], [kx, y2 + 1.8], [w * 0.28 + 1.4, y3 + 3]);
  s.drain([a + 1.4, y2 + 0.4], [b + 2.4, y2 - 0.4], [east, y2 + 1]);
  s.n.bread = { x: w * 0.3, y: y1 - 1.7 };
  s.fix('fi_cart', w * 0.54, y1 - 1.4, 0.3);
  s.fix('fi_market_stall', w * 0.76, y1 - 1.6, FRONT);
  s.fix('fi_market_stall', w * 0.4, y2 + 1.6, -FRONT);
}
