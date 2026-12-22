/**
 * Finsternis (fi) — world content module. Importing this file once registers the region (with its three story
 * expeditions), its hazards, props, boons and expedition modifiers.
 * Enemy ids referenced by the RegionDef are registered by ../../enemies/finsternis.
 */
import { DB } from '../../../registry';
import { FI_BOONS, FI_MODIFIERS } from './boons';
import { FI_HAZARDS } from './hazards';
import { FI_INTERACTABLES, FI_PROP_RULES, FI_PROPS } from './props';
import { FI_ARENAS, FI_EXPEDITIONS, FI_REGION, FI_THEMES_BY_STAGE } from './region';

DB.hazards.addAll(FI_HAZARDS);
DB.props.addAll(FI_PROPS);
DB.interactables.addAll(FI_INTERACTABLES);
DB.boons.addAll(FI_BOONS);
DB.modifiers.addAll(FI_MODIFIERS);
DB.regions.add(FI_REGION);

export { FI_ARENAS, FI_BOONS, FI_EXPEDITIONS, FI_HAZARDS, FI_INTERACTABLES, FI_MODIFIERS, FI_PROP_RULES, FI_PROPS, FI_REGION, FI_THEMES_BY_STAGE };
