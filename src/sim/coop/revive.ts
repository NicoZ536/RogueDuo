/**
 * Downed / bleed-out / revive rules (GAME_DESIGN §3).
 *  - 0 hp → downed: 30 s bleed-out, crawling allowed, no actions.
 *  - Partner channels 3 s within 2 m while holding Btn.Interact (rooted; damage resets the channel).
 *    Costs one shared revive token (Seelenfunke). Revived with 40 % hp and 2 s invulnerability.
 *  - No tokens: only the soul act 'Seelenübertragung' can revive (see scripts/soulacts).
 *  - Everyone down → the scene's onAllDown hook (expedition failed).
 *  - Solo: one 'Letzter Funke' per run stands the player up again automatically.
 *  - rules.downed === 'auto' (hub, training): players simply get up again after a moment.
 */
import { ANIM_IDS } from '../../data/types';
import { Btn } from '../api';
import { clearStatuses, refreshStats } from '../combat/status';
import { TE, fireTriggers } from '../combat/triggers';
import { S } from '../core/stats';
import type { World } from '../core/world';
import type { PlayerState } from '../players/player';

export const BLEED_OUT_TIME = 30;
export const REVIVE_TIME = 3;
export const REVIVE_RANGE = 2;
export const REVIVE_HP = 0.4;
export const REVIVE_INVULN = 2;
export const START_REVIVE_TOKENS = 2;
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
  p.dashT = 0;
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
    if (!w.lastSparkUsed) {
      w.lastSparkUsed = true;
      p.autoReviveT = LAST_SPARK_DELAY;
      p.downedT = -1;
      w.emit({ t: 'float', text: 'Letzter Funke', x: a.x, y: a.y, style: 'good' });
    } else {
      p.downedT = 0;
      p.dead = true;
      w.scene.onAllDown?.();
    }
    return;
  }
  p.downedT = BLEED_OUT_TIME;
  const partner = w.partnerOf(p.index);
  if (partner && partner.up) fireTriggers(w, partner, TE.onAllyDowned, a);
  if (!anyPlayerUp(w)) w.scene.onAllDown?.();
}

/** Stand a player up again. `by` = reviving player index or -1. */
export function revivePlayer(w: World, p: PlayerState, hpPct: number, by: number): void {
  const a = p.actor;
  a.alive = true;
  a.downed = false;
  a.targetable = true;
  refreshStats(a);
  a.hp = Math.max(1, a.stats[S.maxHp] * hpPct);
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

/** Per-tick downed handling for one player (bleed-out, auto stand-up). */
export function stepDowned(w: World, p: PlayerState, dt: number): void {
  if (!p.actor.downed) return;
  if (p.autoReviveT >= 0) {
    p.autoReviveT -= dt;
    if (p.autoReviveT <= 0) revivePlayer(w, p, w.rules.downed === 'auto' ? 1 : REVIVE_HP, -1);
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
