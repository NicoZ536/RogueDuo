/**
 * Shared ProjectileDefs / ZoneDefs used by several classes, enemies, synergies and scenes.
 * Zone tags are the vocabulary of co-op synergies: 'wind', 'fire_field', 'ice_field', 'poison_cloud',
 * 'heal_circle', 'shadow_trap', 'water', 'thorns', 'holy_ground'.
 *
 * Zone tick ops run once per actor inside with that actor as `target`; trap triggers are centred on the trap.
 * The coefficients here are the defaults; a spawner that passes its own per-tick coefficient (ability param
 * `tickCoeff`, EffectOp `coeff`) replaces them.
 */
import { DB } from '../../registry';
import type { ProjectileDef, ZoneDef } from '../../types';

const PROJECTILES: ProjectileDef[] = [
  { id: 'enemy_bolt', speed: 11, radius: 0.28, lifetime: 1.6, pierce: 0, visual: 'bolt_shadow', tags: ['ranged', 'projectile'] },
  { id: 'enemy_arrow', speed: 16, radius: 0.22, lifetime: 1.2, pierce: 0, visual: 'arrow_physical', tags: ['ranged', 'projectile'] },
  { id: 'enemy_orb', speed: 7, radius: 0.4, lifetime: 2.6, pierce: 0, homing: 1.6, visual: 'orb_shadow', tags: ['ranged', 'projectile', 'spell'] },
  { id: 'enemy_lob', speed: 9, radius: 0.4, lifetime: 1.5, pierce: 0, lobbed: true, explodeRadius: 2, visual: 'lob_poison', tags: ['ranged', 'projectile', 'aoe'] },
  { id: 'summon_bolt_soul', speed: 14, radius: 0.25, lifetime: 1, pierce: 0, visual: 'skull_soul', tags: ['ranged', 'projectile', 'summon'] },
  { id: 'summon_feather', speed: 18, radius: 0.2, lifetime: 0.8, pierce: 1, visual: 'blade_nature', tags: ['ranged', 'projectile', 'summon'] },
  { id: 'summon_thorn', speed: 15, radius: 0.22, lifetime: 0.8, pierce: 0, visual: 'seed_nature', tags: ['ranged', 'projectile', 'summon'] },
  { id: 'summon_light', speed: 20, radius: 0.25, lifetime: 0.8, pierce: 0, visual: 'bolt_holy', tags: ['ranged', 'projectile', 'summon', 'holy'] },
  { id: 'spark_lightning', speed: 18, radius: 0.25, lifetime: 0.7, pierce: 0, bounces: 2, visual: 'bolt_lightning', tags: ['ranged', 'projectile', 'lightning'] },
  { id: 'ember_fire', speed: 13, radius: 0.25, lifetime: 0.9, pierce: 0, visual: 'bolt_fire', tags: ['ranged', 'projectile', 'fire'] },
];

const ZONES: ZoneDef[] = [
  {
    id: 'fire_field',
    name: 'Feuerfeld',
    shape: 'circle',
    radius: 2.5,
    duration: 5,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', coeff: 0.25, dtype: 'fire', target: 'target', tags: ['aoe', 'fire'], canCrit: false },
      { op: 'status', status: 'burn', target: 'target', chance: 0.35 },
    ],
    tags: ['fire', 'fire_field'],
    visual: 'field_fire',
  },
  {
    id: 'ice_field',
    name: 'Eisfeld',
    shape: 'circle',
    radius: 3,
    duration: 5,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', coeff: 0.2, dtype: 'frost', target: 'target', tags: ['aoe', 'frost'], canCrit: false },
      { op: 'status', status: 'chill', target: 'target' },
    ],
    tags: ['frost', 'ice_field'],
    visual: 'field_frost',
  },
  {
    id: 'poison_cloud',
    name: 'Giftwolke',
    shape: 'circle',
    radius: 3,
    duration: 6,
    tickInterval: 1,
    enemyTick: [
      { op: 'damage', coeff: 0.2, dtype: 'poison', target: 'target', tags: ['aoe', 'poison'], canCrit: false },
      { op: 'status', status: 'poison', target: 'target' },
    ],
    tags: ['poison', 'poison_cloud'],
    visual: 'cloud_poison',
  },
  {
    id: 'wind_zone',
    name: 'Windhose',
    shape: 'circle',
    radius: 3,
    duration: 5,
    tickInterval: 0.5,
    enemyTick: [{ op: 'status', status: 'slow', target: 'target', duration: 1 }],
    tags: ['wind'],
    visual: 'storm_wind',
  },
  {
    id: 'heal_circle',
    name: 'Heilkreis',
    shape: 'circle',
    radius: 3.5,
    duration: 6,
    tickInterval: 1,
    allyTick: [{ op: 'heal', pctMaxHp: 0.03, coeff: 0.2, target: 'target' }],
    tags: ['heal', 'heal_circle'],
    visual: 'circle_nature',
  },
  {
    id: 'holy_ground',
    name: 'Geweihter Boden',
    shape: 'circle',
    radius: 3.5,
    duration: 6,
    tickInterval: 1,
    enemyTick: [{ op: 'damage', coeff: 0.25, dtype: 'holy', target: 'target', tags: ['aoe', 'holy'], canCrit: false }],
    allyTick: [{ op: 'heal', pctMaxHp: 0.015, target: 'target' }],
    tags: ['holy', 'holy_ground', 'heal_circle'],
    visual: 'rune_holy',
  },
  {
    id: 'shadow_trap',
    name: 'Schattenfalle',
    shape: 'circle',
    radius: 2.2,
    duration: 20,
    tickInterval: 1,
    tags: ['shadow', 'shadow_trap', 'trap'],
    visual: 'trap_shadow',
    trap: {
      armTime: 0.8,
      trigger: [
        { op: 'damage', coeff: 2, dtype: 'shadow', target: 'aoeTarget', radius: 2.6, tags: ['aoe', 'shadow'] },
        { op: 'status', status: 'root', target: 'aoeTarget', radius: 2.6, duration: 1.5 },
      ],
    },
  },
  {
    id: 'water_pool',
    name: 'Wasserlache',
    shape: 'circle',
    radius: 3,
    duration: 8,
    tickInterval: 1,
    enemyTick: [{ op: 'status', status: 'wet', target: 'target' }],
    tags: ['water'],
    visual: 'pool_water',
  },
  {
    id: 'thorn_field',
    name: 'Dornenfeld',
    shape: 'circle',
    radius: 3,
    duration: 6,
    tickInterval: 0.5,
    enemyTick: [
      { op: 'damage', coeff: 0.2, dtype: 'nature', target: 'target', tags: ['aoe', 'nature'], canCrit: false },
      { op: 'status', status: 'slow', target: 'target', duration: 1 },
    ],
    tags: ['nature', 'thorns'],
    visual: 'field_nature',
  },
];

DB.projectiles.addAll(PROJECTILES);
DB.zones.addAll(ZONES);
