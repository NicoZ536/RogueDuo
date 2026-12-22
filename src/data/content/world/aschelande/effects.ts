/**
 * Aschelande — zones spawned by props and region boons (the enemy attack zones live with the enemies).
 * Zones of neutral owners (props) list the same effect for enemies and allies: everyone inside is affected.
 */
import type { ZoneDef } from '../../../types';

export const AL_WORLD_ZONES: ZoneDef[] = [
  {
    // One burning patch of hz_fire_field. The hazard script deals the damage and puts it out; see
    // src/sim/regions/aschelande/hazards.ts.
    id: 'al_glutfeld',
    name: 'Glutfeld',
    shape: 'circle',
    radius: 1.2,
    duration: 600,
    tickInterval: 1,
    tags: ['fire', 'fire_field'],
    visual: 'field_fire',
  },
  {
    // Left behind by an exploding al_powder_keg.
    id: 'al_fassbrand',
    name: 'Pulverbrand',
    shape: 'circle',
    radius: 2.5,
    duration: 5,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', dtype: 'fire', pctTargetMaxHp: 0.02, target: 'target', tags: ['aoe', 'fire'], canCrit: false },
      { op: 'status', status: 'burn', target: 'target', chance: 0.35, duration: 3 },
    ],
    allyTick: [
      { op: 'damage', dtype: 'fire', pctTargetMaxHp: 0.02, target: 'target', tags: ['aoe', 'fire'], canCrit: false },
      { op: 'status', status: 'burn', target: 'target', chance: 0.35, duration: 3 },
    ],
    tags: ['fire', 'fire_field'],
    visual: 'field_fire',
  },
  {
    // Left behind by a smashed al_cooling_trough: soaks everyone, quenches hz_fire_field cells (zone tag 'water').
    id: 'al_loeschwasser',
    name: 'Löschwasser',
    shape: 'circle',
    radius: 3.5,
    duration: 10,
    tickInterval: 1,
    enemyTick: [
      { op: 'status', status: 'wet', target: 'target' },
      { op: 'cleanse', target: 'target', count: 1 },
    ],
    allyTick: [
      { op: 'status', status: 'wet', target: 'target' },
      { op: 'cleanse', target: 'target', count: 1 },
    ],
    tags: ['water'],
    visual: 'pool_water',
  },
  {
    // boon_al_zunder / boon_al_scheiterhaufen: player-owned ember patch.
    id: 'al_boon_glutnest',
    name: 'Glutnest',
    shape: 'circle',
    radius: 2,
    duration: 4,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', dtype: 'fire', coeff: 0.2, target: 'target', tags: ['aoe', 'fire', 'dot'], canCrit: false },
      { op: 'status', status: 'burn', target: 'target', chance: 0.3 },
    ],
    tags: ['fire', 'fire_field'],
    visual: 'field_fire',
  },
  {
    // boon_al_loeschkette: short-lived water pool under the dashing player.
    id: 'al_boon_loeschpfuetze',
    name: 'Löschpfütze',
    shape: 'circle',
    radius: 2.2,
    duration: 3,
    tickInterval: 0.5,
    enemyTick: [{ op: 'status', status: 'wet', target: 'target', duration: 4 }],
    tags: ['water'],
    visual: 'pool_water',
  },
];
