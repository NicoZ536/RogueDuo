/**
 * Vocabulary of effect ids. The grammar of render/api.ts covers most content ids; scripts, bosses and cutscenes use
 * free names ("ab_gravity_well", "fk_ice_prison"). This table maps every WORD that appears in such names to a recipe
 * and an element, so a new id made of known words looks right without touching the renderer. Pure, unit tested.
 */
import { parseVfxId } from '../visualIds';
import type { ElementId } from '../visualIds';

/** Recipes beyond the archetypes of the grammar. */
export type FxRecipe =
  | 'hit' | 'explosion' | 'cast' | 'burst' | 'nova' | 'slash' | 'pillar' | 'beam' | 'chain' | 'aura' | 'spawn' | 'death'
  | 'heal' | 'shield' | 'levelup' | 'pickup' | 'teleport' | 'shatter' | 'ground_crack'
  | 'slam' | 'thrust' | 'breath' | 'wave' | 'implode' | 'cord' | 'sign' | 'meteor' | 'motes' | 'bash' | 'snap' | 'weak' | 'darts';

export interface FxMatch {
  recipe: FxRecipe;
  element: ElementId;
  hasElement: boolean;
  /** Extra matter: 'bone', 'page', 'gear', 'chain', 'rock' … ('' = the element's own). */
  matter: '' | 'bone' | 'page' | 'cog' | 'link' | 'glass' | 'petal' | 'rock';
  size: number;
  /** False when no word of the id was known (neutral burst). */
  known: boolean;
}

const W = (words: string, r: FxRecipe): [string, FxRecipe][] => words.split(' ').map((w) => [w, r]);
/** Order matters: earlier rows win when several words of an id are known. */
const RECIPE_WORDS = new Map<string, FxRecipe>([
  ...W('slam quake fall bash', 'slam'),
  ...W('impact block interrupt', 'bash'),
  ...W('thrust line strike reap swing', 'thrust'),
  ...W('breath gust spray wind', 'breath'),
  ...W('front whirlwave', 'wave'),
  ...W('meteor volley rain', 'meteor'),
  ...W('implosion pull vortex drain devour maw hands close absorb inward sinkt gravity reverse', 'implode'),
  ...W('link tether thread bond flow stream chains bind kette burden', 'cord'),
  ...W('summon rise arrival gather legion silhouette hooded roll swap krone', 'spawn'),
  ...W('blink despawn portal rift tear threshold phoenix', 'teleport'),
  ...W('break crack split collapse shatter prison caught verdict drop thaw', 'shatter'),
  ...W('blast blizzard flare flash ignite spread quell corona', 'nova'),
  ...W('wave song', 'wave'),
  ...W('mark sign target seal rune circle resonance mural stone script channel decree fail throne thronsiegel anchor', 'sign'),
  ...W('open reveal gain restore return ally guard revive heimruf licht steigt wingwall bell toll warp stop merge ghost echo', 'pillar'),
  ...W('spark sparks fuse dust brazier lantern torch torfeuer censer snuff lit out douse', 'burst'),
  ...W('storm field pool cloud wall band row ring', 'aura'),
  ...W('glow flicker motes mist fall fade veil leaf snow ash caustics dampf blasen luftblase schleier schwebeteilchen schimmer trickle settle whisper creep hanging glint core pulse release still voices charge visor bloom eclipse sun souls register pages footprints memory emerge step mirror clockwork hourglass reflect bearer door', 'motes'),
]);

const E = (words: string, e: ElementId): [string, ElementId][] => words.split(' ').map((w) => [w, e]);
const ELEMENT_WORDS = new Map<string, ElementId>([
  ...E('fire ember embers magma brandmal brazier lantern torch torfeuer phoenix scheiterhaufen malgrath ignite censer meteor ash flame volley', 'fire'),
  ...E('ice snow blizzard thaw wyrm freeze', 'frost'),
  ...E('spark sparks fuse', 'lightning'),
  ...E('darkness silhouette hooded hands procession', 'shadow'),
  ...E('gravity rift tear maw devour implosion threshold portal blink vortex eclipse black', 'void'),
  ...E('corona sun light holy seal bell licht verdict decree heimruf krone boon chest gate secret ally guard thronsiegel', 'holy'),
  ...E('souls revive echo ghost legion voices memory geleitlied song chorus bond link totem tether link roll despawn', 'soul'),
  ...E('mirror crystal quill page pages register script time warp swap mural split trail weak', 'arcane'),
  ...E('thorn thornwall leaf burrow', 'nature'),
  ...E('clockwork hourglass charge', 'sand'),
  ...E('blasen luftblase caustics dampf', 'water'),
]);
/** Words that decide whatever else stands in the id: a crimson bond is not the friendly soul colour. */
const STRONG_WORDS = new Map<string, ElementId>([...E('crimson', 'blood'), ...E('devour maw', 'void')]);
/** Region prefixes: only when no other word names an element. Never the cyan of the soul, that means friendly. */
const PREFIX_ELEMENTS = new Map<string, ElementId>([['al', 'fire'], ['fk', 'frost'], ['ab', 'void'], ['fw', 'nature'], ['vw', 'sand'], ['vr', 'water'], ['fi', 'shadow']]);
/** Something that ties two points together, and the words that tell it is torn. */
const TIES = new Set(['chain', 'chains', 'kette', 'ketten', 'link', 'rope', 'seil', 'tether']);
const TORN = new Set(['break', 'broken', 'snap', 'cut', 'reissen']);

const MATTER_WORDS = new Map<string, FxMatch['matter']>([
  ['bone', 'bone'],
  ['bones', 'bone'],
  ['page', 'page'],
  ['pages', 'page'],
  ['script', 'page'],
  ['quill', 'page'],
  ['register', 'page'],
  ['clockwork', 'cog'],
  ['cog', 'cog'],
  ['chains', 'link'],
  ['kette', 'link'],
  ['mirror', 'glass'],
  ['glass', 'glass'],
  ['bloom', 'petal'],
  ['floor', 'rock'],
  ['quake', 'rock'],
  ['wall', 'rock'],
]);

const cache = new Map<string, FxMatch>();

export function resolveFx(id: string): FxMatch {
  const hit = cache.get(id);
  if (hit) return hit;
  const p = parseVfxId(id);
  const tokens = id.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  let element: ElementId = p.element;
  let hasElement = p.hasElement;
  let matter: FxMatch['matter'] = '';
  for (const t of tokens) {
    if (!hasElement) {
      const e = ELEMENT_WORDS.get(t);
      if (e) {
        element = e;
        hasElement = true;
      }
    }
    if (matter === '') matter = MATTER_WORDS.get(t) ?? '';
  }
  // the grammar only knows elements behind an archetype; free names may carry them anywhere
  if (!p.matched) {
    for (const t of tokens) {
      const q = parseVfxId('burst_' + t);
      if (q.hasElement) {
        element = q.element;
        hasElement = true;
        break;
      }
    }
  }
  for (const t of tokens) {
    const e = STRONG_WORDS.get(t);
    if (!e) continue;
    element = e;
    hasElement = true;
    break;
  }
  if (!hasElement) {
    const e = PREFIX_ELEMENTS.get(tokens[0] ?? '');
    if (e) {
      element = e;
      hasElement = true;
    }
  }
  let recipe: FxRecipe = p.archetype as FxRecipe;
  let known = p.matched;
  // a real archetype word wins, unless it only appears as a side note of a scripted name
  if (!p.matched) {
    for (const [word, r] of RECIPE_WORDS) {
      if (tokens.includes(word)) {
        recipe = r;
        known = true;
        break;
      }
    }
  }
  // pictures of their own, whatever archetype the id also contains
  const special: FxRecipe | null = tokens.some((t) => TIES.has(t)) && tokens.some((t) => TORN.has(t)) ? 'snap' : tokens[0] === 'weak' ? 'weak' : tokens.includes('dart') || tokens.includes('darts') ? 'darts' : null;
  if (special) {
    recipe = special;
    known = true;
    if (special !== 'snap') element = 'physical';
  }
  let size = p.size;
  if (!p.matched) {
    if (tokens.includes('big')) size = 1.4;
    else if (tokens.includes('small')) size = 0.7;
  }
  const m: FxMatch = { recipe, element, hasElement, matter, size, known };
  if (cache.size < 2048) cache.set(id, m);
  return m;
}
