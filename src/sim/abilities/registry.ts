/**
 * Ability script registry. AbilityDef.script (default: the ability id) selects the script.
 * Scripts are usually parameterisations of the primitives in abilities/lib.ts.
 */
import type { AbilityScript } from './types';

const scripts = new Map<string, AbilityScript>();

export function registerAbilityScript(id: string, impl: AbilityScript): void {
  scripts.set(id, impl);
}
export function getAbilityScript(id: string): AbilityScript | undefined {
  return scripts.get(id);
}
export function abilityScriptIds(): string[] {
  return Array.from(scripts.keys());
}
