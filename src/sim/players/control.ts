/**
 * Per-tick player update: timers, statuses, resources, input → actions (casts, dash, potion, soul act,
 * revive, interact) and movement through the shared stepMovement().
 */
import { ANIM_IDS } from '../../data/types';
import { clamp, turnTowards } from '../../shared/math';
import { Btn, Slot } from '../api';
import { castBlockReason, castMoveFactor, interruptCast, requestCast, stepCast } from '../abilities/cast';
import { CAST_IDLE } from '../abilities/types';
import { removeSpentBuffs, tickBuffs } from '../combat/buffs';
import { HF } from '../combat/flags';
import { healActor, tickShields } from '../combat/damage';
import { runEffects } from '../combat/effects';
import { refreshStats, tickStatuses } from '../combat/status';
import { TE, fireTriggers, tickIntervalTriggers } from '../combat/triggers';
import { stepKnockback } from '../core/collision';
import { CC, CC_NO_ACT, CC_NO_MOVE } from '../core/entities';
import { S } from '../core/stats';
import type { World } from '../core/world';
import { lastStandActive, stepDowned, stepReviveChannel } from '../coop/revive';
import { useSoulAct } from '../coop/soul';
import { reviveWork, stepInteract } from '../interact';
import { circleBlocked, moveCircle, pushOutOfTiles, stepMovement, type MoveParams } from '../movement';
import { BASE_POTION_COOLDOWN, type PlayerState } from './player';
import { restoreBoon } from './denials';

export const CRAWL_FACTOR = 0.25;
/** Crawl speed bonus per `downed_crawl_speed_+50` count. */
export const CRAWL_SPEED_PER_FLAG = 0.5;
export const COMBAT_TIMEOUT = 4;
export const DEFAULT_POTION_HEAL = 0.35;
const ANIM_IDLE = ANIM_IDS.indexOf('idle');
const ANIM_DOWNED = ANIM_IDS.indexOf('downed');
const moveParams: MoveParams = { speed: 0, radius: 0.45, flying: false, inverted: false };

/** Phases in which players cannot act or move. */
export function inputLocked(w: World): boolean {
  const ph = w.run.phase;
  return ph === 'cutscene' || ph === 'dialog' || ph === 'results' || ph === 'failed' || ph === 'boss_intro';
}

/** Is the player currently fighting (recent damage dealt / taken or enemies present and recently active)? */
export function inCombat(w: World, p: PlayerState): boolean {
  return w.time - p.combatT < COMBAT_TIMEOUT;
}

/** Drink the equipped potion. */
export function usePotion(w: World, p: PlayerState): boolean {
  if (!p.up || p.potions <= 0 || p.potionCd > 0) return false;
  const a = p.actor;
  p.potions--;
  const def = p.potionDef;
  p.potionCd = def?.cooldown ?? BASE_POTION_COOLDOWN;
  const power = 1 + a.stats[S.potionPower];
  // potions are not "healing someone": no onHeal (onPotion fires instead)
  if (def && def.effects && def.effects.length > 0) runEffects(w, def.effects, a, a, a.x, a.y, power, HF.Quiet);
  else healActor(w, a, a, a.maxHp * DEFAULT_POTION_HEAL * power, true);
  w.vfx('heal_holy', a.x, a.y, undefined, undefined, a.id);
  fireTriggers(w, p, TE.onPotion, a);
  return true;
}

/** Current effective movement speed in m/s (0 while stunned / rooted / channeling a revive). */
export function playerMoveSpeed(p: PlayerState): number {
  const a = p.actor;
  if (p.dead) return 0;
  if (a.downed) return p.autoReviveT >= 0 ? 0 : a.baseSpeed * CRAWL_FACTOR * (1 + CRAWL_SPEED_PER_FLAG * p.build.flagCount('downed_crawl_speed_+50')) * castMoveFactor(p);
  if ((a.cc & CC_NO_MOVE) !== 0 || p.reviveTarget >= 0) return 0;
  return a.baseSpeed * (1 + a.stats[S.moveSpeed]) * castMoveFactor(p);
}

export function stepPlayer(w: World, p: PlayerState, dt: number): void {
  const a = p.actor;
  if (a.statsDirty) refreshStats(a);
  a.godmode = w.rules.godmode;
  if (a.invulnT > 0) a.invulnT -= dt;
  if (p.guard && p.guard.step) p.guard.step(w, p, dt);
  if (p.potionCd > 0) p.potionCd -= dt;
  if (p.soulActCd > 0) p.soulActCd -= dt;
  if (p.struckBoon !== '' && w.time >= p.struckUntil) restoreBoon(w, p);
  p.dpsT += dt;
  if (p.dpsT >= 1) {
    p.dpsT -= 1;
    p.dpsIdx = (p.dpsIdx + 1) % p.dpsBuckets.length;
    p.dpsBuckets[p.dpsIdx] = 0;
  }
  const locked = inputLocked(w) || !p.connected;
  const inp = p.input;
  const buttons = locked ? 0 : inp.buttons;
  const pressed = buttons & ~p.prevButtons;
  p.prevButtons = buttons;
  p.ackSeq = inp.seq;

  if (p.buffSpent) {
    // consume_buff_on_attack:<id>: the buffs that empowered the last attack are gone now
    p.buffSpent = false;
    removeSpentBuffs(a);
    if (a.statsDirty) refreshStats(a);
  }

  if (a.downed) {
    stepDowned(w, p, dt);
    if (a.downed) {
      // coop_last_stand: the basic attack stays available while downed (nothing else)
      if (!locked && lastStandActive(w, p)) {
        if (buttons & Btn.Attack) {
          const manual = inp.ax !== 0 || inp.ay !== 0;
          if (p.cast.state === CAST_IDLE) requestCast(w, p, Slot.Basic, manual, inp.ax, inp.ay, false, false);
        }
        stepCast(w, p, dt);
        if (!a.downed) return; // the attack killed an enemy: back on the feet
        if (p.cast.state === CAST_IDLE && a.anim !== ANIM_DOWNED) {
          a.anim = ANIM_DOWNED;
          a.animSeq = (a.animSeq + 1) & 0xffff;
          a.animDur = 0;
          a.animT = 1e9;
        }
      } else if (p.cast.state !== CAST_IDLE) interruptCast(w, p);
      const speed = locked ? 0 : playerMoveSpeed(p);
      moveParams.speed = speed;
      moveParams.radius = a.radius;
      moveParams.flying = false;
      moveParams.inverted = false;
      moveParams.slip = p.slip;
      stepMovement(a, speed > 0 ? inp.mx : 0, speed > 0 ? inp.my : 0, moveParams, w.layout, dt, w.propRadius, w.deadProps);
      p.interactPressed = false;
      return;
    }
  }

  tickStatuses(w, a, dt);
  tickBuffs(a, dt);
  tickShields(a, dt);
  if (a.statsDirty) refreshStats(a);
  if (a.downed) return; // a DoT tick took the player down

  // regeneration and class resource rules
  const st = a.stats;
  const hpCap = a.maxHp * p.healCap;
  if (st[S.hpRegen] > 0 && a.hp < hpCap) a.hp = Math.min(hpCap, a.hp + st[S.hpRegen] * dt);
  const fighting = inCombat(w, p);
  const rmax = st[S.resourceMax];
  let res = p.resource + st[S.resourceRegen] * dt;
  if (!fighting && !p.noDecay && a.classDef && a.classDef.resource.decay > 0) res -= a.classDef.resource.decay * dt;
  p.resource = clamp(res, 0, rmax);
  if (fighting || w.enemiesAlive > 0) tickIntervalTriggers(w, p, dt);

  // actions
  // a dash gets the player out of the revive channel, too
  const escape = (pressed & Btn.Dash) !== 0 && p.reviveTarget >= 0 && castBlockReason(w, p, Slot.Dash) === '';
  const reviving = !locked && !escape && p.dashT <= 0 && stepReviveChannel(w, p, dt);
  if (!reviving && p.reviveTarget >= 0) {
    // cutscene, lost connection or dash: a stale target would freeze the partner's bleed-out and root this player
    p.reviveTarget = -1;
    p.reviveProgress = 0;
  }
  if (reviving) {
    if (p.cast.state !== CAST_IDLE) interruptCast(w, p);
    p.bufSlot = -1;
    const target = w.partnerOf(p.index);
    if (target) reviveWork(p, target.actor, dt);
  } else if (!locked) {
    const manual = inp.ax !== 0 || inp.ay !== 0;
    if (pressed & Btn.Dash) requestCast(w, p, Slot.Dash, manual, inp.ax, inp.ay);
    if (pressed & Btn.Skill1) requestCast(w, p, Slot.Skill1, manual, inp.ax, inp.ay);
    if (pressed & Btn.Skill2) requestCast(w, p, Slot.Skill2, manual, inp.ax, inp.ay);
    if (pressed & Btn.Skill3) requestCast(w, p, Slot.Skill3, manual, inp.ax, inp.ay);
    if (pressed & Btn.Ultimate) requestCast(w, p, Slot.Ultimate, manual, inp.ax, inp.ay);
    if (buttons & Btn.Attack) {
      if (p.cast.state === CAST_IDLE && p.dashT <= 0) requestCast(w, p, Slot.Basic, manual, inp.ax, inp.ay, false, false);
      else if (pressed & Btn.Attack) requestCast(w, p, Slot.Basic, manual, inp.ax, inp.ay);
    }
    if (pressed & Btn.Potion) usePotion(w, p);
    if (pressed & Btn.Soul) useSoulAct(w, p);
    stepInteract(w, p, dt, (pressed & Btn.Interact) !== 0 || p.interactPressed, (buttons & Btn.Interact) !== 0);
  }
  p.interactPressed = false;
  const busy = p.cast.state !== CAST_IDLE;
  stepCast(w, p, dt);
  if (busy && !locked && !reviving && (buttons & Btn.Attack) !== 0 && p.cast.state === CAST_IDLE && p.dashT <= 0) {
    // held attack: the next blow follows without an idle frame in between
    requestCast(w, p, Slot.Basic, inp.ax !== 0 || inp.ay !== 0, inp.ax, inp.ay, false, false);
  }

  // movement
  if (p.dashT > 0) {
    const step = Math.min(dt, p.dashT);
    moveCircle(a, p.dashVx * step, p.dashVy * step, a.radius, w.layout, true);
    a.vx = p.dashVx;
    a.vy = p.dashVy;
    p.dashT -= dt;
    if (p.dashLeap) a.z = Math.sin(Math.PI * clamp(1 - p.dashT / p.dashDur, 0, 1)) * 1.6;
    if (p.dashT <= 0) {
      p.dashT = 0;
      a.z = 0;
      a.vx *= 0.25;
      a.vy *= 0.25;
      if (circleBlocked(w.layout, a.x, a.y, a.radius, false)) pushOutOfTiles(a, a.radius, w.layout, false);
    }
  } else {
    let mx = locked ? 0 : inp.mx;
    let my = locked ? 0 : inp.my;
    let speed = playerMoveSpeed(p);
    if ((a.cc & CC.Fear) !== 0 && (a.cc & (CC.Stun | CC.Freeze | CC.Root)) === 0) {
      // feared: run away from the source
      const dx = a.x - a.fearX;
      const dy = a.y - a.fearY;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      mx = dx / d;
      my = dy / d;
      speed = a.baseSpeed * (1 + st[S.moveSpeed]) * 0.7;
    }
    moveParams.speed = speed;
    moveParams.radius = a.radius;
    moveParams.flying = a.flying;
    moveParams.inverted = (a.cc & CC.Confuse) !== 0;
    moveParams.slip = p.slip;
    stepMovement(a, speed > 0 ? mx : 0, speed > 0 ? my : 0, moveParams, w.layout, dt, w.propRadius, w.deadProps);
    if (p.cast.state === CAST_IDLE && speed > 0 && (a.cc & CC_NO_ACT) === 0) {
      const v2 = a.vx * a.vx + a.vy * a.vy;
      if (v2 > 0.25) a.facing = turnTowards(a.facing, Math.atan2(a.vy, a.vx), 16 * dt);
    }
  }
  stepKnockback(w, a, dt);

  if (a.animT > 0) a.animT -= dt;
  // back to idle once the action is over (also after an interrupted cast), never while one is still running
  if (a.animT <= 0 && a.anim !== ANIM_IDLE && p.cast.state === CAST_IDLE) {
    a.anim = ANIM_IDLE;
    a.animDur = 0;
  }
}
