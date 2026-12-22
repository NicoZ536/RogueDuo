/**
 * Where an expedition modifier belongs. Regional ones follow the id convention `mod_<kürzel>_*` and build on the
 * hazards of their region: elsewhere they would raise the reward without any danger. `params.allRegions` marks the
 * exceptions that bring their danger along.
 */
import type { RegionId } from '../shared/ids';
import type { DifficultyDef, ExpeditionModifierDef } from './types';

const REGION_KEY: Readonly<Record<RegionId, string>> = {
  fluesterwald: 'fw',
  aschelande: 'al',
  versunkenes_reich: 'vr',
  frostkrone: 'fk',
  vergessene_wueste: 'vw',
  abgrund: 'ab',
  finsternis: 'fi',
};
const REGIONAL = /^mod_(fw|al|vr|fk|vw|ab|fi)_/;

/** Modifier of this very region or without a region. */
export function modifierAtHome(def: ExpeditionModifierDef, regionId: string | null): boolean {
  const m = REGIONAL.exec(def.id);
  return !m || (regionId !== null && m[1] === REGION_KEY[regionId as RegionId]);
}

/** May players choose the modifier for an expedition into this region? */
export function modifierFitsRegion(def: ExpeditionModifierDef, regionId: string | null): boolean {
  return modifierAtHome(def, regionId) || (def.params?.allRegions ?? 0) > 0;
}

/** Share of a difficulty's loot bonus that also raises gold and experience of the run. */
const LOOT_BONUS_SHARE = 0.2;

/**
 * Multiplier on the gold and experience of a run (RunState.expedition.rewardMul) on top of the difficulty's own goldMul
 * and xpMul: 1 + Σ risk of the modifiers + a fifth of the difficulty's loot bonus. The portal shows the same number.
 */
export function runRewardMul(risk: number, difficulty: DifficultyDef | null | undefined): number {
  return 1 + risk + (difficulty ? Math.max(0, difficulty.lootQuality) * LOOT_BONUS_SHARE : 0);
}
