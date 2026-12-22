/**
 * Theme vw_glaswueste — the place where the sunken sun struck: everything is straight, sharp and points back at one
 * spot. Edges are polygons, never curves; splits run in straight lines; mirrors of clear glass let one slide.
 *   einschlag  a crater: ridges, splits and shard bands radiate from the point of impact
 *   spiegel    two mirror flats joined by a neck of ridges; whoever takes the short way slides
 *   klueften   plates drifting apart: crevices between them, thin glass and splinters as crossings
 */
import { Tile } from '../../../api';
import type { Board } from './board';

const F = Tile.Floor;
const ALT = Tile.FloorAlt;
const WALL = Tile.Wall;
const PIT = Tile.Pit;
const ICE = Tile.Ice;
const THIN = Tile.Cracked;
const PLANK = Tile.Bridge;

function outline(s: Board): void {
  const { w, h } = s;
  s.shard(w / 2, h / 2, w * 0.49, h * 0.49, 9, F, 0.14);
  s.shard(w * 0.3, h * 0.5, w * 0.27, h * 0.44, 6, F, 0.2);
  s.shard(w * 0.7, h * 0.5, w * 0.27, h * 0.44, 6, F, 0.2);
}
function shards(s: Board, x: number, y: number, r: number): void {
  s.n.shards.push({ x, y, r });
}

export function einschlag(s: Board): void {
  const { w, h, rng, c } = s;
  outline(s);
  const cx = w * rng.range(0.42, 0.58);
  const cy = h * rng.range(0.42, 0.48);
  const rays = 8;
  const a0 = rng.range(0, 6.28);
  for (let i = 0; i < rays; i++) {
    const a = a0 + ((i + rng.range(-0.18, 0.18)) / rays) * Math.PI * 2;
    // the players come from the south: that sector stays open
    if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.38) continue;
    const p = (k: number, o = 0): { x: number; y: number } => ({ x: cx + Math.cos(a + o) * k * (w / h) * 0.86, y: cy + Math.sin(a + o) * k });
    const out = h * 0.4;
    if (i % 3 === 0) {
      s.split(p(5), p(out), 2.6, PIT, [F]);
      s.split(p(out * 0.62, -0.12), p(out * 0.62, 0.12), 2.2, THIN, [PIT]);
    } else if (i % 3 === 1) s.split(p(6), p(out * 0.86), 2.7, WALL);
    else {
      shards(s, p(7.5).x, p(7.5).y, 2.1);
      shards(s, p(11).x, p(11).y, 2.7);
    }
    if (i % 3 === 1) c.scenes.push({ ...p(out * 0.8, 0.36), r: 2 });
  }
  s.shard(cx, cy, 5.6, 4.6, 8, ALT, 0.15);
  s.shard(cx, cy, 3, 2.6, 7, ICE, 0.15);
  c.landmark = { x: cx, y: cy };
  s.area('heart', cx, cy + 4, 6, 3);
  s.area('glade', w * 0.2, h * 0.5, 3, 4);
  s.nook(w * 0.1, h * 0.5, 2.2);
  s.nook(w * 0.9, h * 0.52, 2.2);
  s.shard(w * 0.11, h * 0.5, 4, 3.4, 5, F, 0.1, [WALL]);
  s.shard(w * 0.89, h * 0.52, 4, 3.4, 5, F, 0.1, [WALL]);
  c.spawn = { x: w * 0.5, y: h - 5 };
  s.poly([{ x: w * 0.5 - 4, y: h - 3 }, { x: w * 0.5 + 4, y: h - 3 }, { x: cx + 5, y: cy + 5 }, { x: cx - 5, y: cy + 5 }], F, [WALL]);
  s.exitsAt({ one: rng.pick([0.34, 0.66]), two: [0.26, 0.74], three: [0.22, 0.5, 0.78] }, (x) => s.northRow(x) + 1);
}

export function spiegel(s: Board): void {
  const { w, h, rng, c } = s;
  const y1 = h * 0.4;
  const y2 = h * 0.58;
  s.shard(w * 0.27, y2, w * 0.25, h * 0.38, 7, F, 0.12);
  s.shard(w * 0.73, y1, w * 0.25, h * 0.36, 7, F, 0.12);
  s.poly([{ x: w * 0.26, y: h * 0.32 }, { x: w * 0.6, y: h * 0.14 }, { x: w * 0.74, y: h * 0.7 }, { x: w * 0.36, y: h * 0.88 }], F);
  s.poly([{ x: w * 0.4, y: h - 3 }, { x: w * 0.62, y: h - 3 }, { x: w * 0.68, y: h * 0.6 }, { x: w * 0.36, y: h * 0.6 }], F);
  // back walk around the northern flat
  s.poly([{ x: w * 0.12, y: h * 0.3 }, { x: w * 0.34, y: h * 0.1 }, { x: w * 0.86, y: h * 0.1 }, { x: w * 0.92, y: h * 0.24 }, { x: w * 0.4, y: h * 0.24 }, { x: w * 0.2, y: h * 0.42 }], F);
  s.shard(w * 0.27, y2, w * 0.14, h * 0.2, 6, ICE, 0.12);
  s.shard(w * 0.73, y1 + 1, w * 0.13, h * 0.18, 6, ICE, 0.12);
  s.shard(w * 0.5, h * 0.48, 4.6, 3.8, 6, ALT, 0.1, [F]);
  // ridges: three parallel blades across the neck, the gaps are the chokepoints
  const lean = rng.range(-0.8, 0.8);
  for (const [u, v0, v1] of [[0.4, 0.3, 0.46], [0.6, 0.52, 0.7], [0.51, 0.2, 0.32]]) s.split({ x: w * u - lean, y: h * v0 }, { x: w * u + lean + 1, y: h * v1 }, 2.4, WALL);
  shards(s, w * 0.49, h * 0.66, 2.6);
  shards(s, w * 0.4, h * 0.56, 2.2);
  shards(s, w * 0.6, h * 0.42, 2.2);
  shards(s, w * 0.84, h * 0.6, 2.4);
  s.poly([{ x: w * 0.74, y: h * 0.62 }, { x: w * 0.92, y: h * 0.5 }, { x: w * 0.9, y: h * 0.76 }, { x: w * 0.66, y: h * 0.86 }], F, [WALL]);
  s.split({ x: w * 0.7, y: h * 0.62 }, { x: w * 0.76, y: h * 0.78 }, 2, PIT, [F]);
  c.landmark = { x: w * 0.5, y: h * 0.47 };
  s.area('heart', w * 0.52, h * 0.52, 5, 3.4);
  s.area('glade', w * 0.27, y2, 5, 4);
  s.nook(w * 0.12, h * 0.6, 2);
  s.nook(w * 0.86, h * 0.68, 2);
  c.scenes.push({ x: w * 0.16, y: h * 0.74, r: 2 }, { x: w * 0.88, y: h * 0.3, r: 1.8 });
  c.spawn = { x: w * 0.5, y: h - 5 };
  s.exitsAt({ one: rng.pick([0.4, 0.7]), two: [0.36, 0.8], three: [0.26, 0.52, 0.82] }, (x) => s.northRow(x) + 1);
}

export function klueften(s: Board): void {
  const { w, h, rng, c } = s;
  outline(s);
  // two long crevices cut the field into plates; bridges of fallen glass and thin panes cross them
  const k = rng.pick([-1, 1]);
  const line = (u0: number, v0: number, u1: number, v1: number, wide: number): void => {
    s.split({ x: w * u0, y: h * v0 }, { x: w * u1, y: h * v1 }, wide, PIT, [F, ALT]);
  };
  line(0.3, 0.2, 0.34, 0.46, 2.6);
  line(0.34, 0.46, 0.27, 0.84, 2.8);
  line(0.72, 0.8, 0.67, 0.52, 2.6);
  line(0.67, 0.52, 0.74, 0.17, 2.8);
  line(0.34, 0.47, 0.54, 0.38, 2);
  for (const [u, v, t] of [[0.32, 0.36, PLANK], [0.31, 0.66, THIN], [0.69, 0.64, PLANK], [0.71, 0.3, THIN], [0.45, 0.425, PLANK]] as const) s.block(w * u, h * v, 2.6, 1.1, 0.12 * k, t, [PIT]);
  for (const [u, v, r] of [[0.32, 0.36, 0], [0.18, 0.36, 2.3], [0.5, 0.6, 2.7], [0.82, 0.62, 2.4], [0.6, 0.28, 2.1], [0.16, 0.7, 2.2]]) if (r > 0) shards(s, w * u, h * v, r);
  s.split({ x: w * 0.14, y: h * 0.5 }, { x: w * 0.25, y: h * 0.56 }, 2.4, WALL);
  s.split({ x: w * 0.88, y: h * 0.42 }, { x: w * 0.78, y: h * 0.48 }, 2.6, WALL);
  s.split({ x: w * 0.46, y: h * 0.72 }, { x: w * 0.38, y: h * 0.64 }, 2.4, WALL);
  s.split({ x: w * 0.6, y: h * 0.5 }, { x: w * 0.54, y: h * 0.54 }, 2.4, WALL);
  s.shard(w * 0.5, h * 0.24, 4.4, 3.2, 6, ALT, 0.1, [F]);
  if (rng.chance(0.6)) s.shard(w * 0.84, h * 0.32, 3, 2.6, 6, ICE, 0.1, [F]);
  c.landmark = { x: w * 0.5, y: h * 0.24 };
  s.area('heart', w * 0.5, h * 0.5, 5, 4);
  s.area('glade', w * 0.18, h * 0.6, 3.4, 4);
  s.nook(w * 0.12, h * 0.6, 2);
  s.nook(w * 0.88, h * 0.54, 2);
  c.scenes.push({ x: w * 0.2, y: h * 0.24, r: 2 }, { x: w * 0.82, y: h * 0.78, r: 2 });
  c.spawn = { x: w * 0.5, y: h - 5 };
  s.poly([{ x: w * 0.5 - 4, y: h - 3 }, { x: w * 0.5 + 4, y: h - 3 }, { x: w * 0.5 + 4, y: h * 0.7 }, { x: w * 0.5 - 4, y: h * 0.7 }], F, [WALL]);
  s.exitsAt({ one: rng.range(0.42, 0.58), two: [0.22, 0.58], three: [0.2, 0.5, 0.82] }, (x) => s.northRow(x) + 1);
}
