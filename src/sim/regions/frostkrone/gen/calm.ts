/**
 * Compositions of the calm rooms (E-R6); every room type is a place of its own.
 *   rast       hollow under a rock face (start)              lager      the merchant's sled in the lee
 *   vorsprung  chest beyond thin plates (treasure, outside)  kammer     chest behind three walls of ice (treasure, inside)
 *   eisring    shrine in a ring of black ice                 eisgruft   secret chamber sealed with ice
 *   huette     guard hut with a fire (rest)                  schachbrett the freezing board (challenge)
 *   zweifeuer  two bowls on two banks of a chasm (puzzle)
 */
import { Tile } from '../../../api';
import type { FkSite } from './site';

const F = Tile.Floor;
const PATH = Tile.FloorAlt;
const WALL = Tile.Wall;
const PIT = Tile.Pit;
const HALF = Math.PI / 2;
const DOORS = { one: 0.5, two: [0.3, 0.7], three: [0.22, 0.5, 0.78] } as const;

export function rast(s: FkSite): void {
  const { w, h, rng, c } = s;
  const cx = Math.floor(w * 0.5) + 0.5;
  // the hollow, a recess for the tent, an outlook over the drop
  s.disc(cx, h * 0.58, w * 0.3, h * 0.32, F, { rough: 1.8 });
  s.disc(w * 0.22, h * 0.45, 4, 3.4, F, { rough: 1 });
  s.disc(w * 0.84, h * 0.6, 4.6, 5, PIT, { rough: 1.2, over: [WALL, F] });
  s.disc(w * 0.74, h * 0.58, 2.6, 2.6, F, { over: [PIT] });
  s.disc(cx, h * 0.26, w * 0.24, 2.6, F, { rough: 0.8 });
  s.rect(w * 0.24, 4, w * 0.76, 6, F, { cut: 1 });
  c.spawn = { x: cx, y: h - 5 };
  s.exitsAt(DOORS, (x) => s.northRow(x));
  s.track([{ x: cx - 1, y: h * 0.5 }, { x: cx + 0.5, y: h * 0.3 }]);
  s.put('tent', w * 0.21, h * 0.42, 0.3);
  s.put('fk_sled_wreck', w * 0.3, h * 0.62, 0.5, 0.8);
  s.put('fk_banner_hochfirn', cx - 4, h * 0.36, HALF);
  s.put('fk_pine_frozen', w * 0.7, h * 0.44);
  s.fire(w * 0.33, h * 0.44);
  c.scenes.push({ x: w * 0.72, y: h * 0.6, r: 1.4 });
  void rng;
}

export function lager(s: FkSite): void {
  const { w, h, c } = s;
  const cx = Math.floor(w * 0.5) + 0.5;
  // an L of firm snow under an overhang; the wind blows outside
  s.disc(w * 0.42, h * 0.46, w * 0.3, h * 0.27, F, { rough: 1.8 });
  s.disc(w * 0.7, h * 0.66, w * 0.2, h * 0.22, F, { rough: 1.4 });
  s.disc(w * 0.2, h * 0.78, 4.4, 3, F, { rough: 1 });
  s.stroke([{ x: w * 0.2, y: h * 0.78 }, { x: w * 0.34, y: h * 0.56 }], 3.6, F);
  s.disc(w * 0.62, h * 0.34, 2.2, 1.6, WALL);
  s.disc(w * 0.88, h * 0.34, 4.2, 4.6, PIT, { rough: 1, over: [WALL, F] });
  s.rect(w * 0.2, 4, w * 0.8, 6, F, { cut: 1 });
  s.stroke([{ x: w * 0.76, y: 5.5 }, { x: w * 0.66, y: h * 0.5 }], 3.4, F, { over: [WALL, PIT] });
  c.spawn = { x: Math.floor(w * 0.68) + 0.5, y: h - 5 };
  s.stroke([c.spawn, { x: w * 0.68, y: h * 0.66 }], 4, F);
  s.exitsAt(DOORS, (x) => s.northRow(x));
  s.track([{ x: w * 0.6, y: h * 0.6 }, { x: cx - 1, y: h * 0.48 }]);
  s.spot('merchant', w * 0.34, h * 0.42);
  s.put('fk_sled_wreck', w * 0.34 - 3.2, h * 0.42 - 1, 0.2, 1.2);
  s.put('tent', w * 0.34 + 0.4, h * 0.42 - 3.4, HALF);
  s.put('crate', w * 0.34 + 3, h * 0.42 - 1.8);
  s.put('crate', w * 0.34 + 3.6, h * 0.42 - 0.8);
  s.put('urn', w * 0.34 - 2.6, h * 0.42 + 1.8);
  s.put('fk_banner_hochfirn', w * 0.34 + 2.2, h * 0.42 - 3, HALF);
  s.fire(w * 0.34 + 2.8, h * 0.42 + 2.4);
  c.scenes.push({ x: w * 0.2, y: h * 0.78, r: 1.8 });
}

export function vorsprung(s: FkSite): void {
  const { w, h, rng, c } = s;
  const k = rng.chance(0.5) ? 1 : -1;
  const X = (u: number): number => w * (0.5 + u * k);
  s.disc(w * 0.5, h * 0.62, w * 0.34, h * 0.26, F, { rough: 1.8 });
  s.disc(X(0.1), h * 0.3, w * 0.3, h * 0.2, F, { rough: 1.4 });
  // the chasm bites into the room; the chest stands on what is left in it
  s.disc(X(-0.24), h * 0.4, w * 0.22, h * 0.25, PIT, { rough: 1.2, over: [F, WALL] });
  s.disc(X(-0.26), h * 0.38, 3.4, 2.9, F, { rough: 0.6 });
  // short: thin plates; long: a rib around the edge
  s.stroke([{ x: X(-0.24), y: h * 0.42 }, { x: X(-0.1), y: h * 0.62 }], 3, Tile.Cracked, { over: [PIT] });
  s.thin.push({ x: X(-0.16), y: h * 0.52, r: 4.4 });
  s.stroke([{ x: X(-0.26), y: h * 0.36 }, { x: X(-0.24), y: h * 0.2 }, { x: X(-0.02), y: h * 0.2 }], 2.6, F, { over: [PIT, WALL] });
  s.spot('chest', X(-0.27), h * 0.37);
  s.ice(X(0.2), h * 0.62, 3.4);
  s.disc(X(0.36), h * 0.44, 3, 2.8, F);
  c.spawn = { x: Math.floor(w * 0.5) + 0.5, y: h - 5 };
  s.exitsAt({ one: 0.5 + 0.12 * k, two: k > 0 ? [0.5, 0.74] : [0.26, 0.5], three: k > 0 ? [0.44, 0.6, 0.76] : [0.24, 0.4, 0.56] }, (x) => s.northRow(x));
  s.track([{ x: X(0.06), y: h * 0.55 }, { x: X(0.1), y: h * 0.32 }]);
  s.put('fk_frost_crystal', X(-0.27) - 2.2 * k, h * 0.37 - 1);
  s.put('fk_ice_pillar', X(0.02), h * 0.36);
  c.scenes.push({ x: X(0.36), y: h * 0.44, r: 1.7 });
  s.fire(X(0.24), h * 0.3);
}

export function kammer(s: FkSite): void {
  const { w, h, rng, c } = s;
  const m = Math.floor(w / 2) + 0.5;
  const k = rng.chance(0.5) ? 1 : -1;
  s.rect(6, h * 0.34, w - 7, h - 5, F, { cut: 3 });
  s.rect(4, 5, w - 5, h * 0.34 + 2, F, { cut: 2 });
  s.rect(m - 9, Math.round(h * 0.34) + 2, m - 4, Math.round(h * 0.34) + 3, WALL);
  s.rect(m + 3, Math.round(h * 0.34) + 2, m + 8, Math.round(h * 0.34) + 3, WALL);
  // the treasury in the side wall, closed by three slabs of ice
  const tx = k > 0 ? w - 6 : 5;
  const ty = Math.round(h * 0.66);
  s.rect(tx - 3, ty - 4, tx + 3, ty + 4, WALL);
  s.rect(tx - 2, ty - 2, tx + 2, ty + 2, F);
  s.rect(tx - k * 4, ty - 1, tx - k * 3, ty + 1, F);
  for (let i = -1; i <= 1; i++) s.put('fk_ice_wall', tx + 0.5 - k * 3.3, ty + 0.5 + i * 1.05, HALF);
  s.spot('chest', tx + 0.5 + k * 0.4, ty + 0.5);
  s.ice(tx - k * 7, ty + 0.5, 3, 0.9);
  s.rect(m - 1.5, 6, m + 1.5, h - 5, PATH, { over: [F] });
  c.spawn = { x: m, y: h - 5.5 };
  s.exitsAt(DOORS, (x) => s.northRow(x));
  s.put('fk_statue_king', m - k * 8, h * 0.6, HALF);
  s.figure(m - k * 6.4, h * 0.6 + 2.6, -HALF);
  s.put('fk_weapon_rack_frozen', m - k * 9.4, h - 8);
  c.columns.push({ x: m - 4.5, y: 8.5 }, { x: m + 4.5, y: 8.5 });
  c.scenes.push({ x: k > 0 ? 6.5 : w - 6.5, y: 7.5, r: 1.8 });
  s.fire(m + k * 4.4, h * 0.5 + 2);
}

export function eisring(s: FkSite): void {
  const { w, h, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.48) + 0.5;
  const r = Math.min(w, h) * 0.33;
  s.disc(cx, cy, r + 1, r, F, { rough: s.roofed ? 0 : 1.2 });
  for (const a of [Math.PI * 0.92, Math.PI * 0.08, -Math.PI * 0.72, -Math.PI * 0.28]) s.disc(cx + Math.cos(a) * r * 1.02, cy + Math.sin(a) * r, 2.9, 2.6, F);
  s.disc(cx, cy, r * 0.74, r * 0.68, Tile.Ice, { over: [F] });
  s.sheets.push({ x: cx, y: cy, r: r * 0.7 });
  s.disc(cx, cy, 2.9, 2.6, PATH, { over: [Tile.Ice, F] });
  s.rect(cx - 1, cy, cx + 1, h - 4, PATH, { over: [Tile.Ice, F] });
  s.rect(cx - 3, h - 7, cx + 3, h - 3, F, { cut: 1 });
  s.stroke([{ x: cx, y: cy }, { x: cx, y: h - 5 }], 3, PATH, { over: [WALL] });
  s.spot('shrine', cx, cy);
  s.exitsAt(DOORS, () => 4);
  for (const e of c.exits) s.stroke([{ x: e.x, y: e.y + 1 }, { x: cx + (e.x - cx) * 0.7, y: cy - r * 0.7 }], 3.4, F);
  c.spawn = { x: cx, y: h - 5 };
  for (const k of [-1, 1]) {
    s.fire(cx + k * 3.6, cy + 2.6);
    s.put('fk_ice_pillar', cx + k * r * 0.6, cy - r * 0.55);
    s.figure(cx + k * 2, cy + r * 0.62, -HALF - k * 0.2);
    c.scenes.push({ x: cx + k * r * 1.02, y: cy + 1.4, r: 1.6 });
  }
  s.put('fk_ice_pillar', cx - r * 0.86, cy - 1);
  s.put('fk_ice_pillar', cx + r * 0.86, cy - 1);
}

export function eisgruft(s: FkSite): void {
  const { w, h, rng, c } = s;
  const k = rng.chance(0.5) ? 1 : -1;
  const X = (u: number): number => w * (0.5 + u * k);
  // two caves above each other and, off to the side, a third one that is frozen shut
  s.disc(X(0.14), h * 0.68, w * 0.27, h * 0.21, F, { rough: 1.6 });
  s.disc(X(0.17), h * 0.3, w * 0.24, h * 0.16, F, { rough: 1.2 });
  s.stroke([{ x: X(0.2), y: h * 0.66 }, { x: X(0.26), y: h * 0.48 }, { x: X(0.18), y: h * 0.32 }], 4.4, F, { wobble: 0.8 });
  s.disc(X(0.02), h * 0.47, 2.2, 1.8, WALL, { over: [F] });
  const tx = X(-0.33);
  const ty = Math.floor(h * 0.55) + 0.5;
  s.disc(tx, ty, 4.2, 4.4, F, { rough: 0.8 });
  const door = Math.floor(X(-0.15)) + 0.5;
  s.rect(door - 1, ty - 4, door, ty + 4, WALL);
  s.rect(Math.min(tx, door + 3.5 * k), ty - 1.5, Math.max(tx, door + 3.5 * k), ty + 0.5, F);
  for (let i = -1; i <= 1; i++) s.put('fk_ice_wall', door, ty + i * 1.05, HALF);
  s.disc(X(0.16), h * 0.68, 4.2, 2.8, Tile.Ice, { rough: 0.8, over: [F] });
  s.sheets.push({ x: X(0.16), y: h * 0.68, r: 3.4 });
  s.spot('chest', tx, ty);
  s.spot('lore0', X(0.36), h * 0.7);
  s.put('fk_frost_crystal', tx - k, ty - 3);
  s.put('fk_frost_crystal', tx + k * 0.6, ty + 3.2);
  s.put('fk_sarcophagus', X(0.36), h * 0.28, k > 0 ? Math.PI : 0, 0.9);
  s.figure(tx + k * 2, ty - 2.2, k > 0 ? 0 : Math.PI);
  s.put('fk_ice_pillar', X(0.02), h * 0.33);
  c.spawn = { x: Math.floor(X(0.12)) + 0.5, y: h - 5.5 };
  const doors = [X(0.17), X(0.32), X(0.02)].map((x) => x / w);
  s.exitsAt({ one: doors[0], two: k > 0 ? [doors[2], doors[1]] : [doors[1], doors[2]], three: k > 0 ? [doors[2], doors[0], doors[1]] : [doors[1], doors[0], doors[2]] }, (x) => s.northRow(x));
}

export function huette(s: FkSite): void {
  const { w, h, rng, c } = s;
  const k = rng.chance(0.5) ? 1 : -1;
  const m = Math.floor(w / 2) + 0.5;
  const X = (v: number): number => m + k * v;
  // guard hut: main room, bunk room, woodshed, a porch to the south
  s.rect(X(-7), 5, X(7), h - 8, F, { cut: 1 });
  s.rect(X(-4), h - 9, X(4), h - 4, F, { cut: 1 });
  s.rect(X(8), 7, X(8), 9, F);
  s.rect(X(9), 5, X(12), 11, F, { cut: 1 });
  s.rect(X(-12), h - 13, X(-9), h - 7, F, { cut: 1 });
  s.rect(X(-8), h - 11, X(-8), h - 10, F);
  s.rect(X(3), 5, X(3), 6, WALL);
  s.rect(X(-6), h - 12, X(-5), h - 12, WALL);
  s.disc(m, h * 0.46, 4.2, 3.2, PATH, { over: [F] });
  s.disc(X(-5), h - 9, 2.4, 1.6, Tile.Ice, { over: [F] });
  s.rect(m - 1, h * 0.46, m + 1, h - 4, PATH, { over: [F] });
  s.spot('rest', m, h * 0.46);
  s.put('fk_weapon_rack_frozen', X(5.6), 6.2, HALF, 0.8);
  s.put('fk_banner_hochfirn', X(-3), 5.2, HALF);
  s.put('crate', X(11.4), 6.2);
  s.put('crate', X(10.4), 6);
  s.put('urn', X(11.6), 7.4);
  s.put('tent', X(-10.4), h - 11, 0.2, 0.8);
  s.put('fk_sled_wreck', X(11), 10.2, 0.4, 0.7);
  s.fire(X(4), h * 0.46 + 2.4);
  c.spawn = { x: m, y: h - 5.5 };
  s.exitsAt({ one: 0.5, two: [0.36, 0.64], three: [0.34, 0.5, 0.66] }, () => 5);
}

export function schachbrett(s: FkSite): void {
  const { w, h, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.52) + 0.5;
  s.rect(5, 6, w - 6, h - 5, F, { cut: 5 });
  // bastions at the corners, buttresses along the sides
  for (const [x, y] of [[6.5, 8], [w - 6.5, 8], [6.5, h - 7], [w - 6.5, h - 7]]) s.disc(x, y, 3.6, 3.2, F, { rough: 0.6 });
  s.rect(3, cy - 2, 6, cy + 1, WALL);
  s.rect(w - 7, cy - 1, w - 4, cy + 2, WALL);
  s.rect(cx - 9, h - 6, cx - 6, h - 5, WALL);
  s.rect(cx + 6, 6, cx + 9, 7, WALL);
  s.rect(cx - 3, 4, cx + 3, 6, F);
  // the board: light and dark squares; what is light now will be ice in half a beat
  const sx = 6;
  const sy = 5;
  for (let j = -1; j <= 1; j++) {
    for (let i = -2; i <= 2; i++) {
      const x = cx + i * sx;
      const y = cy + j * sy;
      if ((i === 0 && j === 0) || Math.abs(x - cx) > w / 2 - 6) continue;
      const dark = (i + j) % 2 !== 0;
      s.rect(x - sx / 2 + 0.5, y - sy / 2 + 0.5, x + sx / 2 - 0.5, y + sy / 2 - 0.5, dark ? PATH : F, { over: [F] });
      s.fields.push({ shape: 'rect', x, y, r: sx / 2 - 0.3, h: sy / 2 - 0.3, phase: dark ? 3.5 : 0 });
    }
  }
  s.spot('altar', cx, cy);
  s.spot('chest', cx, 8.5);
  s.area('heart', cx, cy, 8, 6);
  c.columns.push({ x: cx - sx * 1.5, y: cy - sy / 2 }, { x: cx + sx * 1.5, y: cy - sy / 2 }, { x: cx - sx * 1.5, y: cy + sy / 2 }, { x: cx + sx * 1.5, y: cy + sy / 2 });
  s.ice(w * 0.18, h * 0.7, 2.6);
  s.ice(w * 0.82, h * 0.3, 2.6);
  c.scenes.push({ x: 6, y: h - 7, r: 1.7 }, { x: w - 6, y: 8, r: 1.7 });
  s.fire(cx - 5, 7.4);
  s.fire(cx + 5, h - 6.6);
  c.spawn = { x: cx, y: h - 5 };
  s.exitsAt({ one: 0.5, two: [0.32, 0.68], three: [0.26, 0.5, 0.74] }, (x) => s.northRow(x));
}

export function zweifeuer(s: FkSite): void {
  const { w, h, rng, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  // two banks and what lies between them; the gate wall is built into rows 1–6 later
  s.disc(w * 0.2, h * 0.56, w * 0.17, h * 0.3, F, { rough: 1.6 });
  s.disc(w * 0.8, h * 0.56, w * 0.17, h * 0.3, F, { rough: 1.6 });
  s.disc(cx, h - 6.5, w * 0.3, 3.4, F, { rough: 1 });
  s.rect(cx - 8, 8, cx + 8, 11, F, { cut: 1 });
  s.stroke([{ x: w * 0.2, y: h * 0.36 }, { x: cx - 5, y: 9.5 }], 4, F, { wobble: 0.6 });
  s.stroke([{ x: w * 0.8, y: h * 0.36 }, { x: cx + 5, y: 9.5 }], 4, F, { wobble: 0.6 });
  s.disc(cx, h * 0.56, w * 0.17, h * 0.2, PIT, { rough: 1, over: [WALL, F] });
  // behind the gate wall: only the doors have to hang together
  s.rect(w * 0.14, 2, w * 0.86, 4, F);
  s.rect(cx - 1, 4, cx + 1, 9, F);
  // a needle of ice in the chasm, one plank way for the hasty
  s.put('fk_ice_pillar', cx, h * 0.5);
  s.rect(w * 0.3, Math.round(h * 0.6), w * 0.7, Math.round(h * 0.6) + 1, Tile.Bridge, { over: [PIT, WALL] });
  s.put('fk_ice_bridge', cx, Math.round(h * 0.6) + 1, 0);
  s.ice(w * 0.26, h * 0.72, 3);
  s.ice(w * 0.76, h * 0.4, 3);
  s.fire(w * 0.13, h * 0.52, false);
  s.fire(w * 0.87, h * 0.52, false);
  for (const k of [-1, 1]) {
    s.figure(cx + k * w * 0.33, h * 0.44, HALF);
    s.put('fk_banner_hochfirn', cx + k * 2.8, 8.2, HALF);
  }
  c.scenes.push({ x: w * 0.24, y: h * 0.8, r: 1.7 }, { x: w * 0.78, y: h * 0.78, r: 1.7 });
  c.spawn = { x: cx, y: h - 5 };
  s.exitsAt({ one: 0.5, two: [0.3, 0.7], three: [0.2, 0.5, 0.8] }, () => 2);
  void rng;
}
