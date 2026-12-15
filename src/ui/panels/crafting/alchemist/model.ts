/** View models of the alchemist tabs: potions, elixir queue, scrolls. Pure functions. */
import { DB } from '@/data/registry';
import type { ConsumableDef } from '@/data/types';
import { ECONOMY } from '@/data/content/items/economy';
import type { Profile } from '@/save/schema';
import { elixirSlots } from '@/meta';
import { recipeViews, type RecipeView } from '../shared/recipeModel';

// ── Potions ──────────────────────────────────────────────────────────────────

export interface PotionView {
  def: ConsumableDef;
  /** Units in stock (the default potion is never used up: null). */
  owned: number | null;
  equipped: boolean;
  /** Can be equipped right now (default potion or at least one unit). */
  usable: boolean;
  recipe: RecipeView | null;
}

export function potionViews(profile: Profile): PotionView[] {
  const ch = profile.activeClass ? profile.characters[profile.activeClass] : undefined;
  const recipes = recipeViews(profile, 'alchemist', ['potion']);
  return DB.consumables
    .all()
    .filter((c) => c.kind === 'potion')
    .map((def) => {
      const isDefault = def.id === ECONOMY.defaultPotion;
      const owned = isDefault ? null : (profile.consumables[def.id] ?? 0);
      const recipe = recipes.find((r) => r.recipe.output.t === 'consumable' && r.recipe.output.id === def.id) ?? null;
      return { def, owned, equipped: ch?.potion === def.id, usable: isDefault || (owned ?? 0) > 0, recipe };
    })
    .sort((a, b) => Number(b.def.id === ECONOMY.defaultPotion) - Number(a.def.id === ECONOMY.defaultPotion) || (a.recipe?.recipe.requiresLevel ?? 0) - (b.recipe?.recipe.requiresLevel ?? 0) || a.def.name.localeCompare(b.def.name, 'de'));
}

// ── Elixirs ──────────────────────────────────────────────────────────────────

export interface ElixirView {
  def: ConsumableDef;
  owned: number;
  queued: boolean;
  recipe: RecipeView | null;
}

export interface ElixirModel {
  /** Slots for the next expedition (0 = the alchemist does not offer elixirs yet). */
  slots: number;
  queue: ConsumableDef[];
  free: number;
  elixirs: ElixirView[];
}

export function elixirModel(profile: Profile): ElixirModel {
  const slots = elixirSlots(profile);
  const recipes = recipeViews(profile, 'alchemist', ['elixir']);
  const queue = profile.activeElixirs.map((id) => DB.consumables.find(id)).filter((d): d is ConsumableDef => !!d);
  const elixirs = DB.consumables
    .all()
    .filter((c) => c.kind === 'elixir')
    .map((def) => ({
      def,
      owned: profile.consumables[def.id] ?? 0,
      queued: profile.activeElixirs.includes(def.id),
      recipe: recipes.find((r) => r.recipe.output.t === 'consumable' && r.recipe.output.id === def.id) ?? null,
    }))
    .sort((a, b) => Number((a.recipe?.lockLevel ?? 0) > 0) - Number((b.recipe?.lockLevel ?? 0) > 0) || (a.recipe?.recipe.requiresLevel ?? 0) - (b.recipe?.recipe.requiresLevel ?? 0) || a.def.name.localeCompare(b.def.name, 'de'));
  return { slots, queue, free: Math.max(0, slots - profile.activeElixirs.length), elixirs };
}

// ── Scrolls ──────────────────────────────────────────────────────────────────

/** How a scroll is used: directly here, on an item chosen here, or in another panel. */
export type ScrollUse = { mode: 'direct' } | { mode: 'item' } | { mode: 'elsewhere'; hint: string; panel?: string; panelLabel?: string };

/** Meta scripts (src/meta/crafting.ts SCROLL_SCRIPTS) decide what a scroll needs as its target. */
export function scrollUse(def: ConsumableDef): ScrollUse {
  const script = def.effects?.find((e) => e.op === 'script');
  const id = script && script.op === 'script' ? script.id : '';
  switch (id) {
    case 'meta_class_xp':
    case 'meta_soul_xp':
      return { mode: 'direct' };
    case 'meta_reroll_affixes':
      return { mode: 'item' };
    case 'meta_identify':
      return { mode: 'elsewhere', hint: 'Wird beim Artefaktmeister auf ein unbekanntes Artefakt angewendet.', panel: 'artifact', panelLabel: 'Zum Artefaktmeister' };
    case 'meta_respec':
      return { mode: 'elsewhere', hint: 'Wird im Talentbaum auf einen Baum deiner Wahl angewendet.', panel: 'skilltree', panelLabel: 'Zum Talentbaum' };
    default:
      return { mode: 'elsewhere', hint: 'Diese Schriftrolle entfaltet ihre Wirkung an anderer Stelle.' };
  }
}

export interface ScrollView {
  def: ConsumableDef;
  owned: number;
  use: ScrollUse;
  recipe: RecipeView | null;
}

export function scrollViews(profile: Profile): ScrollView[] {
  const recipes = recipeViews(profile, 'alchemist', ['scroll']);
  return DB.consumables
    .all()
    .filter((c) => c.kind === 'scroll')
    .map((def) => ({ def, owned: profile.consumables[def.id] ?? 0, use: scrollUse(def), recipe: recipes.find((r) => r.recipe.output.t === 'consumable' && r.recipe.output.id === def.id) ?? null }))
    .sort((a, b) => (a.recipe?.recipe.requiresLevel ?? 0) - (b.recipe?.recipe.requiresLevel ?? 0) || a.def.name.localeCompare(b.def.name, 'de'));
}
