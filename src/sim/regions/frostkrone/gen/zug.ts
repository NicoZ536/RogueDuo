/**
 * Der Gefrorene Zug (E-R2): a paved road and the funeral procession that stopped on it. The people stand in marching
 * order and shape the fight: they block, they do not cover against shots.
 *   hoehenweg   the road runs in an S between a cliff with bays and the valley
 *   kehre       a hairpin on two terraces with a retaining wall and two flights of steps between them
 */
import { Tile } from '../../../api';
import type { Point } from '../../../world/grid';
import { along, lengthOf, type FkSite } from './site';

const F = Tile.Floor;
const ROAD = Tile.FloorAlt;
const WALL = Tile.Wall;
const PIT = Tile.Pit;

/** Pairs in marching order from `t0` to `t1` of the road; the bier with its four bearers at `bier`. */
export function procession(s: FkSite, road: readonly Point[], t0: number, t1: number, bier: number, max = 12): Point {
  const { c, rng } = s;
  const len = lengthOf(road);
  const step = Math.max(3.4 / len, (t1 - t0) / Math.max(1, Math.floor((max - 4) / 2)));
  let n = 0;
  for (let t = t0; t <= t1 && n < max - 4; t += step) {
    if (Math.abs(t - bier) * len < 4) continue;
    const p = along(road, t);
    for (const k of [-1, 1]) {
      // some have fallen out of step
      if (rng.chance(0.1)) continue;
      const d = k * rng.range(1.15, 1.45);
      s.figure(p.x - Math.sin(p.dir) * d, p.y + Math.cos(p.dir) * d, p.dir + rng.range(-0.12, 0.12), rng.range(0.94, 1.06));
      n++;
    }
    if (rng.chance(0.4)) s.put('fk_lantern_procession', p.x - Math.sin(p.dir) * 2.6, p.y + Math.cos(p.dir) * 2.6);
  }
  const b = along(road, bier);
  c.fixtures.unshift({ def: 'fk_bier_empty', x: b.x, y: b.y, rot: b.dir, scale: 1.1 });
  for (const u of [-1, 1]) for (const v of [-1, 1]) s.figure(b.x + Math.cos(b.dir) * 1.7 * u - Math.sin(b.dir) * 1.25 * v, b.y + Math.sin(b.dir) * 1.7 * u + Math.cos(b.dir) * 1.25 * v, b.dir);
  return b;
}

export function hoehenweg(s: FkSite): void {
  const { w, h, rng, c } = s;
  const amp = rng.range(0.07, 0.11);
  const road = s.curve([{ x: 5, y: h * 0.68 }, { x: w * 0.24, y: h * (0.6 + amp) }, { x: w * 0.48, y: h * (0.58 - amp) }, { x: w * 0.72, y: h * (0.58 + amp) }, { x: w - 5.5, y: h * 0.5 }], 8);
  s.stroke(road, 9.4, F, { wobble: 1.8 });
  // valley: everything south of the road's shoulder falls away
  const yAt = (x: number): number => {
    let b = road[0];
    for (const p of road) if (Math.abs(p.x - x) < Math.abs(b.x - x)) b = p;
    return b.y;
  };
  s.each((x, y, t) => (t === WALL && y > yAt(x) + 2 ? PIT : t));
  for (let i = 0; i < s.w; i++) for (let y = s.h - 2; y < s.h; y++) s.l.tiles[y * s.w + i] = Tile.Void;
  // bays in the cliff, spurs over the valley
  const bays = [0.2, 0.46, 0.8].map((u) => ({ x: w * (u + rng.range(-0.03, 0.03)), y: 0 }));
  for (const b of bays) {
    b.y = yAt(b.x) - 6;
    s.disc(b.x, b.y, rng.range(3.6, 4.6), 3.2, F, { rough: 1.2 });
    s.stroke([{ x: b.x, y: b.y }, { x: b.x, y: b.y + 4 }], 4.4, F, { wobble: 0.8 });
  }
  // a ledge above the road links two bays: the way past the bier
  s.stroke([{ x: bays[1].x, y: bays[1].y }, { x: (bays[1].x + bays[2].x) / 2, y: Math.min(bays[1].y, bays[2].y) + 0.6 }, { x: bays[2].x, y: bays[2].y }], 3.4, F, { over: [WALL], wobble: 0.7 });
  const spurs = [0.34, 0.62].map((u) => ({ x: w * (u + rng.range(-0.03, 0.03)), y: 0 }));
  for (const p of spurs) {
    p.y = Math.min(h - 4.5, yAt(p.x) + 5.4);
    s.disc(p.x, p.y, 3.8, 2.6, F, { rough: 1, over: [PIT] });
    s.stroke([p, { x: p.x, y: p.y - 3 }], 3.6, F, { over: [PIT] });
  }
  s.landings({ one: 0.8, two: [0.44, 0.84], three: [0.2, 0.52, 0.84] }, () => 4.3, road, [WALL]);
  // a rockfall narrows the road; the bay beside it is the way round
  const fall = along(road, 0.34);
  s.rock(fall.x - 0.6, fall.y + 2.6, 1.7, [F]);
  s.rock(fall.x + 6.2, fall.y - 3, 1.5, [F]);
  s.stroke(road, 4, ROAD, { over: [F] });
  s.ice(spurs[1].x + 3, spurs[1].y - 3.6, 3.6);
  s.ice(bays[0].x + 3, bays[0].y + 3, 3.2);
  c.spawn = { x: 6.5, y: h * 0.68 };
  const b = procession(s, road, 0.24, 0.94, 0.56);
  c.landmark = b;
  s.area('heart', b.x, b.y, 7, 4);
  s.nook(bays[1].x - 1.4, bays[1].y - 0.6);
  s.nook(spurs[0].x, spurs[0].y);
  c.scenes.push({ x: bays[0].x, y: bays[0].y - 0.4, r: 1.8 }, { x: spurs[1].x, y: spurs[1].y + 0.2, r: 1.6 });
  const g = along(road, 0.44);
  s.fire(g.x, g.y - 3.6);
  s.fire(w * 0.9, h * 0.64);
  s.fields.push({ shape: 'circle', ...along(road, 0.72), r: 2.5 });
  const x = along(road, 0.84);
  s.fields.push({ shape: 'rect', x: x.x, y: x.y, r: 1.5, h: 4 });
  if (rng.chance(0.5)) s.fields.push({ shape: 'circle', ...along(road, 0.4), r: 2.3 });
  s.abyss(2, 4);
}

export function kehre(s: FkSite): void {
  const { w, h, rng, c } = s;
  const y0 = h * 0.76;
  const y1 = h * 0.38;
  const road = s.curve([{ x: 5.5, y: y0 }, { x: w * 0.36, y: y0 + 0.6 }, { x: w * 0.68, y: y0 - 0.4 }, { x: w * 0.88, y: h * 0.62 }, { x: w * 0.72, y: y1 + 0.6 }, { x: w * 0.4, y: y1 - 0.6 }, { x: 7, y: y1 + 1 }], 8);
  s.stroke(road, 6.6, F, { wobble: 1.4 });
  s.disc(w * 0.85, h * 0.6, 5.4, 5.6, F, { rough: 1.2 });
  s.disc(8, y1 + 0.6, 4.4, 3.6, F, { rough: 1 });
  // below the lower terrace the slope falls away
  s.each((_x, y, t) => (t === WALL && y > y0 + 1 ? PIT : t));
  for (let i = 0; i < w; i++) for (let y = h - 2; y < h; y++) s.l.tiles[y * w + i] = Tile.Void;
  const spur = { x: w * rng.range(0.44, 0.52), y: h - 4.4 };
  s.disc(spur.x, spur.y, 4, 2.2, F, { rough: 0.8, over: [PIT] });
  // steps through the retaining wall
  const steps = [w * 0.24, w * 0.55].map((x) => Math.round(x + rng.range(-1.5, 1.5)));
  for (const x of steps) s.rect(x - 1.5, y1 + 2, x + 1.5, y0 - 2, ROAD, { over: [WALL] });
  // chapels cut into the upper cliff
  const bays = [w * 0.28, w * 0.62];
  for (const x of bays) {
    s.disc(x, y1 - 5, 3.4, 2.8, F, { rough: 0.8 });
    s.stroke([{ x, y: y1 - 5 }, { x, y: y1 - 2 }], 3.6, F);
  }
  s.landings({ one: 0.16, two: [0.16, 0.62], three: [0.16, 0.44, 0.76] }, () => 4.3, road.slice(24), [WALL]);
  s.stroke(road, 3.8, ROAD, { over: [F] });
  s.ice(w * 0.88, h * 0.66, 3.6);
  s.ice(w * 0.36, y0 + 1.6, 3.2);
  s.ice(w * 0.48, y1 + 0.8, 3);
  s.rock(w * 0.62, y0 + 2.6, 1.5, [F]);
  s.rock(w * 0.4, y1 + 2.4, 1.4, [F]);
  c.spawn = { x: 6.5, y: y0 };
  const b = procession(s, road, 0.16, 0.95, 0.46, 14);
  c.landmark = b;
  s.area('heart', w * 0.8, h * 0.58, 6, 6);
  s.nook(spur.x, spur.y);
  s.nook(bays[1], y1 - 5.2);
  c.scenes.push({ x: bays[0], y: y1 - 5, r: 1.7 }, { x: 6, y: y1, r: 1.6 });
  s.fire(w * 0.77, h * 0.58);
  s.fire(w * 0.2, y1 - 1.8);
  for (const x of steps) s.fields.push({ shape: 'rect', x: x + 0.5, y: (y0 + y1) / 2, r: 2, h: 2.4 });
  s.fields.push({ shape: 'circle', ...along(road, 0.72), r: 2.4 });
  s.abyss(2, 4);
}
