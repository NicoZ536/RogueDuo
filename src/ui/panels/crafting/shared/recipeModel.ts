/** View model of crafting recipes (all three buildings). Pure functions. */
import type { Rarity } from '@/shared/ids';
import { RARITY_NAMES } from '@/shared/ids';
import { DB } from '@/data/registry';
import type { ConsumableDef, RecipeDef } from '@/data/types';
import type { Profile } from '@/save/schema';
import { KIND_NAMES, buildingLevel, canCraft, hasFeature, hasFlag, materialCount, recipeFeature } from '@/meta';
import { KIND_ICONS, costRows, featureUnlockLevel, flagRequirement, type CostRow, type CraftBuilding } from './model';

export type RecipeGroup = 'gear' | 'master' | 'material' | 'potion' | 'elixir' | 'scroll' | 'artifact';

export interface RecipeView {
  recipe: RecipeDef;
  group: RecipeGroup;
  name: string;
  icon: string;
  rarity: Rarity;
  /** What comes out, e.g. "3 × Trank der Erneuerung" or "Seltene Waffe für deine Klasse". */
  output: string;
  desc: string;
  /** Units produced per craft (consumables / materials). */
  count: number;
  /** Units of the output already owned (consumables / materials only). */
  owned: number | null;
  consumable?: ConsumableDef;
  craftable: boolean;
  /** Reason from the meta layer when not craftable. */
  blocked?: string;
  /** Building level that is still missing (0 = level reached). */
  lockLevel: number;
  /** Unmet story gate, explained in-world. */
  gate?: string;
  cost: CostRow[];
}

export function recipeGroup(recipe: RecipeDef): RecipeGroup {
  const out = recipe.output;
  if (out.t === 'material') return 'material';
  if (out.t === 'artifact') return 'artifact';
  if (out.t === 'consumable') {
    const kind = DB.consumables.find(out.id)?.kind;
    return kind === 'elixir' ? 'elixir' : kind === 'scroll' ? 'scroll' : 'potion';
  }
  return out.unique || out.rarity === 'legendary' || out.rarity === 'mythic' ? 'master' : 'gear';
}

function describe(profile: Profile, recipe: RecipeDef): Pick<RecipeView, 'icon' | 'rarity' | 'output' | 'desc' | 'count' | 'owned' | 'consumable'> {
  const out = recipe.output;
  const cls = profile.activeClass ? DB.classes.find(profile.activeClass)?.name : undefined;
  switch (out.t) {
    case 'consumable': {
      const def = DB.consumables.find(out.id);
      return { icon: def?.icon ?? 'potion', rarity: def?.rarity ?? 'common', output: `${out.count} × ${def?.name ?? out.id}`, desc: def?.desc ?? recipe.desc ?? '', count: out.count, owned: profile.consumables[out.id] ?? 0, consumable: def };
    }
    case 'material': {
      const def = DB.materials.find(out.id);
      return { icon: def?.icon ?? 'ore', rarity: def?.rarity ?? 'common', output: `${out.count} × ${def?.name ?? out.id}`, desc: recipe.desc ?? def?.desc ?? '', count: out.count, owned: materialCount(profile, out.id) };
    }
    case 'artifact': {
      const def = out.id ? DB.artifacts.find(out.id) : undefined;
      const rarity = def?.rarity ?? out.rarity ?? 'uncommon';
      return { icon: def?.icon ?? `relic:${rarity}`, rarity, output: def ? def.name : `Zufälliges Artefakt (${RARITY_NAMES[rarity]})`, desc: recipe.desc ?? def?.desc ?? '', count: 1, owned: null };
    }
    default: {
      const unique = out.unique ? DB.uniques.find(out.unique) : undefined;
      const base = unique ? DB.itemBases.find(unique.base) : out.base ? DB.itemBases.find(out.base) : undefined;
      const kind = base?.kind ?? out.kind;
      const glyph = base ? base.icon.split(':')[0] : kind ? KIND_ICONS[kind] : 'anvil';
      const what = unique ? unique.name : kind ? `${KIND_NAMES[kind]} (${RARITY_NAMES[out.rarity]})` : `Zufälliger Gegenstand (${RARITY_NAMES[out.rarity]})`;
      return { icon: `${glyph}:${out.rarity}`, rarity: out.rarity, output: cls ? `${what} · für ${cls}` : what, desc: recipe.desc ?? unique?.lore ?? '', count: 1, owned: null };
    }
  }
}

export function recipeView(profile: Profile, recipe: RecipeDef): RecipeView {
  const can = canCraft(profile, recipe.id);
  const level = buildingLevel(profile.campaign, recipe.building);
  const feature = recipeFeature(recipe);
  let lockLevel = recipe.requiresLevel > level ? recipe.requiresLevel : 0;
  if (feature && !hasFeature(profile.campaign, feature)) lockLevel = Math.max(lockLevel, featureUnlockLevel(recipe.building, feature)?.level ?? 0);
  const view: RecipeView = {
    recipe,
    group: recipeGroup(recipe),
    name: recipe.name,
    ...describe(profile, recipe),
    craftable: can.ok,
    lockLevel,
    cost: costRows(profile, recipe.cost),
  };
  if (!can.ok) view.blocked = can.error;
  if (recipe.requiresFlag && !hasFlag(profile.campaign, recipe.requiresFlag)) view.gate = flagRequirement(recipe.requiresFlag);
  return view;
}

/** Recipes of a building (optionally only some groups): unlocked first, then by required level and name. */
export function recipeViews(profile: Profile, building: CraftBuilding, groups?: readonly RecipeGroup[]): RecipeView[] {
  return DB.recipes
    .all()
    .filter((r) => r.building === building)
    .map((r) => recipeView(profile, r))
    .filter((v) => !groups || groups.includes(v.group))
    .sort((a, b) => Number(a.lockLevel > 0) - Number(b.lockLevel > 0) || a.recipe.requiresLevel - b.recipe.requiresLevel || (a.recipe.id < b.recipe.id ? -1 : 1));
}

/** Short state text for a recipe row. */
export function recipeStatus(v: RecipeView): { text: string; tone: 'ok' | 'locked' | 'missing' } {
  if (v.lockLevel > 0) return { text: `Ab Stufe ${v.lockLevel}`, tone: 'locked' };
  if (v.gate) return { text: 'Noch versiegelt', tone: 'locked' };
  if (!v.craftable) return { text: v.cost.every((c) => c.enough) ? 'Nicht möglich' : 'Material fehlt', tone: 'missing' };
  return { text: 'Bereit', tone: 'ok' };
}
