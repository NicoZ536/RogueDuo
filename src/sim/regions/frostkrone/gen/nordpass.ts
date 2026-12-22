/**
 * Der Nordpass (E-R1): narrow ground over a drop. Every room is a ridge that leads somewhere, never a floor with walls.
 *   grat     the ridge winds from the south-west to the doors; a ledge below it is the way round
 *   sattel   two summits, a saddle with a rock needle, a goat path under it
 *   horst    a horseshoe around the abyss with a spur in its middle
 */
import { Tile } from '../../../api';
import type { Point } from '../../../world/grid';
import { along, type FkSite } from './site';

const F = Tile.Floor;
const PIT = Tile.Pit;
const AIR = [PIT] as const;

/** Rock noses that bite into a ridge from both sides. */
function noses(s: FkSite, line: readonly Point[], half: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const p = along(line, (i + 0.7 + s.rng.range(-0.2, 0.2)) / (count + 0.4));
    const side = i % 2 === 0 ? 1 : -1;
    const d = half * s.rng.range(0.8, 1.05);
    s.rock(p.x - Math.sin(p.dir) * d * side, p.y + Math.cos(p.dir) * d * side, s.rng.range(1.2, 1.9));
  }
}
function sheets(s: FkSite, line: readonly Point[], at: readonly number[], off: number): void {
  at.forEach((t, i) => {
    const p = along(line, t + s.rng.range(-0.03, 0.03));
    const k = (i % 2 === 0 ? 1 : -1) * off;
    s.ice(p.x - Math.sin(p.dir) * k, p.y + Math.cos(p.dir) * k, s.rng.range(3.4, 4.7), 0.8);
  });
}

export function grat(s: FkSite): void {
  const { w, h, rng, c } = s;
  s.air();
  const amp = rng.range(0.1, 0.14);
  const line = s.curve([{ x: w * 0.13, y: h * 0.7 }, { x: w * 0.3, y: h * (0.5 + amp) }, { x: w * 0.5, y: h * (0.56 - amp) }, { x: w * 0.7, y: h * (0.5 + amp) }, { x: w * 0.88, y: h * 0.44 }], 8);
  s.stroke(line, 8.6, F, { wobble: 2.6 });
  // the ledge: three metres lower, joined at both ends
  const ledge = s.curve([{ x: w * 0.2, y: h * 0.74 }, { x: w * 0.36, y: h * 0.86 }, { x: w * 0.56, y: h * 0.84 }, { x: w * 0.72, y: h * 0.8 }, { x: w * 0.8, y: h * 0.6 }], 6);
  s.stroke(ledge, 3.8, F, { over: AIR, wobble: 0.8 });
  s.disc(w * 0.56, h * 0.84, 4, 2.7, F, { rough: 0.8, over: AIR });
  // the head of the ridge: a round summit in the east
  s.disc(w * 0.86, h * 0.46, 5, 4.4, F, { rough: 1.2 });
  s.landings({ one: 0.62, two: [0.34, 0.8], three: [0.22, 0.52, 0.82] }, () => 4.6, line, AIR);
  noses(s, line, 4.4, rng.int(4, 6));
  sheets(s, line, [0.28, 0.58, 0.8], 1.6);
  c.spawn = { x: w * 0.13, y: h * 0.72 };
  s.track([{ x: w * 0.3, y: h * (0.5 + amp) }, { x: w * 0.5, y: h * (0.56 - amp) }, { x: w * 0.7, y: h * (0.5 + amp) }]);
  const m = along(line, 0.5);
  s.area('heart', m.x, m.y, 7, 4);
  s.nook(w * 0.56, h * 0.84);
  c.landmark = { x: w * 0.87, y: h * 0.45 };
  c.scenes.push({ x: w * 0.38, y: h * 0.85, r: 1.8 }, { x: w * 0.1, y: h * 0.52, r: 1.8 });
  s.disc(w * 0.1, h * 0.54, 2.6, 2.4, F, { over: AIR });
  const b = along(line, 0.42);
  s.fire(b.x + 1.8, b.y - 2.2);
  s.fire(w * 0.74, h * 0.66);
  s.abyss();
}

export function sattel(s: FkSite): void {
  const { w, h, rng, c } = s;
  s.air();
  const a = { x: w * 0.25, y: h * 0.56 };
  const b = { x: w * 0.76, y: h * 0.5 };
  s.disc(a.x, a.y, w * 0.185, h * 0.31, F, { rough: 2.4 });
  s.disc(b.x, b.y, w * 0.19, h * 0.33, F, { rough: 2.4 });
  // saddle and goat path
  const saddle = s.curve([a, { x: w * 0.42, y: h * 0.42 }, { x: w * 0.58, y: h * 0.42 }, b], 8);
  s.stroke(saddle, 7.4, F, { wobble: 1.6 });
  const goat = s.curve([{ x: a.x + 3, y: h * 0.8 }, { x: w * 0.42, y: h * 0.88 }, { x: w * 0.58, y: h * 0.86 }, { x: b.x - 2, y: h * 0.78 }], 6);
  s.stroke(goat, 3.6, F, { over: AIR, wobble: 0.7 });
  // the needle splits the saddle, a hole splits the eastern summit
  s.disc(w * 0.5, h * 0.42, 2.3, 1.7, Tile.Wall, { rough: 0.6 });
  s.disc(b.x + 0.5, b.y + 0.6, 2.8, 2.3, PIT, { rough: 0.6 });
  s.landings({ one: 0.74, two: [0.28, 0.78], three: [0.2, 0.5, 0.82] }, () => 4.4, [...saddle], AIR);
  for (const p of [a, b]) for (let i = 0; i < 3; i++) {
    const q = rng.range(0, 6.28);
    s.rock(p.x + Math.cos(q) * w * 0.17, p.y + Math.sin(q) * h * 0.29, rng.range(1.2, 1.8));
  }
  s.ice(a.x + 3, a.y - 1.5, rng.range(4.4, 5.2));
  s.ice(w * 0.44, h * 0.47, 3.4);
  s.ice(b.x - 4.4, b.y + 2.2, rng.range(3.8, 4.6));
  s.ice(b.x + 4.4, b.y - 2.4, 3.6);
  c.spawn = { x: a.x - 1, y: h * 0.76 };
  s.track([a, { x: w * 0.42, y: h * 0.36 }, { x: w * 0.6, y: h * 0.38 }, { x: b.x - 2, y: b.y - 4 }]);
  s.area('heart', b.x, b.y, 7, 6);
  s.nook(b.x + w * 0.13, b.y + h * 0.14);
  s.nook(a.x - w * 0.12, a.y - h * 0.12);
  c.landmark = { x: a.x + 1.5, y: a.y - h * 0.16 };
  c.scenes.push({ x: w * 0.5, y: h * 0.87, r: 1.6 }, { x: b.x + 5, y: b.y + 5.4, r: 1.8 });
  s.fire(a.x + 6.4, a.y + 1.4);
  s.fire(b.x + 5.4, b.y - 4.6);
  s.abyss();
}

export function horst(s: FkSite): void {
  const { w, h, rng, c } = s;
  s.air();
  const cx = w * 0.5;
  const cy = h * 0.6;
  const rx = w * 0.35;
  const ry = h * 0.33;
  // horseshoe, open to the south
  const line: Point[] = [];
  for (let i = 0; i <= 26; i++) {
    const a = Math.PI * (0.86 + (1.28 * i) / 26);
    line.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
  }
  s.stroke(line, 7.4, F, { wobble: 2.2 });
  s.disc(line[0].x, line[0].y + 1, 5.2, 4.4, F, { rough: 1.2 });
  s.disc(line[26].x, line[26].y + 1, 5, 4.2, F, { rough: 1.2 });
  // the spur, reached over a neck from the north and a narrow one from the east
  s.disc(cx, cy + h * 0.06, 5.2, 3.9, F, { rough: 1.1 });
  s.stroke([{ x: cx - 1.5, y: cy - ry }, { x: cx - 1, y: cy }], 3.6, F, { over: AIR, wobble: 0.5 });
  s.stroke([{ x: cx + 3, y: cy + h * 0.08 }, { x: line[23].x, y: line[23].y }], 3, F, { over: AIR, wobble: 0.4 });
  s.landings({ one: 0.5, two: [0.32, 0.7], three: [0.24, 0.5, 0.76] }, () => 4.3, line, AIR);
  noses(s, line, 3.9, rng.int(4, 6));
  sheets(s, line, [0.24, 0.46, 0.7, 0.9], 1.2);
  c.spawn = { x: line[0].x, y: line[0].y + 1.4 };
  s.track([line[5], line[10], line[14], line[19]]);
  s.area('heart', cx, cy - ry + 1, 7, 4);
  s.nook(line[26].x + 1, line[26].y + 2.6);
  s.nook(cx + 2.4, cy + h * 0.06 + 1.6);
  c.landmark = { x: cx - 0.6, y: cy + h * 0.06 };
  c.scenes.push({ x: line[26].x - 1, y: line[26].y, r: 1.8 });
  s.fire(line[8].x + 1.6, line[8].y + 1.8);
  s.fire(line[21].x + 0.6, line[21].y - 1.2);
  s.abyss();
}
