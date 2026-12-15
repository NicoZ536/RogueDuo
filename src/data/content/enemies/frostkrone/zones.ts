/**
 * Frostkrone — ZoneDefs referenced by the region's enemy attacks, death effects, props and boons.
 *
 * Engine tags used here (see docs/regions/frostkrone.md, "Engine-Anforderungen"):
 *  - 'slippery'  actors inside move with the inertia rules of hz_ice_floor (zone based instead of tile based)
 *  - 'no_cold'   the cold meter of hz_frost_aura does not rise for actors inside
 * A damage op without coeff uses the per-tick damage set by whoever spawned the zone (enemyZone in the sim).
 */
import type { ZoneDef } from '../../../types';

export const FK_ZONES: ZoneDef[] = [
  {
    id: 'fk_zone_glatteis',
    name: 'Glatteis',
    shape: 'circle',
    radius: 2.5,
    duration: 10,
    tickInterval: 0.5,
    tags: ['frost', 'slippery'],
    visual: 'pool_frost',
  },
  {
    id: 'fk_zone_glatteis_klein',
    name: 'Glatteis',
    shape: 'circle',
    radius: 1.2,
    duration: 8,
    tickInterval: 0.5,
    tags: ['frost', 'slippery'],
    visual: 'pool_frost',
  },
  {
    id: 'fk_zone_schneewirbel',
    name: 'Schneewirbel',
    shape: 'circle',
    radius: 3,
    duration: 4,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', dtype: 'frost', target: 'target', tags: ['aoe', 'frost'], canCrit: false },
      { op: 'status', status: 'slow', target: 'target', duration: 1 },
    ],
    tags: ['frost', 'wind'],
    visual: 'storm_frost',
  },
  {
    // Ylvara's "Stille": silenced while inside, but the cold meter does not rise there (dilemma by design).
    id: 'fk_zone_stille',
    name: 'Stille',
    shape: 'circle',
    radius: 5,
    duration: 6,
    tickInterval: 0.5,
    enemyTick: [{ op: 'status', status: 'silence', target: 'target', duration: 1 }],
    tags: ['silence', 'no_cold'],
    visual: 'rune_frost',
  },
  {
    // Player side — boon_fk_stille leaves this behind the dash.
    id: 'fk_zone_segen_reif',
    name: 'Reiffeld',
    shape: 'circle',
    radius: 2.5,
    duration: 4,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', dtype: 'frost', target: 'target', tags: ['aoe', 'frost'], canCrit: false },
      { op: 'status', status: 'chill', target: 'target' },
    ],
    tags: ['frost', 'ice_field'],
    visual: 'field_frost',
  },
];
