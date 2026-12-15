/**
 * Druidin — class content module. Importing this file once registers the class, its abilities, the
 * projectiles / zones / summons they use and its six talent trees.
 */
import { DB } from '../../../registry';
import { DRUIDIN_ABILITIES } from './abilities';
import { DRUIDIN_CLASS } from './class';
import { DRUIDIN_PROJECTILES, DRUIDIN_SUMMONS, DRUIDIN_ZONES } from './defs';
import { DRUIDIN_BESTIEN_TREE } from './trees_bestien';
import { DRUIDIN_CLASS_TREE } from './trees_class';
import { DRUIDIN_HEILUNG_TREE } from './trees_heilung';
import { DRUIDIN_MODS_TREE } from './trees_mods';
import { DRUIDIN_NATUR_TREE } from './trees_natur';
import { DRUIDIN_PASSIVES_TREE } from './trees_passives';

export const DRUIDIN_TREES = [
  DRUIDIN_CLASS_TREE,
  DRUIDIN_NATUR_TREE,
  DRUIDIN_BESTIEN_TREE,
  DRUIDIN_HEILUNG_TREE,
  DRUIDIN_MODS_TREE,
  DRUIDIN_PASSIVES_TREE,
];

DB.projectiles.addAll(DRUIDIN_PROJECTILES);
DB.zones.addAll(DRUIDIN_ZONES);
DB.summons.addAll(DRUIDIN_SUMMONS);
DB.abilities.addAll(DRUIDIN_ABILITIES);
DB.talentTrees.addAll(DRUIDIN_TREES);
DB.classes.add(DRUIDIN_CLASS);

export { DRUIDIN_ABILITIES, DRUIDIN_CLASS, DRUIDIN_PROJECTILES, DRUIDIN_SUMMONS, DRUIDIN_ZONES };
export { DRUIDIN_EXAMPLE_BUILDS } from './builds';
export {
  DRUIDIN_ABILITY_SCRIPTS,
  DRUIDIN_BUFF_IDS,
  DRUIDIN_BUNDLE_FLAGS,
  DRUIDIN_EFFECT_SCRIPTS,
  DRUIDIN_PRIMITIVE_SCRIPTS,
  DRUIDIN_WIRING,
} from './engine';
