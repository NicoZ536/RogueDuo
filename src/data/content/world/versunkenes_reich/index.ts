/**
 * Das versunkene Königreich (vr) — world content: region + story expeditions, hazards, props, run boons and
 * expedition modifiers. Importing this module registers everything in the DB.
 *
 * Engine and art requirements: docs/regions/versunkenes_reich.md.
 */
import { DB } from '../../../registry';
import { VR_BOONS, VR_BOON_PROJECTILES, VR_BOON_ZONES, VR_MODIFIERS } from './boons';
import { VR_HAZARDS } from './hazards';
import { VR_PROPS } from './props';
import { VR_EXPEDITIONS, VR_REGION } from './region';

DB.projectiles.addAll(VR_BOON_PROJECTILES);
DB.zones.addAll(VR_BOON_ZONES);
DB.hazards.addAll(VR_HAZARDS);
DB.props.addAll(VR_PROPS);
DB.boons.addAll(VR_BOONS);
DB.modifiers.addAll(VR_MODIFIERS);
DB.regions.add(VR_REGION);

export { VR_BOONS, VR_BOON_PROJECTILES, VR_BOON_ZONES, VR_EXPEDITIONS, VR_HAZARDS, VR_MODIFIERS, VR_PROPS, VR_REGION };
