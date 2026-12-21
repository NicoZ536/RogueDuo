/**
 * Fallback content for the perf harness when the real content modules cannot be loaded (they belong to other
 * agents and may be mid-edit). Only the fields the renderer reads are filled in; model ids rely on the
 * renderer's archetype fallback. Dev only — never imported by the app.
 */
import { DB } from '../data/registry';
import type { ClassDef, EnemyDef, ProjectileDef, PropDef, ZoneDef } from '../data/types';

function add<T extends { id: string }>(reg: { has(id: string): boolean; add(def: T): T }, def: Partial<T> & { id: string }): void {
  if (!reg.has(def.id)) reg.add(def as T);
}

export function registerPerfFixtures(): void {
  add<ClassDef>(DB.classes, { id: 'vernichter', name: 'vernichter', model: 'vernichter', color: '#ff5a26' });
  add<ClassDef>(DB.classes, { id: 'arkanistin', name: 'arkanistin', model: 'arkanistin', color: '#c47bff' });
  const enemies: [string, EnemyDef['category']][] = [
    ['fw_dornling', 'swarmer'],
    ['fw_moderwolf', 'melee'],
    ['fw_nebelhexe', 'caster'],
    ['fw_golem', 'armored'],
    ['fw_spinne', 'swarmer'],
    ['fw_ranke', 'turret'],
  ];
  for (const [id, category] of enemies) add<EnemyDef>(DB.enemies, { id, name: id, model: id, scale: 1, category, region: 'fluesterwald' });
  const projectiles: [string, string][] = [
    ['px_bolt', 'bolt_poison'],
    ['px_orb', 'orb_arcane'],
    ['px_shard', 'shard_frost'],
    ['px_arrow', 'arrow'],
  ];
  for (const [id, visual] of projectiles) add<ProjectileDef>(DB.projectiles, { id, visual, speed: 12, radius: 0.3 });
  const zones: [string, string][] = [
    ['zx_poison', 'cloud_poison'],
    ['zx_holy', 'circle_holy'],
    ['zx_fire', 'field_fire'],
  ];
  for (const [id, visual] of zones) add<ZoneDef>(DB.zones, { id, visual, shape: 'circle', radius: 2.4 });
  for (const id of ['fw_tree', 'fw_rock', 'fw_fern', 'fw_bush', 'fw_ruin_pillar', 'fw_glowshroom']) add<PropDef>(DB.props, { id, visual: id, radius: 0.5 });
}
