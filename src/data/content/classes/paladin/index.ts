/**
 * Paladin content module. Importing it once registers the class, its abilities, projectiles, zones, summons and
 * the six talent trees (class, three specialisations, mods, passives).
 */
import { DB } from '../../../registry';
import type { TalentTreeDef } from '../../../types';
import { PALADIN_ABILITIES } from './abilities';
import { PALADIN_CLASS } from './class';
import { PALADIN_PROJECTILES, PALADIN_SUMMONS, PALADIN_ZONES } from './defs';
import { PALADIN_CLASS_TREE } from './trees_class';
import { PALADIN_LICHT_TREE } from './trees_licht';
import { PALADIN_MODS_TREE } from './trees_mods';
import { PALADIN_PASSIVES_TREE } from './trees_passives';
import { PALADIN_SCHUTZ_TREE } from './trees_schutz';
import { PALADIN_VERGELTUNG_TREE } from './trees_vergeltung';

export const PALADIN_TREES: TalentTreeDef[] = [
  PALADIN_CLASS_TREE,
  PALADIN_LICHT_TREE,
  PALADIN_SCHUTZ_TREE,
  PALADIN_VERGELTUNG_TREE,
  PALADIN_MODS_TREE,
  PALADIN_PASSIVES_TREE,
];

DB.projectiles.addAll(PALADIN_PROJECTILES);
DB.zones.addAll(PALADIN_ZONES);
DB.summons.addAll(PALADIN_SUMMONS);
DB.abilities.addAll(PALADIN_ABILITIES);
DB.talentTrees.addAll(PALADIN_TREES);
DB.classes.add(PALADIN_CLASS);

export { PALADIN_ABILITIES, PALADIN_CLASS, PALADIN_PROJECTILES, PALADIN_SUMMONS, PALADIN_ZONES };
