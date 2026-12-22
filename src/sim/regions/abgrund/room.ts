/**
 * Shared state of a room of the Abgrund: safe spots and position trails of both players, the running gravity shift,
 * mirror slabs, floor bookkeeping. One record per world, reset when the layout changes. `abRoom` never allocates
 * after the first call per world.
 */
import type { HazardDef } from '../../../data/types';
import { Tile, type PropInst, type RoomLayout } from '../../api';
import type { Actor } from '../../core/entities';
import type { World } from '../../core/world';
import { circleBlocked } from '../../movement';

/** Position trail: 10 samples per second, five seconds. */
export const TRAIL = 50;
const TRAIL_STEP = 0.1;
/** Safe ground for a return after a fall is at least this far from the void. */
export const SAFE_EDGE = 2;

export interface Slab {
  prop: PropInst;
  /** Sim time until which the slab lies in pieces (0 = whole). */
  brokenUntil: number;
}

export class AbRoom {
  layout: RoomLayout | null = null;
  tick = -1;
  /** hz_void_edge of this room: forced movement carries over the rim. */
  edge: HazardDef | null = null;
  // ── players ──
  readonly safeX = new Float64Array(2);
  readonly safeY = new Float64Array(2);
  readonly safeSet = new Uint8Array(2);
  readonly trailX = new Float64Array(2 * TRAIL);
  readonly trailY = new Float64Array(2 * TRAIL);
  readonly trailLen = new Uint8Array(2);
  trailHead = 0;
  trailT = 0;
  /** Seconds a player has been dragged against the rim without leaving it. */
  readonly drag = new Float64Array(2);
  readonly dragT = new Float64Array(2);
  /** Cell under each player's feet in the last tick (-1 = in the air). */
  readonly feet = new Int32Array(2).fill(-1);
  // ── gravity shift ──
  /** 0 = quiet, 1 = announced, 2 = pulling. */
  gPhase = 0;
  gT = 0;
  gDur = 0;
  gDir = 0;
  gLast = -100;
  gSpeed = 0;
  gBossFactor = 0;
  gFlyFactor = 0.5;
  gSuppressedUntil = 0;
  // ── mirrors ──
  readonly slabs: Slab[] = [];
  slabsBound = false;
  // ── floor ──
  walkable0 = 0;
  /** Boss arena: where a fallen player comes back (writes `spotX/Y`, returns false = default rule). */
  comeBack: ((w: World, a: Actor) => boolean) | null = null;
  spotX = 0;
  spotY = 0;
  /** Seconds of invulnerability after a fall (0 = hazard value). */
  comeBackIframes = 0;
  /** Sim time of the last echo each entity may have produced (see echo.ts). */
  echoes = 0;
  echoWindow = 0;
}

const rooms = new WeakMap<World, AbRoom>();

export function abRoom(w: World): AbRoom {
  let r = rooms.get(w);
  if (!r) {
    r = new AbRoom();
    rooms.set(w, r);
  }
  if (r.layout !== w.layout) {
    r.layout = w.layout;
    r.tick = -1;
    r.edge = null;
    r.safeSet.fill(0);
    r.trailLen.fill(0);
    r.trailHead = 0;
    r.trailT = 0;
    r.drag.fill(0);
    r.dragT.fill(-1);
    r.feet.fill(-1);
    r.gPhase = 0;
    r.gT = 0;
    r.gLast = -100;
    r.gSuppressedUntil = 0;
    r.slabs.length = 0;
    r.slabsBound = false;
    r.walkable0 = 0;
    r.comeBack = null;
    r.comeBackIframes = 0;
    r.echoes = 0;
    r.echoWindow = 0;
  }
  return r;
}

// ── ground ───────────────────────────────────────────────────────────────────

export function isVoidTile(t: number): boolean {
  return t === Tile.Pit || t === Tile.Void;
}
/** Is there void within `r` metres of a point? */
export function voidNear(w: World, x: number, y: number, r: number): boolean {
  const l = w.layout;
  const x0 = Math.floor(x - r);
  const x1 = Math.floor(x + r);
  const y0 = Math.floor(y - r);
  const y1 = Math.floor(y + r);
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      if (cx < 0 || cy < 0 || cx >= l.w || cy >= l.h || !isVoidTile(l.tiles[cy * l.w + cx])) continue;
      const dx = Math.max(cx - x, 0, x - cx - 1);
      const dy = Math.max(cy - y, 0, y - cy - 1);
      if (dx * dx + dy * dy < r * r) return true;
    }
  }
  return false;
}
export function brittleAt(w: World, x: number, y: number): boolean {
  const l = w.layout;
  return l.tiles[Math.floor(y) * l.w + Math.floor(x)] === Tile.Cracked;
}
/** Would a step along the unit vector (ux, uy) lead over the rim? */
export function voidAhead(w: World, x: number, y: number, ux: number, uy: number, r: number): boolean {
  for (let d = r + 0.15; d <= r + 0.75; d += 0.3) {
    const cx = Math.floor(x + ux * d);
    const cy = Math.floor(y + uy * d);
    const l = w.layout;
    if (cx < 0 || cy < 0 || cx >= l.w || cy >= l.h) return false;
    const t = l.tiles[cy * l.w + cx];
    if (t === Tile.Wall) return false;
    if (isVoidTile(t)) return true;
  }
  return false;
}

const at = { x: 0, y: 0 };
/** Nearest free ground around a point that keeps `edge` metres from the void (falls back to any free ground). Shared object. */
export function firmGround(w: World, x: number, y: number, r: number, edge: number): { x: number; y: number } {
  for (let pass = 0; pass < 3; pass++) {
    const e = pass === 0 ? edge : pass === 1 ? edge * 0.5 : 0;
    for (let d = 0; d <= 24; d += 0.75) {
      const n = d === 0 ? 1 : Math.min(28, 8 + Math.floor(d * 2));
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + d;
        const nx = x + Math.cos(a) * d;
        const ny = y + Math.sin(a) * d;
        if (nx < 1 || ny < 1 || nx > w.layout.w - 1 || ny > w.layout.h - 1) continue;
        if (circleBlocked(w.layout, nx, ny, r, false) || onProp(w, nx, ny, r) || (pass < 2 && brittleAt(w, nx, ny)) || (e > 0 && voidNear(w, nx, ny, e))) continue;
        at.x = nx;
        at.y = ny;
        return at;
      }
    }
  }
  at.x = x;
  at.y = y;
  return at;
}
function onProp(w: World, x: number, y: number, r: number): boolean {
  const l = w.layout.props;
  for (let i = 0; i < l.length; i++) {
    if (l[i].ent !== 0 && w.deadProps.has(l[i].ent)) continue;
    const pr = w.propRadius(l[i].def) * (l[i].scale ?? 1);
    if (pr > 0 && (l[i].x - x) * (l[i].x - x) + (l[i].y - y) * (l[i].y - y) < (pr + r) * (pr + r)) return true;
  }
  return false;
}

// ── players: safe spot + trail ───────────────────────────────────────────────

/** Record where both players are (any number of callers per tick). */
export function trackPlayers(w: World, dt: number): AbRoom {
  const r = abRoom(w);
  if (r.tick === w.tick) return r;
  r.tick = w.tick;
  r.trailT -= dt;
  if (r.trailT > 0) return r;
  r.trailT += TRAIL_STEP;
  r.trailHead = (r.trailHead + 1) % TRAIL;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p) continue;
    const a = p.actor;
    r.trailX[i * TRAIL + r.trailHead] = a.x;
    r.trailY[i * TRAIL + r.trailHead] = a.y;
    if (r.trailLen[i] < TRAIL) r.trailLen[i]++;
    if (!p.up || p.dashT > 0 || circleBlocked(w.layout, a.x, a.y, a.radius, false) || voidNear(w, a.x, a.y, SAFE_EDGE) || brittleAt(w, a.x, a.y)) continue;
    r.safeX[i] = a.x;
    r.safeY[i] = a.y;
    r.safeSet[i] = 1;
  }
  return r;
}
const past = { x: 0, y: 0 };
/** Where player `i` stood `seconds` ago (shared object; the oldest sample when the trail is shorter). */
export function trailAt(w: World, i: number, seconds: number): { x: number; y: number } {
  const r = abRoom(w);
  const p = w.players[i];
  const n = r.trailLen[i];
  if (n === 0) {
    past.x = p ? p.actor.x : 0;
    past.y = p ? p.actor.y : 0;
    return past;
  }
  const back = Math.min(n - 1, Math.max(0, Math.round(seconds / TRAIL_STEP)));
  const k = (r.trailHead - back + TRAIL) % TRAIL;
  past.x = r.trailX[i * TRAIL + k];
  past.y = r.trailY[i * TRAIL + k];
  return past;
}

// ── mirror slabs ─────────────────────────────────────────────────────────────

export function slabsOf(w: World): Slab[] {
  const r = abRoom(w);
  if (!r.slabsBound) {
    r.slabsBound = true;
    for (const p of w.layout.props) if (p.def === 'ab_mirror_slab') r.slabs.push({ prop: p, brokenUntil: 0 });
  }
  return r.slabs;
}
