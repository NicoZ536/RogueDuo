/**
 * Shared-flag mechanics that hook into the damage / heal pipeline (character, permanent and co-op trees).
 * Numbers mirror `COOP_ENGINE_FLAGS` / `PROGRESSION_FLAGS` of the content modules (a test keeps them equal).
 *
 * Order of a hit on a player (binding):
 *   own mitigation → `coop_damage_share_20` → shields → hp
 *   lethal: `cheat_death_per_room` → `coop_life_pledge` → downed (then `coop_last_stand`, see coop/revive)
 */
import { DAMAGE_TYPES } from '../../shared/ids';
import { EntKind } from '../api';
import { addBuff, removeBuff } from '../combat/buffs';
import { dealDamage } from '../combat/damage';
import { HF } from '../combat/flags';
import { reportBrokenShields } from '../combat/guards';
import { CC, TEAM_ENEMY, type Actor } from '../core/entities';
import { DTYPE_INDEX, S } from '../core/stats';
import type { World } from '../core/world';
import type { PlayerState } from '../players/player';
import type { StatMod } from '../../data/types';

// cheat_death_per_room
export const CHEAT_DEATH_HP = 1;
export const CHEAT_DEATH_INVULN = 2;
// coop_life_pledge
export const PLEDGE_HP_PCT = 0.3;
export const PLEDGE_MIN_PARTNER_HP = 0.5;
export const PLEDGE_ICD = 60;
export const PLEDGE_INVULN = 1;
// coop_damage_share_20
export const SHARE_PCT = 0.2;
export const SHARE_REDIRECT_MUL = 0.5;
export const SHARE_RADIUS = 10;
// coop_shared_heal_30
export const SHARED_HEAL_PCT = 0.3;
export const SHARED_HEAL_RADIUS = 8;
// coop_double_retaliation
export const RETALIATION_BONUS = 0.3;
export const RETALIATION_WINDOW = 3;
export const RETALIATION_BUFF = 'coop_vergeltung';
// coop_sync_kill
export const SYNC_WINDOW = 1;
export const SYNC_COEFF = 1;
export const SYNC_RADIUS = 3;
export const SYNC_ICD = 5;
export const SYNC_SOLO_POWER = 0.5;
export const SYNC_ABILITY_ID = 'coop_sync_kill';
// potion_refill_on_elite
export const ELITE_REFILL_CHARGES = 1;

const SOUL = DTYPE_INDEX.soul;
const NO_STATS: readonly StatMod[] = [];
const scratch: Actor[] = [];

function partnerUp(w: World, p: PlayerState): PlayerState | null {
  const o = w.partnerOf(p.index);
  return o && o.up ? o : null;
}

/**
 * `coop_damage_share_20`: part of the damage on the more wounded player is redirected (halved) to the partner.
 * Called with the damage after the victim's own mitigation, before shields. Returns what the victim still takes.
 */
export function shareDamage(w: World, p: PlayerState, amount: number): number {
  if (!p.build.hasFlag('coop_damage_share_20')) return amount;
  const o = partnerUp(w, p);
  if (!o) return amount;
  const a = p.actor;
  const b = o.actor;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx * dx + dy * dy > SHARE_RADIUS * SHARE_RADIUS) return amount;
  if (!(b.hp / b.maxHp > a.hp / a.maxHp)) return amount;
  redirectDamage(w, b, amount * SHARE_PCT * SHARE_REDIRECT_MUL, a);
  return amount * (1 - SHARE_PCT);
}

/**
 * True damage without any reaction: shields first, then hp, never below 1 hp. Fires no triggers, no retaliation,
 * no further redirection. An invulnerable recipient swallows its share without a loss.
 */
export function redirectDamage(w: World, tgt: Actor, amount: number, from: Actor | null): void {
  if (!(amount > 0) || !tgt.alive || tgt.downed) return;
  if (tgt.invulnT > 0 || tgt.godmode || (tgt.cc & CC.Invulnerable) !== 0) return;
  let left = amount;
  let keyed = false;
  if (tgt.shield > 0) {
    let absorbed = 0;
    for (let i = 0; i < tgt.shields.length && left > 0; i++) {
      const sh = tgt.shields[i];
      if (sh.amount <= 0) continue;
      const take = sh.amount < left ? sh.amount : left;
      sh.amount -= take;
      left -= take;
      absorbed += take;
      if (sh.amount <= 0 && sh.key !== '') sh.broke = keyed = true;
    }
    tgt.shield -= absorbed;
    if (tgt.shield < 0.001) tgt.shield = 0;
  }
  if (left > 0) {
    const max = tgt.hp - 1;
    if (left > max) left = max > 0 ? max : 0;
    tgt.hp -= left;
  }
  if (tgt.player) tgt.player.dmgTaken += amount;
  if (!w.eventsSaturated) w.emit({ t: 'damage', target: tgt.id, source: from ? from.id : 0, amount, dtype: DAMAGE_TYPES[SOUL], crit: false, kill: false, x: tgt.x, y: tgt.y, dot: true });
  if (keyed) reportBrokenShields(w, tgt);
}

/**
 * A hit would take the player to 0 hp: `cheat_death_per_room` first, then the partner's `coop_life_pledge`.
 * Returns true when the player survives (hp already set).
 */
export function lethalSave(w: World, p: PlayerState): boolean {
  const a = p.actor;
  if (!p.cheatDeathUsed && p.build.hasFlag('cheat_death_per_room')) {
    p.cheatDeathUsed = true;
    a.hp = CHEAT_DEATH_HP;
    if (a.invulnT < CHEAT_DEATH_INVULN) a.invulnT = CHEAT_DEATH_INVULN;
    w.emit({ t: 'float', text: 'Herz des Kolosses', x: a.x, y: a.y, style: 'good' });
    p.hudRev++;
    return true;
  }
  if (p.build.hasFlag('coop_life_pledge') && w.time >= w.pledgeReadyAt) {
    const o = partnerUp(w, p);
    if (o && o.actor.hp / o.actor.maxHp > PLEDGE_MIN_PARTNER_HP) {
      const b = o.actor;
      w.pledgeReadyAt = w.time + PLEDGE_ICD;
      // the partner pays with hp directly (no triggers, no shields involved)
      b.hp = Math.max(1, b.hp - b.maxHp * PLEDGE_HP_PCT);
      a.hp = Math.max(1, a.maxHp * PLEDGE_HP_PCT);
      if (a.invulnT < PLEDGE_INVULN) a.invulnT = PLEDGE_INVULN;
      w.emit({ t: 'float', text: 'Lebenspfand', x: a.x, y: a.y, style: 'good' });
      if (!w.eventsSaturated) w.emit({ t: 'vfx', fx: 'beam_soul', x: b.x, y: b.y, x2: a.x, y2: a.y });
      return true;
    }
  }
  return false;
}

/** `coop_double_retaliation`: player `p` was hit by an enemy → the partner's next direct hit is empowered. */
export function noteRetaliation(w: World, p: PlayerState): void {
  if (!p.build.hasFlag('coop_double_retaliation')) return;
  const o = partnerUp(w, p);
  if (!o) return;
  o.retaliationUntil = w.time + RETALIATION_WINDOW;
  addBuff(o.actor, RETALIATION_BUFF, 'Vergeltung', 'slash:blood', NO_STATS, RETALIATION_WINDOW, 1);
}

/** Damage multiplier for a direct hit of `p` on an enemy; consumes the readiness. */
export function takeRetaliation(w: World, p: PlayerState): number {
  if (p.retaliationUntil < w.time) {
    p.retaliationUntil = -1;
    return 1;
  }
  p.retaliationUntil = -1;
  removeBuff(p.actor, RETALIATION_BUFF);
  return 1 + RETALIATION_BONUS;
}

/**
 * `coop_sync_kill`: remember the last direct hit per enemy; a second direct hit by the other player within
 * 1 s (solo: by a different ability) detonates the enemy. Call for direct, non-proc player hits with damage > 0.
 */
export function syncHit(w: World, p: PlayerState, src: Actor, tgt: Actor, abilityId: string | null): void {
  const prevBy = tgt.syncBy;
  const prevT = tgt.syncT;
  const prevAb = tgt.syncAbility;
  tgt.syncBy = p.index;
  tgt.syncT = w.time;
  tgt.syncAbility = abilityId;
  if (prevBy < 0 || w.time - prevT > SYNC_WINDOW || w.time < tgt.syncReadyAt) return;
  const solo = w.playerCount() < 2;
  if (solo) {
    if (!abilityId || !prevAb || prevAb === abilityId) return;
  } else if (prevBy === p.index) return;
  tgt.syncReadyAt = w.time + SYNC_ICD;
  tgt.syncBy = -1;
  const amount = src.stats[S.weaponDamage] * SYNC_COEFF * (solo ? SYNC_SOLO_POWER : 1);
  const x = tgt.x;
  const y = tgt.y;
  const n = w.queryTargets(x, y, SYNC_RADIUS, TEAM_ENEMY, scratch);
  for (let i = 0; i < n; i++) dealDamage(w, src, scratch[i], amount, SOUL, HF.Proc | HF.Aoe, SYNC_ABILITY_ID, null);
  w.vfx('fx_soul_explosion', x, y, 0, SYNC_RADIUS);
}

/**
 * `coop_shared_heal_30`: copy a share of a heal received by `p` to the partner. `raw` = the heal after healPower /
 * healTaken, before clamping to missing hp. The copy is not scaled again, fires no onHeal and is never re-shared.
 */
export function shareHeal(w: World, p: PlayerState, raw: number): void {
  const o = partnerUp(w, p);
  if (!o) return;
  const a = p.actor;
  const b = o.actor;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx * dx + dy * dy > SHARED_HEAL_RADIUS * SHARED_HEAL_RADIUS) return;
  let amount = raw * SHARED_HEAL_PCT;
  const room = b.maxHp * o.healCap - b.hp;
  if (amount > room) amount = room;
  if (!(amount > 0)) return;
  b.hp += amount;
  if (amount >= 1 && !w.eventsSaturated) w.emit({ t: 'heal', target: b.id, amount, x: b.x, y: b.y });
}

/** `potion_refill_on_elite`: the first elite / warden / boss kill of a room refills one potion charge. */
export function eliteKilled(w: World): void {
  if (w.room.eliteRefillUsed) return;
  w.room.eliteRefillUsed = true;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p || !p.build.hasFlag('potion_refill_on_elite') || p.potions >= p.potionsMax) continue;
    p.potions = Math.min(p.potionsMax, p.potions + ELITE_REFILL_CHARGES);
    p.hudRev++;
    if (p.actor.kind === EntKind.Player) w.vfx('fx_potion_heal', p.actor.x, p.actor.y, undefined, undefined, p.actor.id);
  }
}
