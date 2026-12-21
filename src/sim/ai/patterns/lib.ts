/**
 * Building blocks of the attack pattern library (on top of enemies/patterns.ts):
 *   - param helpers with aliases, cached status lists
 *   - telegraphed delayed blasts / line strikes that are independent of the attacker's state machine
 *     (pooled `Delayed` timers, module-level callbacks, no closures)
 *   - "bound" timers: scheduled during a windup and cancelled when the windup is interrupted
 *   - expanding shock waves, target prediction, room clamping, player enumeration
 */
import { DB } from '../../../data/registry';
import type { EnemyAttackDef, ZoneDef } from '../../../data/types';
import { SIM_DT, STATUS_IDS } from '../../../shared/ids';
import { distToSegment } from '../../../shared/math';
import { EntKind, type TelegraphShape } from '../../api';
import { spawnZone } from '../../abilities/zones';
import { dealDamage } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { applyHitStatuses } from '../../combat/hits';
import { knockback } from '../../core/collision';
import { TEAM_ENEMY, TEAM_PLAYER, type Actor, type Delayed, type StatusOnHit, type Zone } from '../../core/entities';
import { DTYPE_INDEX } from '../../core/stats';
import type { World } from '../../core/world';
import { enemyHitTeam } from '../../enemies/patterns';
import type { AttackCtx } from '../../enemies/types';

export const DEG = Math.PI / 180;
const scratch: Actor[] = [];

/** Param with one alias (content written against slightly different names keeps working). */
export function pp(c: AttackCtx, name: string, alias: string, dflt: number): number {
  const p = c.atk.params;
  const v = p[name];
  if (v !== undefined) return v;
  const a = p[alias];
  return a === undefined ? dflt : a;
}

const statusCache = new Map<EnemyAttackDef, readonly StatusOnHit[] | null>();
/** EnemyAttackDef.status as a (cached) StatusOnHit list for projectiles, zones and delayed blasts. */
export function atkStatuses(atk: EnemyAttackDef): readonly StatusOnHit[] | null {
  let st = statusCache.get(atk);
  if (st === undefined) {
    const s = atk.status;
    st = s ? [{ status: s.id, idx: STATUS_IDS.indexOf(s.id), chance: s.chance, duration: s.duration ?? 0, stacks: s.stacks ?? 1 }] : null;
    statusCache.set(atk, st);
  }
  return st;
}

/** Telegraph style of an attacker. */
export function teleStyle(e: Actor): 'danger' | 'boss' {
  return e.boss || e.miniboss ? 'boss' : 'danger';
}

/** Emit a hostile telegraph that is NOT tracked in ai.teleId (the caller ends it). 0 when suppressed. */
export function freeTelegraph(c: AttackCtx, shape: TelegraphShape, x: number, y: number, dir: number, dur: number, follow = 0): number {
  if (c.atk.telegraph === 'none') return 0;
  return c.w.telegraph(shape, x, y, dir, dur, true, follow || undefined, teleStyle(c.e));
}

/** Keep a ground point inside the room (one cell away from the border). */
export function clampX(w: World, x: number): number {
  return x < 1.2 ? 1.2 : x > w.layout.w - 1.2 ? w.layout.w - 1.2 : x;
}
export function clampY(w: World, y: number): number {
  return y < 1.2 ? 1.2 : y > w.layout.h - 1.2 ? w.layout.h - 1.2 : y;
}

/** Living, targetable player actors (not summons). Returns the count; `out` is overwritten. */
export function playerTargets(w: World, out: Actor[]): number {
  let n = 0;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (p && p.actor.alive && !p.actor.downed && p.actor.targetable) out[n++] = p.actor;
  }
  out.length = n;
  return n;
}

/** Length of a ray from (x, y) along `dir` until it hits a shot blocker (at most `max`). */
export function rayLen(w: World, x: number, y: number, dir: number, max: number): number {
  const cx = Math.cos(dir);
  const cy = Math.sin(dir);
  for (let d = 0.4; d < max; d += 0.4) if (w.shotBlocked(x + cx * d, y + cy * d)) return d;
  return max;
}

// ── delayed blasts ───────────────────────────────────────────────────────────────────────────────────────────

/** Marker for timers that belong to a running windup (Delayed.tags). */
const BOUND: readonly string[] = Object.freeze(['windup']);

function blastFire(w: World, d: Delayed): void {
  if (d.teleId) w.telegraphEnd(d.teleId);
  const src = w.getAlive(d.srcId);
  if (!src) return; // the attacker fell: pending strikes fizzle
  if (d.amount > 0) {
    const n = w.queryTargets(d.x, d.y, d.radius, d.team, scratch);
    const dt = DTYPE_INDEX[d.dtype];
    for (let i = 0; i < n; i++) {
      const t = scratch[i];
      if (t === src) continue;
      dealDamage(w, src, t, d.amount, dt, d.hf, d.abilityId, null);
      if (d.statuses && t.alive) applyHitStatuses(w, src, t, d.statuses);
      if (d.knockback > 0) knockback(t, d.x, d.y, d.knockback);
    }
  }
  if (d.vfx) w.vfx(d.vfx, d.x, d.y, 0, d.radius);
  const zd = d.ref as ZoneDef | null;
  if (zd) {
    const z = spawnZone(w, zd, src, d.x, d.y, d.n2, d.n1);
    z.team = TEAM_ENEMY;
    if (d.n0 > 0) z.amount = d.n0;
    z.dtype = d.dtype;
    z.hf = HF.Aoe | HF.Proc;
    z.abilityId = d.abilityId;
  }
}

function fillBlast(c: AttackCtx, d: Delayed, x: number, y: number, r: number, mul: number, hf: number): void {
  const e = c.e;
  const atk = c.atk;
  d.srcId = e.id;
  d.team = enemyHitTeam(e);
  d.x = x;
  d.y = y;
  d.radius = r;
  d.amount = c.amount * mul;
  d.dtype = atk.dtype;
  d.hf = hf;
  d.abilityId = atk.id;
  d.statuses = atkStatuses(atk);
  d.vfx = atk.vfx ?? `explosion_${atk.dtype}`;
  d.knockback = c.p('knockback');
}

/**
 * Telegraphed circle that explodes after `delay` seconds — independent of the attacker's state (it only fizzles
 * if the attacker dies). `mul` scales the attack damage (0 = no hit, e.g. for pure zone drops).
 * With `zone` the blast leaves that zone behind (tick damage = attack damage × zoneMul).
 * `bound`: cancelled if the attacker's windup is interrupted (see cancelBound).
 */
export function scheduleBlast(
  c: AttackCtx,
  delay: number,
  x: number,
  y: number,
  r: number,
  mul = 1,
  bound = false,
  zone: ZoneDef | null = null,
  zoneMul = 0.3,
  zoneDuration = 0,
  zoneRadius = 0,
): Delayed {
  const d = c.w.schedule(delay, blastFire);
  fillBlast(c, d, x, y, r, mul, HF.Aoe);
  d.teleId = freeTelegraph(c, { k: 'circle', r }, x, y, 0, delay);
  if (bound) d.tags = BOUND;
  if (zone) {
    d.ref = zone;
    d.n0 = c.amount * zoneMul;
    d.n1 = zoneDuration;
    d.n2 = zoneRadius;
  }
  return d;
}

function linesFire(w: World, d: Delayed): void {
  if (d.teleId) w.telegraphEnd(d.teleId);
  const src = w.getAlive(d.srcId);
  if (!src) return;
  const len = d.n0;
  const arms = Math.max(1, d.n1);
  const half = d.radius;
  const n = w.queryTargets(d.x, d.y, len + half, d.team, scratch);
  const dt = DTYPE_INDEX[d.dtype];
  for (let i = 0; i < n; i++) {
    const t = scratch[i];
    if (t === src) continue;
    let inside = false;
    for (let k = 0; k < arms && !inside; k++) {
      const a = d.dir + (k * Math.PI * 2) / arms;
      inside = distToSegment(t.x, t.y, d.x, d.y, d.x + Math.cos(a) * len, d.y + Math.sin(a) * len) <= half + t.radius;
    }
    if (!inside) continue;
    dealDamage(w, src, t, d.amount, dt, d.hf, d.abilityId, null);
    if (d.statuses && t.alive) applyHitStatuses(w, src, t, d.statuses);
    if (d.knockback > 0) knockback(t, d.x, d.y, d.knockback);
  }
  if (d.vfx) for (let k = 0; k < arms; k++) w.vfx(d.vfx, d.x, d.y, d.dir + (k * Math.PI * 2) / arms, len);
}

/**
 * Telegraphed line strike(s) after `delay`: `arms` lines of `len` × `width` starting at (x, y), the first along
 * `dir`, the others evenly rotated (arms = 2 → a line through the point, 4 → a cross).
 */
export function scheduleLines(c: AttackCtx, delay: number, x: number, y: number, dir: number, len: number, width: number, arms = 1, mul = 1, bound = false): Delayed {
  const d = c.w.schedule(delay, linesFire);
  fillBlast(c, d, x, y, width / 2, mul, HF.Aoe);
  d.vfx = c.atk.vfx ?? `line_${c.atk.dtype}`;
  d.dir = dir;
  d.n0 = len;
  d.n1 = arms;
  if (c.atk.telegraph !== 'none') {
    // one telegraph per arm; the first id is ended by the timer, the others simply run out
    for (let k = 0; k < arms; k++) {
      const id = c.w.telegraph({ k: 'rect', len, width }, x, y, dir + (k * Math.PI * 2) / arms, delay, true, undefined, teleStyle(c.e));
      if (k === 0) d.teleId = id;
    }
  }
  if (bound) d.tags = BOUND;
  return d;
}

/** Cancel the bound timers of an interrupted windup (removes their telegraphs). */
export function cancelBound(c: AttackCtx): void {
  const list = c.w.delayed;
  const id = c.e.id;
  for (let i = 0; i < list.length; i++) {
    const d = list[i];
    if (!d.fn || d.srcId !== id || d.tags !== BOUND) continue;
    if (d.teleId) c.w.telegraphEnd(d.teleId);
    d.fn = null;
  }
}

/** Release the bound timers at the hit moment: from now on they only fizzle if the attacker dies. */
export function unbind(c: AttackCtx): void {
  const list = c.w.delayed;
  const id = c.e.id;
  for (let i = 0; i < list.length; i++) {
    const d = list[i];
    if (d.fn && d.srcId === id && d.tags === BOUND) d.tags = null;
  }
}

/** Shared `end` handler for patterns that schedule bound timers in `begin`. */
export function endBound(c: AttackCtx, interrupted: boolean): void {
  if (interrupted) cancelBound(c);
}

// ── expanding shock waves ────────────────────────────────────────────────────────────────────────────────────

function waveStep(w: World, d: Delayed): void {
  const src = w.getAlive(d.srcId);
  if (!src) return;
  const prev = d.n0;
  const cur = prev + d.n1 * SIM_DT;
  const n = w.queryTargets(d.x, d.y, cur + 0.5, d.team, scratch);
  const dt = DTYPE_INDEX[d.dtype];
  const gaps = d.scale;
  for (let i = 0; i < n; i++) {
    const t = scratch[i];
    if (t === src) continue;
    const dx = t.x - d.x;
    const dy = t.y - d.y;
    // the front reaches the near edge of the target exactly once
    const edge = Math.sqrt(dx * dx + dy * dy) - t.radius;
    if (edge <= prev || edge > cur) continue;
    if (gaps > 0) {
      // safe wedges: `gaps` openings of width d.n3 (rad), the first centred on d.dir
      const step = (Math.PI * 2) / gaps;
      let rel = (Math.atan2(dy, dx) - d.dir) % step;
      if (rel < 0) rel += step;
      if (rel > step / 2) rel = step - rel;
      if (rel <= d.n3 / 2) continue;
    }
    dealDamage(w, src, t, d.amount, dt, d.hf, d.abilityId, null);
    if (d.statuses && t.alive) applyHitStatuses(w, src, t, d.statuses);
    if (d.knockback > 0) knockback(t, d.x, d.y, d.knockback);
  }
  d.n0 = cur;
  if (cur < d.n2) {
    // re-arm: the timer stays in the world's list and fires again next tick
    d.fn = waveStep;
    d.t = 0;
  }
}

/**
 * Start a shock wave: a ring front expanding from `inner` to `radius` at `speed` m/s. Every target is hit
 * once, at the moment the front reaches it — invulnerability frames (a dash) at that moment avoid it.
 * `gaps` > 0 leaves that many safe wedges of `gapRad` radians (the first one centred on `gapDir`).
 */
export function startWave(c: AttackCtx, x: number, y: number, inner: number, radius: number, speed: number, delay = 0, mul = 1, gaps = 0, gapRad = 0, gapDir = 0): Delayed {
  const d = c.w.schedule(delay, waveStep);
  fillBlast(c, d, x, y, radius, mul, HF.Aoe);
  d.vfx = null;
  d.dir = gapDir;
  d.n0 = inner;
  d.n1 = speed;
  d.n2 = radius;
  d.n3 = gapRad;
  d.scale = gaps;
  return d;
}

/** Hostile zone bookkeeping: number of living zones of a def owned by an actor. */
export function countZones(w: World, ownerId: number, def: ZoneDef): number {
  let n = 0;
  for (let i = 0; i < w.zones.length; i++) {
    const z: Zone = w.zones[i];
    if (z.active && z.ownerId === ownerId && z.def === def) n++;
  }
  return n;
}

/** Zone def of an attack (EnemyAttackDef.zone) or a fallback id; undefined when neither is registered. */
export function atkZone(atk: EnemyAttackDef, fallback: string): ZoneDef | undefined {
  return DB.zones.find(atk.zone) ?? DB.zones.find(fallback);
}

/** Living enemies spawned by `owner` (EnemyDef summons). */
export function countAdds(w: World, ownerId: number): number {
  let n = 0;
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (a.alive && a.kind === EntKind.Enemy && a.spawnedBy === ownerId) n++;
  }
  return n;
}

export { TEAM_PLAYER };
