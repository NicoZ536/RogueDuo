/**
 * Frostkrone (region 4, prefix `fk`) — region, story expeditions, hazards, props, interactables, boons and
 * expedition modifiers. Importing this module registers everything exactly once.
 * Engine and art requirements: docs/regions/frostkrone.md.
 */
import { DB } from '../../../registry';
import { FK_BOONS, FK_MODIFIERS } from './boons';
import { FK_HAZARDS } from './hazards';
import { FK_INTERACTABLES, FK_PROPS } from './props';
import { FK_EXPEDITIONS, FK_REGION } from './region';

export { FK_BOONS, FK_EXPEDITIONS, FK_HAZARDS, FK_INTERACTABLES, FK_MODIFIERS, FK_PROPS, FK_REGION };

DB.hazards.addAll(FK_HAZARDS);
DB.props.addAll(FK_PROPS);
DB.interactables.addAll(FK_INTERACTABLES);
DB.boons.addAll(FK_BOONS);
DB.modifiers.addAll(FK_MODIFIERS);
DB.regions.add(FK_REGION);
