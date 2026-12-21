/**
 * Nekromant bundle flags: Seelenernte (class passive), Herr der Legion and Ätherhaut. `ne_dot_crit` and
 * `ne_no_basic_resource` are read by the core through PlayerState.dotCrit / noBasicResource; the spirit hits of
 * `ne_ghost_hits_grant_resource` live in ./minions.
 */
import { NE_TUNING } from '../../../data/content/classes/nekromant/defs';
import { killActor } from '../../combat/damage';
import { registerKnownFlags } from '../../combat/flags';
import { registerDamageTakenHook, registerPreDeathHook } from '../../combat/hooks';
import { TE, fireTaggedTriggers } from '../../combat/triggers';
import type { Delayed } from '../../core/entities';
import type { World } from '../../core/world';
import { hasTag, isOwnMinion, neState } from './state';

const HARVEST_TAGS: readonly string[] = ['soul_harvest'];

/** Harvest event of one dead enemy (n0 = its entity id, still readable as a corpse). */
function harvest(w: World, d: Delayed): void {
  const p = w.players[d.ownerPlayer];
  const victim = w.getActor(d.n0);
  if (!p || !p.up || !victim) return;
  fireTaggedTriggers(w, p, TE.onKill, 'soul_harvest', victim, HARVEST_TAGS);
  if (victim.elite || victim.boss || victim.miniboss) fireTaggedTriggers(w, p, TE.onEliteKill, 'soul_harvest', victim, HARVEST_TAGS);
}

registerPreDeathHook((w, victim) => {
  if (victim.passive) return;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p || !p.up || !p.build.hasFlag('ne_soul_harvest')) continue;
    const a = p.actor;
    const dx = victim.x - a.x;
    const dy = victim.y - a.y;
    const r = NE_TUNING.harvestRadius;
    // near the Nekromant whoever killed it — or killed by him, his minions or his effects at any distance
    if (dx * dx + dy * dy > r * r && victim.lastHitBy !== i) continue;
    const d = w.schedule(0, harvest);
    d.ownerPlayer = i;
    d.n0 = victim.id;
  }
});

/** A minion that carried too much falls at the end of the tick (the hit on its master is still being processed). */
function legionFalls(w: World, d: Delayed): void {
  const m = w.getAlive(d.n0);
  if (m) killActor(w, m, w.getAlive(d.srcId));
}

// order matters: the legion takes its share first, the soul shield covers a part of what is left
registerDamageTakenHook({
  flag: 'ne_legion_redirect',
  apply(w, p, amount) {
    const a = p.actor;
    let n = 0;
    for (let i = 0; i < w.actors.length; i++) if (isOwnMinion(w.actors[i], a) && hasTag(w.actors[i], 'undead')) n++;
    if (n === 0) return amount;
    const moved = amount * NE_TUNING.legionShare;
    const each = moved / n;
    for (let i = 0; i < w.actors.length; i++) {
      const m = w.actors[i];
      if (!isOwnMinion(m, a) || !hasTag(m, 'undead') || m.hp <= 0) continue;
      m.hp -= each;
      if (m.hp > 0) continue;
      m.hp = 0;
      const d = w.schedule(0, legionFalls);
      d.srcId = a.id;
      d.n0 = m.id;
    }
    return amount - moved;
  },
});

registerDamageTakenHook({
  flag: 'ne_soul_shield',
  apply(w, p, amount) {
    if (p.resource <= 0) return amount;
    const a = p.actor;
    // 1 Seelenkraft pays for 1 % of the maximum hp
    const perPoint = a.maxHp / 100;
    const saved = Math.min(amount * NE_TUNING.soulShieldShare, p.resource * perPoint);
    p.resource = Math.max(0, p.resource - saved / perPoint);
    const st = neState(p);
    if (w.time >= st.shieldFxAt || st.shieldFxAt > w.time + 1) {
      st.shieldFxAt = w.time + 0.5;
      w.vfx('shield_soul', a.x, a.y, undefined, undefined, a.id);
    }
    return amount - saved;
  },
});

registerKnownFlags({
  ne_soul_harvest: '[sim] enemies dying within 8 m (or killed by the Nekromant) fire his onKill triggers tagged soul_harvest (scripts/nekromant/passives)',
  ne_legion_redirect: '[sim] 25 % of the damage taken is split among the living undead minions (scripts/nekromant/passives)',
  ne_ghost_hits_grant_resource: '[sim] hits of spirit minions grant 1 Seelenkraft, at most 6 per second (scripts/nekromant/minions)',
  ne_soul_shield: '[sim] Seelenkraft carries 20 % of the damage taken, 1 point per 1 % max hp (scripts/nekromant/passives)',
  ne_no_basic_resource: '[sim] basic attacks grant no Seelenkraft (combat/damage via PlayerState.noBasicResource, scripts/nekromant/basics)',
  ne_dot_crit: '[sim] damage over time of this player can crit (combat/damage via PlayerState.dotCrit)',
});
