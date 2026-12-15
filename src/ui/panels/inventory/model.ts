/**
 * Inventory view models: pure functions from Profile (+ registry) to what the inventory panel shows.
 * No DOM in here — everything is unit-testable with a plain profile.
 */
import type { GameClient } from '@/app/api';
import { ECONOMY } from '@/data/content/items/economy';
import { DB } from '@/data/registry';
import type { ConsumableDef, ItemInstance, MaterialDef } from '@/data/types';
import {
  KIND_NAMES,
  SLOT_NAMES,
  canEquip,
  compareWithEquipped,
  elixirSlots,
  equippedSetCounts,
  filterItems,
  findItem,
  hasFeature,
  FEATURE,
  inventoryCapacity,
  itemIcon,
  itemKind,
  itemName,
  itemPower,
  itemStatsLines,
  materialName,
  salvagePreview,
  sellValue,
  sortItems,
  type ItemComparison,
  type ItemFilter,
  type ItemLine,
  type SortMode,
} from '@/meta';
import type { Profile } from '@/save/schema';
import { RARITIES, RARITY_NAMES, type ClassId, type EquipSlot, type ItemKind, type Rarity } from '@/shared/ids';
import { WEAPON_NAMES } from '../../screens/shared';

export type InventoryTab = 'gear' | 'supplies' | 'mailbox';

export const ITEM_KINDS: readonly ItemKind[] = ['weapon', 'helm', 'armor', 'gloves', 'boots', 'amulet', 'ring', 'artifact'];
export const SORT_MODES: readonly SortMode[] = ['rarity', 'ilvl', 'kind', 'new', 'power'];
export const SORT_LABELS: Record<SortMode, string> = { rarity: 'Seltenheit', ilvl: 'Stufe', kind: 'Art', new: 'Neu', power: 'Stärke' };
export const SORT_HINTS: Record<SortMode, string> = {
  rarity: 'Die seltensten Gegenstände zuerst.',
  ilvl: 'Die höchste Gegenstandsstufe zuerst.',
  kind: 'Nach Ausrüstungsplatz gruppiert.',
  new: 'Neu erhaltene Gegenstände zuerst.',
  power: 'Der höchste Stärkewert zuerst.',
};
/** Glyph shown for an (empty) slot / a kind chip. */
export const KIND_GLYPHS: Record<ItemKind, string> = {
  weapon: 'sword',
  helm: 'helm',
  armor: 'armor',
  gloves: 'gloves',
  boots: 'boots',
  amulet: 'amulet',
  ring: 'ring',
  artifact: 'relic',
};
export const SLOT_KIND: Record<EquipSlot, ItemKind> = {
  weapon: 'weapon',
  helm: 'helm',
  armor: 'armor',
  gloves: 'gloves',
  boots: 'boots',
  amulet: 'amulet',
  ring1: 'ring',
  ring2: 'ring',
  artifact1: 'artifact',
  artifact2: 'artifact',
};
/** Doll layout: left column armour, right column jewellery. */
export const DOLL_SLOTS: readonly EquipSlot[] = ['weapon', 'amulet', 'helm', 'ring1', 'armor', 'ring2', 'gloves', 'artifact1', 'boots', 'artifact2'];

// ── filter state ─────────────────────────────────────────────────────────────

export interface GearFilterState {
  sort: SortMode;
  kinds: ItemKind[];
  rarities: Rarity[];
  /** Only items the active class can equip. */
  usable: boolean;
  sets: boolean;
  onlyNew: boolean;
}

export function defaultFilter(): GearFilterState {
  return { sort: 'rarity', kinds: [], rarities: [], usable: false, sets: false, onlyNew: false };
}

export function activeFilterCount(f: GearFilterState): number {
  return f.kinds.length + f.rarities.length + (f.usable ? 1 : 0) + (f.sets ? 1 : 0) + (f.onlyNew ? 1 : 0);
}

/** Toggle membership (returns a new array, original order of `order` is kept). */
export function toggleIn<T>(list: readonly T[], value: T, order?: readonly T[]): T[] {
  const next = list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
  return order ? order.filter((v) => next.includes(v)) : next;
}

export function toItemFilter(f: GearFilterState, classId: ClassId | null): ItemFilter {
  const out: ItemFilter = {};
  if (f.kinds.length) out.kinds = f.kinds.slice();
  if (f.rarities.length) out.rarities = f.rarities.slice();
  if (f.usable && classId) out.usableBy = classId;
  if (f.sets) out.onlySet = true;
  if (f.onlyNew) out.onlyNew = true;
  return out;
}

/** The stash as shown in the grid: filtered, then sorted (the stored order is never changed by viewing). */
export function visibleItems(profile: Profile, f: GearFilterState, classId: ClassId | null): ItemInstance[] {
  return sortItems(filterItems(profile.inventory, toItemFilter(f, classId)), f.sort);
}

export function capacityInfo(profile: Profile): { used: number; capacity: number; free: number; full: boolean; mailbox: number } {
  const capacity = inventoryCapacity(profile);
  const used = profile.inventory.length;
  return { used, capacity, free: Math.max(0, capacity - used), full: used >= capacity, mailbox: profile.mailbox?.length ?? 0 };
}

// ── gating: when may gear be changed? ────────────────────────────────────────

const OPEN_PHASES: ReadonlySet<string> = new Set(['idle', 'cleared', 'choice']);
export const EQUIP_BLOCKED_TEXT = 'Im Kampf ist die Ausrüstung versiegelt. Wechseln kannst du in der Zuflucht, in der Trainingshalle oder sobald der Raum gesäubert ist.';

/**
 * Null when equipment / potion changes are allowed: no running session, hub, training hall, or an expedition
 * room that is cleared / waiting for the door choice. Otherwise a German hint for the player.
 */
export function equipBlockReason(game: Pick<GameClient, 'run'> | null | undefined): string | null {
  const run = game?.run;
  if (!run) return null;
  if (run.scene === 'hub' || run.scene === 'training') return null;
  if (OPEN_PHASES.has(run.phase)) return null;
  return EQUIP_BLOCKED_TEXT;
}

// ── grid cells ───────────────────────────────────────────────────────────────

export interface CellVm {
  uid: string;
  name: string;
  icon: string;
  rarity: Rarity;
  /** '+3' for smith upgrades, 'St. 2' for artifact levels, '' otherwise. */
  level: string;
  isNew: boolean;
  locked: boolean;
  set: boolean;
  /** The active class cannot equip it. */
  unusable: boolean;
  /** Changes whenever the rendered cell would change. */
  sig: string;
}

export function usableBy(profile: Profile, classId: ClassId | null, item: ItemInstance): boolean {
  if (!classId) return true;
  if (!profile.characters[classId]) return true;
  // unidentified artifacts are refused by canEquip, but that is a state, not a class restriction
  if (item.artifact) return true;
  return canEquip(profile, classId, item).ok;
}

export function cellVm(profile: Profile, classId: ClassId | null, item: ItemInstance): CellVm {
  const level = item.artifact ? ((item.artifactLevel ?? 0) > 0 ? `St. ${item.artifactLevel}` : '') : item.upgrade > 0 ? `+${item.upgrade}` : '';
  const vm = {
    uid: item.uid,
    name: itemName(item),
    icon: itemIcon(item),
    rarity: item.rarity,
    level,
    isNew: !!item.isNew,
    locked: !!item.locked,
    set: !!item.set,
    unusable: !usableBy(profile, classId, item),
    sig: '',
  };
  vm.sig = [vm.icon, vm.rarity, vm.level, vm.isNew ? 'n' : '', vm.locked ? 'l' : '', vm.set ? 's' : '', vm.unusable ? 'u' : '', vm.name].join('|');
  return vm;
}

// ── detail sheet ─────────────────────────────────────────────────────────────

export interface MaterialAmount {
  id: string;
  name: string;
  icon: string;
  rarity: Rarity;
  count: number;
}

export function materialAmounts(materials: Record<string, number>): MaterialAmount[] {
  return Object.keys(materials)
    .filter((id) => (materials[id] ?? 0) > 0)
    .map((id) => {
      const def = DB.materials.find(id);
      return { id, name: def?.name ?? materialName(id), icon: def?.icon ?? 'ore', rarity: def?.rarity ?? 'common', count: materials[id] as number };
    });
}

/** "3 × Eisenschrott, 1 × Runenstaub" */
export function formatMaterials(list: readonly MaterialAmount[]): string {
  return list.map((m) => `${m.count} × ${m.name}`).join(', ');
}

export interface SetPieceVm {
  id: string;
  name: string;
  /** Worn by the active character. */
  equipped: boolean;
  /** In the stash (or worn). */
  owned: boolean;
}
export interface SetVm {
  id: string;
  name: string;
  pieces: SetPieceVm[];
  equippedCount: number;
  ownedCount: number;
  bonuses: { count: number; desc: string; active: boolean }[];
  lore?: string;
}

export function setVm(profile: Profile, classId: ClassId | null, setId: string): SetVm | null {
  const set = DB.sets.find(setId);
  if (!set) return null;
  const character = classId ? profile.characters[classId] : undefined;
  const worn = new Set<string>();
  if (character) for (const slot of Object.keys(character.equipment) as EquipSlot[]) {
    const it = character.equipment[slot];
    if (it?.unique) worn.add(it.unique);
  }
  const stash = new Set<string>();
  for (const it of profile.inventory) if (it.unique) stash.add(it.unique);
  const pieces = set.pieces.map((id) => ({ id, name: DB.uniques.find(id)?.name ?? id, equipped: worn.has(id), owned: worn.has(id) || stash.has(id) }));
  const equippedCount = character ? (equippedSetCounts(character)[set.id] ?? 0) : 0;
  return {
    id: set.id,
    name: set.name,
    pieces,
    equippedCount,
    ownedCount: pieces.filter((p) => p.owned).length,
    bonuses: set.bonuses.map((b) => ({ count: b.count, desc: b.desc, active: equippedCount >= b.count })),
    lore: set.lore,
  };
}

export interface ComparisonVm {
  slot: EquipSlot;
  slotName: string;
  equipped: ItemInstance | null;
  equippedName: string;
  comparison: ItemComparison;
}

export interface DetailVm {
  item: ItemInstance;
  where: 'inventory' | 'equipped' | 'mailbox';
  /** Slot when the item is worn by the active character. */
  slot?: EquipSlot;
  name: string;
  icon: string;
  rarity: Rarity;
  kind: ItemKind;
  /** "Waffe · Zauberstab" */
  kindLabel: string;
  power: number;
  lines: ItemLine[];
  set: SetVm | null;
  /** Null = the active class may equip it, else the reason. */
  equipError: string | null;
  /** Comparison against every slot the item fits (stash / mailbox items only). */
  comparisons: ComparisonVm[];
  /** Slot a plain "equip" would use (first free, else the first). */
  defaultSlot: EquipSlot | null;
  sellGold: number;
  salvage: MaterialAmount[];
  /** False while the smith cannot salvage yet. */
  salvageAvailable: boolean;
}

export function kindLabel(item: ItemInstance): string {
  const kind = itemKind(item);
  const base = DB.itemBases.find(item.base);
  if (kind === 'weapon' && base?.weaponFamily) return `${KIND_NAMES.weapon} · ${WEAPON_NAMES[base.weaponFamily] ?? base.name}`;
  if (item.unique && base) return `${KIND_NAMES[kind]} · ${base.name}`;
  return KIND_NAMES[kind];
}

export function detailVm(profile: Profile, classId: ClassId | null, uid: string): DetailVm | null {
  const loc = findItem(profile, uid);
  if (!loc) return null;
  // items worn by another class are not shown in this panel
  if (loc.where === 'equipped' && loc.classId !== classId) return null;
  const item = loc.item;
  const character = classId ? profile.characters[classId] : undefined;
  const setCounts = character ? equippedSetCounts(character) : undefined;
  const kind = itemKind(item);
  const usable = classId ? canEquip(profile, classId, item) : { ok: false as const, error: 'Wähle zuerst eine Klasse.' };
  const comparisons: ComparisonVm[] =
    classId && character && loc.where !== 'equipped'
      ? compareWithEquipped(profile, classId, item).map((c) => ({ ...c, slotName: SLOT_NAMES[c.slot], equippedName: c.equipped ? itemName(c.equipped) : 'Leerer Platz' }))
      : [];
  const free = comparisons.find((c) => !c.equipped);
  return {
    item,
    where: loc.where,
    slot: loc.where === 'equipped' ? loc.slot : undefined,
    name: itemName(item),
    icon: itemIcon(item),
    rarity: item.rarity,
    kind,
    kindLabel: kindLabel(item),
    power: itemPower(item),
    // set lines are rendered from `set` (with owned pieces), so they are left out of the generic lines
    lines: itemStatsLines(item, setCounts).filter((l) => l.kind !== 'set' && l.kind !== 'setBonus'),
    set: item.set ? setVm(profile, classId, item.set) : null,
    equipError: usable.ok ? null : usable.error,
    comparisons,
    defaultSlot: comparisons.length ? (free ?? (comparisons[0] as ComparisonVm)).slot : null,
    sellGold: sellValue(item),
    salvage: materialAmounts(salvagePreview(profile, item)),
    salvageAvailable: hasFeature(profile.campaign, FEATURE.SMITH_SALVAGE),
  };
}

// ── salvage ──────────────────────────────────────────────────────────────────

const CONFIRM_FROM = RARITIES.indexOf('rare');

/** Rare and better items ask before they are destroyed. */
export function needsConfirm(item: ItemInstance): boolean {
  return RARITIES.indexOf(item.rarity) >= CONFIRM_FROM || item.upgrade > 0 || !!item.enchant || (item.weaponMods?.length ?? 0) > 0;
}

export interface SalvageSummary {
  /** Items that would really be salvaged (in the stash and not locked). */
  uids: string[];
  count: number;
  locked: number;
  materials: MaterialAmount[];
  needsConfirm: boolean;
  /** Best rarity among the items (for the confirm text). */
  bestRarity: Rarity | null;
}

export function salvageSummary(profile: Profile, uids: Iterable<string>): SalvageSummary {
  const total: Record<string, number> = {};
  const out: string[] = [];
  let locked = 0;
  let confirm = false;
  let best = -1;
  const byUid = new Map(profile.inventory.map((it) => [it.uid, it]));
  for (const uid of uids) {
    const item = byUid.get(uid);
    if (!item) continue;
    if (item.locked) {
      locked++;
      continue;
    }
    out.push(uid);
    const y = salvagePreview(profile, item);
    for (const id of Object.keys(y)) total[id] = (total[id] ?? 0) + (y[id] as number);
    if (needsConfirm(item)) confirm = true;
    best = Math.max(best, RARITIES.indexOf(item.rarity));
  }
  return { uids: out, count: out.length, locked, materials: materialAmounts(total), needsConfirm: confirm, bestRarity: best >= 0 ? (RARITIES[best] as Rarity) : null };
}

/** Add every unlocked stash item of one rarity that passes the current view to the selection. */
export function selectRarity(items: readonly ItemInstance[], rarity: Rarity, current: ReadonlySet<string>): Set<string> {
  const next = new Set(current);
  const matching = items.filter((it) => it.rarity === rarity && !it.locked);
  const allSelected = matching.length > 0 && matching.every((it) => next.has(it.uid));
  for (const it of matching) {
    if (allSelected) next.delete(it.uid);
    else next.add(it.uid);
  }
  return next;
}

/** Drop uids that left the stash or became locked. */
export function pruneSelection(profile: Profile, current: ReadonlySet<string>): Set<string> {
  const next = new Set<string>();
  for (const it of profile.inventory) if (current.has(it.uid) && !it.locked) next.add(it.uid);
  return next;
}

export function rarityCounts(items: readonly ItemInstance[]): Record<Rarity, number> {
  const out = { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0, mythic: 0 } as Record<Rarity, number>;
  for (const it of items) if (!it.locked) out[it.rarity]++;
  return out;
}

export function salvageConfirmText(s: SalvageSummary): string {
  const what = s.count === 1 ? 'Der Gegenstand wird' : `${s.count} Gegenstände werden`;
  const best = s.bestRarity && s.count > 1 ? ` (bis ${RARITY_NAMES[s.bestRarity]})` : '';
  return `${what}${best} unwiderruflich zerlegt. Du erhältst: ${formatMaterials(s.materials) || 'nichts'}.`;
}

// ── supplies (consumables + materials) ───────────────────────────────────────

export interface ConsumableVm {
  def: ConsumableDef;
  count: number;
  /** Potion equipped by the active character / elixir queued for the next expedition. */
  active: boolean;
  /** The default potion is never used up. */
  unlimited: boolean;
}
export interface SuppliesVm {
  potions: ConsumableVm[];
  elixirs: ConsumableVm[];
  scrolls: ConsumableVm[];
  materials: { def: MaterialDef; count: number }[];
  potion: string | null;
  elixirSlots: number;
  queued: string[];
}

export function suppliesVm(profile: Profile, classId: ClassId | null): SuppliesVm {
  const defaultPotion: string = ECONOMY.defaultPotion;
  const character = classId ? profile.characters[classId] : undefined;
  const potion = character?.potion ?? null;
  const potions: ConsumableVm[] = [];
  const elixirs: ConsumableVm[] = [];
  const scrolls: ConsumableVm[] = [];
  const rank = (r: Rarity): number => RARITIES.indexOf(r);
  const defs = DB.consumables
    .all()
    .slice()
    .sort((a, b) => rank(a.rarity) - rank(b.rarity) || a.name.localeCompare(b.name, 'de'));
  for (const def of defs) {
    const count = profile.consumables[def.id] ?? 0;
    const queued = profile.activeElixirs.includes(def.id);
    const unlimited = def.kind === 'potion' && def.id === defaultPotion;
    if (count <= 0 && !queued && !unlimited && !(def.kind === 'potion' && def.id === potion)) continue;
    const vm: ConsumableVm = { def, count, active: def.kind === 'potion' ? def.id === potion : queued, unlimited };
    (def.kind === 'potion' ? potions : def.kind === 'elixir' ? elixirs : scrolls).push(vm);
  }
  // the default potion always leads the list
  potions.sort((a, b) => Number(b.unlimited) - Number(a.unlimited));
  const materials = DB.materials
    .all()
    .filter((m) => (profile.materials[m.id] ?? 0) > 0)
    .map((def) => ({ def, count: profile.materials[def.id] as number }))
    .sort((a, b) => Number(!!a.def.region) - Number(!!b.def.region) || rank(a.def.rarity) - rank(b.def.rarity) || a.def.name.localeCompare(b.def.name, 'de'));
  return { potions, elixirs, scrolls, materials, potion, elixirSlots: elixirSlots(profile), queued: profile.activeElixirs.slice() };
}

export const CONSUMABLE_KIND_NAMES: Record<ConsumableDef['kind'], string> = { potion: 'Trank', elixir: 'Elixier', scroll: 'Schriftrolle' };

/** Hub building (name + level) that unlocks a feature key or its ladder — for "how do I get this?" hints. */
export function featureSource(key: string): { building: string; level: number } | null {
  for (const b of DB.hubBuildings.all()) {
    for (const l of b.levels) if (l.unlocks.some((u) => u === key || u.startsWith(key + '.'))) return { building: b.name, level: l.level };
  }
  return null;
}

export function elixirHint(): string {
  const src = featureSource(FEATURE.ALCH_ELIXIRS);
  return src ? `Elixierplätze schaltet das Gebäude „${src.building}“ in der Zuflucht ab Stufe ${src.level} frei.` : 'Elixierplätze werden in der Zuflucht freigeschaltet.';
}
