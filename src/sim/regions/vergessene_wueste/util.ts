/** Helpers shared by the scripts of Die vergessene Wüste (hazards, patterns, enemies, mechanics). */
import { DB } from '../../../data/registry';
import type { StatMod } from '../../../data/types';
import { SIM_DT, type DamageType } from '../../../shared/ids';
import { Tile, type RoomLayout } from '../../api';
import { knockback, hasLos, teleportActor } from '../../core/collision';
import { dealDamage } from '../../combat/damage';
import { HF } from '../../combat/flags';
import type { Actor, PropEnt } from '../../core/entities';
import { DTYPE_INDEX } from '../../core/stats';
import type { World } from '../../core/world';
import { AI_ACTIVE } from '../../enemies/ai';
import { propHpMul } from '../../enemies/scaling';
import { spawnEnemy } from '../../enemies/spawn';
import type { Point } from '../../world/grid';

export const REGION_ID = 'vergessene_wueste';
export const DEG = Math.PI / 180;
/** Turquoise of the region (lights). */
export const TURQUOISE = 0x3fd0c0;
/** Engine idle turn rate in rad/s that AiState.turnMul scales (enemies/ai.ts). */
export const ENGINE_TURN = 8;

export function dist2(ax: number, ay: number, bx: number, by: number): number {
  return (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
}
export function angleGap(a: number, b: number): number {
  let d = Math.abs(a - b) % (Math.PI * 2);
  if (d > Math.PI) d = Math.PI * 2 - d;
  return d;
}
export function hasTag(e: Actor, tag: string): boolean {
  const t = e.enemyDef ? e.enemyDef.tags : undefined;
  return !!t && t.includes(tag);
}
/** EnemyDef.ai.params value with a default. */
export function param(e: Actor, name: string, dflt = 0): number {
  const p = e.enemyDef ? e.enemyDef.ai.params : undefined;
  return p && p[name] !== undefined ? p[name] : dflt;
}
export function tagOf(w: World, name: string): Point {
  return w.layout.tags[name] ?? w.layout.tags.center ?? { x: w.layout.w / 2, y: w.layout.h / 2 };
}

const statCache = new Map<string, StatMod[]>();
/** A cached one-line stat list for addBuff. */
export function mod(stat: StatMod['stat'], op: StatMod['op'], value: number): StatMod[] {
  const key = `${stat}:${op}:${value}`;
  let s = statCache.get(key);
  if (!s) {
    s = [{ stat, op, value }];
    statCache.set(key, s);
  }
  return s;
}

/** Leaping, dashing or otherwise invulnerable by movement: telegraphed grabs and strikes miss. */
export function dodging(a: Actor): boolean {
  return a.invulnT > 0 || (a.player !== null && a.player.dashT > 0);
}
/** Moves in a rush right now (dash, charge, leap). */
export function rushing(a: Actor): boolean {
  if (a.player) return a.player.dashT > 0;
  const ai = a.ai;
  if (!ai || ai.state !== AI_ACTIVE || !a.enemyDef) return false;
  const pat = a.enemyDef.attacks[ai.atkIdx]?.pattern;
  return pat === 'charge' || pat === 'leap' || pat === 'vw_roller' || pat === 'vw_horned_charge';
}

/** Damage as a share of the victim's max hp (bosses, wardens and elites take a tenth). */
export function pctHit(w: World, a: Actor, pct: number, dtype: DamageType = 'physical', hf: number = HF.Unavoidable | HF.NoReact | HF.Proc | HF.NoCrit, src: Actor | null = null, abilityId: string | null = null): number {
  if (!(pct > 0) || !a.alive) return 0;
  const k = a.boss || a.miniboss || a.elite ? 0.1 : 1;
  return dealDamage(w, src, a, pct * k * a.maxHp, DTYPE_INDEX[dtype], hf | HF.NoScale, abilityId, null);
}

// ── tall props: cover, wind shadow ───────────────────────────────────────────

interface Tall {
  count: number;
  idx: number[];
  r: number[];
}
const tallCache = new WeakMap<RoomLayout, Tall>();
function tallOf(l: RoomLayout): Tall {
  let t = tallCache.get(l);
  if (t && t.count === l.props.length) return t;
  t = { count: l.props.length, idx: [], r: [] };
  for (let i = 0; i < l.props.length; i++) {
    const def = DB.props.find(l.props[i].def);
    if (!def || !def.tall || def.radius <= 0) continue;
    t.idx.push(i);
    t.r.push(def.radius * l.props[i].scale);
  }
  tallCache.set(l, t);
  return t;
}
export function propAlive(w: World, index: number): boolean {
  const p = w.layout.props[index];
  return !!p && (p.ent === 0 || !w.deadProps.has(p.ent));
}
/** Number of tall props still standing. */
export function tallCount(w: World): number {
  const t = tallOf(w.layout);
  let n = 0;
  for (let k = 0; k < t.idx.length; k++) if (propAlive(w, t.idx[k])) n++;
  return n;
}

/**
 * Is (x, y) in the lee of a tall prop while the wind blows towards `dir`? The shadow is a rectangle of `length`
 * metres behind the prop, as wide as its diameter × `width`. `walls`: rock and houses within `length` metres on
 * the windward side shelter as well.
 */
export function windShadow(w: World, x: number, y: number, dir: number, length: number, width: number, walls: boolean): boolean {
  const cx = Math.cos(dir);
  const cy = Math.sin(dir);
  const t = tallOf(w.layout);
  const props = w.layout.props;
  for (let k = 0; k < t.idx.length; k++) {
    const p = props[t.idx[k]];
    const rx = x - p.x;
    const ry = y - p.y;
    const along = rx * cx + ry * cy;
    if (along < 0 || along > t.r[k] + length) continue;
    if (Math.abs(-rx * cy + ry * cx) > t.r[k] * width) continue;
    if (p.ent === 0 || !w.deadProps.has(p.ent)) return true;
  }
  if (walls) for (let d = 0.6; d <= length; d += 0.6) if (w.tile(x - cx * d, y - cy * d) === Tile.Wall) return true;
  return false;
}

/** Walls and every standing tall prop between two points (destructible ones included, unlike `hasLos`). */
export function covered(w: World, ax: number, ay: number, bx: number, by: number): boolean {
  if (!hasLos(w, ax, ay, bx, by)) return true;
  const t = tallOf(w.layout);
  const props = w.layout.props;
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  if (l2 < 0.01) return false;
  for (let k = 0; k < t.idx.length; k++) {
    const p = props[t.idx[k]];
    const u = ((p.x - ax) * dx + (p.y - ay) * dy) / l2;
    if (u <= 0.02 || u >= 0.98) continue;
    const px = ax + dx * u - p.x;
    const py = ay + dy * u - p.y;
    if (px * px + py * py < t.r[k] * t.r[k] && (p.ent === 0 || !w.deadProps.has(p.ent))) return true;
  }
  return false;
}
/** Free length of a ray until a wall or any tall prop. */
export function openRay(w: World, x: number, y: number, dir: number, max: number): number {
  const cx = Math.cos(dir);
  const cy = Math.sin(dir);
  let best = max;
  for (let d = 0.4; d < max; d += 0.4) {
    if (w.shotBlocked(x + cx * d, y + cy * d)) {
      best = d;
      break;
    }
  }
  const t = tallOf(w.layout);
  for (let k = 0; k < t.idx.length; k++) {
    const p = w.layout.props[t.idx[k]];
    const rx = p.x - x;
    const ry = p.y - y;
    const along = rx * cx + ry * cy;
    if (along <= 0 || along - t.r[k] >= best || Math.abs(-rx * cy + ry * cx) >= t.r[k]) continue;
    if (p.ent === 0 || !w.deadProps.has(p.ent)) best = Math.max(0.4, along - t.r[k]);
  }
  return best;
}

// ── props that move ──────────────────────────────────────────────────────────

/** The destructible / moving entity of a layout prop. */
export function propEnt(w: World, index: number): PropEnt | null {
  for (let i = 0; i < w.props.length; i++) if (w.props[i].active && w.props[i].propIndex === index) return w.props[i];
  return null;
}
/** Give a static prop an entity, so that it shows up in snapshots and can move. Players cannot break it. */
export function bindProp(w: World, index: number): PropEnt | null {
  const inst = w.layout.props[index];
  const def = inst ? DB.props.find(inst.def) : undefined;
  if (!inst || !def) return null;
  let p = propEnt(w, index);
  if (!p) {
    p = w.spawnProp();
    p.def = def;
    p.defIndex = DB.props.index(def.id);
    p.x = inst.x;
    p.y = inst.y;
    p.radius = Math.max(0.3, def.radius * inst.scale);
    p.propIndex = index;
    inst.ent = p.id;
  }
  p.facing = inst.rot;
  p.hp = p.maxHp = 1e9;
  return p;
}
export function moveProp(w: World, index: number, x: number, y: number, rot: number, announce: boolean): void {
  const inst = w.layout.props[index];
  inst.x = x;
  inst.y = y;
  inst.rot = rot;
  const p = propEnt(w, index);
  if (p) {
    p.x = x;
    p.y = y;
    p.facing = rot;
  }
  if (announce) w.emit({ t: 'propMove', index, x, y, rot });
}
/** The prop breaks (whatever its hit points). */
export function breakProp(w: World, index: number): void {
  const p = propEnt(w, index);
  if (!p) return;
  p.active = false;
  w.deadProps.add(p.id);
  w.vfx('shatter_physical_wood', p.x, p.y, 0, p.radius);
  w.emit({ t: 'death', ent: p.id, kind: 7, def: p.defIndex, x: p.x, y: p.y, elite: false, boss: false });
}
/** Place a new destructible prop at run time (brood urns, egg sacs that grow back). `hpMul` replaces the level scaling. */
export function placeProp(w: World, defId: string, x: number, y: number, hpMul?: number): PropEnt | null {
  const def = DB.props.find(defId);
  if (!def || !def.destructible) return null;
  const l = w.layout;
  const p = w.spawnProp();
  p.def = def;
  p.defIndex = DB.props.index(def.id);
  p.x = x;
  p.y = y;
  p.radius = def.radius;
  p.hp = p.maxHp = Math.max(1, Math.round(def.destructible.hp * (hpMul ?? propHpMul(def, w.enemyLevel))));
  p.propIndex = l.props.length;
  l.props.push({ def: defId, x, y, rot: 0, scale: 1, variant: p.id & 255, ent: p.id });
  w.vfx('spawn_sand_urn', x, y, 0, def.radius);
  return p;
}

// ── summoned units ───────────────────────────────────────────────────────────

/** Actor.spawnedBy of units without a living summoner (urns, props): worth nothing, like every summon. */
export const NO_OWNER = -1;
/** Summoned unit: no xp, no loot (see `noSpoils` in ./enemies). Level = the summoner's, else the room's. */
export function spawnAdd(w: World, id: string, x: number, y: number, owner: Actor | null, delay = 0.6): Actor | null {
  const diff = DB.difficulties.find(w.difficultyId);
  const level = owner ? owner.level - (diff ? (diff.enemyLevelBonus ?? 0) : 0) : undefined;
  const a = spawnEnemy(w, id, x, y, { level, spawnDelay: delay, how: 'burrow', spawnedBy: owner ? owner.id : NO_OWNER });
  if (a) a.xp = 0;
  return a;
}
/** Throw a unit `metres` away from a point (respects its push resistance). */
export function fling(a: Actor, fromX: number, fromY: number, metres: number): void {
  if (metres > 0) knockback(a, fromX, fromY, metres * 9);
}
/** Put a player at `dist` metres in front of (x, y), as far as the ground allows. */
export function spitOut(w: World, a: Actor, x: number, y: number, dir: number, dist: number): void {
  for (let d = dist; d > 1; d -= 0.5) {
    const px = x + Math.cos(dir) * d;
    const py = y + Math.sin(dir) * d;
    const t = w.tile(px, py);
    if (t !== Tile.Wall && t !== Tile.Pit && t !== Tile.Void) {
      teleportActor(w, a, px, py);
      return;
    }
  }
  teleportActor(w, a, tagOf(w, 'center').x, tagOf(w, 'center').y);
}
/** Seconds per tick (alias, scripts without a dt argument). */
export const DT = SIM_DT;
