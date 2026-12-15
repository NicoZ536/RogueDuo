import type { IconGlyph } from '../../../shared/icons';
import { COMBAT } from './combat';
import { ELEMENTS } from './elements';
import { ITEMS } from './items';
import { NATURE } from './nature';
import { PLACES } from './places';
import { STATUS } from './status';
import { UI } from './ui';
import { WEAPONS } from './weapons';

/** Glyph data by authoring group (gallery sections, QA sheets). */
export const GLYPH_GROUPS = {
  weapons: WEAPONS,
  items: ITEMS,
  elements: ELEMENTS,
  nature: NATURE,
  combat: COMBAT,
  status: STATUS,
  places: PLACES,
  ui: UI,
} as const;

export type GlyphGroup = keyof typeof GLYPH_GROUPS;

/** Every glyph of the vocabulary. The annotation fails to compile when a name from ICON_GLYPHS is missing. */
export const GLYPHS: Record<IconGlyph, string> = {
  ...WEAPONS,
  ...ITEMS,
  ...ELEMENTS,
  ...NATURE,
  ...COMBAT,
  ...STATUS,
  ...PLACES,
  ...UI,
};
