/**
 * Shared per-enemy brain state and the building blocks every library archetype uses:
 *   - Brain: threat table, aggro / leash state, stagger, stuck detection, plan timers
 *   - aiBegin(): per-think prelude (cooldown pace, stagger, aggro, leash, stuck detection)
 *   - aiDamaged(): threat bookkeeping and poise (stagger on heavy damage where ccResist allows)
 *   - threatPick(): target selection (proximity, taunt, damage dealt, assassin preferences, stealth / confusion)
 *
 * Common EnemyDef.ai.params understood by all library archetypes:
 *   aggro (60)      aggro radius in metres (×0.35 while blinded); once aggroed an enemy keeps hunting
 *   aggroNgPlus     replaces `aggro` in New Game Plus
 *   huntAfter (2)   seconds after its entrance from which an enemy hunts across the whole room while a fight is on
 *                   (RunState.phase 'combat' / boss fights); waves never wait at the far end of a large room.
 *                   < 0 = never. Ignored with a leash and for `aggroNgPlus` creatures in New Game Plus
 *   leash (0)       > 0: never strays further than this from its spawn point
 *   poise (0.2)     normal enemies: fraction of max hp that must be dealt within 1.5 s to stagger; 0 = never
 *   alert (8)       radius in which allies are woken up when this enemy aggroes
 * Common EnemyAttackDef.params read by the engine side (see select.ts): initialCd | firstDelay, priority, needsLos,
 * hpBelow, hpAbove, targetHpBelow, minAllies.
 */
import { ANIM_IDS } from '../../data/types';
import { EntKind } from '../api';
import { CC, TEAM_ENEMY, TEAM_PLAYER, type Actor, type AiState } from '../core/entities';
import { S } from '../core/stats';
import type { World } from '../core/world';
import { AI_WINDUP, aiCancelAttack, aiPickTarget } from '../enemies/ai';
import type { AiCtx } from '../enemies/types';
import { standsFree } from './nav';

const ANIM_HIT = ANIM_IDS.indexOf('hit');
const STAGGER_TIME = 0.45;
const STAGGER_ICD = 2.5;
const POISE_WINDOW = 1.5;

export class Brain {
  homeX = 0;
  homeY = 0;
  aggro = false;
  /** Damage-based threat per player index (fraction of own max hp, decays). */
  readonly threat = new Float64Array(2);
  poise = 0;
  poiseT = -100;
  staggerUntil = -100;
  staggerReadyAt = -100;
  /** Cooldown pace multiplier from enrage effects (1 = normal). */
  cdRate = 1;
  /** Index of the most recently started attack (anti-repeat) and the number of attacks started. */
  lastAtk = -1;
  attacks = 0;
  /** Sim time of the next re-plan (staggered thinking) and the cached plan. */
  planAt = 0;
  goalX = 0;
  goalY = 0;
  /** Archetype state machine: state id and the sim time it was entered / it ends. */
  mode = 0;
  modeT = 0;
  modeEnd = 0;
  /** Stuck detection: last sampled position / time, and the side-step window. */
  sampleX = 0;
  sampleY = 0;
  sampleT = 0;
  wantMove = false;
  sideUntil = -100;
  side = 1;
  returning = false;
  /** Long-term progress check of large bodies (see `unwedge`): anchor, attack count then, full body radius while squeezed. */
  anchorX = 0;
  anchorY = 0;
  anchorT = 0;
  anchorAtk = 0;
  fullRadius = 0;
  squeezeUntil = -100;
  /** Movement intent of the last plan tick, replayed between plans (staggered thinking). */
  mx = 0;
  my = 0;
  mm = 1;
  /** Sim time until which the enemy is "exposed" (ran into a wall / pillar): read by the weak_point mechanic. */
  exposedUntil = -100;
  /** Permanent enrage applied (pattern 'enrage' / boss enrage timer). */
  enraged = false;
  /** Free scratch numbers for archetypes. */
  readonly n = new Float64Array(8);

  reset(e: Actor, time: number): void {
    this.homeX = e.x;
    this.homeY = e.y;
    this.aggro = false;
    this.threat[0] = this.threat[1] = 0;
    this.poise = 0;
    this.poiseT = -100;
    this.staggerUntil = -100;
    this.staggerReadyAt = -100;
    this.cdRate = 1;
    this.lastAtk = -1;
    this.attacks = 0;
    this.planAt = 0;
    this.goalX = e.x;
    this.goalY = e.y;
    this.mode = 0;
    this.modeT = time;
    this.modeEnd = 0;
    this.sampleX = e.x;
    this.sampleY = e.y;
    this.sampleT = time;
    this.wantMove = false;
    this.sideUntil = -100;
    this.side = (e.id & 1) === 0 ? 1 : -1;
    this.returning = false;
    this.anchorX = e.x;
    this.anchorY = e.y;
    this.anchorT = time;
    this.anchorAtk = 0;
    this.fullRadius = 0;
    this.squeezeUntil = -100;
    this.mx = this.my = 0;
    this.mm = 1;
    this.exposedUntil = -100;
    this.enraged = false;
    this.n.fill(0);
  }
}

// AiState objects are pooled with their actors, so a brain is allocated once per pooled enemy slot.
const brains = new WeakMap<AiState, Brain>();

/** The brain of an enemy driven by a library archetype, or null for custom archetypes. */
export function brainOf(ai: AiState | null): Brain | null {
  return ai && ai.data instanceof Brain ? ai.data : null;
}

/** Archetype init: bind (and reset) the brain, apply per-attack `initialCd` params. */
export function initBrain(c: AiCtx): Brain {
  let b = brains.get(c.ai);
  if (!b) {
    b = new Brain();
    brains.set(c.ai, b);
  }
  b.reset(c.e, c.w.time);
  c.ai.data = b;
  const attacks = c.def.attacks;
  for (let i = 0; i < attacks.length && i < c.ai.cds.length; i++) {
    const pr = attacks[i].params;
    const cd = pr.initialCd ?? pr.firstDelay;
    if (cd !== undefined && cd > 0) c.ai.cds[i] = cd;
  }
  return b;
}

/** Switch the archetype state machine. `duration` 0 = open ended. */
export function setMode(c: AiCtx, b: Brain, mode: number, duration = 0): void {
  b.mode = mode;
  b.modeT = c.w.time;
  b.modeEnd = duration > 0 ? c.w.time + duration : 0;
  b.planAt = 0;
}

/** Seconds between two plans of one enemy (movement goal, attack choice). */
export const PLAN_INTERVAL = 0.1;

/**
 * Staggered thinking: returns true on a plan tick (the archetype decides anew and then calls `commit`), false
 * in between — the previous movement intent is replayed, which keeps 60 idle enemies cheap.
 */
export function replan(c: AiCtx, b: Brain): boolean {
  const time = c.w.time;
  if (time < b.planAt) {
    const ai = c.ai;
    ai.moveX = b.mx;
    ai.moveY = b.my;
    ai.moveMul = b.mm;
    if (b.mx !== 0 || b.my !== 0) b.wantMove = true;
    return false;
  }
  // spread the plan ticks of a crowd over several frames
  b.planAt = time + PLAN_INTERVAL + (c.e.id & 3) * 0.0125;
  return true;
}

/** Remember the movement intent decided on a plan tick. */
export function commit(c: AiCtx, b: Brain): void {
  b.mx = c.ai.moveX;
  b.my = c.ai.moveY;
  b.mm = c.ai.moveMul;
}

const scratch: Actor[] = [];

/** Wake up allies near an enemy that just aggroed (they adopt its target). */
function alertAllies(w: World, e: Actor, targetId: number, radius: number): void {
  if (radius <= 0) return;
  const n = w.hash.query(e.x, e.y, radius, TEAM_ENEMY, scratch);
  for (let i = 0; i < n; i++) {
    const a = scratch[i];
    if (a === e || !a.ai || a.ai.targetId !== 0) continue;
    a.ai.targetId = targetId;
    a.ai.retargetT = 0.6;
    const ab = brainOf(a.ai);
    if (ab && !ab.aggro) {
      ab.aggro = true;
      if (a.enemyDef && a.enemyDef.audio && a.enemyDef.audio.aggro) w.emit({ t: 'sfx', id: a.enemyDef.audio.aggro, x: a.x, y: a.y });
    }
  }
}

/** Fits through every one-cell gap; bodies above it may need the squeeze. */
const SQUEEZE_RADIUS = 0.42;
/**
 * Large bodies can end up in a pocket between trunks that a normal-sized creature walks out of. One that got
 * nowhere for 1.5 s although it has a far target squeezes through: its collision radius shrinks until it
 * stands free again.
 */
function unwedge(c: AiCtx, b: Brain): void {
  const e = c.e;
  const time = c.w.time;
  if (b.fullRadius > 0) {
    if (time < b.squeezeUntil || !standsFree(c.w, e.x, e.y, b.fullRadius, e.flying)) return;
    e.radius = b.fullRadius;
    b.fullRadius = 0;
    b.anchorT = time;
    b.anchorX = e.x;
    b.anchorY = e.y;
    return;
  }
  if (time - b.anchorT < 1.5) return;
  const dx = e.x - b.anchorX;
  const dy = e.y - b.anchorY;
  const wedged = dx * dx + dy * dy < 0.36 && b.attacks === b.anchorAtk && c.target !== null && c.dist > e.radius + 3 && (e.cc & CC.Root) === 0 && e.baseSpeed > 0;
  b.anchorT = time;
  b.anchorX = e.x;
  b.anchorY = e.y;
  b.anchorAtk = b.attacks;
  if (!wedged || b.mx * b.mx + b.my * b.my < 0.01) return;
  b.fullRadius = e.radius;
  b.squeezeUntil = time + 1.5;
  e.radius = SQUEEZE_RADIUS;
}

/**
 * Per-think prelude. Returns the brain when the archetype should act this tick, or null when the enemy is
 * staggered, has no target (it then idles / walks home) or is returning to its leash point.
 * The movement intent for the null cases is already set.
 */
export function aiBegin(c: AiCtx): Brain | null {
  const b = c.ai.data as Brain;
  const e = c.e;
  const ai = c.ai;
  const time = c.w.time;
  // attack pace: haste / chill (attackSpeed) and enrage effects speed up or slow down the cooldowns
  const rate = b.cdRate * (1 + e.stats[S.attackSpeed]) - 1;
  if (rate !== 0) {
    const cds = ai.cds;
    const d = c.dt * rate;
    for (let i = 0; i < cds.length; i++) if (cds[i] > 0) cds[i] -= d;
  }
  if (time < b.staggerUntil) return null;
  // stuck detection (sampled twice a second while the archetype wanted to move)
  if (time - b.sampleT >= 0.5) {
    const dx = e.x - b.sampleX;
    const dy = e.y - b.sampleY;
    // after a side-step the enemy gets a second to follow its path again before the next one
    if (b.wantMove && time >= b.sideUntil + 1 && dx * dx + dy * dy < 0.04 && (e.cc & CC.Root) === 0 && e.baseSpeed > 0) {
      b.sideUntil = time + 0.45;
      b.side = -b.side;
    }
    b.sampleX = e.x;
    b.sampleY = e.y;
    b.sampleT = time;
    b.wantMove = false;
  }
  if (e.radius > 0.46 || b.fullRadius > 0) unwedge(c, b);
  const t = c.target;
  if (!t) {
    // nothing to fight: drift back to the spawn point
    const dx = b.homeX - e.x;
    const dy = b.homeY - e.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (b.aggro && d > 1.5 && e.baseSpeed > 0) {
      ai.moveMul = 0.6;
      ai.moveX = dx / d;
      ai.moveY = dy / d;
    }
    return null;
  }
  if (!b.aggro) {
    b.aggro = true;
    const au = c.def.audio;
    if (au && au.aggro) c.w.emit({ t: 'sfx', id: au.aggro, x: e.x, y: e.y });
    alertAllies(c.w, e, t.id, c.p('alert', 8));
  }
  const leash = c.p('leash', 0);
  if (leash > 0) {
    const dx = b.homeX - e.x;
    const dy = b.homeY - e.y;
    const d2 = dx * dx + dy * dy;
    if (d2 > leash * leash) b.returning = true;
    else if (d2 < leash * leash * 0.36) b.returning = false;
    if (b.returning) {
      const d = Math.sqrt(d2) || 1;
      ai.moveMul = 1;
      ai.moveX = dx / d;
      ai.moveY = dy / d;
      b.wantMove = true;
      return null;
    }
  }
  return b;
}

/**
 * Shared onDamaged handler: threat from damage, instant aggro on the attacker and poise: heavy damage within a
 * short window (from everybody together, DoTs included) staggers a normal enemy with ccResist < 0.5 and breaks its
 * windup. Per-hit knockback, flinches and the stagger bar of elites, wardens and bosses live in combat/impact.ts.
 */
export function aiDamaged(c: AiCtx, src: Actor | null, amount: number): void {
  const b = brainOf(c.ai);
  if (!b) return;
  const e = c.e;
  const ai = c.ai;
  const w = c.w;
  if (src && src.team === TEAM_PLAYER) {
    if (src.ownerPlayer >= 0 && src.ownerPlayer < 2) b.threat[src.ownerPlayer] += (amount / e.maxHp) * (src.kind === EntKind.Player ? 1 : 0.5);
    if (!c.target) {
      // hit from outside the aggro radius: hunt the attacker
      if (src.targetable && (src.cc & CC.Stealth) === 0) {
        ai.targetId = src.id;
        ai.retargetT = 1.2;
      }
    } else if (ai.retargetT > 0.15) ai.retargetT = 0.15;
  }
  if (e.elite || e.boss || e.miniboss || !e.alive || e.hp <= 0) return;
  const poise = c.p('poise', 0.2);
  if (poise <= 0 || (e.cc & CC.Unstoppable) !== 0) return;
  const res = e.stats[S.ccResist];
  if (res >= 0.5) return;
  const time = w.time;
  if (time - b.poiseT > POISE_WINDOW) b.poise = 0;
  b.poise += amount;
  b.poiseT = time;
  if (b.poise < e.maxHp * poise || time < b.staggerReadyAt) return;
  b.poise = 0;
  b.staggerUntil = time + STAGGER_TIME * (1 - res);
  b.staggerReadyAt = time + STAGGER_ICD;
  // interrupt a windup (never the hit moment itself and never a committed active phase)
  if (ai.state === AI_WINDUP && ai.atkT > 0.05 && time >= e.interruptReadyAt) {
    const atk = c.def.attacks[ai.atkIdx];
    if (!atk || !atk.params.unstoppable) {
      aiCancelAttack(w, e);
      // shares its recovery time with the flinch interrupts, so nobody is interrupted twice in a row
      e.interruptReadyAt = time + STAGGER_ICD;
      e.anim = ANIM_HIT;
      e.animSeq = (e.animSeq + 1) & 0xffff;
      e.animDur = 0.3;
      e.animT = 0.3;
    }
  }
}

export const PICK_DEFAULT = 0;
/** Prefers the weaker and the more isolated player, ignores summons unless they taunt. */
export const PICK_ASSASSIN = 1;
/** Prefers targets further away (artillery that punishes the back line). */
export const PICK_FAR = 2;

/** Search radius of an enemy that is on the hunt. */
const HUNT_RANGE = 80;
/** Does this enemy look for the players on its own by now (see `huntAfter`)? */
function hunting(c: AiCtx): boolean {
  const w = c.w;
  if (w.run.phase !== 'combat' || c.p('leash', 0) > 0) return false;
  if (w.ngPlus && c.p('aggroNgPlus', -1) >= 0) return false;
  const after = c.p('huntAfter', 2);
  // staggered by id, so that a pack does not start running on the same tick
  return after >= 0 && c.ai.age >= after + (c.e.id & 7) * 0.15;
}

/**
 * Threat based target selection for library archetypes. Score (lower wins): distance, divided by taunt and by
 * the share of damage the candidate's player dealt to this enemy; the current target is sticky.
 * Stealthed actors are ignored beyond 2 m; a confused enemy picks any nearby actor (core behaviour).
 */
export function threatPick(c: AiCtx, mode = PICK_DEFAULT): Actor | null {
  const e = c.e;
  const w = c.w;
  if ((e.cc & CC.Confuse) !== 0) return aiPickTarget(w, e, 10);
  const b = brainOf(c.ai);
  let range = c.p('aggro', 60);
  // `aggroNgPlus` replaces the aggro radius in New Game Plus (e.g. creatures that only fight back)
  if (w.ngPlus) range = c.p('aggroNgPlus', range);
  if ((e.cc & CC.Blind) !== 0) range *= 0.35;
  if ((e.cc & CC.Blind) === 0 && range < HUNT_RANGE && ((b && b.aggro) || hunting(c))) range = HUNT_RANGE;
  const n = w.queryTargets(e.x, e.y, range, TEAM_PLAYER, scratch);
  let total = 0;
  if (b) {
    b.threat[0] *= 0.85;
    b.threat[1] *= 0.85;
    total = b.threat[0] + b.threat[1];
  }
  const cur = c.ai.targetId;
  let best: Actor | null = null;
  let bs = Infinity;
  for (let i = 0; i < n; i++) {
    const a = scratch[i];
    const dx = a.x - e.x;
    const dy = a.y - e.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if ((a.cc & CC.Stealth) !== 0 && d > 2) continue;
    const isPlayer = a.kind === EntKind.Player;
    let score = mode === PICK_FAR ? 30 / (d + 3) : d + 3;
    score /= 1 + a.taunt * 2;
    if (isPlayer && b && total > 1e-6) score /= 1 + (b.threat[a.ownerPlayer] / total) * 3;
    if (!isPlayer) score *= mode === PICK_ASSASSIN && a.taunt <= 0 ? 3 : 1.15;
    if (mode === PICK_ASSASSIN && isPlayer) {
      score *= 0.5 + a.hp / a.maxHp;
      const partner = w.playerActor(a.ownerPlayer === 0 ? 1 : 0);
      if (partner && partner.alive && !partner.downed) {
        const px = partner.x - a.x;
        const py = partner.y - a.y;
        const iso = Math.min(1, Math.sqrt(px * px + py * py) / 10);
        score *= 1.3 - 0.6 * iso;
      }
    }
    if (a.id === cur) score *= 0.75;
    if (score < bs || (score === bs && best !== null && a.id < best.id)) {
      bs = score;
      best = a;
    }
  }
  return best;
}
