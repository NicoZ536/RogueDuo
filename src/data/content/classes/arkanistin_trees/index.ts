/**
 * Arkanistin — authored talent trees. Importing this module once registers the general class tree, the three
 * specialisation trees and the passives tree. The class def, the ability kit and the mods tree ('arkanistin_mods')
 * live in ../arkanistin.ts and ../arkanistin_mods.ts and are not touched here.
 *
 * ENGINE: the manifest below lists everything these trees need from the class scripts
 * (src/sim/scripts/arkanistin.ts, spec: docs/classes/arkanistin.md § 5); tests/unit/data/classes/arkanistin*.test.ts keep it in sync with the data.
 */
import { DB } from '../../../registry';
import type { TalentTreeDef } from '../../../types';
import { ARKANISTIN_ARKAN_TREE } from './trees_arkan';
import { ARKANISTIN_CLASS_TREE } from './trees_class';
import { ARKANISTIN_FEUER_TREE } from './trees_feuer';
import { ARKANISTIN_FROST_TREE } from './trees_frost';
import { ARKANISTIN_PASSIVES_TREE } from './trees_passives';

/** The five authored trees (the sixth tree of the class, 'arkanistin_mods', is registered by ../arkanistin_mods.ts). */
export const ARKANISTIN_AUTHORED_TREES: TalentTreeDef[] = [
  ARKANISTIN_CLASS_TREE,
  ARKANISTIN_FEUER_TREE,
  ARKANISTIN_FROST_TREE,
  ARKANISTIN_ARKAN_TREE,
  ARKANISTIN_PASSIVES_TREE,
];

/** Class-specific `AbilityMod.flag`s read by src/sim/scripts/arkanistin.ts: `<ability id>:<flag>`. */
export const ARKANISTIN_NEW_ABILITY_FLAGS = ['ar_blizzard:follow', 'ar_flammenwand:ring'] as const;
/** Engine-generic ability flags used by the trees (already implemented in build/ability.ts): `<selector>|<flag>`. */
export const ARKANISTIN_GENERIC_ABILITY_FLAGS = ['tag:spell|dtype:fire', 'tag:spell|tag:fire'] as const;
/** Class-specific `ModBundle.flags`. */
export const ARKANISTIN_BUNDLE_FLAGS = ['ar_burn_spread', 'ar_surge'] as const;
/** Class-specific `{ op: 'script' }` effect ids. */
export const ARKANISTIN_EFFECT_SCRIPTS = ['ar_burn_detonate'] as const;
/** Buff ids applied through EffectOp 'buff' (HUD icons). */
export const ARKANISTIN_BUFF_IDS = [
  'ara_destabilisiert',
  'arc_geteilte_weisheit',
  'arc_manabrand',
  'arc_manaflut',
  'arc_wechsel_arkan',
  'arc_wechsel_feuer',
  'arc_wechsel_frost',
  'arf_brandmal',
  'arf_flammenpakt',
  'arf_kreuzfeuer',
  'arfr_eisgrab',
  'arfr_frostwacht',
  'arp_verschwimmen',
] as const;
/** Defs of other content areas referenced by trigger effects (must be registered when the trees are used). */
export const ARKANISTIN_EXTERNAL_DEFS = { zones: ['fire_field', 'ice_field'], projectiles: ['ar_arkangeschoss'] } as const;

/** Defs the requirement list asked for; registered with the class kit in ../arkanistin.ts. */
export const ARKANISTIN_REQUESTED_DEFS = { zones: ['ar_flammenwand_ring'], projectiles: ['ar_arkangeschoss'] } as const;

DB.talentTrees.addAll(ARKANISTIN_AUTHORED_TREES);

export { ARKANISTIN_ARKAN_TREE, ARKANISTIN_CLASS_TREE, ARKANISTIN_FEUER_TREE, ARKANISTIN_FROST_TREE, ARKANISTIN_PASSIVES_TREE };
