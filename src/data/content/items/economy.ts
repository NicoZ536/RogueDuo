/**
 * Economy tuning used by the meta layer (src/meta). Pure constants — importing this module registers nothing.
 * Keeping the numbers and the content ids they reference here keeps the engine code free of content ids.
 */
import type { ClassId, Rarity } from '../../../shared/ids';

export interface MaterialAmount {
  id: string;
  count: number;
}

export const ECONOMY = {
  /** Potion every character owns; never used up. */
  defaultPotion: 'potion_heal',
  /** Base every artifact item instance uses. */
  artifactBase: 'base_artifact',
  /** Shared stash size of a fresh profile. */
  inventoryCapacity: 80,
  /** Saved builds per character: base slots (+ 'training.builds.N' feature keys raise it to N). */
  buildSlots: 2,

  /** Salvage yield per rarity: material and [min, max] count at item level 1; counts grow with item level. */
  salvage: {
    common: [{ id: 'mat_eisenschrott', count: [1, 2] }],
    uncommon: [{ id: 'mat_eisenschrott', count: [2, 3] }, { id: 'mat_runenstaub', count: [1, 1] }],
    rare: [{ id: 'mat_runenstaub', count: [2, 3] }, { id: 'mat_seelenessenz', count: [1, 1] }],
    epic: [{ id: 'mat_seelenessenz', count: [2, 3] }, { id: 'mat_schattenkristall', count: [1, 1] }],
    legendary: [{ id: 'mat_schattenkristall', count: [2, 3] }, { id: 'mat_sonnenfunke', count: [1, 1] }],
    mythic: [{ id: 'mat_sonnenfunke', count: [2, 3] }, { id: 'mat_finsterniskern', count: [1, 1] }],
  } as Record<Rarity, { id: string; count: [number, number] }[]>,
  /** Artifacts salvage into relic shards (count by rarity). */
  salvageArtifact: { id: 'mat_reliktsplitter', byRarity: { common: 1, uncommon: 1, rare: 2, epic: 4, legendary: 8, mythic: 14 } as Record<Rarity, number> },
  /** Each smith upgrade level returns this share of the upgrade's first material when salvaging. */
  salvageIlvlDivisor: 30,
  /** Multiplier with the 'smith.salvage.bonus' feature. */
  salvageBonus: 1.25,

  /** Gold when selling: base by rarity × (1 + ilvl / 20) × (1 + 0.1 × upgrade). */
  sellBase: { common: 5, uncommon: 12, rare: 30, epic: 80, legendary: 250, mythic: 600 } as Record<Rarity, number>,
  /** Merchant price in run shards: base by rarity × (1 + ilvl / 60); artifacts × 1.2. */
  shopBase: { common: 15, uncommon: 30, rare: 60, epic: 110, legendary: 220, mythic: 400 } as Record<Rarity, number>,

  /** Smith upgrade: cost of reaching level N (index N-1). Gold is multiplied by (1 + ilvl / 30) and the rarity factor. */
  upgrade: [
    { gold: 50, materials: [{ id: 'mat_eisenschrott', count: 4 }] },
    { gold: 80, materials: [{ id: 'mat_eisenschrott', count: 6 }] },
    { gold: 120, materials: [{ id: 'mat_eisenschrott', count: 8 }, { id: 'mat_runenstaub', count: 2 }] },
    { gold: 180, materials: [{ id: 'mat_runenstaub', count: 4 }] },
    { gold: 270, materials: [{ id: 'mat_runenstaub', count: 6 }, { id: 'mat_seelenessenz', count: 1 }] },
    { gold: 400, materials: [{ id: 'mat_seelenessenz', count: 2 }] },
    { gold: 600, materials: [{ id: 'mat_seelenessenz', count: 4 }] },
    { gold: 900, materials: [{ id: 'mat_seelenessenz', count: 6 }, { id: 'mat_schattenkristall', count: 1 }] },
    { gold: 1350, materials: [{ id: 'mat_schattenkristall', count: 2 }] },
    { gold: 2000, materials: [{ id: 'mat_schattenkristall', count: 4 }, { id: 'mat_sonnenfunke', count: 1 }] },
  ] as { gold: number; materials: MaterialAmount[] }[],
  upgradeRarityFactor: { common: 0.8, uncommon: 0.9, rare: 1, epic: 1.2, legendary: 1.5, mythic: 1.8 } as Record<Rarity, number>,
  /** Gold for removing a weapon mod (the mod is destroyed). */
  weaponModRemoveGold: 100,

  /** Artifact identification at the Artefaktmeister (gold by rarity). */
  identifyGold: { common: 50, uncommon: 80, rare: 150, epic: 300, legendary: 600, mythic: 1000 } as Record<Rarity, number>,
  /** Consumable that identifies without the building. */
  identifyScroll: 'scroll_identifikation',
  /** Artifact upgrade to level N: gold = base × N × rarity factor, shards = N × shardsPerLevel, materials per level. */
  artifactUpgrade: {
    goldBase: 250,
    shardsPerLevel: 10,
    material: 'mat_reliktsplitter',
    materialPerLevel: 2,
    /** Additional material from this level on. */
    highMaterial: { id: 'mat_schattenkristall', fromLevel: 4, count: 1 },
    rarityFactor: { common: 0.6, uncommon: 0.8, rare: 1, epic: 1.4, legendary: 2, mythic: 2.6 } as Record<Rarity, number>,
  },

  /** Starter armour per class (weapon = lowest tier of the class's first weapon family). */
  starterArmor: {
    vernichter: ['base_armor_heavy_t1', 'base_boots_heavy_t1'],
    paladin: ['base_armor_heavy_t1', 'base_boots_heavy_t1'],
    schatten: ['base_armor_medium_t1', 'base_boots_medium_t1'],
    druidin: ['base_armor_medium_t1', 'base_boots_medium_t1'],
    arkanistin: ['base_armor_light_t1', 'base_boots_light_t1'],
    nekromant: ['base_armor_light_t1', 'base_boots_light_t1'],
  } as Record<ClassId, string[]>,
  /** Resources of a fresh profile. */
  starterGold: 100,
  starterConsumables: {} as Record<string, number>,
} as const;
