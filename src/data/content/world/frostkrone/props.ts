/**
 * Frostkrone — PropDefs (ids from docs/REGION_BRIEFS.md §4.6, PropDef.id = visual) and the two region
 * interactables (brazier, procession lantern).
 *
 * radius 0 = decoration; `tall` blocks projectiles and line of sight. Destructible hp are level-1 values
 * (the engine scales prop hp like enemy hp). Scripts 'fk_delayed_burst' and 'fk_release_figure' are specified in
 * docs/regions/frostkrone.md. `fk_ice_coffin` is an addition to the brief: the coffin of the boss arena needs
 * its own visual and must never be confused with the ordinary sarcophagi.
 */
import type { InteractableDef, PropDef } from '../../../types';

const R = 'frostkrone' as const;

export const FK_PROPS: PropDef[] = [
  { id: 'fk_ice_pillar', visual: 'fk_ice_pillar', radius: 0.9, tall: true, region: R },
  {
    id: 'fk_ice_pillar_cracked',
    visual: 'fk_ice_pillar_cracked',
    radius: 0.9,
    tall: true,
    destructible: {
      hp: 160,
      onDestroy: [
        { op: 'vfx', fx: 'shatter_frost_big', at: 'self' },
        // Pillars that enclose a frozen figure leave it standing unharmed (narrative rule of the region).
        { op: 'script', id: 'fk_release_figure', args: { prop: 'fk_frozen_figure' } },
      ],
    },
    region: R,
  },
  // Not destructible by players; can be thawed by fk_klagefrau and the bosses (pattern fk_thaw_frozen).
  { id: 'fk_frozen_figure', visual: 'fk_frozen_figure', radius: 0.5, region: R },
  { id: 'fk_snow_drift', visual: 'fk_snow_drift', radius: 0, region: R },
  { id: 'fk_rock_frost', visual: 'fk_rock_frost', radius: 1, region: R },
  { id: 'fk_pine_frozen', visual: 'fk_pine_frozen', radius: 0.6, tall: true, region: R },
  // Heat source (hz_frost_aura), lit / unlit state, interactable 'fk_brazier'.
  { id: 'fk_brazier', visual: 'fk_brazier', radius: 0.6, region: R },
  { id: 'fk_steel_gate', visual: 'fk_steel_gate', radius: 1.6, tall: true, region: R },
  { id: 'fk_banner_hochfirn', visual: 'fk_banner_hochfirn', radius: 0, region: R },
  {
    // Hangs from the ceiling above a small stalagmite stub (the collision). Falls when hit; hurts enemies too.
    id: 'fk_icicle_cluster',
    visual: 'fk_icicle_cluster',
    radius: 0.5,
    destructible: {
      hp: 1,
      scaling: 'fixed', // any touch brings it down
      onDestroy: [
        {
          op: 'script',
          id: 'fk_delayed_burst',
          args: { delay: 0.5, radius: 1.5, pctMaxHp: 0.12, enemyPctMaxHp: 0.25, dtype: 'physical', hitsEnemies: true, vfx: 'shatter_frost' },
        },
      ],
    },
    region: R,
  },
  { id: 'fk_bier_empty', visual: 'fk_bier_empty', radius: 0.9, region: R },
  { id: 'fk_lantern_procession', visual: 'fk_lantern_procession', radius: 0.4, region: R },
  { id: 'fk_statue_king', visual: 'fk_statue_king', radius: 1.1, tall: true, region: R },
  { id: 'fk_sarcophagus', visual: 'fk_sarcophagus', radius: 1.3, region: R },
  {
    // Also spawned by the attack pattern fk_ice_wall (then with the pattern's own hit counter instead of hp).
    id: 'fk_ice_wall',
    visual: 'fk_ice_wall',
    radius: 0.9,
    tall: true,
    destructible: { hp: 90, onDestroy: [{ op: 'vfx', fx: 'shatter_frost', at: 'self' }] },
    region: R,
  },
  { id: 'fk_weapon_rack_frozen', visual: 'fk_weapon_rack_frozen', radius: 0.8, destructible: { hp: 60, loot: 'loot_prop' }, region: R },
  { id: 'fk_wyrm_bones', visual: 'fk_wyrm_bones', radius: 1.4, region: R },
  {
    id: 'fk_frost_crystal',
    visual: 'fk_frost_crystal',
    radius: 0.6,
    destructible: {
      hp: 30,
      explodes: true,
      onDestroy: [
        {
          op: 'script',
          id: 'fk_delayed_burst',
          args: { delay: 0.4, radius: 2.5, pctMaxHp: 0.06, enemyPctMaxHp: 0.1, dtype: 'frost', status: 'chill', statusStacks: 2, hitsEnemies: true, vfx: 'nova_frost' },
        },
      ],
    },
    region: R,
  },
  { id: 'fk_sled_wreck', visual: 'fk_sled_wreck', radius: 1.1, destructible: { hp: 70, loot: 'loot_prop' }, region: R },
  // Walkable dressing on Tile.Bridge cells (collapses with hz_collapsing_ice).
  { id: 'fk_ice_bridge', visual: 'fk_ice_bridge', radius: 0, region: R },
  // Story camp (staging camp_snow): the bedrolls are two, and nobody comments on it; the fire has long gone out.
  { id: 'fk_bedroll', visual: 'fk_bedroll', radius: 0, region: R },
  { id: 'fk_campfire_out', visual: 'fk_campfire_out', radius: 0.5, region: R },
  // The coffin of the boss arena and its anteroom. Blocks movement, is never a target, absorbs nothing (not tall).
  { id: 'fk_ice_coffin', visual: 'fk_ice_coffin', radius: 1.6, region: R },
];

export const FK_INTERACTABLES: InteractableDef[] = [
  {
    id: 'fk_brazier',
    kind: 'lever',
    name: 'Feuerschale',
    prompt: 'Entzünden',
    visual: 'fk_brazier',
    radius: 0.6,
    range: 2.2,
    holdTime: 1.5,
  },
  {
    id: 'fk_lantern_procession',
    kind: 'lever',
    name: 'Laterne des Trauerzugs',
    prompt: 'Entzünden',
    visual: 'fk_lantern_procession',
    radius: 0.4,
    range: 2,
    holdTime: 1,
  },
];
