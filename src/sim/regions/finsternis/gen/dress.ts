/** Placement passes of the region: fixtures, rows of people, lanterns, house fronts, banners, smashable things, small lights. */
import { Tile } from '../../../api';
import { addHazard, addLight, addProp, setTag, type Point } from '../../../world/grid';
import type { RoomBuilder } from '../../../world/roomgen';
import { hitsAny, isWalkable, type Circle } from '../../../world/toolkit';
import { cellOf, keyPoints, propRadius, reach, walkMask } from '../../../world/validate';
import type { Board, Row } from './board';
import { FRONT } from './board';

export const GOLD = 0xd9b36a;
export const CRIMSON = 0xc2263a;
const CITIZEN = 'fi_hollow_citizen';
const SPACING = 1.1;

/** Clear of everything people have to use: stations, doors, spawn points. */
function nearUse(b: RoomBuilder, x: number, y: number, r: number): boolean {
  for (const it of b.meta.interactables) if (Math.hypot(it.x - x, it.y - y) < r + 1.1) return true;
  for (const e of b.meta.exits) if (Math.hypot(e.x - x, e.y - y) < r + 1.8) return true;
  for (const s of b.l.spawns) if (Math.hypot(s.x - x, s.y - y) < r + 1.2) return true;
  return false;
}

/** Props that belong to the drawing: placed where it says, dropped if they block something. */
export function placeFixtures(b: RoomBuilder, board: Board): number {
  const { l, rng } = b;
  const own: Circle[] = [];
  let n = 0;
  for (const f of board.c.fixtures) {
    const scale = f.scale ?? 1;
    const r = propRadius(f.def) * scale;
    const { x, y } = f;
    if (x < 1.5 || y < 1 || x > l.w - 1.5 || y > l.h - 1.5 || b.protect[cellOf(l, f)]) continue;
    const t = l.tiles[cellOf(l, f)];
    // the palace gate stands in the wall behind the doors
    if (f.def !== 'fi_gate_palace' && (t === Tile.Wall || t === Tile.Pit)) continue;
    if (r > 0 && (nearUse(b, x, y, r) || hitsAny(own, x, y, r + 0.1))) continue;
    addProp(l, f.def, x, y, { rot: f.rot ?? rng.range(0, 6.28), scale, variant: rng.int(0, 255) });
    n++;
    if (r <= 0) continue;
    own.push({ x, y, r });
    b.keepOut.push({ x, y, r: r + 0.9 });
  }
  return n;
}
/** Exactly one bread stall per street room, and the one who still stands behind it. */
export function breadStall(b: RoomBuilder, p: Point): boolean {
  const { l } = b;
  for (const [ox, oy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2], [3, 1], [-3, 1]]) {
    const x = p.x + ox;
    const y = p.y + oy;
    if (!isWalkable(l, Math.floor(x), Math.floor(y)) || hitsAny(b.keepOut, x, y, 0.5) || nearUse(b, x, y, 1)) continue;
    addProp(l, 'fi_bread_stall', x, y, { rot: FRONT, variant: b.rng.int(0, 255) });
    if (isWalkable(l, Math.floor(x), Math.floor(y - 1.2))) addProp(l, CITIZEN, x, y - 1.2, { rot: FRONT, variant: b.rng.int(0, 255) });
    b.keepOut.push({ x, y, r: 1.8 });
    return true;
  }
  return false;
}

// ── the rows ─────────────────────────────────────────────────────────────────
interface Line {
  x: number;
  y: number;
  dir: number;
  half: number;
  slots: Point[];
}
/** The longest part of the drawn row that stands on firm, free ground, at most `max` people. */
function lineOf(b: RoomBuilder, r: Row, max: number): Line | null {
  const { l } = b;
  const dir = Math.atan2(r.y1 - r.y0, r.x1 - r.x0);
  const n = Math.floor(Math.hypot(r.x1 - r.x0, r.y1 - r.y0) / SPACING);
  const at = (k: number): Point => ({ x: r.x1 - Math.cos(dir) * SPACING * (k + 0.5), y: r.y1 - Math.sin(dir) * SPACING * (k + 0.5) });
  let from = -1;
  let len = 0;
  let best = -1;
  let bl = 0;
  for (let k = 0; k <= n; k++) {
    const p = at(k);
    const cell = k < n ? l.tiles[cellOf(l, p)] : Tile.Wall;
    const good = k < n && (cell === Tile.Floor || cell === Tile.FloorAlt || cell === Tile.Bridge) && !nearUse(b, p.x, p.y, 0.6) && len < max;
    if (good) {
      if (from < 0) from = k;
      len++;
      if (len > bl) {
        bl = len;
        best = from;
      }
    } else {
      from = -1;
      len = 0;
    }
  }
  // nobody waits on top of the players: the circle validate.ts keeps free
  for (; bl >= 5; bl--) {
    const half = (bl * SPACING) / 2;
    const mid = best + bl / 2;
    const x = r.x1 - Math.cos(dir) * SPACING * mid;
    const y = r.y1 - Math.sin(dir) * SPACING * mid;
    let ok = true;
    for (const s of l.spawns) if (Math.hypot(s.x - x, s.y - y) < half + 1.3) ok = false;
    if (!ok) continue;
    const slots: Point[] = [];
    for (let k = 0; k < bl; k++) slots.push(at(best + k));
    return { x, y, dir, half, slots };
  }
  return null;
}
function passable(b: RoomBuilder): boolean {
  const { l, meta } = b;
  const mask = reach(l, walkMask(l), l.spawns[0]);
  for (const p of keyPoints(l, meta)) if (p.early && !mask[cellOf(l, p)]) return false;
  return true;
}
/** Walking distance of every cell to the nearest door (−1: none). */
export function doorField(l: RoomBuilder['l'], doors: readonly Point[]): Int32Array {
  const mask = walkMask(l, undefined, true);
  const d = new Int32Array(mask.length).fill(-1);
  const q: number[] = [];
  for (const e of doors) {
    const c = cellOf(l, e);
    d[c] = 0;
    q.push(c);
  }
  for (let k = 0; k < q.length; k++) {
    for (const o of [-1, 1, -l.w, l.w]) {
      const c = q[k] + o;
      if (c < 0 || c >= d.length || d[c] >= 0 || !mask[c]) continue;
      d[c] = d[q[k]] + 1;
      q.push(c);
    }
  }
  return d;
}
function closest(l: RoomBuilder['l'], d: Int32Array, x: number, y: number): number {
  let best = 1e6;
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      const v = d[(Math.floor(y) + oy) * l.w + Math.floor(x) + ox];
      if (v >= 0 && v < best) best = v;
    }
  }
  return best;
}
/** Let up to `count` rows wait in the room. The people stand there as props; the hazard script takes them over. */
export function placeRows(b: RoomBuilder, board: Board, count: number, max = 12): number {
  const { l, rng } = b;
  let n = 0;
  const way = doorField(l, b.meta.exits);
  for (const drawn of board.n.rows) {
    if (n >= count) break;
    const line = lineOf(b, drawn, max);
    // the head of the row is the end from which it is not as far to a door
    if (line && closest(l, way, line.slots[line.slots.length - 1].x, line.slots[line.slots.length - 1].y) < closest(l, way, line.slots[0].x, line.slots[0].y)) {
      line.dir += Math.PI;
      line.slots.reverse();
    }
    if (!line) continue;
    const before = l.props.length;
    for (const p of line.slots) addProp(l, CITIZEN, p.x, p.y, { rot: line.dir, scale: 1, variant: rng.int(0, 255) });
    if (!passable(b)) {
      l.props.length = before;
      continue;
    }
    for (const p of line.slots) b.keepOut.push({ x: p.x, y: p.y, r: 1.5 });
    addHazard(l, 'hz_hollow_queue', 'rect', line.x, line.y, line.half, { h: 0.5, dir: line.dir, rot: line.dir });
    n++;
  }
  return n;
}
/**
 * After the repair pass: a row that had to make way anywhere is gone altogether, and since cover and lanterns came
 * later than the rows, everybody looks once more which end is nearer to a door.
 */
export function checkRows(b: RoomBuilder): void {
  const { l } = b;
  const all = l.props;
  l.props = all.filter((p) => p.def !== CITIZEN);
  const way = doorField(l, b.meta.exits);
  l.props = all;
  for (let i = l.hazards.length - 1; i >= 0; i--) {
    const h = l.hazards[i];
    if (h.def !== 'hz_hollow_queue') continue;
    const dir = h.dir ?? 0;
    const n = Math.floor((h.r * 2) / SPACING + 1e-6);
    const mine: number[] = [];
    for (let k = 0; k < l.props.length; k++) {
      const p = l.props[k];
      if (p.def !== CITIZEN) continue;
      const dx = p.x - h.x;
      const dy = p.y - h.y;
      if (Math.abs(dx * Math.cos(dir) + dy * Math.sin(dir)) <= h.r && Math.abs(dy * Math.cos(dir) - dx * Math.sin(dir)) < 0.4) mine.push(k);
    }
    if (mine.length >= n) {
      const o = h.r - SPACING / 2;
      const cx = Math.cos(dir) * o;
      const cy = Math.sin(dir) * o;
      if (closest(l, way, h.x + cx, h.y + cy) > closest(l, way, h.x - cx, h.y - cy)) {
        h.dir = h.rot = dir + Math.PI;
        for (const k of mine) l.props[k].rot = h.dir;
      }
      continue;
    }
    for (let k = mine.length - 1; k >= 0; k--) l.props.splice(mine[k], 1);
    l.hazards.splice(i, 1);
  }
}

// ── lanterns ─────────────────────────────────────────────────────────────────
function freeSpot(b: RoomBuilder, dry: Uint8Array, x: number, y: number, far: number): Point | null {
  const { l } = b;
  let best: Point | null = null;
  let bd = far * far;
  for (let cy = Math.floor(y - far); cy <= y + far; cy++) {
    for (let cx = Math.floor(x - far); cx <= x + far; cx++) {
      const px = cx + 0.5;
      const py = cy + 0.5;
      const d = (px - x) * (px - x) + (py - y) * (py - y);
      if (d >= bd || !isWalkable(l, cx, cy) || !dry[cy * l.w + cx]) continue;
      const t = l.tiles[cy * l.w + cx];
      if (t === Tile.Bridge || t === Tile.Cracked || t === Tile.Water || nearUse(b, px, py, 0.7) || hitsAny(b.keepOut, px, py, -0.2)) continue;
      // elbow room: somebody has to stand beside it
      let free = 0;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) free += dry[(cy + oy) * l.w + cx + ox];
      if (free < 6) continue;
      bd = d;
      best = { x: px, y: py };
    }
  }
  return best;
}
/**
 * Lantern posts are tags (`lantern1` …): the sim makes them interactables. `cover` > 0: every walkable cell gets one
 * within that distance.
 */
export function placeLanterns(b: RoomBuilder, board: Board, max: number, cover: number): number {
  const { l } = b;
  const at: Point[] = [];
  const dry = reach(l, walkMask(l), l.spawns[0]);
  const put = (x: number, y: number, far: number): boolean => {
    const p = freeSpot(b, dry, x, y, far);
    if (!p || at.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 4)) return false;
    at.push(p);
    setTag(l, `lantern${at.length}`, p.x, p.y);
    addLight(l, p.x, p.y, GOLD, 1.4, 6, 2.2, 0.1);
    b.keepOut.push({ x: p.x, y: p.y, r: 1.9 });
    return true;
  };
  for (const p of board.n.lanterns) if (at.length < max) put(p.x, p.y, 3);
  if (cover <= 0) return at.length;
  const blind = new Uint8Array(l.tiles.length);
  while (at.length < 16) {
    let far = cover;
    let c = -1;
    for (let i = 0; i < l.tiles.length; i++) {
      if (!b.mask[i] || blind[i]) continue;
      const x = (i % l.w) + 0.5;
      const y = ((i / l.w) | 0) + 0.5;
      let d = Infinity;
      for (const p of at) d = Math.min(d, Math.hypot(p.x - x, p.y - y));
      if (d > far) {
        far = d;
        c = i;
      }
    }
    if (c < 0) break;
    // not on top of the farthest cell but a few steps towards the middle, where more people profit
    const x = (c % l.w) + 0.5;
    const y = ((c / l.w) | 0) + 0.5;
    const k = Math.min(1, 6 / Math.max(1, Math.hypot(b.cx - x, b.cy - y)));
    if (!put(x + (b.cx - x) * k, y + (b.cy - y) * k, 5) && !put(x, y, 6)) blind[c] = 1;
  }
  return at.length;
}

/** Nothing solid crowds a lantern: somebody has to stand beside it for a second and a half. */
export function clearLanterns(b: RoomBuilder): void {
  const { l } = b;
  for (let i = 1; i <= 16; i++) {
    const p = l.tags[`lantern${i}`];
    if (!p) continue;
    for (let k = l.props.length - 1; k >= 0; k--) {
      const q = l.props[k];
      const r = propRadius(q.def) * q.scale;
      if (r > 0 && q.def !== CITIZEN && Math.hypot(q.x - p.x, q.y - p.y) < r + 1.95) l.props.splice(k, 1);
    }
  }
}

// ── fronts and small things ──────────────────────────────────────────────────
/** House fronts in the walls of the blocks, looking at the street. */
export function houseFronts(b: RoomBuilder, count: number, scale: number): number {
  const { l, rng } = b;
  const r = propRadius('fi_house_front') * scale;
  const R = Math.ceil(r);
  const taken: Circle[] = [];
  const spots: { x: number; y: number; rot: number; w: number }[] = [];
  for (let y = 3; y < l.h - 3; y++) {
    for (let x = 3; x < l.w - 3; x++) {
      for (const [dx, dy, rot, w] of [[0, 1, FRONT, 3], [1, 0, 0, 1], [-1, 0, Math.PI, 1]] as const) {
        const cx = x + 0.5 - dx * (r - 0.4);
        const cy = y + 0.5 - dy * (r - 0.4);
        if (!isWalkable(l, x + dx, y + dy)) continue;
        let solid = true;
        for (let oy = -R; oy <= R && solid; oy++) {
          for (let ox = -R; ox <= R && solid; ox++) {
            const qx = Math.floor(cx) + ox;
            const qy = Math.floor(cy) + oy;
            if (Math.hypot(qx + 0.5 - cx, qy + 0.5 - cy) > r - 0.1) continue;
            if (qx < 0 || qy < 0 || qx >= l.w || qy >= l.h) continue;
            solid = l.tiles[qy * l.w + qx] === Tile.Wall && !b.protect[qy * l.w + qx];
          }
        }
        if (solid) spots.push({ x: cx, y: cy, rot, w: w * rng.range(0.6, 1) });
      }
    }
  }
  spots.sort((p, q) => q.w - p.w);
  for (const p of spots) {
    if (taken.length >= count) break;
    if (hitsAny(taken, p.x, p.y, r + 0.4) || nearUse(b, p.x, p.y, r)) continue;
    addProp(l, 'fi_house_front', p.x, p.y, { rot: p.rot, scale, variant: rng.int(0, 255) });
    taken.push({ x: p.x, y: p.y, r });
  }
  return taken.length;
}
/** Banners of the black sun on north walls. */
export function banners(b: RoomBuilder, count: number): void {
  const { l, rng } = b;
  const taken: Circle[] = [];
  for (let t = 0; t < count * 30 && taken.length < count; t++) {
    const x = rng.int(3, l.w - 4);
    const y = rng.int(2, l.h - 5);
    if (!isWalkable(l, x, y) || l.tiles[(y - 1) * l.w + x] !== Tile.Wall || hitsAny(taken, x, y, 4) || nearUse(b, x + 0.5, y, 0.4)) continue;
    addProp(l, 'fi_banner_black_sun', x + 0.5, y + 0.15, { rot: FRONT, variant: rng.int(0, 255) });
    taken.push({ x, y, r: 0.5 });
  }
}
/** Single props of a kind on free ground, `near` a wall or a pit. */
export function strew(b: RoomBuilder, edge: Uint8Array, defs: readonly string[], count: number, gap: number, near: readonly [number, number] = [1, 3]): number {
  const { l, rng } = b;
  const mine: Circle[] = [];
  for (let t = 0; t < count * 60 && mine.length < count; t++) {
    const x = rng.range(2.5, l.w - 2.5);
    const y = rng.range(2.5, l.h - 2.5);
    const i = Math.floor(y) * l.w + Math.floor(x);
    const def = defs[mine.length % defs.length];
    const r = propRadius(def);
    const tile = l.tiles[i];
    if (!b.mask[i] || edge[i] < near[0] || edge[i] > near[1] || tile === Tile.Bridge || tile === Tile.Cracked || tile === Tile.Water) continue;
    if (hitsAny(b.keepOut, x, y, r) || hitsAny(mine, x, y, gap) || nearUse(b, x, y, r)) continue;
    addProp(l, def, x, y, { rot: rng.range(0, 6.28), scale: rng.range(0.9, 1.12), variant: rng.int(0, 255) });
    mine.push({ x, y, r });
    b.keepOut.push({ x, y, r: r + 0.9 });
  }
  return mine.length;
}
/** Groups of household things in corners. */
export function smashables(b: RoomBuilder, edge: Uint8Array, defs: readonly string[], groups: number): number {
  const { l, rng } = b;
  let placed = 0;
  for (let t = 0; t < groups * 60 && placed < groups; t++) {
    const x = rng.range(2, l.w - 2);
    const y = rng.range(2, l.h - 2);
    const i = Math.floor(y) * l.w + Math.floor(x);
    if (!b.mask[i] || edge[i] < 1 || edge[i] > 2 || l.tiles[i] === Tile.Bridge || hitsAny(b.keepOut, x, y, 0.4)) continue;
    const n = rng.int(2, 4);
    for (let k = 0; k < n; k++) {
      const px = x + (k === 0 ? 0 : rng.range(-1.1, 1.1));
      const py = y + (k === 0 ? 0 : rng.range(-0.9, 0.9));
      const j = Math.floor(py) * l.w + Math.floor(px);
      if (!isWalkable(l, Math.floor(px), Math.floor(py)) || l.tiles[j] === Tile.Bridge) continue;
      addProp(l, rng.pick(defs), px, py, { rot: rng.range(0, 6.28), scale: rng.range(0.9, 1.15), variant: rng.int(0, 255) });
    }
    b.keepOut.push({ x, y, r: 2.2 });
    placed++;
  }
  return placed;
}
/** Braziers glow dark red, candles pale gold. */
export function smallLights(b: RoomBuilder, max: number): void {
  const { l } = b;
  const at: Circle[] = [];
  for (const def of ['fi_ritual_brazier', 'fi_candle_field']) {
    for (const p of l.props) {
      if (at.length >= max) return;
      if (p.def !== def || hitsAny(at, p.x, p.y, 3)) continue;
      if (def === 'fi_ritual_brazier') addLight(l, p.x, p.y, CRIMSON, 0.8, 4, 1.1, 0.15);
      else addLight(l, p.x, p.y, GOLD, 0.4, 2, 0.4, 0.2);
      at.push({ x: p.x, y: p.y, r: 0.5 });
    }
  }
}
