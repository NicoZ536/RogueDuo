/**
 * Weight class of a hit: light / medium / heavy. It drives knockback, flinch, stagger damage, hitstop, camera kick and
 * the size of the impact effects, so every ability gets a consistent punch without per-ability tuning.
 *
 * Derived from the AbilityDef (docs/GAME_FEEL.md §1/§2):
 *   basic attack   by its windup, exactly like the reaction-time table: <= 0.14 s light, <= 0.20 s medium, above heavy;
 *                  ranged basics are at most medium. A combo finisher with clearly more damage is one class heavier.
 *   ultimate       heavy                         dash    medium
 *   channelled     light (every tick is a hit)
 *   other skills   coeff >= 2 or an 'attack_heavy' animation heavy, coeff >= 1 medium, else light
 * Overrides (AbilityDef.params, optional): `weight` 1 = light, 2 = medium, 3 = heavy; `finisherWeight` likewise.
 */
import type { ResolvedAbility } from '../build/ability';
import { HF } from './flags';

export const WEIGHT_LIGHT = 0;
export const WEIGHT_MEDIUM = 1;
export const WEIGHT_HEAVY = 2;

export const LIGHT_WINDUP = 0.14;
export const MEDIUM_WINDUP = 0.2;

function clampWeight(v: number): number {
  return v <= 0 ? WEIGHT_LIGHT : v >= 2 ? WEIGHT_HEAVY : Math.round(v);
}

/** Does the ability hit repeatedly while it channels? */
export function isChannelled(ab: ResolvedAbility): boolean {
  return (ab.params.channel ?? 0) > 0 || ab.tags.includes('channel');
}

export function abilityWeight(ab: ResolvedAbility, step = 0): number {
  const pr = ab.params;
  const def = ab.def;
  let v: number;
  if (pr.weight !== undefined) v = clampWeight(pr.weight - 1);
  else if (def.slot === 'basic') {
    // the unmodified windup: attack speed talents must not turn a hammer into a dagger
    v = def.windup <= LIGHT_WINDUP + 1e-6 ? WEIGHT_LIGHT : def.windup <= MEDIUM_WINDUP + 1e-6 ? WEIGHT_MEDIUM : WEIGHT_HEAVY;
    if ((ab.hf & HF.Melee) === 0 && v > WEIGHT_MEDIUM) v = WEIGHT_MEDIUM;
  } else if (def.slot === 'ultimate') v = WEIGHT_HEAVY;
  else if (def.slot === 'dash') v = WEIGHT_MEDIUM;
  else if (isChannelled(ab)) v = WEIGHT_LIGHT;
  else {
    const coeff = pr.coeff ?? 0;
    v = coeff >= 2 || def.anim === 'attack_heavy' ? WEIGHT_HEAVY : coeff >= 1 ? WEIGHT_MEDIUM : WEIGHT_LIGHT;
  }
  if (def.slot === 'basic' && step > 0) {
    const hits = Math.max(1, Math.round(pr.comboHits ?? 3));
    if (step >= hits - 1) {
      if (pr.finisherWeight !== undefined) return clampWeight(pr.finisherWeight - 1);
      const fin = pr.finisherCoeff ?? pr.coeff3 ?? 0;
      if (fin >= (pr.coeff ?? 1) * 1.3) v++;
    }
  }
  return v > WEIGHT_HEAVY ? WEIGHT_HEAVY : v;
}
