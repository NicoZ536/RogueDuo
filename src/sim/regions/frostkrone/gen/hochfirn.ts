/**
 * Die Feste Hochfirn (E-R4): cut stone, thick walls, gates. The gates are the fight: glazed ground in front of them, a
 * field that freezes the threshold in a steady beat, and always a second way for those who do not want to wait.
 *   torhaus      two halls behind each other, a guard passage beside them
 *   saalflucht   the great hall with aisles, armoury and chapel left and right
 *   wehrgang     a wall walk around the keep; the keep can be crossed
 */
import { Tile } from '../../../api';
import type { FkSite } from './site';

const F = Tile.Floor;
const RUN = Tile.FloorAlt;
const WALL = Tile.Wall;
const HALF = Math.PI / 2;

/** Opening of `width` in a horizontal wall (rows y0…y1) with its two gate leaves, glaze in front and the frozen beat. */
function gateH(s: FkSite, x: number, y0: number, y1: number, width: number, field: boolean, leaves = true): void {
  const cx = Math.floor(x);
  const half = width / 2;
  s.rect(cx - half + 0.5, y0, cx + half - 0.5, y1, F);
  const mid = (y0 + y1 + 1) / 2;
  const mx = cx + (width % 2 === 0 ? 0.5 : 0.5);
  if (leaves) for (const k of [-1, 1]) s.put('fk_steel_gate', mx + k * (half + 1.9), mid, HALF);
  s.ice(mx, y1 + 2.6, 2.6, 0.75, 0.6);
  if (field) s.fields.push({ shape: 'rect', x: mx, y: mid, r: half, h: Math.max(1.5, (y1 - y0 + 1) / 2 + 0.6) });
}
function gateV(s: FkSite, y: number, x0: number, x1: number, width: number, field: boolean): void {
  const cy = Math.floor(y);
  const half = width / 2;
  s.rect(x0, cy - half + 0.5, x1, cy + half - 0.5, F);
  const mid = (x0 + x1 + 1) / 2;
  if (field) s.fields.push({ shape: 'rect', x: mid, y: cy + 0.5, r: Math.max(1.5, (x1 - x0 + 1) / 2 + 0.6), h: half });
}

export function torhaus(s: FkSite): void {
  const { w, h, rng, c } = s;
  const x0 = 3;
  const x1 = w - 11; // the guard passage takes the rest
  const m = Math.round((x0 + x1) / 2);
  const wy = Math.round(h * 0.53);
  s.rect(x0 + 2, wy + 2, x1 - 1, h - 4, F, { cut: 2 });
  s.rect(x0, 5, x1, wy - 1, F, { cut: 2 });
  // guard passage with a sally room halfway
  s.rect(w - 8, 6, w - 4, h - 6, F, { cut: 1 });
  s.rect(w - 10, wy - 1, w - 3, wy + 3, F, { cut: 1 });
  gateV(s, h - 7.5, x1, w - 8, 3, false);
  gateV(s, 9, x1, w - 8, 3, true);
  gateH(s, m, wy, wy + 1, 4, true);
  // buttresses and a broken gallery in the north hall
  for (const k of [-1, 1]) {
    s.rect(m + k * 8, 5, m + k * 8 + 1, 7, WALL);
    s.rect(m + k * 8, wy - 3, m + k * 8 + 1, wy - 1, WALL);
    s.rect(m + k * 6, h - 5, m + k * 6 + 1, h - 4, WALL);
  }
  s.rect(m - 1.5, 6, m + 1.5, h - 4, RUN, { over: [F] });
  s.exitsAt({ one: m / w, two: [(m - 5) / w, (m + 5) / w], three: [(m - 6) / w, m / w, (m + 6) / w] }, (x) => s.northRow(x));
  c.spawn = { x: m + 0.5, y: h - 5.5 };
  s.ice(x0 + 5, h * 0.3, 3);
  for (const k of [-1, 1]) {
    c.columns.push({ x: m + k * 5, y: 8.5 }, { x: m + k * 5, y: wy - 3.5 });
    s.figure(m + 0.5 + k * 3.2, wy + 5.4, -HALF);
    s.figure(m + 0.5 + k * 3.2, wy - 4.6, HALF);
  }
  s.area('heart', m, h * 0.32, 8, 4);
  s.nook(w - 4.5, wy + 1);
  s.nook(x0 + 3.5, h - 6);
  c.landmark = { x: m + rng.pick([-10, 10]), y: h * 0.33 };
  c.scenes.push({ x: x0 + 2.5, y: wy - 3.4, r: 1.7 }, { x: w - 6, y: 8, r: 1.6 });
  s.fire(m + 7.6, wy + 4.2);
  s.fire(m - 7, h * 0.32);
  s.fire(w - 6.2, wy + 1);
}

export function saalflucht(s: FkSite): void {
  const { w, h, rng, c } = s;
  const m = Math.floor(w / 2);
  const a = Math.round(w * 0.25);
  const b = w - 1 - a;
  s.rect(a, 4, b, h - 4, F, { cut: 2 });
  s.rect(m - 4, 3, m + 4, 4, F);
  // aisles: rows of piers that are walls, not posts
  for (let y = 8; y < h - 7; y += 6) for (const k of [-1, 1]) s.rect(m + k * 5, y, m + k * 5, y + 2, WALL);
  // armoury in the west, chapel in the east, each two rooms deep with a way along the wall
  const wy = Math.round(h * 0.52);
  s.rect(3, 6, a - 3, wy - 2, F, { cut: 1 });
  s.rect(3, wy + 1, a - 3, h - 5, F, { cut: 1 });
  s.disc(w - a / 2 - 1.5, h * 0.36, a / 2 - 2, h * 0.22, F);
  s.rect(b + 3, h * 0.36, w - 4, h - 6, F, { cut: 2 });
  gateV(s, 9.5, a - 2, a - 1, 3, true);
  gateV(s, h - 8.5, a - 2, a - 1, 3, false);
  gateV(s, h * 0.36, b + 1, b + 3, 3, true);
  gateV(s, h - 9, b + 1, b + 2, 3, false);
  s.rect(6, wy - 2, 8, wy + 1, F);
  s.put('fk_ice_wall', 7.5, wy, 0);
  s.rect(m - 1.5, 5, m + 1.5, h - 4, RUN, { over: [F] });
  s.rect(m - 6, Math.round(h * 0.36), m + 6, Math.round(h * 0.36) + 2, RUN, { over: [F] });
  s.exitsAt({ one: (m + 0.5) / w, two: [(m - 6) / w, (m + 7) / w], three: [(m - 7) / w, (m + 0.5) / w, (m + 8) / w] }, (x) => s.northRow(x));
  c.spawn = { x: m + 0.5, y: h - 5.5 };
  s.ice(a + 3, 10, 2.8);
  s.ice(b - 3, h * 0.42, 2.8);
  s.ice(m, h * 0.6, 3.4);
  for (const k of [-1, 1]) for (const y of [7, h * 0.52]) s.figure(m + 0.5 + k * 3, y, k > 0 ? Math.PI : 0);
  s.area('heart', m, h * 0.36, 7, 5);
  s.nook(5, h - 7);
  s.nook(w - a / 2 - 1.5, h * 0.22);
  c.landmark = { x: w - a / 2 - 1.5, y: h * 0.34 };
  c.scenes.push({ x: 5.4, y: 8.4, r: 1.8 }, { x: w - 6, y: h - 8, r: 1.8 });
  s.fire(m - 3.2, h * 0.28);
  s.fire(m + 7.4, h - 7.4);
  s.fire(a / 2, wy + 3.4, rng.chance(0.5));
}

export function wehrgang(s: FkSite): void {
  const { w, h, rng, c } = s;
  const m = Math.floor(w / 2);
  s.rect(4, 5, w - 5, h - 5, F, { cut: 2 });
  // round towers at the corners
  for (const [x, y] of [[6.5, 7], [w - 6.5, 7], [6.5, h - 6.5], [w - 6.5, h - 6.5]]) s.disc(x, y, 4.2, 3.9, F);
  // the keep, its court, its gates (never opposite each other)
  const x0 = 10;
  const x1 = w - 11;
  const y0 = 10;
  const y1 = h - 11;
  s.rect(x0, y0, x1, y1, WALL, { cut: 1 });
  s.rect(x0 + 2, y0 + 2, x1 - 2, y1 - 2, F, { cut: 1 });
  gateH(s, m - (rng.chance(0.5) ? 6 : -6), y1 - 1, y1, 4, true);
  gateV(s, (y0 + y1) / 2, x0, x0 + 1, 3, true);
  gateV(s, (y0 + y1) / 2 + 1, x1 - 1, x1, 3, false);
  // the walk is broken by stair turrets: nobody shoots down its whole length
  s.rect(m - 1, 5, m + 1, 6, WALL);
  s.rect(m + 4, h - 7, m + 6, h - 5, WALL);
  s.rect(4, h / 2 + 2, 5, h / 2 + 3, WALL);
  s.rect(w - 6, h / 2 - 3, w - 5, h / 2 - 2, WALL);
  s.rect(6, 8, 8, h - 8, RUN, { over: [F] });
  s.rect(w - 9, 8, w - 7, h - 8, RUN, { over: [F] });
  s.exitsAt({ one: 0.3, two: [0.3, 0.7], three: [0.16, 0.36, 0.7] }, (x) => s.northRow(x));
  c.spawn = { x: m - 3.5, y: h - 6.5 };
  s.ice(w * 0.7, 7.5, 3.2);
  s.ice(w - 7, h * 0.55, 3);
  s.ice(m, (y0 + y1) / 2, 2.8);
  for (const k of [-1, 1]) {
    s.figure(m + k * 5, y0 - 1.2, -HALF);
    c.columns.push({ x: m + 0.5 + k * 6.5, y: y0 + 3.6 });
  }
  s.figure(x0 - 1.2, y1 - 1.6, Math.PI);
  s.figure(x1 + 2.2, y0 + 2, 0);
  s.area('heart', m, (y0 + y1) / 2, 7, 4);
  s.nook(5.6, h - 6);
  s.nook(w - 5.6, 6.4);
  c.landmark = { x: m + 0.5, y: (y0 + y1) / 2 - 0.2 };
  c.scenes.push({ x: w - 6, y: h - 6, r: 1.8 }, { x: 5.6, y: 6.6, r: 1.6 });
  s.fire(m + 0.5 - 7, (y0 + y1) / 2 + 2.6);
  s.fire(w - 7.5, h - 9.4);
  s.fire(7.5, 10);
}
