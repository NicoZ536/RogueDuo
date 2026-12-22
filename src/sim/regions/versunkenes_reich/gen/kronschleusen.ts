/**
 * Theme vr_kronschleusen — the crown locks: long quays, canals between them, dam walls with buttresses.
 *   treppe    three quays, the canals step sideways at two lock gates; a lock house in the middle
 *   wehr      a dam crown sweeps through the room: the lake behind it, the spillway basin in front
 *   kammern   three lock chambers in a row, gates staggered, a gallery behind them
 */
import { Tile } from '../../../api';
import type { Site } from './site';

const F = Tile.Floor;
const LOW = Tile.FloorAlt;
const SEA = Tile.Water;
const DEEP = Tile.Pit;
const WALL = Tile.Wall;
const PLANK = Tile.Bridge;

/** Buttresses: teeth of the dam wall every few metres (niches between them). */
function buttresses(s: Site, y: number, depth: number, x0: number, x1: number, gap: number, skip: readonly number[]): void {
  for (let x = x0; x <= x1; x += gap) {
    if (skip.some((k) => Math.abs(k - x) < 4)) continue;
    s.rect(x, y, x + 1, y + depth - 1, WALL);
  }
}

export function treppe(s: Site): void {
  const { w, h, rng, c } = s;
  const g1 = Math.round(w * rng.range(0.28, 0.34));
  const g2 = Math.round(w * rng.range(0.62, 0.7));
  const turn = rng.chance(0.5) ? 1 : -1;
  const steps = [0, 2 * turn, -1 * turn];
  const off = (x: number): number => {
    // a step takes two columns: the canal runs diagonally past the gate
    if (x < g1) return steps[0];
    if (x < g1 + 2) return (steps[0] + steps[1]) / 2;
    if (x < g2) return steps[1];
    if (x < g2 + 2) return (steps[1] + steps[2]) / 2;
    return steps[2];
  };
  const deepW = rng.int(5, 6);
  const wetW = 4;
  const nq = 6 + Math.max(0, Math.floor((h - 28) / 2)); // rows of the north quay
  const mq = 5;
  const south = (x: number): number => h - 3 - Math.max(0, Math.round(s.noise.at(x * 0.17, 4) * 1.6 + 0.4));
  for (let x = 2; x < w - 2; x++) {
    const o = Math.round(off(x));
    const n1 = 2 + nq + o;
    for (let y = 3; y <= south(x); y++) {
      let t: number = F;
      if (y >= n1 && y < n1 + deepW) t = DEEP;
      else if (y >= n1 + deepW + mq && y < n1 + deepW + mq + wetW) t = SEA;
      s.set(x, y, t);
    }
  }
  const mid = (x: number): number => 2 + nq + Math.round(off(x)) + deepW + mq / 2;
  // round towers at both ends of the middle quay bulge into the canals
  s.disc(5.5, mid(5), 4, 4.2, F);
  s.disc(w - 5.5, mid(w - 5), 4, 4.2, F);
  // the lock house: a block on a widened quay, passable on both sides
  const hx = (g1 + g2) / 2 + 1;
  const hy = mid(hx);
  s.disc(hx, hy, 7, 4.4, F, { over: [DEEP, SEA] });
  s.rect(hx - 2.5, hy - 1.5, hx + 1.5, hy + 0.5, WALL);
  c.landmark = { x: hx + 4, y: hy };
  c.sluices.push({ x: hx - 0.5, y: hy + 2.6 });
  // bridges over the deep canal, one near each gate, never opposite the wading places
  const b1 = g1 - rng.int(4, 6);
  const b2 = g2 + rng.int(5, 7);
  for (const bx of [b1, b2]) {
    const top = 2 + nq + Math.round(off(bx));
    s.rect(bx - 1, top - 1, bx + 1, top + deepW, PLANK, { over: [DEEP] });
  }
  // grating strips on the quays: what the flood takes first
  s.rect(g1 + 4, 5, g2 - 3, 6, LOW, { over: [F] });
  s.rect(4, h - 6, w - 5, h - 5, LOW, { over: [F] });
  // the raft between the bridges
  const rx = Math.round((g1 + g2) / 2) + rng.int(-4, -2);
  const rt = 2 + nq + Math.round(off(rx));
  if (deepW >= 6) c.rafts.push({ x: rx + 0.5, y: rt + 1.5, dir: Math.PI / 2, len: deepW - 3, r: 1.5 });
  // the shallow canal flows in three stretches
  const flow = rng.chance(0.5) ? 0 : Math.PI;
  for (const [x0, x1] of [[10, g1 - 2], [g1 + 3, g2 - 2], [g2 + 3, w - 11]]) {
    if (x1 - x0 < 4) continue;
    const y0 = 2 + nq + Math.round(off(x0 + 1)) + deepW + mq;
    c.lanes.push({ x0, y0, x1: Math.min(x1, x0 + 11), y1: y0 + wetW - 1, dir: flow });
  }
  // pump rooms at the ends of the south quay, behind a wall with a door
  const py = h - 8;
  s.rect(2, py - 1, 8, h - 3, WALL);
  s.rect(3, py + 1, 7, h - 4, F);
  s.rect(8, py + 2, 8, py + 3, F);
  s.nook(5.2, h - 5);
  c.scenes.push({ x: 5, y: h - 5.5, r: 2 });
  if (rng.chance(0.6)) {
    s.rect(w - 9, 3, w - 9, 6, WALL);
    s.rect(w - 9, 6, w - 9, 7, F);
    s.nook(w - 5.5, 5);
  }
  s.area('heart', hx, hy, 9, 5);
  s.area('glade', b1, 6, 5, 3);
  s.area('glade', b2, h - 6, 5, 3);
  c.spawn = { x: Math.round(w * rng.range(0.26, 0.4)) + 0.5, y: h - 4.5 };
  s.exitsAt({ one: rng.range(0.66, 0.78), two: [0.4, 0.8], three: [0.14, 0.5, 0.78] }, () => 3);
  buttresses(s, 3, 2, 5, w - 6, 6, c.exits.map((e) => e.x));
}

export function wehr(s: Site): void {
  const { w, h, rng, c } = s;
  const cx = w / 2 + rng.range(-2, 2);
  const top = h * rng.range(0.38, 0.42);
  const bow = h * rng.range(0.26, 0.31);
  const crown = (x: number): number => top + bow * ((x - cx) / (w / 2)) ** 2;
  const half = 2.7;
  for (let x = 2; x < w - 2; x++) {
    const y0 = crown(x + 0.5);
    const north = 3 + Math.max(0, Math.round(s.noise.at(x * 0.2, 9) * 1.5));
    for (let y = north; y < h - 2; y++) {
      const d = y + 0.5 - y0;
      let t: number;
      if (d < -half) t = y < north + 4 ? F : SEA; // shore quay, then the lake behind the dam
      else if (d <= half) t = F;
      else if (y >= h - 7 + Math.round(s.noise.at(x * 0.15, 40))) t = F; // promenade below
      else t = DEEP;
      s.set(x, y, t);
    }
  }
  // spillways: three openings through which the lake runs over the crown into the basin
  const flow: number[] = [];
  for (const u of [-0.42, 0.04, 0.45]) {
    const x = Math.round(cx + u * w * 0.5 + rng.int(-1, 1));
    flow.push(x);
    const y0 = Math.floor(crown(x) - half);
    const y1 = Math.floor(crown(x) + half);
    s.rect(x - 1, y0 - 1, x + 1, y1 + 1, SEA, { over: [F] });
    c.lanes.push({ x0: x - 1, y0: y0 - 1, x1: x + 1, y1, dir: Math.PI / 2 });
  }
  // the old intake tower in the basin: a bridge from the promenade, a raft from the crown
  const ix = cx + rng.range(-3, 3);
  const iy = (crown(ix) + half + h - 7) / 2 + 0.5;
  const ir = Math.min(3.2, (h - 7 - crown(ix) - half) / 2 - 0.6);
  s.disc(ix, iy, ir + 1.2, ir, F);
  s.rect(ix - 1, iy, ix + 1, h - 6, PLANK, { over: [DEEP] });
  s.area('nook', ix, iy, ir, ir);
  c.landmark = { x: ix, y: iy };
  // stairs down the banks: broad and dry on one side, narrow and low on the other
  const broad = rng.chance(0.5) ? -1 : 1;
  for (const side of [-1, 1]) {
    const wide = side === broad ? 5 : 3;
    const x0 = side < 0 ? 2 : w - 2 - wide;
    s.rect(x0, crown(x0 + 1), x0 + wide - 1, h - 6, side === broad ? F : LOW, { over: [DEEP] });
  }
  // gatehouses where the crown meets the banks
  for (const side of [-1, 1]) {
    const gx = side < 0 ? 6 : w - 7;
    const gy = crown(gx);
    s.disc(gx, gy, 4.6, 4.2, F);
    s.rect(gx - 1, gy - 1, gx + 1, gy, WALL);
    s.area('glade', gx, gy + 1.5, 4, 3);
    c.sluices.push({ x: gx - side * 2.6, y: gy + 0.5 });
  }
  // low gratings on the crown and the promenade
  s.each((x, y, t) => (t === F && Math.abs(y + 0.5 - crown(x + 0.5)) < 0.9 && x % 9 < 6 ? LOW : t));
  s.rect(4, h - 4, w - 5, h - 4, LOW, { over: [F] });
  // boat house on the shore quay
  const nx = rng.chance(0.5) ? 5 : w - 6;
  s.disc(nx, 6, 3.4, 3, F);
  s.nook(nx + (nx < cx ? 0.5 : -0.5), 5.5);
  c.scenes.push({ x: nx, y: 6, r: 2 }, { x: ix, y: iy, r: ir });
  if (h - 7 - iy > 3 && iy - ir - crown(ix) - half >= 3.6) c.rafts.push({ x: Math.round(ix - 5) + 0.5, y: Math.floor(crown(ix - 5) + half) + 2.5, dir: Math.PI / 2, len: Math.max(2, h - 7 - Math.floor(crown(ix - 5) + half) - 4), r: 1.5 });
  s.area('heart', cx, crown(cx), 8, 3);
  c.spawn = { x: Math.round(cx + w * rng.range(-0.3, -0.16)) + 0.5, y: h - 4.5 };
  s.exitsAt({ one: rng.range(0.42, 0.62), two: [0.3, 0.72], three: [0.2, 0.5, 0.8] }, (x) => s.northRow(x));
}

export function kammern(s: Site): void {
  const { w, h, rng, c } = s;
  const x1 = Math.round(w * rng.range(0.32, 0.36));
  const x2 = Math.round(w * rng.range(0.64, 0.69));
  const spans: [number, number][] = [[2, x1 - 1], [x1 + 1, x2 - 1], [x2 + 1, w - 3]];
  const lift = [rng.int(0, 2), rng.int(-1, 0), rng.int(1, 2)];
  // gallery along the dam wall
  s.rect(3, 3, w - 4, 6, F);
  spans.forEach(([a, b], i) => {
    const y0 = 8 + (i === 1 ? 0 : 1);
    const y1 = h - 3 - lift[i];
    s.rect(a, y0, b, y1, F, { cut: 2 });
    // the chamber basin with its walkway; the middle one is the deep one
    const deep = i === 1;
    const pad = 4;
    const bx0 = a + pad + (i === 2 ? -1 : 0);
    const bx1 = b - pad + (i === 0 ? 1 : 0);
    const by0 = y0 + 4;
    const by1 = y1 - 4;
    if (bx1 - bx0 >= 3 && by1 - by0 >= 3) {
      s.rect(bx0, by0, bx1, by1, deep ? DEEP : SEA, { cut: 1 });
      if (deep) {
        // lock gates as plank ways: one across, one along the edge
        const px = Math.round((bx0 + bx1) / 2);
        s.rect(px - 1, by0, px + 1, by1, PLANK, { over: [DEEP] });
        s.rect(px - 3.5, (by0 + by1) / 2 - 2.5, px + 3.5, (by0 + by1) / 2 + 2.5, F, { cut: 2 });
        c.landmark = { x: px + 0.5, y: (by0 + by1) / 2 + 0.5 };
      } else {
        c.basins.push({ x0: bx0, y0: by0, x1: bx1, y1: by1 });
        c.lanes.push({ x0: bx0, y0: by0, x1: Math.min(bx1, bx0 + 9), y1: by1, dir: i === 0 ? 0 : Math.PI });
      }
    }
    // stairs up to the gallery
    const dx = Math.round(i === 0 ? a + 4 : i === 1 ? b - 4 : a + 5);
    s.rect(dx - 1, 6, dx + 2, y0 + 1, LOW, { over: [WALL, F] });
  });
  // gates between the chambers: staggered, so that the way winds
  const gateY = [h - 9, 12];
  [x1, x2].forEach((gx, i) => {
    s.rect(gx - 1, gateY[i], gx + 1, gateY[i] + 3, F);
    s.rect(gx - 1, gateY[i] + (i === 0 ? -5 : 6), gx + 1, gateY[i] + (i === 0 ? -4 : 7), LOW, { over: [WALL] }); // the wicket next to it
    c.sluices.push({ x: gx + (i === 0 ? 2.6 : -1.6), y: gateY[i] + (i === 0 ? -1.4 : 5) });
  });
  s.area('heart', (x1 + x2) / 2, h / 2 + 2, 7, 6);
  s.area('glade', x1 / 2 + 1, h - 6, 5, 3);
  s.area('glade', (x2 + w) / 2, 11, 5, 3);
  // machine closets
  const nx = w - 6;
  s.nook(nx, h - 5 - lift[2], 2.4);
  s.rect(w - 8, 3, w - 8, 5, WALL);
  s.nook(w - 5, 4.6, 2.2);
  c.scenes.push({ x: nx, y: h - 5.5 - lift[2], r: 2 }, { x: w - 5, y: 4.6, r: 1.6 });
  c.spawn = { x: Math.round(x1 / 2) + 0.5, y: h - 4.5 - lift[0] };
  s.exitsAt({ one: rng.range(0.52, 0.72), two: [0.46, 0.76], three: [0.12, 0.45, 0.75] }, () => 3);
  buttresses(s, 3, 2, 8, w - 12, 7, c.exits.map((e) => e.x));
}
