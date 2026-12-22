/**
 * Enemy scaling (see docs/BALANCE.md). EnemyDef.hp / damage are values at enemy level 1; they are scaled by
 * level, difficulty, player count, elite status and expedition modifiers.
 */
import type { DifficultyDef, EnemyDef, PropDef } from '../../data/types';

export const TWO_PLAYER_HP_MUL = 1.6;
export const ELITE_HP_MUL = 9;
/**
 * Ordinary enemies (not elite, warden or boss) fall in a few blows — swarm 1–2, standard 3–4 with a medium or heavy
 * weapon (docs/GAME_FEEL.md §3) — and come in larger groups instead.
 */
export const NORMAL_HP_MUL = 0.86;
export const ELITE_DMG_MUL = 1.25;
export const ELITE_XP_MUL = 4;

/** hp multiplier at an enemy level: (1 + 0.16·(L−1)) · 1.022^(L−1)  → ×1 at L1, ×3.0 at L10, ×10.6 at L30, ×37.7 at L60 */
export function enemyHpLevelMul(level: number): number {
  const l = Math.max(1, level) - 1;
  return (1 + 0.16 * l) * Math.pow(1.022, l);
}
/** hp multiplier of a destructible prop in a room of this enemy level (PropDef.destructible). */
export function propHpMul(def: PropDef, level: number): number {
  return def.destructible?.scaling === 'fixed' ? 1 : enemyHpLevelMul(level);
}
/** damage multiplier at an enemy level: (1 + 0.10·(L−1)) · 1.02^(L−1)  → ×1 at L1, ×2.3 at L10, ×6.9 at L30, ×22.2 at L60 */
export function enemyDmgLevelMul(level: number): number {
  const l = Math.max(1, level) - 1;
  return (1 + 0.1 * l) * Math.pow(1.02, l);
}
/** armor grows slowly so that physical builds keep their relative value. */
export function enemyArmorLevelMul(level: number): number {
  return 1 + 0.02 * (Math.max(1, level) - 1);
}

export function scaledEnemyHp(def: EnemyDef, level: number, difficulty: DifficultyDef | null | undefined, players: number, elite: boolean): number {
  const rank = elite ? ELITE_HP_MUL : def.category === 'boss' || def.category === 'miniboss' ? 1 : NORMAL_HP_MUL;
  return Math.round(def.hp * enemyHpLevelMul(level) * (difficulty ? difficulty.enemyHp : 1) * (players >= 2 ? TWO_PLAYER_HP_MUL : 1) * rank);
}
export function scaledEnemyDamage(def: EnemyDef, level: number, difficulty: DifficultyDef | null | undefined, elite: boolean): number {
  return def.damage * enemyDmgLevelMul(level) * (difficulty ? difficulty.enemyDmg : 1) * (elite ? ELITE_DMG_MUL : 1);
}
export function scaledEnemyXp(def: EnemyDef, level: number, difficulty: DifficultyDef | null | undefined, elite: boolean): number {
  return Math.round(def.xp * (1 + 0.12 * (Math.max(1, level) - 1)) * (difficulty ? difficulty.xpMul : 1) * (elite ? ELITE_XP_MUL : 1));
}
/**
 * Share of its experience a summoned enemy (Actor.spawnedBy) is worth. All other spoils (loot, shards, soul energy,
 * kill progress) belong to enemies that came with the room: a summoner must not be worth keeping alive.
 */
export const SUMMON_XP_MUL = 0.25;

/** Effective enemy level for a base level on a difficulty. */
export function enemyLevelFor(baseLevel: number, difficulty: DifficultyDef | null | undefined): number {
  return Math.max(1, Math.round(baseLevel + (difficulty ? difficulty.enemyLevelBonus : 0)));
}
