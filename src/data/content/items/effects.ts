/**
 * Projectiles and zones owned by item effects (legendary powers, artifacts, weapon mods).
 * Ids are prefixed `item_` so they never collide with class / enemy content.
 * `visual` ids follow the pattern `proj_<name>` / `zone_<name>`; the renderer falls back to a generic visual
 * for ids it does not know.
 */
import { DB } from '../../registry';
import type { ProjectileDef, ZoneDef } from '../../types';

const projectiles: ProjectileDef[] = [
  { id: 'item_soul_missile', speed: 15, radius: 0.25, lifetime: 1.8, pierce: 0, homing: 7, visual: 'proj_soul_missile', tags: ['soul'] },
  { id: 'item_arcane_missile', speed: 17, radius: 0.22, lifetime: 1.6, pierce: 0, homing: 5, visual: 'proj_arcane_missile', tags: ['arcane'] },
  { id: 'item_bolt_shard', speed: 22, radius: 0.18, lifetime: 0.9, pierce: 1, visual: 'proj_bolt_shard', tags: ['physical'] },
  { id: 'item_fire_orb', speed: 12, radius: 0.3, lifetime: 1.5, pierce: 0, explodeRadius: 2.2, visual: 'proj_fire_orb', tags: ['fire', 'explosive'] },
  { id: 'item_bone_shard', speed: 18, radius: 0.2, lifetime: 1.1, pierce: 2, visual: 'proj_bone_shard', tags: ['physical', 'bone'] },
  { id: 'item_light_lance', speed: 24, radius: 0.3, lifetime: 0.8, pierce: -1, hitsWalls: true, visual: 'proj_light_lance', tags: ['holy'] },
  { id: 'item_thorn', speed: 16, radius: 0.18, lifetime: 1, pierce: 0, visual: 'proj_thorn', tags: ['nature'], onHit: [{ op: 'status', status: 'poison', stacks: 1, target: 'target' }] },
];

const zones: ZoneDef[] = [
  {
    id: 'item_fire_trail', name: 'Glutspur', shape: 'circle', radius: 1.4, duration: 3, tickInterval: 0.5,
    enemyTick: [{ op: 'damage', coeff: 0.2, dtype: 'fire', target: 'target', tags: ['dot'] }, { op: 'status', status: 'burn', target: 'target', chance: 0.35 }],
    tags: ['fire_field'], visual: 'zone_fire_trail',
  },
  {
    id: 'item_frost_field', name: 'Raureif', shape: 'circle', radius: 2.5, duration: 4, tickInterval: 0.5,
    enemyTick: [{ op: 'status', status: 'chill', stacks: 1, target: 'target' }, { op: 'damage', coeff: 0.12, dtype: 'frost', target: 'target', tags: ['dot'] }],
    tags: ['ice_field'], visual: 'zone_frost_field',
  },
  {
    id: 'item_holy_ground', name: 'Geweihter Boden', shape: 'circle', radius: 3, duration: 5, tickInterval: 1,
    allyTick: [{ op: 'heal', pctMaxHp: 0.02, target: 'target' }],
    enemyTick: [{ op: 'damage', coeff: 0.15, dtype: 'holy', target: 'target', tags: ['dot'] }],
    tags: ['heal_circle'], visual: 'zone_holy_ground',
  },
  {
    id: 'item_void_rift', name: 'Leerenriss', shape: 'circle', radius: 2.8, duration: 4, tickInterval: 0.5,
    enemyTick: [{ op: 'damage', coeff: 0.22, dtype: 'shadow', target: 'target', tags: ['dot'] }, { op: 'status', status: 'voidtouched', target: 'target', chance: 0.25 }],
    tags: ['shadow_trap'], visual: 'zone_void_rift',
  },
  {
    id: 'item_poison_cloud', name: 'Fäulniswolke', shape: 'circle', radius: 2.6, duration: 5, tickInterval: 0.5,
    enemyTick: [{ op: 'status', status: 'poison', stacks: 1, target: 'target', chance: 0.6 }],
    tags: ['poison_cloud'], visual: 'zone_poison_cloud',
  },
];

DB.projectiles.addAll(projectiles);
DB.zones.addAll(zones);
