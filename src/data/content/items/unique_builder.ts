/** Registers a unique item together with its legendary power (`uq_<id>` + `pw_<id>`). */
import type { ClassId, RegionId } from '../../../shared/ids';
import { DB } from '../../registry';
import type { ModBundle, UniqueItemDef } from '../../types';

export interface UniqueSpec {
  id: string;
  name: string;
  base: string;
  rarity?: 'legendary' | 'mythic';
  lore: string;
  classes?: ClassId[];
  region?: RegionId;
  boss?: string;
  minDifficulty?: number;
  ngPlus?: boolean;
  fixedAffixes?: string[];
  set?: string;
  /** Use an already registered power instead of creating `pw_<id>` (set pieces share one). */
  sharedPower?: string;
}

export function unique(spec: UniqueSpec, powerName?: string, powerDesc?: string, bundle?: ModBundle): UniqueItemDef {
  let power = spec.sharedPower;
  if (!power) {
    if (!powerName || !powerDesc || !bundle) throw new Error(`[items] unique "${spec.id}" needs a power`);
    power = `pw_${spec.id}`;
    DB.legendaryPowers.add({ id: power, name: powerName, desc: powerDesc, bundle });
  }
  const def: UniqueItemDef = {
    id: `uq_${spec.id}`,
    name: spec.name,
    base: spec.base,
    rarity: spec.rarity ?? 'legendary',
    power,
    lore: spec.lore,
  };
  if (spec.classes) def.classes = spec.classes;
  if (spec.region) def.region = spec.region;
  if (spec.boss) def.boss = spec.boss;
  if (spec.minDifficulty !== undefined) def.minDifficulty = spec.minDifficulty;
  if (spec.ngPlus) def.ngPlus = true;
  if (spec.fixedAffixes) def.fixedAffixes = spec.fixedAffixes;
  if (spec.set) def.set = spec.set;
  return DB.uniques.add(def);
}
