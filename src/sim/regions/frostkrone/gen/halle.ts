/**
 * Vorhallen der Stillen Halle (E-R5): round tombs. Everything lies in rings around a middle — nave, parapet,
 * ambulatory, niches — and everything has a counterpart on the other side.
 *   rund        nave and ambulatory with a parapet between them
 *   oktogon     octagon with four chapels, a cross of light stone
 *   doppelgruft two circles that cut each other, a tomb in the lens
 */
import { Tile } from '../../../api';
import type { FkSite } from './site';

const F = Tile.Floor;
const SEAL = Tile.FloorAlt;
const ICE = Tile.Ice;
const WALL = Tile.Wall;
const TAU = Math.PI * 2;
const HALF = Math.PI / 2;

/** Pillars on a ring, whole and cracked ones in turn. */
function wreath(s: FkSite, x: number, y: number, r: number, n: number, from: number): void {
  for (let i = 0; i < n; i++) {
    const a = from + (i / n) * TAU;
    s.put(i % 2 === 0 ? 'fk_ice_pillar_cracked' : 'fk_ice_pillar', x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
}
function niche(s: FkSite, cx: number, cy: number, r: number, a: number, what: string): void {
  const x = cx + Math.cos(a) * (r + 0.8);
  const y = cy + Math.sin(a) * (r + 0.8);
  s.disc(x, y, 2.6, 2.4, F);
  s.put(what, cx + Math.cos(a) * (r + 1.5), cy + Math.sin(a) * (r + 1.5), a + (what === 'fk_sarcophagus' ? 0 : Math.PI));
}
const DOORS = { one: 0.5, two: [0.32, 0.68], three: [0.26, 0.5, 0.74] } as const;
/** Thin outer ring: what the Queen's hall will do to its guests. */
function brittle(s: FkSite, cx: number, cy: number, r: number): void {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.26;
    if (Math.abs(Math.sin(a)) > 0.88) continue;
    for (let k = -2; k <= 2; k++) {
      const q = a + k * 0.09;
      s.disc(cx + Math.cos(q) * (r - 1.2), cy + Math.sin(q) * (r - 1.2), 1.1, 1.1, Tile.Cracked, { over: [F, ICE] });
    }
    s.thin.push({ x: cx + Math.cos(a) * (r - 1.2), y: cy + Math.sin(a) * (r - 1.2), r: 3 });
  }
}

export function rund(s: FkSite): void {
  const { w, h, rng, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h / 2) + 0.5;
  const r = Math.min(w, h) / 2 - 4.6;
  s.disc(cx, cy, r, r, F);
  s.rect(cx - 3, cy + r - 2, cx + 3, h - 3, F);
  s.disc(cx, cy, r * 0.56, r * 0.56, ICE, { over: [F] });
  s.ring(cx, cy, r * 0.42, r * 0.42, 1.4, SEAL, { over: [ICE] });
  s.disc(cx, cy, 2.6, 2.6, SEAL);
  // parapet with four gaps, turned out of the axes so that no line of sight runs through
  const turn = rng.range(0.25, 0.5);
  for (let i = 0; i < 4; i++) s.ring(cx, cy, r * 0.72, r * 0.72, 1.3, WALL, { from: (turn + i * HALF) % TAU, arc: 0.95 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    niche(s, cx, cy, r, a, i % 4 === 1 ? 'fk_statue_king' : 'fk_sarcophagus');
  }
  if (rng.chance(0.3)) brittle(s, cx, cy, r);
  for (let i = 0; i < 4; i++) s.sheets.push({ x: cx + Math.cos(i * HALF + 0.8) * r * 0.36, y: cy + Math.sin(i * HALF + 0.8) * r * 0.36, r: r * 0.24 });
  wreath(s, cx, cy, r * 0.56, 8, Math.PI / 8);
  s.exitsAt(DOORS, (x) => s.northRow(x));
  c.spawn = { x: cx, y: h - 5 };
  for (let i = 0; i < 4; i++) s.fire(cx + Math.cos(i * HALF + HALF / 2 + 0.05) * (r - 1.7), cy + Math.sin(i * HALF + HALF / 2 + 0.05) * (r - 1.7), i % 2 === 0);
  for (let i = 0; i < 4; i++) s.figure(cx + Math.cos(i * HALF + 0.2) * r * 0.28, cy + Math.sin(i * HALF + 0.2) * r * 0.28, i * HALF + 0.2 + Math.PI);
  for (let i = 0; i < 4; i++) s.fields.push({ shape: 'circle', x: cx + Math.cos(i * HALF + turn + 0.95 + 0.31) * r * 0.74, y: cy + Math.sin(i * HALF + turn + 0.95 + 0.31) * r * 0.74, r: 2.3, phase: i * 1.75 });
  s.area('heart', cx, cy, 7, 7);
  s.nook(cx + (r + 0.4) * Math.cos(Math.PI), cy, 2.4);
  s.disc(cx - r - 0.4, cy, 2.8, 2.6, F);
  s.disc(cx + r + 0.4, cy, 2.8, 2.6, F);
  s.nook(cx + r + 0.4, cy, 2.4);
  c.landmark = { x: cx, y: cy };
}

export function oktogon(s: FkSite): void {
  const { w, h, rng, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h / 2) + 0.5;
  const r = Math.min(w, h) / 2 - 4;
  s.rect(cx - r, cy - r, cx + r - 1, cy + r - 1, F, { cut: Math.round(r * 0.62) });
  // the cross of light stone, black ice in the four quarters
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x = cx + sx * r * 0.42;
    const y = cy + sy * r * 0.42;
    s.disc(x, y, r * 0.36, r * 0.36, ICE, { over: [F] });
    s.sheets.push({ x, y, r: r * 0.34 });
    // chapels in the cut corners, each behind a screen
    const qx = cx + sx * r * 0.74;
    const qy = cy + sy * r * 0.74;
    s.disc(qx, qy, 3.4, 3.2, F, { over: [WALL] });
    s.stroke([{ x: cx + sx * r * 0.45, y: cy + sy * r * 0.72 }, { x: cx + sx * r * 0.62, y: cy + sy * r * 0.55 }], 1.5, WALL);
    s.put(sx * sy > 0 ? 'fk_statue_king' : 'fk_sarcophagus', qx + sx * 1.3, qy + sy * 1.2, Math.atan2(-sy, -sx));
    s.fire(cx + sx * r * 0.5, cy + sy * r * 0.94, sx > 0);
  }
  s.rect(cx - 1.5, cy - r + 1, cx + 1.5, cy + r, SEAL, { over: [F, ICE] });
  s.rect(cx - r + 1, cy - 1.5, cx + r - 1, cy + 1.5, SEAL, { over: [F, ICE] });
  s.disc(cx, cy, 4.6, 4.6, SEAL, { over: [F, ICE] });
  s.rect(cx - 3, cy + r - 2, cx + 3, h - 3, F);
  // piers around the crossing
  for (let i = 0; i < 4; i++) {
    const a = i * HALF + HALF / 2;
    s.rect(cx + Math.cos(a) * r * 0.36 - 0.5, cy + Math.sin(a) * r * 0.36 - 0.5, cx + Math.cos(a) * r * 0.36 + 0.5, cy + Math.sin(a) * r * 0.36 + 0.5, WALL);
  }
  if (rng.chance(0.3)) for (const k of [-1, 1]) for (const v of [-1, 1]) s.crack(cx + k * (r - 1.6), cy + v * r * 0.3, 1.8);
  wreath(s, cx, cy, r * 0.62, 8, Math.PI / 8);
  s.exitsAt(DOORS, (x) => s.northRow(x));
  c.spawn = { x: cx, y: h - 5 };
  for (const k of [-1, 1]) {
    s.put('fk_sarcophagus', cx + k * (r - 1.4), cy - 3.6, k > 0 ? Math.PI : 0);
    s.put('fk_sarcophagus', cx + k * (r - 1.4), cy + 3.6, k > 0 ? Math.PI : 0);
    s.figure(cx + k * 2.7, cy - r * 0.62, HALF);
    s.figure(cx + k * 2.7, cy + r * 0.6, -HALF);
    s.fields.push({ shape: 'rect', x: cx + k * r * 0.56, y: cy, r: 1.5, h: 2.4, phase: k > 0 ? 0 : 3.5 });
  }
  s.fields.push({ shape: 'rect', x: cx, y: cy - r * 0.5, r: 2.4, h: 1.5, phase: 1.75 }, { shape: 'rect', x: cx, y: cy + r * 0.36, r: 2.4, h: 1.5, phase: 5.25 });
  s.area('heart', cx, cy, 6, 6);
  s.nook(cx - r * 0.74, cy - r * 0.74);
  s.nook(cx + r * 0.74, cy + r * 0.74);
  c.landmark = { x: cx, y: cy };
}

export function doppelgruft(s: FkSite): void {
  const { w, h, rng, c } = s;
  const cy = Math.floor(h * 0.5) + 0.5;
  const cx = Math.floor(w / 2) + 0.5;
  const r = Math.min(h / 2 - 5, w * 0.29);
  const d = r * 0.74;
  for (const k of [-1, 1]) {
    const x = cx + k * d;
    const y = cy + k * 1.8;
    s.disc(x, y, r, r, F);
    s.disc(x, y, r * 0.66, r * 0.66, ICE, { over: [F] });
    s.ring(x, y, r * 0.5, r * 0.5, 1.4, SEAL, { over: [ICE] });
    s.sheets.push({ x, y, r: r * 0.6 });
    for (const a of k < 0 ? [Math.PI * 0.75, Math.PI * 1.02, Math.PI * 1.32] : [-Math.PI * 0.27, 0.02, Math.PI * 0.27]) niche(s, x, y, r, a, a === Math.PI * 1.02 || a === 0.02 ? 'fk_statue_king' : 'fk_sarcophagus');
    wreath(s, x, y, r * 0.62, 6, k < 0 ? 0.5 : 0.2);
    s.disc(x, y, 1.6, 1.6, SEAL);
    s.put('fk_sarcophagus', x, y, k * 0.5);
    s.fire(x + k * r * 0.35, y - r * 0.78, k < 0);
    s.fire(x + k * r * 0.2, y + r * 0.8, k > 0);
    s.fields.push({ shape: 'circle', x: x - k * r * 0.42, y: y + k * r * 0.2, r: 2.4, phase: k > 0 ? 0 : 3.5 });
  }
  // the lens: two arcs of parapet and the tomb between them
  for (const k of [-1, 1]) {
    s.ring(cx - k * d, cy - k * 1.8, r, r, 1.4, WALL, { from: k > 0 ? -0.62 : Math.PI - 0.62, arc: 0.42 });
    s.ring(cx - k * d, cy - k * 1.8, r, r, 1.4, WALL, { from: k > 0 ? 0.24 : Math.PI + 0.24, arc: 0.38 });
  }
  s.rect(cx - 3, cy + r - 5, cx + 3, h - 3, F);
  s.disc(cx, 6.5, 5, 3.4, F);
  s.stroke([{ x: cx, y: 6 }, { x: cx, y: cy - 4 }], 5, F, { over: [WALL] });
  s.rect(cx - 1.5, 5, cx + 1.5, h - 4, SEAL, { over: [F] });
  s.exitsAt({ one: 0.5, two: [0.42, 0.58], three: [0.24, 0.5, 0.76] }, (x) => s.northRow(x));
  c.spawn = { x: cx, y: h - 5 };
  for (const k of [-1, 1]) s.figure(cx + k * 2.6, cy - r * 0.6, HALF);
  s.figure(cx - 2.4, cy + r * 0.55, -HALF);
  s.area('heart', cx + d, cy + 1.8, 6, 6);
  s.area('glade', cx - d, cy - 1.8, 6, 6);
  s.nook(cx - d - r * 0.6, cy - 1.8 + r * 0.76);
  s.nook(cx + d + r * 0.62, cy + 1.8 - r * 0.74);
  s.disc(cx - d - r * 0.6, cy - 1.8 + r * 0.76, 2.5, 2.3, F);
  s.disc(cx + d + r * 0.62, cy + 1.8 - r * 0.74, 2.5, 2.3, F);
  c.landmark = { x: cx + rng.range(-0.2, 0.2), y: cy };
}
