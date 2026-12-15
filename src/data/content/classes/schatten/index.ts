/**
 * Schatten — class content module. Importing this file once registers the class, its abilities, the
 * projectiles / zones / summons they use and all six talent trees.
 */
import { DB } from '../../../registry';
import { SCHATTEN_ABILITIES, SCHATTEN_ABILITY_DEFS } from './abilities';
import { SCHATTEN_CLASS } from './class';
import { SCHATTEN_PROJECTILES, SCHATTEN_SUMMONS, SCHATTEN_ZONES } from './defs';
import { SCHATTEN_ASSASSINE_TREE } from './trees_assassine';
import { SCHATTEN_CLASS_TREE } from './trees_class';
import { SCHATTEN_GIFTMEISTER_TREE } from './trees_giftmeister';
import { SCHATTEN_MODS_TREE } from './trees_mods';
import { SCHATTEN_PASSIVES_TREE } from './trees_passives';
import { SCHATTEN_TRICKSTER_TREE } from './trees_trickster';
import type { TalentTreeDef } from '../../../types';

export const SCHATTEN_TREES: TalentTreeDef[] = [
  SCHATTEN_CLASS_TREE,
  SCHATTEN_ASSASSINE_TREE,
  SCHATTEN_TRICKSTER_TREE,
  SCHATTEN_GIFTMEISTER_TREE,
  SCHATTEN_MODS_TREE,
  SCHATTEN_PASSIVES_TREE,
];

DB.projectiles.addAll(SCHATTEN_PROJECTILES);
DB.zones.addAll(SCHATTEN_ZONES);
DB.summons.addAll(SCHATTEN_SUMMONS);
DB.abilities.addAll(SCHATTEN_ABILITIES);
DB.talentTrees.addAll(SCHATTEN_TREES);
DB.classes.add(SCHATTEN_CLASS);

export {
  SCHATTEN_ABILITIES,
  SCHATTEN_ABILITY_DEFS,
  SCHATTEN_CLASS,
  SCHATTEN_PROJECTILES,
  SCHATTEN_SUMMONS,
  SCHATTEN_ZONES,
};
