/**
 * Region-independent world content: interactables, generic props, difficulties, expedition modifiers (+ their
 * hazard), run boons and the event rooms of the world systems. Importing this module registers everything.
 */
import { DB } from '../../../registry';
import { BOONS } from './boons';
import { DIFFICULTIES } from './difficulties';
import { EVENTS } from './events';
import { INTERACTABLES } from './interactables';
import { MODIFIER_HAZARDS, MODIFIERS } from './modifiers';
import { GENERIC_PROPS } from './props';

DB.interactables.addAll(INTERACTABLES);
DB.props.addAll(GENERIC_PROPS);
DB.difficulties.addAll(DIFFICULTIES);
DB.modifiers.addAll(MODIFIERS);
DB.hazards.addAll(MODIFIER_HAZARDS);
DB.boons.addAll(BOONS);
DB.events.addAll(EVENTS);

export { BOONS, DIFFICULTIES, EVENTS, INTERACTABLES, MODIFIER_HAZARDS, MODIFIERS, GENERIC_PROPS };
