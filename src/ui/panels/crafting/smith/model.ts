/** View models of the smith tabs: item upgrade preview, enchantments, weapon mods, salvage. Pure functions. */
import type { Rarity } from '@/shared/ids';
import { RARITIES } from '@/shared/ids';
import { DB } from '@/data/registry';
import type { EnchantDef, ItemInstance, WeaponModDef } from '@/data/types';
import { ECONOMY } from '@/data/content/items/economy';
import type { Profile } from '@/save/schema';
import {
  MAX_UPGRADE,
  buildLoadout,
  canUpgradeItem,
  enchantsFor,
  findItem,
  formatStatValue,
  implicitValue,
  itemBase,
  maxUpgradeLevel,
  salvagePreview,
  statName,
  toCampaignView,
  upgradeCost,
  weaponModSlots,
  weaponModsFor,
} from '@/meta';
import { computeStatSheet } from '@/sim/build/sheet';
import { costAffordable, costRows, type CostRow, type PickerEntry } from '../shared/model';

// ── Upgrade ──────────────────────────────────────────────────────────────────

export interface DeltaLine {
  label: string;
  from: string;
  to: string;
}

export interface UpgradePreview {
  item: ItemInstance;
  level: number;
  /** Highest level the smith can reach right now / overall. */
  cap: number;
  max: number;
  /** Implicit stats before → after the next level. */
  lines: DeltaLine[];
  /** Character sheet changes when the item is worn by the active class. */
  sheet: DeltaLine[];
  cost: CostRow[];
  can: boolean;
  blocked?: string;
  /** 'max' = +10 reached, 'cap' = the smith's current limit reached. */
  limit: 'none' | 'cap' | 'max';
}

const fmtInt = (n: number): string => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** Sheet rows that change when `mutate` is applied to a copy of the active character's equipment. */
export function sheetDelta(profile: Profile, uid: string, mutate: (copy: ItemInstance) => void): DeltaLine[] {
  const loc = findItem(profile, uid);
  if (!loc || loc.where !== 'equipped' || loc.classId !== profile.activeClass || !loc.classId) return [];
  try {
    const campaign = toCampaignView(profile.campaign);
    const before = buildLoadout(profile, loc.classId);
    const after = { ...before, items: before.items.map((it) => (it.uid === uid ? (JSON.parse(JSON.stringify(it)) as ItemInstance) : it)) };
    const copy = after.items.find((it) => it.uid === uid);
    if (!copy) return [];
    mutate(copy);
    const a = computeStatSheet(before, campaign);
    const b = computeStatSheet(after, campaign);
    const rows: [string, number, number][] = [
      ['Angriffskraft', a.attack, b.attack],
      ['Leben', a.stats.maxHp ?? 0, b.stats.maxHp ?? 0],
      ['Rüstung', a.stats.armor ?? 0, b.stats.armor ?? 0],
      ['Effektives Leben', a.ehp, b.ehp],
    ];
    return rows.filter((r) => Math.round(r[1]) !== Math.round(r[2])).map((r) => ({ label: r[0], from: fmtInt(r[1]), to: fmtInt(r[2]) }));
  } catch {
    return []; // the sheet is a bonus; never block the smith because of it
  }
}

export function upgradePreview(profile: Profile, uid: string): UpgradePreview | null {
  const loc = findItem(profile, uid);
  if (!loc || loc.where === 'mailbox' || loc.item.artifact) return null;
  const item = loc.item;
  const cap = maxUpgradeLevel(profile.campaign);
  const limit: UpgradePreview['limit'] = item.upgrade >= MAX_UPGRADE ? 'max' : item.upgrade >= cap ? 'cap' : 'none';
  const next = { ...item, upgrade: item.upgrade + 1 };
  const lines: DeltaLine[] =
    limit === 'max'
      ? []
      : item.implicit.map((m) => ({
          label: statName(m.stat),
          from: formatStatValue(m.stat, m.op, implicitValue(item, m)),
          to: formatStatValue(m.stat, m.op, implicitValue(next, m)),
        }));
  const can = canUpgradeItem(profile, uid);
  const preview: UpgradePreview = {
    item,
    level: item.upgrade,
    cap,
    max: MAX_UPGRADE,
    lines,
    sheet: limit === 'max' ? [] : sheetDelta(profile, uid, (c) => void (c.upgrade += 1)),
    cost: costRows(profile, upgradeCost(item)),
    can: can.ok,
    limit,
  };
  if (!can.ok) preview.blocked = can.error;
  return preview;
}

// ── Enchantments ─────────────────────────────────────────────────────────────

export interface EnchantOption {
  def: EnchantDef;
  /** Smith level reached. */
  available: boolean;
  requiredLevel: number;
  /** The item already carries this enchantment. */
  current: boolean;
  cost: CostRow[];
  affordable: boolean;
}

export function enchantOptions(profile: Profile, item: ItemInstance): EnchantOption[] {
  return enchantsFor(profile, item)
    .map(({ def, available }) => {
      const cost = costRows(profile, def.cost);
      return { def, available, requiredLevel: def.requiresSmithLevel ?? 1, current: item.enchant === def.id, cost, affordable: costAffordable(cost) };
    })
    .sort((a, b) => Number(b.current) - Number(a.current) || a.requiredLevel - b.requiredLevel || a.def.name.localeCompare(b.def.name, 'de'));
}

/** Name of the enchantment an item carries (null = none). */
export function currentEnchant(item: ItemInstance): EnchantDef | null {
  return (item.enchant && DB.enchants.find(item.enchant)) || null;
}

// ── Weapon mods ──────────────────────────────────────────────────────────────

export interface ModOption {
  def: WeaponModDef;
  available: boolean;
  requiredLevel: number;
  applied: boolean;
  cost: CostRow[];
  affordable: boolean;
}

export interface ModModel {
  /** Slots the smith offers right now (0 = feature locked). */
  slots: number;
  applied: WeaponModDef[];
  free: number;
  options: ModOption[];
  removeGold: number;
  canPayRemoval: boolean;
}

export function modModel(profile: Profile, item: ItemInstance): ModModel {
  const slots = weaponModSlots(profile.campaign);
  const ids = item.weaponMods ?? [];
  const applied = ids.map((id) => DB.weaponMods.find(id)).filter((m): m is WeaponModDef => !!m);
  const options = weaponModsFor(profile, item)
    .map(({ def, available }) => {
      const cost = costRows(profile, def.cost);
      return { def, available, requiredLevel: def.requiresSmithLevel ?? 1, applied: ids.includes(def.id), cost, affordable: costAffordable(cost) };
    })
    .sort((a, b) => Number(b.applied) - Number(a.applied) || a.requiredLevel - b.requiredLevel || a.def.name.localeCompare(b.def.name, 'de'));
  return { slots, applied, free: Math.max(0, slots - ids.length), options, removeGold: ECONOMY.weaponModRemoveGold, canPayRemoval: profile.gold >= ECONOMY.weaponModRemoveGold };
}

export function isWeapon(item: ItemInstance): boolean {
  return !item.artifact && !!itemBase(item)?.weaponFamily;
}

// ── Salvage ──────────────────────────────────────────────────────────────────

/** Summed salvage yield of a selection (exact: the meta preview is deterministic). */
export function salvageTotals(profile: Profile, items: readonly ItemInstance[]): { id: string; name: string; icon: string; rarity: Rarity; count: number }[] {
  const total: Record<string, number> = {};
  for (const it of items) {
    const y = salvagePreview(profile, it);
    for (const id of Object.keys(y)) total[id] = (total[id] ?? 0) + (y[id] as number);
  }
  return Object.keys(total)
    .map((id) => {
      const def = DB.materials.find(id);
      return { id, name: def?.name ?? id, icon: def?.icon ?? 'ore', rarity: def?.rarity ?? ('common' as Rarity), count: total[id] as number };
    })
    .sort((a, b) => RARITIES.indexOf(a.rarity) - RARITIES.indexOf(b.rarity) || a.name.localeCompare(b.name, 'de'));
}

/** Uids of all selectable entries up to (and including) a rarity — the "alle bis Selten" quick selection. */
export function selectUpTo(entries: readonly PickerEntry[], rarity: Rarity): string[] {
  const max = RARITIES.indexOf(rarity);
  return entries.filter((e) => !e.disabled && RARITIES.indexOf(e.rarity) <= max).map((e) => e.uid);
}
