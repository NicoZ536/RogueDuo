/**
 * Attack selection for library archetypes: a weighted pick like the core `aiTryAttack`, plus
 *   - generic conditions from EnemyAttackDef.params: needsLos (default: attacks reaching beyond 4 m), hpBelow /
 *     hpAbove (own hp fraction), targetHpBelow, minAllies (other living enemies within 12 m)
 *   - per-pattern conditions (registerPatternCondition): summon caps, "an ally is hurt", "not enraged yet" …
 *   - an optional filter (module-level function, no closures) and a penalty for repeating the previous attack.
 */
import type { EnemyAttackDef } from '../../data/types';
import { TEAM_ENEMY, type Actor } from '../core/entities';
import { AI_IDLE, aiAttackAllowed, aiStartAttack, getAttackPattern } from '../enemies/ai';
import type { AiCtx } from '../enemies/types';
import { brainOf } from './brain';
import { maySwing, noteSwing } from './director';

export type AttackFilter = (atk: EnemyAttackDef, c: AiCtx) => boolean;
export type PatternCondition = (c: AiCtx, atk: EnemyAttackDef) => boolean;

const conditions = new Map<string, PatternCondition>();
/** Register a usability check for a pattern (e.g. heal only when somebody is hurt). */
export function registerPatternCondition(pattern: string, fn: PatternCondition): void {
  conditions.set(pattern, fn);
}

const weights = new Float32Array(32);
/** Seconds until an attack whose situational condition failed is considered again. */
export const CONDITION_RETRY = 0.4;
const scratch: Actor[] = [];

/** Living allies (same team, not the enemy itself) within `radius`. */
export function countAllies(c: AiCtx, radius: number): number {
  const n = c.w.hash.query(c.e.x, c.e.y, radius, TEAM_ENEMY, scratch);
  let k = 0;
  for (let i = 0; i < n; i++) if (scratch[i] !== c.e && scratch[i].enemyDef) k++;
  return k;
}

/** Can this attack be started right now (cooldown, range band, gates, conditions)? */
export function attackUsable(c: AiCtx, idx: number, filter?: AttackFilter): boolean {
  const ai = c.ai;
  const t = c.target;
  const atk = c.def.attacks[idx];
  if (!atk || !t || idx >= ai.cds.length || ai.cds[idx] > 0) return false;
  // overlapping bodies: a negative gap would count as "too close" for attacks that start at 0
  const gap = Math.max(0, c.dist - c.e.radius - t.radius);
  if (gap < atk.range[0] || gap > atk.range[1]) return false;
  const p = atk.params;
  const needsLos = p.needsLos !== undefined ? p.needsLos > 0 : atk.range[1] > 4;
  if (needsLos && !c.los) return false;
  if (!aiAttackAllowed(c.w, c.def, ai, atk) || !getAttackPattern(atk.pattern)) return false;
  if (filter && !filter(atk, c)) return false;
  if (!maySwing(c.w, c.e, t, atk)) return false;
  if (p.hpBelow !== undefined && c.e.hp > c.e.maxHp * p.hpBelow) return false;
  if (p.hpAbove !== undefined && c.e.hp < c.e.maxHp * p.hpAbove) return false;
  if (p.targetHpBelow !== undefined && t.hp > t.maxHp * p.targetHpBelow) return false;
  const cond = conditions.get(atk.pattern);
  if ((p.minAllies !== undefined && p.minAllies > 0 && countAllies(c, 12) < p.minAllies) || (cond && !cond(c, atk))) {
    // situational checks (somebody to heal, room for another add …) query the world: look again in a moment,
    // not on every plan tick
    ai.cds[idx] = CONDITION_RETRY;
    return false;
  }
  return true;
}

/**
 * Pick a usable attack and start it. Returns true if an attack started.
 * Attacks with `params.priority` > 0 are timed attacks: the highest priority one that is usable goes first (even
 * with weight 0); everything else is a weighted pick with a penalty for repeating the previous attack.
 * `weight: 0` without priority is never picked (mechanic parameter carriers, scripted attacks).
 */
export function pickAttack(c: AiCtx, filter?: AttackFilter): boolean {
  const ai = c.ai;
  if (!c.target || ai.gcd > 0 || ai.state !== AI_IDLE) return false;
  const attacks = c.def.attacks;
  const n = Math.min(attacks.length, ai.cds.length, weights.length);
  const b = brainOf(ai);
  let total = 0;
  let prio = -1;
  let prioVal = 0;
  for (let i = 0; i < n; i++) {
    weights[i] = 0;
    const wt = attacks[i].weight ?? 1;
    const pr = attacks[i].params.priority;
    if (pr !== undefined && pr > prioVal) {
      if (attackUsable(c, i, filter)) {
        prio = i;
        prioVal = pr;
      }
      continue;
    }
    if (wt <= 0 || !attackUsable(c, i, filter)) continue;
    weights[i] = b && b.lastAtk === i ? wt * 0.35 : wt;
    total += weights[i];
  }
  if (prio >= 0) return startAttack(c, prio);
  if (total <= 0) return false;
  let r = c.w.rng.ai.next() * total;
  let last = -1;
  for (let i = 0; i < n; i++) {
    if (weights[i] <= 0) continue;
    last = i;
    r -= weights[i];
    if (r < 0) return startAttack(c, i);
  }
  return last >= 0 ? startAttack(c, last) : false;
}

/** Index of the first attack accepted by `filter` that could be used in principle (-1 if none). */
export function findAttackWhere(c: AiCtx, filter: AttackFilter): number {
  const attacks = c.def.attacks;
  for (let i = 0; i < attacks.length && i < c.ai.cds.length; i++) {
    const atk = attacks[i];
    if ((atk.weight ?? 1) <= 0 && !(atk.params.priority > 0)) continue;
    if (!getAttackPattern(atk.pattern) || !aiAttackAllowed(c.w, c.def, c.ai, atk)) continue;
    if (filter(atk, c)) return i;
  }
  return -1;
}

/** Start an attack by index and remember it for the anti-repeat weighting. */
export function startAttack(c: AiCtx, idx: number): boolean {
  if (!aiStartAttack(c, idx)) return false;
  noteSwing(c.w, c.e, c.target, c.def.attacks[idx]);
  const b = brainOf(c.ai);
  if (b) {
    b.lastAtk = idx;
    b.attacks++;
  }
  return true;
}

/** Index of the first attack with the given pattern (-1 if none). */
export function findAttack(c: AiCtx, pattern: string): number {
  const attacks = c.def.attacks;
  for (let i = 0; i < attacks.length; i++) if (attacks[i].pattern === pattern) return i;
  return -1;
}

/** Largest `range[1]` among the attacks usable in principle (cooldowns ignored) — the "engage distance". */
export function maxAttackRange(c: AiCtx): number {
  const attacks = c.def.attacks;
  let r = 0;
  for (let i = 0; i < attacks.length; i++) {
    const atk = attacks[i];
    if ((atk.weight ?? 1) <= 0 || !getAttackPattern(atk.pattern)) continue;
    if (atk.range[1] > r) r = atk.range[1];
  }
  return r;
}

// ready-made filters ---------------------------------------------------------------------------------------------
export const isMeleeAttack: AttackFilter = (atk) => atk.range[1] <= 4;
export const isRangedAttack: AttackFilter = (atk) => atk.range[1] > 4;
export const isChargeAttack: AttackFilter = (atk) => atk.pattern === 'charge' || atk.pattern === 'leap' || atk.pattern === 'teleport_strike';
export const isNotChargeAttack: AttackFilter = (atk) => atk.pattern !== 'charge' && atk.pattern !== 'leap' && atk.pattern !== 'teleport_strike';
export const isSupportAttack: AttackFilter = (atk) =>
  atk.pattern === 'heal_allies' || atk.pattern === 'buff_allies' || atk.pattern === 'shield_allies' || atk.pattern === 'summon' || atk.pattern === 'tether';
export const isNotSupportAttack: AttackFilter = (atk) => !isSupportAttack(atk, null as never);
/** Attacks flagged `emerge: 1` are reserved for the moment a burrower surfaces. */
export const isEmergeAttack: AttackFilter = (atk) => atk.params.emerge > 0;
export const isNotEmergeAttack: AttackFilter = (atk) => !(atk.params.emerge > 0);
