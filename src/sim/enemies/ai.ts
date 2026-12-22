/**
 * Enemy brain engine: registries for AI archetypes and attack patterns, the attack state machine
 * (idle → windup → fire → [active] → recover), cooldowns, target selection, CC handling, movement
 * integration (direct line or flow field), plus helper functions for archetypes and patterns.
 */
import { isBossDef } from '../../data/registry';
import { ANIM_IDS, type BossDef, type EnemyAttackDef, type EnemyDef } from '../../data/types';
import { DB } from '../../data/registry';
import { turnTowards } from '../../shared/math';
import { hasLos, moveActor, separate, stepKnockback } from '../core/collision';
import { CC, CC_NO_ACT, CC_NO_MOVE, TEAM_PLAYER, type Actor, type AiState } from '../core/entities';
import { walkable } from '../core/nav';
import { S } from '../core/stats';
import type { World } from '../core/world';
import { stepReaction } from '../combat/impact';
import type { AiArchetypeImpl, AiCtx, AttackCtx, AttackPatternImpl } from './types';

export const AI_IDLE = 0;
export const AI_WINDUP = 1;
export const AI_ACTIVE = 2;
export const AI_RECOVER = 3;

const archetypes = new Map<string, AiArchetypeImpl>();
const patterns = new Map<string, AttackPatternImpl>();
const warned = new Set<string>();

/** Register an AI archetype implementation (EnemyDef.ai.archetype). */
export function registerAiArchetype(id: string, impl: AiArchetypeImpl): void {
  archetypes.set(id, impl);
}
/** Register an attack pattern implementation (EnemyAttackDef.pattern). */
export function registerAttackPattern(id: string, impl: AttackPatternImpl): void {
  patterns.set(id, impl);
}
export function getAiArchetype(id: string): AiArchetypeImpl | undefined {
  return archetypes.get(id);
}
export function getAttackPattern(id: string): AttackPatternImpl | undefined {
  return patterns.get(id);
}
export function hasAiArchetype(id: string): boolean {
  return archetypes.has(id);
}

const ANIM_IDLE = ANIM_IDS.indexOf('idle');
const scratch: Actor[] = [];
const navDir = { x: 0, y: 0 };

const ctx: AiCtx = {
  w: null as unknown as World,
  e: null as unknown as Actor,
  def: null as unknown as EnemyDef,
  ai: null as unknown as AiState,
  dt: 0,
  target: null,
  dist: Infinity,
  dir: 0,
  los: false,
  p(name: string, dflt = 0): number {
    const v = this.def.ai.params?.[name];
    return v === undefined ? dflt : v;
  },
};
const actx: AttackCtx = {
  w: null as unknown as World,
  e: null as unknown as Actor,
  def: null as unknown as EnemyDef,
  atk: null as unknown as EnemyAttackDef,
  ai: null as unknown as AiState,
  dt: 0,
  target: null,
  amount: 0,
  p(name: string, dflt = 0): number {
    const v = this.atk.params[name];
    return v === undefined ? dflt : v;
  },
};

// ── helpers for archetypes ─────────────────────────────────────────────────────

/** Walk towards a point: straight if the line is walkable, otherwise along the flow field of the targeted player. */
export function aiMoveTo(c: AiCtx, x: number, y: number, speedMul = 1): void {
  const e = c.e;
  const dx = x - e.x;
  const dy = y - e.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 0.05) {
    c.ai.moveX = c.ai.moveY = 0;
    return;
  }
  c.ai.moveMul = speedMul;
  if (!e.flying && c.target && c.target.player && !walkable(c.w.layout, e.x, e.y, x, y, false, e.radius + 0.05)) {
    const field = c.w.nav.toPlayer[c.target.player.index];
    if (field.direction(e.x, e.y, navDir)) {
      c.ai.moveX = navDir.x;
      c.ai.moveY = navDir.y;
      return;
    }
  }
  c.ai.moveX = dx / d;
  c.ai.moveY = dy / d;
}
/** Close in on the target until within `stopDist` (centre distance). */
export function aiApproach(c: AiCtx, stopDist: number, speedMul = 1): void {
  if (!c.target || c.dist <= stopDist) {
    c.ai.moveX = c.ai.moveY = 0;
    return;
  }
  aiMoveTo(c, c.target.x, c.target.y, speedMul);
}
/** Stay between `min` and `max` metres from the target: back off when too close, approach when too far, else strafe. */
export function aiKeepDistance(c: AiCtx, min: number, max: number, speedMul = 1): void {
  const t = c.target;
  if (!t) {
    c.ai.moveX = c.ai.moveY = 0;
    return;
  }
  if (c.dist < min) {
    c.ai.moveMul = speedMul;
    c.ai.moveX = -Math.cos(c.dir);
    c.ai.moveY = -Math.sin(c.dir);
  } else if (c.dist > max || !c.los) aiMoveTo(c, t.x, t.y, speedMul);
  else aiStrafe(c, speedMul * 0.5);
}
/** Circle around the target; the direction flips now and then. */
export function aiStrafe(c: AiCtx, speedMul = 0.6): void {
  const ai = c.ai;
  if (c.w.rng.ai.next() < c.dt * 0.4) ai.strafe = -ai.strafe;
  ai.moveMul = speedMul;
  ai.moveX = -Math.sin(c.dir) * ai.strafe;
  ai.moveY = Math.cos(c.dir) * ai.strafe;
}
export function aiStop(c: AiCtx): void {
  c.ai.moveX = c.ai.moveY = 0;
}

/** Steps by which the active modifiers open the attacks of wardens and bosses early (script 'mod_boss_gate'). */
function bossGateLevels(w: World): number {
  let n = 0;
  for (let i = 0; i < w.modifiers.length; i++) {
    const m = w.modifiers[i].def;
    if (m.script === 'mod_boss_gate') n += m.params?.levels ?? 1;
  }
  return n;
}
/**
 * Is this locked attack among the next `bossGateLevels` steps this boss would learn on higher difficulties? A step is a
 * difficulty on which he has something new — most of them learn nothing on Veteran, so plain levels would often be empty.
 */
function gateOpened(w: World, def: BossDef, order: number, min: number): boolean {
  const steps = bossGateLevels(w);
  if (steps <= 0) return false;
  let seen = 0;
  let before = 0;
  for (let i = 0; i < def.attacks.length; i++) {
    const m = def.attacks[i].minDifficulty;
    if (m === undefined || m <= order || m >= min || (seen & (1 << m)) !== 0) continue;
    seen |= 1 << m;
    before++;
  }
  return before < steps;
}
/** Difficulty / New Game Plus / boss phase gate of one attack (EnemyAttackDef.minDifficulty, ngPlus, BossPhaseDef.attacks). */
export function aiAttackAllowed(w: World, def: EnemyDef | BossDef, ai: AiState, atk: EnemyAttackDef): boolean {
  if (atk.ngPlus && !w.ngPlus) return false;
  if (atk.minDifficulty !== undefined) {
    const d = DB.difficulties.find(w.difficultyId);
    const order = d ? d.order : 0;
    if (order < atk.minDifficulty && !(isBossDef(def) && gateOpened(w, def, order, atk.minDifficulty))) return false;
  }
  if (ai.phase >= 0 && isBossDef(def)) {
    const ph = def.phases[ai.phase];
    if (ph && !ph.attacks.includes(atk.id)) return false;
  }
  return !ai.silenced || isBasicAttack(def, atk);
}

/** The basic attack of an enemy is the one with the shortest cooldown; everything else counts as a skill. */
function isBasicAttack(def: EnemyDef | BossDef, atk: EnemyAttackDef): boolean {
  for (let i = 0; i < def.attacks.length; i++) if (def.attacks[i].cooldown < atk.cooldown) return false;
  return true;
}

/**
 * Pick a usable attack (cooldown ready, target within its range band, allowed in the current boss phase /
 * difficulty) by weight and start it. Returns true if an attack started.
 */
export function aiTryAttack(c: AiCtx): boolean {
  const ai = c.ai;
  const t = c.target;
  if (!t || ai.gcd > 0 || ai.state !== AI_IDLE) return false;
  const attacks = c.def.attacks;
  // overlapping bodies: a negative gap would count as "too close" for attacks that start at 0
  const gap = Math.max(0, c.dist - c.e.radius - t.radius);
  let total = 0;
  for (let i = 0; i < attacks.length && i < ai.cds.length; i++) {
    const atk = attacks[i];
    if (ai.cds[i] > 0) continue;
    if (gap < atk.range[0] || gap > atk.range[1]) continue;
    if (atk.range[1] > 4 && !c.los) continue;
    if (!aiAttackAllowed(c.w, c.def, ai, atk) || !patterns.has(atk.pattern)) continue;
    total += atk.weight ?? 1;
  }
  if (total <= 0) return false;
  let r = c.w.rng.ai.next() * total;
  for (let i = 0; i < attacks.length && i < ai.cds.length; i++) {
    const atk = attacks[i];
    if (ai.cds[i] > 0) continue;
    if (gap < atk.range[0] || gap > atk.range[1]) continue;
    if (atk.range[1] > 4 && !c.los) continue;
    if (!aiAttackAllowed(c.w, c.def, ai, atk) || !patterns.has(atk.pattern)) continue;
    r -= atk.weight ?? 1;
    if (r < 0) return aiStartAttack(c, i);
  }
  return false;
}

function fillAttackCtx(w: World, e: Actor, def: EnemyDef | BossDef, ai: AiState, atk: EnemyAttackDef, dt: number): void {
  actx.w = w;
  actx.e = e;
  actx.def = def;
  actx.atk = atk;
  actx.ai = ai;
  actx.dt = dt;
  actx.target = ai.targetId ? w.getAlive(ai.targetId) : null;
  actx.amount = e.stats[S.weaponDamage] * atk.dmg;
}

/** Start the attack with index `idx` of the enemy's attack list (ignores range checks). */
export function aiStartAttack(c: AiCtx, idx: number): boolean {
  const atk = c.def.attacks[idx];
  const pattern = atk ? patterns.get(atk.pattern) : undefined;
  if (!atk || !pattern) {
    if (atk && !warned.has(atk.pattern)) {
      warned.add(atk.pattern);
      console.warn(`[sim] unknown attack pattern "${atk.pattern}" (enemy ${c.def.id})`);
    }
    return false;
  }
  const ai = c.ai;
  const e = c.e;
  ai.state = AI_WINDUP;
  ai.noChain = false;
  ai.atkIdx = idx;
  ai.pattern = pattern;
  ai.atkT = atk.windup;
  ai.atkDur = atk.windup;
  ai.moveX = ai.moveY = 0;
  const t = c.target;
  if (t) {
    ai.aimX = t.x;
    ai.aimY = t.y;
    ai.aimDir = Math.atan2(t.y - e.y, t.x - e.x);
    e.facing = ai.aimDir;
  } else {
    ai.aimDir = e.facing;
    ai.aimX = e.x + Math.cos(e.facing) * 2;
    ai.aimY = e.y + Math.sin(e.facing) * 2;
  }
  e.anim = ANIM_IDS.indexOf(atk.anim);
  e.animSeq = (e.animSeq + 1) & 0xffff;
  e.animDur = atk.windup + atk.recover;
  e.animT = e.animDur;
  fillAttackCtx(c.w, e, c.def, ai, atk, c.dt);
  if (atk.audio) c.w.emit({ t: 'sfx', id: atk.audio, x: e.x, y: e.y });
  if (pattern.begin) pattern.begin(actx);
  if (atk.windup <= 0) fireAttack(c.w, e, c.def, ai, atk, c.dt);
  return true;
}

function finishAttack(ai: AiState, atk: EnemyAttackDef): void {
  ai.state = AI_RECOVER;
  ai.atkT = atk.recover;
  if (ai.atkIdx >= 0 && ai.atkIdx < ai.cds.length) ai.cds[ai.atkIdx] = atk.cooldown;
  ai.gcd = Math.max(ai.gcd, 0.25);
}

function fireAttack(w: World, e: Actor, def: EnemyDef | BossDef, ai: AiState, atk: EnemyAttackDef, dt: number): void {
  const pattern = ai.pattern as AttackPatternImpl;
  fillAttackCtx(w, e, def, ai, atk, dt);
  if (ai.teleId) {
    w.telegraphEnd(ai.teleId);
    ai.teleId = 0;
  }
  pattern.fire(actx);
  if (!e.alive) return;
  if (pattern.active) ai.state = AI_ACTIVE;
  else {
    if (pattern.end) pattern.end(actx, false);
    finishAttack(ai, atk);
  }
}

/** Abort the running attack (hard CC, death, scripted interrupts). */
export function aiCancelAttack(w: World, e: Actor): void {
  const ai = e.ai;
  if (!ai || ai.state === AI_IDLE || !e.enemyDef) return;
  const atk = e.enemyDef.attacks[ai.atkIdx];
  if (ai.teleId) {
    w.telegraphEnd(ai.teleId);
    ai.teleId = 0;
  }
  if (atk && ai.pattern && ai.pattern.end && (ai.state === AI_WINDUP || ai.state === AI_ACTIVE)) {
    fillAttackCtx(w, e, e.enemyDef, ai, atk, 0);
    ai.pattern.end(actx, true);
  }
  if (atk && ai.atkIdx < ai.cds.length) ai.cds[ai.atkIdx] = Math.min(atk.cooldown, 1.5);
  ai.state = AI_IDLE;
  ai.pattern = null;
  e.animT = 0;
}

/**
 * Taunt: the enemy targets `by` for `duration` seconds regardless of its own target selection. Bosses and wardens
 * are immune (returns false). Ends early when `by` goes down, dies or vanishes in stealth; fear, stuns etc. keep
 * their priority (the remaining taunt time applies afterwards). A newer taunt replaces an older one.
 */
export function tauntEnemy(w: World, e: Actor, by: Actor, duration: number): boolean {
  const ai = e.ai;
  if (!ai || !e.alive || e.boss || e.miniboss || !(duration > 0)) return false;
  ai.tauntId = by.id;
  ai.tauntUntil = w.time + duration;
  ai.targetId = by.id;
  return true;
}

/** Default target selection: nearest player-side actor, weighted by taunt; ignores stealthed actors beyond 2 m. */
export function aiPickTarget(w: World, e: Actor, range: number): Actor | null {
  if ((e.cc & CC.Confuse) !== 0) {
    // confused: any actor nearby, friend or foe
    const n = w.queryTargets(e.x, e.y, 10, -1, scratch);
    if (n > 1) {
      const pick = scratch[w.rng.ai.int(0, n - 1)];
      return pick === e ? scratch[(scratch.indexOf(pick) + 1) % n] : pick;
    }
    return null;
  }
  const n = w.queryTargets(e.x, e.y, range, TEAM_PLAYER, scratch);
  let best: Actor | null = null;
  let bs = Infinity;
  for (let i = 0; i < n; i++) {
    const a = scratch[i];
    const dx = a.x - e.x;
    const dy = a.y - e.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if ((a.cc & CC.Stealth) !== 0 && d > 2) continue;
    let score = d / (1 + a.taunt);
    if (a.id === e.ai?.targetId) score *= 0.75; // stick to the current target
    if (score < bs || (score === bs && best !== null && a.id < best.id)) {
      bs = score;
      best = a;
    }
  }
  return best;
}

/** Per-tick update of one enemy (statuses are ticked by the caller). */
export function stepEnemy(w: World, e: Actor, dt: number): void {
  const ai = e.ai;
  const def = e.enemyDef;
  if (!ai || !def) return;
  ai.age += dt;
  if (e.animT > 0) {
    e.animT -= dt;
    if (e.animT <= 0 && e.anim !== ANIM_IDLE) {
      e.anim = ANIM_IDLE;
      e.animDur = 0;
    }
  }
  if (ai.spawnT > 0) {
    ai.spawnT -= dt;
    if (ai.spawnT <= 0) e.targetable = true;
    return;
  }
  for (let i = 0; i < ai.cds.length; i++) if (ai.cds[i] > 0) ai.cds[i] -= dt;
  if (ai.gcd > 0) ai.gcd -= dt;
  for (let i = 0; i < e.affixes.length; i++) e.affixes[i].tick?.(w, e, dt);
  if (!e.alive) return;

  // flinch / broken stagger bar (combat/impact): no thinking, no attacks, only the push plays out
  if ((e.staggerT > 0 || e.stagger > 0 || e.flinchT > 0) && stepReaction(w, e, dt)) {
    stepKnockback(w, e, dt);
    return;
  }
  if (e.noAi || !w.rules.aiEnabled || !ai.arch) {
    stepKnockback(w, e, dt);
    return;
  }
  if ((e.cc & CC_NO_ACT) !== 0) {
    if (ai.state !== AI_IDLE) aiCancelAttack(w, e);
    if ((e.cc & CC.Fear) !== 0 && (e.cc & CC_NO_MOVE) === 0 && e.baseSpeed > 0) {
      const dx = e.x - e.fearX;
      const dy = e.y - e.fearY;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const sp = e.baseSpeed * (1 + e.stats[S.moveSpeed]) * 0.8 * dt;
      moveActor(w, e, (dx / d) * sp, (dy / d) * sp);
      e.facing = Math.atan2(dy, dx);
    }
    stepKnockback(w, e, dt);
    return;
  }

  ai.silenced = (e.cc & CC.Silence) !== 0;
  // target
  ctx.w = w;
  ctx.e = e;
  ctx.def = def;
  ctx.ai = ai;
  ctx.dt = dt;
  ai.retargetT -= dt;
  let target = ai.targetId ? w.getAlive(ai.targetId) : null;
  if (target && !target.targetable) target = null;
  if (ai.tauntId !== 0) {
    const by = w.time < ai.tauntUntil ? w.getAlive(ai.tauntId) : null;
    if (by && by.targetable) {
      target = by;
      ai.targetId = by.id;
      if (ai.retargetT < 0.2) ai.retargetT = 0.2;
    } else ai.tauntId = 0;
  }
  if (target && (target.cc & CC.Stealth) !== 0) {
    const sx = target.x - e.x;
    const sy = target.y - e.y;
    if (sx * sx + sy * sy > 4) target = null; // lost sight of a stealthed target
  }
  if (!target || ai.retargetT <= 0) {
    ai.retargetT = 0.4 + ((e.id & 7) * 0.02);
    ctx.target = target;
    const custom = ai.arch.pickTarget ? ai.arch.pickTarget(ctx) : undefined;
    const aggro = (def.ai.params?.aggro ?? 60) * ((e.cc & CC.Blind) !== 0 ? 0.35 : 1);
    target = custom !== undefined ? custom : aiPickTarget(w, e, aggro);
    ai.targetId = target ? target.id : 0;
  }
  ctx.target = target;
  if (target) {
    const dx = target.x - e.x;
    const dy = target.y - e.y;
    ctx.dist = Math.sqrt(dx * dx + dy * dy);
    ctx.dir = ctx.dist > 1e-4 ? Math.atan2(dy, dx) : e.facing;
    ctx.los = ctx.dist < 2.5 || hasLos(w, e.x, e.y, target.x, target.y);
  } else {
    ctx.dist = Infinity;
    ctx.dir = e.facing;
    ctx.los = false;
  }

  ai.moveX = ai.moveY = 0;
  ai.moveMul = 1;
  if (ai.state === AI_IDLE) {
    ai.arch.think(ctx);
  } else {
    const atk = def.attacks[ai.atkIdx];
    const pattern = ai.pattern;
    if (!atk || !pattern) ai.state = AI_IDLE;
    else if (ai.state === AI_WINDUP) {
      ai.atkT -= dt;
      fillAttackCtx(w, e, def, ai, atk, dt);
      if (pattern.windup) pattern.windup(actx, ai.atkT);
      // (the windup itself may have ended the attack: a broken verse, a daze)
      if (ai.atkT <= 0 && ai.pattern === pattern) fireAttack(w, e, def, ai, atk, dt);
    } else if (ai.state === AI_ACTIVE) {
      fillAttackCtx(w, e, def, ai, atk, dt);
      const cont = pattern.active ? pattern.active(actx) : false;
      if (!cont && e.alive && ai.state === AI_ACTIVE) {
        if (pattern.end) pattern.end(actx, false);
        finishAttack(ai, atk);
      }
    } else {
      ai.atkT -= dt;
      if (ai.atkT <= 0) {
        ai.state = AI_IDLE;
        ai.pattern = null;
        // combo chains (EnemyAttackDef.chain): the follow-up starts immediately, ignoring range and cooldown
        if (atk.chain && target && !ai.noChain) {
          const attacks = def.attacks;
          for (let i = 0; i < attacks.length; i++) {
            if (attacks[i].id !== atk.chain) continue;
            if (aiAttackAllowed(w, def, ai, attacks[i])) aiStartAttack(ctx, i);
            break;
          }
        }
      }
    }
  }
  if (!e.alive) return;

  // movement
  if ((ai.moveX !== 0 || ai.moveY !== 0) && e.baseSpeed > 0 && (e.cc & CC_NO_MOVE) === 0) {
    const sp = e.baseSpeed * (1 + e.stats[S.moveSpeed]) * ai.moveMul * dt;
    moveActor(w, e, ai.moveX * sp, ai.moveY * sp);
    if (ai.state === AI_IDLE) {
      const want = target && ctx.dist < 6 ? ctx.dir : Math.atan2(ai.moveY, ai.moveX);
      e.facing = turnTowards(e.facing, want, 10 * ai.turnMul * dt);
    }
  } else if (ai.state === AI_IDLE && target) {
    e.facing = turnTowards(e.facing, ctx.dir, 8 * ai.turnMul * dt);
  }
  if (e.kbFactor > 0 && ((w.tick + e.id) & 1) === 0) separate(w, e, dt * 2);
  stepKnockback(w, e, dt);
}

/** Notify the archetype that the enemy was damaged (called from the affix/damage hook chain by spawn.ts). */
export function aiOnDamaged(w: World, e: Actor, src: Actor | null, amount: number): void {
  const ai = e.ai;
  if (!ai || !ai.arch || !ai.arch.onDamaged || !e.enemyDef) return;
  ctx.w = w;
  ctx.e = e;
  ctx.def = e.enemyDef;
  ctx.ai = ai;
  ctx.dt = 0;
  ctx.target = ai.targetId ? w.getAlive(ai.targetId) : null;
  ai.arch.onDamaged(ctx, src, amount);
}

/** Run an archetype's init hook. */
export function aiInit(w: World, e: Actor): void {
  const ai = e.ai;
  if (!ai || !ai.arch || !ai.arch.init || !e.enemyDef) return;
  ctx.w = w;
  ctx.e = e;
  ctx.def = e.enemyDef;
  ctx.ai = ai;
  ctx.dt = 0;
  ctx.target = null;
  ctx.dist = Infinity;
  ctx.dir = e.facing;
  ctx.los = false;
  ai.arch.init(ctx);
}
