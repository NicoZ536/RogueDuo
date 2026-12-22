/**
 * Die vergessene Wüste (vw) — props (PropDef.id = visual). The first 22 are the list from REGION_BRIEFS §5.6;
 * the last three are arena furniture needed by enemy and warden mechanics (brood urn, egg sac, brazier).
 * `tall` props block projectiles and give wind shadow against hz_sandstorm and the boss attack `sturm`.
 */
import type { InteractableDef, PropDef } from '../../../types';

const REGION = 'vergessene_wueste' as const;

export const VW_PROPS: PropDef[] = [
  { id: 'vw_sandstone_pillar', visual: 'vw_sandstone_pillar', radius: 0.9, tall: true, region: REGION },
  { id: 'vw_sandstone_pillar_broken', visual: 'vw_sandstone_pillar_broken', radius: 0.9, region: REGION },
  { id: 'vw_obelisk_blank', visual: 'vw_obelisk_blank', radius: 0.8, tall: true, region: REGION },
  { id: 'vw_signpost_blank', visual: 'vw_signpost_blank', radius: 0.3, region: REGION },
  { id: 'vw_dune_ridge', visual: 'vw_dune_ridge', radius: 0, region: REGION },
  { id: 'vw_roof_buried', visual: 'vw_roof_buried', radius: 2.2, region: REGION },
  { id: 'vw_tower_top', visual: 'vw_tower_top', radius: 1.6, tall: true, region: REGION },
  {
    // Wind shadow; leaves scraps of writing.
    id: 'vw_bookshelf',
    visual: 'vw_bookshelf',
    radius: 1.2,
    tall: true,
    destructible: { hp: 160, loot: 'loot_prop', onDestroy: [{ op: 'vfx', fx: 'shatter_physical_wood', at: 'self' }] },
    region: REGION,
  },
  // Rides on rails (hz_shifting_room); indestructible.
  { id: 'vw_bookshelf_rail', visual: 'vw_bookshelf_rail', radius: 1.3, tall: true, region: REGION },
  {
    id: 'vw_scroll_heap',
    visual: 'vw_scroll_heap',
    radius: 0.7,
    destructible: { hp: 40, loot: 'loot_prop', onDestroy: [{ op: 'vfx', fx: 'burst_physical_pages', at: 'self' }] },
    region: REGION,
  },
  {
    // 30 %: two Buchkäfer crawl out.
    id: 'vw_urn_scroll',
    visual: 'vw_urn_scroll',
    radius: 0.45,
    destructible: {
      hp: 25,
      loot: 'loot_prop',
      onDestroy: [
        { op: 'vfx', fx: 'shatter_sand_urn', at: 'self' },
        { op: 'script', id: 'vw_spawn_enemies', args: { enemy: 'vw_buchkaefer', count: 2, chance: 0.3, radius: 1 } },
      ],
    },
    region: REGION,
  },
  { id: 'vw_hourglass_large', visual: 'vw_hourglass_large', radius: 1, tall: true, region: REGION },
  { id: 'vw_clockwork_servant', visual: 'vw_clockwork_servant', radius: 0.5, region: REGION },
  { id: 'vw_gear_pile', visual: 'vw_gear_pile', radius: 0.8, region: REGION },
  {
    // Shatters: cuts everyone within 2 m and leaves a shard field (hz_glass_shards, r 2 m).
    id: 'vw_glass_spire',
    visual: 'vw_glass_spire',
    radius: 0.7,
    tall: true,
    destructible: {
      hp: 60,
      explodes: true,
      onDestroy: [
        { op: 'damage', pctTargetMaxHp: 0.08, dtype: 'physical', target: 'aoeSelf', radius: 2, canCrit: false, vfx: 'shatter_physical_glass' },
        { op: 'status', status: 'bleed', duration: 4, target: 'aoeSelf', radius: 2 },
        { op: 'script', id: 'vw_spawn_hazard', args: { hazard: 'hz_glass_shards', radius: 2, duration: 14 } },
      ],
    },
    region: REGION,
  },
  {
    // Redirects Glasschütze beams (see pattern `beam`, param refract) until it is broken.
    id: 'vw_sunglass_lens',
    visual: 'vw_sunglass_lens',
    radius: 0.5,
    destructible: { hp: 50, loot: 'loot_prop', onDestroy: [{ op: 'vfx', fx: 'shatter_holy_glass', at: 'self' }] },
    region: REGION,
  },
  { id: 'vw_statue_scribe', visual: 'vw_statue_scribe', radius: 0.8, tall: true, region: REGION },
  { id: 'vw_blank_gravestone', visual: 'vw_blank_gravestone', radius: 0.4, region: REGION },
  { id: 'vw_awning_tattered', visual: 'vw_awning_tattered', radius: 0, region: REGION },
  { id: 'vw_rib_arch', visual: 'vw_rib_arch', radius: 0.9, region: REGION },
  { id: 'vw_gold_tablet', visual: 'vw_gold_tablet', radius: 0, region: REGION },
  { id: 'vw_lectern', visual: 'vw_lectern', radius: 0.5, region: REGION },
  {
    // Placed by the Urnenhüterin (pattern vw_brood_urn): hatches Buchkäfer until destroyed.
    id: 'vw_brood_urn',
    visual: 'vw_brood_urn',
    radius: 0.5,
    destructible: { hp: 90, onDestroy: [{ op: 'vfx', fx: 'shatter_sand_urn', at: 'self' }] },
    region: REGION,
  },
  {
    // Egg sac of the Skarabäenmutter arena (mechanic add_waves); destroyed sacs hatch nothing.
    id: 'vw_egg_sac',
    visual: 'vw_egg_sac',
    radius: 0.8,
    destructible: { hp: 140, onDestroy: [{ op: 'vfx', fx: 'burst_nature_sac', at: 'self' }] },
    region: REGION,
  },
  // Brazier of the torch lane in the Skarabäenmutter arena; also a warm light island in archive rooms.
  { id: 'vw_brazier', visual: 'vw_brazier', radius: 0.4, region: REGION },
];

export const VW_INTERACTABLES: InteractableDef[] = [
  // Appears on a player who is stuck in quicksand; only the partner can use it.
  { id: 'vw_seil', kind: 'lever', name: 'Versunkener Gefährte', prompt: 'Herausziehen', visual: 'plate', radius: 0.3, range: 2.2, holdTime: 0.8 },
];
