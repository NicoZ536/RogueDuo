/**
 * Talent trees of the Vernichter that complement the ClassDef (../vernichter.ts) and the mods tree
 * (../vernichter_mods.ts): general class tree, the three specialisation trees and the passives tree.
 * Importing this module once registers them. It deliberately does not import the class file — the content
 * index (../index.ts) imports class, mods and this module side by side.
 *
 * Design notes, example builds and the list of engine requirements: docs/classes/vernichter.md.
 */
import { DB } from '../../../registry';
import type { TalentTreeDef } from '../../../types';
import { VERNICHTER_BERSERKER_TREE } from './trees_berserker';
import { VERNICHTER_CLASS_TREE } from './trees_class';
import { VERNICHTER_PASSIVES_TREE } from './trees_passives';
import { VERNICHTER_SEELENBRECHER_TREE } from './trees_seelenbrecher';
import { VERNICHTER_WAECHTER_TREE } from './trees_waechter';

/** The five trees authored here (the sixth, 'vernichter_mods', lives in ../vernichter_mods.ts). */
export const VERNICHTER_TREES: TalentTreeDef[] = [
  VERNICHTER_CLASS_TREE,
  VERNICHTER_BERSERKER_TREE,
  VERNICHTER_WAECHTER_TREE,
  VERNICHTER_SEELENBRECHER_TREE,
  VERNICHTER_PASSIVES_TREE,
];

for (const t of VERNICHTER_TREES) DB.talentTrees.add(t);

export { VERNICHTER_BERSERKER_TREE, VERNICHTER_CLASS_TREE, VERNICHTER_PASSIVES_TREE, VERNICHTER_SEELENBRECHER_TREE, VERNICHTER_WAECHTER_TREE };
