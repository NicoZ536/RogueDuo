/**
 * Theme vw_stundenarchiv — reading halls that rearrange themselves. Rails cross the walk; the shelves on them open
 * one way and close another every twenty seconds, but never all of them: every hall keeps a way behind the shelves.
 *   lesesaal   a nave with two aisles; three or four rails run across it
 *   uhrwerk    a round hall over the clockwork: gear shafts, bridges, rails like clock hands
 *   magazin    stacks: narrow parallel aisles, carrels at the ends, one cross rail that decides which are open
 */
import { Tile } from '../../../api';
import type { Board } from './board';

const F = Tile.Floor;
const ALT = Tile.FloorAlt;
const WALL = Tile.Wall;
const PIT = Tile.Pit;
const PLANK = Tile.Bridge;
const HALF = Math.PI / 2;

export function lesesaal(s: Board): void {
  const { w, h, rng, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  s.rect(7, 4, w - 8, h - 4, F, { cut: 3 });
  // side chapels along both aisles: the long walls step in and out
  const step = 6.4;
  for (let y = 6, i = 0; y < h - 8; y += step, i++) {
    for (const k of [-1, 1]) {
      const deep = rng.int(2, 4);
      const x = k < 0 ? 7 : w - 8;
      s.rect(x, y, x + k * deep, y + 3.4, F, { cut: 1 });
      if ((i + (k > 0 ? 1 : 0)) % 2 === 0) {
        s.nook(x + k * (deep - 1), y + 2, 1.7);
        c.scenes.push({ x: x + k * (deep - 1), y: y + 2, r: 1.6 });
      }
    }
  }
  // arcades between nave and aisles: broken walls, never in line with a rail
  const arc = Math.min(8, w * 0.2);
  const rails = h > 27 ? 4 : 3;
  const gap = (h - 18) / rails;
  for (let i = 0; i < rails; i++) {
    const y = Math.round(10.4 + gap * (i + 0.5));
    const dir = i % 2 === 0 ? 0 : Math.PI;
    s.rail(cx + (i % 2 === 0 ? -1 : 1) * (arc * 0.28), y, arc * 0.78, 1.5, dir, 2);
    for (const k of [-1, 1]) if (i < rails - 1) s.rect(cx + k * arc - 0.5, y + gap * 0.5 - 1, cx + k * arc + 0.5, y + gap * 0.5 + 0.6, WALL);
  }
  s.rect(cx - 1.5, 5, cx + 1.4, h - 5, ALT, { over: [F] });
  s.area('heart', cx, h * 0.46, arc, 4);
  s.area('glade', cx - arc - 2.5, h * 0.5, 2, 5);
  c.landmark = { x: cx, y: 7 };
  s.disc(cx, 7, 5, 3.6, F);
  c.spawn = { x: cx, y: h - 5 };
  s.exitsAt({ one: rng.pick([0.34, 0.66]), two: [0.3, 0.7], three: [0.26, 0.5, 0.74] }, (x) => s.northRow(x));
}

export function uhrwerk(s: Board): void {
  const { w, h, rng, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.48) + 0.5;
  const rx = w * 0.4;
  const ry = h * 0.4;
  s.disc(cx, cy, rx, ry, F);
  // twelve hour niches around the dial, every third one deep
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const big = i % 3 === 0;
    const x = cx + Math.cos(a) * (rx + (big ? 0.6 : 0));
    const y = cy + Math.sin(a) * (ry + (big ? 0.5 : 0));
    s.disc(x, y, big ? 2.6 : 1.7, big ? 2.4 : 1.6, F);
    if (big) {
      s.nook(x, y, 1.7);
      if (i % 6 === 0) c.scenes.push({ x, y, r: 1.6 });
    }
  }
  s.ring(cx, cy, rx * 0.8, ry * 0.8, 1.2, ALT, { over: [F] });
  // gear shafts: two half-moon openings into the works, planked over in the middle
  for (const k of [-1, 1]) {
    s.ring(cx, cy, rx * 0.46, ry * 0.46, 2.4, PIT, { from: k > 0 ? -0.95 : Math.PI - 0.95, arc: 1.9, over: [F] });
    s.rect(cx + k * rx * 0.3, cy - 0.8, cx + k * rx * 0.62, cy + 0.6, PLANK, { over: [PIT] });
  }
  s.disc(cx, cy, 3.4, 2.8, ALT);
  c.landmark = { x: cx, y: cy };
  // the hands: two rails north and south of the hub, one long, one short
  s.rail(cx + 1, cy - ry * 0.52, rx * 0.48, 1.5, rng.pick([0, Math.PI]), 2);
  s.rail(cx - rx * 0.36, cy + ry * 0.5, 4.5, 1.5, rng.pick([0, Math.PI]), 2);
  if (w > 37) s.rail(cx + rng.pick([-1, 1]) * rx * 0.74, cy + 0.5, 1.5, ry * 0.5, HALF, 2);
  s.area('heart', cx, cy + ry * 0.34, 6, 3);
  s.area('glade', cx - rx * 0.7, cy + 3, 3, 3);
  s.rect(cx - 3, h - 7, cx + 3, h - 3, F, { cut: 1 });
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt({ one: 0.5, two: [0.34, 0.66], three: [0.26, 0.5, 0.74] }, (x) => s.northRow(x));
}

export function magazin(s: Board): void {
  const { w, h, rng, c } = s;
  s.rect(4, 4, w - 5, h - 4, F, { cut: 2 });
  const x0 = 7;
  const x1 = w - 8;
  const rows = Math.max(3, Math.floor((h - 13) / 4.4));
  const mid = rng.int(1, Math.max(1, rows - 3));
  const lane = Math.floor(w * rng.range(0.44, 0.56)) + 0.5;
  // stacks: double shelves as walls, each with one gap at another place
  for (let i = 0; i < rows; i++) {
    const y = Math.round(8 + i * ((h - 15) / (rows - 1)));
    if (i === mid) continue; // reading room
    const g = x0 + (x1 - x0) * ((i % 2 === 0 ? 0.22 : 0.76) + rng.range(-0.06, 0.06));
    s.rect(x0 + (i % 2), y, x1 - ((i + 1) % 2) * 2, y + 1, WALL);
    s.rect(g - 1.5, y, g + 1.4, y + 1, F);
    s.rect(lane - 1.5, y, lane + 1.4, y + 1, F);
  }
  const my = Math.round(8 + mid * ((h - 15) / (rows - 1))) + 0.5;
  s.rail(lane, my + 0.5, Math.min(6.5, w * 0.18), 1.5, rng.pick([0, Math.PI]), 3);
  s.rail(lane, my - 5.6 > 6 ? my - 5 : my + 6, 1.5, 3, HALF, 1);
  // carrels at both ends of the aisles: the outer walls are combs, not lines
  for (let i = 0; i < rows - 1; i++) {
    const y = Math.round(8 + (i + 0.5) * ((h - 15) / (rows - 1)));
    for (const k of [-1, 1]) {
      const x = k < 0 ? 4 : w - 5;
      s.rect(x, y - 2.4, x + k * -1, y - 2, WALL);
      if (rng.chance(0.55)) s.rect(x + k, y - 1, x + k * 2, y + 1, F);
      if (i === (k < 0 ? 0 : rows - 2)) {
        s.nook(x, y + 0.5, 1.8);
        c.scenes.push({ x: x - k * 0.4, y: y + 0.5, r: 1.6 });
      }
    }
  }
  // one stack has fallen through the floor
  const side = rng.pick([-1, 1]);
  const px = lane + side * w * 0.26;
  s.rect(px - 2, my - 1.4, px + 1.6, my + 0.6, PIT, { over: [F, ALT] });
  s.rect(px - 0.8, my - 1.4, px + 0.6, my + 0.6, PLANK, { over: [PIT] });
  s.area('heart', lane, my, 6, 2.6);
  s.area('glade', w * 0.25, h - 7, 4, 2);
  c.landmark = { x: lane - side * w * 0.27, y: my };
  c.spawn = { x: lane, y: h - 5 };
  s.exitsAt({ one: rng.pick([0.28, 0.72]), two: [0.26, 0.74], three: [0.2, 0.5, 0.8] }, (x) => s.northRow(x));
}
