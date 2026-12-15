/**
 * Extension interfaces for enemy behaviour: AI archetypes (movement / decision making) and attack patterns
 * (what an EnemyAttackDef does). The engine in enemies/ai.ts owns the attack state machine
 * (idle → windup → fire → [active] → recover), cooldowns, CC handling and movement integration.
 */
import type { BossDef, EnemyAttackDef, EnemyDef } from '../../data/types';
import type { Actor, AiState } from '../core/entities';
import type { World } from '../core/world';

/** Context for archetype callbacks. One shared instance — never keep references across ticks. */
export interface AiCtx {
  w: World;
  /** The enemy. */
  e: Actor;
  def: EnemyDef | BossDef;
  ai: AiState;
  dt: number;
  /** Current target (alive, targetable) or null. */
  target: Actor | null;
  /** Centre distance to the target (Infinity without target). */
  dist: number;
  /** Direction to the target in radians (facing without target). */
  dir: number;
  /** Shot line of sight to the target. */
  los: boolean;
  /** Tunable from EnemyDef.ai.params with a default. */
  p(name: string, dflt?: number): number;
}

export interface AiArchetypeImpl {
  /** Called once when the enemy spawned (after stats are set). */
  init?(c: AiCtx): void;
  /**
   * Called every tick while the enemy is free to act (not crowd controlled, not inside an attack).
   * Set the movement intent with the helpers in enemies/ai.ts (aiApproach, aiKeepDistance, aiMoveTo, aiStrafe …)
   * and start attacks with aiTryAttack / aiStartAttack.
   */
  think(c: AiCtx): void;
  /** Custom target selection; return undefined to use the default (nearest player-side actor, taunt aware). */
  pickTarget?(c: AiCtx): Actor | null | undefined;
  /** The enemy took damage. */
  onDamaged?(c: AiCtx, src: Actor | null, amount: number): void;
}

/** Context for attack pattern callbacks. One shared instance — never keep references across ticks. */
export interface AttackCtx {
  w: World;
  e: Actor;
  def: EnemyDef | BossDef;
  atk: EnemyAttackDef;
  ai: AiState;
  dt: number;
  target: Actor | null;
  /** Base damage of this attack: enemy weaponDamage × EnemyAttackDef.dmg. */
  amount: number;
  /** Tunable from EnemyAttackDef.params with a default. */
  p(name: string, dflt?: number): number;
}

export interface AttackPatternImpl {
  /** Windup starts: lock the aim (ai.aimX / aimY / aimDir) and emit telegraphs (store the id in ai.teleId). */
  begin?(c: AttackCtx): void;
  /** Every tick during the windup; `remaining` = seconds until the hit (track the target, late aim lock …). */
  windup?(c: AttackCtx, remaining: number): void;
  /** The hit moment. */
  fire(c: AttackCtx): void;
  /** Sustained phase after `fire` (charges, beams, multi-shot volleys). Return true to continue next tick. */
  active?(c: AttackCtx): boolean;
  /** The attack ended or was interrupted by hard CC / death (clean up telegraphs, zones). */
  end?(c: AttackCtx, interrupted: boolean): void;
}
