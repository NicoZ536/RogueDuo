/** Prop clusters and placement helpers of the Aschelande generator (looks: ./generator.ts, calm rooms: ./calm.ts). */
import { DB } from '../../../data/registry';
import { Tile, type RoomLayout } from '../../api';
import { FRONT, circle, type Cluster, type ClusterPart } from '../../world/dressing';
import { addHazard, addLight, addProp, type Point } from '../../world/grid';
import type { RoomBuilder } from '../../world/roomgen';
import { clearOfWalls, hitsAny, isWalkable } from '../../world/toolkit';
import { cellOf, propRadius, reach, safeGround, walkMask } from '../../world/validate';
import { EMBER, dist2 } from './util';

type Light = NonNullable<Cluster['light']>;
export const lit = (color: number, intensity = 1, radius = 7, z = 1.6, flicker = 0.15): Light => ({ color, intensity, radius, z, flicker });
export const part = (def: string, x: number, y: number, o: Partial<ClusterPart> = {}): ClusterPart => ({ def, x, y, ...o });
export const F = FRONT;

// ── landmarks ────────────────────────────────────────────────────────────────
export const WRECK: Cluster = {
  r: 4,
  w: 3,
  light: lit(EMBER, 0.8, 7, 1.2),
  parts: [part('al_siege_wreck', 0, 0, { scale: 1.25 }), part('al_war_banner', -2.9, 0.5, { rot: F }), part('al_war_banner', 2.8, -1.2, { rot: F, p: 0.7 }), part('crate', -2.4, 2.1), part('bones', 1.8, 2.6), part('al_sword_hilt', 2.6, 1.4), part('al_sword_hilt', 3.1, 2.2), part('al_ash_dune', -0.6, 2.7), part('al_ash_dune', 0.9, -2.8)],
};
export const PYRE: Cluster = {
  r: 3.4,
  w: 3,
  light: lit(EMBER, 1.7, 11, 1.8, 0.3),
  floor: { tile: Tile.FloorAlt, r: 2.8 },
  parts: [part('al_pyre', 0, 0, { scale: 1.35 }), ...circle('al_sword_hilt', 10, 2.7, { p: 0.85 }), part('al_war_banner', -3.1, -1.2, { rot: F }), part('al_war_banner', 3.1, -1.2, { rot: F })],
};
export const OBELISK: Cluster = {
  r: 3.2,
  w: 2,
  light: lit(EMBER, 1.1, 8, 1),
  parts: [part('al_obsidian_spire', 0, 0, { scale: 1.8 }), part('al_obsidian_spire', 1.6, 0.8, { scale: 0.9 }), part('al_obsidian_spire', -1.5, 0.5, { scale: 0.7 }), part('al_lava_crust', -0.6, 1.8), part('al_lava_crust', 1.2, 2.1), part('al_ash_dune', 2.4, -0.8), part('bones', -2, 1.8, { p: 0.6 })],
};
export const COUNTING_PLACE: Cluster = {
  r: 3.6,
  w: 2,
  light: lit(0xffb070, 1.1, 8, 1.6),
  floor: { tile: Tile.FloorAlt, r: 3 },
  parts: [part('al_tally_stone', 0, 0, { scale: 1.8, rot: F }), part('al_tally_stone', -2.2, -0.9, { rot: F }), part('al_tally_stone', 2.2, -0.9, { rot: F }), ...circle('al_sword_hilt', 9, 2.9, { from: 0.2, arc: Math.PI * 0.95 }), part('al_ember_brazier', -3, 0.6), part('al_ember_brazier', 3, 0.6)],
};
export const GREAT_FORGE: Cluster = {
  r: 3.4,
  w: 3,
  light: lit(EMBER, 1.6, 10, 1.6, 0.3),
  floor: { tile: Tile.FloorAlt, r: 3 },
  parts: [part('al_forge_furnace', 0, -0.6, { rot: F, scale: 1.15 }), part('al_anvil', -2.6, 1), part('al_anvil', 2.6, 1), part('al_ember_brazier', -2.9, -1.2), part('al_ember_brazier', 2.9, -1.2), part('al_chain_link', 0.4, 2.5, { scale: 0.7, p: 0.6 })],
};

// ── cover ────────────────────────────────────────────────────────────────────
export const SWORDS: Cluster = { r: 2.4, w: 3, parts: [part('al_sword_row', -0.95, 0, { rot: F }), part('al_sword_row', 0.95, 0.1, { rot: F }), part('al_sword_hilt', -0.6, 1.1), part('al_sword_hilt', 1, 1.3), part('al_ash_dune', 0.1, -1.3)] };
export const BASALT: Cluster = { r: 2.2, w: 3, spin: true, parts: [part('al_basalt_column', 0, 0), part('al_basalt_column', 1.5, 0.5, { scale: 0.85 }), part('al_basalt_column_broken', -1.4, 0.7, { scale: 0.9 }), part('al_basalt_column_broken', 0.4, -1.4, { scale: 0.75, p: 0.6 }), part('al_ash_dune', 0.3, 1.5)] };
export const OBSIDIAN: Cluster = { r: 1.9, w: 2, spin: true, light: lit(EMBER, 0.6, 4, 0.6), parts: [part('al_obsidian_spire', 0, 0, { scale: 1.2 }), part('al_obsidian_spire', 1.3, 0.6, { scale: 0.7 }), part('al_lava_crust', -0.8, 0.9)] };
export const SNAG: Cluster = { r: 1.7, w: 2, parts: [part('al_charred_tree', 0, 0, { scale: 1.15 }), part('al_ash_dune', 0.7, 0.8), part('bones', -0.8, 0.7, { p: 0.5 }), part('al_sword_hilt', 1.1, -0.4, { p: 0.6 })] };
export const CHAINS: Cluster = { r: 2.2, w: 4, spin: true, parts: [part('al_chain_link', 0, 0, { rot: 0.4 }), part('al_chain_link', 2, 0.6, { rot: 1.8, scale: 0.85, p: 0.6 }), part('bones', -1.6, 0.6, { p: 0.3 })] };
export const ANVILS: Cluster = { r: 2.2, w: 3, parts: [part('al_anvil', -1.3, 0), part('al_anvil', 1.3, 0.1), part('crate', 0, -1.1, { p: 0.5 }), part('urn', 2.1, 0.9, { p: 0.5 })] };
export const BARRICADE: Cluster = { r: 2.4, w: 3, parts: [part('al_siege_wreck', 0, 0, { scale: 0.6 }), part('crate', 1.8, 0.4), part('crate', -1.7, 0.6, { p: 0.7 }), part('banner', -1.2, -1.2, { rot: F, p: 0.6 })] };

// ── vignettes ────────────────────────────────────────────────────────────────
export const ASH_CAMP: Cluster = { r: 2.6, light: lit(0xff9a4a, 1.1, 7, 0.8, 0.3), parts: [part('campfire', 0, 0.4), part('tent', -2, -1.2, { rot: 0.6 }), part('crate', 1.6, -1.2), part('urn', 2.2, -0.5), part('al_war_banner', 2.4, -1.6, { rot: F }), part('bones', 1, 1.2)] };
export const TALLY: Cluster = { r: 2.3, light: lit(EMBER, 0.8, 6), parts: [part('al_tally_stone', -1.5, -1.3, { rot: F }), part('al_tally_stone', 0, -1.6, { rot: F }), part('al_tally_stone', 1.5, -1.3, { rot: F }), part('al_ember_brazier', 2.4, -0.4), part('bones', -0.8, 0.2), part('al_sword_hilt', 0.7, 0.4)] };
export const LAST_STAND: Cluster = { r: 2.4, parts: [...circle('al_sword_hilt', 8, 1.9), part('al_war_banner', 0, -0.4, { rot: F, scale: 1.2 }), part('bones', -0.7, 0.5), part('bones', 0.8, 0.7), part('al_ash_dune', 0, 1.3)] };
export const SMITHY: Cluster = { r: 2.8, light: lit(EMBER, 1.3, 8, 1.4, 0.25), parts: [part('al_forge_furnace', 0, -1.9, { rot: F, scale: 0.85 }), part('al_anvil', -1.7, 0.2), part('al_cooling_trough', 2, -0.3, { scale: 0.9 }), part('urn', -2.2, -1.2), part('crate', 1.1, 1.2, { p: 0.6 })] };
export const COLD_RANK: Cluster = { r: 2.6, parts: [part('al_hollow_rank', 0, -1), part('al_tally_stone', -2.2, 0.2, { rot: F }), part('al_ash_dune', 1.4, 0.8), part('al_war_banner', 2.2, -1.2, { rot: F })] };
export const STORE: Cluster = { r: 2.1, parts: [part('crate', -1.1, -1), part('crate', 0, -1.3), part('crate', -0.6, -0.1, { p: 0.6 }), part('urn', 1.1, -0.9), part('urn', 1.6, -0.2), part('al_chain_link', 1.2, 1.1, { scale: 0.6, p: 0.5 })] };

/** Circles over the lava cells (every second one), to keep scenery on dry ground. */
export function lavaCircles(l: RoomLayout, r: number): { x: number; y: number; r: number }[] {
  const out: { x: number; y: number; r: number }[] = [];
  for (let y = 1; y < l.h - 1; y++) for (let x = 1 + (y & 1); x < l.w - 1; x += 2) if (l.tiles[y * l.w + x] === Tile.Lava) out.push({ x: x + 0.5, y: y + 0.5, r });
  return out;
}

// ── placement ────────────────────────────────────────────────────────────────

/** Is there room for a solid piece of radius `r` at the point (open ground, off stations and earlier pieces)? */
export function roomFor(b: RoomBuilder, x: number, y: number, r: number, wall = 0.4): boolean {
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  return isWalkable(b.l, cx, cy) && b.l.tiles[cy * b.l.w + cx] !== Tile.Lava && b.l.tiles[cy * b.l.w + cx] !== Tile.Bridge && b.mask[cy * b.l.w + cx] === 1 && clearOfWalls(b.l, x, y, r + wall) && !hitsAny(b.keepOut, x, y, r + 0.2);
}

/** Length of one sword row prop along its line. */
const ROW_STEP = 1.8;
/**
 * A rank of sword hilts through (x, y) along `dir`, `half` metres to both sides, with openings [from, to] measured
 * from the centre. It ends 2.4 m before walls, so a rank never closes a room. Returns the rows placed.
 */
export function rank(b: RoomBuilder, x: number, y: number, dir: number, half: number, gaps: readonly (readonly [number, number])[]): number {
  const cx = Math.cos(dir);
  const cy = Math.sin(dir);
  const r = propRadius('al_sword_row');
  const at: Point[] = [];
  let n = 0;
  const flush = (): void => {
    // single rows look lost: at least two in a piece
    if (at.length >= 2) {
      for (const p of at) {
        addProp(b.l, 'al_sword_row', p.x, p.y, { rot: dir + F, variant: b.rng.int(0, 255) });
        if (b.rng.chance(0.35)) addProp(b.l, 'al_sword_hilt', p.x - cy * b.rng.range(0.9, 1.6), p.y + cx * b.rng.range(0.9, 1.6), { rot: b.rng.range(0, 6.28), variant: b.rng.int(0, 255) });
      }
      const e = at[at.length - 1];
      if (b.rng.chance(0.3) && roomFor(b, e.x + cx * 1.7, e.y + cy * 1.7, 0.5, 1.4)) addProp(b.l, 'al_tally_stone', e.x + cx * 1.6, e.y + cy * 1.6, { rot: F });
      for (const p of at) b.keepOut.push({ x: p.x, y: p.y, r: r + 0.9 });
      n += at.length;
    }
    at.length = 0;
  };
  for (let s = -half; s <= half; s += ROW_STEP) {
    const px = x + cx * s;
    const py = y + cy * s;
    if (gaps.some((g) => s >= g[0] && s <= g[1]) || !roomFor(b, px, py, r, 1.6)) flush();
    else at.push({ x: px, y: py });
  }
  flush();
  return n;
}

/** Bridge cells as connected groups. */
export function bridgeGroups(l: RoomLayout): number[][] {
  const seen = new Uint8Array(l.tiles.length);
  const out: number[][] = [];
  for (let i = 0; i < l.tiles.length; i++) {
    if (l.tiles[i] !== Tile.Bridge || seen[i]) continue;
    const g = [i];
    seen[i] = 1;
    for (let k = 0; k < g.length; k++) {
      for (const o of [-1, 1, -l.w, l.w]) {
        const n = g[k] + o;
        if (n < 0 || n >= l.tiles.length || seen[n] || l.tiles[n] !== Tile.Bridge) continue;
        seen[n] = 1;
        g.push(n);
      }
    }
    out.push(g);
  }
  return out;
}

/** Cells reachable from the entrance without lava, bridges and brittle crust (props ignored). */
export function firmReach(l: RoomLayout, open: readonly number[] = []): Uint8Array {
  const ground = new Uint8Array(l.tiles.length);
  for (let i = 0; i < ground.length; i++) ground[i] = safeGround(l.tiles[i]) && l.tiles[i] !== Tile.Bridge && l.tiles[i] !== Tile.Cracked ? 1 : 0;
  for (const c of open) ground[c] = 1;
  return reach(l, ground, l.spawns[0]);
}

/** Ground the lava cut off without any slab (a nook behind the ring): the shortest line of stone leads there. */
function causeway(l: RoomLayout, firm: Uint8Array, cut: number): boolean {
  const from = new Int32Array(l.tiles.length).fill(-1);
  const q = [cut];
  from[cut] = cut;
  for (let h = 0; h < q.length; h++) {
    for (const o of [-1, 1, -l.w, l.w]) {
      const n = q[h] + o;
      if (n < 0 || n >= l.tiles.length || from[n] >= 0) continue;
      if (firm[n]) {
        for (let c = q[h]; ; c = from[c]) {
          if (l.tiles[c] === Tile.Lava) for (const k of [0, -1, 1, -l.w, l.w]) if (l.tiles[c + k] === Tile.Lava) l.tiles[c + k] = Tile.FloorAlt;
          if (c === from[c]) return true;
        }
      }
      if (l.tiles[n] !== Tile.Lava && !safeGround(l.tiles[n])) continue;
      from[n] = q[h];
      q.push(n);
    }
  }
  return false;
}

/**
 * Bridges are short cuts, never the only way: a slab that some ground depends on becomes solid stone. Every slab
 * that stays gets its hz_collapsing_bridge.
 */
export function settleBridges(b: RoomBuilder): void {
  const l = b.l;
  for (let pass = 0; pass < 8; pass++) {
    const firm = firmReach(l);
    let cut = -1;
    for (let i = 0; i < l.tiles.length && cut < 0; i++) if (b.mask[i] && safeGround(l.tiles[i]) && l.tiles[i] !== Tile.Bridge && !firm[i]) cut = i;
    if (cut < 0) break;
    // the group that touches firm ground on one side and the cut-off part on the other
    const groups = bridgeGroups(l);
    const g = groups.find((q) => q.some((c) => [-1, 1, -l.w, l.w].some((o) => firm[c + o])) && q.some((c) => [-1, 1, -l.w, l.w].some((o) => b.mask[c + o] && !firm[c + o] && safeGround(l.tiles[c + o]) && l.tiles[c + o] !== Tile.Bridge)));
    if (g) for (const c of g) l.tiles[c] = Tile.FloorAlt;
    else if (!causeway(l, firm, cut)) break;
  }
  for (const g of bridgeGroups(l)) {
    let x0 = Infinity;
    let x1 = 0;
    let y0 = Infinity;
    let y1 = 0;
    let lava = false;
    for (const c of g) {
      x0 = Math.min(x0, c % l.w);
      x1 = Math.max(x1, (c % l.w) + 1);
      y0 = Math.min(y0, (c / l.w) | 0);
      y1 = Math.max(y1, ((c / l.w) | 0) + 1);
      for (const o of [-1, 1, -l.w, l.w]) if (l.tiles[c + o] === Tile.Lava) lava = true;
    }
    // slabs without lava beside them (dry crossings, scraps) are plain stone
    if (!lava || g.length < 4) for (const c of g) l.tiles[c] = Tile.FloorAlt;
    else addHazard(l, 'hz_collapsing_bridge', 'rect', (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, { h: (y1 - y0) / 2 });
  }
}

/**
 * Entry points of the enemies must stand free of props (the shared picker only keeps two metres from the centre of
 * large ones, and the repair pass would then clear the prop away — landmarks included). Blocked points are replaced.
 */
export function clearEntries(b: RoomBuilder): void {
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

/** Brittle crust along the lava: single cells of the bank, never where ground depends on them. */
export function crust(b: RoomBuilder, chance: number): void {
  const l = b.l;
  const cells: number[] = [];
  for (let y = 2; y < l.h - 2; y++) {
    for (let x = 2; x < l.w - 2; x++) {
      const i = y * l.w + x;
      if (l.tiles[i] !== Tile.Floor || !b.mask[i]) continue;
      if (l.tiles[i - 1] !== Tile.Lava && l.tiles[i + 1] !== Tile.Lava && l.tiles[i - l.w] !== Tile.Lava && l.tiles[i + l.w] !== Tile.Lava) continue;
      if (hitsAny(b.fair, x + 0.5, y + 0.5, 1) || !b.rng.chance(chance)) continue;
      cells.push(i);
    }
  }
  if (cells.length === 0) return;
  const before = firmReach(l);
  for (const c of cells) l.tiles[c] = Tile.Cracked;
  const after = firmReach(l);
  let lost = false;
  for (let i = 0; i < before.length && !lost; i++) if (before[i] && !after[i] && l.tiles[i] !== Tile.Cracked) lost = true;
  if (lost) for (const c of cells) l.tiles[c] = Tile.Floor;
}

/** Lights over lava: a glow every few metres along rivers, basins and gutters. */
export function lavaGlow(b: RoomBuilder, max: number): void {
  const l = b.l;
  const cells: number[] = [];
  for (let i = 0; i < l.tiles.length; i++) if (l.tiles[i] === Tile.Lava) cells.push(i);
  if (cells.length === 0) return;
  const lamps: Point[] = [];
  for (let t = 0; t < max * 14 && lamps.length < max; t++) {
    const c = cells[b.rng.int(0, cells.length - 1)];
    const p = { x: (c % l.w) + 0.5, y: ((c / l.w) | 0) + 0.5 };
    if (lamps.some((q) => (q.x - p.x) ** 2 + (q.y - p.y) ** 2 < 49)) continue;
    lamps.push(p);
    addLight(l, p.x, p.y, 0xff6a3c, 0.9, 7.5, 0.4, 0.2);
  }
}
/** Dark floes drifting on the lava. */
export function floes(b: RoomBuilder, chance: number): void {
  const l = b.l;
  for (let i = 0; i < l.tiles.length; i++) if (l.tiles[i] === Tile.Lava && b.rng.chance(chance)) addProp(l, 'al_lava_crust', (i % l.w) + b.rng.range(0.2, 0.8), ((i / l.w) | 0) + b.rng.range(0.2, 0.8), { rot: b.rng.range(0, 6.28), scale: b.rng.range(0.7, 1.3), variant: b.rng.int(0, 255) });
}

/** The one room-wide hazard every Aschelande room carries (lava tiles, crust, quenching). */
export function lavaRule(l: RoomLayout): void {
  if (DB.hazards.has('hz_lava')) addHazard(l, 'hz_lava', 'circle', l.tags.center.x, l.tags.center.y, 0);
}

export { cellOf, addLight, addProp, addHazard };
