/**
 * Model registry: recipes by id, template cache, and the never-crash fallback resolution for unknown ids.
 *
 *   registerModelRecipe(id, recipe)        — called by recipe modules (import side effect)
 *   getModel(id, weapon?, hint?)           — cached ModelTemplate; unknown ids resolve by id prefix / hints
 */
import { Color } from 'three';
import type { WeaponFamilyId } from '../../shared/ids';
import { buildTemplate, buildTemplateSteps } from './builder';
import { drainSteps } from '../core/steps';
import type { Steps } from '../core/steps';
import type { ModelTemplate } from './builder';
import { REGION_PALETTES, fallbackRecipe } from './recipes/fallbacks';
import type { Archetype, ModelRecipe, Palette } from './types';

/** Extra knowledge the caller has about an unknown model (from the content definitions). */
export interface ModelHint {
  kind?: 'class' | 'enemy' | 'npc' | 'summon';
  /** EnemyDef.category. */
  category?: string;
  flying?: boolean;
  boss?: boolean;
  /** Display colour of the definition (ClassDef.color, NpcDef.color) used as the accent. */
  color?: string;
}

const recipes = new Map<string, ModelRecipe>();
const templates = new Map<string, ModelTemplate>();
const warned = new Set<string>();
let version = 0;

export function registerModelRecipe(id: string, recipe: ModelRecipe): void {
  recipes.set(id, recipe);
  version++;
  // drop cached templates of this id (hot re-registration, harness tweaking)
  for (const key of Array.from(templates.keys())) {
    if (key === id || key.startsWith(id + '|')) {
      templates.get(key)?.geometry.dispose();
      templates.delete(key);
    }
  }
}
export function hasModelRecipe(id: string): boolean {
  return recipes.has(id);
}
export function getModelRecipe(id: string): ModelRecipe | undefined {
  return recipes.get(id);
}
/** Ids with an authored recipe (sorted). */
export function listModelIds(): string[] {
  return Array.from(recipes.keys()).sort();
}
/** Changes whenever a recipe is (re)registered — lets pools invalidate. */
export function modelRegistryVersion(): number {
  return version;
}

const KEYWORDS: [RegExp, Archetype][] = [
  [/wolf|hund|baer|bear|hirsch|eber|bestie|ratte|katze|loewe|panther|echse|keiler|ross/, 'quadruped'],
  [/hexe|geist|irrlicht|seele|wisp|schemen|phantom|gespenst|spuk|banshee|nebel|magier|priester|orakel|lich/, 'floater'],
  [/schlange|wurm|wyrm|serpent|natter|aal|verschlinger/, 'serpent'],
  [/spinne|skarab|kaefer|insekt|assel|krabbe|skorpion|milbe|larve/, 'insectoid'],
  [/pflanze|ranke|wurzel|pilz|spore|bluete|knospe|dornen|kaktus|koralle/, 'plant'],
  [/schleim|blob|schlacke|tropfen|gallert|pfuetze|qualle/, 'blob'],
  [/rabe|fledermaus|vogel|drache|motte|falke|geier|harpyie|schwarm|eule/, 'winged'],
  [/golem|koloss|statue|konstrukt|automat|waechter|gardist|wall|turm/, 'construct'],
  [/oger|troll|riese|brute|bestienherr|kolossal|hueter|koenig|fuerst|malgrath|nharos/, 'heavy'],
];

/** Guess an archetype for an unknown model id. Pure string logic (unit tested). */
export function inferArchetype(id: string, hint?: ModelHint): Archetype {
  const s = (id || '').toLowerCase();
  for (const [re, arch] of KEYWORDS) if (re.test(s)) return arch;
  if (hint?.flying) return 'winged';
  switch (hint?.category) {
    case 'brute':
    case 'boss':
    case 'miniboss':
    case 'armored':
      return 'heavy';
    case 'caster':
    case 'support':
    case 'summoner':
      return 'floater';
    case 'turret':
      return 'plant';
    case 'bomber':
      return 'blob';
    default:
      break;
  }
  if (hint?.boss || s.startsWith('boss_') || s.includes('_mb_')) return 'heavy';
  return 'humanoid';
}

/** Region / category palette for an unknown model id. */
export function inferPalette(id: string, hint?: ModelHint): Palette {
  const s = (id || '').toLowerCase();
  const prefix = s.split('_')[0] ?? '';
  let base: Palette | undefined = REGION_PALETTES[prefix];
  if (!base) {
    if (s.startsWith('summon')) base = REGION_PALETTES.summon;
    else if (s.startsWith('npc') || hint?.kind === 'npc') base = REGION_PALETTES.npc;
    else if (s.startsWith('boss') || hint?.boss) base = REGION_PALETTES.boss;
  }
  const palette = { ...(base ?? (REGION_PALETTES.neutral as Palette)) };
  if (hint?.color && /^#[0-9a-f]{6}$/i.test(hint.color)) palette.accent = new Color(hint.color).getHex();
  return palette;
}

/** Recipe for an id: authored, or a generated stand-in. Never throws. */
export function resolveRecipe(id: string, hint?: ModelHint): { recipe: ModelRecipe; authored: boolean } {
  const r = recipes.get(id);
  if (r) return { recipe: r, authored: true };
  const arch = inferArchetype(id, hint);
  const boss = hint?.boss || id.startsWith('boss_');
  return { recipe: fallbackRecipe(arch, inferPalette(id, hint), boss ? 1.25 : 1), authored: false };
}

/**
 * Cached template for a model id (+ weapon variant for class recipes). Unknown ids and broken recipes fall back
 * to a generated stand-in; the function never throws.
 */
export function getModel(id: string, weapon: WeaponFamilyId | null = null, hint?: ModelHint): ModelTemplate {
  return drainSteps(getModelSteps(id, weapon, hint));
}

/** getModel() in resumable pieces: big figures take tens of milliseconds on a phone. */
export function* getModelSteps(id: string, weapon: WeaponFamilyId | null = null, hint?: ModelHint): Steps<ModelTemplate> {
  const safeId = typeof id === 'string' && id.length > 0 ? id : 'unknown';
  const key = weapon ? safeId + '|' + weapon : safeId;
  const cached = templates.get(key);
  if (cached) return cached;
  let template: ModelTemplate;
  try {
    const { recipe } = resolveRecipe(safeId, hint);
    template = yield* buildTemplateSteps(safeId, recipe, weapon);
  } catch (err) {
    if (!warned.has(safeId)) {
      warned.add(safeId);
      console.warn(`[render] model "${safeId}" failed to build, using a stand-in`, err);
    }
    template = buildTemplate(safeId, fallbackRecipe('humanoid', REGION_PALETTES.neutral as Palette), null);
  }
  const meanwhile = templates.get(key); // somebody needed it at once while the pieces were going on
  if (meanwhile) {
    template.geometry.dispose();
    return meanwhile;
  }
  templates.set(key, template);
  return template;
}

/** Dispose every cached template (renderer dispose / tests). */
export function clearModelCache(): void {
  for (const t of templates.values()) t.geometry.dispose();
  templates.clear();
}
