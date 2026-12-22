/**
 * Theme vw_grabkammern — tombs hewn on an axis: ante-room, corridor, pillared hall, niches for the urns. The
 * corridors carry an inlaid lane of dark stone, and exactly there the plates of the hidden traps lie.
 *   achse     a processional axis with side chambers left and right, each behind its own passage
 *   kreuz     four arms around a well shaft; a gallery connects the arms at their ends
 *   schnecke  a corridor that coils around the burial chamber; two breaches cut through the coil
 */
import { Tile } from '../../../api';
import type { Board } from './board';

const F = Tile.Floor;
const ALT = Tile.FloorAlt;
const WALL = Tile.Wall;
const PIT = Tile.Pit;

/** Chamber with niches in its walls (urn rows) and chamfered corners. */
function chamber(s: Board, x: number, y: number, hw: number, hh: number, niches: boolean): void {
  s.rect(x - hw, y - hh, x + hw - 1, y + hh - 1, F, { cut: 1 });
  if (!niches) return;
  for (let k = -hw + 1.5; k < hw - 1; k += 3) s.rect(x + k, y - hh - 1, x + k + 0.9, y - hh, F);
}
/** Corridor with its inlaid lane; `traps` plates along it. */
function corridor(s: Board, x0: number, y0: number, x1: number, y1: number, wide: number, traps: number): void {
  s.stroke([{ x: x0, y: y0 }, { x: x1, y: y1 }], wide, F, { over: [WALL] });
  s.stroke([{ x: x0, y: y0 }, { x: x1, y: y1 }], 1.2, ALT, { over: [F] });
  const dir = Math.atan2(y1 - y0, x1 - x0);
  for (let i = 0; i < traps; i++) {
    const u = (i + 1) / (traps + 1);
    s.trap(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, dir);
  }
}

export function achse(s: Board): void {
  const { w, h, rng, c, n } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cw = Math.min(8, w * 0.24);
  // ante-room in the south, hall in the middle, burial chamber in the north
  chamber(s, cx, h - 5, cw * 0.72, 2.6, false);
  chamber(s, cx, h * 0.52, cw, h * 0.17, false);
  chamber(s, cx, 6.5, cw * 0.86, 3, true);
  corridor(s, cx, h - 6, cx, h * 0.6, 3.2, 1);
  corridor(s, cx - 3, h * 0.42, cx - 3, 8, 3, 1);
  corridor(s, cx + 3, h * 0.42, cx + 3, 8, 3, 1);
  // side chambers: stairs down on one side, a robbed store on the other
  const side = rng.pick([-1, 1]);
  const sx = w / 2 - 6.5;
  for (const k of [-1, 1]) {
    const x = cx + k * sx;
    const up = k === side;
    chamber(s, x, h * (up ? 0.3 : 0.38), 4.4, 3.4, true);
    chamber(s, x, h * (up ? 0.7 : 0.76), 4, 3, false);
    corridor(s, x, h * 0.34, x, h * 0.72, 3, 1);
    corridor(s, cx + k * (cw - 1), h * 0.54, x, h * 0.54, 3, 1);
    corridor(s, cx + k * (cw * 0.6), 6.5, x, 6.5, 3, 0);
    s.stroke([{ x, y: 6.5 }, { x, y: h * 0.32 }], 3, F, { over: [WALL] });
    s.nook(x, h * (up ? 0.72 : 0.78), 2);
    c.scenes.push({ x, y: h * (up ? 0.3 : 0.38), r: 2.2 });
    s.area('glade', x, h * (up ? 0.3 : 0.38), 3.4, 2.4);
    n.levers.push({ x, y: h * (up ? 0.72 : 0.78) });
  }
  // the hall keeps two rows of columns and the well in the middle
  for (const k of [-1, 1]) for (const o of [-0.62, 0.62]) c.columns.push({ x: cx + k * cw * 0.62, y: h * 0.52 + o * h * 0.15 });
  if (h > 23) s.rect(cx - 1.5, h * 0.52 - 1, cx + 1.4, h * 0.52 + 1, PIT);
  c.landmark = { x: cx, y: 6 };
  s.area('heart', cx, h * 0.52, cw - 1, h * 0.15);
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt({ one: 0.5, two: [0.36, 0.64], three: [0.2, 0.5, 0.8] }, (x) => s.northRow(x));
}

export function kreuz(s: Board): void {
  const { w, h, rng, c, n } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.48) + 0.5;
  const r = Math.min(6, h * 0.24);
  s.disc(cx, cy, r + 1.6, r, F);
  s.disc(cx, cy, r - 1, r - 1.4, ALT);
  s.disc(cx, cy, 2.3, 2, PIT);
  // arms: the southern one is the way in, the others end in chambers
  const ex = w / 2 - 6;
  corridor(s, cx, cy + r - 1, cx, h - 5, 3.4, 1);
  chamber(s, cx, h - 4.6, 5, 2.2, false);
  corridor(s, cx, cy - r + 1, cx, 5, 3.4, 0);
  chamber(s, cx, 5.5, 5.4, 2.6, true);
  for (const k of [-1, 1]) {
    corridor(s, cx + k * (r + 0.4), cy, cx + k * ex, cy, 3.2, 1);
    chamber(s, cx + k * ex, cy, 3.6, 4, true);
    // galleries: from each side chamber north and south around the outside
    corridor(s, cx + k * ex, cy - 3, cx + k * ex, 5.5, 3, 1);
    corridor(s, cx + k * ex, 5.5, cx + k * 4, 5.5, 3, 0);
    if (k === 1 || rng.chance(0.6)) {
      corridor(s, cx + k * ex, cy + 3, cx + k * ex, h - 5.5, 3, 0);
      corridor(s, cx + k * ex, h - 5.5, cx + k * 4, h - 5.5, 3, 1);
      s.nook(cx + k * ex, h - 5.5, 1.8);
    }
    n.levers.push({ x: cx + k * (ex + 1), y: cy + 1.5 });
    s.area('glade', cx + k * ex, cy, 2.8, 3);
    c.scenes.push({ x: cx + k * ex, y: cy - 1.4, r: 1.8 });
  }
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    c.columns.push({ x: cx + Math.cos(a) * (r + 0.1), y: cy + Math.sin(a) * (r - 1) });
  }
  c.landmark = { x: cx, y: 5 };
  s.area('heart', cx, cy, r + 1, r);
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt({ one: 0.5, two: [0.4, 0.6], three: [0.2, 0.5, 0.8] }, (x) => s.northRow(x));
}

export function schnecke(s: Board): void {
  const { w, h, rng, c, n } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.47) + 0.5;
  const ox = w / 2 - 4;
  const oy = h * 0.47 - 4;
  // outer coil, one gap in the lane where the wall came down
  const rect = (kx: number, ky: number): [number, number][] => [[cx - kx, cy + ky], [cx - kx, cy - ky], [cx + kx, cy - ky], [cx + kx, cy + ky]];
  const outer = rect(ox, oy);
  for (let i = 0; i < 3; i++) corridor(s, outer[i][0], outer[i][1], outer[i + 1][0], outer[i + 1][1], 3.4, 1);
  corridor(s, outer[0][0], outer[0][1], cx + 1, outer[0][1], 3.4, 1);
  corridor(s, outer[3][0], outer[3][1], cx + 1, outer[0][1], 3.4, 0);
  // burial chamber with an ambulatory
  const hw = ox - 5.2;
  const hh = Math.max(3.4, oy - 4.6);
  chamber(s, cx, cy, hw, hh, false);
  s.rect(cx - hw + 2, cy - hh + 1.6, cx + hw - 3, cy + hh - 2.4, ALT, { cut: 1 });
  for (const kx of [-1, 1]) for (const ky of [-1, 1]) c.columns.push({ x: cx + kx * (hw - 2), y: cy + ky * (hh - 1.7) });
  // ways in: door in the west, breach in the north-east, breach in the south-east
  s.rect(cx - hw - 4, cy - 1, cx - hw + 1, cy + 1, F);
  s.trap(cx - hw - 1.5, cy + 0.5, 0);
  s.disc(cx + hw * rng.range(0.3, 0.6), cy - hh - 1, 2, 2.6, F, { rough: 0.6 });
  s.disc(cx + hw * rng.range(0.1, 0.5), cy + hh + 1, 2.1, 2.8, F, { rough: 0.6 });
  s.disc(cx + hw + 2, cy + rng.range(-1, 1), 2.6, 1.9, F, { rough: 0.5 });
  // widened corners of the coil hold what the robbers left
  for (const [x, y] of outer) s.rect(x - 2.4, y - 2, x + 2.4, y + 2, F, { cut: 1 });
  s.nook(outer[1][0], outer[1][1], 1.8);
  s.nook(outer[3][0], outer[3][1], 1.8);
  n.levers.push({ x: outer[0][0], y: outer[0][1] }, { x: outer[3][0], y: outer[3][1] });
  c.scenes.push({ x: outer[2][0], y: outer[2][1], r: 1.6 });
  c.landmark = { x: cx, y: cy - 0.5 };
  s.area('heart', cx - hw * 0.4, cy, hw * 0.6, hh);
  s.area('glade', cx, cy - oy, 4, 1.5);
  s.rect(cx - 3, h - 7, cx + 3, h - 3, F, { cut: 1 });
  c.spawn = { x: cx, y: h - 4.5 };
  s.exitsAt({ one: rng.pick([0.36, 0.64]), two: [0.3, 0.7], three: [0.2, 0.5, 0.8] }, (x) => s.northRow(x));
}
