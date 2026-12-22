/**
 * Aschelande room features: the solid pieces each composition (./plans.ts) is built around — sword lanes, the crater,
 * bridgeheads, furnaces and gutters, casting pits, pyre courts, embrasures. `solids` is the hook of the region looks.
 */
import { Tile } from '../../api';
import { circle, placeCluster, type Cluster } from '../../world/dressing';
import type { Point } from '../../world/grid';
import type { RoomBuilder } from '../../world/roomgen';
import { clearOfWalls, hitsAny, isWalkable, pickPoints } from '../../world/toolkit';
import { reach } from '../../world/validate';
import { dressCalm } from './calm';
import * as kit from './kit';
import { F, addLight, addProp, rank, roomFor } from './kit';
import { EMBER, dist2 } from './util';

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

export function solids(b: RoomBuilder, calm: boolean): void {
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

