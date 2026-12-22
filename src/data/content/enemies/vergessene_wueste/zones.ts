/**
 * Die vergessene Wüste (vw) — hostile zones left behind by enemy attacks.
 * `enemyTick` hits the enemies of the zone owner, i.e. the players. Behaviour beyond plain ticks hangs on the zone
 * tags ('quicksand', 'glass_shards', 'smudgeable', 'time_slow', 'swarm'); their rules are specified in
 * docs/regions/vergessene_wueste.md, section "Engine-Anforderungen".
 */
import type { ZoneDef } from '../../../types';

export const VW_ZONES: ZoneDef[] = [
  {
    // Temporary quicksand (Dünenbrecher, Skarabäenmutter, Sandverschlinger). Tag 'quicksand' = rules of hz_quicksand.
    id: 'vw_zone_quicksand',
    name: 'Treibsand',
    shape: 'circle',
    radius: 3,
    duration: 8,
    tickInterval: 0.5,
    enemyTick: [{ op: 'status', status: 'slow', duration: 0.7, target: 'target' }],
    tags: ['quicksand', 'sand'],
    visual: 'pool_sand',
  },
  {
    // Shard field after Glasregen. Tag 'glass_shards' = rules of hz_glass_shards (bleed when dashing through).
    id: 'vw_zone_glass_shards',
    name: 'Scherbenfeld',
    shape: 'circle',
    radius: 2.2,
    duration: 10,
    tickInterval: 0.5,
    tags: ['glass_shards'],
    visual: 'field_physical_glass',
  },
  {
    id: 'vw_zone_glyph_silence',
    name: 'Schweigeglyphe',
    shape: 'circle',
    radius: 2.5,
    duration: 5,
    tickInterval: 0.5,
    enemyTick: [{ op: 'status', status: 'silence', duration: 1, target: 'target' }],
    tags: ['glyph', 'smudgeable'],
    visual: 'rune_arcane_silence',
  },
  {
    id: 'vw_zone_glyph_curse',
    name: 'Fluchglyphe',
    shape: 'circle',
    radius: 2.5,
    duration: 5,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'status', status: 'curse', duration: 2, target: 'target' },
      { op: 'damage', coeff: 0.15, dtype: 'shadow', target: 'target', canCrit: false },
    ],
    tags: ['glyph', 'smudgeable'],
    visual: 'rune_shadow_curse',
  },
  {
    // Skarabäenmutter: glyphs from eaten books, one zone per element.
    id: 'vw_zone_glyph_fire',
    name: 'Gelesene Glyphe: Brand',
    shape: 'circle',
    radius: 3,
    duration: 5,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', coeff: 0.22, dtype: 'fire', target: 'target', canCrit: false },
      { op: 'status', status: 'burn', duration: 2, target: 'target', chance: 0.5 },
    ],
    tags: ['glyph', 'smudgeable'],
    visual: 'rune_fire_read',
  },
  {
    id: 'vw_zone_glyph_frost',
    name: 'Gelesene Glyphe: Reif',
    shape: 'circle',
    radius: 3,
    duration: 5,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', coeff: 0.18, dtype: 'frost', target: 'target', canCrit: false },
      { op: 'status', status: 'chill', duration: 2.5, target: 'target' },
    ],
    tags: ['glyph', 'smudgeable'],
    visual: 'rune_frost_read',
  },
  {
    id: 'vw_zone_glyph_lightning',
    name: 'Gelesene Glyphe: Funke',
    shape: 'circle',
    radius: 3,
    duration: 5,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', coeff: 0.2, dtype: 'lightning', target: 'target', canCrit: false },
      { op: 'status', status: 'shock', duration: 2, target: 'target', chance: 0.5 },
    ],
    tags: ['glyph', 'smudgeable'],
    visual: 'rune_lightning_read',
  },
  {
    // Hourglass field: players inside act at half speed; tag 'time_slow' also halves player projectile speed inside.
    id: 'vw_zone_hourglass',
    name: 'Stundenglas-Feld',
    shape: 'circle',
    radius: 5,
    duration: 9,
    tickInterval: 0.25,
    enemyTick: [
      {
        op: 'buff',
        id: 'vw_time_slow',
        name: 'Gedehnte Stunde',
        stats: [
          { stat: 'moveSpeed', op: 'more', value: -0.5 },
          { stat: 'attackSpeed', op: 'more', value: -0.5 },
          { stat: 'castSpeed', op: 'more', value: -0.5 },
        ],
        duration: 0.4,
        target: 'target',
        icon: 'hourglass:arcane',
      },
    ],
    tags: ['time_slow'],
    visual: 'field_arcane_hourglass',
  },
  {
    // Skarabäenmutter "Beschrieben": the swarm sits on the marked player. Damage ramps inside the mechanic
    // (vw_inscribed); this tick is the base value.
    id: 'vw_zone_inscribed_swarm',
    name: 'Schriftschwarm',
    shape: 'circle',
    radius: 1.6,
    duration: 14,
    tickInterval: 0.5,
    enemyTick: [{ op: 'damage', coeff: 0.12, dtype: 'nature', target: 'target', canCrit: false, vfx: 'hit_nature_small' }],
    attached: true,
    tags: ['swarm', 'burnable'],
    visual: 'cloud_nature_beetles',
  },
  {
    // Carrier of a wandering dust devil (hazard script vw_dust_devil): position and look only, no ticks.
    id: 'vw_zone_dust_devil',
    name: 'Staubteufel',
    shape: 'circle',
    radius: 1.6,
    duration: 600,
    tickInterval: 1,
    tags: ['wind'],
    visual: 'storm_sand_small',
  },
];
