/**
 * Compositions of the story and event rooms (StoryBeatDef.staging / EventRoomDef.staging, E-R6). Every room sets the
 * station of its type ('story' or 'altar'), two places for tablets and the camera marks 'npc' and 'exit'.
 */
import { Tile } from '../../../api';
import type { Point } from '../../../world/grid';
import type { FkSite } from './site';
import { along } from './site';
import { procession } from './zug';

const F = Tile.Floor;
const PATH = Tile.FloorAlt;
const WALL = Tile.Wall;
const PIT = Tile.Pit;
const ICE = Tile.Ice;
const HALF = Math.PI / 2;
const THREE = { one: 0.5, two: [0.3, 0.7], three: [0.22, 0.5, 0.78] } as const;

function stage(s: FkSite, x: number, y: number): void {
  s.spot('story', x, y);
  s.spot('altar', x, y);
}
function tablets(s: FkSite, a: Point, b: Point): void {
  s.spot('lore0', a.x, a.y);
  s.spot('lore1', b.x, b.y);
}

/** A camp somebody left in the middle of the night: a tent, two bedrolls, a dead fire. */
export function camp(s: FkSite): void {
  const { w, h, c } = s;
  const cx = Math.floor(w * 0.5) + 0.5;
  s.disc(w * 0.46, h * 0.5, w * 0.34, h * 0.32, F, { rough: 2 });
  s.disc(w * 0.2, h * 0.38, 4, 3.4, F, { rough: 1 });
  s.disc(w * 0.88, h * 0.55, w * 0.13, h * 0.32, PIT, { rough: 1.6, over: [WALL, F] });
  s.disc(w * 0.76, h * 0.7, 3.2, 2.6, F, { rough: 0.8, over: [WALL, PIT] });
  s.stroke([{ x: w * 0.76, y: h * 0.7 }, { x: w * 0.6, y: h * 0.6 }], 3.4, F, { over: [WALL, PIT] });
  s.rect(w * 0.2, 4, w * 0.8, 6, F, { cut: 1 });
  s.stroke([{ x: cx, y: 5 }, { x: w * 0.46, y: h * 0.4 }], 5, F, { wobble: 0.8 });
  s.stroke([{ x: cx, y: h - 5 }, { x: w * 0.46, y: h * 0.6 }], 5, F, { wobble: 0.8 });
  const fx = Math.floor(w * 0.44) + 0.5;
  const fy = Math.floor(h * 0.48) + 0.5;
  // dead ashes: the ring of a fire without the fire
  s.put('fk_campfire_out', fx, fy);
  s.put('bones', fx + 0.9, fy + 0.4);
  s.put('tent', fx - 4.2, fy - 1.6, 0.3);
  s.put('fk_bedroll', fx - 1.6, fy + 1.6, 0.4);
  s.put('fk_bedroll', fx + 1.7, fy + 1.5, -0.4);
  s.put('fk_sled_wreck', fx + 4.6, fy - 2.4, 0.7);
  stage(s, fx + 0.5, fy + 3.6);
  tablets(s, { x: w * 0.2, y: h * 0.4 }, { x: w * 0.76, y: h * 0.7 });
  s.spot('npc', fx + 3, fy + 2.4);
  c.scenes.push({ x: w * 0.3, y: h * 0.68, r: 1.6 });
  c.spawn = { x: cx, y: h - 5 };
  s.exitsAt(THREE, () => 4);
  s.fire(fx - 5.4, fy + 2.2, false);
}

/** The procession without enemies: the empty bier in the middle, three lanterns that can be lit. */
export function zug(s: FkSite): void {
  const { w, h, rng, c } = s;
  const road = s.curve([{ x: 5, y: h * 0.66 }, { x: w * 0.28, y: h * 0.7 }, { x: w * 0.5, y: h * 0.52 }, { x: w * 0.74, y: h * 0.58 }, { x: w - 5.5, y: h * 0.5 }], 8);
  s.stroke(road, 8.6, F, { wobble: 1.6 });
  s.each((x, y, t) => (t === WALL && y > along(road, x / w).y + 2 ? PIT : t));
  for (let i = 0; i < w; i++) for (let y = h - 2; y < h; y++) s.l.tiles[y * w + i] = Tile.Void;
  for (const u of [0.24, 0.52, 0.8]) {
    s.disc(w * u, h * 0.3, 3.8, 2.8, F, { rough: 1 });
    s.stroke([{ x: w * u, y: h * 0.3 }, along(road, u)], 4, F, { over: [WALL], wobble: 0.6 });
  }
  const half = along(road, 0.5);
  s.disc(half.x, half.y - 2, 8, 4.6, F, { over: [WALL], rough: 0.8 });
  s.landings({ one: 0.8, two: [0.5, 0.82], three: [0.24, 0.52, 0.82] }, () => 4.4, road, [WALL]);
  s.stroke(road, 4, PATH, { over: [F] });
  const b = procession(s, road, 0.16, 0.92, 0.5, 14);
  stage(s, b.x, b.y - 3.6);
  tablets(s, { x: w * 0.24, y: h * 0.29 }, { x: w * 0.8, y: h * 0.29 });
  s.spot('npc', b.x + 3, b.y - 3);
  ['lantern1', 'lantern2', 'lantern3'].forEach((tag, i) => {
    const p = along(road, 0.3 + i * 0.22);
    s.spot(tag, p.x + rng.range(-0.5, 0.5), p.y + 3);
  });
  s.put('fk_sled_wreck', w * 0.36, h * 0.8, 0.4);
  c.spawn = { x: 6.5, y: h * 0.66 };
  s.fire(b.x - 4.6, b.y - 3.2);
  s.abyss(2, 4);
}

/** The chapel: the king's likeness, biers for benches; somebody hums behind the wall. */
export function kapelle(s: FkSite): void {
  const { w, h, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  s.rect(cx - 7, 6, cx + 7, h - 5, F, { cut: 2 });
  s.disc(cx, 7.5, 5.4, 4, F);
  // side aisles, a vestry, a collapsed corner
  s.rect(4, 9, cx - 10, h - 8, F, { cut: 1 });
  s.rect(cx + 9, 9, w - 5, h - 8, F, { cut: 1 });
  for (const y of [11, h - 11]) for (const k of [-1, 1]) s.rect(cx + k * 8.5 - 1, y, cx + k * 8.5 + 1, y + 2, F);
  s.disc(w - 4, h - 7, 4.6, 3.6, PIT, { rough: 1, over: [F, WALL] });
  s.rect(cx - 1.5, 7, cx + 1.5, h - 4, PATH, { over: [F] });
  s.rect(cx - 3, h - 6, cx + 3, h - 3, F);
  s.put('fk_statue_king', cx, 5.6, HALF, 1.4);
  for (let r = 0; r < 3; r++) for (const k of [-1, 1]) s.put('fk_bier_empty', cx + k * 4, 12.2 + r * 2.9, HALF);
  s.figure(cx - 4.1, h - 8.4, -HALF);
  s.figure(cx + 2.6, 9.6, -HALF);
  s.figure(6.2, h * 0.5, 0);
  stage(s, cx, 9.4);
  tablets(s, { x: 5.6, y: 11.5 }, { x: w - 6, y: 11.5 });
  s.spot('npc', cx + 2.4, 11);
  for (const k of [-1, 1]) {
    s.fire(cx + k * 5.2, 9.2, k > 0);
    s.put('fk_banner_hochfirn', cx + k * 3, 6.4, HALF);
    s.put('fk_ice_pillar', cx + k * 5.4, h - 7);
  }
  s.disc(cx - 12, h - 10, 2.8, 2, ICE, { over: [F] });
  s.sheets.push({ x: cx - 12, y: h - 10, r: 2.4 });
  c.scenes.push({ x: 6, y: h - 10, r: 1.6 });
  c.spawn = { x: cx, y: h - 5 };
  s.exitsAt({ one: 0.68, two: [0.32, 0.68], three: [0.2, 0.36, 0.68] }, (x) => s.northRow(x));
}

/** The gallery: a long bent corridor, a figure in every niche; one of them reaches out. */
export function galerie(s: FkSite): void {
  const { w, h, c } = s;
  const y = Math.floor(h * 0.46);
  s.rect(4, y - 2, w - 5, y + 3, F, { cut: 1 });
  s.rect(4, y + 3, 10, h - 4, F, { cut: 1 });
  s.rect(w - 18, 5, w - 5, 8, F, { cut: 1 });
  s.rect(w - 11, 5, w - 5, y, F, { cut: 1 });
  const n = Math.floor((w - 18) / 4.4);
  for (let i = 0; i < n; i++) {
    const x = Math.round(12 + i * 4.4);
    if (x < w - 13) {
      s.rect(x - 1, y - 5, x + 1, y - 3, F);
      s.figure(x + 0.5, y - 3.6, HALF);
    }
    if (x > 12) {
      s.rect(x - 1, y + 4, x + 1, y + 6, F);
      s.figure(x + 0.5, y + 5.6, -HALF);
    }
  }
  const j = Math.round(w * 0.56);
  s.disc(j, y + 0.5, 4.4, 4, F);
  s.put('fk_ice_pillar_cracked', j + 3.4, y - 2.4);
  s.disc(j, y + 0.5, 3, 2.2, ICE, { over: [F] });
  s.sheets.push({ x: j, y: y + 0.5, r: 2.6 });
  s.rect(5, y, w - 6, y + 1, PATH, { over: [F] });
  s.spot('joss', j + 0.5, y - 2.6);
  s.figure(j + 0.5, y - 2.6, HALF, 1.05);
  stage(s, j - 2.5, y + 1);
  tablets(s, { x: 5.8, y: y + 5 }, { x: w - 6, y: 9 });
  s.spot('npc', j + 3, y + 1.5);
  s.put('fk_statue_king', w - 6, y + 2, Math.PI, 0.9);
  s.put('fk_banner_hochfirn', 6, y - 1.8, HALF);
  s.fire(9.4, y + 6.4);
  s.fire(w - 9.6, 7.4, false);
  c.scenes.push({ x: w - 6.4, y: 6.6, r: 1.4 });
  c.spawn = { x: 7.5, y: h - 5.5 };
  s.exitsAt({ one: (w - 7.5) / w, two: [(w - 13) / w, (w - 7.5) / w], three: [(w - 16) / w, (w - 11.5) / w, (w - 7) / w] }, (x) => s.northRow(x));
}

/** The anteroom: a round vault, behind a sheet of clear ice the coffin. */
export function gruft(s: FkSite): void {
  const { w, h, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.5) + 0.5;
  const r = Math.min(w, h) * 0.34;
  s.disc(cx, cy, r + 2, r, F);
  s.disc(cx, cy, r * 0.8, r * 0.62, ICE, { over: [F] });
  s.sheets.push({ x: cx, y: cy, r: r * 0.7 });
  s.disc(cx, cy, 3.2, 2.8, PATH, { over: [ICE, F] });
  s.stroke([{ x: cx, y: h - 5 }, { x: cx, y: cy }], 3, PATH, { over: [ICE, F, WALL] });
  // the window: a chamber between two pillars, the coffin at its far wall
  s.disc(cx, 7.4, 6.4, 4.4, F);
  s.put('fk_ice_coffin', cx, 5.2, 0);
  for (const k of [-1, 1]) {
    s.put('fk_ice_pillar', cx + k * 4.6, cy - r * 0.72);
    s.put('fk_statue_king', cx + k * (r + 0.6), cy, k > 0 ? Math.PI : 0, 0.9);
    s.figure(cx + k * 2.4, cy + r * 0.66, -HALF);
    s.figure(cx + k * 5.2, cy - 2, k > 0 ? Math.PI : 0);
    s.disc(cx + k * (r + 2), cy + 3.4, 3, 2.6, F);
    s.put('fk_sarcophagus', cx + k * (r + 3), cy + 3.6, k > 0 ? Math.PI : 0, 0.9);
    s.fire(cx + k * 5.6, cy + r * 0.6, k > 0);
  }
  stage(s, cx, cy - 1);
  tablets(s, { x: cx - r - 0.6, y: cy + 3.6 }, { x: cx + r + 0.6, y: cy + 3.6 });
  s.spot('npc', cx + 2.6, cy + 0.6);
  s.spot('coffin', cx, 5.2);
  c.spawn = { x: cx, y: h - 5 };
  s.stroke([{ x: cx - r, y: cy - 3 }, { x: w * 0.18, y: 5.5 }], 3.4, F);
  s.rect(w * 0.12 - 1, 5, w * 0.26 + 1, 7, F);
  s.stroke([{ x: cx + r, y: cy - 3 }, { x: w * 0.82, y: 5.5 }], 3.4, F);
  s.exitsAt({ one: 0.82, two: [0.18, 0.82], three: [0.12, 0.26, 0.82] }, (x) => s.northRow(x));
}

/** A messenger who did not arrive. */
export function bote(s: FkSite): void {
  const { w, h, rng, c } = s;
  const cx = Math.floor(w * 0.52) + 0.5;
  s.air();
  const line = s.curve([{ x: w * 0.24, y: h * 0.76 }, { x: w * 0.36, y: h * 0.56 }, { x: cx, y: h * 0.48 }, { x: w * 0.74, y: h * 0.4 }], 8);
  s.stroke(line, 7.4, F, { wobble: 2 });
  s.disc(cx, h * 0.48, 6.4, 5, F, { rough: 1.4 });
  s.disc(w * 0.76, h * 0.68, 3.4, 2.6, F, { rough: 0.8 });
  s.stroke([{ x: w * 0.76, y: h * 0.68 }, { x: cx + 3, y: h * 0.54 }], 3, F, { over: [PIT] });
  s.landings({ one: 0.6, two: [0.4, 0.74], three: [0.26, 0.5, 0.76] }, () => 4.4, line, [PIT]);
  c.spawn = { x: w * 0.24, y: h * 0.76 };
  s.track([{ x: w * 0.36, y: h * 0.56 }, { x: cx - 2, y: h * 0.54 }]);
  s.figure(cx + 0.4, h * 0.48 - 2.1, HALF + 0.3);
  s.put('fk_snow_drift', cx - 0.8, h * 0.48 - 2.4);
  stage(s, cx, h * 0.48);
  tablets(s, { x: w * 0.76, y: h * 0.68 }, { x: w * 0.72, y: h * 0.38 });
  s.spot('npc', cx + 3, h * 0.48 + 1);
  s.fire(cx - 3.6, h * 0.48 - 1.4, false);
  s.ice(w * 0.34, h * 0.6, 3);
  s.rock(cx + 5, h * 0.4, 1.8);
  s.rock(w * 0.26, h * 0.6, 1.6);
  c.scenes.push({ x: w * 0.7, y: h * 0.42, r: 1.6 });
  void rng;
  s.abyss();
}

/** A bowl of fire with somebody warming his hands who has long stopped feeling them. */
export function schale(s: FkSite): void {
  const { w, h, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.5) + 0.5;
  s.disc(cx, cy, w * 0.33, h * 0.3, F, { rough: 2 });
  s.disc(w * 0.2, h * 0.36, 3.4, 3, F, { rough: 0.8 });
  s.disc(w * 0.82, h * 0.6, 3.4, 3, F, { rough: 0.8 });
  s.disc(cx, cy, 5, 4, PATH, { over: [F], rough: 0.8 });
  s.disc(cx - w * 0.2, cy + 3, 2, 1.6, WALL);
  s.disc(cx + w * 0.18, cy - 3.4, 2.2, 1.6, WALL);
  s.stroke([{ x: cx, y: h - 5 }, { x: cx, y: cy }], 5, F, { wobble: 0.6 });
  s.rect(w * 0.22, 4, w * 0.78, 6, F, { cut: 1 });
  s.stroke([{ x: cx, y: 5 }, { x: cx, y: cy }], 5, F, { wobble: 0.6 });
  s.figure(cx - 1.7, cy - 1.5, 0.6);
  s.fire(cx, cy - 2.6);
  s.put('fk_bier_empty', cx + 3.6, cy - 0.4, HALF, 0.8);
  stage(s, cx, cy + 0.6);
  tablets(s, { x: w * 0.2, y: h * 0.36 }, { x: w * 0.82, y: h * 0.6 });
  s.spot('npc', cx + 2.6, cy + 1.4);
  c.scenes.push({ x: cx - w * 0.2, y: cy - 1, r: 1.5 });
  c.spawn = { x: cx, y: h - 5 };
  s.exitsAt(THREE, () => 4);
}

/** The mirror: a wall of polished ice; what is on the floor is not quite what is on the wall. */
export function spiegel(s: FkSite): void {
  const { w, h, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const y = Math.floor(h * 0.42) + 0.5;
  s.disc(cx, h * 0.62, w * 0.33, h * 0.24, F, { rough: 1.4 });
  s.disc(cx, y + 1, 8, 4.6, F, { rough: 0.6 });
  s.disc(cx, h * 0.56, w * 0.24, h * 0.17, ICE, { over: [F] });
  s.sheets.push({ x: cx, y: h * 0.56, r: h * 0.19 });
  s.stroke([{ x: cx, y: h - 5 }, { x: cx, y: y + 2 }], 2.6, PATH, { over: [F, ICE, WALL] });
  s.disc(w * 0.16, h * 0.56, 3.2, 2.8, F);
  s.disc(w * 0.84, h * 0.56, 3.2, 2.8, F);
  // the pane: a row of pillars, twins on both sides
  for (let i = -2; i <= 2; i++) s.put('fk_ice_pillar', cx + i * 1.7, y - 2.6);
  for (const k of [-1, 1]) {
    s.figure(cx + k * 4, y + 1.6, k > 0 ? Math.PI : 0);
    s.fire(cx + k * 6, y + 0.4, k > 0);
    s.stroke([{ x: cx + k * w * 0.3, y: h * 0.56 }, { x: cx + k * w * 0.33, y: h * 0.3 }, { x: cx + k * w * 0.24, y: 5.5 }], 3.6, F);
  }
  stage(s, cx, y + 1);
  tablets(s, { x: w * 0.16, y: h * 0.56 }, { x: w * 0.84, y: h * 0.56 });
  s.spot('npc', cx + 2.6, y + 2.6);
  c.spawn = { x: cx, y: h - 5 };
  s.exitsAt({ one: 0.74, two: [0.26, 0.74], three: [0.22, 0.32, 0.74] }, (x) => s.northRow(x));
}

/** A dip in the snow and one golden light. */
export function senke(s: FkSite): void {
  const { w, h, rng, c } = s;
  const cx = Math.floor(w / 2) + 0.5;
  const cy = Math.floor(h * 0.5) + 0.5;
  s.disc(cx, cy, w * 0.31, h * 0.31, F, { rough: 2 });
  s.disc(cx, cy, 5, 3.6, PATH, { over: [F], rough: 1 });
  s.disc(w * 0.2, h * 0.56, 3, 2.4, F);
  s.disc(w * 0.8, h * 0.44, 3, 2.4, F);
  s.stroke([{ x: cx, y: h - 5 }, { x: cx + 1, y: cy }], 4, F, { wobble: 0.6 });
  s.stroke([{ x: w * 0.24, y: 5.5 }, { x: w * 0.76, y: 5.5 }], 3.4, F);
  s.stroke([{ x: cx, y: 5.5 }, { x: cx - 1, y: cy }], 4, F, { wobble: 0.6 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rng.range(-0.15, 0.15);
    s.put('fk_snow_drift', cx + Math.cos(a) * 5.6, cy + Math.sin(a) * 4.2, undefined, rng.range(0.9, 1.3));
  }
  s.put('fk_pine_frozen', w * 0.2, h * 0.5);
  s.put('fk_pine_frozen', w * 0.8, h * 0.4);
  stage(s, cx, cy);
  tablets(s, { x: w * 0.21, y: h * 0.58 }, { x: w * 0.79, y: h * 0.46 });
  s.spot('npc', cx + 2.4, cy + 1.2);
  c.spawn = { x: cx, y: h - 5 };
  s.exitsAt(THREE, () => 4);
}
