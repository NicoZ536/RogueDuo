/** Paying for things: gold, soul shards and materials on a profile. */
import { DB } from '../data/registry';
import type { Profile } from '../save/schema';

export interface Cost {
  gold?: number;
  soulShards?: number;
  materials?: Record<string, number>;
}

export function materialName(id: string): string {
  return DB.materials.find(id)?.name ?? id;
}

export function materialCount(profile: Profile, id: string): number {
  return profile.materials[id] ?? 0;
}

/** What is missing to pay `cost`, as German fragments ("120 Gold", "3 × Runenstaub"). Empty = affordable. */
export function missingForCost(profile: Profile, cost: Cost): string[] {
  const missing: string[] = [];
  const gold = cost.gold ?? 0;
  if (profile.gold < gold) missing.push(`${gold - profile.gold} Gold`);
  const shards = cost.soulShards ?? 0;
  if (profile.soulShards < shards) missing.push(`${shards - profile.soulShards} Seelenscherben`);
  if (cost.materials) {
    for (const id of Object.keys(cost.materials)) {
      const need = cost.materials[id] as number;
      const have = materialCount(profile, id);
      if (have < need) missing.push(`${need - have} × ${materialName(id)}`);
    }
  }
  return missing;
}

export function canAfford(profile: Profile, cost: Cost): boolean {
  return missingForCost(profile, cost).length === 0;
}

/** German error sentence when the cost cannot be paid, otherwise null. */
export function costError(profile: Profile, cost: Cost): string | null {
  const missing = missingForCost(profile, cost);
  return missing.length === 0 ? null : `Es fehlen: ${missing.join(', ')}.`;
}

/** Deduct a cost. Call only after canAfford / costError. */
export function payCost(profile: Profile, cost: Cost): void {
  profile.gold -= cost.gold ?? 0;
  profile.soulShards -= cost.soulShards ?? 0;
  if (cost.materials) {
    for (const id of Object.keys(cost.materials)) {
      const left = materialCount(profile, id) - (cost.materials[id] as number);
      if (left > 0) profile.materials[id] = left;
      else delete profile.materials[id];
    }
  }
}

export function addMaterials(profile: Profile, materials: Record<string, number> | undefined): void {
  if (!materials) return;
  for (const id of Object.keys(materials)) {
    const n = materials[id] as number;
    if (n > 0) profile.materials[id] = materialCount(profile, id) + n;
  }
}

export function addConsumables(profile: Profile, consumables: Record<string, number> | undefined): void {
  if (!consumables) return;
  for (const id of Object.keys(consumables)) {
    const n = consumables[id] as number;
    if (n > 0) profile.consumables[id] = (profile.consumables[id] ?? 0) + n;
  }
}

/** German cost summary for buttons: "500 Gold · 60 Seelenscherben · 25 × Eisenschrott". */
export function formatCost(cost: Cost): string {
  const parts: string[] = [];
  if (cost.gold) parts.push(`${cost.gold} Gold`);
  if (cost.soulShards) parts.push(`${cost.soulShards} Seelenscherben`);
  if (cost.materials) for (const id of Object.keys(cost.materials)) parts.push(`${cost.materials[id]} × ${materialName(id)}`);
  return parts.length > 0 ? parts.join(' · ') : 'Kostenlos';
}
