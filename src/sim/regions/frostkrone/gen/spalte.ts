/**
 * Die Gletscherspalten (E-R3): ground in pieces. Between two pieces there is always a snow bridge that breaks and a rib
 * of old ice that does not; the thin plates lie at the edges, where the short cuts are.
 *   schollen   three or four floes around a chasm
 *   zunge      one glacier tongue, cut through by crevasses
 */
import { Tile } from '../../../api';
import type { Point } from '../../../world/grid';
import type { FkSite } from './site';

const F = Tile.Floor;
const PIT = Tile.Pit;
const PLANK = Tile.Bridge;
const AIR = [PIT] as const;

function shell(s: FkSite): void {
  s.air();
  // in the cave the chasm ends at rock instead of sky
  if (s.cave) s.l.tiles.fill(Tile.Wall);
  if (s.cave) s.disc(s.w / 2, s.h / 2, s.w * 0.49, s.h * 0.49, PIT, { rough: 2.5 });
}
/** Snow bridge on one side of the axis a–b, the rib on the other. */
function crossing(s: FkSite, a: Point, b: Point, spread: number, flip: boolean): void {
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const nx = -(b.y - a.y) / d;
  const ny = (b.x - a.x) / d;
  const k = flip ? -spread : spread;
  const run = (off: number, width: number, tile: number): Point[] => {
    const p = { x: a.x + nx * off, y: a.y + ny * off };
    const q = { x: b.x + nx * off, y: b.y + ny * off };
    const cells: Point[] = [];
    const n = Math.ceil(d * 2);
    for (let i = 0; i <= n; i++) {
      const x = p.x + ((q.x - p.x) * i) / n;
      const y = p.y + ((q.y - p.y) * i) / n;
      if (s.get(Math.floor(x), Math.floor(y)) === PIT) cells.push({ x, y });
    }
    s.stroke([p, q], width, tile, { over: AIR });
    return cells;
  };
  run(-k, 3.4, F);
  const gap = run(k, 2.3, PLANK);
  if (gap.length === 0) return;
  const m = gap[gap.length >> 1];
  s.put('fk_ice_bridge', m.x, m.y, Math.atan2(b.y - a.y, b.x - a.x));
  // one circle per 2.5 m of the bridge
  for (let i = 0; i < gap.length; i += 5) s.thin.push({ x: gap[i].x, y: gap[i].y, r: 2.2 });
}

export function schollen(s: FkSite): void {
  const { w, h, rng, c } = s;
  shell(s);
  const isle = (u: number, v: number, rx: number, ry: number): Point => {
    const p = { x: w * u + rng.range(-0.8, 0.8), y: h * v + rng.range(-0.6, 0.6) };
    s.disc(p.x, p.y, rx, ry, F, { rough: 2 });
    return p;
  };
  const south = isle(0.48, 0.8, w * 0.2, h * 0.15);
  const west = isle(0.21, 0.47, w * 0.15, h * 0.19);
  const east = isle(0.79, 0.5, w * 0.16, h * 0.2);
  const north = isle(0.52, 0.19, w * 0.2, h * 0.12);
  crossing(s, south, west, 2.7, rng.chance(0.5));
  crossing(s, south, east, 2.7, rng.chance(0.5));
  crossing(s, west, north, 2.6, rng.chance(0.5));
  crossing(s, east, north, 2.6, rng.chance(0.5));
  // a last floe in the middle of the chasm: only a bridge leads there
  const mid = { x: w * 0.5, y: h * 0.49 };
  s.disc(mid.x, mid.y, 3.4, 2.7, F, { rough: 0.6, over: AIR });
  crossing(s, mid, rng.chance(0.5) ? west : east, 1.8, rng.chance(0.5));
  s.exitsAt({ one: 0.52, two: [0.4, 0.64], three: [0.36, 0.52, 0.68] }, (x) => s.northRow(x));
  for (const [p, r] of [[west, 4.6], [east, 4.8], [south, 3.6], [north, 3.6]] as const) s.ice(p.x + rng.range(-2, 2), p.y + rng.range(-1, 1), r);
  for (const p of [west, east]) for (const k of [-1, 1]) s.crack(p.x + k * w * 0.1, p.y + rng.range(-3, 3), 2);
  s.crack(north.x + rng.pick([-1, 1]) * w * 0.14, north.y + 1.4, 1.9);
  c.spawn = { x: south.x, y: south.y + 1 };
  s.area('heart', east.x, east.y, 5, 5);
  s.nook(mid.x, mid.y, 2.2);
  s.nook(west.x - w * 0.09, west.y - 2);
  c.landmark = { x: east.x + 1.4, y: east.y - 1.4 };
  c.scenes.push({ x: west.x, y: west.y + 4, r: 1.8 }, { x: north.x - w * 0.12, y: north.y, r: 1.7 });
  s.fire(west.x + 1.6, west.y - 2.6);
  s.fire(east.x - 3.4, east.y + 3.6);
  if (!s.cave) s.abyss(3, 6);
}

export function zunge(s: FkSite): void {
  const { w, h, rng, c } = s;
  shell(s);
  // the tongue: broad at the bottom, pinched twice
  for (const [u, v, rx, ry] of [[0.5, 0.84, 0.36, 0.14], [0.45, 0.64, 0.38, 0.13], [0.55, 0.42, 0.38, 0.14], [0.48, 0.18, 0.34, 0.13]] as const) s.disc(w * u, h * v, w * rx, h * ry, F, { rough: 2.2 });
  s.rect(w * 0.3, h * 0.2, w * 0.7, h * 0.8, F, { over: AIR });
  const cuts = [0.735, 0.525, 0.3];
  let flip = rng.chance(0.5);
  for (const v of cuts) {
    const y = h * v;
    const bend = rng.range(1.2, 2.2) * (flip ? 1 : -1);
    const cut = s.curve([{ x: 1, y: y + bend }, { x: w * 0.3, y: y - bend * 0.6 }, { x: w * 0.55, y: y + bend * 0.5 }, { x: w * 0.8, y: y - bend }, { x: w - 1, y: y + bend }], 6);
    s.stroke(cut, 3.7, PIT, { over: [F], wobble: 0.6 });
    // the two crossings lie far apart and change sides with every crevasse
    const rib = w * (flip ? 0.27 : 0.7) + rng.range(-1.5, 1.5);
    const snow = w * (flip ? 0.66 : 0.32) + rng.range(-1.5, 1.5);
    s.stroke([{ x: rib, y: y - 4 }, { x: rib + 0.8, y: y + 4 }], 3.4, F, { over: AIR });
    s.stroke([{ x: snow, y: y - 4 }, { x: snow, y: y + 4 }], 2.4, PLANK, { over: AIR });
    s.put('fk_ice_bridge', snow, y, Math.PI / 2);
    s.thin.push({ x: snow, y: y - 1.6, r: 2.2 }, { x: snow, y: y + 1.6, r: 2.2 });
    s.crack(w * (flip ? 0.84 : 0.16), y - 3.4, 2);
    s.crack(w * (flip ? 0.46 : 0.52), y - 3, 1.8);
    flip = !flip;
  }
  s.exitsAt({ one: 0.48, two: [0.32, 0.64], three: [0.28, 0.48, 0.68] }, (x) => s.northRow(x));
  s.ice(w * 0.24, h * 0.63, 4.4);
  s.ice(w * 0.7, h * 0.63, 4.2);
  s.ice(w * 0.74, h * 0.41, 4.6);
  s.ice(w * 0.34, h * 0.42, 4);
  s.ice(w * 0.42, h * 0.18, 3.6);
  c.spawn = { x: w * 0.5, y: h * 0.86 };
  s.area('heart', w * 0.52, h * 0.42, 7, 4);
  s.nook(w * 0.84, h * 0.4);
  s.nook(w * 0.14, h * 0.64);
  c.landmark = { x: w * 0.52, y: h * 0.415 };
  c.scenes.push({ x: w * 0.24, y: h * 0.42, r: 1.8 }, { x: w * 0.78, y: h * 0.84, r: 1.8 });
  s.fire(w * 0.4, h * 0.63);
  s.fire(w * 0.62, h * 0.17);
  if (!s.cave) s.abyss(3, 6);
}
