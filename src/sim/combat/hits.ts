/** Shared hit helpers used by ability primitives, projectiles, zones and summons. */
import type { Actor, StatusOnHit } from '../core/entities';
import { S } from '../core/stats';
import { knockback } from '../core/collision';
import type { World } from '../core/world';
import { lastHit } from './damage';
import { guardFaces } from './impact';
import { applyStatus } from './status';

/**
 * Everything a hit carries besides its damage: the attached statuses and a push away from (fromX, fromY). Call it right
 * after dealDamage. A hit that was avoided (dodge, parry, barrier stack, invulnerable) lands with nothing: false.
 */
export function landHit(w: World, src: Actor | null, tgt: Actor, statuses: readonly StatusOnHit[] | null, push: number, fromX: number, fromY: number): boolean {
  if (lastHit.avoided) return false;
  if (statuses !== null && statuses.length > 0 && tgt.alive) applyHitStatuses(w, src, tgt, statuses);
  if (push > 0) knockback(tgt, fromX, fromY, push);
  return true;
}

/**
 * Roll and apply the statuses attached to a hit (ability params `st_<status>`). A hit from the front against closed
 * plates (AiState.guardMul 0) is negated with everything on it.
 */
export function applyHitStatuses(w: World, src: Actor | null, tgt: Actor, statuses: readonly StatusOnHit[]): void {
  if (src && tgt.ai && tgt.ai.guardMul <= 0 && guardFaces(tgt, src)) return;
  for (let i = 0; i < statuses.length; i++) {
    const s = statuses[i];
    let chance = s.chance;
    if (chance < 1) {
      if (src) chance *= 1 + src.stats[S.statusChance];
      if (w.rng.combat.next() >= chance) continue;
    }
    if (!tgt.alive) return;
    applyStatus(w, tgt, s.idx, s.stacks, s.duration, src);
  }
}
