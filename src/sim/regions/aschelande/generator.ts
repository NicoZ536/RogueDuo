/**
 * Room generator 'gen_aschelande': five looks on the shared pipeline (world/regiongen.ts) with the region's own
 * compositions (./plans.ts), solid dressing per composition (here), calm rooms (./calm.ts) and hazards.
 * The theme follows the stage of the story: ash field and lava stream → forges and chain smithy → pyre fort.
 */
import { DB } from '../../../data/registry';
import { Tile } from '../../api';
import { registerSpawnRule } from '../../expedition/encounter';
import { circle, placeCluster, type Cluster } from '../../world/dressing';
import type { Point } from '../../world/grid';
import { makeRegionGen, type ThemeLook } from '../../world/regiongen';
import { registerRoomGen, type RoomBuilder, type RoomRequest } from '../../world/roomgen';
import type { StageStyle } from '../../world/staging';
import { clearOfWalls, hitsAny, isWalkable, pickPoints } from '../../world/toolkit';
import { cellOf, keyPoints, propRadius, reach, safeGround, walkMask } from '../../world/validate';
import { dressCalm } from './calm';
import * as kit from './kit';
import { F, addHazard, addLight, addProp, rank, roomFor } from './kit';
import { planRoom } from './plans';
import { EMBER, dist2 } from './util';

const FIELD_STYLE: StageStyle = { light: 0xffb070, accent: EMBER, pillar: 'al_basalt_column_broken', statue: 'al_tally_stone', lantern: 'al_ember_brazier', clutter: ['urn', 'crate'], decor: ['al_sword_hilt', 'al_ash_dune', 'bones'] };
const FORGE_STYLE: StageStyle = { ...FIELD_STYLE, pillar: 'al_ember_brazier', statue: 'al_anvil', decor: ['al_sword_hilt', 'bones', 'al_ash_dune'] };

/** Weather of the open-air themes: ash 50 %, ember rain 20 %, heat haze 15 %, smoke wall 15 %. */
const OUTSIDE = [...Array<string>(10).fill('ash_fall'), ...Array<string>(4).fill('ember_rain'), ...Array<string>(3).fill('heat_haze'), ...Array<string>(3).fill('smoke_wall')];
const INSIDE = ['heat_haze', 'ash_fall'];

// ── solid pieces per composition ─────────────────────────────────────────────

/**
 * The eye-catcher of the room at (x, y) or on the best open ground: placed before everything else, so that ranks,
 * furnaces and cover arrange themselves around it. Sets the tag 'landmark'.
 */
function landmark(b: RoomBuilder, list: readonly Cluster[], x?: number, y?: number): Point | null {
  const c = b.rng.weighted(list, (k) => k.w ?? 1);
  if (!c) return null;
  const wet = kit.lavaCircles(b.l, 1.4);
  let at: Point | null = x !== undefined && y !== undefined && roomFor(b, x, y, c.r * 0.6, 0.6) && !hitsAny(wet, x, y, c.r * 0.7) ? { x, y } : null;
  for (const k of [1, 0.75, 0.5, 0.3]) {
    if (at) break;
    const near = x !== undefined && y !== undefined ? { x: x - 9, y: y - 7, w: 18, h: 14 } : undefined;
    at = pickPoints(b.l, b.rng, 1, { keepOut: b.keepOut.concat(wet).map((o) => ({ x: o.x, y: o.y, r: o.r + c.r * k })), clearance: 1.2 + c.r * k, mask: b.mask, reserve: false, tries: 140, area: k > 0.4 ? near : undefined })[0] ?? null;
  }
  if (!at) return null;
  placeCluster(b, c, at.x, at.y);
  b.l.tags.landmark = { x: at.x, y: at.y };
  b.keepOut.push({ x: at.x, y: at.y, r: c.r * 0.8 });
  return at;
}

/** Ranks of swords in formation: parallel lanes, turned by a few degrees, breaches staggered left and right. */
function lanes(b: RoomBuilder): void {
  const { rng, l } = b;
  const heart = b.plan?.areas.find((a) => a.role === 'heart') ?? { x: b.cx, y: b.cy };
  const tilt = rng.range(0.06, 0.32) * (rng.chance(0.5) ? 1 : -1);
  const pitch = rng.range(5, 5.8);
  // the landmark breaks one of the lanes
  landmark(b, [kit.WRECK, kit.COUNTING_PLACE, kit.PYRE], heart.x + rng.range(-7, 7), heart.y + rng.range(-3, 3));
  const nx = -Math.sin(tilt);
  const ny = Math.cos(tilt);
  const count = Math.max(3, Math.min(6, Math.floor((l.h - 9) / pitch) + 1));
  let side = rng.chance(0.5) ? 1 : -1;
  for (let k = 0; k < count; k++) {
    const o = (k - (count - 1) / 2) * pitch;
    const at = side * rng.range(4, 9);
    // one breach per rank, a second one opposite in the long ones
    const gaps: [number, number][] = [[at - 2.3, at + 2.3]];
    if (rng.chance(0.6)) gaps.push([-at * 1.5 - 1.8, -at * 1.5 + 1.8]);
    rank(b, heart.x + nx * o, heart.y + ny * o, tilt, l.w * 0.36, gaps);
    side = -side;
  }
}

/** Ranks in arcs around a smouldering crater, all blades facing its middle. */
function crater(b: RoomBuilder): void {
  const { rng, l } = b;
  const c = b.plan?.areas.find((a) => a.role === 'heart');
  if (!c) return;
  const r = rng.range(2.3, 2.9);
  for (let y = Math.floor(c.y - r - 1); y <= c.y + r + 1; y++) {
    for (let x = Math.floor(c.x - r - 1); x <= c.x + r + 1; x++) {
      const i = y * l.w + x;
      const d = Math.hypot(x + 0.5 - c.x, (y + 0.5 - c.y) * 1.1) + rng.range(-0.25, 0.25);
      if (!isWalkable(l, x, y) || hitsAny(b.fair, x + 0.5, y + 0.5, 0.6)) continue;
      if (d < r - 0.6) l.tiles[i] = Tile.Lava;
      else if (d < r + 0.4) l.tiles[i] = Tile.Cracked;
      else if (d < r + 1.6 && l.tiles[i] === Tile.Floor) l.tiles[i] = Tile.FloorAlt;
    }
  }
  b.refreshMask();
  b.keepOut.push({ x: c.x, y: c.y, r: r + 1.4 });
  b.fair.push({ x: c.x, y: c.y, r: r + 1 });
  b.l.tags.landmark = { x: c.x, y: c.y };
  addLight(l, c.x, c.y, 0xff6a3c, 1.6, 11, 0.8, 0.25);
  const from = rng.range(0, Math.PI);
  for (const [rad, parts, squash] of [
    [r + 3.6, 3, 0.86],
    [r + 7.4, 4, 0.8],
  ] as const) {
    for (let k = 0; k < parts; k++) {
      const a0 = from + rad + (k / parts) * Math.PI * 2;
      const span = (Math.PI * 2) / parts - 5.2 / rad;
      const n = Math.max(2, Math.floor((span * rad) / 1.8));
      const at: Point[] = [];
      for (let q = 0; q <= n; q++) {
        const a = a0 + (span * q) / n;
        const p = { x: c.x + Math.cos(a) * rad, y: c.y + Math.sin(a) * rad * squash };
        if (roomFor(b, p.x, p.y, 0.9, 1.5)) at.push(p);
      }
      if (at.length < 2) continue;
      for (const p of at) {
        addProp(l, 'al_sword_row', p.x, p.y, { rot: Math.atan2(p.y - c.y, p.x - c.x), variant: rng.int(0, 255) });
        b.keepOut.push({ x: p.x, y: p.y, r: 1.7 });
      }
    }
  }
}

/** Short ranks as buffers between the ridges. */
function buffers(b: RoomBuilder): void {
  const { rng, l } = b;
  landmark(b, [kit.WRECK, kit.COUNTING_PLACE, kit.OBELISK]);
  const pts = pickPoints(l, rng, 7, { keepOut: b.keepOut, spacing: 7, clearance: 3, mask: b.mask, reserve: false, tries: 40 });
  for (const p of pts) rank(b, p.x, p.y, rng.pick([0.2, -0.2, 0.1, -0.35]), 2.9, []);
}

/** Basalt at the bridge heads: cover where the crossings are fought over. */
function bridgeheads(b: RoomBuilder): void {
  const l = b.l;
  landmark(b, [kit.OBELISK, kit.OBELISK, kit.WRECK]);
  for (const g of kit.bridgeGroups(l)) {
    let x = 0;
    let y = 0;
    for (const c of g) {
      x += (c % l.w) + 0.5;
      y += ((c / l.w) | 0) + 0.5;
    }
    x /= g.length;
    y /= g.length;
    for (const [dx, dy] of [[3.6, -4.6], [-3.6, 4.6]] as const) {
      const f = b.rng.chance(0.5) ? 1 : -1;
      if (roomFor(b, x + dx * f, y + dy, 1.6, 0.8)) placeCluster(b, kit.BASALT, x + dx * f, y + dy);
    }
  }
}

/** Furnaces in the walls behind a floor strip: fronts to the hall, light, a gutter of lava with grates before them. */
function furnaces(b: RoomBuilder, max: number, gutters: boolean): void {
  const { l, rng } = b;
  if (gutters) {
    const h = b.plan?.areas.find((a) => a.role === 'heart');
    landmark(b, [kit.GREAT_FORGE], h?.x, h?.y);
  }
  const spots: Point[] = [];
  const cand: Point[] = [];
  for (let y = 4; y < l.h - 8; y++) {
    for (let x = 4; x < l.w - 4; x++) {
      // floor cell with solid rock above it, straight for five cells
      let ok = true;
      for (let k = -2; k <= 2 && ok; k++) if (!b.mask[y * l.w + x + k] || l.tiles[(y - 1) * l.w + x + k] !== Tile.Wall || l.tiles[(y - 2) * l.w + x + k] !== Tile.Wall || !b.mask[(y + 3) * l.w + x + k]) ok = false;
      if (ok && !hitsAny(b.keepOut, x + 0.5, y + 0.5, 1.2)) cand.push({ x: x + 0.5, y });
    }
  }
  rng.shuffle(cand);
  for (const p of cand) {
    if (spots.length >= max) break;
    if (spots.some((q) => dist2(q.x, q.y, p.x, p.y) < 64)) continue;
    spots.push(p);
    // it stands in the wall, only the hatch reaches into the hall
    addProp(l, 'al_forge_furnace', p.x, p.y - 1.1, { rot: F, variant: rng.int(0, 255) });
    addLight(l, p.x, p.y + 0.9, EMBER, 1.5, 8.5, 1.3, 0.3);
    b.keepOut.push({ x: p.x, y: p.y, r: 1.5 });
    if (gutters) {
      const len = rng.int(4, 6);
      const s = rng.chance(0.5) ? 1 : -1;
      for (let k = 2; k < 2 + len; k++) {
        const x = Math.floor(p.x + s * k);
        const i = Math.floor(p.y) * l.w + x;
        if (!b.mask[i] || l.tiles[i - l.w] !== Tile.Wall || !isWalkable(l, x, Math.floor(p.y) + 2) || hitsAny(b.fair, x + 0.5, p.y + 0.5, 0.8)) break;
        l.tiles[i] = Tile.Lava;
      }
    }
    // a trough within reach: smash it and the fire goes out
    const tx = p.x + (rng.chance(0.5) ? 3.2 : -3.2);
    if (rng.chance(0.65) && roomFor(b, tx, p.y + 1.5, 1, 0.3)) {
      addProp(l, 'al_cooling_trough', tx, p.y + 1.5, { rot: 0, variant: rng.int(0, 255) });
      b.keepOut.push({ x: tx, y: p.y + 1.5, r: 2.1 });
    }
  }
  b.refreshMask();
}

/** Anvils in a row along the axis of the main halls: waist-high cover with even gaps. */
function anvilRows(b: RoomBuilder): void {
  for (const a of b.plan?.areas ?? []) {
    if (a.role !== 'heart' || a.rx < 6) continue;
    const n = Math.floor((a.rx * 1.5) / 3.6);
    const oy = b.rng.range(-0.6, 0.8);
    for (let i = 0; i < n; i++) {
      const x = a.x + (i - (n - 1) / 2) * 3.6;
      if (!roomFor(b, x, a.y + oy, 0.6, 1.4)) continue;
      addProp(b.l, 'al_anvil', x, a.y + oy, { rot: F, variant: b.rng.int(0, 255) });
      b.keepOut.push({ x, y: a.y + oy, r: 1.7 });
    }
  }
}

/** A mould in every casting pit, a crane gantry (decoration) over the middle one, a pouring gutter. */
function moulds(b: RoomBuilder): void {
  const l = b.l;
  const pits = (b.plan?.masses ?? []).filter((m) => m.tile === Tile.Pit);
  for (const m of pits) {
    addProp(l, 'al_chain_mold', m.x, m.y, { rot: F, scale: 0.72, variant: b.rng.int(0, 255) });
    addLight(l, m.x, m.y + 3.6, EMBER, 1.1, 8, 1, 0.2);
    b.keepOut.push({ x: m.x, y: m.y, r: 4.6 });
    if (m.landmark) l.tags.landmark = { x: m.x, y: m.y };
    for (let k = 0; k < 3; k++) {
      const a = b.rng.range(0, 6.28);
      addProp(l, 'al_ash_dune', m.x + Math.cos(a) * 5, m.y + Math.sin(a) * 4.7, { rot: a, variant: k });
    }
  }
}

/**
 * Gutters running out from the central pyre (straight or diagonal), each with a grate to cross; they end three metres
 * before the walls. Between them barricades and braziers: four light islands around the fire.
 */
function pyreGutters(b: RoomBuilder): void {
  const l = b.l;
  const at = b.plan?.court;
  const lm = landmark(b, [kit.PYRE], at?.x, at?.y);
  if (!at || !lm) return;
  const diagonal = b.rng.chance(0.4);
  for (let q = 0; q < 4; q++) {
    const a = (q * Math.PI) / 2 + (diagonal ? Math.PI / 4 : 0);
    const cx = Math.cos(a);
    const cy = Math.sin(a);
    // distance to the edge of the court along the ray
    const reach = Math.min(Math.abs(cx) > 0.1 ? at.rx / Math.abs(cx) : 99, Math.abs(cy) > 0.1 ? at.ry / Math.abs(cy) : 99, 13) - 3;
    const grate = b.rng.range(4.6, Math.max(4.8, reach - 1.2));
    for (let d = 3; d <= reach; d += 0.4) {
      if (Math.abs(d - grate) < 1.1) continue;
      const x = Math.floor(lm.x + cx * d);
      const y = Math.floor(lm.y + cy * d);
      const i = y * l.w + x;
      if (!isWalkable(l, x, y) || !b.mask[i] || hitsAny(b.fair, x + 0.5, y + 0.5, 1) || !clearOfWalls(l, x + 0.5, y + 0.5, 1.6)) continue;
      l.tiles[i] = Tile.Lava;
    }
    const m = a + Math.PI / 4;
    const r = Math.min(7, Math.min(at.rx, at.ry) * 0.86);
    const px = lm.x + Math.cos(m) * r * 1.15;
    const py = lm.y + Math.sin(m) * r * 0.9;
    if (roomFor(b, px, py, 1.4, 1)) placeCluster(b, q % 2 === 0 ? kit.BARRICADE : kit.SWORDS, px, py);
    const bx = lm.x + Math.cos(m) * 3.9;
    const by = lm.y + Math.sin(m) * 3.7;
    if (!roomFor(b, bx, by, 0.6, 0.6)) continue;
    addProp(l, 'al_ember_brazier', bx, by, { variant: q });
    addLight(l, bx, by, EMBER, 0.9, 6, 1.5, 0.2);
    b.keepOut.push({ x: bx, y: by, r: 1.6 });
  }
  b.refreshMask();
}

/** Embrasures: 2 × 2 niches in the walls for the slingers (tags niche1 …, read by the spawn rule below). */
function embrasures(b: RoomBuilder, max: number): void {
  const { l, rng } = b;
  const cand: { x: number; y: number; cells: number[] }[] = [];
  for (let y = 5; y < l.h - 9; y++) {
    for (let x = 4; x < l.w - 5; x++) {
      const i = y * l.w + x;
      if (!b.mask[i] || !b.mask[i + 1]) continue;
      // two floor cells with four rows of rock above
      let solid = true;
      for (let k = 1; k <= 3 && solid; k++) for (let o = -1; o <= 2; o++) if (l.tiles[i - k * l.w + o] !== Tile.Wall || b.protect[i - k * l.w + o]) solid = false;
      if (!solid || hitsAny(b.keepOut, x + 1, y, 1.2)) continue;
      cand.push({ x: x + 1, y: y - 1, cells: [i - l.w, i - l.w + 1, i - 2 * l.w, i - 2 * l.w + 1] });
    }
  }
  rng.shuffle(cand);
  const made: Point[] = [];
  for (const c of cand) {
    if (made.length >= max) break;
    if (dist2(c.x, c.y, l.spawns[0].x, l.spawns[0].y) < 81 || made.some((m) => dist2(m.x, m.y, c.x, c.y) < 49)) continue;
    for (const i of c.cells) l.tiles[i] = Tile.FloorAlt;
    made.push({ x: c.x, y: c.y });
    b.meta.anchors[`niche${made.length}`] = { x: c.x, y: c.y };
    b.keepOut.push({ x: c.x, y: c.y + 0.4, r: 1.4 });
    addProp(l, 'al_war_banner', c.x - 1.6, c.y + 1.2, { rot: F });
    addLight(l, c.x, c.y, EMBER, 0.7, 5, 1.8, 0.2);
  }
  b.refreshMask();
}

/** Hollow men in formation along the walls, never in the way: three metres of open floor stay in front of them. */
function ranksAtWalls(b: RoomBuilder, max: number): void {
  const { l, rng } = b;
  let n = 0;
  for (let t = 0; t < 160 && n < max; t++) {
    const x = rng.range(4, l.w - 4);
    const y = rng.range(6, l.h - 9);
    if (!roomFor(b, x, y, 1.5, 0.2) || clearOfWalls(l, x, y, 2.6)) continue;
    if (!isWalkable(l, Math.floor(x), Math.floor(y + 3.4)) && !isWalkable(l, Math.floor(x), Math.floor(y - 3.4))) continue;
    addProp(l, 'al_hollow_rank', x, y, { rot: F, variant: rng.int(0, 255) });
    b.keepOut.push({ x, y, r: 3 });
    n++;
  }
}

/** Slag heaps: at least two in every fight, five metres apart (the callers wake Aschlinge from them). */
function heaps(b: RoomBuilder, lo: number, hi: number): void {
  const { l, rng } = b;
  const want = rng.int(lo, hi);
  let pts = pickPoints(l, rng, want, { keepOut: b.keepOut.concat([{ x: l.spawns[0].x, y: l.spawns[0].y, r: 7 }]), spacing: 5.5, clearance: 1.7, mask: b.mask, reserve: false, tries: 50 });
  if (pts.length < 2) pts = pts.concat(pickPoints(l, rng, 2 - pts.length, { keepOut: b.fair.concat(pts.map((p) => ({ x: p.x, y: p.y, r: 5 }))), spacing: 5, clearance: 1.1, mask: b.mask, reserve: false, tries: 80 }));
  for (const p of pts) {
    addProp(l, 'al_slag_heap', p.x, p.y, { rot: rng.range(0, 6.28), variant: rng.int(0, 255) });
    b.keepOut.push({ x: p.x, y: p.y, r: 2.2 });
  }
}

/** Challenge island: the causeway in the south and three bridges, one per direction. */
function islandCrossings(b: RoomBuilder): void {
  const l = b.l;
  const isle = b.plan?.areas.find((a) => a.late);
  if (!isle) return;
  const cx = Math.floor(isle.x);
  const cy = Math.floor(isle.y);
  const span = (dx: number, dy: number, width: number, tile: number): void => {
    const half = (width - 1) / 2;
    for (let d = 2; d < 26; d++) {
      let lava = false;
      for (let o = -half; o <= half; o++) {
        const x = cx + dx * d + (dy !== 0 ? o : 0);
        const y = cy + dy * d + (dx !== 0 ? o : 0);
        if (x < 2 || y < 2 || x >= l.w - 2 || y >= l.h - 2) return;
        if (l.tiles[y * l.w + x] !== Tile.Lava) continue;
        l.tiles[y * l.w + x] = tile;
        lava = true;
      }
      void lava;
    }
  };
  span(0, 1, 5, Tile.FloorAlt);
  span(0, -1, 3, Tile.Bridge);
  span(1, 0, 3, Tile.Bridge);
  span(-1, 0, 3, Tile.Bridge);
  b.refreshMask();
}

/** Puzzle on the lava stream: a long basin between the two plates; its slab holds while both are pressed. */
function basinPuzzle(b: RoomBuilder): void {
  const l = b.l;
  const p1 = b.meta.anchors.plate1;
  const p2 = b.meta.anchors.plate2;
  if (!p1 || !p2) return;
  const cx = (p1.x + p2.x) / 2;
  const y0 = 12.5;
  const y1 = Math.min(l.h - 10.5, l.spawns[0].y - 5);
  const by = Math.floor((y0 + y1) / 2);
  for (let y = Math.floor(y0); y <= y1; y++) {
    const w = 2.1 + b.rng.range(-0.3, 0.5);
    for (let x = Math.floor(cx - w); x <= Math.floor(cx + w); x++) {
      const i = y * l.w + x;
      if (!b.mask[i] || hitsAny(b.fair, x + 0.5, y + 0.5, 0.9)) continue;
      l.tiles[i] = y >= by - 1 && y <= by + 1 ? Tile.Bridge : Tile.Lava;
    }
  }
  for (let i = l.props.length - 1; i >= 0; i--) if (Math.abs(l.props[i].x - cx) < 4 && l.props[i].y > 11 && l.props[i].y < y1 + 1) l.props.splice(i, 1);
  b.keepOut.push({ x: cx, y: by, r: 3 });
  b.refreshMask();
}

function solids(b: RoomBuilder, calm: boolean): void {
  if (calm) {
    dressCalm(b);
    if (b.req.roomType === 'puzzle' && b.meta.variant === 'plates') basinPuzzle(b);
    b.refreshMask();
    return;
  }
  switch (b.plan?.blueprint) {
    case 'al_gassen':
      lanes(b);
      break;
    case 'al_krater':
      crater(b);
      break;
    case 'al_grate':
      buffers(b);
      break;
    case 'al_insel':
      islandCrossings(b);
      landmark(b, [kit.OBELISK]);
      break;
    case 'al_gabel':
    case 'al_zwilling':
    case 'al_maeander':
      bridgeheads(b);
      break;
    case 'al_strasse':
    case 'al_ofenhof':
    case 'al_stufen':
      furnaces(b, 5, true);
      anvilRows(b);
      break;
    case 'al_glieder':
      moulds(b);
      break;
    case 'al_giesshalle':
      moulds(b);
      furnaces(b, 2, false);
      break;
    case 'al_sternfeste':
    case 'al_zwinger':
    case 'al_appellplatz':
      pyreGutters(b);
      embrasures(b, b.rng.int(2, 4));
      ranksAtWalls(b, b.plan?.blueprint === 'al_appellplatz' ? 5 : 3);
      break;
    default:
      break;
  }
  // cover and scenery of the pipeline stay on dry ground
  for (const c of kit.lavaCircles(b.l, 0.9)) b.keepOut.push(c);
  // the elite waits inside a ring of four braziers
  const e = b.meta.anchors.elite;
  if (b.req.roomType === 'elite' && e) {
    for (const p of circle('al_ember_brazier', 4, 3.4, { from: Math.PI / 4 })) if (roomFor(b, e.x + p.x, e.y + p.y, 0.6, 0.6)) {
      addProp(b.l, 'al_ember_brazier', e.x + p.x, e.y + p.y, { variant: 0 });
      b.keepOut.push({ x: e.x + p.x, y: e.y + p.y, r: 1.5 });
    }
    addLight(b.l, e.x, e.y, EMBER, 1.3, 8, 1.6, 0.25);
  }
  heaps(b, 2, b.l.theme === 'al_kettenschmiede' ? 5 : 4);
}

// ── hazards ──────────────────────────────────────────────────────────────────

/** Ember nests on open ground, six metres and more from the entrance; in the forges near a cooling trough. */
function nests(b: RoomBuilder, lo: number, hi: number): void {
  const { l, rng } = b;
  const keep = b.fair.map((c) => ({ x: c.x, y: c.y, r: c.r + 2.4 }));
  keep.push({ x: l.spawns[0].x, y: l.spawns[0].y, r: 8 });
  for (const h of l.hazards) keep.push({ x: h.x, y: h.y, r: 5.5 });
  for (const p of l.props) if (p.def === 'al_powder_keg') keep.push({ x: p.x, y: p.y, r: 3.5 });
  const troughs = l.props.filter((p) => p.def === 'al_cooling_trough');
  const pts = pickPoints(l, rng, rng.int(lo, hi) * 3, { keepOut: keep, spacing: 8, clearance: 1, mask: b.mask, reserve: false, tries: 24 });
  let n = 0;
  const want = Math.max(lo, Math.ceil(pts.length / 3));
  for (const p of pts) {
    if (n >= want) break;
    if (troughs.length > 0 && !troughs.some((t) => dist2(t.x, t.y, p.x, p.y) < 36) && rng.chance(0.75)) continue;
    addHazard(l, 'hz_fire_field', 'circle', p.x, p.y, 1.2, { phase: rng.range(0, 3) });
    addLight(l, p.x, p.y, 0xff6a3c, 0.8, 5, 0.4, 0.3);
    n++;
  }
}
/** Geysers with evenly spread phases, never on crossings; a crust marks the hole. */
function geysers(b: RoomBuilder, lo: number, hi: number): void {
  const { l, rng } = b;
  const want = rng.int(lo, hi) + (b.req.roomType === 'elite' ? 1 : 0);
  if (want <= 0) return;
  const keep = b.fair.map((c) => ({ x: c.x, y: c.y, r: c.r + 3.4 }));
  keep.push({ x: l.spawns[0].x, y: l.spawns[0].y, r: 8.5 });
  for (const h of l.hazards) keep.push({ x: h.x, y: h.y, r: Math.max(h.r, h.h ?? 0) + 3.2 });
  const pts = pickPoints(l, rng, want, { keepOut: keep, spacing: 7, clearance: 1.4, mask: b.mask, reserve: false, tries: 50 });
  const period = DB.hazards.find('hz_geyser')?.params.period ?? 3.5;
  pts.forEach((p, i) => {
    addHazard(l, 'hz_geyser', 'circle', p.x, p.y, 2.2, { phase: (i / pts.length) * period });
    addProp(l, 'al_lava_crust', p.x, p.y, { scale: 1.1, variant: i });
    addLight(l, p.x, p.y, 0xff6a3c, 0.6, 4, 0.3, 0.3);
  });
}

/** Pieces a room is built around: the repair pass may only touch them when nothing smaller can give way. */
const PILLARS: Record<string, number> = { al_chain_mold: 60, al_pyre: 60, al_forge_furnace: 40, al_siege_wreck: 30, al_hollow_rank: 6, al_basalt_column: 3 };
/**
 * Clear the way to every door, find and wall from the entrance, giving up the smallest props first (the shared repair
 * pass only counts cells and would just as soon tear down a casting mould).
 */
function freeWays(b: RoomBuilder): void {
  const l = b.l;
  const n = l.tiles.length;
  const goals = keyPoints(l, b.meta).filter((k) => k.early && !k.name.startsWith('enemy') && !k.name.startsWith('spawn'));
  const start = cellOf(l, l.spawns[0]);
  for (const g of goals) {
    const free = walkMask(l);
    if (reach(l, free, l.spawns[0])[cellOf(l, g)]) continue;
    // price of a cell: the dearest prop that covers it
    const cost = new Float64Array(n);
    for (const p of l.props) {
      const r = propRadius(p.def) * p.scale;
      if (r <= 0) continue;
      const price = PILLARS[p.def] ?? 1;
      for (let y = Math.floor(p.y - r - 1); y <= p.y + r + 1; y++) {
        for (let x = Math.floor(p.x - r - 1); x <= p.x + r + 1; x++) {
          if (x < 0 || y < 0 || x >= l.w || y >= l.h || free[y * l.w + x] || dist2(x + 0.5, y + 0.5, p.x, p.y) > (r + 0.71) * (r + 0.71)) continue;
          cost[y * l.w + x] = Math.max(cost[y * l.w + x], price);
        }
      }
    }
    const dist = new Float64Array(n).fill(Infinity);
    const prev = new Int32Array(n).fill(-1);
    dist[start] = 0;
    // Bellman-Ford over a work list: rooms are small and this runs for the few blocked rooms only
    const queue = [start];
    for (let q = 0; q < queue.length; q++) {
      const c = queue[q];
      for (const o of [-1, 1, -l.w, l.w]) {
        const m = c + o;
        if (m < 0 || m >= n || !safeGround(l.tiles[m])) continue;
        const d = dist[c] + cost[m] + 0.001;
        if (d >= dist[m] - 1e-9) continue;
        dist[m] = d;
        prev[m] = c;
        queue.push(m);
      }
    }
    for (let c = cellOf(l, g); c >= 0; c = prev[c]) {
      if (cost[c] <= 0) continue;
      const x = (c % l.w) + 0.5;
      const y = Math.floor(c / l.w) + 0.5;
      for (let i = l.props.length - 1; i >= 0; i--) {
        const r = propRadius(l.props[i].def) * l.props[i].scale;
        if (r > 0 && dist2(l.props[i].x, l.props[i].y, x, y) < (r + 0.71) * (r + 0.71)) l.props.splice(i, 1);
      }
    }
  }
}
/**
 * Entry points of the enemies must stand free of props (the shared picker only keeps two metres from the centre of
 * large ones, and the repair pass would then clear the prop away — landmarks included). Blocked points are replaced.
 */
function clearEntries(b: RoomBuilder): void {
  const list = b.meta.enemySpawns;
  if (list.length === 0) return;
  const l = b.l;
  const want = list.length;
  const free = reach(l, walkMask(l), l.spawns[0]);
  for (let i = list.length - 1; i >= 0; i--) if (!free[cellOf(l, list[i])]) list.splice(i, 1);
  for (let t = 0; t < 400 && list.length < want; t++) {
    const x = b.rng.range(3, l.w - 3);
    const y = b.rng.range(4, l.h - 6);
    const c = Math.floor(y) * l.w + Math.floor(x);
    if (!free[c] || dist2(x, y, l.spawns[0].x, l.spawns[0].y) < 81 || list.some((p) => dist2(p.x, p.y, x, y) < (t < 200 ? 9 : 3))) continue;
    list.push({ x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5 });
  }
}

interface HazardPlan {
  nests: readonly [number, number];
  geysers: readonly [number, number];
}
function hazards(b: RoomBuilder, calm: boolean, h: HazardPlan): void {
  const l = b.l;
  // scraps of bridge the pipeline laid over casting pits are iron grates here
  if (l.theme !== 'al_lavastrom') for (let i = 0; i < l.tiles.length; i++) if (l.tiles[i] === Tile.Bridge) l.tiles[i] = Tile.FloorAlt;
  b.refreshMask();
  kit.settleBridges(b);
  if (!calm) {
    if (l.theme === 'al_lavastrom') kit.crust(b, 0.3);
    geysers(b, h.geysers[0], h.geysers[1]);
    nests(b, h.nests[0], h.nests[1]);
    if (l.weather === 'ember_rain') addHazard(l, 'hz_ember_rain', 'circle', l.tags.center.x, l.tags.center.y, 0, { phase: b.rng.range(0, 2) });
  }
  freeWays(b);
  clearEntries(b);
  kit.floes(b, 0.12);
  kit.lavaGlow(b, 5);
  kit.lavaRule(l);
}

// ── looks ────────────────────────────────────────────────────────────────────

const BASE = {
  style: FIELD_STYLE,
  weather: OUTSIDE,
  shapes: [['ring', 1]],
  sea: Tile.Lava,
  secretChance: 0.18,
  backdrop: { tall: ['al_basalt_column', 'al_obsidian_spire', 'al_basalt_column', 'al_charred_tree'], low: ['al_basalt_column_broken', 'al_ash_dune', 'al_sword_hilt'], chance: 0.42 },
  fringe: { soft: ['al_ash_dune', 'al_ash_dune', 'al_sword_hilt', 'al_sword_hilt', 'bones'], solid: ['al_basalt_column_broken', 'al_tally_stone'], density: 0.95, max: 85 },
  lamp: 'al_ember_brazier',
  lampColor: EMBER,
  glow: undefined,
  glowColor: EMBER,
  breakables: ['urn', 'crate', 'crate'],
  explosive: { def: 'al_powder_keg', max: 2 },
  hazards: [],
  solids,
} satisfies Partial<ThemeLook>;

const plan = (theme: string) => (b: RoomBuilder, calm: boolean) => planRoom(b, theme, calm);

const aschefeld: ThemeLook = {
  ...BASE,
  id: 'al_aschefeld',
  plan: plan('al_aschefeld'),
  rough: 2.2,
  patches: 0.3,
  cover: [kit.SNAG, kit.OBSIDIAN, { ...kit.SWORDS, w: 1 }],
  landmarks: [],
  vignettes: [kit.ASH_CAMP, kit.TALLY, kit.LAST_STAND, kit.COLD_RANK],
  extra: (b, calm) => hazards(b, calm, { nests: [2, 4], geysers: [0, 1] }),
};
const lavastrom: ThemeLook = {
  ...BASE,
  id: 'al_lavastrom',
  plan: plan('al_lavastrom'),
  rough: 1.8,
  patches: 0.2,
  backdrop: { tall: ['al_basalt_column', 'al_basalt_column', 'al_obsidian_spire'], low: ['al_basalt_column_broken', 'al_ash_dune'], chance: 0.5 },
  fringe: { soft: ['al_ash_dune', 'bones', 'al_sword_hilt', 'al_ash_dune'], solid: ['al_basalt_column_broken'], density: 0.75, max: 70 },
  cover: [kit.BASALT, kit.OBSIDIAN, { ...kit.SNAG, w: 1 }],
  landmarks: [],
  vignettes: [kit.ASH_CAMP, kit.LAST_STAND, kit.TALLY],
  explosive: { def: 'al_powder_keg', max: 1 },
  extra: (b, calm) => hazards(b, calm, { nests: [0, 0], geysers: [2, 4] }),
};
const glutwerke: ThemeLook = {
  ...BASE,
  id: 'al_glutwerke',
  plan: plan('al_glutwerke'),
  style: FORGE_STYLE,
  weather: INSIDE,
  square: true,
  rough: 0.7,
  secretChance: 0.3,
  patches: 0.14,
  backdrop: { tall: ['al_basalt_column', 'al_basalt_column', 'al_chain_link'], low: ['al_basalt_column_broken', 'al_ash_dune'], chance: 0.2 },
  fringe: { soft: ['al_ash_dune', 'bones', 'al_sword_hilt'], solid: ['al_chain_link'], density: 0.7, max: 60 },
  cover: [kit.ANVILS, kit.CHAINS],
  landmarks: [],
  vignettes: [kit.SMITHY, kit.STORE, kit.TALLY],
  explosive: { def: 'al_powder_keg', max: 4 },
  extra: (b, calm) => hazards(b, calm, { nests: [1, 3], geysers: [0, 2] }),
};
const kettenschmiede: ThemeLook = {
  ...BASE,
  id: 'al_kettenschmiede',
  plan: plan('al_kettenschmiede'),
  style: FORGE_STYLE,
  weather: INSIDE,
  square: true,
  rough: 1,
  secretChance: 0.25,
  patches: 0.22,
  backdrop: { tall: ['al_basalt_column', 'al_chain_link'], low: ['al_chain_link', 'al_ash_dune'], chance: 0.2 },
  fringe: { soft: ['al_ash_dune', 'bones', 'al_sword_hilt'], solid: ['al_chain_link'], density: 0.75, max: 60 },
  cover: [kit.CHAINS, { ...kit.ANVILS, w: 1 }],
  landmarks: [],
  vignettes: [kit.SMITHY, kit.STORE, kit.COLD_RANK],
  explosive: { def: 'al_powder_keg', max: 2 },
  extra: (b, calm) => hazards(b, calm, { nests: [1, 2], geysers: [0, 2] }),
};
const scheiterfeste: ThemeLook = {
  ...BASE,
  id: 'al_scheiterfeste',
  plan: plan('al_scheiterfeste'),
  calm: ['cloister', 'grove'],
  rough: 0.9,
  patches: 0.18,
  backdrop: { tall: ['al_basalt_column', 'al_war_banner'], low: ['al_basalt_column_broken', 'al_ash_dune'], chance: 0.3 },
  fringe: { soft: ['al_ash_dune', 'al_sword_hilt', 'bones'], solid: ['al_tally_stone', 'al_basalt_column_broken'], density: 0.8, max: 65 },
  cover: [kit.BARRICADE, kit.SWORDS, { ...kit.BASALT, w: 1 }],
  landmarks: [],
  vignettes: [kit.COLD_RANK, kit.STORE, kit.ASH_CAMP, kit.TALLY],
  doorProp: 'al_war_banner',
  explosive: { def: 'al_powder_keg', max: 3 },
  extra: (b, calm) => hazards(b, calm, { nests: [2, 3], geysers: [0, 1] }),
};
export const AL_THEMES: readonly ThemeLook[] = [aschefeld, lavastrom, glutwerke, kettenschmiede, scheiterfeste];

// ── theme choice ─────────────────────────────────────────────────────────────

const STAGED: Record<string, ThemeLook> = {
  battlefield_ash: aschefeld,
  camp_merchant: aschefeld,
  camp_hidden: lavastrom,
  forge_hall: kettenschmiede,
  parade_ground: scheiterfeste,
  pyre_court: scheiterfeste,
  queue_pyre: scheiterfeste,
  tally_stone: aschefeld,
  tally_stone_lantern: aschefeld,
  forge_altar: glutwerke,
  mail_sack: aschefeld,
};
/** Themes of a stage, early and late in the expedition: [theme, weight at the start, weight at the end]. */
const STAGES: Record<string, readonly (readonly [ThemeLook, number, number])[]> = {
  al_exp1: [
    [aschefeld, 6, 3],
    [lavastrom, 1, 4],
  ],
  al_exp2: [
    [lavastrom, 3, 0.6],
    [glutwerke, 5, 3],
    [kettenschmiede, 0.3, 5],
  ],
  al_exp3: [
    [aschefeld, 4, 1],
    [glutwerke, 2, 1.5],
    [scheiterfeste, 2, 7],
  ],
};
const FREE = AL_THEMES.map((t) => [t, 1, 1] as const);

function pickTheme(req: RoomRequest): ThemeLook {
  const staged = STAGED[req.staging ?? ''];
  if (staged) return staged;
  const list = STAGES[req.expeditionId ?? ''] ?? FREE;
  if (req.roomType === 'challenge' && req.expeditionId !== 'al_exp3') return lavastrom;
  const t = req.layers && req.layers > 1 ? (req.layer ?? 0) / (req.layers - 1) : 0.5;
  // seeded roll that does not touch the room's own random stream
  let h = Math.imul(req.seed ^ 0x5bd1e995, 0x9e3779b1) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  let total = 0;
  for (const [, a, z] of list) total += a + (z - a) * t;
  let r = ((h >>> 8) / 0x1000000) * total;
  for (const [look, a, z] of list) {
    r -= a + (z - a) * t;
    if (r < 0) return look;
  }
  return list[0][0];
}
registerRoomGen('gen_aschelande', makeRegionGen(AL_THEMES, pickTheme));

// ── who comes from where ─────────────────────────────────────────────────────

const NICHES = ['niche1', 'niche2', 'niche3', 'niche4'] as const;
registerSpawnRule('al_funkenschleuderer', {
  // slingers man the embrasures of the fort
  place(w, at) {
    const tags = w.layout.tags;
    let n = 0;
    let pick: Point | null = null;
    for (const k of NICHES) {
      const p = tags[k];
      if (!p) continue;
      let ok = true;
      for (let i = 0; i < 2; i++) {
        const pl = w.players[i];
        if (pl && dist2(pl.actor.x, pl.actor.y, p.x, p.y) < 49) ok = false;
      }
      for (const a of w.actors) if (ok && a.alive && a.enemyDef && dist2(a.x, a.y, p.x, p.y) < 1.5) ok = false;
      if (ok && w.rng.spawn.next() < 1 / ++n) pick = p;
    }
    return pick && w.rng.spawn.next() < 0.75 ? pick : at;
  },
});
registerSpawnRule('al_glutrufer', {
  // without heaps he has nothing to wake
  allowed(w) {
    let n = 0;
    for (const p of w.props) if (p.active && p.def.id === 'al_slag_heap') n++;
    return n >= 2;
  },
  minOthers: 2,
});
registerSpawnRule('al_schlackenschild', { minOthers: 1 });
