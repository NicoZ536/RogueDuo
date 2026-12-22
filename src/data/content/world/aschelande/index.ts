/**
 * Aschelande (al) — region definition, hazards, props, prop/boon zones, run boons and expedition modifiers.
 * Importing this module registers everything. Enemies and bosses: ../../enemies/aschelande.
 */
import { DB } from '../../../registry';
import { AL_BOONS, AL_MODIFIERS } from './boons';
import { AL_WORLD_ZONES } from './effects';
import { AL_HAZARDS } from './hazards';
import { AL_INTERACTABLES, AL_PROPS } from './props';
import { AL_REGION } from './region';

export { AL_BOONS, AL_MODIFIERS, AL_WORLD_ZONES, AL_HAZARDS, AL_INTERACTABLES, AL_PROPS, AL_REGION };

DB.zones.addAll(AL_WORLD_ZONES);
DB.hazards.addAll(AL_HAZARDS);
DB.props.addAll(AL_PROPS);
DB.interactables.addAll(AL_INTERACTABLES);
DB.boons.addAll(AL_BOONS);
DB.modifiers.addAll(AL_MODIFIERS);
DB.regions.add(AL_REGION);
