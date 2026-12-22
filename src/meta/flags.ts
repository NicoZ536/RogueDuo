/**
 * Account-wide gameplay flags the meta layer reads from the character tree and the permanent unlock tree
 * (ranks in Profile.characterTalents).
 *
 * Convention (docs/classes/character-trees.md §4): a flag ending in `_+<n>` is a counter — every source adds
 * <n> per rank (`perRank` flags count once per rank, `atRank1` once, `atMax` once when maxed).
 * Flags `cosmetic_<kind>_<name>` unlock the CosmeticDef `cos_<kind>_<name>`.
 */
import { DB } from '../data/registry';
import type { ModBundle, TalentTreeDef } from '../data/types';
import type { Profile } from '../save/schema';

function accountTrees(): TalentTreeDef[] {
  return DB.talentTrees.all().filter((t) => t.pool === 'character' || t.pool === 'permanent');
}

function forEachActiveFlag(profile: Profile, visit: (flag: string, times: number) => void): void {
  const ranks = profile.characterTalents;
  const emit = (bundle: ModBundle | undefined, times: number): void => {
    if (bundle?.flags) for (const f of bundle.flags) visit(f, times);
  };
  for (const tree of accountTrees()) {
    for (const node of tree.nodes) {
      const rank = ranks[node.id] ?? 0;
      if (rank <= 0) continue;
      emit(node.perRank, rank);
      emit(node.atRank1, 1);
      if (rank >= node.maxRank) emit(node.atMax, 1);
    }
  }
}

/** How many sources (× rank) set exactly this flag. */
export function accountFlagCount(profile: Profile, flag: string): number {
  let n = 0;
  forEachActiveFlag(profile, (f, times) => {
    if (f === flag) n += times;
  });
  return n;
}

/**
 * Sum of a counter-flag family: accountFlagBonus(p, 'inventory_capacity') adds <n> × count for every active
 * flag named `inventory_capacity_+<n>`.
 */
export function accountFlagBonus(profile: Profile, family: string): number {
  const prefix = family + '_+';
  let total = 0;
  forEachActiveFlag(profile, (f, times) => {
    if (!f.startsWith(prefix)) return;
    const n = Number(f.slice(prefix.length));
    if (Number.isFinite(n)) total += n * times;
  });
  return total;
}

/** CosmeticDef id a `cosmetic_<kind>_<name>` flag unlocks (null: another flag, or no such cosmetic). */
export function cosmeticOfFlag(flag: string): string | null {
  if (!flag.startsWith('cosmetic_')) return null;
  const id = 'cos_' + flag.slice('cosmetic_'.length);
  return DB.cosmetics.has(id) ? id : null;
}

/**
 * Add the cosmetics unlocked by `cosmetic_<kind>_<name>` flags to the owned list. Runs after every purchase in the
 * account trees and on load (validateTalents). Returns the new ids.
 */
export function syncCosmeticFlags(profile: Profile): string[] {
  const added: string[] = [];
  forEachActiveFlag(profile, (f) => {
    const id = cosmeticOfFlag(f);
    if (id === null || profile.cosmetics.owned.includes(id)) return;
    profile.cosmetics.owned.push(id);
    added.push(id);
  });
  return added;
}

/** Shared stash size: the stored base capacity plus permanent unlocks (`inventory_capacity_+<n>`). */
export function inventoryCapacity(profile: Profile): number {
  return profile.inventoryCapacity + accountFlagBonus(profile, 'inventory_capacity');
}

/** Multiplier for run shards that become permanent at the end of an expedition (`shard_conversion_+<pct>`). */
export function shardConversionFactor(profile: Profile): number {
  return 1 + accountFlagBonus(profile, 'shard_conversion') / 100;
}
