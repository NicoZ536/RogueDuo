/**
 * Elite affix scripts. EliteAffixDef.script selects an implementation; stats / multipliers on the def are
 * applied generically by spawnEnemy. All hooks are optional.
 */
import type { EliteAffixDef } from '../../data/types';
import type { Actor } from '../core/entities';
import type { World } from '../core/world';

export interface EliteAffixImpl {
  /** After the elite spawned (stats applied). */
  onSpawn?(w: World, e: Actor, def: EliteAffixDef): void;
  /** Every tick while alive. */
  tick?(w: World, e: Actor, dt: number): void;
  /** The elite dealt damage. */
  onHit?(w: World, e: Actor, target: Actor, amount: number, hf: number): void;
  /** The elite took damage. */
  onDamaged?(w: World, e: Actor, src: Actor | null, amount: number, hf: number): void;
  onDeath?(w: World, e: Actor, killer: Actor | null): void;
}

const impls = new Map<string, EliteAffixImpl>();
export function registerEliteAffixScript(id: string, impl: EliteAffixImpl): void {
  impls.set(id, impl);
}
export function getEliteAffixScript(id: string): EliteAffixImpl | undefined {
  return impls.get(id);
}
