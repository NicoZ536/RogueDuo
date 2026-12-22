/**
 * Room compositions of the Aschelande. The region is about ORDER in a burnt land, so its grammar differs from the
 * organic glades of the forest:
 *
 *   al_aschefeld       gassen    a plain with promontories; ranks of sword hilts form parallel lanes (./generator.ts)
 *                      krater    a star of gullies around a crater, ranks in concentric arcs facing it
 *                      grate     two broken ridges like chevrons, an S-shaped way between them
 *   al_lavastrom       gabel     a forked river: three shores
 *                      zwilling  two rivers with a bar between them, crossings staggered
 *                      maeander  one river in wide loops: peninsulas
 *                      insel     (challenge) an island in the lava, one causeway, three bridges
 *   al_glutwerke       strasse   works street: long hall, furnace bays north, service corridor south
 *                      ofenhof   four halls around a furnace block that a passage cuts in two
 *                      stufen    halls stepped diagonally, linked corner to corner, a by-pass outside
 *   al_kettenschmiede  glieder   three interlocking rings around casting pits: the room IS a chain
 *                      giesshalle  a nave with two moulds, aisles behind broken pillar walls, a casting basin
 *   al_scheiterfeste   sternfeste  star fort: court with corner bastions, pyre with radial gutters
 *                      zwinger   outer ward around an inner court with offset gates
 *                      appellplatz  parade ground with barracks opening on both sides
 */
import { Tile } from '../../api';
import { emptyPlan, type RoomPlan } from '../../world/compose';
import type { Point } from '../../world/grid';
import type { RoomBuilder } from '../../world/roomgen';
import type { Rng } from '../../../shared/rng';

/** Relative coordinates inside the room frame (u west → east, v north → south), mirrored by `flip`. */
export class Sheet {
  readonly iw: number;
  readonly ih: number;
  readonly rng: Rng;
  readonly flip: boolean;
  constructor(readonly b: RoomBuilder) {
    this.iw = b.l.w - 6;
    this.ih = b.l.h - 6;
    this.rng = b.rng;
    this.flip = b.rng.chance(0.5);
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

type Role = RoomPlan['areas'][number]['role'];
function area(plan: RoomPlan, at: Point, role: Role, rx: number, ry: number, square = false): Point {
  plan.areas.push({ role, x: at.x, y: at.y, rx, ry, square });
  return at;
}
function link(plan: RoomPlan, a: Point, b: Point, width: number, bend = 0, square = false): void {
  plan.links.push({ a, b, width, bend, square });
}
/** An L of two straight corridors (built rooms). */
function elbow(plan: RoomPlan, a: Point, b: Point, width: number): void {
  const m = { x: b.x, y: a.y };
  link(plan, a, m, width, 0, true);
  link(plan, m, b, width, 0, true);
}

/** Entrance in the south, doors in the north. `from` tells where a door joins the room. */
function doors(plan: RoomPlan, s: Sheet, spawnU: number, to: Point, from: (e: Point) => Point, square = false, spawnWidth = 6): void {
  const l = s.b.l;
  const sx = Math.max(7, Math.min(l.w - 7, s.x(spawnU)));
  plan.spawn = { x: sx, y: l.h - 4.5 };
  area(plan, plan.spawn, 'entry', square ? 4.2 : 5, square ? 2.6 : 2.9, square);
  link(plan, plan.spawn, to, spawnWidth, square ? 0 : s.j(0.8), square);
  const n = Math.max(0, Math.min(3, s.b.req.exits | 0));
  const at = n === 1 ? [0.5 + s.j(0.18)] : n === 2 ? [0.24 + s.j(0.06), 0.76 + s.j(0.06)] : [0.13, 0.5 + s.j(0.05), 0.87];
  for (const u of at) {
    const e = { x: Math.floor(3 + u * s.iw) + 0.5, y: 2.5 + (square ? 0 : s.rng.int(0, 2)) };
    plan.exits.push(e);
    area(plan, { x: e.x, y: e.y + 1.2 }, 'exit', square ? 2.8 : 3.3, 2.2, square);
    link(plan, { x: e.x, y: e.y + 1 }, from(e), 4, square ? 0 : s.j(0.7), square);
  }
}

// ── al_aschefeld ─────────────────────────────────────────────────────────────

function gassen(s: Sheet): RoomPlan {
  const plan = emptyPlan('al_gassen');
  const heart = area(plan, s.p(0.5, 0.5), 'heart', s.iw * 0.41, s.ih * 0.38);
  area(plan, s.p(0.2, 0.36 + s.j(0.06)), 'glade', s.iw * 0.17, s.ih * 0.24);
  area(plan, s.p(0.8, 0.62 + s.j(0.06)), 'glade', s.iw * 0.17, s.ih * 0.25);
  // basalt promontories bite into the plain from both sides
  plan.masses.push({ x: s.x(0.02), y: s.y(0.66), rx: s.iw * 0.17, ry: 2.6, tile: Tile.Wall });
  plan.masses.push({ x: s.x(0.98), y: s.y(0.3), rx: s.iw * 0.18, ry: 2.4, tile: Tile.Wall });
  const nook = area(plan, s.p(0.03, 0.88), 'nook', 3, 2.4);
  link(plan, nook, s.p(0.3, 0.74), 3.2, 1);
  const camp = area(plan, s.p(0.97, 0.1), 'nook', 2.8, 2.4);
  link(plan, camp, s.p(0.72, 0.24), 3.2, 1);
  doors(plan, s, 0.46 + s.j(0.12), heart, (e) => ({ x: heart.x + (e.x - heart.x) * 0.75, y: s.y(0.24) }));
  return plan;
}

function krater(s: Sheet): RoomPlan {
  const plan = emptyPlan('al_krater');
  const c = area(plan, s.p(0.5, 0.49), 'heart', s.iw * 0.31, s.ih * 0.36);
  // gullies run out from the crater like the rays of a star
  const rays: [number, number, Role, number][] = [
    [0.05, 0.2, 'nook', 3],
    [0.95, 0.24, 'glade', 3.6],
    [0.06, 0.74, 'glade', 3.8],
    [0.95, 0.8, 'nook', 2.8],
  ];
  for (const [u, v, role, r] of rays) {
    const p = area(plan, s.p(u, v + s.j(0.04)), role, r, r * 0.85);
    link(plan, p, { x: c.x + (p.x - c.x) * 0.5, y: c.y + (p.y - c.y) * 0.5 }, role === 'nook' ? 3 : 4.2, s.j(1));
  }
  // the rays on one side are joined behind the rim: a way around the crater
  link(plan, s.p(0.05, 0.2), s.p(0.06, 0.74), 3.2, s.flip ? 1.2 : -1.2);
  doors(plan, s, 0.5 + s.j(0.1), c, (e) => ({ x: c.x + (e.x - c.x) * 0.6, y: c.y - s.ih * 0.22 }));
  return plan;
}

function grate(s: Sheet): RoomPlan {
  const plan = emptyPlan('al_grate');
  const low = area(plan, s.p(0.42, 0.76), 'heart', s.iw * 0.4, s.ih * 0.19);
  area(plan, s.p(0.52, 0.48), 'heart', s.iw * 0.44, s.ih * 0.2);
  const top = area(plan, s.p(0.56, 0.2), 'glade', s.iw * 0.4, s.ih * 0.17);
  // two chevron ridges, each broken twice: a wide breach and a narrow one
  const ridge = (v: number, dip: number, wide: number, slim: number): void => {
    plan.bands.push({
      pts: [s.p(-0.02, v - dip), s.p(0.5, v + dip), s.p(1.02, v - dip)],
      width: 1.7,
      tile: Tile.Wall,
      crossings: [
        { t: wide, width: 6, tile: Tile.Floor },
        { t: slim, width: 3.4, tile: Tile.Floor },
      ],
    });
  };
  ridge(0.63, 0.055, 0.24 + s.j(0.03), 0.8 + s.j(0.03));
  ridge(0.34, -0.055, 0.76 + s.j(0.03), 0.2 + s.j(0.03));
  const nook = area(plan, s.p(0.99, 0.5), 'nook', 2.6, 2.4);
  link(plan, nook, s.p(0.84, 0.48), 3);
  doors(plan, s, 0.62 + s.j(0.08), low, (e) => ({ x: top.x + (e.x - top.x) * 0.75, y: top.y }));
  return plan;
}

// ── al_lavastrom ─────────────────────────────────────────────────────────────

function gabel(s: Sheet): RoomPlan {
  const plan = emptyPlan('al_gabel');
  const north = area(plan, s.p(0.5, 0.2), 'heart', s.iw * 0.44, s.ih * 0.2);
  const west = area(plan, s.p(0.22, 0.72), 'heart', s.iw * 0.24, s.ih * 0.25);
  const east = area(plan, s.p(0.8, 0.7), 'glade', s.iw * 0.22, s.ih * 0.26);
  area(plan, s.p(0.5, 0.5), 'exit', s.iw * 0.45, s.ih * 0.24); // bed of the river, no scenery
  const w1 = s.rng.range(3.8, 4.8);
  // the main stream crosses the room; its arm turns south at the fork
  plan.bands.push({
    pts: [s.p(-0.05, 0.38), s.p(0.28, 0.5), s.p(0.56, 0.42), s.p(1.05, 0.5)],
    width: w1,
    tile: Tile.Lava,
    crossings: [
      { t: 0.22 + s.j(0.03), width: 3.4, tile: Tile.FloorAlt },
      { t: 0.45, width: 3, tile: Tile.Bridge },
      { t: 0.84, width: 3, tile: Tile.Bridge },
    ],
  });
  plan.bands.push({
    pts: [s.p(0.54, 0.46), s.p(0.5, 0.64), s.p(0.56, 0.84), s.p(0.52, 1.06)],
    width: s.rng.range(3, 3.8),
    tile: Tile.Lava,
    crossings: [{ t: 0.5 + s.j(0.05), width: 3.4, tile: Tile.FloorAlt }],
  });
  const nook = area(plan, s.p(1, 0.9), 'nook', 2.6, 2.4);
  link(plan, nook, east, 3);
  const n2 = area(plan, s.p(0, 0.12), 'nook', 2.6, 2.4);
  link(plan, n2, north, 3);
  doors(plan, s, 0.2 + s.j(0.05), west, (e) => ({ x: north.x + (e.x - north.x) * 0.75, y: north.y }));
  return plan;
}

function zwilling(s: Sheet): RoomPlan {
  const plan = emptyPlan('al_zwilling');
  const south = area(plan, s.p(0.5, 0.86), 'glade', s.iw * 0.4, s.ih * 0.13);
  const bar = area(plan, s.p(0.5, 0.5), 'heart', s.iw * 0.46, s.ih * 0.2);
  const north = area(plan, s.p(0.5, 0.13), 'heart', s.iw * 0.42, s.ih * 0.13);
  area(plan, s.p(0.5, 0.31), 'exit', s.iw * 0.47, s.ih * 0.14);
  area(plan, s.p(0.5, 0.69), 'exit', s.iw * 0.47, s.ih * 0.14);
  const river = (v: number, firm: number, weak: number): void => {
    plan.bands.push({
      pts: [s.p(-0.05, v + 0.03), s.p(0.3, v - 0.03), s.p(0.65, v + 0.03), s.p(1.05, v - 0.02)],
      width: s.rng.range(3, 3.6),
      tile: Tile.Lava,
      crossings: [
        { t: firm, width: 3.6, tile: Tile.FloorAlt },
        { t: weak, width: 3, tile: Tile.Bridge },
      ],
    });
  };
  // the firm crossings lie on opposite sides: safe means long, short means brittle
  river(0.7, 0.2 + s.j(0.03), 0.72 + s.j(0.04));
  river(0.31, 0.8 + s.j(0.03), 0.3 + s.j(0.04));
  const nook = area(plan, s.p(0, 0.5), 'nook', 2.6, 2.4);
  link(plan, nook, bar, 3);
  const n2 = area(plan, s.p(1, 0.88), 'nook', 2.4, 2.3);
  link(plan, n2, south, 3);
  doors(plan, s, 0.56 + s.j(0.08), south, (e) => ({ x: north.x + (e.x - north.x) * 0.85, y: north.y }));
  return plan;
}

function maeander(s: Sheet): RoomPlan {
  const plan = emptyPlan('al_maeander');
  const low = area(plan, s.p(0.36, 0.76), 'heart', s.iw * 0.34, s.ih * 0.21);
  const high = area(plan, s.p(0.62, 0.24), 'heart', s.iw * 0.36, s.ih * 0.22);
  area(plan, s.p(0.14, 0.42), 'glade', s.iw * 0.16, s.ih * 0.3);
  area(plan, s.p(0.86, 0.58), 'glade', s.iw * 0.15, s.ih * 0.3);
  area(plan, s.p(0.5, 0.5), 'exit', s.iw * 0.36, s.ih * 0.26);
  plan.bands.push({
    pts: [s.p(-0.06, 0.3), s.p(0.14, 0.52), s.p(0.34, 0.5), s.p(0.44, 0.3), s.p(0.6, 0.46), s.p(0.7, 0.72), s.p(0.88, 0.66), s.p(1.06, 0.8)],
    width: s.rng.range(3.4, 4.4),
    tile: Tile.Lava,
    crossings: [
      { t: 0.57 + s.j(0.02), width: 3.6, tile: Tile.FloorAlt },
      { t: 0.24, width: 3, tile: Tile.Bridge },
      { t: 0.86, width: 3, tile: Tile.Bridge },
    ],
  });
  const nook = area(plan, s.p(0, 0.92), 'nook', 2.6, 2.4);
  link(plan, nook, low, 3);
  const n2 = area(plan, s.p(1, 0.1), 'nook', 2.6, 2.4);
  link(plan, n2, high, 3);
  doors(plan, s, 0.4 + s.j(0.08), low, (e) => ({ x: high.x + (e.x - high.x) * 0.8, y: high.y }));
  return plan;
}

/** Challenge: a basalt island in the lava; the attackers have to come over the bridges (or through the lava). */
function insel(s: Sheet): RoomPlan {
  const plan = emptyPlan('al_insel');
  const c = s.p(0.5, 0.52);
  // the shore around the lake
  area(plan, c, 'exit', s.iw * 0.47, s.ih * 0.46);
  const isle = Math.min(8.4, s.ih * 0.29);
  plan.masses.push({ x: c.x, y: c.y, rx: isle * 1.25 + 3.4, ry: isle + 3, tile: Tile.Lava });
  plan.areas.push({ role: 'heart', x: c.x, y: c.y, rx: isle * 1.25, ry: isle, late: true });
  const nook = area(plan, s.p(0.99, 0.2), 'nook', 2.6, 2.4);
  link(plan, nook, s.p(0.84, 0.3), 3);
  const n2 = area(plan, s.p(0.01, 0.82), 'nook', 2.6, 2.4);
  link(plan, n2, s.p(0.16, 0.7), 3);
  doors(plan, s, 0.5, { x: c.x, y: s.y(0.97) }, (e) => ({ x: c.x + (e.x - c.x) * 0.7, y: s.y(0.1) }));
  return plan;
}

// ── al_glutwerke ─────────────────────────────────────────────────────────────

function strasse(s: Sheet): RoomPlan {
  const plan = emptyPlan('al_strasse');
  const main = area(plan, s.p(0.5, 0.5), 'heart', s.iw * 0.44, s.ih * 0.15, true);
  // furnace bays along the north side, deeper and shallower ones
  const bays = 3;
  for (let i = 0; i < bays; i++) {
    const u = 0.18 + (0.64 * i) / (bays - 1);
    const deep = i === 1 ? 0.24 : 0.28;
    area(plan, s.p(u, deep), 'glade', 3.6, s.ih * 0.12, true);
    link(plan, s.p(u, deep), { x: s.x(u), y: main.y }, 5, 0, true);
  }
  const north = area(plan, s.p(0.5, 0.05), 'glade', s.iw * 0.4, 2, true);
  link(plan, s.p(0.34, 0.05), { x: s.x(0.34), y: main.y }, 3.6, 0, true);
  link(plan, s.p(0.66, 0.05), { x: s.x(0.66), y: main.y }, 3.6, 0, true);
  // the service corridor behind the south wall
  const low = area(plan, s.p(0.44, 0.84), 'glade', s.iw * 0.34, s.ih * 0.08, true);
  link(plan, s.p(0.14, 0.84), { x: s.x(0.14), y: main.y }, 3.6, 0, true);
  link(plan, s.p(0.66, 0.84), { x: s.x(0.66), y: main.y }, 3.6, 0, true);
  const nook = area(plan, s.p(0.95, 0.8), 'nook', 2.6, 2.6, true);
  link(plan, nook, { x: s.x(0.95), y: main.y }, 3, 0, true);
  plan.court = { x: main.x, y: main.y, rx: s.iw * 0.44, ry: s.ih * 0.15 };
  doors(plan, s, 0.36 + s.j(0.06), low, (e) => ({ x: e.x, y: north.y }), true, 4.6);
  return plan;
}

function ofenhof(s: Sheet): RoomPlan {
  const plan = emptyPlan('al_ofenhof');
  const top = area(plan, s.p(0.5, 0.17), 'heart', s.iw * 0.36, s.ih * 0.12, true);
  const low = area(plan, s.p(0.5, 0.79), 'heart', s.iw * 0.36, s.ih * 0.12, true);
  const left = area(plan, s.p(0.15, 0.48), 'glade', s.iw * 0.11, s.ih * 0.33, true);
  const right = area(plan, s.p(0.85, 0.48), 'glade', s.iw * 0.1, s.ih * 0.33, true);
  // the passage through the furnace block, off centre
  const cut = 0.42 + s.j(0.04);
  link(plan, { x: left.x, y: s.y(cut) }, { x: right.x, y: s.y(cut) }, 3.4, 0, true);
  const nook = area(plan, s.p(0.58, cut + 0.13), 'nook', 2.5, 2.2, true);
  link(plan, nook, { x: nook.x, y: s.y(cut) }, 3, 0, true);
  const n2 = area(plan, s.p(0.02, 0.92), 'nook', 2.2, 2.2, true);
  elbow(plan, n2, low, 3);
  plan.court = { x: low.x, y: low.y, rx: s.iw * 0.36, ry: s.ih * 0.12 };
  doors(plan, s, 0.6 + s.j(0.06), low, (e) => ({ x: e.x, y: top.y }), true, 4.6);
  return plan;
}

function stufen(s: Sheet): RoomPlan {
  const plan = emptyPlan('al_stufen');
  const a = area(plan, s.p(0.24, 0.76), 'heart', s.iw * 0.2, s.ih * 0.15, true);
  const b = area(plan, s.p(0.5, 0.48), 'heart', s.iw * 0.2, s.ih * 0.16, true);
  const c = area(plan, s.p(0.77, 0.2), 'heart', s.iw * 0.19, s.ih * 0.15, true);
  link(plan, a, { x: a.x, y: b.y }, 4.6, 0, true);
  link(plan, { x: a.x, y: b.y }, b, 4, 0, true);
  link(plan, b, { x: b.x, y: c.y }, 4.6, 0, true);
  link(plan, { x: b.x, y: c.y }, c, 4, 0, true);
  // the by-pass: a coal store east, a gallery north-west
  const store = area(plan, s.p(0.86, 0.68), 'glade', s.iw * 0.11, s.ih * 0.15, true);
  link(plan, a, { x: store.x, y: a.y }, 3.6, 0, true);
  link(plan, { x: store.x, y: a.y }, { x: store.x, y: c.y }, 3.6, 0, true);
  const gallery = area(plan, s.p(0.16, 0.18), 'glade', s.iw * 0.13, s.ih * 0.12, true);
  link(plan, gallery, { x: gallery.x, y: a.y }, 3.6, 0, true);
  link(plan, gallery, c, 3.4, 0, true);
  const nook = area(plan, s.p(0.98, 0.94), 'nook', 2.3, 2.2, true);
  elbow(plan, nook, store, 3);
  plan.court = { x: b.x, y: b.y, rx: s.iw * 0.2, ry: s.ih * 0.16 };
  doors(plan, s, 0.3 + s.j(0.05), a, (e) => ({ x: e.x, y: c.y }), true, 4.6);
  return plan;
}

// ── al_kettenschmiede ────────────────────────────────────────────────────────

/** Casting pits of the links: centre and radii (read again by the dressing, which puts a mould into each). */
export const PIT_R = 3.6;

function glieder(s: Sheet): RoomPlan {
  const plan = emptyPlan('al_glieder');
  const rx = Math.min(9.4, s.iw * 0.235);
  const ry = Math.min(8.2, s.ih * 0.3);
  const up = s.rng.chance(0.5);
  const at: Point[] = [s.p(0.21, up ? 0.62 : 0.4), s.p(0.5, up ? 0.4 : 0.62), s.p(0.79, up ? 0.62 : 0.4)];
  at.forEach((p, i) => {
    area(plan, p, i === 1 ? 'heart' : 'glade', rx, ry);
    plan.masses.push({ x: p.x, y: p.y, rx: PIT_R + 0.6, ry: PIT_R * 0.94, tile: Tile.Pit, landmark: i === 1 });
  });
  // the links interlock: a wide throat at every overlap
  link(plan, { x: at[0].x + (at[1].x - at[0].x) * 0.42, y: (at[0].y + at[1].y) / 2 }, { x: at[0].x + (at[1].x - at[0].x) * 0.58, y: (at[0].y + at[1].y) / 2 }, 6);
  link(plan, { x: at[1].x + (at[2].x - at[1].x) * 0.42, y: (at[1].y + at[2].y) / 2 }, { x: at[1].x + (at[2].x - at[1].x) * 0.58, y: (at[1].y + at[2].y) / 2 }, 6);
  const nook = area(plan, s.p(0.02, up ? 0.12 : 0.92), 'nook', 2.6, 2.4);
  link(plan, nook, { x: at[0].x - (s.flip ? -1 : 1) * rx * 0.6, y: at[0].y + (up ? -1 : 1) * ry * 0.6 }, 3);
  const n2 = area(plan, s.p(0.98, up ? 0.1 : 0.9), 'nook', 2.6, 2.4);
  link(plan, n2, { x: at[2].x + (s.flip ? -1 : 1) * rx * 0.6, y: at[2].y + (up ? -1 : 1) * ry * 0.6 }, 3);
  const nearest = (x: number): Point => at.reduce((q, p) => (Math.abs(p.x - x) < Math.abs(q.x - x) ? p : q));
  const start = s.x(0.36);
  const g = nearest(start);
  doors(plan, s, 0.36 + s.j(0.05), { x: g.x + (start - g.x) * 0.5, y: g.y + ry * 0.75 }, (e) => {
    const p = nearest(e.x);
    return { x: p.x + (e.x - p.x) * 0.4, y: p.y - ry * 0.75 };
  });
  return plan;
}

function giesshalle(s: Sheet): RoomPlan {
  const plan = emptyPlan('al_giesshalle');
  const nave = area(plan, s.p(0.5, 0.47), 'heart', s.iw * 0.47, s.ih * 0.24, true);
  const north = area(plan, s.p(0.5, 0.1), 'glade', s.iw * 0.42, s.ih * 0.08, true);
  const south = area(plan, s.p(0.46, 0.86), 'glade', s.iw * 0.34, s.ih * 0.1, true);
  for (const u of [0.14, 0.5, 0.86]) link(plan, { x: s.x(u), y: north.y }, { x: s.x(u), y: nave.y }, u === 0.5 ? 5 : 3.8, 0, true);
  for (const u of [0.2, 0.7]) link(plan, { x: s.x(u), y: south.y }, { x: s.x(u), y: nave.y }, 4.4, 0, true);
  // two moulds stand in their pits, staggered
  plan.masses.push({ x: s.x(0.3), y: s.y(0.42), rx: PIT_R + 0.6, ry: PIT_R * 0.94, tile: Tile.Pit, landmark: true });
  plan.masses.push({ x: s.x(0.72), y: s.y(0.53), rx: PIT_R + 0.6, ry: PIT_R * 0.94, tile: Tile.Pit });
  // the casting basin between them
  plan.masses.push({ x: s.x(0.51), y: s.y(0.44), rx: 2.6, ry: 1.7, tile: Tile.Lava });
  const nook = area(plan, s.p(0.97, 0.86), 'nook', 2.6, 2.4, true);
  link(plan, nook, { x: nook.x, y: nave.y }, 3, 0, true);
  const n2 = area(plan, s.p(0.02, 0.78), 'nook', 2.4, 2.4, true);
  link(plan, n2, { x: n2.x, y: nave.y }, 3, 0, true);
  doors(plan, s, 0.46 + s.j(0.06), south, (e) => ({ x: e.x, y: north.y }), true, 4.8);
  return plan;
}

// ── al_scheiterfeste ─────────────────────────────────────────────────────────

function sternfeste(s: Sheet): RoomPlan {
  const plan = emptyPlan('al_sternfeste');
  const c = area(plan, s.p(0.5, 0.48), 'heart', s.iw * 0.32, s.ih * 0.31, true);
  // bastions at the four corners, joined by a curtain walk on two sides
  const corners: [number, number, Role][] = [
    [0.1, 0.14, 'glade'],
    [0.9, 0.14, 'nook'],
    [0.1, 0.8, 'nook'],
    [0.9, 0.8, 'glade'],
  ];
  for (const [u, v, role] of corners) {
    const p = area(plan, s.p(u, v), role, 4.4, 4);
    link(plan, p, { x: c.x + (p.x - c.x) * 0.62, y: c.y + (p.y - c.y) * 0.62 }, 3.8, 0, true);
  }
  link(plan, s.p(0.1, 0.14), s.p(0.1, 0.8), 3.2, 0, true);
  link(plan, s.p(0.9, 0.14), s.p(0.9, 0.8), 3.2, 0, true);
  plan.court = { x: c.x, y: c.y, rx: s.iw * 0.32, ry: s.ih * 0.31 };
  doors(plan, s, 0.5 + s.j(0.08), c, (e) => ({ x: c.x + (e.x - c.x) * 0.6, y: c.y - s.ih * 0.2 }), true, 5);
  return plan;
}

function zwinger(s: Sheet): RoomPlan {
  const plan = emptyPlan('al_zwinger');
  const c = s.p(0.5, 0.47);
  area(plan, c, 'heart', s.iw * 0.45, s.ih * 0.41, true);
  const rx = Math.round(s.iw * 0.27);
  const ry = Math.round(s.ih * 0.23);
  const x0 = c.x - rx;
  const x1 = c.x + rx;
  const y0 = c.y - ry;
  const y1 = c.y + ry;
  const g = (len: number, t: number, w: number): [number, number] => [len * t - w / 2, len * t + w / 2];
  const W = x1 - x0;
  const H = y1 - y0;
  // two courses of stone; the gates of the inner court never face each other
  const a = s.flip ? 0.25 : 0.75;
  for (const o of [0, 1]) {
    plan.walls.push({ a: { x: x0, y: y1 + o }, b: { x: x1 + 1, y: y1 + o }, gaps: [g(W, a, 5)] });
    plan.walls.push({ a: { x: x0, y: y0 - o }, b: { x: x1 + 1, y: y0 - o }, gaps: [g(W, 1 - a, 5)] });
    plan.walls.push({ a: { x: x0 - o, y: y0 }, b: { x: x0 - o, y: y1 }, gaps: [g(H, 0.5, 4)] });
    plan.walls.push({ a: { x: x1 + o, y: y0 }, b: { x: x1 + o, y: y1 }, gaps: [g(H, 0.5, 4)] });
  }
  plan.court = { x: c.x, y: c.y, rx: rx - 0.6, ry: ry - 0.6 };
  // gatehouses jut out of the ward
  const nook = area(plan, s.p(0.02, 0.2), 'nook', 2.8, 2.6, true);
  link(plan, nook, s.p(0.16, 0.2), 3, 0, true);
  const n2 = area(plan, s.p(0.98, 0.76), 'nook', 2.8, 2.6, true);
  link(plan, n2, s.p(0.84, 0.76), 3, 0, true);
  doors(plan, s, 0.5 + s.j(0.14), s.p(0.5, 0.86), (e) => ({ x: c.x + (e.x - c.x) * 0.8, y: s.y(0.12) }), true, 5);
  return plan;
}

function appellplatz(s: Sheet): RoomPlan {
  const plan = emptyPlan('al_appellplatz');
  const c = area(plan, s.p(0.5, 0.5), 'heart', s.iw * 0.2, s.ih * 0.44, true);
  // barracks left and right, one behind the other, connected by back doors
  const rows = [0.2, 0.5, 0.8];
  for (const side of [0, 1]) {
    const u = side === 0 ? 0.13 : 0.87;
    rows.forEach((v, i) => {
      const role: Role = (side === 0 && i === 0) || (side === 1 && i === 2) ? 'nook' : 'glade';
      const p = area(plan, s.p(u, v), role, s.iw * 0.1, s.ih * 0.1, true);
      link(plan, p, { x: c.x, y: p.y }, 3.6, 0, true);
    });
    link(plan, s.p(u, rows[side]), s.p(u, rows[side + 1]), 3.2, 0, true);
  }
  plan.court = { x: c.x, y: c.y, rx: s.iw * 0.2, ry: s.ih * 0.44 };
  doors(plan, s, 0.5 + s.j(0.04), c, (e) => ({ x: c.x + (e.x - c.x) * (Math.abs(e.x - c.x) > s.iw * 0.2 ? 1 : 0.6), y: s.y(Math.abs(e.x - c.x) > s.iw * 0.2 ? 0.2 : 0.14) }), true, 5);
  return plan;
}

// ── selection ────────────────────────────────────────────────────────────────

type Composer = (s: Sheet) => RoomPlan;
const FIGHT: Record<string, readonly (readonly [Composer, number])[]> = {
  al_aschefeld: [
    [gassen, 5],
    [krater, 3],
    [grate, 3],
  ],
  al_lavastrom: [
    [gabel, 4],
    [zwilling, 4],
    [maeander, 3],
  ],
  al_glutwerke: [
    [strasse, 4],
    [ofenhof, 3],
    [stufen, 3],
  ],
  al_kettenschmiede: [
    [glieder, 5],
    [giesshalle, 4],
  ],
  al_scheiterfeste: [
    [sternfeste, 4],
    [zwinger, 3],
    [appellplatz, 3],
  ],
};

/** Composition of a fighting room; null = the shared calm compositions. */
export function planRoom(b: RoomBuilder, theme: string, calm: boolean): RoomPlan | null {
  if (calm) return null;
  if (b.req.roomType === 'challenge' && theme === 'al_lavastrom') return insel(new Sheet(b));
  const pick = b.rng.weighted(FIGHT[theme] ?? FIGHT.al_aschefeld, (f) => f[1]);
  return pick ? pick[0](new Sheet(b)) : null;
}
export const AL_COMPOSITIONS: readonly string[] = ['al_gassen', 'al_krater', 'al_grate', 'al_gabel', 'al_zwilling', 'al_maeander', 'al_insel', 'al_strasse', 'al_ofenhof', 'al_stufen', 'al_glieder', 'al_giesshalle', 'al_sternfeste', 'al_zwinger', 'al_appellplatz'];
