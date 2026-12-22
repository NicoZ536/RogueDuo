/**
 * Theme vr_kanalwerk — the machine rooms below the residence: right angles, basins, gratings, pipe walls.
 *   kamm        a crooked trunk walkway, basins on both sides like the teeth of a comb, service corridors around
 *   verteiler   an octagonal rotor platform between four basins, deep channels with bridges, a ring walkway
 *   schaltgang  three galleries at different heights, offset doors, basins between them
 */
import { Tile } from '../../../api';
import type { Site } from './site';

const F = Tile.Floor;
const LOW = Tile.FloorAlt;
const SEA = Tile.Water;
const DEEP = Tile.Pit;
const WALL = Tile.Wall;
const PLANK = Tile.Bridge;

function basin(s: Site, x0: number, y0: number, x1: number, y1: number): void {
  const r = s.rect(x0, y0, x1, y1, SEA);
  s.c.basins.push(r);
  for (const [x, y] of [[r.x0 - 0.4, r.y0 - 0.4], [r.x1 + 1.4, r.y0 - 0.4], [r.x0 - 0.4, r.y1 + 1.4], [r.x1 + 1.4, r.y1 + 1.4]]) s.c.fixtures.push({ def: 'vr_pipe_conduit', x, y, scale: 0.8 });
}
/** Pipe wall with one gap. */
function pipes(s: Site, x0: number, y0: number, x1: number, y1: number, gap: number, wide = 3): void {
  const vertical = Math.abs(y1 - y0) > Math.abs(x1 - x0);
  const len = vertical ? Math.abs(y1 - y0) : Math.abs(x1 - x0);
  const at = Math.round(len * gap);
  for (let k = 0; k <= len; k++) {
    if (k >= at - Math.floor(wide / 2) && k <= at + Math.floor(wide / 2)) continue;
    s.set(Math.round(vertical ? x0 : Math.min(x0, x1) + k), Math.round(vertical ? Math.min(y0, y1) + k : y0), WALL, [F, LOW]);
  }
}

export function kamm(s: Site): void {
  const { w, h, rng, c } = s;
  s.rect(2, 3, w - 3, h - 3, F, { cut: 3 });
  const y0 = Math.round(h * rng.range(0.46, 0.5));
  // overflow channel along one end, bridged
  const west = rng.chance(0.5);
  const ex = west ? 3 : w - 6;
  s.rect(ex, 8, ex + 2, h - 9, DEEP, { over: [F] });
  for (const y of [y0 - 5, y0 + 4]) s.rect(ex, y, ex + 2, y + 2, PLANK, { over: [DEEP] });
  const x0 = west ? 8 : 4;
  const bw = Math.floor((w - 12) / 3);
  // the trunk steps up and down between the teeth: basin and pump block alternate north and south of it
  for (let i = 0; i < 3; i++) {
    const x = x0 + i * bw;
    const up = i % 2 === 0;
    const mid = y0 + (up ? 2 : -2);
    const a = x + 1;
    const b = x + bw - 4;
    const [by0, by1, my0, my1] = up ? [7, mid - 4, mid + 3, h - 7] : [mid + 4, h - 7, 6, mid - 3];
    s.rect(x - 1, mid - 1, x + bw - 3, mid + 1, LOW, { over: [F] });
    basin(s, a, by0, b, by1);
    // the pump block: a niche faces the trunk, one corner has fallen in
    s.rect(a, my0, b, my1, WALL, { cut: 1 });
    const face = up ? my0 : my1;
    s.rect(a + 1, face + (up ? 0 : -1), a + 2, face + (up ? 1 : 0), F);
    c.fixtures.push({ def: 'vr_sluice_wheel', x: b - 0.4, y: face + (up ? -0.7 : 1.7), rot: up ? -Math.PI / 2 : Math.PI / 2, scale: 0.7 });
    if (i === 1) c.landmark = { x: x + bw / 2 - 1, y: mid + 0.5 };
    if (i < 2) pipes(s, x + bw - 2, 6, x + bw - 2, h - 6, i === 0 ? 0.6 : 0.4, 5);
  }
  // machine foundations cut into the ends of the hall
  const far = west ? w - 5 : 2;
  s.rect(far, 3, far + 2, 6 + rng.int(0, 2), WALL);
  s.rect(far, h - 7 - rng.int(0, 2), far + 2, h - 3, WALL);
  s.rect(w * 0.3, h - 3, w * 0.3 + 4, h - 3, WALL);
  // pump closet
  const nx = west ? w - 4.5 : 4.5;
  s.rect(nx - 2, y0 - 2, nx + 2, y0 + 3, F);
  s.nook(nx, y0 + 0.5, 2);
  s.nook(west ? 4.5 : w - 4.5, h - 6, 2);
  c.scenes.push({ x: nx, y: y0 + 0.5, r: 1.8 });
  s.area('heart', x0 + bw * 1.5, y0, 7, 3);
  s.area('glade', w * 0.8, h - 5, 4, 2.4);
  c.spawn = { x: Math.round(w * rng.range(0.42, 0.56)) + 0.5, y: h - 4.5 };
  s.exitsAt({ one: rng.range(0.28, 0.72), two: [0.24, 0.76], three: [0.18, 0.5, 0.82] }, () => 3);
}

export function verteiler(s: Site): void {
  const { w, h, rng, c } = s;
  const cx = Math.round(w / 2);
  const cy = Math.round(h * 0.5);
  s.rect(2, 3, w - 3, h - 3, F, { cut: 5 });
  // four corner blocks bite into the ring walkway: the outline steps in and out
  for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const x = sx ? w - 6 - rng.int(0, 2) : 2;
    const y = sy ? h - 7 : 3;
    if (rng.chance(0.75)) s.rect(x, y, x + rng.int(3, 5), y + rng.int(2, 3), WALL);
  }
  // deep channels in the arms of the cross
  s.rect(6, cy - 1, w - 7, cy + 1, DEEP, { over: [F] });
  s.rect(cx - 1, 7, cx + 1, h - 8, DEEP, { over: [F] });
  // four basins in the quadrants
  const qx = Math.max(5, Math.round((w / 2 - 12) * 0.72));
  const qy = Math.max(3, Math.round((h / 2 - 8) * 0.62));
  const ox = Math.round((cx - 7) / 2 + 3);
  const oy = Math.round((cy - 6) / 2 + 3);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const bx = cx + sx * (cx - ox);
      const by = cy + sy * (cy - oy);
      basin(s, bx - qx / 2, by - qy / 2, bx + qx / 2, by + qy / 2);
    }
  }
  // the rotor platform: octagon with a ring of grating
  s.rect(cx - 6, cy - 4, cx + 6, cy + 4, F, { cut: 3 });
  s.ring(cx + 0.5, cy + 0.5, 4.2, 2.9, 1.4, LOW, { over: [F] });
  c.landmark = { x: cx + 0.5, y: cy + 0.5 };
  // bridges: two per long arm, one per short arm, at different distances
  const a = rng.int(3, 5);
  for (const x of [cx - 8 - a, cx + 8 + rng.int(2, 4)]) s.rect(x - 1, cy - 1, x + 1, cy + 1, PLANK, { over: [DEEP] });
  s.rect(cx - 1, 9, cx + 1, 11, PLANK, { over: [DEEP] });
  s.rect(cx - 1, h - 12, cx + 1, h - 10, PLANK, { over: [DEEP] });
  // the lift commutes in the free arm
  const ax = cx + 8;
  const room = w - 8 - (cx + 13);
  if (room >= 5) c.rafts.push({ x: cx + 14.5, y: cy + 0.5, dir: 0, len: room - 2, r: 1.5 });
  void ax;
  // switch rooms west and east
  s.rect(2, cy - 5, 4, cy - 3, F);
  s.nook(4.6, cy - 4, 1.9);
  s.rect(w - 5, cy + 3, w - 3, cy + 5, F);
  s.nook(w - 4.8, cy + 4.6, 1.9);
  c.scenes.push({ x: 4.6, y: cy - 4, r: 1.7 }, { x: w - 4.8, y: cy + 4.6, r: 1.7 });
  pipes(s, cx - 9, 5, cx - 9, cy - 3, 0.5, 3);
  pipes(s, cx + 9, cy + 4, cx + 9, h - 5, 0.5, 3);
  s.area('heart', cx, cy, 6, 4);
  s.area('glade', cx - 10, h - 7, 4, 3);
  c.spawn = { x: cx + rng.int(-6, 6) + 0.5, y: h - 4.5 };
  s.exitsAt({ one: rng.range(0.34, 0.66), two: [0.28, 0.72], three: [0.24, 0.5, 0.76] }, () => 3);
}

export function schaltgang(s: Site): void {
  const { w, h, rng, c } = s;
  const x1 = Math.round(w * rng.range(0.3, 0.34));
  const x2 = Math.round(w * rng.range(0.66, 0.7));
  const drop = [rng.int(0, 2), rng.int(2, 3), 0];
  const rise = [rng.int(1, 3), 0, rng.int(1, 3)];
  s.rect(2, 3 + drop[0], x1 - 1, h - 3 - rise[0], F, { cut: 1 });
  s.rect(x1 + 1, 3 + drop[1], x2 - 1, h - 3, F, { cut: 1 });
  s.rect(x2 + 1, 3, w - 3, h - 3 - rise[2], F, { cut: 1 });
  // doors: high and low in the first wall, low and middle in the second
  const door = (x: number, y: number): void => {
    s.rect(x - 1, y, x + 1, y + 3, F);
    c.fixtures.push({ def: 'vr_sunglass_lamp', x: x + 0.5, y: y - 0.7 });
  };
  door(x1, 7);
  door(x1, h - 10);
  door(x2, Math.round(h * 0.42));
  door(x2, h - 9);
  // basins: long ones in the outer galleries, a pair in the middle hall around the generator
  basin(s, 6, 9 + drop[0], x1 - 5, h - 11 - rise[0]);
  basin(s, x1 + 4, 7 + drop[1], x2 - 5, 9 + drop[1] + rng.int(0, 1));
  basin(s, x1 + 5, h - 11, x2 - 4, h - 9);
  s.rect(x2 + 5, 8, w - 7, h - 9 - rise[2], DEEP);
  const gy = Math.round(h / 2) - 1;
  s.rect(x2 + 4, gy - 1, w - 6, gy + 1, PLANK, { over: [DEEP] });
  if (h - 9 - rise[2] - (gy + 2) >= 5) c.rafts.push({ x: x2 + 6.5, y: h - 10.5 - rise[2], dir: 0, len: Math.max(2, w - 7 - (x2 + 5) - 2), r: 1.5 });
  const mx = (x1 + x2) / 2;
  s.rect(mx - 1, gy - 1, mx + 1, gy, WALL);
  c.landmark = { x: mx + 0.5, y: gy + 3 };
  s.rect(x1 + 3, gy - 3, x2 - 3, gy + 4, LOW, { over: [F], cut: 2 });
  // recesses in the end walls
  s.rect(w - 6, 3, w - 3, 5, F);
  s.nook(w - 4.6, 5, 2);
  s.nook(4.6, h - 5.5 - rise[0], 2);
  c.scenes.push({ x: w - 4.6, y: 5, r: 1.8 }, { x: 4.6, y: h - 5.5 - rise[0], r: 1.8 });
  c.sluices.push({ x: x1 + 2.6, y: h - 7 });
  s.area('heart', mx, gy, 6, 5);
  s.area('glade', x1 / 2, 6 + drop[0], 4, 2.4);
  c.spawn = { x: Math.round(mx) + rng.int(-2, 2) + 0.5, y: h - 4.5 };
  s.exitsAt({ one: rng.range(0.14, 0.24), two: [0.17, 0.84], three: [0.15, 0.5, 0.84] }, (x) => s.northRow(x));
}
