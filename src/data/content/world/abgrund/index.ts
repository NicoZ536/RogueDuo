/**
 * Region content: Der Abgrund (ab) — RegionDef with story expeditions, hazards, props, boons, expedition modifiers.
 * Importing this module registers everything in the DB (one import, no further calls needed).
 */
import { DB } from '../../../registry';
import { AB_BOON_PROJECTILES, AB_BOONS, AB_MODIFIERS } from './boons';
import { AB_HAZARDS } from './hazards';
import { AB_PROP_TRAITS, AB_PROPS } from './props';
import { AB_AMBIENCE_AFTER_SEAL, AB_EXPEDITIONS, AB_REGION, AB_THEMES, AB_WEATHER } from './region';

DB.hazards.addAll(AB_HAZARDS);
DB.props.addAll(AB_PROPS);
DB.projectiles.addAll(AB_BOON_PROJECTILES);
DB.boons.addAll(AB_BOONS);
DB.modifiers.addAll(AB_MODIFIERS);
DB.regions.add(AB_REGION);

/** Effect / modifier scripts referenced by this module's data (specs: docs/regions/abgrund.md). */
export const AB_WORLD_SCRIPTS = ['ab_pylon_suppress', 'ab_mod_gravity_storm', 'ab_mod_echo'] as const;
/** Hazard scripts: generic library scripts reused and custom ones. */
export const AB_HAZARD_SCRIPTS = {
  reused: ['teleporter'],
  custom: ['ab_distortion', 'ab_gravity_shift', 'ab_void_edge', 'ab_echo_zone', 'ab_shifting_floor'],
} as const;
/** ModBundle flags introduced by this region's boons. */
export const AB_BUNDLE_FLAGS = ['gravity_resist'] as const;

export {
  AB_AMBIENCE_AFTER_SEAL,
  AB_BOON_PROJECTILES,
  AB_BOONS,
  AB_EXPEDITIONS,
  AB_HAZARDS,
  AB_MODIFIERS,
  AB_PROP_TRAITS,
  AB_PROPS,
  AB_REGION,
  AB_THEMES,
  AB_WEATHER,
};
