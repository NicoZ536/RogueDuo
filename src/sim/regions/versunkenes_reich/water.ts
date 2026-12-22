/**
 * Water of the Versunkenes Königreich: what counts as water, water levels that rise and fall, and deep water.
 *
 * Every water level is made of tiles, so collision, client prediction, AI paths and the renderer see the same
 * thing without extra state: Tile.Water = shallow or flooded, Tile.FloorAlt = low ground that a flood covers,
 * Tile.Pit = deep water, Tile.Bridge = bridges, fords and rafts. A level never changes in one frame: `wash`
 * lets it creep outwards in a few rings (at most one batch of 'tile' events every WASH_STEP seconds).
 */
import type { StatMod } from '../../../data/types';
import { Tile } from '../../api';
import { addBuff } from '../../combat/buffs';
import { dealDamage } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { KB_DECAY, teleportActor } from '../../core/collision';
import { TEAM_ENEMY, type Actor, type Delayed } from '../../core/entities';
import { DTYPE_INDEX } from '../../core/stats';
import type { World } from '../../core/world';
import { circleBlocked, pushOutOfTiles, tileBlocksMove } from '../../movement';
import { KNOCKBACK_M } from '../../combat/impact';

export const VR = 'versunkenes_reich';

/** Is the point on (shallow or flooded) water? Deep water counts for flying creatures only. */
export function onWater(w: World, x: number, y: number, deep = false): boolean {
  const t = w.tile(x, y);
  return t === Tile.Water || (deep && t === Tile.Pit);
}

/** Share of the walkable cells of the room that are water, plus low ground that a flood of the room will cover. */
export function waterShare(w: World): number {
  const t = w.layout.tiles;
  let wet = 0;
  let all = 0;
  const floods = w.layout.hazards.some((h) => h.def === 'hz_flood');
  for (let i = 0; i < t.length; i++) {
    if (tileBlocksMove(t[i], false)) continue;
    all++;
    if (t[i] === Tile.Water || (floods && t[i] === Tile.FloorAlt)) wet++;
  }
  return all > 0 ? wet / all : 0;
}

const near = { x: 0, y: 0, d: 0 };
/** Nearest water cell within `range` metres, or null (shared scratch object). `clear`: distance kept to players. */
export function nearestWater(w: World, x: number, y: number, range: number, clear = 0): { x: number; y: number; d: number } | null {
  const l = w.layout;
  const x0 = Math.max(1, Math.floor(x - range));
  const x1 = Math.min(l.w - 2, Math.floor(x + range));
  const y0 = Math.max(1, Math.floor(y - range));
  const y1 = Math.min(l.h - 2, Math.floor(y + range));
  let best = range * range;
  let found = false;
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      if (l.tiles[cy * l.w + cx] !== Tile.Water) continue;
      const px = cx + 0.5;
      const py = cy + 0.5;
      const d = (px - x) * (px - x) + (py - y) * (py - y);
      if (d >= best) continue;
      if (clear > 0 && playerWithin(w, px, py, clear)) continue;
      best = d;
      near.x = px;
      near.y = py;
      found = true;
    }
  }
  near.d = Math.sqrt(best);
  return found ? near : null;
}

export function playerWithin(w: World, x: number, y: number, r: number): boolean {
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p || !p.actor.alive) continue;
    const dx = p.actor.x - x;
    const dy = p.actor.y - y;
    if (dx * dx + dy * dy < r * r) return true;
  }
  return false;
}

// ── water levels ─────────────────────────────────────────────────────────────────────────────────────────────

const WASH_STEP = 0.2;

/** Cells in the order in which the water reaches them, split into rings. Built once per room, reused both ways. */
export interface WashPlan {
  cells: Int32Array;
  /** Start index of every ring, plus the total length at the end. */
  rings: number[];
  dry: Uint8Array;
}

/**
 * Order `cells` by their distance from the water that is already there (seeds: `isSeed`), so that a flood creeps
 * out of the canals. Cells without a connection to any seed go first in reading order.
 */
export function washPlan(tiles: Uint8Array, lw: number, cells: readonly number[], isSeed: (tile: number) => boolean, rings = 6): WashPlan {
  const depth = new Int32Array(tiles.length).fill(-2);
  for (const c of cells) depth[c] = -1;
  const queue: number[] = [];
  for (const c of cells) {
    for (const o of [-1, 1, -lw, lw]) {
      if (depth[c] === -1 && depth[c + o] === -2 && isSeed(tiles[c + o])) {
        depth[c] = 0;
        queue.push(c);
      }
    }
  }
  let max = 0;
  for (let q = 0; q < queue.length; q++) {
    const c = queue[q];
    max = depth[c];
    for (const o of [-1, 1, -lw, lw]) {
      if (depth[c + o] !== -1) continue;
      depth[c + o] = depth[c] + 1;
      queue.push(c + o);
    }
  }
  const sorted = cells.slice().sort((a, b) => depth[a] - depth[b] || a - b);
  const starts: number[] = [];
  const per = Math.max(1, (max + 1) / rings);
  let ring = -1;
  sorted.forEach((c, i) => {
    const r = Math.max(0, Math.floor(depth[c] / per));
    if (r !== ring) {
      ring = r;
      starts.push(i);
    }
  });
  starts.push(sorted.length);
  const dry = new Uint8Array(sorted.length);
  sorted.forEach((c, i) => (dry[i] = tiles[c]));
  return { cells: Int32Array.from(sorted), rings: starts, dry };
}

interface WashJob {
  plan: WashPlan;
  /** Tile the cells turn into; -1 = back to their dry tile. */
  to: number;
  /** Fords become deep water. */
  ford: number;
}

function washRing(w: World, job: WashJob, ring: number): void {
  const p = job.plan;
  const lw = w.layout.w;
  for (let i = p.rings[ring]; i < p.rings[ring + 1]; i++) {
    const c = p.cells[i];
    const tile = job.to < 0 ? p.dry[i] : p.dry[i] === Tile.Bridge ? job.ford : job.to;
    w.setTile(c % lw, (c / lw) | 0, tile);
  }
  evict(w);
}
function washStep(w: World, d: Delayed): void {
  const job = d.ref as WashJob;
  const n = job.plan.rings.length - 1;
  // rising water spreads from the canals, falling water drains back into them
  const k = d.n0;
  washRing(w, job, job.to < 0 ? n - 1 - k : k);
  if (k + 1 < n) {
    d.n0 = k + 1;
    d.t = WASH_STEP;
    d.fn = washStep;
  }
}
/** Let the level of `plan` change ring by ring, starting now. `to` < 0 restores the dry tiles. */
export function wash(w: World, plan: WashPlan, to: number, ford: number = Tile.Pit): void {
  if (plan.cells.length === 0) return;
  const d = w.schedule(0, washStep);
  d.ref = { plan, to, ford } satisfies WashJob;
  d.n0 = 0;
}
/** Change the level at once without events (room setup only). */
export function washNow(w: World, plan: WashPlan, to: number, ford: number = Tile.Pit): void {
  const t = w.layout.tiles;
  for (let i = 0; i < plan.cells.length; i++) t[plan.cells[i]] = to < 0 ? plan.dry[i] : plan.dry[i] === Tile.Bridge ? ford : to;
}

/** Shove everybody who suddenly stands in a blocked cell onto the nearest free ground (no damage). */
export function evict(w: World): void {
  for (let k = 0; k < w.actors.length; k++) {
    const a = w.actors[k];
    if (!a.alive || a.flying || a.z > 0.2 || (a.player && a.player.dashT > 0)) continue;
    if (!circleBlocked(w.layout, a.x, a.y, a.radius, false)) continue;
    pushOutOfTiles(a, a.radius, w.layout, false);
    if (circleBlocked(w.layout, a.x, a.y, a.radius, false)) teleportActor(w, a, a.x, a.y);
    a.vx = a.vy = a.kx = a.ky = 0;
  }
}

/** High water: 30 % slower in total (Tile.Water already costs 18 % in the shared movement code). */
const HIGH_WATER: StatMod[] = [{ stat: 'moveSpeed', op: 'more', value: 0.7 / 0.82 - 1 }];
const KNEE_DEEP: StatMod[] = [{ stat: 'moveSpeed', op: 'more', value: 0.9 / 0.82 - 1 }];
const ANKLE_DEEP: StatMod[] = [{ stat: 'moveSpeed', op: 'more', value: 1 / 0.82 - 1 }];
export type WaterDepth = 'ankle' | 'knee' | 'high';

/** Movement of the players standing in water, refreshed a few times per second. */
export function wade(w: World, depth: WaterDepth): void {
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p || !p.up || !onWater(w, p.actor.x, p.actor.y)) continue;
    if (depth === 'high') addBuff(p.actor, 'vr_wade', 'Hochwasser', 'wave:frost', HIGH_WATER, 0.45, 1, 1, true);
    else addBuff(p.actor, 'vr_wade', depth === 'knee' ? 'Knietiefes Wasser' : 'Knöcheltiefes Wasser', 'drop:frost', depth === 'knee' ? KNEE_DEEP : ANKLE_DEEP, 0.45, 1, 1, false);
  }
}

// ── deep water ───────────────────────────────────────────────────────────────────────────────────────────────

const SLOTS = 12;
/** Seconds an enemy that was fished out cannot be pushed in again. */
const ENEMY_GRACE = 4;
class Drown {
  readonly id = new Int32Array(SLOTS);
  readonly t = new Float64Array(SLOTS);
  readonly x = new Float64Array(SLOTS);
  readonly y = new Float64Array(SLOTS);
  /** Enemy ids that fell in recently and the sim time until which they are safe. */
  readonly safeId = new Int32Array(SLOTS);
  readonly safeT = new Float64Array(SLOTS);
  next = 0;
}
const drowns = new WeakMap<World, Drown>();
function drownOf(w: World): Drown {
  let d = drowns.get(w);
  if (!d) {
    d = new Drown();
    drowns.set(w, d);
  }
  return d;
}
export function resetDrown(w: World): void {
  const d = drownOf(w);
  d.id.fill(0);
  d.safeId.fill(0);
}
export function isDrowning(w: World, a: Actor): boolean {
  const d = drowns.get(w);
  if (!d) return false;
  for (let i = 0; i < SLOTS; i++) if (d.id[i] === a.id && d.t[i] > 0) return true;
  return false;
}

export interface FallParams {
  fallDamagePct: number;
  resetDelay: number;
  resetInvuln: number;
  enemyDamagePct: number;
}
export const FALL_DEFAULTS: FallParams = { fallDamagePct: 0.12, resetDelay: 0.6, resetInvuln: 1, enemyDamagePct: 0.25 };
const fallRules = new WeakMap<World, FallParams>();
export function setFallRules(w: World, p: FallParams): void {
  fallRules.set(w, p);
}

/**
 * An actor falls into deep water at (x, y): it vanishes for `resetDelay`, loses a share of its hp (players never
 * die of it) and comes up again on the nearest safe ground. Wardens and bosses stand their ground.
 */
export function dunk(w: World, a: Actor, x: number, y: number): boolean {
  if (!a.alive || a.flying || a.boss || a.miniboss || isDrowning(w, a)) return false;
  const d = drownOf(w);
  for (let i = 0; i < SLOTS; i++) if (d.safeId[i] === a.id && w.time < d.safeT[i]) return false;
  let slot = -1;
  for (let i = 0; i < SLOTS && slot < 0; i++) if (d.id[i] === 0) slot = i;
  if (slot < 0) return false;
  const p = fallRules.get(w) ?? FALL_DEFAULTS;
  const amount = Math.min(a.maxHp * (a.team === TEAM_ENEMY ? p.enemyDamagePct * (a.elite ? 0.4 : 1) : p.fallDamagePct), a.team === TEAM_ENEMY ? Infinity : Math.max(0, a.hp - 1));
  w.vfx('burst_water_big', x, y, 0, a.radius * 3);
  w.emit({ t: 'sfx', id: 'sfx_vr_splash', x, y });
  if (amount > 0) dealDamage(w, null, a, amount, DTYPE_INDEX.physical, HF.Unavoidable | HF.NoReact | HF.Proc | HF.True, null, null);
  if (!a.alive || a.downed) return true;
  d.id[slot] = a.id;
  d.t[slot] = p.resetDelay;
  d.x[slot] = x;
  d.y[slot] = y;
  a.vx = a.vy = a.kx = a.ky = 0;
  if (a.player) a.invulnT = Math.max(a.invulnT, p.resetDelay + p.resetInvuln);
  else {
    a.targetable = false;
    a.flinchT = Math.max(a.flinchT, p.resetDelay + 0.05);
    d.safeId[d.next] = a.id;
    d.safeT[d.next] = w.time + p.resetDelay + ENEMY_GRACE;
    d.next = (d.next + 1) % SLOTS;
  }
  return true;
}

const shore = { x: 0, y: 0 };
/** Nearest cell a fallen actor may come up on: free ground with 1.5 m to any deep water (0.6 m if there is none). */
export function safeShore(w: World, x: number, y: number, r: number): { x: number; y: number } {
  for (let pass = 0; pass < 2; pass++) {
    const keep = pass === 0 ? 1.5 : 0.6;
    for (let ring = 0; ring <= 26; ring++) {
      const dist = ring * 0.6;
      const n = ring === 0 ? 1 : 16;
      for (let k = 0; k < n; k++) {
        const ang = (k / n) * Math.PI * 2;
        const px = Math.floor(x + Math.cos(ang) * dist) + 0.5;
        const py = Math.floor(y + Math.sin(ang) * dist) + 0.5;
        if (circleBlocked(w.layout, px, py, r + 0.1, false) || nearDeep(w, px, py, keep) || inProp(w, px, py, r)) continue;
        shore.x = px;
        shore.y = py;
        return shore;
      }
    }
  }
  shore.x = w.layout.tags.center.x;
  shore.y = w.layout.tags.center.y;
  return shore;
}
function nearDeep(w: World, x: number, y: number, r: number): boolean {
  for (let k = 0; k < 8; k++) {
    const ang = (k / 8) * Math.PI * 2;
    if (w.tile(x + Math.cos(ang) * r, y + Math.sin(ang) * r) === Tile.Pit) return true;
  }
  return false;
}
function inProp(w: World, x: number, y: number, r: number): boolean {
  const props = w.layout.props;
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    const pr = w.propRadius(p.def) * p.scale;
    if (pr <= 0 || (p.ent !== 0 && w.deadProps.has(p.ent))) continue;
    if ((p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) < (pr + r) * (pr + r)) return true;
  }
  return false;
}

/** Would moving the centre `dist` metres from (x, y) along (dx, dy) end over deep water? Returns the distance or -1. */
export function deepAhead(w: World, x: number, y: number, dx: number, dy: number, dist: number): number {
  for (let k = 0.25; k < dist + 0.25; k += 0.25) {
    const s = k < dist ? k : dist; // the far end counts, too
    const t = w.tile(x + dx * s, y + dy * s);
    if (t === Tile.Pit) return s;
    if (t === Tile.Wall || t === Tile.Void) return -1;
  }
  return -1;
}

/** Per tick: who is over deep water, who is being thrown in, who comes up again. */
export function stepDeepWater(w: World, dt: number): void {
  const d = drownOf(w);
  for (let i = 0; i < SLOTS; i++) {
    if (d.id[i] === 0) continue;
    const a = w.getAlive(d.id[i]);
    d.t[i] -= dt;
    if (!a) {
      d.id[i] = 0;
      continue;
    }
    if (d.t[i] > 0) {
      // under the surface: not grounded (no tile effects), no way to move
      a.x = d.x[i];
      a.y = d.y[i];
      a.z = 0.25;
      a.vx = a.vy = a.kx = a.ky = 0;
      continue;
    }
    d.id[i] = 0;
    const s = safeShore(w, d.x[i], d.y[i], a.radius);
    a.x = s.x;
    a.y = s.y;
    a.z = 0;
    if (!a.player) a.targetable = true;
    w.vfx('burst_water', a.x, a.y, 0, 1.2, a.id);
  }
  for (let k = 0; k < w.actors.length; k++) {
    const a = w.actors[k];
    if (!a.alive || a.flying || a.z > 0.2 || a.boss || a.miniboss || (a.player && a.player.dashT > 0)) continue;
    if (w.tile(a.x, a.y) === Tile.Pit) {
      dunk(w, a, a.x, a.y);
      continue;
    }
    // a push that would carry the body over the edge does so (walking never does: edges block voluntary steps)
    let dx = 0;
    let dy = 0;
    let left = 0;
    const k2 = a.kx * a.kx + a.ky * a.ky;
    if (k2 > 4) {
      const v = Math.sqrt(k2);
      dx = a.kx / v;
      dy = a.ky / v;
      left = v / KB_DECAY;
    } else if (a.team === TEAM_ENEMY && a.hitTick === w.tick && a.kbFactor > 0 && !a.elite) {
      // hit this tick while already leaning on the edge: the push itself has nowhere to go
      dx = a.hitDirX;
      dy = a.hitDirY;
      left = KNOCKBACK_M[a.hitWeight] * a.kbFactor;
    }
    if (left < 0.3) continue;
    const at = deepAhead(w, a.x, a.y, dx, dy, left);
    if (at > 0) dunk(w, a, a.x + dx * (at + 0.3), a.y + dy * (at + 0.3));
  }
}
