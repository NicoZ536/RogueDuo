/**
 * Das versunkene Königreich (vr) — ProjectileDefs and ZoneDefs referenced by the region's enemy attacks,
 * death effects and destructible props.
 *
 * Zone conventions used here (see docs/regions/versunkenes_reich.md, "Engine-Anforderungen"):
 *  - a damage op without coeff uses the per-tick damage set by whoever spawned the zone (attack `dmg`);
 *  - zones tagged 'water_only' only affect actors standing on Water tiles (or on flooded floor);
 *  - rect zones: `radius` = half length (along the zone direction), `width` = half width.
 */
import type { ProjectileDef, ZoneDef } from '../../../types';

export const VR_PROJECTILES: ProjectileDef[] = [
  // Harpunier: fast line shot that carries the rope (pattern `pull`).
  { id: 'vr_harpoon', speed: 22, radius: 0.3, lifetime: 0.6, pierce: 0, visual: 'spear_physical_harpoon', tags: ['ranged', 'projectile', 'harpoon'] },
  // Harpunier: lobbed weighted net, roots at the landing point.
  { id: 'vr_net', speed: 10, radius: 0.4, lifetime: 0.9, pierce: 0, lobbed: true, explodeRadius: 2, visual: 'lob_physical_net', tags: ['ranged', 'projectile', 'aoe', 'net'] },
  // Korallenkoloss: lobbed chunk of coral-crusted bronze.
  { id: 'vr_coral_boulder', speed: 11, radius: 0.6, lifetime: 1.1, pierce: 0, lobbed: true, explodeRadius: 2.2, visual: 'lob_physical_coral', tags: ['ranged', 'projectile', 'aoe'] },
  // Gezeitenwächter: cog wheel that flies out and returns (two dodge windows).
  { id: 'vr_cogwheel', speed: 12, radius: 0.6, lifetime: 1.5, pierce: -1, returns: true, hitsWalls: false, visual: 'blade_physical_cog', tags: ['ranged', 'projectile'] },
  // Gezeitenwächter (Albtraum+): lobbed boiling water.
  { id: 'vr_steam_glob', speed: 10, radius: 0.5, lifetime: 1.2, pierce: 0, lobbed: true, explodeRadius: 2, visual: 'lob_fire_steam', tags: ['ranged', 'projectile', 'aoe', 'fire'] },
  // Dame Irmeline: fan blades, fly out in a cone and return to her.
  { id: 'vr_fan_blade', speed: 14, radius: 0.3, lifetime: 0.9, pierce: -1, returns: true, hitsWalls: false, visual: 'blade_frost_fan', tags: ['ranged', 'projectile'] },
  // Dame Irmeline: slow spiral blades of the lullaby.
  { id: 'vr_lullaby_blade', speed: 6.5, radius: 0.28, lifetime: 3.2, pierce: 0, visual: 'blade_frost', tags: ['ranged', 'projectile', 'spell'] },
  // Der letzte König: sunglass prongs of the crown, fly out as a ring of eight and return.
  { id: 'vr_crown_shard', speed: 11, radius: 0.45, lifetime: 1.5, pierce: -1, returns: true, hitsWalls: false, visual: 'shard_holy_crown', tags: ['ranged', 'projectile'] },
  // Der letzte König (Albtraum+): sunglass spikes raining from the ceiling.
  { id: 'vr_sunglass_spike', speed: 12, radius: 0.4, lifetime: 1.2, pierce: 0, lobbed: true, explodeRadius: 1.8, visual: 'lob_holy_sunglass', tags: ['ranged', 'projectile', 'aoe', 'holy'] },
];

export const VR_ZONES: ZoneDef[] = [
  {
    // Electrified water: Laternenqualle (Stromstoß, death discharge), vr_sunglass_capacitor, boss arena pulses.
    id: 'vr_charged_water',
    name: 'Geladenes Wasser',
    shape: 'circle',
    radius: 4,
    duration: 3,
    tickInterval: 0.5,
    // vr_charged_tick only touches actors standing on water; an ownerless pool hurts the enemies in it, too
    enemyTick: [{ op: 'script', id: 'vr_charged_tick', args: { side: 'foe', shockChance: 0.5 } }],
    allyTick: [{ op: 'script', id: 'vr_charged_tick', args: { side: 'own' } }],
    tags: ['lightning', 'water', 'electrified', 'water_only'],
    visual: 'field_lightning_water',
  },
  {
    // Dame Irmeline, phase 2: still water in which no spell can be spoken.
    id: 'vr_silence_pool',
    name: 'Stilles Wasser',
    shape: 'circle',
    radius: 2.5,
    duration: 6,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', dtype: 'frost', target: 'target', tags: ['aoe', 'frost'], canCrit: false },
      { op: 'status', status: 'silence', target: 'target', duration: 1 },
    ],
    tags: ['water', 'silence'],
    visual: 'pool_water_still',
  },
  {
    // Der letzte König: "forbidden" field of a royal decree (pattern vr_decree).
    id: 'vr_decree_field',
    name: 'Verbotener Grund',
    shape: 'rect',
    radius: 5,
    width: 3.5,
    duration: 6,
    tickInterval: 0.5,
    enemyTick: [{ op: 'damage', dtype: 'arcane', target: 'target', tags: ['aoe', 'arcane'], canCrit: false }],
    tags: ['decree'],
    visual: 'rune_holy_decree',
  },
  {
    // Der letzte König: whirlpool visual / anchor of pattern vr_maelstrom (the pull itself is done by the pattern).
    id: 'vr_whirlpool',
    name: 'Strudel',
    shape: 'circle',
    radius: 5,
    duration: 2.2,
    tickInterval: 0.5,
    enemyTick: [{ op: 'status', status: 'wet', target: 'target' }],
    tags: ['water', 'pull'],
    visual: 'pool_water_whirl',
  },
];
