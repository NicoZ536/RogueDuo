/**
 * Arenas of the Aschelande (docs/regions/aschelande.md, section f):
 *   arena_schlackenbestie  slag heap: an oval between slag cones, four geysers, two lava pools that swell in phase II
 *   arena_aschepriester    chapel between two moulds: a nave with a waist, four slag heaps, lava along the walls later
 *   arena_malgrath         the barracks yard: a round court around the great pyre, channels, braziers, winches, gates
 * Cells that change during the fight are handed to the mechanics with `defineCells`, points as layout tags.
 */
import { Tile, type RoomLayout } from '../../api';
import { circle, edgeField, fringe, groundPatches, placeCluster } from '../../world/dressing';
import type { Point } from '../../world/grid';
import { Noise } from '../../world/noise';
import { RoomBuilder, registerArena, type RoomRequest } from '../../world/roomgen';
import { hitsAny, isWalkable } from '../../world/toolkit';
import { F, addHazard, addLight, addProp, clearEntries, lavaRule, lit, part } from './kit';
import { EMBER, defineCells, dist2 } from './util';
import { BRAZIER_TAGS, WINCH_TAGS } from './yard';

interface Frame {
  b: RoomBuilder;
  l: RoomLayout;
  c: Point;
  noise: Noise;
}
/** Builder with solid rock, the arena centre on a cell centre and one door. `spawn` / `exit` relative to the centre. */
function frame(req: RoomRequest, w: number, h: number, theme: string, weather: string): Frame {
  const b = new RoomBuilder({ ...req, exits: 1 }, w, h, { theme, weather });
  return { b, l: b.l, c: { x: Math.floor(b.l.w / 2) + 0.5, y: Math.floor(b.l.h / 2) + 0.5 }, noise: new Noise(req.seed | 0) };
}
function carve(l: RoomLayout, open: (x: number, y: number) => boolean, tile: number = Tile.Floor): void {
  for (let y = 1; y < l.h - 1; y++) for (let x = 1; x < l.w - 1; x++) if (open(x + 0.5, y + 0.5)) l.tiles[y * l.w + x] = tile;
}
function cells(l: RoomLayout, test: (x: number, y: number, tile: number) => boolean): number[] {
  const out: number[] = [];
  for (let y = 1; y < l.h - 1; y++) for (let x = 1; x < l.w - 1; x++) if (test(x + 0.5, y + 0.5, l.tiles[y * l.w + x])) out.push(y * l.w + x);
  return out;
}
/** Spawns and the door without the shared south / north rule (the pads they need are carved here). */
function enter(f: Frame, spawn: Point, exit: Point): void {
  const { b, l } = f;
  b.pad(spawn.x, spawn.y, 2.4);
  l.spawns = [
    { x: spawn.x - 1.2, y: spawn.y },
    { x: spawn.x + 1.2, y: spawn.y },
  ];
  b.keepOut.push({ x: spawn.x, y: spawn.y, r: 3.4 });
  b.fair.push({ x: spawn.x, y: spawn.y, r: 3.4 });
  b.meta.exits.push(exit);
  b.keepOut.push({ x: exit.x, y: exit.y, r: 3 });
  b.fair.push({ x: exit.x, y: exit.y, r: 2.2 });
  l.tags.center = { ...f.c };
  b.refreshMask();
}
/** Place props without the keep-out rules (the arenas are laid out by hand). */
function set(f: Frame, def: string, x: number, y: number, o: { rot?: number; scale?: number; r?: number } = {}): void {
  addProp(f.l, def, x, y, { rot: o.rot ?? F, scale: o.scale ?? 1, variant: f.b.rng.int(0, 255) });
  if (o.r) f.b.keepOut.push({ x, y, r: o.r });
}
/** Rock scenery inside the wall mass around the arena: tall north, east and west, low in the south. */
function rim(f: Frame, tall: readonly string[], low: readonly string[], chance: number): void {
  const { l, b, c } = f;
  for (let y = 1; y < l.h - 1; y++) {
    for (let x = 1; x < l.w - 1; x++) {
      if (l.tiles[y * l.w + x] !== Tile.Wall || !b.rng.chance(chance)) continue;
      let near = 9;
      for (let oy = -3; oy <= 3; oy++) for (let ox = -3; ox <= 3; ox++) if (isWalkable(l, x + ox, y + oy)) near = Math.min(near, Math.max(Math.abs(ox), Math.abs(oy)));
      if (near < 2 || near > 3) continue;
      const south = y > c.y + 4;
      addProp(l, b.rng.pick(south ? low : tall), x + 0.5, y + 0.5, { rot: b.rng.range(0, 6.28), scale: b.rng.range(0.85, 1.2), variant: b.rng.int(0, 255) });
    }
  }
}
function done(f: Frame, tags: Record<string, Point>): RoomLayout {
  lavaRule(f.l);
  clearEntries(f.b);
  const l = f.b.finish();
  for (const k of Object.keys(tags)) l.tags[k] = { x: tags[k].x, y: tags[k].y };
  l.tags.center = { ...f.c };
  return l;
}

// ── arena_schlackenbestie ────────────────────────────────────────────────────

registerArena('arena_schlackenbestie', (req) => {
  const f = frame(req, 40, 34, 'al_aschefeld', 'ash_fall');
  const { b, l, c, noise } = f;
  const rng = b.rng;
  // an oval worn into the slag, its rim torn open by gullies between the cones
  carve(l, (x, y) => {
    const dx = (x - c.x) / 16.6;
    const dy = (y - c.y) / 13;
    return Math.sqrt(dx * dx + dy * dy) < 1 + noise.fbm(x * 0.22, y * 0.22) * 0.09;
  });
  for (const a of [0.42, 2.72, 3.75, 5.7]) {
    const g = a + rng.range(-0.1, 0.1);
    b.pad(c.x + Math.cos(g) * 16, c.y + Math.sin(g) * 12.6, rng.range(1.9, 2.7));
  }
  const spawn = { x: c.x, y: l.h - 4.5 };
  const exit = { x: c.x, y: 2.5 };
  b.pad(exit.x, exit.y, 1.6);
  b.pad(exit.x, exit.y + 2, 2.2);
  b.pad(spawn.x, spawn.y - 2, 3);
  enter(f, spawn, exit);
  groundPatches(b, 0.3);
  const tags: Record<string, Point> = { boss: { x: c.x, y: c.y - 6 }, seal: { x: c.x, y: 4.5 } };
  b.anchor('boss', c.x, c.y - 6, 2.4);
  b.meta.anchors.seal = tags.seal;
  // geysers clockwise from the north-east
  const g: [number, number][] = [
    [7, -5],
    [7, 5],
    [-7, 5],
    [-7, -5],
  ];
  g.forEach(([ox, oy], i) => {
    const p = { x: c.x + ox, y: c.y + oy };
    tags[`geyser${i + 1}`] = p;
    addHazard(l, 'hz_geyser', 'circle', p.x, p.y, 2.2, { phase: -1 });
    for (const q of circle('al_lava_crust', 5, 1.7, { from: i })) addProp(l, q.def, p.x + q.x, p.y + q.y, { scale: 0.7, variant: i });
    addLight(l, p.x, p.y, 0xff6a3c, 0.8, 5, 0.4, 0.3);
    b.keepOut.push({ x: p.x, y: p.y, r: 3 });
  });
  // two tarns of lava at the east and the west rim; phase II adds a ring of cells to each
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'pool1' : 'pool2';
    const p = { x: c.x + s * 13.5, y: c.y - s * 0.5 };
    tags[k] = p;
    const inPool = (x: number, y: number, r: number): boolean => Math.abs(x - p.x) <= 1 + r && Math.abs(y - p.y) <= 1.5 + r;
    for (const i of cells(l, (x, y) => inPool(x, y, 0.1))) l.tiles[i] = Tile.Lava;
    defineCells(l, k, cells(l, (x, y, t) => inPool(x, y, 1.1) && t !== Tile.Wall && t !== Tile.Lava));
    addLight(l, p.x, p.y, 0xff6a3c, 1.1, 8, 0.4, 0.2);
    b.keepOut.push({ x: p.x, y: p.y, r: 3 });
  }
  // chain links half buried near the rim, broken columns: low things only, the charge needs a free run
  for (const a of [0.95, 2.2, 3.5, 5.95]) set(f, 'al_chain_link', c.x + Math.cos(a) * 13.6, c.y + Math.sin(a) * 10.4, { rot: a, r: 2.2 });
  for (const a of [1.25, 1.95, 5.2]) set(f, 'al_basalt_column_broken', c.x + Math.cos(a) * 14.2, c.y + Math.sin(a) * 11, { rot: a, scale: 0.9, r: 1.8 });
  b.enemySpawns(6);
  fringe(b, edgeField(l), { soft: ['al_ash_dune', 'al_ash_dune', 'al_sword_hilt', 'bones', 'al_lava_crust'], density: 0.9, max: 80 });
  rim(f, ['al_obsidian_spire', 'al_basalt_column', 'al_basalt_column'], ['al_basalt_column_broken', 'al_ash_dune', 'al_chain_link'], 0.36);
  for (let i = 0; i < 6; i++) addLight(l, c.x + Math.cos(i * 1.05) * 13, c.y + Math.sin(i * 1.05) * 10, 0xffa060, 0.7, 8, 2.4, 0.15);
  addLight(l, c.x, c.y, 0xffc090, 0.6, 14, 5);
  return done(f, tags);
});

// ── arena_aschepriester ──────────────────────────────────────────────────────

registerArena('arena_aschepriester', (req) => {
  const f = frame(req, 38, 28, 'al_kettenschmiede', 'heat_haze');
  const { b, l, c } = f;
  const halfW = 16;
  const halfH = 11;
  // the nave with side chapels between buttresses; both ends rounded like an apse
  carve(l, (x, y) => {
    const dx = Math.abs(x - c.x);
    const dy = Math.abs(y - c.y);
    if (dx > halfW || dy > halfH) return false;
    if (dx > 10.5 && dy > halfH - (dx - 10.5) * 0.95) return false;
    return true;
  });
  // buttresses: short walls that break the long sides into chapels
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (let k = 0; k < 3; k++) for (const o of [6.2, 7.2]) l.tiles[Math.floor(c.y + sy * (halfH - k - 0.5)) * l.w + Math.floor(c.x + sx * o)] = Tile.Wall;
  // the nave runs from the west door to the lectern in the east
  const spawn = { x: c.x - 12.5, y: c.y };
  const exit = { x: c.x + 14, y: c.y };
  enter(f, spawn, exit);
  l.spawns = [
    { x: spawn.x, y: spawn.y - 1.5 },
    { x: spawn.x, y: spawn.y + 1.5 },
  ];
  for (let y = Math.floor(c.y - 2); y <= c.y + 2; y++) for (let x = Math.floor(c.x - 14); x <= c.x + 13; x++) if (l.tiles[y * l.w + x] === Tile.Floor && (x * 7 + y * 13) % 9 !== 0) l.tiles[y * l.w + x] = Tile.FloorAlt;
  const tags: Record<string, Point> = { boss: { x: c.x + 9, y: c.y }, seal: { x: c.x + 12.5, y: c.y }, mold_n: { x: c.x, y: c.y - 10.5 }, mold_s: { x: c.x, y: c.y + 10.5 } };
  b.anchor('boss', c.x + 9, c.y, 0);
  b.meta.anchors.seal = tags.seal;
  // the two moulds lean into the nave and form its waist
  for (const k of ['mold_n', 'mold_s'] as const) {
    set(f, 'al_chain_mold', tags[k].x, tags[k].y, { scale: 1, r: 5 });
    addLight(l, tags[k].x, tags[k].y + (k === 'mold_n' ? 4.4 : -4.4), EMBER, 1.2, 9, 1.4, 0.2);
  }
  [
    [9, -6],
    [9, 6],
    [-9, 6],
    [-9, -6],
  ].forEach(([ox, oy], i) => {
    const p = { x: c.x + ox, y: c.y + oy };
    tags[`heap${i + 1}`] = p;
    set(f, 'al_slag_heap', p.x, p.y, { r: 2.2 });
    addProp(l, 'al_ash_dune', p.x + 0.9, p.y + 0.8, { rot: i });
    addProp(l, 'al_ash_dune', p.x - 1, p.y + 0.4, { rot: i + 2 });
  });
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      set(f, 'al_ember_brazier', c.x + sx * 12.4, c.y + sy * 7.6, { r: 1.6 });
      addLight(l, c.x + sx * 12.4, c.y + sy * 7.6, EMBER, 1.1, 8, 1.6, 0.25);
      addProp(l, 'al_war_banner', c.x + sx * 4.4, c.y + sy * (halfH - 0.4), { rot: F });
      addProp(l, 'al_tally_stone', c.x + sx * 6.7, c.y + sy * (halfH - 3.6), { rot: F, scale: 0.7 });
    }
  }
  // the lectern with its burning book: scenery behind the boss
  placeCluster(b, { r: 1.5, light: lit(0xffc27a, 1.2, 8, 1.8, 0.2), parts: [part('al_tally_stone', 0, -2.6, { rot: F, scale: 1.3 }), part('al_sword_hilt', -0.7, -3), part('al_sword_hilt', 0.8, -3)] }, c.x + 12, c.y, { fixed: true, loose: true });
  // phase II: a strip of two cells along both long walls, from the moulds into the corners
  for (const s of [-1, 1]) {
    const name = s < 0 ? 'overflow_n' : 'overflow_s';
    defineCells(l, name, cells(l, (x, y, t) => t !== Tile.Wall && (y - c.y) * s > halfH - 2.2 && Math.abs(x - c.x) < 13.5));
    tags[name] = { x: c.x, y: c.y + s * (halfH - 1.1) };
  }
  b.enemySpawns(6);
  fringe(b, edgeField(l), { soft: ['al_ash_dune', 'bones', 'al_sword_hilt'], density: 0.6, max: 45 });
  rim(f, ['al_basalt_column', 'al_chain_link'], ['al_ash_dune', 'al_basalt_column_broken'], 0.2);
  addLight(l, c.x, c.y, 0xffb070, 0.6, 14, 5);
  const out = done(f, tags);
  out.spawns = [
    { x: spawn.x, y: spawn.y - 1.5 },
    { x: spawn.x, y: spawn.y + 1.5 },
  ];
  return out;
});

// ── arena_malgrath ───────────────────────────────────────────────────────────

/** Playable radius: the engine's room limit is 40 m in height (docs/GAME_DESIGN.md §1), 0.9 × the brief's 20 m. */
export const YARD_R = 18;

registerArena('arena_malgrath', (req) => {
  const f = frame(req, 46, 40, 'al_scheiterfeste', 'ash_fall');
  const { b, l, c } = f;
  const at = (r: number, deg: number): Point => ({ x: c.x + Math.cos((deg * Math.PI) / 180) * r, y: c.y - Math.sin((deg * Math.PI) / 180) * r });
  const R = YARD_R;
  carve(l, (x, y) => dist2(x, y, c.x, c.y) < R * R);
  const tags: Record<string, Point> = {};
  // four gatehouses cut into the wall between the winches and the braziers
  [67.5, 157.5, 247.5, 337.5].forEach((deg, i) => {
    const p = at(R - 1, deg);
    tags[`gate${i + 1}`] = p;
    b.pad(p.x, p.y, 1.9, Tile.FloorAlt);
  });
  const spawn = at(R - 3.4, 270);
  const exit = { x: c.x, y: c.y - R + 1.6 };
  enter(f, spawn, exit);
  tags.boss = { x: c.x, y: c.y - 7 };
  tags.seal = { ...c };
  tags.pyre = { ...c };
  b.meta.anchors.boss = tags.boss;
  b.meta.anchors.seal = tags.seal;
  // pavement: rings of slabs around the pyre, ash blown over them
  const noise = f.noise;
  for (const i of cells(l, (x, y, t) => t === Tile.Floor && (Math.floor(Math.sqrt(dist2(x, y, c.x, c.y)) / 2.4) & 1) === 0 && noise.fbm(x * 0.4, y * 0.4) > -0.25)) l.tiles[i] = Tile.FloorAlt;
  set(f, 'al_pyre', c.x, c.y, { scale: 2.2, r: 4.6 });
  addLight(l, c.x, c.y, EMBER, 1.9, 14, 2.6, 0.35);
  // braziers (interactables, see the end) on the diagonals, winches between them, 23 m apart
  BRAZIER_TAGS.forEach((tag, i) => {
    const p = at(9.5, 45 + i * 90);
    tags[tag] = p;
    b.keepOut.push({ x: p.x, y: p.y, r: 1.8 });
    addLight(l, p.x, p.y, EMBER, 1.3, 8, 1.8, 0.25);
  });
  WINCH_TAGS.forEach((tag, i) => {
    const p = at(11.7, 22.5 + i * 180);
    tags[tag] = p;
    b.keepOut.push({ x: p.x, y: p.y, r: 1.8 });
    addLight(l, p.x, p.y, 0x6fe3e1, 0.7, 5, 1.4);
    // the chain runs from the winch to the crane over the pyre
    for (let k = 1; k < 4; k++) addProp(l, 'al_sword_hilt', p.x + (c.x - p.x) * 0.06 * k, p.y + (c.y - p.y) * 0.06 * k, { rot: k });
  });
  // channels: strips of two cells; two slabs of every main channel always stay stone
  const strip = (deg: number, from: number, to: number, slabs: readonly (readonly [number, number])[]): ((x: number, y: number) => boolean) => {
    const cx = Math.cos((deg * Math.PI) / 180);
    const cy = -Math.sin((deg * Math.PI) / 180);
    return (x, y) => {
      const along = (x - c.x) * cx + (y - c.y) * cy;
      const lat = Math.abs(-(x - c.x) * cy + (y - c.y) * cx);
      return along >= from && along <= to && lat <= 1.02 && !slabs.some((s) => along >= s[0] && along <= s[1]);
    };
  };
  const main: number[] = [];
  const side: number[] = [];
  for (let k = 0; k < 4; k++) {
    // the southern channel ends before the entrance, the northern one before the gate
    const straight = strip(k * 90, 4.6, k % 2 === 1 ? 13.4 : 16.6, [
      [7.2, 8.8],
      [13, 14.6],
    ]);
    const cross = strip(45 + k * 90, 11.2, 16.6, [[13, 14.4]]);
    for (const i of cells(l, (x, y, t) => t !== Tile.Wall && straight(x, y))) main.push(i);
    for (const i of cells(l, (x, y, t) => t !== Tile.Wall && cross(x, y))) side.push(i);
    tags[`channel${k + 1}`] = at(k % 2 === 1 ? 9 : 10.6, k * 90);
    tags[`side${k + 1}`] = at(13.9, 45 + k * 90);
  }
  for (const i of main.concat(side)) l.tiles[i] = Tile.FloorAlt;
  defineCells(l, 'channel', main);
  defineCells(l, 'side', side);
  defineCells(l, 'rim', cells(l, (x, y, t) => t !== Tile.Wall && dist2(x, y, c.x, c.y) >= 13 * 13));
  ['wall_e', 'wall_n', 'wall_w', 'wall_s'].forEach((k, i) => (tags[k] = { x: Math.max(1, Math.min(l.w - 1, at(R + 2, i * 90).x)), y: Math.max(1, Math.min(l.h - 1, at(R + 2, i * 90).y)) }));
  // the curtain wall: hollow archers in rank on it (scenery), banners, forge light between the merlons
  for (let i = 0; i < 24; i++) {
    const deg = i * 15 + 7.5;
    const p = at(R + 1.9, deg);
    if (p.x < 1 || p.y < 1 || p.x > l.w - 1 || p.y > l.h - 1) continue;
    const south = deg > 205 && deg < 335;
    addProp(l, south ? 'al_basalt_column_broken' : i % 3 === 0 ? 'al_basalt_column' : i % 3 === 1 ? 'al_war_banner' : 'al_tally_stone', p.x, p.y, { rot: F, scale: i % 3 === 0 ? 1.1 : 1, variant: i });
    if (i % 4 === 0) addLight(l, p.x, p.y, 0xff8a3c, 0.8, 7, 3, 0.25);
  }
  // hilts of the men already counted, thick along the wall
  for (let i = 0; i < 90; i++) {
    const a = b.rng.range(0, 360);
    const p = at(R - b.rng.range(0.4, 2.6), a);
    if (isWalkable(l, Math.floor(p.x), Math.floor(p.y)) && !hitsAny(b.fair, p.x, p.y, -0.6)) addProp(l, b.rng.chance(0.75) ? 'al_sword_hilt' : 'al_ash_dune', p.x, p.y, { rot: b.rng.range(0, 6.28), variant: i });
  }
  addLight(l, c.x, c.y - 9, 0xffb080, 0.7, 14, 6);
  // interactables of the fight: spawned by the scene, driven by the mechanics
  WINCH_TAGS.forEach((tag) => b.interact('al_winde', tag, tags[tag]));
  BRAZIER_TAGS.forEach((tag) => b.interact('al_glutbecken', tag, tags[tag], false));
  const out = done(f, tags);
  return out;
});
