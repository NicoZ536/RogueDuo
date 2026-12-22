/** Shared helpers of the Druidin scripts: ability lookup outside of a cast, zones, status lists, keyed shields. */
import { STATUS_IDS, type StatusId } from '../../../shared/ids';
import { zoneDef, zoneTicksAsHits } from '../../abilities/prims';
import { removeZone, spawnZone } from '../../abilities/zones';
import type { ResolvedAbility } from '../../build/ability';
import { addShield } from '../../combat/damage';
import { HF } from '../../combat/flags';
import type { Actor, StatusOnHit, Zone } from '../../core/entities';
import { S } from '../../core/stats';
import type { World } from '../../core/world';

export const DEG = Math.PI / 180;
export const ROOT = STATUS_IDS.indexOf('root');
export const SLOW = STATUS_IDS.indexOf('slow');
export const BLEED = STATUS_IDS.indexOf('bleed');
export const POISON = STATUS_IDS.indexOf('poison');
export const MARK = STATUS_IDS.indexOf('mark');
export const FEAR = STATUS_IDS.indexOf('fear');
export const MIGHT = STATUS_IDS.indexOf('might');
export const HASTE = STATUS_IDS.indexOf('haste');
export const UNSTOPPABLE = STATUS_IDS.indexOf('unstoppable');

/** Resolved ability of a (still present) player actor — for callbacks that run after the cast context is gone. */
export function abilityOf(owner: Actor | null, id: string): ResolvedAbility | null {
  return owner && owner.player ? owner.player.build.ability(id) : null;
}

export function areaOf(owner: Actor, radius: number): number {
  return radius * (1 + owner.stats[S.areaSize]);
}

/** Play the impact sound of an ability at a point. */
export function impactSfx(w: World, ab: ResolvedAbility, x: number, y: number): void {
  const id = ab.def.audio?.impact;
  if (id && !w.eventsSaturated) w.emit({ t: 'sfx', id, x, y });
}

/**
 * Zone of an ability. `amount` = base damage per tick (0 = numbers of the ZoneDef). Damage ticks count as direct
 * hits of the ability (binding rule T9: opt-in), the ability's tick interval applies.
 */
export function placeZone(w: World, owner: Actor, ab: ResolvedAbility, defId: string, x: number, y: number, radius: number, duration: number, amount = 0, scale = 1): Zone | null {
  const def = zoneDef(defId);
  if (!def) return null;
  const z = spawnZone(w, def, owner, x, y, radius, duration);
  z.amount = amount > 0 ? amount : -1;
  z.dtype = ab.dtype;
  z.hf = (ab.hf & ~(HF.Basic | HF.Melee)) | HF.Aoe | HF.Proc;
  z.abilityId = ab.id;
  z.scale = scale;
  const ti = ab.params.tickInterval;
  if (ti > 0) {
    z.tickInterval = ti;
    if (z.tickT > ti) z.tickT = ti;
  }
  zoneTicksAsHits(z);
  return z;
}

/** Remove the owner's running zones of one ability (a new cast replaces them). */
export function replaceZones(w: World, owner: Actor, abilityId: string): void {
  for (let i = 0; i < w.zones.length; i++) {
    const z = w.zones[i];
    if (z.active && z.ownerId === owner.id && z.abilityId === abilityId) removeZone(w, z, false);
  }
}

const statusCache = new Map<string, readonly StatusOnHit[]>();
/** Cached one-element status list for Delayed.statuses / Zone.statuses. */
export function statusList(status: StatusId, stacks: number, duration = 0): readonly StatusOnHit[] {
  const key = `${status}:${stacks}:${duration.toFixed(3)}`;
  let list = statusCache.get(key);
  if (!list) {
    list = [{ status, idx: STATUS_IDS.indexOf(status), chance: 1, duration, stacks }];
    statusCache.set(key, list);
  }
  return list;
}

/** Index of the actor's live shield with this key granted by player `by`, or -1. */
export function findShield(a: Actor, key: string, by: number): number {
  for (let i = 0; i < a.shields.length; i++) if (a.shields[i].amount > 0 && a.shields[i].key === key && a.shields[i].by === by) return i;
  return -1;
}

/**
 * Shield that can be found again by `key` and caster. An existing one of the same caster is topped up to at most `cap` and refreshed.
 * Returns false when no slot of its own was free (it was merged into another shield).
 */
export function keyedShield(w: World, src: Actor, tgt: Actor, key: string, amount: number, duration: number, cap = Infinity): boolean {
  const have = findShield(tgt, key, src.ownerPlayer);
  if (have >= 0) {
    const s = tgt.shields[have];
    const next = Math.max(s.amount, Math.min(cap, s.amount + amount * (1 + src.stats[S.shieldPower])));
    tgt.shield += next - s.amount;
    s.amount = next;
    s.t = Math.max(s.t, duration);
    return true;
  }
  let free = -1;
  for (let i = 0; i < tgt.shields.length && free < 0; i++) if (tgt.shields[i].amount <= 0 && !tgt.shields[i].broke) free = i;
  if (addShield(w, src, tgt, Math.min(amount, cap), duration) <= 0 || free < 0) return false;
  tgt.shields[free].key = key;
  return true;
}
