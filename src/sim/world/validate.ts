/**
 * Room validity rules (used by the generators' repair pass and by the tests):
 *  - room size within 24×16 … 52×40
 *  - every spawn, exit, interactable anchor and enemy spawn point is mutually reachable for a 0.45 m circle
 *    (points marked `early` without opening a gate / secret wall or smashing a destructible prop)
 *  - no blocking prop near an exit
 *  - enemy spawn points keep ≥ 6 m from the player spawns
 *
 * Reachability uses a conservative mask: a cell is free when its tile is walkable and no blocking prop lies
 * within (prop radius + 0.45 + 0.25) of the cell centre. Moving between the centres of two adjacent free cells
 * is then guaranteed to be collision free for a 0.45 m circle. Lava counts as blocked: no way may lead through it.
 */
import { DB } from '../../data/registry';
import { Tile, type RoomLayout } from '../api';
import { tileBlocksMove } from '../movement';
import type { Point } from './grid';
import { ROOM_MAX_H, ROOM_MAX_W, ROOM_MIN_H, ROOM_MIN_W } from './toolkit';
import type { RoomMeta } from './roomgen';

export const PLAYER_R = 0.45;
const PROP_MARGIN = PLAYER_R + 0.25;
export const ENEMY_SPAWN_MIN_DIST = 6;
export const EXIT_CLEAR = 1.5;

/** Props that players can smash out of the way. */
export function isBreakable(def: string): boolean {
  return !!DB.props.find(def)?.destructible;
}

const radiusCache = new Map<string, number>();
export function propRadius(def: string): number {
  let r = radiusCache.get(def);
  if (r === undefined) {
    const d = DB.props.find(def);
    if (!d) return 0; // not cached: the def may be registered later
    r = d.radius;
    radiusCache.set(def, r);
  }
  return r;
}

/** Ground nobody has to suffer on: walkable and not lava. */
export function safeGround(tile: number): boolean {
  return tile !== Tile.Lava && !tileBlocksMove(tile, false);
}

/**
 * Conservative walk mask for a 0.45 m circle (1 = the circle may stand on the cell centre).
 * `open` lists cells treated as floor (gates / secret walls considered open); `smash` ignores destructible props.
 */
export function walkMask(l: RoomLayout, open?: readonly number[], smash = false): Uint8Array {
  const n = l.w * l.h;
  const mask = new Uint8Array(n);
  for (let i = 0; i < n; i++) mask[i] = safeGround(l.tiles[i]) ? 1 : 0;
  if (open) for (const c of open) mask[c] = 1;
  for (let k = 0; k < l.props.length; k++) {
    const p = l.props[k];
    const pr = propRadius(p.def) * p.scale;
    if (pr <= 0 || (smash && isBreakable(p.def))) continue;
    const r = pr + PROP_MARGIN;
    const x0 = Math.max(0, Math.floor(p.x - r));
    const x1 = Math.min(l.w - 1, Math.floor(p.x + r));
    const y0 = Math.max(0, Math.floor(p.y - r));
    const y1 = Math.min(l.h - 1, Math.floor(p.y + r));
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const dx = cx + 0.5 - p.x;
        const dy = cy + 0.5 - p.y;
        if (dx * dx + dy * dy < r * r) mask[cy * l.w + cx] = 0;
      }
    }
  }
  return mask;
}

/** 4-connected flood over a walk mask. Returns the reached mask. */
export function reach(l: RoomLayout, mask: Uint8Array, from: Point): Uint8Array {
  const out = new Uint8Array(mask.length);
  const start = Math.floor(from.y) * l.w + Math.floor(from.x);
  if (start < 0 || start >= mask.length || !mask[start]) return out;
  const q = new Int32Array(mask.length);
  let head = 0;
  let tail = 0;
  q[tail++] = start;
  out[start] = 1;
  const w = l.w;
  while (head < tail) {
    const c = q[head++];
    const x = c % w;
    if (x > 0 && mask[c - 1] && !out[c - 1]) {
      out[c - 1] = 1;
      q[tail++] = c - 1;
    }
    if (x < w - 1 && mask[c + 1] && !out[c + 1]) {
      out[c + 1] = 1;
      q[tail++] = c + 1;
    }
    if (c >= w && mask[c - w] && !out[c - w]) {
      out[c - w] = 1;
      q[tail++] = c - w;
    }
    if (c + w < mask.length && mask[c + w] && !out[c + w]) {
      out[c + w] = 1;
      q[tail++] = c + w;
    }
  }
  return out;
}

export interface Pocket extends Point {
  /** Number of cells. */
  size: number;
}

/** Smaller gaps are seams between props where nobody can stand comfortably anyway. */
const POCKET_MIN_CELLS = 2;

/**
 * Pockets that only props cut off from the start: a player who gets in there (dash, push) could not walk out and an
 * enemy could not come out. Destructible props do not count as a seal. Each pocket is given by one of its cells.
 */
export function sealedPockets(l: RoomLayout, open?: readonly number[]): Pocket[] {
  const mask = walkMask(l, open, true);
  const ground = new Uint8Array(mask.length);
  for (let i = 0; i < ground.length; i++) ground[i] = safeGround(l.tiles[i]) ? 1 : 0;
  if (open) for (const c of open) ground[c] = 1;
  const seen = reach(l, mask, l.spawns[0]);
  const possible = reach(l, ground, l.spawns[0]);
  const out: Pocket[] = [];
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i] || seen[i] || !possible[i]) continue;
    const at = { x: (i % l.w) + 0.5, y: ((i / l.w) | 0) + 0.5 };
    const part = reach(l, mask, at);
    let size = 0;
    for (let k = 0; k < part.length; k++) {
      if (!part[k]) continue;
      seen[k] = 1;
      size++;
    }
    if (size >= POCKET_MIN_CELLS) out.push({ ...at, size });
  }
  return out;
}

export function cellOf(l: RoomLayout, p: Point): number {
  return Math.floor(p.y) * l.w + Math.floor(p.x);
}

export interface KeyPoint {
  name: string;
  x: number;
  y: number;
  /** Must be reachable while gates / secret walls are still closed and no prop has been destroyed. */
  early: boolean;
}

/** All points that have to be mutually reachable. */
export function keyPoints(l: RoomLayout, meta: RoomMeta): KeyPoint[] {
  const out: KeyPoint[] = [];
  l.spawns.forEach((s, i) => out.push({ name: `spawn${i}`, x: s.x, y: s.y, early: true }));
  meta.exits.forEach((e, i) => out.push({ name: `exit${i}`, x: e.x, y: e.y, early: meta.gates.length === 0 }));
  if (meta.secretExit) out.push({ name: 'exit_secret', x: meta.secretExit.x, y: meta.secretExit.y, early: false });
  meta.enemySpawns.forEach((e, i) => out.push({ name: `enemy${i}`, x: e.x, y: e.y, early: true }));
  // a closed gate is only useful when its front can be reached
  for (const g of meta.gates) {
    const door = meta.anchors[`${g.tag}_door`];
    if (door) out.push({ name: `door:${g.tag}`, x: door.x, y: door.y, early: true });
  }
  for (const it of meta.interactables) out.push({ name: `it:${it.tag}`, x: it.x, y: it.y, early: it.early });
  return out;
}

/** Returns a list of rule violations (empty = valid). */
export function validateRoom(l: RoomLayout, meta: RoomMeta): string[] {
  const errs: string[] = [];
  // a boss arena may be as deep as it is wide
  const maxH = l.roomType === 'boss' ? ROOM_MAX_W : ROOM_MAX_H;
  if (l.w < ROOM_MIN_W || l.h < ROOM_MIN_H || l.w > ROOM_MAX_W || l.h > maxH) errs.push(`size ${l.w}x${l.h} out of bounds`);
  if (l.tiles.length !== l.w * l.h) errs.push('tile array length mismatch');
  if (l.spawns.length < 2) errs.push('needs two spawn points');
  const open: number[] = [];
  for (const g of meta.gates) for (const c of g.cells) open.push(c);
  for (const s of meta.secretWalls) for (const c of s.cells) open.push(c);
  const pts = keyPoints(l, meta);
  const spawn = l.spawns[0];
  const full = reach(l, walkMask(l, open, true), spawn);
  const early = reach(l, walkMask(l), spawn);
  for (const p of pts) {
    const c = cellOf(l, p);
    if (!full[c]) errs.push(`${p.name} unreachable`);
    else if (p.early && !early[c]) errs.push(`${p.name} only reachable through gates or breakables`);
  }
  // closed gates / secret walls must really be closed (a gate over a pit is a bridge that has yet to appear)
  for (const g of meta.gates) for (const c of g.cells) if (l.tiles[c] !== Tile.Wall && l.tiles[c] !== Tile.Pit) errs.push(`gate ${g.tag} cell not solid`);
  for (const s of meta.secretWalls) {
    for (const c of s.cells) if (l.tiles[c] !== Tile.Wall) errs.push('secret wall cell not solid');
    if (early[cellOf(l, s.inside)]) errs.push('secret area reachable without opening the wall');
  }
  // exits: no blocking prop in the door field
  const exits = meta.secretExit ? meta.exits.concat([meta.secretExit]) : meta.exits;
  for (let i = 0; i < exits.length; i++) {
    const e = exits[i];
    for (const p of l.props) {
      const pr = propRadius(p.def) * p.scale;
      if (pr <= 0) continue;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const min = pr + EXIT_CLEAR;
      if (dx * dx + dy * dy < min * min) {
        errs.push(`prop ${p.def} blocks exit ${i}`);
        break;
      }
    }
  }
  for (let i = 0; i < meta.enemySpawns.length; i++) {
    const e = meta.enemySpawns[i];
    for (const s of l.spawns) {
      const dx = e.x - s.x;
      const dy = e.y - s.y;
      if (dx * dx + dy * dy < ENEMY_SPAWN_MIN_DIST * ENEMY_SPAWN_MIN_DIST) {
        errs.push(`enemy spawn ${i} too close to a player spawn`);
        break;
      }
    }
  }
  // hazards never cover a player spawn
  for (const hz of l.hazards) {
    for (const s of l.spawns) {
      const dx = hz.x - s.x;
      const dy = hz.y - s.y;
      const r = (hz.shape === 'circle' ? hz.r : Math.max(hz.r, hz.h ?? hz.r)) + 1;
      if (dx * dx + dy * dy < r * r) errs.push(`hazard ${hz.def} on a spawn point`);
    }
  }
  return errs;
}
