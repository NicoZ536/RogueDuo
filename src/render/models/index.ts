/**
 * ModelKit entry. Importing this module registers the built-in recipes (classes, Flüsterwald enemies) and the
 * built-in weapons. See docs/RENDER_GUIDE.md for the authoring guide.
 */
import '../anim';
import './weapons';
import './recipes/classes';
import './recipes/fluesterwald';
import './recipes/aschelande';
import './recipes/versunkenes_reich';
import './recipes/vergessene_wueste';
import './recipes/frostkrone';
import './recipes/abgrund';
import './recipes/finsternis';
import './recipes/npcs';

export * from './types';
export { buildTemplate, buildStaticGeometry, resolveColor } from './builder';
export type { ModelTemplate } from './builder';
export { registerModelRecipe, getModel, getModelRecipe, hasModelRecipe, listModelIds, resolveRecipe, inferArchetype, inferPalette, clearModelCache } from './registry';
export type { ModelHint } from './registry';
export { ModelInstance } from './instance';
export { registerWeapon, weaponSet, weaponSets, inHand, hasWeapon } from './weapons';
export { place, radial, bladeOutline, leafOutline } from './compose';
export { buildRig, baseBoneNames, mirrorBoneName } from './rig';
export type { Rig } from './rig';
export { createCharacterMaterial, getPropMaterial, getCharacterDepthMaterial, sharedCharacterUniforms } from './material';
export { REGION_PALETTES, fallbackRecipe } from './recipes/fallbacks';
