/**
 * Per-player runtime state and shared helpers of the Nekromant scripts. The state hangs on the PlayerState through a
 * WeakMap (one object per player, no allocation in the tick).
 */
import type { SummonDef } from '../../../data/types';
import { DAMAGE_TYPES, STATUS_IDS } from '../../../shared/ids';
import { EntKind } from '../../api';
import type { CastCtx } from '../../abilities/types';
import type { ResolvedAbility } from '../../build/ability';
import { damageProp, dealDamage, hitOpt } from '../../combat/damage';
import { HF } from '../../combat/flags';
import { landHit } from '../../combat/hits';
import type { Actor } from '../../core/entities';
import { DTYPE_INDEX, S } from '../../core/stats';
import { World } from '../../core/world';
import { synergyOnAbilityAt } from '../../coop/synergy';
import type { PlayerState } from '../../players/player';

export const CURSE = STATUS_IDS.indexOf('curse');
export const SOULROT = STATUS_IDS.indexOf('soulrot');
export const ROOT = STATUS_IDS.indexOf('root');
export const WEAKEN = STATUS_IDS.indexOf('weaken');
export const SILENCE = STATUS_IDS.indexOf('silence');
export const SLOW = STATUS_IDS.indexOf('slow');
export const STUN = STATUS_IDS.indexOf('stun');
export const FEAR = STATUS_IDS.indexOf('fear');
export const MARK = STATUS_IDS.indexOf('mark');
export const UNSTOPPABLE = STATUS_IDS.indexOf('unstoppable');
export const SHADOW = DAMAGE_TYPES.indexOf('shadow');
export const SOUL = DAMAGE_TYPES.indexOf('soul');

/** One undead minion that marches along into the next room. */
export class CarryEntry {
  /** Entity id of the unit (0 = free entry). */
  id = 0;
  def: SummonDef | null = null;
  life = 0;
  hpFrac = 1;
  maxHp = 1;
  dmgMul = 1;
  extra = false;
  /** Rising units: World.roomSerial of the explosion. */
  room = -1;
}

export class NeState {
  /** Angriffsbefehl: focus target of all minions until the given sim time. */
  focusId = 0;
  focusUntil = -1;
  /** Hungrige Geister: resource granted in the running second. */
  ghostWindow = -1;
  ghostGained = 0;
  /** Ätherhaut: next time the shield effect may be shown. */
  shieldFxAt = 0;
  /** Knochenpanzer holds: it bursts when its shield is gone (watched by the class step). */
  armor = false;
  readonly carry: CarryEntry[] = [];
  /** Blown up minions (Leichenexplosion) that will get up again; `id` = number of the pending rise. */
  readonly rising: CarryEntry[] = [];
  riseSeq = 0;
}

const states = new WeakMap<PlayerState, NeState>();
export function neState(p: PlayerState): NeState {
  let s = states.get(p);
  if (!s) {
    s = new NeState();
    states.set(p, s);
  }
  return s;
}

export function ownerOf(w: World, a: Actor): PlayerState | null {
  return a.ownerPlayer >= 0 ? w.players[a.ownerPlayer] : null;
}

/** Add Seelenkraft (clamped to the maximum). */
export function gainResource(p: PlayerState, amount: number): void {
  if (!(amount > 0)) return;
  const max = p.actor.stats[S.resourceMax];
  p.resource = Math.min(max, p.resource + amount);
}

/** A cast without a valid target costs nothing: give back resource, charge and cooldown (call from `fire`). */
export function refundCast(c: CastCtx): void {
  const p = c.player;
  if (!p) return;
  if (p.castResource >= 0) p.resource = p.castResource;
  const s = p.slots[c.slot];
  if (!s) return;
  if (s.charges < s.maxCharges) s.charges++;
  if (s.charges >= s.maxCharges) s.cd = 0;
}

export function isOwnMinion(a: Actor, owner: Actor): boolean {
  return a.alive && a.kind === EntKind.Summon && a.ownerId === owner.id;
}
export function hasTag(a: Actor, tag: string): boolean {
  return a.summonDef !== null && a.summonDef.tags.includes(tag);
}

/** Damage multiplier per target of an areaHit (module-level function). */
export type TargetMul = (t: Actor) => number;

// target lists by nesting depth (a kill inside an area hit may run another one)
const pools: Actor[][] = [[], [], [], []];
let depth = 0;

/**
 * Direct area hit of an ability outside of its cast (delayed detonations, minions blowing up, shields bursting):
 * same rules as prims.hitCircle — tags, crit params, statuses, knockback, props and zone synergies — but driven by
 * the owner and the resolved ability instead of a CastCtx. `amount` = base damage. Returns the enemies hit.
 */
export function areaHit(w: World, src: Actor, ab: ResolvedAbility, x: number, y: number, r: number, amount: number, mul: TargetMul | null = null): number {
  const list = pools[depth < pools.length ? depth : pools.length - 1];
  depth++;
  let n = 0;
  try {
    n = w.queryTargets(x, y, r, World.enemyTeam(src.team), list);
    const dt = DTYPE_INDEX[ab.dtype];
    const pr = ab.params;
    for (let i = 0; i < n; i++) {
      const t = list[i];
      if (!t.alive) continue;
      hitOpt.critBonus = pr.critBonus ?? 0;
      hitOpt.critDmgBonus = pr.critDmgBonus ?? 0;
      hitOpt.armorPen = pr.armorPen ?? 0;
      dealDamage(w, src, t, amount * (mul ? mul(t) : 1), dt, ab.hf | HF.Aoe, ab.id, ab.tags);
      if (t.alive) landHit(w, src, t, ab.statuses, pr.knockback ?? 0, x, y);
    }
  } finally {
    depth--;
  }
  for (let i = 0; i < w.props.length; i++) {
    const p = w.props[i];
    if (!p.active) continue;
    const dx = p.x - x;
    const dy = p.y - y;
    if (dx * dx + dy * dy <= (r + p.radius) * (r + p.radius)) damageProp(w, p, amount, src);
  }
  if (src.ownerPlayer >= 0 && w.zones.length > 0) synergyOnAbilityAt(w, src.ownerPlayer, src, ab.tags, x, y, r, null, ab.id);
  return n;
}

/** Effect line between two points (beams, chains). */
export function lineVfx(w: World, fx: string, x: number, y: number, x2: number, y2: number, ent = 0, dur = 0): void {
  if (w.eventsSaturated) return;
  w.emit({ t: 'vfx', fx, x, y, x2, y2, ent: ent || undefined, dur: dur || undefined });
}
