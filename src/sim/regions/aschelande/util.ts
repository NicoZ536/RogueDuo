/** Helpers shared by the Aschelande scripts (enemies, patterns, mechanics, hazards, arenas). */
import { DB } from '../../../data/registry';
import { ANIM_IDS, type ZoneDef } from '../../../data/types';
import { Tile, type RoomLayout } from '../../api';
import { brainOf } from '../../ai/brain';
import { livingPlayers } from '../../ai/patterns/lib';
import { spawnZone } from '../../abilities/zones';
import { HF } from '../../combat/flags';
import { TEAM_ENEMY, type Actor, type Delayed, type Zone } from '../../core/entities';
import type { World } from '../../core/world';
import { aiCancelAttack } from '../../enemies/ai';
import type { Point } from '../../world/grid';

export const DEG = Math.PI / 180;
export const REGION_ID = 'aschelande';
export const EMBER = 0xff8a3c;

export function animIndex(id: (typeof ANIM_IDS)[number]): number {
  return ANIM_IDS.indexOf(id);
}
export function playAnim(e: Actor, anim: number, dur: number): void {
  e.anim = anim;
  e.animSeq = (e.animSeq + 1) & 0xffff;
  e.animDur = dur;
  e.animT = dur;
}
const ANIM_STUNNED = animIndex('stunned');

/** The actor drops its attack and reels: no actions for `seconds`, whatever its crowd control resistance is. */
export function reel(w: World, e: Actor, seconds: number): void {
  aiCancelAttack(w, e);
  const ai = e.ai;
  if (ai) {
    const b = brainOf(ai);
    if (b) b.staggerUntil = Math.max(b.staggerUntil, w.time + seconds);
    if (ai.gcd < seconds) ai.gcd = seconds;
    ai.moveX = ai.moveY = 0;
  }
  playAnim(e, ANIM_STUNNED, seconds);
}

export function hasTag(e: Actor, tag: string): boolean {
  const t = e.enemyDef ? e.enemyDef.tags : undefined;
  return !!t && t.includes(tag);
}
export function dist2(ax: number, ay: number, bx: number, by: number): number {
  return (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
}
/** Difference of two angles in [0, π]. */
export function angleGap(a: number, b: number): number {
  let d = Math.abs(a - b) % (Math.PI * 2);
  if (d > Math.PI) d = Math.PI * 2 - d;
  return d;
}
export function tagOf(w: World, name: string): Point {
  return w.layout.tags[name] ?? w.layout.tags.center ?? { x: w.layout.w / 2, y: w.layout.h / 2 };
}
/** One player in the session, or the partner cannot act: the solo forms of the co-op mechanics apply. */
export function soloNow(w: World): boolean {
  return livingPlayers(w) < 2;
}
/** The standing player farthest from (x, y) (null when nobody stands). */
export function farthestPlayer(w: World, x: number, y: number): Actor | null {
  let best: Actor | null = null;
  let bd = -1;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p || !p.up) continue;
    const d = dist2(p.actor.x, p.actor.y, x, y);
    if (d > bd) {
      bd = d;
      best = p.actor;
    }
  }
  return best;
}

// ── named cell lists of the arenas (generation → mechanics) ──────────────────

const cellSets = new WeakMap<RoomLayout, Map<string, number[]>>();
/** Remember the cells of an arena part ('channels', 'pools' …) that a boss phase changes later. */
export function defineCells(l: RoomLayout, name: string, cells: number[]): void {
  let m = cellSets.get(l);
  if (!m) {
    m = new Map();
    cellSets.set(l, m);
  }
  m.set(name, cells);
}
const NONE: readonly number[] = [];
export function cellsNamed(l: RoomLayout, name: string): readonly number[] {
  return cellSets.get(l)?.get(name) ?? NONE;
}

function floodNow(w: World, d: Delayed): void {
  const cells = d.ref as readonly number[];
  const lw = w.layout.w;
  for (let k = 0; k < cells.length; k++) w.setTile(cells[k] % lw, (cells[k] / lw) | 0, d.n0);
  if (d.vfx) w.vfx(d.vfx, d.x, d.y);
}
/** Turn the cells into `tile` after `delay` seconds (the caller announces it). */
export function floodCells(w: World, cells: readonly number[], delay: number, tile: number = Tile.Lava): void {
  if (cells.length === 0) return;
  const d = w.schedule(delay, floodNow);
  d.ref = cells;
  d.n0 = tile;
  const c = cells[cells.length >> 1];
  d.x = (c % w.layout.w) + 0.5;
  d.y = ((c / w.layout.w) | 0) + 0.5;
  d.vfx = tile === Tile.Lava ? 'explosion_lava' : null;
}

/**
 * Hostile burning ground owned by an enemy: `amount` damage per tick, harmless (and marked) for the first `arm`
 * seconds. Works without an AttackCtx (timers, death effects); a missing owner only means no kill credit.
 */
export function hostileZone(w: World, def: ZoneDef | string | undefined, owner: Actor | null, x: number, y: number, radius: number, duration: number, amount: number, abilityId: string | null, arm = 0): Zone | null {
  const d = typeof def === 'string' ? DB.zones.find(def) : def;
  if (!d) return null;
  const z = spawnZone(w, d, owner, x, y, radius, duration);
  z.team = TEAM_ENEMY;
  z.ownerPlayer = -1;
  z.amount = amount;
  z.dtype = 'fire';
  z.hf = HF.Aoe | HF.Proc;
  z.abilityId = abilityId;
  if (arm > 0) {
    z.tickT = arm;
    w.telegraph({ k: 'circle', r: z.radius }, x, y, 0, arm, true, undefined, 'danger');
  }
  return z;
}

/** Is there open fire (enemy or neutral zone tagged 'fire_field') at the point? */
export function inFireField(w: World, x: number, y: number, pad: number): boolean {
  for (let i = 0; i < w.zones.length; i++) {
    const z = w.zones[i];
    if (!z.active || !z.tags.includes('fire_field')) continue;
    if (dist2(z.x, z.y, x, y) <= (z.radius + pad) * (z.radius + pad)) return true;
  }
  return false;
}
