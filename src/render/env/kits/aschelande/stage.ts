/**
 * Staging: walls along the outline of the room, vents under geysers, rails, the dark beyond the halls, the army
 * beyond the fortress, and the dressing of the three arenas. Works on a copy of the layout and adds visuals only
 * (no collision); solid-looking pieces stand on wall mass. Deterministic for a layout seed.
 */
import { Tile } from '../../../../sim/api';
import type { PropInst, RoomLayout } from '../../../../sim/api';
import { TileField, isFloor, isMass } from '../../ground/field';
import { Rand } from '../../ground/strokes';
import { Bank } from '../../ink/terrain';
import { outlines } from './contour';
import type { WallSpot } from './contour';
import { TALL } from './look';
import { alTheme, isHall } from './palette';
import type { AlTheme } from './palette';

type XY = { x: number; y: number };
const FRONT = Math.PI / 2;
/** `rot` that turns the front of a piece (+Z) towards a direction on the ground. */
const facing = (dx: number, dy: number): number => Math.atan2(dy, dx);
/** `rot` that lays the long axis (+X) of a piece along a direction. */
const along = (dx: number, dy: number): number => Math.atan2(dy, dx) + Math.PI / 2;

const WALLS: Partial<Record<AlTheme, { wall: string; curb: string; block: string; piece: number; iso: number }>> = {
  al_lavastrom: { wall: 'al_basalt_wall', curb: 'al_basalt_curb', block: 'al_basalt_block', piece: 2.05, iso: 0.64 },
  al_glutwerke: { wall: 'al_hall_wall', curb: 'al_hall_curb', block: 'al_hall_block', piece: 2, iso: 0.68 },
  al_kettenschmiede: { wall: 'al_hall_wall', curb: 'al_hall_curb', block: 'al_hall_block', piece: 2, iso: 0.68 },
  al_scheiterfeste: { wall: 'al_fort_wall', curb: 'al_fort_curb', block: 'al_fort_block', piece: 2, iso: 0.68 },
};

export function stageLayout(src: RoomLayout): RoomLayout {
  const theme = alTheme(src.theme);
  const rng = new Rand(src.seed * 577 + 41);
  const flat = theme !== 'al_aschefeld' && theme !== 'al_lavastrom';
  const wall = new TileField(src.tiles, src.w, src.h, isMass, 1);
  const deep = new TileField(src.tiles, src.w, src.h, isMass, 3);
  const bank = new Bank(src);
  // built walls take the edge: what the generator scattered there steps back into the depth or vanishes
  const props: PropInst[] = src.props.filter((p) => p.ent !== 0 || !flat || wall.at(p.x, p.y) < 0.5 || p.def === 'al_chain_mold' || p.def === 'al_forge_furnace' || (deep.at(p.x, p.y) > 0.93 && !TALL.test(p.def)));
  // single blades have no collision and the size of an ashling: they stand along the edge, never where people fight
  for (let i = props.length - 1; i >= 0; i--) {
    const p = props[i] as PropInst;
    if (p.def === 'al_sword_hilt' && p.ent === 0 && deep.at(p.x, p.y) < 0.3) props.splice(i, 1);
  }
  // drifts lie singly, never in heaps
  const kept: XY[] = [];
  for (let i = props.length - 1; i >= 0; i--) {
    const p = props[i] as PropInst;
    if (p.def !== 'al_ash_dune') continue;
    // where people fight the ash is only painted: a drift keeps to the closed ground of the field (elsewhere the bank swallows half of it)
    if (theme !== 'al_aschefeld' || wall.at(p.x, p.y) < 0.7 || kept.some((k) => Math.hypot(k.x - p.x, k.y - p.y) < 3.4)) props.splice(i, 1);
    else kept.push(p);
  }
  if (src.tags.mold_n) for (let i = 0; i < props.length; i++) {
    const p = props[i] as PropInst;
    if (p.def === 'al_tally_stone' && p.scale > 1.2) props[i] = { ...p, def: 'al_lectern', scale: 1.15 };
  }
  // the basins of the yard are lit and put out by the fight: their own visual carries the light
  const basins = [src.tags.rune1, src.tags.rune2, src.tags.rune3, src.tags.rune4];
  const yard = src.tags.pyre !== undefined && src.tags.channel1 !== undefined;
  const lights = src.lights.filter((li) => !yard || !basins.some((b) => b && Math.hypot(b.x - li.x, b.y - li.y) < 0.6)).map((li) => ({ ...li, color: calm(li.color), intensity: li.intensity * 0.65 }));
  const l: RoomLayout = { ...src, props, lights };
  const f: Fields = {
    l, src, theme, rng, wall, deep, bank,
    add: (def, x, y, rot = FRONT, scale = 1, variant = Math.floor(rng.n() * 97)) => void props.push({ def, x, y, rot, scale, variant, ent: 0 } as PropInst),
    at: (x, y) => (x < 0 || y < 0 || x >= src.w || y >= src.h ? Tile.Void : (src.tiles[Math.floor(y) * src.w + Math.floor(x)] as number)),
    exits: Object.keys(src.tags).filter((k) => /^exit\d/.test(k)).map((k) => src.tags[k] as XY),
  };
  vents(f);
  if (yard) gates(f);
  walls(f);
  blocks(f);
  pits(f);
  if (theme === 'al_glutwerke') tracks(f);
  if (isHall(theme)) darkness(f);
  if (theme === 'al_scheiterfeste') army(f, yard);
  if (src.tags.geyser1) slagheap(f);
  if (yard) pyreYard(f);
  return l;
}

/** The sim's lamps are gameplay colours; in the picture fire is paler than its flame. */
function calm(c: number): number {
  return (c & 0xff) > 0x80 ? c : 0xffa870;
}

interface Fields {
  l: RoomLayout;
  src: RoomLayout;
  theme: AlTheme;
  rng: Rand;
  wall: TileField;
  deep: TileField;
  bank: Bank;
  add(def: string, x: number, y: number, rot?: number, scale?: number, variant?: number): void;
  at(x: number, y: number): number;
  exits: XY[];
}

/** A mouth of sinter under every geyser. */
function vents(f: Fields): void {
  for (const h of f.src.hazards) if (h.def === 'hz_geyser') f.add('al_vent', h.x, h.y, f.rng.r(0, 6.28), 1);
}

const GATES = ['gate1', 'gate2', 'gate3', 'gate4'] as const;
function gates(f: Fields): void {
  const c = f.src.tags.center as XY;
  for (const k of GATES) {
    const g = f.src.tags[k];
    if (!g) continue;
    const d = Math.hypot(c.x - g.x, c.y - g.y) || 1;
    const nx = (c.x - g.x) / d;
    const ny = (c.y - g.y) / d;
    // gates between the yard and the camera stay open: only their piers show as stumps of the parapet
    if (ny < -0.3) {
      for (const s of [-1, 1]) f.add('al_ember_brazier', g.x - ny * 2 * s - nx * 1.2, g.y + nx * 2 * s - ny * 1.2, FRONT, 0.9);
      continue;
    }
    f.add('al_gate_house', g.x - nx * 1.1, g.y - ny * 1.1, facing(nx, ny), 1);
  }
}

function walls(f: Fields): void {
  const spec = WALLS[f.theme];
  if (!spec) return;
  const nave = f.src.tags.mold_n !== undefined;
  const gateAt = f.src.tags.pyre ? GATES.map((k) => f.src.tags[k]).filter((g): g is XY => g !== undefined) : [];
  for (const o of outlines(f.src, spec.piece, spec.iso)) {
    if (o.length < 9.5) {
      // a free-standing block is one pier, not a ring of wall
      const low = f.bank.lowness(o.cx, o.cy) > 0.4;
      f.add(f.theme === 'al_lavastrom' || f.theme === 'al_scheiterfeste' ? (low ? 'al_basalt_column_broken' : 'al_basalt_column') : low ? 'al_basalt_column_broken' : 'al_hall_pillar', o.cx, o.cy, FRONT, Math.min(1.5, Math.max(1, o.length / 6)));
      continue;
    }
    const thin = Math.max(...o.spots.map((s) => Math.abs(s.y - o.cy)));
    if (thin < 1.15 && o.length < 60) {
      shelf(f, o, spec.curb);
      continue;
    }
    if (o.length < 40 && o.spots.every((s) => lowAt(f, s.x - s.nx * 0.3, s.y - s.ny * 0.3, s))) stock(f, o);
    for (const s of o.spots) {
      const x = s.x - s.nx * 0.3;
      const y = s.y - s.ny * 0.3;
      if (gateAt.some((g) => Math.hypot(g.x - x, g.y - y) < 3.1)) continue;
      if (f.exits.some((e) => Math.hypot(e.x - x, e.y - y) < 2)) continue;
      const low = lowAt(f, x, y, s);
      const rot = facing(s.nx, s.ny);
      if (low) {
        f.add(spec.curb, x, y, rot, 1);
        continue;
      }
      if (nave && s.i % 3 === 1 && Math.abs(s.ny) > 0.8) f.add('al_fresco_wall', x, y, rot, 1);
      else f.add(spec.wall, x, y, rot, 1);
      if (isHall(f.theme) && s.i % 4 === 2) f.add('al_hall_pillar', x + s.nx * 0.12, y + s.ny * 0.12, rot, 1);
    }
  }
}
const STORES: Record<AlTheme, readonly string[]> = {
  al_aschefeld: ['al_stones'],
  al_lavastrom: ['al_basalt_column_broken', 'al_stones', 'al_basalt_column_broken'],
  al_glutwerke: ['al_chain_pile', 'al_slag_heap', 'al_tub', 'al_chain_pile', 'al_anvil'],
  al_kettenschmiede: ['al_chain_pile', 'al_tub', 'al_slag_heap', 'al_anvil', 'al_chain_pile'],
  al_scheiterfeste: ['al_sword_row', 'al_stones', 'al_powder_keg'],
};
/** A narrow bar of closed ground: one kerb towards the camera and castings in a row behind it. */
function shelf(f: Fields, o: { spots: readonly WallSpot[]; cx: number; cy: number }, curb: string): void {
  const kinds = STORES[f.theme];
  const wide = Math.max(...o.spots.map((s) => Math.abs(s.x - o.cx)));
  const n = Math.max(1, Math.round(wide));
  const first = Math.floor(f.rng.n() * kinds.length);
  for (let i = 0; i < n; i++) {
    const x = o.cx + (i + 0.5 - n / 2) * ((wide * 2) / n);
    f.add(curb, x, o.cy + 0.55, FRONT, 1);
    f.add(kinds[(first + i) % kinds.length] as string, x, o.cy - 0.2, FRONT + f.rng.r(-0.35, 0.35), f.rng.r(0.85, 1.05));
  }
}
/** A low island is a store: castings, slag, tubs or graves on the closed ground inside its curb. */
function stock(f: Fields, o: { spots: readonly WallSpot[]; cx: number; cy: number }): void {
  const kinds = STORES[f.theme];
  const wide = Math.max(...o.spots.map((s) => Math.abs(s.x - o.cx)));
  const high = Math.max(...o.spots.map((s) => Math.abs(s.y - o.cy)));
  let n = f.rng.n() * 5;
  for (let y = o.cy - high + 0.95; y <= o.cy + high - 0.9; y += 1.7) for (let x = o.cx - wide + 1.1; x <= o.cx + wide - 1; x += 1.8) {
    if (f.wall.at(x, y) < 0.7) continue;
    f.add(kinds[Math.floor(n++) % kinds.length] as string, x + f.rng.r(-0.2, 0.2), y, FRONT + f.rng.r(-0.3, 0.3), f.rng.r(0.8, 1));
  }
}
/** Would a full wall here hide walkable ground from the pitched camera (3 m of wall cover 2 m of floor behind it)? */
function lowAt(f: Fields, x: number, y: number, s: WallSpot): boolean {
  if (s.ny < -0.35) return true;
  for (let d = 0.5; d <= 2.6; d += 0.7) if (isFloor(f.at(x, y - d))) return true;
  return false;
}

/** What the smooth outline swallowed (bars and stubs one tile thick) still blocks the way: it gets a low wall, tile by tile. */
function blocks(f: Fields): void {
  const spec = WALLS[f.theme];
  if (!spec) return;
  const { w, h } = f.src;
  const built = f.l.props.filter((p) => /_wall|_curb|_pillar|column|gate_house|furnace$|chain_mold/.test(p.def));
  const gates = f.src.tags.pyre ? GATES.map((k) => f.src.tags[k]).filter((g): g is XY => g !== undefined) : [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!isMass(f.at(x, y))) continue;
    const X = x + 0.5;
    const Y = y + 0.5;
    if (!isFloor(f.at(x, y - 1)) && !isFloor(f.at(x, y + 1)) && !isFloor(f.at(x - 1, y)) && !isFloor(f.at(x + 1, y))) continue;
    if (gates.some((g) => Math.hypot(g.x - X, g.y - Y) < 3.1) || f.exits.some((e) => Math.hypot(e.x - X, e.y - Y) < 2)) continue;
    if (built.some((p) => Math.hypot(p.x - X, p.y - Y) < (/furnace|mold/.test(p.def) ? 1.6 : /_wall|_curb/.test(p.def) ? 1.08 : 0.8) * p.scale)) continue;
    f.add(spec.block, X, Y, FRONT, 1);
  }
}

/** Dressed edge stones around every open pit. */
function pits(f: Fields): void {
  const { w, h } = f.src;
  const solid = (x: number, y: number): boolean => isFloor(f.at(x, y));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (f.at(x, y) !== Tile.Pit) continue;
    f.add('al_pit_bed', x + 0.5, y + 0.5, FRONT, 1);
    if (solid(x, y - 1)) f.add('al_pit_rim', x + 0.5, y, facing(0, 1));
    if (solid(x, y + 1)) f.add('al_pit_rim', x + 0.5, y + 1, facing(0, -1));
    if (solid(x - 1, y)) f.add('al_pit_rim', x, y + 0.5, facing(1, 0));
    if (solid(x + 1, y)) f.add('al_pit_rim', x + 1, y + 0.5, facing(-1, 0));
  }
}

/** A track of the ore tubs across the longest free row of the hall. */
function tracks(f: Fields): void {
  const { w, h } = f.src;
  let best = 0;
  let row = 0;
  let from = 0;
  const free = (x: number, y: number): boolean => {
    const t = f.at(x, y);
    return (t === Tile.Floor || t === Tile.FloorAlt) && !f.src.props.some((p) => Math.abs(p.x - x - 0.5) < 1 && Math.abs(p.y - y - 0.5) < 1.1 && !/dune|hilt|bones/.test(p.def));
  };
  for (let y = 3; y < h - 3; y++) for (let x = 0, run = 0; x < w; x++) {
    run = free(x, y) ? run + 1 : 0;
    if (run > best) {
      best = run;
      row = y;
      from = x - run + 1;
    }
  }
  if (best < 7) return;
  for (let k = 0; k + 2 <= best; k += 2) f.add('al_rails', from + k + 1, row + 0.5, FRONT, 1);
}

/** Beyond the walls of a hall: blackness, single furnace mouths, a crane in the smoke. */
function darkness(f: Fields): void {
  const placed: XY[] = [];
  scatter(f, 240, 0.985, (x, y) => {
    if (f.bank.lowness(x, y) > 0.05 || placed.some((p) => Math.hypot(p.x - x, p.y - y) < 4.6)) return;
    placed.push({ x, y });
    f.add('al_furnace_far', x, y, FRONT + f.rng.r(-0.4, 0.4), f.rng.r(0.8, 1.2));
  });
  scatter(f, 90, 0.95, (x, y) => {
    if (placed.some((p) => Math.hypot(p.x - x, p.y - y) < 1.9)) return;
    placed.push({ x, y });
    f.add(f.rng.n() < 0.5 ? 'al_chain_pile' : 'al_slag_heap', x, y, f.rng.r(0, 6.28), f.rng.r(0.9, 1.5));
  });
  // the crane stands on closed ground at the far wall
  for (let y = 1; y < f.src.h * 0.4; y++) for (let x = 5; x < f.src.w - 5; x++) {
    let ok = true;
    for (let k = -5; k <= 5 && ok; k += 2.5) for (let q = -1; q <= 0; q++) if (!isMass(f.at(x + k, y + q))) ok = false;
    if (ok && isFloor(f.at(x, y + 2))) {
      f.add('al_crane', x, y - 0.4, FRONT, 1);
      return;
    }
  }
}

/** Beyond the fortress: ranks that never move, graves, dunes. */
function army(f: Fields, yard: boolean): void {
  const placed: XY[] = [];
  scatter(f, yard ? 420 : 300, 0.94, (x, y) => {
    if (placed.some((p) => Math.hypot(p.x - x, (p.y - y) * 1.6) < 3.5)) return;
    placed.push({ x, y });
    const low = f.bank.lowness(x, y) > 0.2;
    const r = f.rng.n();
    f.add(!low && r < (yard ? 0.75 : 0.5) ? 'al_hollow_far' : r < 0.85 ? 'al_graves_far' : 'al_stones', x, y, FRONT, f.rng.r(0.95, 1.15));
  });
}
function scatter(f: Fields, n: number, min: number, fn: (x: number, y: number) => void): void {
  for (let i = 0; i < n; i++) {
    const x = f.rng.r(-4, f.src.w + 4);
    const y = f.rng.r(-5, f.src.h + 3);
    if (f.deep.at(x, y) >= min) fn(x, y);
  }
}

/** Arena of the slag beast: heaps for walls, links of the great chain sunk into them. */
function slagheap(f: Fields): void {
  for (const o of outlines(f.src, 3.4, 0.75)) {
    if (o.length < 20) continue;
    for (const s of o.spots) {
      const x = s.x - s.nx * 0.7;
      const y = s.y - s.ny * 0.7;
      const low = lowAt(f, x, y, s);
      if (s.i % 4 === 1 && !low) f.add('al_link_buried', x, y, facing(s.nx, s.ny) + f.rng.r(-0.4, 0.4), 1.25);
      else f.add('al_slag_heap', x, y, f.rng.r(0, 6.28), low ? 0.8 : f.rng.r(1.7, 2.5));
    }
  }
}

/** The marshal's yard: winch drums behind the levers and their chains up to the gallows over the fire. */
function pyreYard(f: Fields): void {
  const c = f.src.tags.pyre as XY;
  for (const k of ['lever1', 'lever2'] as const) {
    const p = f.src.tags[k];
    if (!p) continue;
    const d = Math.hypot(p.x - c.x, p.y - c.y) || 1;
    const nx = (p.x - c.x) / d;
    const ny = (p.y - c.y) / d;
    f.add('al_winch_drum', p.x + nx * 1.35, p.y + ny * 1.35, facing(-nx, -ny), 0.95, 1);
    f.add('al_winch_chain', p.x + nx * 1.35, p.y + ny * 1.35, along(-nx, -ny), 1);
  }
}
