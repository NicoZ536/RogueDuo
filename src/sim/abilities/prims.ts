/**
 * Low-level building blocks for ability scripts: hits in shapes, projectiles, zones, delayed blasts.
 * All helpers take the CastCtx of the running cast, read talent-modified numbers from it and apply the
 * ability's tags, damage type, crit params and `st_<status>` on-hit statuses automatically.
 *
 * Param names understood by every hit: `critBonus`, `critDmgBonus`, `armorPen`, `knockback`.
 */
import { DB } from '../../data/registry';
import { ANIM_IDS, type AnimId, type ProjectileDef, type ZoneDef } from '../../data/types';
import { distToSegment, inCone } from '../../shared/math';
import { damageProp, dealDamage, hitOpt } from '../combat/damage';
import { runEffects } from '../combat/effects';
import { HF } from '../combat/flags';
import { applyHitStatuses } from '../combat/hits';
import { knockback } from '../core/collision';
import type { Actor, Delayed, Projectile, Zone } from '../core/entities';
import { DTYPE_INDEX, S } from '../core/stats';
import { World } from '../core/world';
import { synergyOnAbilityAt } from '../coop/synergy';
import { aimLobbed, spawnProjectile } from './projectiles';
import { effectiveRange } from './targeting';
import type { CastCtx } from './types';
import { spawnZone } from './zones';

// scratch arrays by nesting depth (hits can trigger effects that run other primitives)
const pools: Actor[][] = [[], [], [], [], [], []];
let depth = 0;
function acquire(): Actor[] {
  const a = pools[depth < pools.length ? depth : pools.length - 1];
  depth++;
  return a;
}
function release(): void {
  if (depth > 0) depth--;
}
/** Called once per sim step: heals the nesting counter if a script threw between acquire and release. */
export function resetPrimScratch(): void {
  depth = 0;
}

/** Homing projectiles of abilities live range / speed × this factor. */
export const HOMING_RANGE_SLACK = 1.5;

let extraCrit = 0;
/** Add crit chance to the next `hit` call only (finishers, ambushes). */
export function hitOptExtra(critBonus: number): void {
  extraCrit = critBonus;
}

/** Weight class of the running cast (includes the combo finisher), -1 when the ability is not being cast right now. */
function castWeight(c: CastCtx): number {
  return c.cast !== null && c.cast.ab === c.ab ? c.cast.weight : -1;
}

/** One direct hit of the cast's ability on `t` with `coeff` × attack damage. Returns the damage dealt. */
export function hit(c: CastCtx, t: Actor, coeff: number, extraHf = 0): number {
  const ab = c.ab;
  const pr = ab.params;
  hitOpt.critBonus = (pr.critBonus ?? 0) + extraCrit;
  extraCrit = 0;
  hitOpt.critDmgBonus = pr.critDmgBonus ?? 0;
  hitOpt.armorPen = pr.armorPen ?? 0;
  hitOpt.weight = castWeight(c);
  const dmg = dealDamage(c.w, c.actor, t, c.wd * coeff, DTYPE_INDEX[ab.dtype], ab.hf | extraHf, ab.id, ab.tags);
  if (t.alive) {
    if (ab.statuses.length > 0) applyHitStatuses(c.w, c.actor, t, ab.statuses);
    const kb = pr.knockback;
    if (kb) knockback(t, c.actor.x, c.actor.y, kb);
  }
  return dmg;
}

/** Damage destructible props inside a circle (for scripts that hit actors one by one). */
export function hitProps(c: CastCtx, x: number, y: number, r: number, coeff: number): void {
  const w = c.w;
  if (w.props.length === 0) return;
  for (let i = 0; i < w.props.length; i++) {
    const pr = w.props[i];
    if (!pr.active) continue;
    const dx = pr.x - x;
    const dy = pr.y - y;
    const rr = r + pr.radius;
    if (dx * dx + dy * dy <= rr * rr) damageProp(w, pr, c.wd * coeff, c.actor, c.ab.dtype);
  }
}

/** The ability takes effect at (x, y): check zone synergies (for scripts that hit actors one by one). */
export function reactAt(c: CastCtx, x: number, y: number, r: number): void {
  if (c.player && c.w.zones.length > 0) synergyOnAbilityAt(c.w, c.player.index, c.actor, c.ab.tags, x, y, r, null, c.ab.id);
}

/** Hit every enemy overlapping the circle. Also damages destructible props and checks zone synergies. */
export function hitCircle(c: CastCtx, x: number, y: number, r: number, coeff: number, extraHf: number = HF.Aoe): number {
  const list = acquire();
  const n = c.w.queryTargets(x, y, r, World.enemyTeam(c.actor.team), list);
  for (let i = 0; i < n; i++) hit(c, list[i], coeff, extraHf);
  release();
  hitProps(c, x, y, r, coeff);
  reactAt(c, x, y, r);
  return n;
}

/** Hit every enemy inside a cone (half angle in radians). */
export function hitArc(c: CastCtx, x: number, y: number, dir: number, r: number, half: number, coeff: number, extraHf = 0): number {
  const list = acquire();
  const n = c.w.queryTargets(x, y, r, World.enemyTeam(c.actor.team), list);
  let k = 0;
  for (let i = 0; i < n; i++) {
    const a = list[i];
    // enemies overlapping the origin are always hit (point-blank), others must be inside the cone
    const ox = a.x - x;
    const oy = a.y - y;
    const close = a.radius + 0.3;
    if (ox * ox + oy * oy > close * close && !inCone(x, y, dir, half, r, a.x, a.y, a.radius)) continue;
    hit(c, a, coeff, extraHf);
    k++;
  }
  release();
  hitProps(c, x + Math.cos(dir) * r * 0.6, y + Math.sin(dir) * r * 0.6, r * 0.55, coeff);
  reactAt(c, x + Math.cos(dir) * r * 0.5, y + Math.sin(dir) * r * 0.5, r * 0.5);
  return k;
}

/** Hit every enemy within `halfWidth` of the segment starting at (x, y) along `dir` with length `len`. */
export function hitLine(c: CastCtx, x: number, y: number, dir: number, len: number, halfWidth: number, coeff: number, extraHf = 0): number {
  const ex = x + Math.cos(dir) * len;
  const ey = y + Math.sin(dir) * len;
  const list = acquire();
  const n = c.w.queryTargets((x + ex) / 2, (y + ey) / 2, len / 2 + halfWidth, World.enemyTeam(c.actor.team), list);
  let k = 0;
  for (let i = 0; i < n; i++) {
    const a = list[i];
    if (distToSegment(a.x, a.y, x, y, ex, ey) > halfWidth + a.radius) continue;
    hit(c, a, coeff, extraHf);
    k++;
  }
  release();
  hitProps(c, ex, ey, halfWidth + 0.3, coeff);
  reactAt(c, (x + ex) / 2, (y + ey) / 2, Math.max(halfWidth, len * 0.25));
  return k;
}

/** Length of a ray from (x, y) along `dir` until a shot blocker, at most `max`. */
export function rayLength(w: World, x: number, y: number, dir: number, max: number): number {
  const cx = Math.cos(dir);
  const cy = Math.sin(dir);
  for (let d = 0.3; d < max; d += 0.3) {
    if (w.shotBlocked(x + cx * d, y + cy * d)) return d;
  }
  return max;
}

const warned = new Set<string>();
function missing(kind: string, id: string): null {
  if (!warned.has(id)) {
    warned.add(id);
    console.warn(`[sim] ability script references unknown ${kind} "${id}"`);
  }
  return null;
}
export function projDef(id: string): ProjectileDef | null {
  return DB.projectiles.find(id) ?? missing('projectile', id);
}
export function zoneDef(id: string): ZoneDef | null {
  return DB.zones.find(id) ?? missing('zone', id);
}

/**
 * Fire a projectile of the cast's ability. Carries tags, damage type, crit params, knockback and on-hit
 * statuses. Lobbed projectiles need `aimLobbed(p, x, y)` (done automatically by `shootAt`).
 * Lifetime = ability range (incl. the range stat for non-melee abilities) / projectile speed; abilities with
 * range 0 and projectiles spawned by EffectOps keep ProjectileDef.lifetime.
 */
export function shoot(c: CastCtx, def: ProjectileDef, dir: number, coeff: number): Projectile {
  const ab = c.ab;
  const a = c.actor;
  const p = spawnProjectile(c.w, def, a, a.x, a.y, dir, c.wd * coeff, ab.dtype);
  // binding: the flight distance of ability projectiles is the ability's (modded) range, not ProjectileDef.lifetime
  const range = effectiveRange(a, ab);
  if (range > 0 && !p.lobbed && p.speed > 0) {
    let life = range / p.speed;
    if (p.returns) life *= 2; // turns around at the end of the range
    else if (p.homing > 0) life *= HOMING_RANGE_SLACK; // curved paths need some slack
    p.life = p.maxLife = life;
  }
  p.hf = ab.hf;
  p.abilityId = ab.id;
  p.tags = mergedTags(ab.tags, def);
  p.statuses = ab.statuses.length > 0 ? ab.statuses : null;
  p.critBonus = ab.params.critBonus ?? 0;
  p.critDmgBonus = ab.params.critDmgBonus ?? 0;
  p.knockback = ab.params.knockback ?? 0;
  p.weight = castWeight(c);
  p.vfxImpact = ab.def.vfx?.impact ?? null;
  p.scale = c.scale;
  return p;
}

const tagCache = new WeakMap<readonly string[], Map<ProjectileDef, readonly string[]>>();
/** Ability tags ∪ ProjectileDef tags (synergies and tag conditions see both). Cached per (ability, def). */
function mergedTags(abTags: readonly string[], def: ProjectileDef): readonly string[] {
  if (!def.tags || def.tags.length === 0) return abTags;
  let byDef = tagCache.get(abTags);
  if (!byDef) {
    byDef = new Map();
    tagCache.set(abTags, byDef);
  }
  let merged = byDef.get(def);
  if (!merged) {
    const extra = def.tags.filter((t) => !abTags.includes(t));
    merged = extra.length > 0 ? abTags.concat(extra) : abTags;
    byDef.set(def, merged);
  }
  return merged;
}

/** Fire towards a point; lobbed projectiles land exactly there. */
export function shootAt(c: CastCtx, def: ProjectileDef, x: number, y: number, coeff: number): Projectile {
  const a = c.actor;
  const dir = x !== a.x || y !== a.y ? Math.atan2(y - a.y, x - a.x) : c.dir;
  const p = shoot(c, def, dir, coeff);
  if (p.lobbed) aimLobbed(p, x, y);
  return p;
}

/**
 * Spawn a zone of the cast's ability. `coeff` > 0 sets the per-tick base damage for the ZoneDef's damage ops
 * without their own coeff (or an implicit damage tick if the def has no enemyTick).
 */
export function zoneAt(c: CastCtx, def: ZoneDef, x: number, y: number, radius = 0, duration = 0, coeff = 0): Zone {
  const z = spawnZone(c.w, def, c.actor, x, y, radius, duration);
  z.amount = coeff > 0 ? c.wd * coeff : -1;
  z.dtype = c.ab.dtype;
  z.hf = (c.ab.hf & ~(HF.Basic | HF.Melee)) | HF.Aoe | HF.Proc;
  z.abilityId = c.ab.id;
  z.scale = c.scale;
  return z;
}

/**
 * Apply the zone-related ability params that override ZoneDef numbers beyond radius / duration / coeff:
 * `tickInterval` (seconds), `healPct` (→ `pctMaxHp` of heal ticks), `healCoeff` (→ `coeff` of heal ticks).
 * Called by the generic `zone` script; class scripts that place zones with `zoneAt` call it themselves.
 */
export function applyZoneParams(c: CastCtx, z: Zone): void {
  const pr = c.ab.params;
  const ti = pr.tickInterval;
  if (ti !== undefined && ti > 0) {
    z.tickInterval = ti;
    if (z.tickT > ti) z.tickT = ti;
  }
  if (pr.healPct !== undefined && pr.healPct > 0) z.healPct = pr.healPct;
  if (pr.healCoeff !== undefined && pr.healCoeff > 0) z.healCoeff = pr.healCoeff;
}

/**
 * Opt-in for zones whose damage ticks should count as direct hits of the creating ability (onHit / onSkillHit of
 * the owner, resource per hit, ultimate charge). Default: zone ticks are procs.
 */
export function zoneTicksAsHits(z: Zone): void {
  z.hf = (z.hf & ~HF.Proc) | HF.TickHit;
}

/** DelayedFn: area damage at the stored position (see scheduleBlast). */
export function blastNow(w: World, d: Delayed): void {
  if (d.teleId) w.telegraphEnd(d.teleId);
  const src = d.srcId ? w.getAlive(d.srcId) : null;
  const dt = DTYPE_INDEX[d.dtype];
  const list = acquire();
  const n = w.queryTargets(d.x, d.y, d.radius, World.enemyTeam(d.team), list);
  for (let i = 0; i < n; i++) {
    const a = list[i];
    hitOpt.critBonus = d.n0;
    hitOpt.critDmgBonus = d.n1;
    hitOpt.weight = d.weight;
    hitOpt.dirX = a.x - d.x; // away from the centre of the blast
    hitOpt.dirY = a.y - d.y;
    dealDamage(w, src, a, d.amount, dt, d.hf, d.abilityId, d.tags);
    if (!a.alive) continue;
    if (d.statuses) applyHitStatuses(w, src, a, d.statuses);
    if (d.knockback) knockback(a, d.x, d.y, d.knockback);
  }
  release();
  for (let i = 0; i < w.props.length; i++) {
    const pr = w.props[i];
    if (!pr.active) continue;
    const dx = pr.x - d.x;
    const dy = pr.y - d.y;
    if (dx * dx + dy * dy <= (d.radius + pr.radius) * (d.radius + pr.radius)) damageProp(w, pr, d.amount, src, d.dtype);
  }
  if (d.vfx) w.vfx(d.vfx, d.x, d.y, d.dir, d.radius);
  if (d.ownerPlayer >= 0 && d.tags) synergyOnAbilityAt(w, d.ownerPlayer, src, d.tags, d.x, d.y, d.radius, null, d.abilityId);
  if (d.ops) runEffects(w, d.ops, src, null, d.x, d.y, d.scale, d.hf | HF.Proc, d.abilityId, -1, -1, d.team);
  const then = d.ref as ((w: World, d: Delayed) => void) | null;
  if (then) then(w, d);
}

/**
 * Telegraphed area hit after `delay` seconds. Returns the pooled Delayed so scripts can attach follow-ups:
 * `d.ops` (EffectOps run at the impact point) or `d.ref` (a module-level function `(w, d) => void`).
 */
export function scheduleBlast(c: CastCtx, delay: number, x: number, y: number, r: number, coeff: number, vfx: string | null = null): Delayed {
  const ab = c.ab;
  const a = c.actor;
  const d = c.w.schedule(delay, blastNow);
  d.srcId = a.id;
  d.ownerPlayer = a.ownerPlayer;
  d.team = a.team;
  d.x = x;
  d.y = y;
  d.dir = c.dir;
  d.radius = r;
  d.amount = c.wd * coeff;
  d.dtype = ab.dtype;
  d.hf = ab.hf | HF.Aoe;
  d.abilityId = ab.id;
  d.tags = ab.tags;
  d.statuses = ab.statuses.length > 0 ? ab.statuses : null;
  d.knockback = ab.params.knockback ?? 0;
  d.weight = castWeight(c);
  d.n0 = ab.params.critBonus ?? 0;
  d.n1 = ab.params.critDmgBonus ?? 0;
  d.scale = c.scale;
  d.vfx = vfx ?? ab.def.vfx?.impact ?? `explosion_${ab.dtype}`;
  d.ability = ab.def;
  if (delay > 0.05) d.teleId = c.w.telegraph({ k: 'circle', r }, x, y, 0, delay, a.team !== 0, undefined, a.team !== 0 ? 'danger' : undefined);
  return d;
}

/** Apply the ability's `self_<status>` / `ally_<status>` params (see build/ability.ts). */
export function applySelfStatuses(c: CastCtx): void {
  const ab = c.ab;
  const a = c.actor;
  if (ab.selfStatuses.length > 0) applyHitStatuses(c.w, a, a, ab.selfStatuses);
  if (ab.allyStatuses.length > 0) {
    applyHitStatuses(c.w, a, a, ab.allyStatuses);
    const partner = a.ownerPlayer >= 0 ? c.w.partnerOf(a.ownerPlayer) : null;
    if (partner && partner.up) {
      const r = c.p('allyRange', 12);
      const dx = partner.actor.x - a.x;
      const dy = partner.actor.y - a.y;
      if (dx * dx + dy * dy <= r * r) applyHitStatuses(c.w, a, partner.actor, ab.allyStatuses);
    }
  }
}

/**
 * Override the animation of the running cast (call in `begin`). The engine default: basic attacks whose
 * AbilityDef.anim is 'attack1' play attack1 / attack2 / attack3 for combo steps 0 / 1 / 2+; everything else plays
 * AbilityDef.anim. Scripts with other per-step animations (heavy finisher, shield bash …) set them here.
 */
export function castAnim(c: CastCtx, anim: AnimId): void {
  const i = ANIM_IDS.indexOf(anim);
  if (i >= 0) c.actor.anim = i;
}

/** Caster's max hp (for shield / heal params expressed as a fraction of it). */
export function casterMaxHp(c: CastCtx): number {
  return c.actor.stats[S.maxHp];
}
