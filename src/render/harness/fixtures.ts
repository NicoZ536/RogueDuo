/**
 * Harness-only content fixtures. The harness never imports src/data/content (other agents own it and it may be
 * mid-edit); it registers the minimal definitions the renderer resolves at runtime. Only the fields the renderer
 * reads are filled in.
 */
import { DB } from '../../data/registry';
import type { ClassDef, EnemyDef, InteractableDef, ProjectileDef, PropDef, ZoneDef } from '../../data/types';
import { CLASS_WEAPONS } from '../../shared/ids';
import type { ClassId } from '../../shared/ids';
import { getModelRecipe, listModelIds, registerModelRecipe } from '../models';

function add<T extends { id: string }>(reg: { has(id: string): boolean; add(def: T): T }, def: Partial<T> & { id: string }): void {
  if (!reg.has(def.id)) reg.add(def as T);
}

/** Unknown model ids that exercise the fallback resolution (one per archetype, different region palettes). */
export const FALLBACK_SHOWCASE: { id: string; category: EnemyDef['category']; flying?: boolean; scale?: number }[] = [
  { id: 'fi_kultist', category: 'melee' },
  { id: 'fk_oger', category: 'brute', scale: 1.2 },
  { id: 'vr_golem', category: 'armored', scale: 1.15 },
  { id: 'al_wolf', category: 'melee' },
  { id: 'fk_geist', category: 'caster' },
  { id: 'vw_schlange', category: 'melee' },
  { id: 'ab_spinne', category: 'swarmer' },
  { id: 'fw_ranke', category: 'turret' },
  { id: 'al_schleim', category: 'bomber' },
  { id: 'fi_rabe', category: 'swarmer', flying: true },
];

export function registerHarnessFixtures(): void {
  const classIds: ClassId[] = ['vernichter', 'arkanistin'];
  const classColors: Record<string, string> = { vernichter: '#ff5a26', arkanistin: '#c47bff' };
  for (const id of classIds) {
    add<ClassDef>(DB.classes, { id, name: id, model: id, color: classColors[id] ?? '#d9b36a', weapons: CLASS_WEAPONS[id] });
    // one alias recipe per weapon so the gallery can show every variant side by side
    const recipe = getModelRecipe(id);
    if (recipe?.weapons) {
      for (const w of CLASS_WEAPONS[id]) {
        const set = recipe.weapons[w];
        if (!set) continue;
        const alias = `${id}@${w}`;
        registerModelRecipe(alias, { ...recipe, weapons: { [w]: set } });
        add<EnemyDef>(DB.enemies, { id: alias, name: alias, model: alias, scale: 1, category: 'melee', region: 'any' });
      }
    }
  }
  const enemies: Partial<EnemyDef>[] = [
    { id: 'fw_dornling', name: 'Dornling', model: 'fw_dornling', scale: 1, category: 'swarmer' },
    { id: 'fw_moderwolf', name: 'Moderwolf', model: 'fw_moderwolf', scale: 1, category: 'melee' },
    { id: 'fw_nebelhexe', name: 'Nebelhexe', model: 'fw_nebelhexe', scale: 1, category: 'caster', flying: true },
  ];
  for (const e of enemies) add<EnemyDef>(DB.enemies, { region: 'fluesterwald', ...e } as Partial<EnemyDef> & { id: string });
  for (const f of FALLBACK_SHOWCASE) add<EnemyDef>(DB.enemies, { id: f.id, name: f.id, model: f.id, scale: f.scale ?? 1, category: f.category, flying: f.flying, region: 'any' });
  // every other authored recipe (added later by the model agent) shows up in the gallery automatically
  for (const id of listModelIds()) {
    if (id.includes('@') || classIds.includes(id as ClassId)) continue;
    add<EnemyDef>(DB.enemies, { id, name: id, model: id, scale: 1, category: 'melee', region: 'any' });
  }

  const projectiles: Partial<ProjectileDef>[] = [
    { id: 'hx_bolt', visual: 'bolt_poison', speed: 12, radius: 0.3 },
    { id: 'ar_orb', visual: 'orb_arcane', speed: 14, radius: 0.35 },
    { id: 'ar_shard', visual: 'shard_frost', speed: 18, radius: 0.25 },
    { id: 'fw_seed', visual: 'lob_nature', speed: 8, radius: 0.3, lobbed: true },
    { id: 'px_arrow', visual: 'arrow', speed: 20, radius: 0.2 },
    { id: 'px_unknown', visual: 'totally_unknown_visual', speed: 10, radius: 0.2 },
  ];
  for (const p of projectiles) add<ProjectileDef>(DB.projectiles, p as Partial<ProjectileDef> & { id: string });

  const zones: Partial<ZoneDef>[] = [
    { id: 'z_poison', visual: 'cloud_poison', shape: 'circle', radius: 2.4 },
    { id: 'z_heal', visual: 'circle_holy', shape: 'circle', radius: 2.6 },
    { id: 'z_fire', visual: 'field_fire', shape: 'circle', radius: 2.2 },
    { id: 'z_rune', visual: 'rune_arcane', shape: 'circle', radius: 1.6 },
    { id: 'z_wall', visual: 'wall_frost', shape: 'rect', radius: 3, width: 0.5 },
  ];
  for (const z of zones) add<ZoneDef>(DB.zones, z as Partial<ZoneDef> & { id: string });

  const props = [
    'fw_tree_giant', 'fw_tree', 'fw_tree_dead', 'fw_stump', 'fw_rock', 'fw_rock_mossy', 'fw_ruin_pillar', 'fw_ruin_pillar_broken', 'fw_ruin_wall',
    'fw_ruin_arch', 'fw_statue', 'fw_glowshroom', 'fw_fern', 'fw_bush', 'fw_log', 'fw_lantern', 'fw_sporepod', 'fw_glowflower', 'fw_roots', 'fw_bramble', 'urn', 'crate', 'campfire', 'banner', 'bones',
  ];
  for (const id of props) {
    const solid = !/fern|shroom|flower|roots|bones|arch/.test(id);
    add<PropDef>(DB.props, { id, visual: id, radius: solid ? 0.5 : 0, destructible: /crate|urn|sporepod/.test(id) ? { hp: 10 } : undefined });
  }

  const interactables: Partial<InteractableDef>[] = [
    { id: 'chest', kind: 'chest', visual: 'chest' },
    { id: 'chest_rich', kind: 'chest', visual: 'chest_rich' },
    { id: 'exit_portal', kind: 'exit', visual: 'exit_portal' },
    { id: 'exit_door', kind: 'exit', visual: 'exit_door' },
    { id: 'shrine', kind: 'shrine', visual: 'shrine' },
    { id: 'rune_stone', kind: 'rune', visual: 'rune_stone' },
    { id: 'lever', kind: 'lever', visual: 'lever' },
    { id: 'plate', kind: 'plate', visual: 'plate' },
  ];
  for (const i of interactables) add<InteractableDef>(DB.interactables, { name: i.id, prompt: '', radius: 0.6, range: 2, ...i } as Partial<InteractableDef> & { id: string });
}
