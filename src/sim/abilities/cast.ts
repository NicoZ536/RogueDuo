/**
 * Casting state machine of a player: windup → effect → (channel) → recover.
 *
 *  - Cooldowns with charges: a charge is consumed at the effect moment; charges recharge one after another.
 *  - Resource cost (and ultimate charge) is paid at the effect moment; an interrupted windup costs nothing.
 *  - Input buffer: a cast requested while busy, crowd controlled or just before the cooldown ends is kept for 0.25 s;
 *    during the windup of a basic attack the clock stands still, so the follow-up always connects.
 *  - Skills and ultimates cut the recover of a basic attack short once it has hit (combos flow).
 *  - Hard CC (stun, freeze, fear) interrupts windups and channels; silence blocks skills and ultimates;
 *    root blocks abilities tagged 'movement'. A dash cancels every action of the caster on the spot: windup, channel,
 *    recover, forced movement of another ability, a revive channel, a running push — and always grants >= 0.2 s of
 *    invulnerability.
 *  - Facing snaps to the target when the cast starts and tracks it during the windup; melee attacks glide into reach
 *    (abilities/magnet). While recovering the player moves with at least 60 % speed.
 *  - Basic attacks chain through combo steps 0..2 (anims attack1/2/3) while the chain timer runs.
 *  - Emits a 'cast' event with the windup for the renderer and sets anim / animSeq / animDur on the actor.
 */
import { ANIM_IDS } from '../../data/types';
import { Btn, Slot } from '../api';
import type { ResolvedAbility } from '../build/ability';
import { castTerms } from '../combat/hooks';
import { abilityWeight } from '../combat/weight';
import { TE, fireTriggers } from '../combat/triggers';
import { CC, CC_NO_ACT } from '../core/entities';
import { S } from '../core/stats';
import type { World } from '../core/world';
import { lastStandActive } from '../coop/revive';
import { synergyOnCast } from '../coop/synergy';
import type { AbilitySlot, PlayerState } from '../players/player';
import { startGlide, stepGlide } from './magnet';
import { resolveAim, type Aim } from './targeting';
import { CAST_CHANNEL, CAST_IDLE, CAST_RECOVER, CAST_WINDUP } from './types';

export const INPUT_BUFFER = 0.25;
export const COMBO_WINDOW = 0.9;
/** Movement factor while recovering is at least this (docs/GAME_FEEL.md §1). */
export const RECOVER_MOVE_FACTOR = 0.6;
/** Every dash grants at least this much invulnerability (seconds), whatever its script does. */
export const DASH_IFRAMES_MIN = 0.2;
const SLOT_BTN = [Btn.Attack, Btn.Skill1, Btn.Skill2, Btn.Skill3, Btn.Dash, Btn.Ultimate];
const ANIM_ATTACK1 = ANIM_IDS.indexOf('attack1');
const aim: Aim = { dir: 0, x: 0, y: 0, target: null };

/** Why a slot cannot be used right now ('' = usable). */
export function castBlockReason(w: World, p: PlayerState, slot: number): string {
  const s = p.slots[slot];
  if (!s || !s.ab || !s.script) return 'empty';
  // coop_last_stand: a downed player keeps the basic attack
  if (!p.up && !(slot === Slot.Basic && lastStandActive(w, p))) return 'state';
  if (!w.rules.combat) return 'state';
  const a = p.actor;
  const ab = s.ab;
  const kind = ab.def.slot;
  if ((a.cc & CC_NO_ACT) !== 0) return 'cc';
  if (p.guard && p.guard.blocks && p.guard.blocks(p, slot)) return 'state';
  if (p.lockUntil[slot] > w.time) return 'locked';
  if ((a.cc & CC.Silence) !== 0 && (kind === 'skill' || kind === 'ultimate')) return 'silence';
  if ((a.cc & CC.Root) !== 0 && ab.tags.includes('movement')) return 'root';
  if (p.reviveTarget >= 0 && kind !== 'dash') return 'revive';
  if (s.charges <= 0) return 'cooldown';
  if (ab.cost > 0 && p.resource < castTerms(p, ab).cost) return 'resource';
  if (kind === 'ultimate' && p.ultCharge < ab.ultCost) return 'ult';
  return '';
}

/** Does pressing the slot trigger a recast (AbilityScript.recast) right now? */
export function canRecast(w: World, p: PlayerState, slot: number): boolean {
  const s = p.slots[slot];
  if (!s || !s.script || !s.script.recastReady || !p.up || !w.rules.combat) return false;
  return (p.actor.cc & (CC_NO_ACT | CC.Silence)) === 0 && s.script.recastReady(w, p);
}

function speedFactor(p: PlayerState, ab: ResolvedAbility): number {
  const st = p.actor.stats;
  return 1 + (ab.def.slot === 'basic' ? st[S.attackSpeed] : st[S.castSpeed]);
}

function effectiveCooldown(p: PlayerState, ab: ResolvedAbility): number {
  const st = p.actor.stats;
  const kind = ab.def.slot;
  const cdr = kind === 'dash' ? st[S.dashCdr] : kind === 'basic' ? 0 : st[S.cdr];
  return ab.cooldown * (1 - cdr);
}

function fillCtx(w: World, p: PlayerState, slot: number, s: AbilitySlot): void {
  const c = p.ctx;
  c.w = w;
  c.actor = p.actor;
  c.player = p;
  c.ab = s.ab as ResolvedAbility;
  c.cast = p.cast;
  c.slot = slot;
  c.scale = 1;
}

/** Abort the current cast (hard CC, dash cancel, downed). */
export function interruptCast(w: World, p: PlayerState): void {
  const cs = p.cast;
  if (cs.state === CAST_IDLE) return;
  const wasActive = cs.state === CAST_WINDUP || cs.state === CAST_CHANNEL;
  const script = cs.script;
  cs.state = CAST_IDLE;
  if (wasActive && script && script.end) script.end(p.ctx, true);
  cs.ab = null;
  cs.script = null;
  p.actor.animT = 0;
  void w;
}

function fire(w: World, p: PlayerState): void {
  const cs = p.cast;
  const s = p.slots[cs.slot];
  const ab = cs.ab as ResolvedAbility;
  const script = cs.script;
  const a = p.actor;
  const c = p.ctx;
  if (!script) {
    cs.state = CAST_IDLE;
    return;
  }
  // pay (resource conditions of onCast / onUltimate triggers see the amount before the payment)
  p.castResource = p.resource;
  const terms = castTerms(p, ab, w);
  const cost = terms.cost;
  const cdMul = terms.cdMul;
  cs.drainMul = terms.drainMul;
  if (cost !== 0) {
    const max = a.stats[S.resourceMax];
    p.resource -= cost;
    if (p.resource > max) p.resource = max;
    if (p.resource < 0) p.resource = 0;
  }
  const kind = ab.def.slot;
  if (kind === 'ultimate') p.ultCharge = Math.max(0, p.ultCharge - ab.ultCost);
  s.charges--;
  s.cdMax = effectiveCooldown(p, ab);
  if (s.cd <= 0) s.cd = s.cdMax * cdMul;
  else if (cdMul < 1) s.cd = Math.max(0.001, s.cd - s.cdMax * (1 - cdMul)); // another charge is recharging: same time saved
  if (s.cdMax <= 0) {
    s.cd = 0;
    s.charges = s.maxCharges;
  }
  // auto-aim keeps tracking the chosen enemy during the windup
  if (!c.manual && ab.def.targeting === 'enemy' && c.target && c.target.targetable) {
    const dx = c.target.x - a.x;
    const dy = c.target.y - a.y;
    if (dx !== 0 || dy !== 0) c.dir = Math.atan2(dy, dx);
    c.tx = c.target.x;
    c.ty = c.target.y;
    a.facing = c.dir;
  }
  cs.acc = 0;
  cs.elapsed = 0;
  // state first: scripts may start forced movement or even cancel themselves
  const sf = speedFactor(p, ab);
  if (script.tick) {
    cs.state = CAST_CHANNEL;
    cs.t = ab.params.channel ?? 1;
    cs.holdBtn = (ab.params.hold ?? 0) > 0 ? SLOT_BTN[cs.slot] : 0;
  } else {
    cs.state = CAST_RECOVER;
    cs.t = ab.recover / sf;
  }
  if (kind === 'basic') {
    // combo length / window are tunable per weapon: params comboHits (default 3) and comboWindow (default 0.9 s)
    const hits = Math.max(1, Math.round(ab.params.comboHits ?? 3));
    p.comboStep = (c.step + 1) % hits;
    p.comboT = ab.recover / sf + (ab.params.comboWindow ?? COMBO_WINDOW);
  }
  // onDash fires at the start position, before the dash script moves the player
  if (kind === 'dash') fireTriggers(w, p, TE.onDash, null, ab.id, ab.tags);
  script.fire(c);
  if (kind === 'dash' && a.invulnT < DASH_IFRAMES_MIN) a.invulnT = DASH_IFRAMES_MIN;
  p.combatT = Math.max(p.combatT, w.time - 3); // casting keeps resources from decaying immediately
  if (kind === 'skill') fireTriggers(w, p, TE.onCast, c.target, ab.id, ab.tags);
  else if (kind === 'ultimate') {
    fireTriggers(w, p, TE.onCast, c.target, ab.id, ab.tags);
    fireTriggers(w, p, TE.onUltimate, c.target, ab.id, ab.tags);
  }
  p.castResource = -1;
  synergyOnCast(w, p, ab, ab.def.targeting === 'ground' ? c.tx : a.x, ab.def.targeting === 'ground' ? c.ty : a.y);
  if (cs.state === CAST_RECOVER && cs.t <= 0) cs.state = CAST_IDLE;
}

function start(w: World, p: PlayerState, slot: number, manual: boolean, ax: number, ay: number, ground: boolean): void {
  const s = p.slots[slot];
  const ab = s.ab as ResolvedAbility;
  const a = p.actor;
  const cs = p.cast;
  if (cs.state !== CAST_IDLE) interruptCast(w, p); // dash cancel / skill cutting a basic attack's recover short
  if (ab.def.slot === 'dash') {
    // out of everything: leaps and lunges of other abilities, a revive channel, a running push
    if (p.dashT > 0) {
      p.dashT = 0;
      a.z = 0;
    }
    a.kx = a.ky = 0;
    p.reviveTarget = -1;
    p.reviveProgress = 0;
  }
  fillCtx(w, p, slot, s);
  const c = p.ctx;
  const inp = p.input;
  const moving = inp.mx * inp.mx + inp.my * inp.my > 0.04;
  let pref = a.facing;
  if (moving) pref = (a.cc & CC.Confuse) !== 0 ? Math.atan2(-inp.my, -inp.mx) : Math.atan2(inp.my, inp.mx);
  resolveAim(w, a, ab, pref, manual, ax, ay, ground, aim);
  c.dir = aim.dir;
  c.tx = aim.x;
  c.ty = aim.y;
  c.target = aim.target;
  c.manual = manual;
  const basic = ab.def.slot === 'basic';
  if (basic && p.comboT <= 0) p.comboStep = 0;
  c.step = basic ? p.comboStep : 0;
  a.facing = c.dir;
  const sf = speedFactor(p, ab);
  const windup = ab.windup / sf;
  cs.state = CAST_WINDUP;
  cs.slot = slot;
  cs.ab = ab;
  cs.script = s.script;
  cs.t = windup;
  cs.elapsed = 0;
  cs.acc = 0;
  cs.holdBtn = 0;
  cs.n0 = cs.n1 = cs.n2 = cs.n3 = 0;
  cs.drainMul = 1;
  cs.weight = abilityWeight(ab, c.step);
  startGlide(p, cs, ab, windup);
  const animBase = ANIM_IDS.indexOf(ab.def.anim);
  a.anim = basic && animBase === ANIM_ATTACK1 ? ANIM_ATTACK1 + (c.step > 2 ? 2 : c.step) : animBase;
  a.animSeq = (a.animSeq + 1) & 0xffff;
  const channel = s.script && s.script.tick ? (ab.params.channel ?? 1) : 0;
  a.animDur = windup + channel + ab.recover / sf;
  a.animT = a.animDur;
  w.emit({ t: 'cast', ent: a.id, ability: ab.id, x: a.x, y: a.y, dir: c.dir, windup, tx: c.tx, ty: c.ty });
  if (ab.def.audio?.cast) w.emit({ t: 'sfx', id: ab.def.audio.cast, x: a.x, y: a.y });
  if (s.script && s.script.begin) s.script.begin(c);
  if (windup <= 0) fire(w, p);
}

/**
 * Request a cast. Starts immediately when possible; otherwise the request is buffered for INPUT_BUFFER seconds.
 * Returns true if the cast started now.
 */
export function requestCast(w: World, p: PlayerState, slot: number, manual = false, ax = 0, ay = 0, ground = false, buffer = true): boolean {
  if (slot < 0 || slot >= p.slots.length) return false;
  if (canRecast(w, p, slot)) {
    p.slots[slot].script?.recast?.(w, p);
    if (p.bufSlot === slot) p.bufSlot = -1;
    return true;
  }
  const reason = castBlockReason(w, p, slot);
  const cs = p.cast;
  const isDash = slot === Slot.Dash;
  // the blow of a basic attack has landed: anything but the next basic attack may start now
  const flows = cs.state === CAST_RECOVER && slot !== Slot.Basic && cs.ab !== null && cs.ab.def.slot === 'basic';
  const busy = cs.state !== CAST_IDLE && !isDash && !flows;
  if (reason === '' && !busy && !(isDash && p.dashT > 0 && p.dashSlot === Slot.Dash)) {
    if (p.bufSlot === slot) p.bufSlot = -1;
    start(w, p, slot, manual, ax, ay, ground);
    return true;
  }
  if (buffer && (reason === '' || reason === 'cooldown' || reason === 'cc' || reason === 'root' || reason === 'silence')) {
    const s = p.slots[slot];
    if (reason === 'cooldown' && s.cd > INPUT_BUFFER) return false;
    p.bufSlot = slot;
    p.bufT = INPUT_BUFFER;
    p.bufManual = manual;
    p.bufAx = ax;
    p.bufAy = ay;
    p.bufGround = ground;
  }
  return false;
}

/** Advance cooldowns, the cast state machine and the input buffer of one player. */
export function stepCast(w: World, p: PlayerState, dt: number): void {
  // cooldowns / charges
  for (let i = 0; i < p.slots.length; i++) {
    const s = p.slots[i];
    if (s.charges >= s.maxCharges) {
      s.cd = 0;
      continue;
    }
    s.cd -= dt;
    if (s.cd <= 0) {
      s.charges++;
      s.cd = s.charges < s.maxCharges ? s.cdMax + s.cd : 0;
    }
  }
  if (p.comboT > 0) p.comboT -= dt;

  const cs = p.cast;
  const a = p.actor;
  if (cs.state !== CAST_IDLE) {
    const ab = cs.ab as ResolvedAbility;
    const kind = ab.def.slot;
    const active = cs.state === CAST_WINDUP || cs.state === CAST_CHANNEL;
    const lastStand = !p.up && kind === 'basic' && lastStandActive(w, p);
    if ((!p.up && !lastStand) || (active && ((a.cc & CC_NO_ACT) !== 0 || ((a.cc & CC.Silence) !== 0 && (kind === 'skill' || kind === 'ultimate'))))) {
      interruptCast(w, p);
    } else if (cs.state === CAST_WINDUP) {
      // keep looking at the target and glide into reach
      const c = p.ctx;
      const t = c.target;
      if (t && !c.manual && t !== a && t.targetable && ab.def.targeting === 'enemy' && (t.x !== a.x || t.y !== a.y)) a.facing = c.dir = Math.atan2(t.y - a.y, t.x - a.x);
      if (cs.glideT > 0) stepGlide(w, p, dt);
      cs.t -= dt;
      if (cs.t <= 0) fire(w, p);
    } else if (cs.state === CAST_CHANNEL) {
      cs.t -= dt;
      cs.elapsed += dt;
      let go = true;
      const drain = (ab.params.costPerSec ?? 0) * cs.drainMul;
      if (drain > 0) {
        p.resource -= drain * dt;
        if (p.resource <= 0) {
          p.resource = 0;
          go = false;
        }
      }
      if (cs.holdBtn !== 0 && (p.input.buttons & cs.holdBtn) === 0 && cs.elapsed > 0.25) go = false;
      const script = cs.script;
      if (go && script && script.tick && script.tick(p.ctx, dt) === false) go = false;
      if (cs.state === CAST_CHANNEL && (!go || cs.t <= 0)) {
        if (script && script.end) script.end(p.ctx, false);
        cs.state = CAST_RECOVER;
        cs.t = ab.recover / speedFactor(p, ab);
        a.animT = cs.t;
        if (cs.t <= 0) cs.state = CAST_IDLE;
      }
    } else {
      cs.t -= dt;
      if (cs.t <= 0) {
        cs.state = CAST_IDLE;
        cs.ab = null;
        cs.script = null;
      }
    }
  }

  // buffered request
  if (p.bufSlot >= 0) {
    if (!(cs.state === CAST_WINDUP && cs.slot === Slot.Basic)) p.bufT -= dt;
    const slot = p.bufSlot;
    if (requestCast(w, p, slot, p.bufManual, p.bufAx, p.bufAy, p.bufGround, false)) p.bufSlot = -1;
    else if (p.bufT <= 0) p.bufSlot = -1;
  }
}

/** Movement factor imposed by the current cast (1 = free). */
export function castMoveFactor(p: PlayerState): number {
  const cs = p.cast;
  if (cs.state === CAST_IDLE || !cs.ab) return 1;
  const f = cs.ab.moveFactor;
  return cs.state === CAST_RECOVER && f < RECOVER_MOVE_FACTOR ? RECOVER_MOVE_FACTOR : f;
}

/** Is the given slot currently being cast / channelled? */
export function slotActive(p: PlayerState, slot: number): boolean {
  const cs = p.cast;
  return cs.slot === slot && (cs.state === CAST_WINDUP || cs.state === CAST_CHANNEL);
}
