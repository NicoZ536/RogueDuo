/**
 * Theme vr_ertrunkene_gassen — drowned streets: house blocks, canals with a quay on one side, small squares.
 *   campo     a square in the middle, eight blocks around it, a ring of canals and alleys behind them
 *   kanal     a deep main canal bends through the room; back alleys behind the houses, bridges, a passage
 *   insel     a crooked lattice of blocks; the streets are low ground that floods
 */
import { Tile } from '../../../api';
import type { Site } from './site';

const F = Tile.Floor;
const LOW = Tile.FloorAlt;
const SEA = Tile.Water;
const DEEP = Tile.Pit;
const WALL = Tile.Wall;
const PLANK = Tile.Bridge;

/** A house block; big ones may hide a court yard with one narrow entrance. Returns true if it has one. */
function house(s: Site, x0: number, y0: number, x1: number, y1: number, court: boolean, open: 'n' | 's' | 'w' | 'e' = 's'): boolean {
  const { rng, c } = s;
  const r = s.rect(x0, y0, x1, y1, WALL, { cut: rng.int(0, 2) });
  const bw = r.x1 - r.x0 + 1;
  const bh = r.y1 - r.y0 + 1;
  // an L or a notch instead of a plain box
  if (bw >= 7 && bh >= 6 && !court && rng.chance(0.6)) {
    const nx = rng.chance(0.5) ? r.x0 : r.x1 - 2;
    const ny = rng.chance(0.5) ? r.y0 : r.y1 - 1;
    s.rect(nx, ny, nx + 2, ny + 1, F);
  }
  if (!court || bw < 7 || bh < 6) return false;
  s.rect(r.x0 + 2, r.y0 + 2, r.x1 - 2, r.y1 - 2, F);
  const mx = Math.round((r.x0 + r.x1) / 2);
  const my = Math.round((r.y0 + r.y1) / 2);
  if (open === 's') s.rect(mx, r.y1 - 1, mx + 1, r.y1, F);
  else if (open === 'n') s.rect(mx, r.y0, mx + 1, r.y0 + 1, F);
  else if (open === 'w') s.rect(r.x0, my, r.x0 + 1, my + 1, F);
  else s.rect(r.x1 - 1, my, r.x1, my + 1, F);
  s.nook(mx + 0.5, my + 0.5, Math.min(bw, bh) / 2 - 2);
  c.scenes.push({ x: mx + 0.5, y: my + 0.5, r: Math.min(bw, bh) / 2 - 1.6 });
  return true;
}

export function campo(s: Site): void {
  const { w, h, rng, c } = s;
  const cx = w / 2 + rng.range(-2.5, 2.5);
  const cy = h * 0.52 + rng.range(-1, 1);
  const rx = rng.range(7.5, 9);
  const ry = rng.range(5, 6);
  s.rect(2, 3, w - 3, h - 3, F);
  // canals behind the houses: west and south wet, north and east dry alleys
  s.rect(2, 3, 5, h - 3, SEA);
  s.rect(2, h - 7, w - 3, h - 4, SEA);
  s.rect(6, 3, 6, h - 8, F);
  const gapN = Math.round(cx + rng.range(-3, 3));
  const inX0 = 8;
  const inX1 = w - 7;
  const inY0 = 7;
  const inY1 = h - 10;
  const ax = [gapN - 2, gapN + 1]; // alley north
  const bx = [Math.round(cx - 6 + rng.range(-1, 1)), Math.round(cx + 5 + rng.range(-1, 1))]; // alleys south
  const wy = Math.round(cy + rng.range(-2, 1));
  const ey = Math.round(cy + rng.range(-1, 2));
  const courtAt = rng.int(0, 3);
  // north side
  house(s, inX0, inY0, ax[0] - 1, cy - ry * 0.4, courtAt === 0, 'n');
  house(s, ax[1] + 1, inY0, inX1, cy - ry * 0.5, courtAt === 1, 'e');
  // west and east of the square
  house(s, inX0, cy - ry * 0.4, cx - rx - 1, wy - 2, false);
  house(s, inX0, wy + 2, bx[0] - 2, inY1, courtAt === 2, 'w');
  house(s, cx + rx + 1, cy - ry * 0.5, inX1, ey - 2, false);
  house(s, bx[1] + 2, ey + 2, inX1, inY1, courtAt === 3, 's');
  // south row between the two alleys
  house(s, bx[0] + 2, cy + ry + 0.5, bx[1] - 2, inY1, false);
  // the square itself, octagonal, its middle one step lower
  s.rect(cx - rx, cy - ry, cx + rx, cy + ry, F, { cut: 4 });
  s.rect(cx - rx + 3, cy - ry + 2.4, cx + rx - 3, cy + ry - 2.4, LOW, { cut: 3 });
  s.rect(cx - rx - 3, wy - 1, cx - rx + 1, wy + 1, F);
  s.rect(cx + rx - 1, ey - 1, cx + rx + 3, ey + 1, F);
  c.landmark = { x: cx, y: cy };
  // the outer wall comes in here and there: no straight outline
  for (let k = 0; k < 3; k++) {
    const x = Math.round(w * (0.2 + k * 0.3) + rng.range(-2, 2));
    s.rect(x, 3, x + rng.int(3, 5), 3 + rng.int(0, 1), WALL);
  }
  s.rect(w - 4, h * 0.3, w - 3, h * 0.3 + rng.int(3, 5), WALL);
  s.rect(w - 4, h - 7, w - 3, h - 4, WALL);
  s.rect(2, 3, 3, rng.int(5, 8), WALL);
  // landing stages across the canals
  s.rect(2, wy - 1, 6, wy + 1, PLANK, { over: [SEA] });
  for (const x of bx) s.rect(x - 1, h - 7, x + 1, h - 4, PLANK, { over: [SEA] });
  const flow = rng.chance(0.5) ? 0 : Math.PI;
  c.lanes.push({ x0: bx[0] + 3, y0: h - 7, x1: Math.min(bx[1] - 3, bx[0] + 13), y1: h - 4, dir: flow }, { x0: 2, y0: wy + 3, x1: 5, y1: Math.min(h - 9, wy + 11), dir: Math.PI / 2 }, { x0: 4, y0: 9, x1: 5, y1: Math.max(11, wy - 3), dir: Math.PI / 2 });
  c.sluices.push({ x: bx[0] - 3.4, y: h - 8.4 }, { x: 6.6, y: wy - 3.5 });
  s.area('heart', cx, cy, rx, ry);
  s.area('glade', w - 5, ey, 2.5, 3);
  if (courtAt < 0 || c.scenes.length === 0) s.nook(w - 5.5, h - 9.5, 2);
  s.nook(4.5, 5.5 + 4, 2);
  c.spawn = { x: bx[rng.int(0, 1)] + 0.5, y: h - 4.5 };
  s.exitsAt({ one: rng.range(0.36, 0.64), two: [0.27, 0.74], three: [0.2, 0.5, 0.82] }, (x) => s.northRow(x));
}

export function kanal(s: Site): void {
  const { w, h, rng, c } = s;
  const y1 = h * rng.range(0.34, 0.4);
  const y2 = h * rng.range(0.58, 0.64);
  const xa = w * rng.range(0.32, 0.38);
  const xb = xa + (y2 - y1) + 1;
  const line = [{ x: 1, y: y1 }, { x: xa, y: y1 }, { x: xb, y: y2 }, { x: w - 1, y: y2 }];
  const wide = 6;
  // back alleys first, then the quays and the canal between them
  const north = [{ x: 4, y: y1 - 7.5 < 5 ? 5 : y1 - 7.5 }, { x: xb - 1, y: 5.5 }, { x: xb + 3, y: 8.5 }, { x: w - 5, y: 8.5 }];
  const southA = [{ x: 4.5, y: h - 8.5 }, { x: xa - 1, y: h - 8.5 }, { x: xa + 3, y: h - 5.5 }, { x: w - 5, y: h - 5.5 }];
  s.stroke(north, 4.4, F);
  s.stroke(southA, 4.4, LOW);
  s.stroke(line, wide + 7, F);
  s.stroke(line, wide, DEEP);
  // passages between the houses
  const cutN = [w * 0.12, xb + 6, w * 0.9];
  const cutS = [w * 0.1, xa + 1, w * 0.76];
  for (const x of cutN) s.rect(x - 1.5, 5, x + 1, (x < xb ? y1 : y2) - 4, x > xb ? LOW : F, { over: [WALL] });
  for (const x of cutS) s.rect(x - 1.5, (x < xb ? y1 : y2) + 4, x + 1, h - 5, F, { over: [WALL] });
  // a small square in the inner bend, one in the outer
  s.rect(xb - 1, y1 - 3, xb + 9, y2 - 5, F, { cut: 2, over: [WALL] });
  s.disc(xa - 5, y2 + 1, 5.4, 4, F, { over: [WALL] });
  c.landmark = { x: xb + 4.5, y: (y1 + y2) / 2 - 3.5 };
  // bridges: two over the straight stretches, a narrow one near the bend
  const bA = Math.round(xa * 0.55);
  const bB = Math.round(xb + (w - xb) * 0.52);
  s.rect(bA - 1, y1 - 5, bA + 1, y1 + 5, PLANK, { over: [DEEP] });
  s.rect(bB - 1, y2 - 5, bB + 1, y2 + 5, PLANK, { over: [DEEP] });
  if (rng.chance(0.5)) c.rafts.push({ x: Math.round(bB + 5) + 0.5, y: Math.round(y2 - wide / 2) + 1.5, dir: Math.PI / 2, len: wide - 3, r: 1.5 });
  // court yards off the alleys
  const cw = Math.round(xa - 9);
  if (cw >= 5) {
    s.rect(cw - 3, h - 6, cw + 2, h - 4, F, { over: [WALL] });
    s.nook(cw, h - 5, 2);
    c.scenes.push({ x: cw, y: h - 5, r: 1.8 });
  }
  s.rect(w - 9, 3, w - 5, 6, F, { over: [WALL] });
  s.nook(w - 7, 4.8, 2);
  c.scenes.push({ x: w - 7, y: 4.8, r: 1.8 });
  // shallow side canal along the southern alley
  const flow = rng.chance(0.5) ? 0 : Math.PI;
  const sx0 = Math.round(xa + 6);
  const sx1 = Math.round(w - 9);
  s.rect(sx0, h - 5, sx1, h - 4, SEA, { over: [LOW] });
  c.lanes.push({ x0: sx0, y0: h - 5, x1: Math.min(sx1, sx0 + 10), y1: h - 4, dir: flow });
  c.sluices.push({ x: sx0 - 1.5, y: h - 6.4 });
  s.area('heart', xb + 4, (y1 + y2) / 2 - 1, 6, 4);
  s.area('glade', xa - 5, y2 + 1, 4, 3);
  c.spawn = { x: Math.round(w * rng.range(0.42, 0.56)) + 0.5, y: h - 4.5 };
  s.exitsAt({ one: rng.range(0.24, 0.4), two: [0.2, 0.66], three: [0.13, 0.42, 0.72] }, (x) => s.northRow(x));
}

export function insel(s: Site): void {
  const { w, h, rng, c } = s;
  const cols = 4;
  const rows = 3;
  s.rect(3, 3, w - 4, h - 3, LOW, { cut: 3 });
  const cw = (w - 8) / cols;
  const ch = (h - 9) / rows;
  const plaza = rng.int(0, 1) * 1 + 1; // column of the square in the middle row
  let courts = 0;
  for (let r = 0; r < rows; r++) {
    // rows are shifted like bricks: no street runs straight through
    const shift = (r % 2 === 0 ? -0.22 : 0.24) * cw;
    for (let q = 0; q < cols; q++) {
      if (r === 1 && (q === plaza || q === plaza + 1)) continue;
      const x0 = 4 + q * cw + shift + 2.2 + rng.range(-0.8, 0.8);
      const y0 = 4.6 + r * ch + 2 + rng.range(-0.7, 0.7);
      const x1 = x0 + cw - 4.6 + rng.range(-0.8, 0.6);
      const y1 = y0 + ch - 4.4 + rng.range(-0.4, 0.5);
      if (r === 2 && q === 1) continue; // landing place
      const yard = courts < 2 && x1 - x0 >= 5.6 && y1 - y0 >= 4.6 && rng.chance(0.4);
      if (yard && house(s, x0 - 0.6, y0 - 0.6, x1 + 0.6, y1 + 0.6, true, r === 0 ? 's' : 'n')) courts++;
      else if (!yard) house(s, x0, y0, x1, y1, false);
      // a raised kerb along the south front
      s.rect(x0 - 1, y1 + 1, x1 + 1, y1 + 1.4, F, { over: [LOW] });
      if (rng.chance(0.5)) s.rect(x1 + 1, y0, x1 + 1.4, y1, F, { over: [LOW] });
    }
  }
  // the square: dry, octagonal
  const px = 4 + (plaza + 1) * cw + 0.24 * cw;
  const py = 4.6 + 1.5 * ch + 0.6;
  s.rect(px - cw * 0.75, py - ch * 0.44, px + cw * 0.75, py + ch * 0.44, F, { cut: 3 });
  c.landmark = { x: px, y: py };
  // a wet lane along the west side, filled houses at the rim
  const flow = rng.chance(0.5) ? 1 : -1;
  s.rect(3, 9, 5, h - 9, SEA, { over: [LOW, F] });
  c.lanes.push({ x0: 3, y0: 10, x1: 5, y1: Math.min(h - 9, 20), dir: (flow * Math.PI) / 2 });
  s.rect(w * 0.55, h - 6, w - 7, h - 4, SEA, { over: [LOW, F] });
  c.lanes.push({ x0: Math.round(w * 0.55), y0: h - 6, x1: Math.min(w - 7, Math.round(w * 0.55) + 11), y1: h - 4, dir: flow > 0 ? 0 : Math.PI });
  c.sluices.push({ x: 6.6, y: h * 0.5 }, { x: w * 0.55 - 1.6, y: h - 6.5 });
  for (let k = 0; k < 4; k++) {
    const north = k < 2;
    const x = Math.round(w * rng.range(k % 2 ? 0.55 : 0.12, k % 2 ? 0.85 : 0.42));
    if (north) s.rect(x, 3, x + rng.int(3, 5), 3 + rng.int(0, 1), WALL);
    else if (k === 2) s.rect(w - 5, h * 0.28, w - 4, h * 0.28 + rng.int(4, 7), WALL);
  }
  s.nook(w - 6, h * 0.62, 2);
  c.scenes.push({ x: w - 6, y: h * 0.62, r: 1.8 });
  s.area('heart', px, py, cw * 0.7, ch * 0.42);
  const lx = 4 + 1.5 * cw - 0.22 * cw;
  s.area('glade', lx, h - 7, 4, 3);
  c.spawn = { x: Math.round(lx) + 0.5, y: h - 4.5 };
  s.exitsAt({ one: rng.range(0.44, 0.66), two: [0.3, 0.74], three: [0.18, 0.5, 0.8] }, (x) => s.northRow(x));
}
