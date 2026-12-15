/**
 * Hub feature keys and start levels. Pure constants — importing this module registers nothing.
 *
 * A feature key is unlocked when a hub building has reached the level that lists it in `unlocks`
 * (src/meta/hub.ts: hasFeature / featureLevel). Keys ending in a number form a ladder: the highest unlocked
 * number counts (e.g. 'smith.upgrade.7' → items can be upgraded to +7).
 */
import type { HubBuildingId } from '../../../shared/ids';

export const FEATURE = {
  // Schmied (Brannok)
  SMITH_SALVAGE: 'smith.salvage',
  SMITH_CRAFT: 'smith.craft',
  /** Ladder: 'smith.upgrade.<3|5|7|9|10>' = highest upgrade level. */
  SMITH_UPGRADE: 'smith.upgrade',
  SMITH_ENCHANT: 'smith.enchant',
  /** 'smith.weaponmods' = one mod slot; ladder 'smith.weaponmods.2' = two slots. */
  SMITH_WEAPONMODS: 'smith.weaponmods',
  SMITH_SALVAGE_BONUS: 'smith.salvage.bonus',
  SMITH_CRAFT_LEGENDARY: 'smith.craft.legendary',
  // Alchemistin (Ysolde)
  ALCH_POTIONS: 'alchemist.potions',
  /** 'alchemist.elixirs' enables brewing; ladder 'alchemist.elixirs.<1|2|3>' = elixir slots per expedition. */
  ALCH_ELIXIRS: 'alchemist.elixirs',
  ALCH_SCROLLS: 'alchemist.scrolls',
  ALCH_TRANSMUTE: 'alchemist.transmute',
  // Artefaktmeister (Orrin)
  ART_IDENTIFY: 'artifact.identify',
  /** Ladder: 'artifact.upgrade.<1..5>' = highest artifact level. */
  ART_UPGRADE: 'artifact.upgrade',
  ART_CRAFT: 'artifact.craft',
  ART_RESONANCE: 'artifact.resonance',
  ART_CRAFT_LEGENDARY: 'artifact.craft.legendary',
  // Bibliothek (Selma)
  LIB_LORE: 'library.lore',
  LIB_BESTIARY: 'library.bestiary',
  LIB_WEAKNESSES: 'library.weaknesses',
  LIB_CUTSCENES: 'library.cutscenes',
  LIB_BOSSFILES: 'library.bossfiles',
  LIB_NGPLUS: 'library.ngplus',
  // Trainingshalle (Reva)
  TRAIN_DUMMY: 'training.dummy',
  TRAIN_DPS: 'training.dps_meter',
  /** Ladder: 'training.builds.<3|4|6>' = saved build slots per character. */
  TRAIN_BUILDS: 'training.builds',
  TRAIN_ENEMIES: 'training.enemies',
  TRAIN_ELITES: 'training.elites',
  TRAIN_BOSSES: 'training.bosses',
  // Expeditionsportal (Ilm)
  PORTAL_STORY: 'portal.story',
  PORTAL_FREE: 'portal.free',
  /** Ladder: 'portal.modifiers.<1|2|3>' = additional voluntary modifier slots on top of the difficulty's. */
  PORTAL_MODIFIERS: 'portal.modifiers',
  /** Ladder: 'portal.sparks.<3|4>' = Seelenfunken per expedition (base 2). */
  PORTAL_SPARKS: 'portal.sparks',
  PORTAL_SEED: 'portal.seed',
  PORTAL_NGPLUS: 'portal.ngplus',
  // Trophäenhalle (Fenn)
  TROPHY_HALL: 'trophy.hall',
  TROPHY_STATS: 'trophy.stats',
  TROPHY_COSMETICS: 'trophy.cosmetics',
  TROPHY_BOUNTIES: 'trophy.bounties',
  TROPHY_TITLES: 'trophy.titles',
  TROPHY_NGPLUS: 'trophy.ngplus',
} as const;

/** Building levels of a fresh campaign (0 = not yet rebuilt). */
export const HUB_START_LEVELS: Record<HubBuildingId, number> = {
  smith: 1,
  alchemist: 0,
  artifact: 0,
  library: 1,
  training: 1,
  portal: 1,
  trophy: 0,
};

export const HUB_MAX_LEVEL = 5;
