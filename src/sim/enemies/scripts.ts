/**
 * Per-enemy behaviour scripts: hooks bound to one EnemyDef id (regional specialities that no library archetype
 * covers). They share the hook set of elite affix scripts and run next to them.
 *
 * `onSpawn` runs after scaling and before the archetype's `init`: it may replace `e.ai.arch` with a wrapped
 * archetype (`getAiArchetype`) or set the guard / weak arc of `e.ai`. State belongs into `Actor.s0..s3` or a
 * WeakMap, never into closures.
 */
import type { Actor } from '../core/entities';
import type { World } from '../core/world';
import type { EliteAffixImpl } from './elite';

export interface EnemyScript extends Omit<EliteAffixImpl, 'onSpawn'> {
  onSpawn?(w: World, e: Actor): void;
}

const scripts = new Map<string, EnemyScript>();
export function registerEnemyScript(enemyId: string, impl: EnemyScript): void {
  scripts.set(enemyId, impl);
}
export function getEnemyScript(enemyId: string): EnemyScript | undefined {
  return scripts.get(enemyId);
}
