/**
 * Theme vw_begrabene_stadt — a town under sand: only the upper storeys are left. Turned house blocks, alleys that
 * end in drifts, squares on different levels, cellars one can fall into, roofs that do not hold.
 *   gassen        crooked rows of blocks along one street; two squares, back alleys, sanded dead ends
 *   karawanserei  a walled court with a gate alley and an arcade; the town presses against it from outside
 *   dachviertel   one looks down on the roofs: slabs of crumbling roof between cellar pits, planks across
 */
import { Tile } from '../../../api';
import type { Board } from './board';

const F = Tile.Floor;
const ALT = Tile.FloorAlt;
const WALL = Tile.Wall;
const PIT = Tile.Pit;
const PLANK = Tile.Bridge;
const THIN = Tile.Cracked;

/** House: a turned block, often with an annexe or an opened room worth looking into. */
function house(s: Board, x: number, y: number, hw: number, hh: number, ang: number, open: boolean): void {
  const { rng, c } = s;
  s.block(x, y, hw, hh, ang, WALL);
  const ox = rng.pick([-1, 1]) * hw * 0.55;
  const oy = rng.pick([-1, 1]) * hh * 0.7;
  if (rng.chance(0.7)) s.block(x + ox, y + oy, hw * 0.55, hh * 0.55, ang, WALL);
  if (!open || hw < 3 || hh < 2.6) return;
  // broken front: one room of the house lies open to the street
  const k = rng.pick([-1, 1]);
  s.block(x, y + k * 0.8, hw - 1.4, hh - 1, ang, F);
  s.block(x + rng.range(-1, 1), y + k * hh, 1.6, 1.8, ang, F, [WALL]);
  s.nook(x, y + k * 0.6, 2);
  c.scenes.push({ x, y: y + k * 0.4, r: 1.7 });
}

export function gassen(s: Board): void {
  const { w, h, rng, c } = s;
  s.rect(3, 3, w - 4, h - 3, F, { cut: 4 });
  const ang = rng.range(-0.14, 0.14);
  const rows = 3;
  const big = [rng.int(0, 1), rng.int(0, 1)];
  // rows of houses; the street between them bends because every row has its own offset
  for (let r = 0; r < rows; r++) {
    const y = h * (0.22 + r * 0.285);
    const shift = (r % 2 === 0 ? 0 : w * 0.11) + rng.range(-1, 1);
    for (let k = 0; k < 4; k++) {
      const x = w * (0.13 + k * 0.255) + shift;
      if (r === 0 && k === big[0] + 1) continue; // northern square
      if (r === 2 && k === big[1] + 1) continue; // southern square
      if (x > w - 5) continue;
      house(s, x, y, rng.range(3, 3.9), rng.range(1.9, 2.8), ang + rng.range(-0.1, 0.1), rng.chance(0.4));
    }
  }
  const nx = w * (0.13 + (big[0] + 1) * 0.255);
  const sx = w * (0.13 + (big[1] + 1) * 0.255) + rng.range(-1, 1);
  s.shard(nx, h * 0.24, 5.6, 4.4, 7, F, 0.12);
  s.shard(nx, h * 0.24, 4, 3, 6, ALT, 0.1, [F]);
  s.shard(w * 0.55, h * 0.5, 5.4, 4.2, 7, F, 0.12);
  s.shard(w * 0.55, h * 0.5, 4, 3, 6, ALT, 0.1, [F]);
  c.landmark = { x: nx, y: h * 0.24 };
  s.area('heart', w * 0.55, h * 0.5, 5, 4);
  s.area('glade', sx, h * 0.79, 4, 3);
  // drifts: the ends of the cross alleys are full of sand
  s.quicksand(w * 0.07 + 1.5, h * 0.5, 2.5);
  s.quicksand(w * 0.92 - 0.5, h * rng.pick([0.36, 0.64]), 2.5);
  s.stroke([{ x: w * 0.05, y: h * 0.36 }, { x: w * 0.05, y: h * 0.64 }], 3, F, { over: [WALL] });
  // cellar with a plank
  const px = w * rng.pick([0.3, 0.78]);
  const py = h * 0.36;
  s.rect(px - 1.5, py - 1, px + 1.5, py + 1.4, PIT, { over: [F, ALT] });
  s.rect(px - 0.4, py - 1, px + 0.4, py + 1.4, PLANK, { over: [PIT] });
  s.stroke([{ x: w * 0.1, y: h * 0.65 }, { x: w * 0.9, y: h * 0.64 }], 1.8, THIN, { over: [WALL] });
  s.caravan([{ x: sx, y: h - 5 }, { x: w * 0.5, y: h * 0.64 }, { x: w * 0.42, y: h * 0.4 }, { x: nx, y: h * 0.3 }], 2.4);
  c.spawn = { x: sx, y: h - 5 };
  s.stroke([{ x: sx, y: h * 0.8 }, { x: sx, y: h - 4 }], 5, F);
  s.exitsAt({ one: nx / w, two: [0.26, 0.74], three: [0.2, 0.5, 0.82] }, (x) => Math.max(3, s.northRow(x)));
}

export function karawanserei(s: Board): void {
  const { w, h, rng, c } = s;
  s.disc(w / 2, h / 2, w * 0.47, h * 0.46, F, { rough: 3 });
  s.rect(3, h * 0.3, w - 4, h * 0.72, F, { cut: 3 });
  const cx = Math.floor(w * 0.5) + 0.5;
  const cy = Math.floor(h * 0.47) + 0.5;
  const hw = Math.min(12, w * 0.29);
  const hh = Math.min(8.5, h * 0.27);
  // the outer wall with its corner towers, two cells thick, sunk into the sand on one side
  s.rect(cx - hw - 1, cy - hh - 1, cx + hw + 1, cy + hh + 1, WALL);
  for (const kx of [-1, 1]) for (const ky of [-1, 1]) s.disc(cx + kx * (hw + 0.5), cy + ky * (hh + 0.5), 2.4, 2.4, WALL);
  s.rect(cx - hw + 1, cy - hh + 1, cx + hw - 1, cy + hh - 1, F, { cut: 1 });
  s.rect(cx - hw + 4, cy - hh + 3.6, cx + hw - 4, cy + hh - 3.6, ALT, { cut: 2 });
  // arcade: stubs of wall between the stalls
  const side = rng.pick([-1, 1]);
  for (let k = -2; k <= 2; k++) if (k !== 0) s.rect(cx + k * (hw / 2.6) - 0.5, cy - hh + 1, cx + k * (hw / 2.6) + 0.5, cy - hh + 2, WALL);
  for (let k = -1; k <= 1; k++) s.rect(cx + side * (hw - 1), cy + k * 4 - 0.4, cx + side * (hw - 2), cy + k * 4 + 0.4, WALL);
  // gate in the south, a breach in the north, a postern in the arcade, a fallen stretch opposite
  s.rect(cx - 1.5, cy + hh - 1, cx + 1.5, cy + hh + 3, F);
  s.disc(cx - side * hw * 0.45, cy - hh, 2.6, 2.6, F, { rough: 0.8 });
  s.rect(cx + side * (hw - 2), cy + 1.4, cx + side * (hw + 3), cy + 3, F);
  s.disc(cx - side * (hw + 0.4), cy + hh * 0.35, 2.2, 2.8, F, { rough: 0.8 });
  c.landmark = { x: cx + side * 3, y: cy };
  // houses lean against the compound; the sand has filled the corner between them
  house(s, w * 0.12, h * 0.2, 3.6, 2.6, 0.2, false);
  house(s, w * 0.88, h * 0.22, 3.6, 2.6, -0.2, rng.chance(0.5));
  house(s, w * 0.1, h * 0.8, 3.4, 2.4, -0.15, rng.chance(0.5));
  house(s, w * 0.9, h * 0.78, 3.6, 2.4, 0.15, false);
  s.quicksand(cx - side * (hw + 4.2), cy - hh * 0.4, 2.5);
  s.quicksand(cx + side * hw * 0.55, h - 5, 2.5);
  s.rect(cx - side * hw * 0.7 - 1, cy + hh * 0.3, cx - side * hw * 0.7 + 1, cy + hh * 0.3 + 2, PIT, { over: [F, ALT] });
  s.area('heart', cx - side * 2, cy + 1, hw - 4, hh - 3);
  s.area('glade', cx + side * (hw + 4.5), cy, 2.6, 4);
  s.nook(cx + side * (hw - 2), cy - 2, 1.8);
  s.nook(cx - side * (hw + 4), cy + hh * 0.8, 2);
  c.scenes.push({ x: cx - hw * 0.55, y: cy - hh + 2.6, r: 1.6 }, { x: cx + hw * 0.55, y: cy - hh + 2.6, r: 1.6 });
  c.spawn = { x: cx, y: h - 4.5 };
  s.caravan([{ x: cx, y: h - 4 }, { x: cx, y: cy + hh }, { x: cx - side, y: cy + 1 }, { x: cx - side * hw * 0.45, y: cy - hh }, { x: cx - side * hw * 0.3, y: 5 }], 2.4);
  s.exitsAt({ one: rng.range(0.38, 0.62), two: [0.27, 0.73], three: [0.2, 0.5, 0.8] }, (x) => Math.max(3, s.northRow(x)));
}

export function dachviertel(s: Board): void {
  const { w, h, rng, c } = s;
  s.disc(w / 2, h / 2, w * 0.46, h * 0.46, F, { rough: 2.6 });
  s.rect(4, 5, w - 5, h - 5, F, { cut: 6 });
  const ang = rng.range(0.16, 0.3) * rng.pick([-1, 1]);
  const at = (u: number, v: number): { x: number; y: number } => ({ x: w / 2 + u * Math.cos(ang) - v * Math.sin(ang), y: h * 0.48 + u * Math.sin(ang) + v * Math.cos(ang) });
  // a chequer of roof slabs and light wells, all turned with the old street grid
  const du = w * 0.225;
  const dv = h * 0.25;
  let k = rng.int(0, 1);
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++, k++) {
      const p = at(i * du, j * dv);
      if (i === 0 && j === 0) {
        s.block(p.x, p.y, 4.6, 3.4, ang, ALT);
        c.landmark = p;
        continue;
      }
      if (k % 2 === 0) {
        s.block(p.x, p.y, 3.4, 2.5, ang, WALL);
        s.block(p.x + rng.pick([-1, 1]) * 2.4, p.y + 1.8, 1.8, 1.6, ang, WALL);
      } else {
        // a light well between the houses: half of it is still covered by a roof that does not hold
        s.block(p.x, p.y, 3, 2.1, ang, PIT);
        const o = rng.pick([-1, 1]);
        s.block(p.x + o * 1.5 * Math.cos(ang), p.y + o * 1.5 * Math.sin(ang), 1.4, 2.1, ang, rng.chance(0.55) ? THIN : PLANK, [PIT]);
      }
    }
  }
  s.quicksand(w * 0.1 + 1, h * 0.52, 2.5);
  s.quicksand(w * 0.9 - 1, h * 0.46, 2.6);
  s.area('heart', w / 2 + 2, h * 0.6, 5, 3.4);
  s.area('glade', at(du, 0).x, at(du, 0).y + 4, 3, 3);
  s.nook(w * 0.15, h * 0.78, 2.2);
  s.nook(w * 0.85, h * 0.8, 2.2);
  c.scenes.push({ x: w * 0.2, y: h * 0.2, r: 2 }, { x: w * 0.8, y: h * 0.2, r: 2 });
  c.spawn = { x: w * 0.5, y: h - 4.5 };
  s.exitsAt({ one: rng.range(0.4, 0.6), two: [0.28, 0.72], three: [0.22, 0.5, 0.78] }, (x) => Math.max(3, s.northRow(x)));
}
