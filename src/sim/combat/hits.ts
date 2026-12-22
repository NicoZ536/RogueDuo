/** Shared hit helpers used by ability primitives, projectiles, zones and summons. */
import type { Actor, StatusOnHit } from '../core/entities';
import { S } from '../core/stats';
import type { World } from '../core/world';
import { guardFaces } from './impact';
import { applyStatus } from './status';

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
