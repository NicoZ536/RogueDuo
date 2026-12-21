/**
 * Blueprints: room compositions as plans (./compose.ts). Every fighting blueprint has a readable heart, at least
 * two ways around it (chokepoint + flank) and dead ends worth looking into. Coordinates are relative to the
 * interior (u west→east, v north→south) and randomly mirrored.
 *
 *   ring       one big glade around a landmark (giant stump, pond, stone circle), pockets at the sides
 *   twin       two glades behind each other with a wide pass and two flanking paths
 *   ravine     a chasm / river cuts the room; one solid crossing and one or two narrow ones
 *   fork       two lanes around a massive ridge, joined north, south and by a gap in the middle
 *   crescent   a lake / sink hole fills the inside of a crescent, an island in it can be reached
 *   courtyard  ruined walls with breaches inside an overgrown glade (inner court + outer ring)
 *   halls      built chambers around a main hall, connected in loops
 *   trail      winding chain of glades with a hidden shortcut
 *   isles      islands over an abyss joined by bridges in a loop
 * Calm rooms:
 *   grove      approach + stage glade + a small nook
 *   cloister   paved hall with side niches
 *   duo        stage between two side chambers (puzzles)
 */
import type { Rng } from '../../shared/rng';
import { Tile } from '../api';
import { emptyPlan, type RoomPlan } from './compose';
import type { Point } from './grid';

export const FIGHT_BLUEPRINTS = ['ring', 'twin', 'ravine', 'fork', 'crescent', 'courtyard', 'halls', 'trail', 'isles'] as const;
export const CALM_BLUEPRINTS = ['grove', 'cloister', 'duo'] as const;
export type BlueprintId = (typeof FIGHT_BLUEPRINTS)[number] | (typeof CALM_BLUEPRINTS)[number];

export interface BlueprintOpts {
  w: number;
  h: number;
  /** Number of doors on the north side. */
  exits: number;
  /** Lakes, ravines and the abyss between islands (default Pit). */
  sea?: number;
  /** Narrow crossings (default Bridge). */
  bridge?: number;
  /** Built spaces instead of organic ones. */
  square?: boolean;
  /** Keep the doors on one straight line at the north wall (puzzle gate). */
  flatExits?: boolean;
}

class Frame {
  readonly iw: number;
  readonly ih: number;
  readonly flip: boolean;
  constructor(
    readonly rng: Rng,
    readonly o: BlueprintOpts,
  ) {
    this.iw = o.w - 6;
    this.ih = o.h - 6;
    this.flip = rng.chance(0.5);
  }
  x(u: number): number {
    return 3 + (this.flip ? 1 - u : u) * this.iw;
  }
  y(v: number): number {
    return 3 + v * this.ih;
  }
  p(u: number, v: number): Point {
    return { x: this.x(u), y: this.y(v) };
  }
  j(a: number): number {
    return this.rng.range(-a, a);
  }
}

type Blueprint = (f: Frame) => RoomPlan;

function area(plan: RoomPlan, f: Frame, role: RoomPlan['areas'][number]['role'], u: number, v: number, rx: number, ry: number, square?: boolean): Point {
  const p = f.p(u, v);
  plan.areas.push({ role, x: p.x, y: p.y, rx, ry, square });
  return p;
}
function link(plan: RoomPlan, a: Point, b: Point, width: number, bend = 0, square?: boolean): void {
  plan.links.push({ a, b, width, bend, square });
}

/** Spawn glade in the south and door clearings in the north; `to` / `from` are the areas they connect to. */
function ends(plan: RoomPlan, f: Frame, spawnU: number, to: Point, from: (exit: Point) => Point): void {
  const o = f.o;
  const sx = f.x(spawnU);
  plan.spawn = { x: Math.max(6, Math.min(o.w - 6, sx)), y: o.h - 4.5 };
  plan.areas.push({ role: 'entry', x: plan.spawn.x, y: plan.spawn.y, rx: 5.2, ry: 2.9, square: o.square });
  link(plan, plan.spawn, to, 6.5, f.j(0.8), o.square);
  const n = Math.max(0, Math.min(3, o.exits));
  const at = n === 1 ? [0.5 + f.j(0.2)] : n === 2 ? [0.24 + f.j(0.07), 0.76 + f.j(0.07)] : [0.13, 0.5 + f.j(0.06), 0.87];
  for (const u of at) {
    const x = Math.floor(3 + u * f.iw) + 0.5;
    const y = o.flatExits ? 2.5 : 2.5 + f.rng.int(0, Math.max(0, Math.floor(o.h * 0.1)));
    const e = { x, y };
    plan.exits.push(e);
    plan.areas.push({ role: 'exit', x, y: y + 1.2, rx: 3.4, ry: 2.3, square: o.square });
    link(plan, { x, y: y + 1 }, from(e), 4, f.j(0.8), o.square);
  }
}

const ring: Blueprint = (f) => {
  const plan = emptyPlan('ring');
  const heart = area(plan, f, 'heart', 0.5, 0.5, f.iw * 0.37, f.ih * 0.33);
  plan.masses.push({ x: heart.x + f.j(1.5), y: heart.y - f.ih * 0.04 + f.j(1), rx: f.rng.range(2.8, 3.8), ry: f.rng.range(2, 2.7), tile: Tile.Wall, landmark: true });
  const nook = area(plan, f, 'nook', 0.06, 0.26 + f.j(0.08), 3, 2.6);
  link(plan, nook, f.p(0.28, 0.38), 3, 1);
  const glade = area(plan, f, 'glade', 0.92, 0.66 + f.j(0.06), 4, 3.6);
  link(plan, glade, f.p(0.72, 0.6), 4.5);
  link(plan, glade, f.p(0.86, 0.22), 3.4, 1.2);
  link(plan, f.p(0.86, 0.22), f.p(0.62, 0.24), 3.4);
  ends(plan, f, 0.42 + f.j(0.14), heart, (e) => ({ x: heart.x + (e.x - heart.x) * 0.55, y: heart.y - f.ih * 0.2 }));
  return plan;
};

const twin: Blueprint = (f) => {
  const plan = emptyPlan('twin');
  const a = area(plan, f, 'heart', 0.3, 0.66, f.iw * 0.25, f.ih * 0.2);
  const b = area(plan, f, 'heart', 0.68, 0.32, f.iw * 0.27, f.ih * 0.21);
  link(plan, a, b, 6.5, 0.6);
  const west = area(plan, f, 'glade', 0.14, 0.26, 4.2, 3.6);
  link(plan, a, west, 3.6, -1);
  link(plan, west, b, 3.6, -1.4);
  const east = area(plan, f, 'glade', 0.88, 0.72, 4.2, 3.4);
  link(plan, east, b, 3.8, 0.8);
  link(plan, east, a, 3.6, 1.6);
  if (f.rng.chance(0.6)) {
    const nook = area(plan, f, 'nook', 0.99, 0.46, 2.4, 2.4);
    link(plan, nook, b, 2.8);
  }
  ends(plan, f, 0.4 + f.j(0.1), a, (e) => (Math.abs(e.x - west.x) < Math.abs(e.x - b.x) ? west : { x: b.x + (e.x - b.x) * 0.4, y: b.y - 2 }));
  return plan;
};

const ravine: Blueprint = (f) => {
  const plan = emptyPlan('ravine');
  const sea = f.o.sea ?? Tile.Pit;
  const south = area(plan, f, 'heart', 0.46, 0.74, f.iw * 0.4, f.ih * 0.2);
  const north = area(plan, f, 'heart', 0.54, 0.27, f.iw * 0.41, f.ih * 0.21);
  plan.areas.push({ role: 'glade', x: f.x(0.5), y: f.y(0.5), rx: f.iw * 0.44, ry: f.ih * 0.2 });
  const s = f.rng.chance(0.5) ? 1 : -1;
  const amp = 0.09 * s;
  const width = f.rng.range(2.8, 3.8);
  const solid = f.rng.range(0.44, 0.56);
  const crossings = [
    { t: solid, width: 5, tile: Tile.FloorAlt },
    { t: 0.24 + f.j(0.03), width: 3, tile: f.o.bridge ?? Tile.Bridge },
  ];
  if (f.rng.chance(0.65)) crossings.push({ t: 0.78 + f.j(0.03), width: 3, tile: f.o.bridge ?? Tile.Bridge });
  plan.bands.push({ pts: [f.p(-0.06, 0.5 - amp), f.p(0.26, 0.5 + amp), f.p(0.52, 0.5), f.p(0.78, 0.5 - amp), f.p(1.06, 0.5 + amp)], width, tile: sea, crossings });
  const nook = area(plan, f, 'nook', 0.98, 0.18, 2.8, 2.6);
  link(plan, nook, north, 3);
  const pocket = area(plan, f, 'nook', 0.02, 0.86, 2.6, 2.4);
  link(plan, pocket, south, 3);
  ends(plan, f, 0.5 + f.j(0.16), south, (e) => ({ x: north.x + (e.x - north.x) * 0.7, y: north.y }));
  return plan;
};

const fork: Blueprint = (f) => {
  const plan = emptyPlan('fork');
  const wide = area(plan, f, 'heart', 0.25, 0.52, f.iw * 0.2, f.ih * 0.3);
  const narrow = area(plan, f, 'glade', 0.8, 0.5, f.iw * 0.13, f.ih * 0.26);
  const top = area(plan, f, 'heart', 0.5, 0.19, f.iw * 0.34, f.ih * 0.13);
  const low = area(plan, f, 'glade', 0.5, 0.84, f.iw * 0.28, f.ih * 0.11);
  link(plan, wide, top, 6);
  link(plan, wide, low, 6);
  link(plan, narrow, top, 4.4, 0.8);
  link(plan, narrow, low, 4.4, -0.8);
  link(plan, wide, narrow, 3.4, f.j(1.4));
  const nook = area(plan, f, 'nook', 0.995, 0.28 + f.j(0.06), 2.4, 2.4);
  link(plan, nook, narrow, 2.8);
  // the ridge between the lanes, open in the middle
  plan.masses.push({ x: f.x(0.555), y: f.y(0.36), rx: Math.max(1.8, f.iw * 0.075), ry: f.ih * 0.085, tile: Tile.Wall });
  plan.masses.push({ x: f.x(0.555), y: f.y(0.65), rx: Math.max(1.8, f.iw * 0.075), ry: f.ih * 0.085, tile: Tile.Wall });
  plan.masses.push({ x: f.x(0.24), y: f.y(0.5) + f.j(1), rx: 1.7, ry: 1.4, tile: Tile.Wall, landmark: true });
  ends(plan, f, 0.5 + f.j(0.16), low, (e) => ({ x: top.x + (e.x - top.x) * 0.7, y: top.y }));
  return plan;
};

const crescent: Blueprint = (f) => {
  const plan = emptyPlan('crescent');
  const sea = f.o.sea ?? Tile.Pit;
  plan.areas.push({ role: 'heart', x: f.x(0.24), y: f.y(0.5), rx: f.iw * 0.22, ry: f.ih * 0.36 });
  plan.areas.push({ role: 'glade', x: f.x(0.55), y: f.y(0.5), rx: f.iw * 0.43, ry: f.ih * 0.43 });
  const c = f.p(0.62, 0.48);
  plan.masses.push({ x: c.x, y: c.y, rx: f.iw * 0.23, ry: f.ih * 0.24, tile: sea });
  // the island in the middle: reachable by one narrow bridge, always worth it
  plan.areas.push({ role: 'nook', x: c.x, y: c.y, rx: 2.9, ry: 2.4, late: true });
  const shore = f.rng.chance(0.5) ? f.p(0.62, 0.14) : f.p(0.62, 0.84);
  plan.links.push({ a: c, b: shore, width: 2.8, late: true });
  if (sea === Tile.Water) plan.masses.push({ x: f.x(0.2), y: f.y(0.46), rx: 1.8, ry: 1.4, tile: Tile.Wall, landmark: true });
  const heart = f.p(0.24, 0.62);
  const nook = area(plan, f, 'nook', 0.985, 0.5 + f.j(0.2), 2.4, 2.6);
  link(plan, nook, f.p(0.9, 0.5), 3);
  ends(plan, f, 0.34 + f.j(0.1), heart, (e) => ({ x: 3 + ((e.x - 3) / f.iw) * f.iw * 0.8 + f.iw * 0.1, y: f.y(0.2) }));
  return plan;
};

const courtyard: Blueprint = (f) => {
  const plan = emptyPlan('courtyard');
  const c = f.p(0.5, 0.47);
  plan.areas.push({ role: 'heart', x: c.x, y: c.y, rx: f.iw * 0.45, ry: f.ih * 0.41 });
  const rx = Math.round(f.iw * f.rng.range(0.22, 0.26));
  const ry = Math.round(f.ih * f.rng.range(0.2, 0.24));
  const x0 = c.x - rx;
  const x1 = c.x + rx;
  const y0 = c.y - ry;
  const y1 = c.y + ry;
  const gate = 5;
  const g = (len: number, at: number, w: number): [number, number] => [len * at - w / 2, len * at + w / 2];
  const lw = x1 - x0;
  const lh = y1 - y0;
  plan.walls.push({ a: { x: x0, y: y1 }, b: { x: x1, y: y1 }, gaps: [g(lw, 0.5, gate)] });
  plan.walls.push({ a: { x: x0, y: y0 }, b: { x: x1, y: y0 }, gaps: [g(lw, 0.5 + f.j(0.22), gate)] });
  plan.walls.push({ a: { x: x0, y: y0 }, b: { x: x0, y: y1 }, gaps: [g(lh, f.rng.range(0.4, 0.75), 4.4)] });
  plan.walls.push({ a: { x: x1, y: y0 }, b: { x: x1, y: y1 }, gaps: [g(lh, f.rng.range(0.25, 0.6), 4.4)] });
  plan.court = { x: c.x, y: c.y, rx: rx - 0.4, ry: ry - 0.4 };
  const nook = area(plan, f, 'nook', 0.03, 0.22, 2.8, 2.6);
  link(plan, nook, f.p(0.2, 0.3), 3);
  const glade = area(plan, f, 'nook', 0.97, 0.78, 3, 2.6);
  link(plan, glade, f.p(0.8, 0.66), 3.2);
  ends(plan, f, 0.5 + f.j(0.12), f.p(0.5, 0.86), (e) => ({ x: c.x + (e.x - c.x) * 0.7, y: f.y(0.1) + 1 }));
  return plan;
};

const halls: Blueprint = (f) => {
  const plan = emptyPlan('halls');
  const main = area(plan, f, 'heart', 0.5, 0.48, f.iw * 0.27, f.ih * 0.2, true);
  const west = area(plan, f, 'glade', 0.1, 0.56, f.iw * 0.1, f.ih * 0.17, true);
  const east = area(plan, f, 'glade', 0.9, 0.4, f.iw * 0.1, f.ih * 0.19, true);
  const north = area(plan, f, 'heart', 0.5, 0.11, f.iw * 0.4, Math.max(2.6, f.ih * 0.085), true);
  const south = area(plan, f, 'glade', 0.44, 0.86, f.iw * 0.26, Math.max(2.6, f.ih * 0.095), true);
  link(plan, main, north, 5, 0, true);
  link(plan, main, south, 5, 0, true);
  link(plan, west, { x: main.x, y: west.y }, 4, 0, true);
  link(plan, east, { x: main.x, y: east.y }, 4, 0, true);
  link(plan, east, { x: east.x, y: north.y }, 4, 0, true);
  link(plan, west, { x: west.x, y: south.y }, 4, 0, true);
  link(plan, { x: west.x, y: south.y }, south, 4, 0, true);
  const nook = area(plan, f, 'nook', 0.94, 0.84, 3, 2.6, true);
  link(plan, nook, south, 3, 0, true);
  plan.court = { x: main.x, y: main.y, rx: f.iw * 0.27, ry: f.ih * 0.2 };
  ends(plan, f, 0.44 + f.j(0.08), south, (e) => ({ x: e.x, y: north.y }));
  return plan;
};

const trail: Blueprint = (f) => {
  const plan = emptyPlan('trail');
  const cap = f.ih * 0.17;
  const a = area(plan, f, 'glade', 0.2, 0.74, Math.min(5.2, f.iw * 0.16), Math.min(4.4, cap));
  const b = area(plan, f, 'heart', 0.68, 0.6, f.iw * 0.2, Math.max(4.6, f.ih * 0.17));
  const c = area(plan, f, 'heart', 0.28, 0.34, f.iw * 0.2, Math.max(4.4, f.ih * 0.16));
  const d = area(plan, f, 'glade', 0.72, 0.17, f.iw * 0.18, Math.min(4.2, cap));
  link(plan, a, b, 5.4, 1);
  link(plan, b, c, 5.4, -1);
  link(plan, c, d, 5, 0.8);
  link(plan, a, c, 3.2, -1.6); // hidden shortcut
  link(plan, b, d, 3.4, 1.8);
  const nook = area(plan, f, 'nook', 0.98, 0.78, 2.6, 2.4);
  link(plan, nook, b, 2.8, 0.6);
  if (f.rng.chance(0.6)) {
    const n2 = area(plan, f, 'nook', 0.02, 0.12, 2.4, 2.3);
    link(plan, n2, c, 2.8, 0.6);
  }
  ends(plan, f, 0.36 + f.j(0.1), a, (e) => (Math.abs(e.x - c.x) < Math.abs(e.x - d.x) ? { x: c.x, y: c.y - 2 } : d));
  return plan;
};

const isles: Blueprint = (f) => {
  const plan = emptyPlan('isles', f.o.sea ?? Tile.Pit);
  const heart = area(plan, f, 'heart', 0.5, 0.49, f.iw * 0.24, f.ih * 0.21);
  const west = area(plan, f, 'glade', 0.12, 0.62, f.iw * 0.13, f.ih * 0.16);
  const east = area(plan, f, 'glade', 0.89, 0.5, f.iw * 0.12, f.ih * 0.17);
  const north = area(plan, f, 'heart', 0.5, 0.13, f.iw * 0.36, f.ih * 0.12);
  const south = area(plan, f, 'glade', 0.5, 0.88, f.iw * 0.22, f.ih * 0.12);
  link(plan, south, heart, 4.4, 0, true);
  link(plan, heart, north, 4.4, 0, true);
  link(plan, heart, { x: west.x, y: heart.y + 1 }, 3, 0, true);
  link(plan, heart, { x: east.x, y: heart.y }, 3, 0, true);
  link(plan, west, { x: west.x, y: south.y }, 3, 0, true);
  link(plan, { x: west.x, y: south.y }, south, 3, 0, true);
  link(plan, east, { x: east.x, y: north.y }, 3, 0, true);
  link(plan, { x: east.x, y: north.y }, north, 3, 0, true);
  const nook = area(plan, f, 'nook', 0.93, 0.9, 3.2, 2.7);
  link(plan, nook, { x: south.x, y: nook.y }, 2.6, 0, true);
  ends(plan, f, 0.5, south, (e) => ({ x: north.x + (e.x - north.x) * 0.8, y: north.y }));
  return plan;
};

const grove: Blueprint = (f) => {
  const plan = emptyPlan('grove');
  const heart = area(plan, f, 'heart', 0.5, 0.42, f.iw * 0.35, f.ih * 0.32);
  const nook = area(plan, f, 'nook', 0.05, 0.74 + f.j(0.06), 2.6, 2.4);
  link(plan, nook, f.p(0.34, 0.58), 3, 0.8);
  if (f.rng.chance(0.5)) {
    const g = area(plan, f, 'glade', 0.95, 0.3, 2.8, 2.6);
    link(plan, g, heart, 3.4);
  }
  ends(plan, f, 0.5 + f.j(0.16), heart, (e) => ({ x: heart.x + (e.x - heart.x) * 0.6, y: heart.y - 2 }));
  return plan;
};

const cloister: Blueprint = (f) => {
  const plan = emptyPlan('cloister');
  const heart = area(plan, f, 'heart', 0.5, 0.42, f.iw * 0.31, f.ih * 0.3, true);
  for (const u of [0.07, 0.93]) {
    const n = area(plan, f, 'nook', u, 0.3 + (u > 0.5 ? 0.2 : 0), 2.4, 2.6, true);
    link(plan, n, { x: heart.x, y: n.y }, 3.4, 0, true);
  }
  plan.court = { x: heart.x, y: heart.y, rx: f.iw * 0.31, ry: f.ih * 0.3 };
  ends(plan, f, 0.5, heart, (e) => ({ x: heart.x + (e.x - heart.x) * 0.8, y: heart.y - 2 }));
  return plan;
};

const duo: Blueprint = (f) => {
  const plan = emptyPlan('duo');
  const heart = area(plan, f, 'heart', 0.5, 0.5, f.iw * 0.26, f.ih * 0.27, f.o.square);
  const span = Math.min(f.o.w / 2 - 6, 11);
  for (const s of [-1, 1]) {
    const p = { x: heart.x + s * span, y: Math.max(13, heart.y + 1) };
    plan.areas.push({ role: 'glade', x: p.x, y: p.y, rx: 3.6, ry: 3.6, square: f.o.square });
    link(plan, p, { x: heart.x, y: p.y }, 4, 0, f.o.square);
    link(plan, p, { x: heart.x + s * 4, y: heart.y + f.ih * 0.24 }, 3.4, s * 1.4);
  }
  if (f.o.square) plan.court = { x: heart.x, y: heart.y, rx: f.iw * 0.26, ry: f.ih * 0.27 };
  ends(plan, f, 0.5, heart, () => ({ x: heart.x, y: heart.y - 2 }));
  return plan;
};

const BLUEPRINTS: Record<BlueprintId, Blueprint> = { ring, twin, ravine, fork, crescent, courtyard, halls, trail, isles, grove, cloister, duo };

export function makePlan(id: BlueprintId, rng: Rng, o: BlueprintOpts): RoomPlan {
  return BLUEPRINTS[id](new Frame(rng, o));
}
