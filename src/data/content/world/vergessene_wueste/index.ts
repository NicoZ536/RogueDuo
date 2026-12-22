/**
 * Content package: world of Die vergessene Wüste (vw) — region with its story expeditions, hazards, props,
 * region boons (+ their zone) and expedition modifiers. Importing this module registers everything.
 *
 * Generator, hazard-script and art requirements: docs/regions/vergessene_wueste.md.
 */
import { DB } from '../../../registry';
import { VW_BOON_ZONES, VW_BOONS, VW_MODIFIERS } from './boons';
import { VW_HAZARDS } from './hazards';
import { VW_INTERACTABLES, VW_PROPS } from './props';
import { VW_EXPEDITIONS, VW_REGION } from './region';

export { VW_BOON_ZONES, VW_BOONS, VW_EXPEDITIONS, VW_HAZARDS, VW_MODIFIERS, VW_PROPS, VW_REGION };

DB.zones.addAll(VW_BOON_ZONES);
DB.hazards.addAll(VW_HAZARDS);
DB.props.addAll(VW_PROPS);
DB.interactables.addAll(VW_INTERACTABLES);
DB.boons.addAll(VW_BOONS);
DB.modifiers.addAll(VW_MODIFIERS);
DB.regions.add(VW_REGION);
