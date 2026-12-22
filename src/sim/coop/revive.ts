/**
 * Downed / bleed-out / revive rules (GAME_DESIGN §3).
 *  - 0 hp → downed: 30 s bleed-out, crawling allowed, no actions.
 *  - Partner channels 3 s within 2 m while holding Btn.Interact (rooted; damage resets the channel).
 *    Costs one shared revive token (Seelenfunke). Revived with 40 % hp and 2 s invulnerability.
 *  - No tokens: only the soul act 'Seelenübertragung' can revive (see scripts/soulacts).
 *  - Everyone down → the scene's onAllDown hook (expedition failed).
 *  - Solo: a 'Letzter Funke' stands the player up again automatically. One per run, plus one for every
 *    Seelenfunke a run of two would have beyond the base (portal levels, talents); 'Schwindende Funken' takes one.
 *  - rules.downed === 'auto' (hub, training): players simply get up again after a moment.
 *
 * Shared flags (binding numbers in the content tables COOP_ENGINE_FLAGS / PROGRESSION_FLAGS):
 *  - `bleedout_time_+5` (downed player): +5 s bleed-out per count.
 *  - `revive_hp_+10` (revived player): +10 percentage points of max hp per count — partner revive, Letzter Funke
 *    and soul act revives; not for the `coop_last_stand` self-revive.
 *  - `revive_token_+1`: solo it raises the number of Letzte Funken per run (`w.soloSparks`), see coop/runflags.
 *  - `coop_last_stand`: a downed player keeps the basic attack (damage × 0.5); a kill while the partner still
 *    stands gets them up with 20 % hp, without a token, once per room. onRevive fires only for them.
 *  - onRevive: once for the revived player and once for the helper; self-rescues fire it only for the rescued.
 *  - onAllyDowned: for the partner who is still standing, target = the downed player.
 */
import { ANIM_IDS } from '../../data/types';
import { Btn } from '../api';
import { clearStatuses, refreshStats } from '../combat/status';
import { TE, fireTriggers } from '../combat/triggers';
import { S } from '../core/stats';
import type { World } from '../core/world';
import { pushOutOfTiles } from '../movement';
import { stopDash, type PlayerState } from '../players/player';

export const BLEED_OUT_TIME = 30;
/** Seconds per `bleedout_time_+5` count. */
export const BLEED_OUT_PER_FLAG = 5;
/** Fraction of max hp per `revive_hp_+10` count. */
export const REVIVE_HP_PER_FLAG = 0.1;
/** `coop_last_stand`: damage multiplier of a downed player's basic attack, hp fraction after the self-revive. */
export const LAST_STAND_DAMAGE_MUL = 0.5;
export const LAST_STAND_REVIVE_HP = 0.2;
export const REVIVE_TIME = 3;
export const REVIVE_RANGE = 2;
export const REVIVE_HP = 0.4;
export const REVIVE_INVULN = 2;
export { START_REVIVE_TOKENS } from './teamflags';
export const LAST_SPARK_DELAY = 1.5;
const ANIM_DOWNED = ANIM_IDS.indexOf('downed');
const ANIM_REVIVE = ANIM_IDS.indexOf('revive');

/** True if `p` effectively plays alone (no partner or partner disconnected). */
export function isSolo(w: World, p: PlayerState): boolean {
  const partner = w.partnerOf(p.index);
  return !partner || !partner.connected;
}

export function anyPlayerUp(w: World): boolean {
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (p && p.connected && p.up) return true;
  }
  return false;
}

/**
 * Letzte Funken a lone player still has. Seelenfunken the two have already spent are gone when the partner leaves
 * (down to the one every run has); as long as a run is played alone the shared count is always higher.
 */
export function soloSparksLeft(w: World): number {
  const n = Math.min(w.soloSparks - w.lastSparksUsed, Math.max(1, w.reviveTokens));
  return n > 0 ? n : 0;
}

/** Down without a partner: `w.soloSparks` self-rescues per run, then the run is over. */
function downedAlone(w: World, p: PlayerState): void {
  if (soloSparksLeft(w) > 0) {
    w.lastSparksUsed++;
    p.dead = false;
    p.autoReviveT = LAST_SPARK_DELAY;
    p.downedT = -1;
    w.emit({ t: 'float', text: 'Letzter Funke', x: p.actor.x, y: p.actor.y, style: 'good' });
    return;
  }
  if (!p.dead) {
    p.downedT = 0;
    p.dead = true;
    p.hudRev++;
  }
  w.scene.onAllDown?.();
}

/** Called by the damage pipeline when a player's hp reaches 0. */
export function playerDowned(w: World, p: PlayerState): void {
  const a = p.actor;
  if (a.downed) return;
  a.hp = 0;
  a.downed = true;
  a.targetable = false;
  a.kx = a.ky = 0;
  a.shield = 0;
  for (const s of a.shields) s.amount = 0;
  clearStatuses(w, a);
  a.buffCount = 0;
  a.statsDirty = true;
  a.anim = ANIM_DOWNED;
  a.animSeq = (a.animSeq + 1) & 0xffff;
  a.animDur = 0;
  a.animT = 1e9;
  p.downs++;
  p.cast.state = 0;
  p.bufSlot = -1;
  if (p.dashT > 0) {
    // struck down in mid-leap: land on solid ground, never inside the pit that was being crossed
    stopDash(p);
    pushOutOfTiles(a, a.radius, w.layout, false);
  }
  p.reviveProgress = 0;
  p.reviveTarget = -1;
  p.hudRev++;
  w.emit({ t: 'downed', player: p.index });
  if (w.rules.downed === 'auto') {
    p.autoReviveT = 2;
    p.downedT = -1;
    return;
  }
  if (isSolo(w, p)) {
    downedAlone(w, p);
    return;
  }
  p.downedT = BLEED_OUT_TIME + BLEED_OUT_PER_FLAG * p.build.flagCount('bleedout_time_+5');
  const partner = w.partnerOf(p.index);
  if (partner && partner.up) fireTriggers(w, partner, TE.onAllyDowned, a);
  if (!anyPlayerUp(w)) w.scene.onAllDown?.();
}

/**
 * Stand a player up again. `by` = reviving player index or -1. `bonus` = apply the revived player's
 * `revive_hp_+10` flag (everything except the last-stand self-revive and the 'auto' rules).
 */
export function revivePlayer(w: World, p: PlayerState, hpPct: number, by: number, bonus = true): void {
  const a = p.actor;
  a.alive = true;
  a.downed = false;
  a.targetable = true;
  refreshStats(a);
  if (bonus && hpPct < 1) {
    hpPct += REVIVE_HP_PER_FLAG * p.build.flagCount('revive_hp_+10');
    if (hpPct > 1) hpPct = 1;
  }
  a.hp = Math.max(1, a.stats[S.maxHp] * Math.min(hpPct, p.healCap));
  a.invulnT = REVIVE_INVULN;
  a.anim = ANIM_REVIVE;
  a.animSeq = (a.animSeq + 1) & 0xffff;
  a.animDur = 0.8;
  a.animT = 0.8;
  p.dead = false;
  p.downedT = -1;
  p.autoReviveT = -1;
  p.reviveProgress = 0;
  p.hudRev++;
  w.emit({ t: 'revived', player: p.index, by });
  w.vfx('heal_soul', a.x, a.y, undefined, undefined, a.id);
  fireTriggers(w, p, TE.onRevive, by >= 0 ? w.playerActor(by) : null);
}

/** May this downed player still use the basic attack (`coop_last_stand`)? */
export function lastStandActive(w: World, p: PlayerState): boolean {
  return p.actor.downed && !p.dead && p.autoReviveT < 0 && w.rules.downed === 'coop' && w.rules.combat && p.build.hasFlag('coop_last_stand');
}

/** `coop_last_stand`: the downed player `p` killed an enemy. Stands up once per room while the partner still stands. */
export function lastStandKill(w: World, p: PlayerState): void {
  if (p.lastStandUsed || !lastStandActive(w, p)) return;
  const partner = w.partnerOf(p.index);
  if (!partner || !partner.up) return;
  p.lastStandUsed = true;
  revivePlayer(w, p, LAST_STAND_REVIVE_HP, -1, false);
  w.emit({ t: 'float', text: 'Letzter Atemzug', x: p.actor.x, y: p.actor.y, style: 'good' });
}

/** Per-tick downed handling for one player (bleed-out, auto stand-up). */
export function stepDowned(w: World, p: PlayerState, dt: number): void {
  if (!p.actor.downed) return;
  // the run is over (given up while down, both fallen): nobody bleeds out or spends a spark behind the results
  if (w.rules.downed === 'coop' && (w.run.phase === 'failed' || w.run.phase === 'results')) return;
  if (p.autoReviveT >= 0) {
    p.autoReviveT -= dt;
    if (p.autoReviveT <= 0) revivePlayer(w, p, w.rules.downed === 'auto' ? 1 : REVIVE_HP, -1);
    return;
  }
  if (w.rules.downed === 'coop' && p.connected && isSolo(w, p)) {
    // the partner left while this player was down (or already bled out): nobody can help anymore → solo rules
    downedAlone(w, p);
    return;
  }
  if (p.dead) return;
  // the bleed-out pauses while the partner is channeling the revive
  const partner = w.partnerOf(p.index);
  if (partner && partner.reviveTarget === p.index) return;
  p.downedT -= dt;
  if (p.downedT <= 0) {
    p.downedT = 0;
    p.dead = true;
    p.hudRev++;
    if (!anyPlayerUp(w)) w.scene.onAllDown?.();
  }
}

/**
 * Revive channel of an upright player. Returns true while channeling (the caller roots the player and
 * suppresses other actions).
 */
export function stepReviveChannel(w: World, p: PlayerState, dt: number): boolean {
  const partner = w.partnerOf(p.index);
  if (
    !partner ||
    !partner.actor.downed ||
    partner.dead ||
    partner.autoReviveT >= 0 ||
    (p.input.buttons & Btn.Interact) === 0 ||
    w.rules.downed !== 'coop' ||
    w.reviveTokens <= 0
  ) {
    if (p.reviveTarget >= 0) {
      p.reviveTarget = -1;
      p.reviveProgress = 0;
    }
    return false;
  }
  const a = p.actor;
  const dx = partner.actor.x - a.x;
  const dy = partner.actor.y - a.y;
  if (dx * dx + dy * dy > REVIVE_RANGE * REVIVE_RANGE) {
    p.reviveTarget = -1;
    p.reviveProgress = 0;
    return false;
  }
  p.reviveTarget = partner.index;
  p.reviveProgress += (dt * (1 + a.stats[S.reviveSpeed])) / REVIVE_TIME;
  a.facing = Math.atan2(dy, dx);
  if (p.reviveProgress >= 1) {
    w.reviveTokens--;
    p.reviveTarget = -1;
    p.reviveProgress = 0;
    reviveBy(w, p, partner, REVIVE_HP);
  }
  return true;
}

/**
 * `helper` brings the downed `target` back (revive channel, Seelenübertragung …): stands the target up,
 * counts the revive, emits the progress event and fires onRevive for both players. Does not touch tokens.
 */
export function reviveBy(w: World, helper: PlayerState, target: PlayerState, hpPct: number): void {
  helper.revives++;
  helper.hudRev++;
  revivePlayer(w, target, hpPct, helper.index);
  w.emit({ t: 'progress', ev: { p: 'revive' } });
  fireTriggers(w, helper, TE.onRevive, target.actor);
}
