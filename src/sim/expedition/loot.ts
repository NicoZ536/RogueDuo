/**
 * Loot flow of expeditions: LootTableDef → pickups in the world.
 *
 *  - gold, run shards, materials, consumables and orbs are shared (granted to both on pickup)
 *  - equipment is rolled once per player for that player's class through the injected LootService and dropped
 *    as ONE shared pickup; whoever collects it, each player gets their own item (Pickup.perPlayer)
 *  - tables are looked up by the convention ids of docs/CONTENT_IDS.md; a missing table falls back to a
 *    built-in default and is reported once in `lootWarnings`
 */
import { DB } from '../../data/registry';
import type { ConsumableDef, DifficultyDef, ItemInstance, LootTableDef, RewardDef } from '../../data/types';
import { RARITIES, type ItemKind, type Rarity, type RegionId } from '../../shared/ids';
import type { Rng } from '../../shared/rng';
import { PickupKind, type LootRollOptions } from '../api';
import type { Actor } from '../core/entities';
import { S } from '../core/stats';
import type { World } from '../core/world';
import { dropPickup, grantItem } from '../interact';
import { lootQualityOf } from '../rewards';
import type { ExpeditionScene } from './scene';

/** Built-in fallbacks for the convention table ids. */
const DEFAULTS: Record<string, LootTableDef> = {};
function def(id: string, itemChance: number, rarityWeights: Partial<Record<Rarity, number>>, gold: [number, number], orbChance: number, extra: Partial<LootTableDef> = {}): void {
  DEFAULTS[id] = { id, itemChance, rarityWeights, gold, orbChance, ...extra };
}
const TRASH = { common: 60, uncommon: 30, rare: 9, epic: 1 };
def('loot_default', 0.06, TRASH, [1, 5], 0.06);
def('loot_elite', 0.6, { uncommon: 50, rare: 38, epic: 10, legendary: 2 }, [18, 35], 0.6, { consumableChance: 0.08 });
def('loot_miniboss', 1, { rare: 60, epic: 32, legendary: 8 }, [60, 110], 1, { artifactChance: 0.2, consumableChance: 0.3 });
def('loot_boss', 1, { rare: 35, epic: 45, legendary: 18, mythic: 2 }, [150, 260], 1, { artifactChance: 0.5, consumableChance: 0.6 });
def('loot_chest', 0.9, { common: 30, uncommon: 45, rare: 20, epic: 5 }, [20, 45], 0, { consumableChance: 0.2 });
def('loot_chest_rich', 1, { uncommon: 30, rare: 45, epic: 20, legendary: 5 }, [50, 100], 0, { artifactChance: 0.15, consumableChance: 0.35 });
def('loot_prop', 0.02, { common: 80, uncommon: 20 }, [0, 4], 0.05);
def('loot_secret', 1, { rare: 50, epic: 38, legendary: 12 }, [70, 140], 0, { artifactChance: 0.3, consumableChance: 0.4 });

/** Missing table ids encountered so far (reported in the expedition's warnings). */
export const lootWarnings = new Set<string>();

export function lootTable(id: string): LootTableDef {
  const t = DB.lootTables.find(id);
  if (t) return t;
  if (!lootWarnings.has(id)) lootWarnings.add(id);
  return DEFAULTS[id] ?? DEFAULTS.loot_default;
}

/** Loot table id of an enemy: explicit `loot`, else by rank / category. */
export function enemyLootTable(a: Actor): string {
  const d = a.enemyDef;
  if (!d) return 'loot_default';
  if (a.boss) return d.loot ?? 'loot_boss';
  if (a.miniboss) return d.loot ?? 'loot_miniboss';
  if (a.elite) return 'loot_elite';
  return d.loot ?? `loot_${d.category}`;
}

/** What a fallen enemy of the room leaves behind. */
export function dropSpoils(s: ExpeditionScene, a: Actor): void {
  const rng = s.w.rng.loot;
  let shards = 0;
  if (a.boss) shards = 60;
  else if (a.miniboss) shards = 35;
  else if (a.elite) shards = rng.int(6, 10);
  else if (rng.next() < 0.14) shards = rng.int(1, 3);
  s.dropLoot(enemyLootTable(a), a.x, a.y, { shards, items: a.boss ? 2 : a.miniboss ? 1 : 0, minRarity: a.boss ? 'rare' : undefined, boss: a.boss || a.miniboss ? a.enemyDef?.id : undefined });
}

export interface LootCtx {
  /** Item level / gold scaling level. */
  level: number;
  /** Extra multiplier on gold and shard amounts (reward multiplier of the run). */
  rewardMul: number;
  /** Loot quality the modifiers add to the difficulty's (Σ risk, 0.2 = +20 %). */
  quality: number;
  /** Lowest rarity for item drops (bosses, rich chests). */
  minRarity?: Rarity;
  /** Guaranteed number of item drops (chests / bosses), on top of the chance roll. */
  items?: number;
  boss?: string;
  /** Suppress health orbs (modifier 'Dürre'). */
  noHealthOrbs?: boolean;
  /** Run shards dropped on top (0 = none). */
  shards?: number;
  kind?: ItemKind;
}

function teamStat(w: World, stat: number): number {
  let v = 0;
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (p && p.actor.stats[stat] > v) v = p.actor.stats[stat];
  }
  return v;
}

const DIFF_CACHE: { id: string; def: DifficultyDef | null; order: number; gold: number } = { id: '', def: null, order: 0, gold: 1 };
function difficulty(w: World): typeof DIFF_CACHE {
  if (DIFF_CACHE.id !== w.difficultyId) {
    const d = DB.difficulties.find(w.difficultyId);
    DIFF_CACHE.id = w.difficultyId;
    DIFF_CACHE.def = d ?? null;
    DIFF_CACHE.order = d ? d.order : 0;
    DIFF_CACHE.gold = d ? d.goldMul : 1;
  }
  return DIFF_CACHE;
}

/** Roll one item per present player (each for their own class). Returns [p0, p1] with null for absent players. */
export function rollItemsPerPlayer(w: World, table: LootTableDef, ctx: LootCtx, weights?: Partial<Record<Rarity, number>>): (ItemInstance | null)[] {
  const out: (ItemInstance | null)[] = [null, null];
  const diff = difficulty(w);
  for (let i = 0; i < 2; i++) {
    const p = w.players[i];
    if (!p) continue;
    const opts: LootRollOptions = {
      classId: p.loadout.classId,
      ilvl: Math.max(1, Math.round(ctx.level)),
      rarityWeights: weights ?? table.rarityWeights,
      magicFind: p.actor.stats[S.magicFind],
      lootQuality: lootQualityOf(diff.def, ctx.quality),
      minRarity: ctx.minRarity,
      kind: ctx.kind,
      region: w.run.expedition ? w.run.expedition.setup.regionId : undefined,
      boss: ctx.boss,
      difficulty: diff.order,
      ngPlus: w.ngPlus,
    };
    out[i] = w.loot.rollItem(w.rng.loot, opts);
  }
  return out;
}

function bestRarity(items: (ItemInstance | null)[]): number {
  let best = 0;
  for (const it of items) if (it) best = Math.max(best, RARITIES.indexOf(it.rarity));
  return best;
}

/** Drop one shared equipment pickup carrying an item for each player. */
export function dropSharedItem(w: World, items: (ItemInstance | null)[], x: number, y: number): void {
  if (!items[0] && !items[1]) return;
  const pk = dropPickup(w, PickupKind.Item, 1, x, y, -1, items[0] ?? items[1]);
  pk.perPlayer = items;
  pk.extra = bestRarity(items);
  pk.life = 600; // equipment never expires within a room visit
}

/** A region finds what belongs to it this many times as often. */
export const REGIONAL_CONSUMABLE_WEIGHT = 4;

function consumableWeight(c: ConsumableDef, level: number, region: RegionId | undefined): number {
  const d = c.drop;
  if (!d || level < d.minLevel) return 0;
  return region && d.regions && d.regions.includes(region) ? d.weight * REGIONAL_CONSUMABLE_WEIGHT : d.weight;
}

/** A potion, elixir or scroll that can be found at this level (ConsumableDef.drop); null when there is none. */
export function rollConsumable(rng: Rng, level: number, region?: RegionId): ConsumableDef | null {
  const all = DB.consumables.all();
  let total = 0;
  for (let i = 0; i < all.length; i++) total += consumableWeight(all[i], level, region);
  let x = rng.next() * total;
  let last: ConsumableDef | null = null;
  for (let i = 0; i < all.length; i++) {
    const weight = consumableWeight(all[i], level, region);
    if (weight <= 0) continue;
    last = all[i];
    x -= weight;
    if (x < 0) break;
  }
  return last;
}

/** Roll a loot table at a position. */
export function dropLoot(w: World, tableId: string, x: number, y: number, ctx: LootCtx): void {
  const t = lootTable(tableId);
  const rng = w.rng.loot;
  const diff = difficulty(w);
  // gold: table range is for level 1
  const goldBase = rng.range(t.gold[0], t.gold[1]) * (1 + 0.12 * (Math.max(1, ctx.level) - 1)) * diff.gold * ctx.rewardMul;
  const gold = Math.round(goldBase);
  if (gold > 0) {
    // big sums burst into a few coins
    const piles = gold > 60 ? 3 : gold > 20 ? 2 : 1;
    for (let i = 0; i < piles; i++) dropPickup(w, PickupKind.Gold, Math.max(1, Math.round(gold / piles)), x, y);
  }
  if (ctx.shards && ctx.shards > 0) dropPickup(w, PickupKind.Shards, Math.round(ctx.shards), x, y);
  if (t.orbChance) {
    if (!ctx.noHealthOrbs && rng.next() < t.orbChance) dropPickup(w, PickupKind.HealthOrb, 0, x, y);
    if (rng.next() < t.orbChance * 0.5) dropPickup(w, PickupKind.SoulOrb, 0, x, y);
  }
  if (t.materials) {
    for (const m of t.materials) {
      if (rng.next() >= m.chance) continue;
      dropPickup(w, PickupKind.Material, rng.int(m.count[0], m.count[1]), x, y, -1, null, m.id);
    }
  }
  // regional materials: bosses and wardens always, elites and chests often, others rarely
  const region = w.run.expedition ? DB.regions.find(w.run.expedition.setup.regionId) : undefined;
  if (region && region.materials.length > 0) {
    const chance = tableId === 'loot_boss' || tableId === 'loot_miniboss' ? 1 : tableId === 'loot_elite' || tableId.startsWith('loot_chest') || tableId === 'loot_secret' ? 0.5 : tableId === 'loot_prop' ? 0.02 : 0.06;
    if (rng.next() < chance) {
      const rare = region.materials.length > 1 && rng.next() < 0.3;
      dropPickup(w, PickupKind.Material, tableId === 'loot_boss' ? rng.int(2, 4) : rng.int(1, 2), x, y, -1, null, region.materials[rare ? 1 : 0]);
    }
  }
  if (t.consumableChance && rng.next() < t.consumableChance) {
    const found = rollConsumable(rng, ctx.level, region?.id);
    if (found) dropPickup(w, PickupKind.Consumable, 1, x, y, -1, null, found.id);
  }
  let items = ctx.items ?? 0;
  if (items === 0 && rng.next() < t.itemChance * (1 + teamStat(w, S.magicFind) * 0.5)) items = 1;
  for (let i = 0; i < items; i++) dropSharedItem(w, rollItemsPerPlayer(w, t, ctx), x, y);
  if (t.artifactChance && rng.next() < t.artifactChance) {
    // artifacts know no loot quality of their own: it goes into the magic find, (1 + mf) × quality − 1
    const quality = lootQualityOf(diff.def, ctx.quality);
    const out: (ItemInstance | null)[] = [null, null];
    for (let i = 0; i < 2; i++) {
      const p = w.players[i];
      if (!p) continue;
      out[i] = w.loot.rollArtifact(w.rng.loot, { rarityWeights: t.rarityWeights, magicFind: (1 + p.actor.stats[S.magicFind]) * quality - 1, region: region?.id, ilvl: Math.max(1, Math.round(ctx.level)) });
    }
    dropSharedItem(w, out, x, y);
  }
}

/**
 * Grant a RewardDef from an event / dialog choice: gold, xp, materials, consumables and meta rewards are passed
 * on in one grant (applied by the meta layer on both devices); run shards go into the run purse; item specs are
 * rolled here per player so that the simulation stays the single source of items.
 */
export function grantReward(w: World, reward: RewardDef, source: 'event' | 'quest' | 'chest', level: number, decision?: string): void {
  const ex = w.run.expedition;
  const rest: RewardDef = { ...reward };
  if (reward.soulShards && ex) {
    ex.shards += reward.soulShards;
    w.touchRun();
    delete rest.soulShards;
  }
  if (reward.items) {
    delete rest.items;
    const table = lootTable('loot_chest');
    for (const spec of reward.items) {
      for (let i = 0; i < 2; i++) {
        const p = w.players[i];
        if (!p) continue;
        let item: ItemInstance;
        if (spec.artifact || spec.kind === 'artifact') {
          item = w.loot.rollArtifact(w.rng.loot, { rarityWeights: { [spec.rarity]: 1 }, magicFind: 0, ilvl: Math.max(1, Math.round(level)), id: spec.artifact, region: ex?.setup.regionId });
        } else {
          item = w.loot.rollItem(w.rng.loot, {
            classId: p.loadout.classId,
            ilvl: Math.max(1, Math.round(level)),
            rarityWeights: { [spec.rarity]: 1 },
            magicFind: 0,
            lootQuality: 0,
            kind: spec.kind,
            minRarity: spec.rarity,
            unique: spec.unique,
            region: ex?.setup.regionId,
            difficulty: difficulty(w).order,
            ngPlus: w.ngPlus,
          });
        }
        void table;
        grantItem(w, i, item, source);
      }
    }
  }
  if (rest.gold) w.counters.gold += rest.gold;
  if (rest.xp) w.counters.xp += 0; // xp from rewards is granted directly, not through the end-of-run total
  if (rest.materials) for (const k of Object.keys(rest.materials)) w.counters.materials[k] = (w.counters.materials[k] ?? 0) + rest.materials[k];
  let any = false;
  for (const k of Object.keys(rest)) if ((rest as Record<string, unknown>)[k] !== undefined) any = true;
  // a decision is noted by the profiles even when its reward consists of items alone
  if (any || decision) w.emit({ t: 'grant', gid: w.nextGrantId(), player: -1, reward: rest, source, ...(decision ? { decision } : null) });
}
