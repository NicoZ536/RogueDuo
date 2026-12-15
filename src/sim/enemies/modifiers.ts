/**
 * Expedition modifier scripts (ExpeditionModifierDef.script). The data-only parts of a modifier
 * (enemyStats, enemy*Mul, playerBundle) are applied generically; scripts add special behaviour.
 */
import type { ExpeditionModifierDef } from '../../data/types';
import type { Actor } from '../core/entities';
import type { World } from '../core/world';

export interface ModifierScript {
  /** The modifier became active (run start or curse picked up). */
  onStart?(w: World, def: ExpeditionModifierDef): void;
  /** A new room was entered. */
  onRoomStart?(w: World, def: ExpeditionModifierDef): void;
  /** Every tick. */
  tick?(w: World, def: ExpeditionModifierDef, dt: number): void;
  /** An enemy spawned (after scaling). */
  onEnemySpawn?(w: World, def: ExpeditionModifierDef, e: Actor): void;
}

const impls = new Map<string, ModifierScript>();
export function registerModifierScript(id: string, impl: ModifierScript): void {
  impls.set(id, impl);
}
export function getModifierScript(id: string): ModifierScript | undefined {
  return impls.get(id);
}
