/**
 * Set dressing: turns a carved plan into a place. Everything is data — a ThemeLook lists clusters (small
 * composed groups of props), vegetation, lamps and hazard rules; the functions here decide where they go:
 *
 *   backdrop   trees / rocks inside the wall mass in two depths; only low things on the south side, so nothing
 *              hides the players from the camera
 *   fringe     dense undergrowth hugging the edges in clumps, the middle stays readable
 *   trail      a worn path from the entrance through the room to every door
 *   landmark   one eye-catcher per room (tag 'landmark')
 *   cover      composed cover groups on the fighting ground, spaced so that lanes stay open
 *   vignettes  little scenes in glades and nooks, plus the discovery of a nook (cache, tablet, cage)
 *   lamps      light along the trail and beside the doors
 *   hazards    at chokepoints, in pools or on open ground — always with a fairness margin
 */
import { Tile, type RoomLayout } from '../api';
import { tileBlocksMove } from '../movement';
import { addHazard, addLight, addProp, type Point } from './grid';
import { Noise } from './noise';
import type { RoomBuilder } from './roomgen';
import { clearOfWalls, hitsAny, isWalkable, paintPatches, pickPoints, type Circle } from './toolkit';
import { propRadius } from './validate';

// ─────────────────────────────────────────────────────────────────────────────
// Data
// ─────────────────────────────────────────────────────────────────────────────

/** Rotation that turns the front of a prop to the camera (south). Wide props then run west–east. */
export const FRONT = Math.PI / 2;

export interface ClusterPart {
  def: string;
  /** Offset from the cluster centre in metres (x east, y south). */
  x: number;
  y: number;
  scale?: number;
  /** Rotation; omitted = random. */
  rot?: number;
  /** Chance that this part is placed (default 1). */
  p?: number;
}
/** A composed group of props that belongs together. */
export interface Cluster {
  parts: readonly ClusterPart[];
  /** Radius reserved around the centre. */
  r: number;
  /** Turn the whole group randomly (default: only mirrored). */
  spin?: boolean;
  /** Ground painted under it. */
  floor?: { tile: number; r: number };
  light?: { color: number; intensity: number; radius: number; z?: number; flicker?: number };
  w?: number;
}

export interface HazardRule {
  def: string;
  count: readonly [number, number];
  radius: readonly [number, number];
  /** Chance that the rule applies to a room (default 1). */
  chance?: number;
  /** Distance kept from spawns, doors and stations on top of the radius (default 2.5). */
  margin?: number;
  /** Where: on the narrow links, in pools (`pools` / sea tiles) or anywhere (default). */
  where?: 'choke' | 'pool' | 'any';
}

/** Ring positions: n copies of a prop on a circle (helper for clusters). */
export function circle(def: string, n: number, radius: number, opts?: { from?: number; arc?: number; scale?: number; face?: boolean; squash?: number; p?: number }): ClusterPart[] {
  const out: ClusterPart[] = [];
  const arc = opts?.arc ?? Math.PI * 2;
  const full = arc >= Math.PI * 2 - 1e-6;
  for (let i = 0; i < n; i++) {
    const a = (opts?.from ?? 0) + (arc * i) / (full ? n : Math.max(1, n - 1));
    out.push({ def, x: Math.cos(a) * radius, y: Math.sin(a) * radius * (opts?.squash ?? 1), scale: opts?.scale, rot: opts?.face ? a : undefined, p: opts?.p });
  }
  return out;
}

// ─────────────────────────────────────────────────────────────────────────────
// Distance fields
// ─────────────────────────────────────────────────────────────────────────────

const CAP = 7;

function spread(l: RoomLayout, f: Uint8Array): void {
  const w = l.w;
  for (let d = 1; d < CAP; d++) {
    for (let y = 0; y < l.h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (f[i] !== 255) continue;
        let near = false;
        for (let oy = -1; oy <= 1 && !near; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            const nx = x + ox;
            const ny = y + oy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= l.h) continue;
            if (f[ny * w + nx] === d - 1) {
              near = true;
              break;
            }
          }
        }
        if (near) f[i] = d;
      }
    }
  }
  for (let i = 0; i < f.length; i++) if (f[i] === 255) f[i] = CAP;
}

/** Walkable cells: distance to the nearest blocked cell (1 = at the edge); blocked cells: 0. */
export function edgeField(l: RoomLayout): Uint8Array {
  const f = new Uint8Array(l.w * l.h);
  for (let i = 0; i < f.length; i++) f[i] = tileBlocksMove(l.tiles[i], false) ? 0 : 255;
  spread(l, f);
  return f;
}
/** Blocked cells: distance to the nearest walkable cell (1 = the visible rim); walkable cells: 0. */
export function depthField(l: RoomLayout): Uint8Array {
  const f = new Uint8Array(l.w * l.h);
  for (let i = 0; i < f.length; i++) f[i] = tileBlocksMove(l.tiles[i], false) ? 255 : 0;
  spread(l, f);
  return f;
}

// ─────────────────────────────────────────────────────────────────────────────
// Backdrop, fringe, ground
// ─────────────────────────────────────────────────────────────────────────────

/** Distance to walkable ground north of a cell (what stands here is between that ground and the camera), or 99. */
function groundBehind(l: RoomLayout, x: number, y: number): number {
  for (let k = 1; k <= 9; k++) for (let ox = -1; ox <= 1; ox++) if (isWalkable(l, x + ox, y - k)) return k;
  return 99;
}

export interface BackdropSpec {
  /** Tall things (tree line, columns). */
  tall: readonly string[];
  /** Low things for the south side and in front of the tall ones. */
  low: readonly string[];
  /** Chance per rim cell (default 0.42). */
  chance?: number;
  scale?: readonly [number, number];
}

export function backdrop(b: RoomBuilder, spec: BackdropSpec): number {
  const { l, rng } = b;
  const depth = depthField(l);
  const chance = spec.chance ?? 0.42;
  const sc = spec.scale ?? [0.95, 1.35];
  const taken: Circle[] = [];
  let n = 0;
  for (let y = 1; y < l.h - 1; y++) {
    for (let x = 1; x < l.w - 1; x++) {
      const i = y * l.w + x;
      if (l.tiles[i] !== Tile.Wall || b.protect[i]) continue;
      const d = depth[i];
      if (d < 2 || d > 5) continue;
      const behind = groundBehind(l, x, y);
      const hides = behind <= 9;
      if (hides && behind > 4) continue; // open strip, so that the south edge does not end in a hedge
      const list = hides || d === 2 ? (hides ? spec.low : rng.chance(0.3) ? spec.low : spec.tall) : spec.tall;
      if (list.length === 0 || !rng.chance(d === 2 ? chance : chance * 0.55)) continue;
      const def = rng.pick(list);
      let scale = rng.range(sc[0], sc[1]) * (d > 2 && !hides ? 1.25 : 1);
      // the trunk stays inside the wall mass: walkable ground begins (d - 0.5) m away
      const r = propRadius(def);
      if (d === 2 && r >= 1 && list === spec.tall) continue; // giants stand further back, their crowns reach far
      const room = d - 0.8;
      if (r * scale > room) scale = room / r;
      const px = x + 0.5 + rng.range(-0.25, 0.25);
      const py = y + 0.5 + rng.range(-0.25, 0.25);
      if (hitsAny(taken, px, py, hides ? 0.45 : 0.75)) continue;
      taken.push({ x: px, y: py, r: hides ? 0.45 : 0.75 });
      addProp(l, def, px, py, { rot: rng.range(0, Math.PI * 2), scale, variant: rng.int(0, 255) });
      n++;
    }
  }
  return n;
}

export interface FringeSpec {
  /** Soft decoration (radius 0). */
  soft: readonly string[];
  /** Solid pieces leaning against the edge (rocks, logs). */
  solid?: readonly string[];
  /** 1 = lush, 0.3 = barren. */
  density?: number;
  max?: number;
}

/** Undergrowth in clumps along the edges; thins out within 3 m so that the fighting ground stays readable. */
export function fringe(b: RoomBuilder, edge: Uint8Array, spec: FringeSpec): number {
  const { l, rng } = b;
  const noise = new Noise((l.seed ^ 0x2545f491) | 0);
  const density = spec.density ?? 1;
  const max = spec.max ?? 90;
  const keep: number[] = [];
  for (let i = 0; i < edge.length; i++) if (b.mask[i] && edge[i] >= 1 && edge[i] <= 3) keep.push(i);
  rng.shuffle(keep);
  let n = 0;
  const solids: Circle[] = [];
  for (const i of keep) {
    if (n >= max) break;
    const x = i % l.w;
    const y = (i / l.w) | 0;
    const t = l.tiles[i];
    if (t === Tile.Lava || t === Tile.Bridge || t === Tile.Cracked) continue;
    const clump = noise.fbm(x * 0.24, y * 0.24);
    const base = edge[i] === 1 ? 0.62 : edge[i] === 2 ? 0.24 : 0.07;
    if (rng.next() > base * density * (1 + clump * 1.1)) continue;
    const px = x + rng.range(0.15, 0.85);
    const py = y + rng.range(0.15, 0.85);
    if (nearStation(b, px, py, 1.3)) continue;
    // solid pieces only where there is room to walk past them
    if (spec.solid && spec.solid.length > 0 && edge[i] === 1 && rng.chance(0.16) && roomy(l, edge, x, y)) {
      const def = rng.pick(spec.solid);
      const scale = rng.range(0.8, 1.25);
      const r = propRadius(def) * scale;
      if (!hitsAny(b.keepOut, px, py, r + 0.4) && !hitsAny(solids, px, py, r + 1.6)) {
        addProp(l, def, px, py, { rot: rng.range(0, Math.PI * 2), scale, variant: rng.int(0, 255) });
        solids.push({ x: px, y: py, r });
        b.keepOut.push({ x: px, y: py, r: r + 0.9 });
        n++;
        continue;
      }
    }
    if (spec.soft.length === 0) continue;
    addProp(l, rng.pick(spec.soft), px, py, { rot: rng.range(0, Math.PI * 2), scale: rng.range(0.8, 1.35), variant: rng.int(0, 255) });
    n++;
  }
  return n;
}

function roomy(l: RoomLayout, edge: Uint8Array, x: number, y: number): boolean {
  for (let oy = -3; oy <= 3; oy++) {
    for (let ox = -3; ox <= 3; ox++) {
      const nx = x + ox;
      const ny = y + oy;
      if (nx < 0 || ny < 0 || nx >= l.w || ny >= l.h) continue;
      if (edge[ny * l.w + nx] >= 4) return true;
    }
  }
  return false;
}

function nearStation(b: RoomBuilder, x: number, y: number, r: number): boolean {
  for (const it of b.meta.interactables) if ((it.x - x) * (it.x - x) + (it.y - y) * (it.y - y) < r * r) return true;
  for (const e of b.meta.exits) if ((e.x - x) * (e.x - x) + (e.y - y) * (e.y - y) < 1.7 * 1.7) return true;
  return false;
}

/** Organic patches of alternate ground (moss, ash, snow) from a noise field; `cover` 0..1. */
export function groundPatches(b: RoomBuilder, cover: number, tile: number = Tile.FloorAlt): void {
  const { l } = b;
  const noise = new Noise((l.seed ^ 0x1b873593) | 0);
  const limit = 0.62 - cover * 0.9;
  for (let y = 1; y < l.h - 1; y++) {
    for (let x = 1; x < l.w - 1; x++) {
      const i = y * l.w + x;
      if (l.tiles[i] === Tile.Floor && b.mask[i] && noise.fbm(x * 0.17, y * 0.17) > limit) l.tiles[i] = tile;
    }
  }
}

/** Shortest comfortable path (keeps away from edges), as cell indices from `a` to `b`. Empty if unreachable. */
export function comfortablePath(b: RoomBuilder, edge: Uint8Array, from: Point, to: Point): number[] {
  const { l } = b;
  const w = l.w;
  const n = w * l.h;
  const dist = new Int32Array(n).fill(0x7fffffff);
  const prev = new Int32Array(n).fill(-1);
  const buckets: number[][] = [];
  const start = Math.floor(from.y) * w + Math.floor(from.x);
  const goal = Math.floor(to.y) * w + Math.floor(to.x);
  const push = (i: number, d: number): void => {
    (buckets[d] ?? (buckets[d] = [])).push(i);
  };
  dist[start] = 0;
  push(start, 0);
  for (let d = 0; d < buckets.length; d++) {
    const q = buckets[d];
    if (!q) continue;
    for (const c of q) {
      if (dist[c] !== d) continue;
      if (c === goal) {
        const out: number[] = [];
        for (let k = goal; k >= 0; k = prev[k]) out.push(k);
        return out.reverse();
      }
      const x = c % w;
      const y = (c / w) | 0;
      for (let k = 0; k < 8; k++) {
        const ox = k < 3 ? -1 : k < 5 ? 0 : 1;
        const oy = k < 3 ? k - 1 : k < 5 ? (k === 3 ? -1 : 1) : k - 6;
        const nx = x + ox;
        const ny = y + oy;
        if (nx < 1 || ny < 1 || nx >= w - 1 || ny >= l.h - 1) continue;
        const m = ny * w + nx;
        if (!b.mask[m]) continue;
        if (ox !== 0 && oy !== 0 && (!b.mask[y * w + nx] || !b.mask[ny * w + x])) continue;
        const e = edge[m];
        const step = (ox !== 0 && oy !== 0 ? 14 : 10) + (e <= 1 ? 26 : e === 2 ? 9 : 0) + (l.tiles[m] === Tile.Lava || l.tiles[m] === Tile.Water ? 14 : 0);
        const nd = d + step;
        if (nd < dist[m]) {
          dist[m] = nd;
          prev[m] = c;
          push(m, nd);
        }
      }
    }
  }
  return [];
}

/** Paint a worn path along the cells. */
export function paintTrail(b: RoomBuilder, path: readonly number[], tile: number = Tile.FloorAlt, width = 1.1): void {
  const { l } = b;
  const noise = new Noise((l.seed ^ 0x71cf9e3d) | 0);
  for (let k = 0; k < path.length; k++) {
    const x = (path[k] % l.w) + 0.5 + noise.at(k * 0.23, 3) * 0.7;
    const y = ((path[k] / l.w) | 0) + 0.5 + noise.at(k * 0.23, 90) * 0.7;
    const r = width + noise.at(k * 0.31, 50) * 0.45;
    for (let cy = Math.floor(y - r); cy <= Math.floor(y + r); cy++) {
      for (let cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++) {
        const dx = cx + 0.5 - x;
        const dy = cy + 0.5 - y;
        if (dx * dx + dy * dy > r * r || cx < 1 || cy < 1 || cx >= l.w - 1 || cy >= l.h - 1) continue;
        const i = cy * l.w + cx;
        if (l.tiles[i] === Tile.Floor && noise.fbm(cx * 0.5, cy * 0.5) > -0.5) l.tiles[i] = tile;
      }
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Clusters
// ─────────────────────────────────────────────────────────────────────────────

export interface PlaceClusterOpts {
  /** Parts may stand in keep-out circles (stations reserve their surroundings themselves). */
  loose?: boolean;
  /** Keep the authored orientation. */
  fixed?: boolean;
}

/** Place a cluster around a point; solid parts that do not fit are left out. Returns the number of placed parts. */
export function placeCluster(b: RoomBuilder, c: Cluster, x: number, y: number, o?: PlaceClusterOpts): number {
  const { l, rng } = b;
  const flip = !o?.fixed && rng.chance(0.5) ? -1 : 1;
  const turn = c.spin && !o?.fixed ? rng.range(0, Math.PI * 2) : 0;
  const cs = Math.cos(turn);
  const sn = Math.sin(turn);
  if (c.floor) {
    for (let cy = Math.floor(y - c.floor.r); cy <= Math.floor(y + c.floor.r); cy++) {
      for (let cx = Math.floor(x - c.floor.r); cx <= Math.floor(x + c.floor.r); cx++) {
        if (cx < 1 || cy < 1 || cx >= l.w - 1 || cy >= l.h - 1) continue;
        const dx = cx + 0.5 - x;
        const dy = cy + 0.5 - y;
        const i = cy * l.w + cx;
        if (dx * dx + dy * dy <= c.floor.r * c.floor.r && (l.tiles[i] === Tile.Floor || l.tiles[i] === Tile.FloorAlt)) l.tiles[i] = c.floor.tile;
      }
    }
  }
  let n = 0;
  const own: Circle[] = [];
  for (const p of c.parts) {
    if (p.p !== undefined && !rng.chance(p.p)) continue;
    const lx = p.x * flip;
    const px = x + lx * cs - p.y * sn;
    const py = y + lx * sn + p.y * cs;
    const scale = p.scale ?? 1;
    const r = propRadius(p.def) * scale;
    const cx = Math.floor(px);
    const cy = Math.floor(py);
    if (cx < 1 || cy < 1 || cx >= l.w - 1 || cy >= l.h - 1) continue;
    if (r > 0) {
      // solid parts either stand on open ground (with room to pass) or lean into rock / water
      if (isWalkable(l, cx, cy) && !o?.loose && hitsAny(b.keepOut, px, py, r + 0.25)) continue;
      if (o?.loose && nearStation(b, px, py, r + 1.1)) continue;
    } else if (!isWalkable(l, cx, cy)) continue;
    const rot = p.rot !== undefined ? (flip < 0 ? Math.PI - p.rot : p.rot) + turn : rng.range(0, Math.PI * 2);
    addProp(l, p.def, px, py, { rot, scale, variant: rng.int(0, 255) });
    if (r > 0) own.push({ x: px, y: py, r: r + 1.15 });
    n++;
  }
  for (const k of own) b.keepOut.push(k);
  if (n > 0 && c.light) addLight(l, x, y, c.light.color, c.light.intensity, c.light.radius, c.light.z ?? 1.6, c.light.flicker);
  return n;
}

export function pickCluster(b: RoomBuilder, list: readonly Cluster[]): Cluster | null {
  return b.rng.weighted(list, (c) => c.w ?? 1) ?? null;
}

/** Cover groups on open ground: spaced ≥ 6 m, never on spawns, doors, stations. */
export function placeCover(b: RoomBuilder, edge: Uint8Array, list: readonly Cluster[], perArea = 95, max = 9): number {
  if (list.length === 0) return 0;
  const { l, rng } = b;
  const want = Math.min(max, Math.round(b.area / perArea));
  let placed = 0;
  const pts = pickPoints(l, rng, want * 2, { keepOut: b.keepOut, spacing: 6, clearance: 2.4, mask: b.mask, reserve: false, tries: 30 });
  for (const p of pts) {
    if (placed >= want) break;
    const c = pickCluster(b, list);
    if (!c || edge[Math.floor(p.y) * l.w + Math.floor(p.x)] < 3 || hitsAny(b.keepOut, p.x, p.y, c.r)) continue;
    if (placeCluster(b, c, p.x, p.y) > 0) placed++;
  }
  return placed;
}

// ─────────────────────────────────────────────────────────────────────────────
// Lamps and hazards
// ─────────────────────────────────────────────────────────────────────────────

/** Lamps beside the trail every `every` metres and one next to each door. */
export function placeLamps(b: RoomBuilder, paths: readonly (readonly number[])[], def: string | undefined, color: number, every = 8, max = 8): number {
  const { l, rng } = b;
  const r = def ? propRadius(def) : 0;
  let n = 0;
  const lamps: Circle[] = [];
  const tryAt = (x: number, y: number): boolean => {
    if (!isWalkable(l, Math.floor(x), Math.floor(y)) || hitsAny(lamps, x, y, every * 0.35)) return false;
    if (r > 0 && (!clearOfWalls(l, x, y, r + 0.05) || hitsAny(b.fair, x, y, r - 0.9))) return false;
    if (nearStation(b, x, y, 1.6)) return false;
    if (def) addProp(l, def, x, y, { rot: rng.range(0, Math.PI * 2), variant: rng.int(0, 255) });
    addLight(l, x, y, color, 0.95, 6.5, 1.7, 0.12);
    lamps.push({ x, y, r: every * 0.35 });
    if (r > 0) b.keepOut.push({ x, y, r: r + 1.1 });
    n++;
    return true;
  };
  for (const path of paths) {
    let side = rng.chance(0.5) ? 1 : -1;
    for (let k = Math.floor(every * 0.6); k < path.length - 2 && n < max; k += Math.round(every)) {
      const x = (path[k] % l.w) + 0.5;
      const y = ((path[k] / l.w) | 0) + 0.5;
      const q = path[Math.min(path.length - 1, k + 2)];
      const dx = (q % l.w) + 0.5 - x;
      const dy = ((q / l.w) | 0) + 0.5 - y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (!tryAt(x - (dy / d) * 2 * side, y + (dx / d) * 2 * side)) tryAt(x + (dy / d) * 2 * side, y - (dx / d) * 2 * side);
      side = -side;
    }
  }
  return n;
}

/** Small glowing things (mushrooms, crystals) with their own light, mostly near the edges. */
export function placeGlow(b: RoomBuilder, edge: Uint8Array, def: string | undefined, color: number, count: number): void {
  const { l, rng } = b;
  let n = 0;
  for (let t = 0; t < count * 20 && n < count; t++) {
    const x = rng.range(2, l.w - 2);
    const y = rng.range(2, l.h - 2);
    const i = Math.floor(y) * l.w + Math.floor(x);
    if (!b.mask[i] || edge[i] < 1 || edge[i] > 2 || nearStation(b, x, y, 1.5)) continue;
    let far = true;
    for (const li of l.lights) if ((li.x - x) * (li.x - x) + (li.y - y) * (li.y - y) < 20) far = false;
    if (!far) continue;
    if (def) for (let k = 0; k < 3; k++) {
      const px = x + (k === 0 ? 0 : rng.range(-0.8, 0.8));
      const py = y + (k === 0 ? 0 : rng.range(-0.8, 0.8));
      if (isWalkable(l, Math.floor(px), Math.floor(py))) addProp(l, def, px, py, { rot: rng.range(0, Math.PI * 2), scale: k === 0 ? 1.4 : rng.range(0.7, 1), variant: rng.int(0, 255) });
    }
    addLight(l, x, y, color, 0.75, 4.8, 0.6, 0.15);
    n++;
  }
}

export function applyHazards(b: RoomBuilder, rules: readonly HazardRule[], pools: readonly Circle[]): void {
  const { l, rng } = b;
  for (const h of rules) {
    if (h.chance !== undefined && !rng.chance(h.chance)) continue;
    const margin = h.margin ?? 2.5;
    const count = rng.int(h.count[0], h.count[1]);
    const chokes: Point[] = [];
    if (h.where === 'choke' && b.plan) for (const k of b.plan.links) if (k.width <= 4.5) chokes.push({ x: (k.a.x + k.b.x) / 2, y: (k.a.y + k.b.y) / 2 });
    rng.shuffle(chokes);
    for (let n = 0; n < count; n++) {
      const r = rng.range(h.radius[0], h.radius[1]);
      const fair: Circle[] = b.fair.map((c) => ({ x: c.x, y: c.y, r: c.r + margin + r }));
      for (const z of l.hazards) fair.push({ x: z.x, y: z.y, r: z.r + r + 0.6 });
      let p: Point | null = null;
      while (!p && chokes.length > 0) {
        const c = chokes.pop() as Point;
        if (isWalkable(l, Math.floor(c.x), Math.floor(c.y)) && b.mask[Math.floor(c.y) * l.w + Math.floor(c.x)] && !hitsAny(fair, c.x, c.y, 0)) p = c;
      }
      if (!p && h.where === 'pool') {
        for (const c of pools) if (!hitsAny(fair, c.x, c.y, 0) && isWalkable(l, Math.floor(c.x), Math.floor(c.y))) p = c;
        if (!p) break;
      }
      if (!p) p = pickPoints(l, rng, 1, { keepOut: fair, clearance: 0.5, tiles: [Tile.Floor, Tile.FloorAlt, Tile.Water, Tile.Sand, Tile.Ice], mask: b.mask, reserve: false, tries: 24 })[0] ?? null;
      if (!p) continue;
      addHazard(l, h.def, 'circle', p.x, p.y, r, { phase: rng.range(0, 4) });
    }
  }
}

/** Pools of a special ground tile (water, ice, sand, lava); returns their circles. */
export function placePools(b: RoomBuilder, tile: number, count: number, size: readonly [number, number]): Circle[] {
  const { l, rng } = b;
  const out: Circle[] = [];
  for (let n = 0; n < count; n++) {
    const r = rng.range(size[0], size[1]);
    const keep: Circle[] = b.fair.map((c) => ({ x: c.x, y: c.y, r: c.r + r + 0.8 }));
    for (const o of out) keep.push({ x: o.x, y: o.y, r: o.r + r });
    const p = pickPoints(l, rng, 1, { keepOut: keep, clearance: 0.6, mask: b.mask, reserve: false, tries: 24 })[0];
    if (!p) continue;
    const noise = new Noise((l.seed + n * 977) | 0);
    for (let y = Math.floor(p.y - r - 1); y <= p.y + r + 1; y++) {
      for (let x = Math.floor(p.x - r - 1.5); x <= p.x + r + 1.5; x++) {
        if (x < 1 || y < 1 || x >= l.w - 1 || y >= l.h - 1) continue;
        const i = y * l.w + x;
        if (l.tiles[i] !== Tile.Floor && l.tiles[i] !== Tile.FloorAlt) continue;
        const dx = (x + 0.5 - p.x) / 1.25;
        const dy = y + 0.5 - p.y;
        if (Math.sqrt(dx * dx + dy * dy) < r * 0.86 + noise.fbm(x * 0.35, y * 0.35) * 0.9) l.tiles[i] = tile;
      }
    }
    out.push({ x: p.x, y: p.y, r });
  }
  return out;
}

export { paintPatches };
