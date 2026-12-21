/**
 * Nekromant — content module. Importing this file once registers the class, its abilities, the projectile /
 * zone / summon definitions they use and all six talent trees.
 */
import { DB } from '../../../registry';
import type { TalentTreeDef } from '../../../types';
import { NE_ABILITIES } from './abilities';
import { NEKROMANT } from './class';
import { NE_ABILITY_DEFS, NE_PROJECTILES, NE_SUMMONS, NE_TUNING, NE_ZONES } from './defs';
import { NE_TREE_CLASS } from './trees_class';
import { NE_TREE_FLUECHE } from './trees_flueche';
import { NE_TREE_MODS } from './trees_mods';
import { NE_TREE_PASSIVES } from './trees_passives';
import { NE_TREE_SEELEN } from './trees_seelen';
import { NE_TREE_SKELETTE } from './trees_skelette';

export const NE_TREES: TalentTreeDef[] = [
  NE_TREE_CLASS,
  NE_TREE_SKELETTE,
  NE_TREE_SEELEN,
  NE_TREE_FLUECHE,
  NE_TREE_MODS,
  NE_TREE_PASSIVES,
];

DB.projectiles.addAll(NE_PROJECTILES);
DB.zones.addAll(NE_ZONES);
DB.summons.addAll(NE_SUMMONS);
DB.abilities.addAll(NE_ABILITIES);
DB.talentTrees.addAll(NE_TREES);
DB.classes.add(NEKROMANT);

export { NEKROMANT, NE_ABILITIES, NE_ABILITY_DEFS, NE_PROJECTILES, NE_SUMMONS, NE_TUNING, NE_ZONES };
