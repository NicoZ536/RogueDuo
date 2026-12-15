/**
 * Loot tables with the convention ids from docs/CONTENT_IDS.md: `loot_<enemy category>` plus loot_elite,
 * loot_miniboss, loot_boss, loot_chest, loot_chest_rich, loot_prop and loot_secret.
 * Gold ranges are for enemy level 1; the simulation scales them with level, difficulty and goldFind.
 * Regional materials are added by the simulation from RegionDef.materials.
 */
import type { Rarity } from '../../../shared/ids';
import { DB } from '../../registry';
import type { LootTableDef } from '../../types';

type Weights = Partial<Record<Rarity, number>>;
const TRASH: Weights = { common: 60, uncommon: 30, rare: 9, epic: 1, legendary: 0.1 };
const STRONG: Weights = { common: 45, uncommon: 36, rare: 16, epic: 2.7, legendary: 0.3 };
const SCRAP = { id: 'mat_eisenschrott', chance: 0.1, count: [1, 2] as [number, number] };
const HERB = { id: 'mat_heilkraut', chance: 0.08, count: [1, 2] as [number, number] };

function enemy(category: string, itemChance: number, weights: Weights, gold: [number, number], orbChance: number, extra: Partial<LootTableDef> = {}): LootTableDef {
  return { id: `loot_${category}`, itemChance, rarityWeights: weights, gold, materials: [SCRAP, HERB], orbChance, ...extra };
}

const tables: LootTableDef[] = [
  enemy('swarmer', 0.04, TRASH, [0, 3], 0.04),
  enemy('melee', 0.07, TRASH, [2, 6], 0.06),
  enemy('armored', 0.09, TRASH, [3, 8], 0.06, { materials: [{ id: 'mat_eisenschrott', chance: 0.25, count: [1, 3] }, HERB] }),
  enemy('ranged', 0.07, TRASH, [2, 6], 0.06),
  enemy('caster', 0.08, TRASH, [3, 8], 0.07, { materials: [SCRAP, { id: 'mat_runenstaub', chance: 0.06, count: [1, 1] }] }),
  enemy('summoner', 0.1, STRONG, [4, 10], 0.08, { materials: [SCRAP, { id: 'mat_nachtpilz', chance: 0.08, count: [1, 1] }] }),
  enemy('assassin', 0.09, STRONG, [4, 10], 0.07),
  enemy('brute', 0.14, STRONG, [6, 14], 0.12, { consumableChance: 0.03 }),
  enemy('support', 0.08, TRASH, [3, 8], 0.12, { materials: [SCRAP, { id: 'mat_heilkraut', chance: 0.2, count: [1, 2] }] }),
  enemy('bomber', 0.05, TRASH, [1, 5], 0.05),
  enemy('turret', 0.05, TRASH, [1, 5], 0.04),
  {
    id: 'loot_elite', itemChance: 0.65, rarityWeights: { uncommon: 50, rare: 38, epic: 10, legendary: 2, mythic: 0.2 }, gold: [18, 35],
    materials: [{ id: 'mat_runenstaub', chance: 0.5, count: [1, 3] }, { id: 'mat_seelenessenz', chance: 0.15, count: [1, 1] }],
    orbChance: 0.6, artifactChance: 0.04, consumableChance: 0.08,
  },
  {
    id: 'loot_miniboss', itemChance: 1, rarityWeights: { rare: 60, epic: 32, legendary: 8, mythic: 0.6 }, gold: [60, 110],
    materials: [{ id: 'mat_seelenessenz', chance: 1, count: [1, 3] }, { id: 'mat_reliktsplitter', chance: 0.5, count: [1, 2] }, { id: 'mat_schattenkristall', chance: 0.1, count: [1, 1] }],
    orbChance: 1, artifactChance: 0.2, consumableChance: 0.3,
  },
  {
    id: 'loot_boss', itemChance: 1, rarityWeights: { rare: 35, epic: 45, legendary: 18, mythic: 2 }, gold: [150, 260],
    materials: [{ id: 'mat_seelenessenz', chance: 1, count: [3, 6] }, { id: 'mat_schattenkristall', chance: 0.6, count: [1, 2] }, { id: 'mat_reliktsplitter', chance: 1, count: [2, 4] }, { id: 'mat_sonnenfunke', chance: 0.12, count: [1, 1] }],
    orbChance: 1, artifactChance: 0.5, consumableChance: 0.6,
  },
  {
    id: 'loot_chest', itemChance: 0.9, rarityWeights: { common: 30, uncommon: 45, rare: 20, epic: 4.5, legendary: 0.5 }, gold: [20, 45],
    materials: [{ id: 'mat_eisenschrott', chance: 0.6, count: [2, 5] }, { id: 'mat_heilkraut', chance: 0.5, count: [1, 3] }, { id: 'mat_runenstaub', chance: 0.25, count: [1, 2] }],
    artifactChance: 0.05, consumableChance: 0.2,
  },
  {
    id: 'loot_chest_rich', itemChance: 1, rarityWeights: { uncommon: 30, rare: 45, epic: 20, legendary: 5, mythic: 0.3 }, gold: [50, 100],
    materials: [{ id: 'mat_runenstaub', chance: 0.8, count: [2, 4] }, { id: 'mat_seelenessenz', chance: 0.4, count: [1, 2] }, { id: 'mat_reliktsplitter', chance: 0.25, count: [1, 1] }, { id: 'mat_geisterwasser', chance: 0.2, count: [1, 1] }],
    artifactChance: 0.15, consumableChance: 0.35,
  },
  {
    id: 'loot_prop', itemChance: 0.02, rarityWeights: { common: 80, uncommon: 20 }, gold: [0, 4],
    materials: [{ id: 'mat_eisenschrott', chance: 0.08, count: [1, 1] }, { id: 'mat_heilkraut', chance: 0.08, count: [1, 1] }],
    orbChance: 0.05,
  },
  {
    id: 'loot_secret', itemChance: 1, rarityWeights: { rare: 50, epic: 38, legendary: 12, mythic: 1 }, gold: [70, 140],
    materials: [{ id: 'mat_seelenessenz', chance: 0.8, count: [1, 3] }, { id: 'mat_reliktsplitter', chance: 0.6, count: [1, 2] }, { id: 'mat_geisterwasser', chance: 0.4, count: [1, 2] }],
    artifactChance: 0.3, consumableChance: 0.4,
  },
];

DB.lootTables.addAll(tables);
