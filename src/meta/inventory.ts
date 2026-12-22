/**
 * Inventory and equipment operations on a Profile. All functions mutate the profile in place and return a
 * Result with a German error text when refused.
 *
 * Overflow rule: an item is never dropped silently. When the shared stash is full, new items go to
 * `profile.mailbox` (unbounded) and can be claimed with claimMailbox() as soon as there is space.
 * Capacity = Profile.inventoryCapacity + permanent unlocks (flags.inventoryCapacity).
 */
import { EQUIP_SLOTS, RARITIES } from '../shared/ids';
import type { ClassId, EquipSlot, ItemKind, Rarity } from '../shared/ids';
import { DB } from '../data/registry';
import type { ItemInstance, StatId, StatOp } from '../data/types';
import { ECONOMY } from '../data/content/items/economy';
import { FEATURE } from '../data/content/hub/config';
import type { CharacterSave, Profile } from '../save/schema';
import { recordItem } from './collection';
import { addMaterials } from './costs';
import { hasFeature } from './features';
import { inventoryCapacity } from './flags';
import { itemBase, itemKind, itemName, itemPower, itemStatTotals, salvageYield, sellValue } from './items';
import { classWeaponFamilies } from './loot';
import { fail, ok } from './result';
import type { Result } from './result';
import { formatStatMod, higherIsBetter } from './stat_text';

const KIND_SLOTS: Record<ItemKind, EquipSlot[]> = {
  weapon: ['weapon'],
  helm: ['helm'],
  armor: ['armor'],
  gloves: ['gloves'],
  boots: ['boots'],
  amulet: ['amulet'],
  ring: ['ring1', 'ring2'],
  artifact: ['artifact1', 'artifact2'],
};
const KIND_ORDER: ItemKind[] = ['weapon', 'helm', 'armor', 'gloves', 'boots', 'amulet', 'ring', 'artifact'];

export const SLOT_NAMES: Record<EquipSlot, string> = {
  weapon: 'Waffe',
  helm: 'Helm',
  armor: 'Rüstung',
  gloves: 'Handschuhe',
  boots: 'Stiefel',
  amulet: 'Amulett',
  ring1: 'Ring 1',
  ring2: 'Ring 2',
  artifact1: 'Artefakt 1',
  artifact2: 'Artefakt 2',
};
export const KIND_NAMES: Record<ItemKind, string> = {
  weapon: 'Waffe',
  helm: 'Helm',
  armor: 'Rüstung',
  gloves: 'Handschuhe',
  boots: 'Stiefel',
  amulet: 'Amulett',
  ring: 'Ring',
  artifact: 'Artefakt',
};

export function slotsForKind(kind: ItemKind): readonly EquipSlot[] {
  return KIND_SLOTS[kind];
}

export function equippedItems(character: CharacterSave): ItemInstance[] {
  const out: ItemInstance[] = [];
  for (const slot of EQUIP_SLOTS) {
    const it = character.equipment[slot];
    if (it) out.push(it);
  }
  return out;
}

/** Set id -> number of equipped pieces (for set bonus display). */
export function equippedSetCounts(character: CharacterSave): Record<string, number> {
  const out: Record<string, number> = {};
  const seen = new Set<string>();
  for (const it of equippedItems(character)) {
    if (!it.set) continue;
    // two copies of the same unique count once
    const key = it.set + '|' + (it.unique ?? it.uid);
    if (seen.has(key)) continue;
    seen.add(key);
    out[it.set] = (out[it.set] ?? 0) + 1;
  }
  return out;
}

export interface ItemLocation {
  item: ItemInstance;
  where: 'inventory' | 'mailbox' | 'equipped';
  index?: number;
  classId?: ClassId;
  slot?: EquipSlot;
}

export function findItem(profile: Profile, uid: string): ItemLocation | null {
  const i = profile.inventory.findIndex((it) => it.uid === uid);
  if (i >= 0) return { item: profile.inventory[i] as ItemInstance, where: 'inventory', index: i };
  for (const classId of Object.keys(profile.characters) as ClassId[]) {
    const ch = profile.characters[classId];
    if (!ch) continue;
    for (const slot of EQUIP_SLOTS) {
      const it = ch.equipment[slot];
      if (it && it.uid === uid) return { item: it, where: 'equipped', classId, slot };
    }
  }
  const m = profile.mailbox?.findIndex((it) => it.uid === uid) ?? -1;
  if (m >= 0) return { item: (profile.mailbox as ItemInstance[])[m] as ItemInstance, where: 'mailbox', index: m };
  return null;
}

export function inventorySpace(profile: Profile): number {
  return Math.max(0, inventoryCapacity(profile) - profile.inventory.length);
}

function uidTaken(profile: Profile, uid: string): boolean {
  return findItem(profile, uid) !== null;
}

/**
 * Add an item to the stash; when full it goes to the mailbox. A colliding uid gets a numeric suffix. Every item a
 * player receives comes through here, so this is where the collection learns about it.
 */
export function addItem(profile: Profile, item: ItemInstance): 'inventory' | 'mailbox' {
  if (uidTaken(profile, item.uid)) {
    let n = 2;
    while (uidTaken(profile, `${item.uid}-${n}`)) n++;
    item.uid = `${item.uid}-${n}`;
  }
  recordItem(profile, item);
  if (profile.inventory.length < inventoryCapacity(profile)) {
    profile.inventory.push(item);
    return 'inventory';
  }
  if (!profile.mailbox) profile.mailbox = [];
  profile.mailbox.push(item);
  return 'mailbox';
}

export function addItems(profile: Profile, items: readonly ItemInstance[]): { stored: ItemInstance[]; overflow: ItemInstance[] } {
  const stored: ItemInstance[] = [];
  const overflow: ItemInstance[] = [];
  for (const it of items) (addItem(profile, it) === 'inventory' ? stored : overflow).push(it);
  return { stored, overflow };
}

/** Move items from the mailbox into free inventory slots. Returns how many were moved. */
export function claimMailbox(profile: Profile, max = Infinity): number {
  if (!profile.mailbox) return 0;
  let moved = 0;
  const capacity = inventoryCapacity(profile);
  while (profile.mailbox.length > 0 && moved < max && profile.inventory.length < capacity) {
    profile.inventory.push(profile.mailbox.shift() as ItemInstance);
    moved++;
  }
  return moved;
}

// ── Equip ────────────────────────────────────────────────────────────────────

/** Class / state restrictions (not slot logic). */
export function canEquip(profile: Profile, classId: ClassId, item: ItemInstance): Result {
  if (!profile.characters[classId]) return fail('Für diese Klasse gibt es noch keinen Charakter.');
  if (item.artifact) {
    if (item.identified === false) return fail('Das Artefakt muss zuerst identifiziert werden.');
    return ok();
  }
  const base = itemBase(item);
  if (!base) return fail('Unbekannter Gegenstand.');
  const className = DB.classes.find(classId)?.name ?? 'Diese Klasse';
  if (base.classes && !base.classes.includes(classId)) return fail(`${className} kann diesen Gegenstand nicht tragen.`);
  if (base.weaponFamily && !classWeaponFamilies(classId).includes(base.weaponFamily)) return fail(`${className} kann diese Waffenart nicht führen.`);
  const unique = item.unique ? DB.uniques.find(item.unique) : undefined;
  if (unique?.classes && !unique.classes.includes(classId)) return fail(`${className} kann diesen Gegenstand nicht tragen.`);
  return ok();
}

/**
 * Equip an inventory item. Rings and artifacts go to the given slot, else the first free slot, else slot 1.
 * The previously equipped item returns to the inventory position of the new one.
 */
export function equip(profile: Profile, classId: ClassId, uid: string, slot?: EquipSlot): Result<{ slot: EquipSlot; replaced: ItemInstance | null }> {
  const index = profile.inventory.findIndex((it) => it.uid === uid);
  if (index < 0) return fail('Der Gegenstand liegt nicht im Inventar.');
  const item = profile.inventory[index] as ItemInstance;
  const allowed = canEquip(profile, classId, item);
  if (!allowed.ok) return allowed;
  const character = profile.characters[classId] as CharacterSave;
  const slots = KIND_SLOTS[itemKind(item)];
  let target: EquipSlot;
  if (slot) {
    if (!slots.includes(slot)) return fail(`Dieser Gegenstand passt nicht in den Platz „${SLOT_NAMES[slot]}“.`);
    target = slot;
  } else {
    target = slots.find((s) => !character.equipment[s]) ?? (slots[0] as EquipSlot);
  }
  for (const other of slots) {
    if (other === target) continue;
    const o = character.equipment[other];
    if (!o) continue;
    if (item.artifact && o.artifact === item.artifact) return fail('Dasselbe Artefakt kann nicht zweimal getragen werden.');
    if (item.unique && o.unique === item.unique) return fail('Dieser einzigartige Gegenstand kann nur einmal getragen werden.');
  }
  const replaced = character.equipment[target] ?? null;
  character.equipment[target] = item;
  item.isNew = false;
  if (replaced) profile.inventory[index] = replaced;
  else profile.inventory.splice(index, 1);
  return ok({ slot: target, replaced });
}

export function unequip(profile: Profile, classId: ClassId, slot: EquipSlot): Result<{ item: ItemInstance }> {
  const character = profile.characters[classId];
  if (!character) return fail('Für diese Klasse gibt es noch keinen Charakter.');
  const item = character.equipment[slot];
  if (!item) return fail('In diesem Platz ist nichts ausgerüstet.');
  if (inventorySpace(profile) < 1) return fail('Das Inventar ist voll.');
  delete character.equipment[slot];
  profile.inventory.push(item);
  return ok({ item });
}

/** Swap the contents of two compatible slots (ring1 <-> ring2, artifact1 <-> artifact2). */
export function swapSlots(profile: Profile, classId: ClassId, a: EquipSlot, b: EquipSlot): Result {
  const character = profile.characters[classId];
  if (!character) return fail('Für diese Klasse gibt es noch keinen Charakter.');
  const compatible = Object.values(KIND_SLOTS).some((slots) => slots.includes(a) && slots.includes(b));
  if (a === b || !compatible) return fail('Diese Plätze lassen sich nicht tauschen.');
  const ia = character.equipment[a];
  const ib = character.equipment[b];
  if (ib) character.equipment[a] = ib;
  else delete character.equipment[a];
  if (ia) character.equipment[b] = ia;
  else delete character.equipment[b];
  return ok();
}

export function setLocked(profile: Profile, uid: string, locked: boolean): Result {
  const loc = findItem(profile, uid);
  if (!loc) return fail('Gegenstand nicht gefunden.');
  if (locked) loc.item.locked = true;
  else delete loc.item.locked;
  return ok();
}

/** Clear the "new" marker of one item or of the whole inventory. */
export function markSeen(profile: Profile, uid?: string): void {
  if (uid) {
    const loc = findItem(profile, uid);
    if (loc) loc.item.isNew = false;
    return;
  }
  for (const it of profile.inventory) it.isNew = false;
}

// ── Sort / filter ────────────────────────────────────────────────────────────

export type SortMode = 'rarity' | 'ilvl' | 'kind' | 'new' | 'power';

function rarityRank(r: Rarity): number {
  return RARITIES.indexOf(r);
}

/** Sorted copy. Ties fall back to rarity, item level and name so the order is stable and deterministic. */
export function sortItems(items: readonly ItemInstance[], mode: SortMode): ItemInstance[] {
  const fallback = (a: ItemInstance, b: ItemInstance): number =>
    rarityRank(b.rarity) - rarityRank(a.rarity) || b.ilvl - a.ilvl || itemName(a).localeCompare(itemName(b), 'de') || (a.uid < b.uid ? -1 : a.uid > b.uid ? 1 : 0);
  const primary: Record<SortMode, (a: ItemInstance, b: ItemInstance) => number> = {
    rarity: () => 0,
    ilvl: (a, b) => b.ilvl - a.ilvl,
    kind: (a, b) => KIND_ORDER.indexOf(itemKind(a)) - KIND_ORDER.indexOf(itemKind(b)),
    new: (a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0),
    power: (a, b) => itemPower(b) - itemPower(a),
  };
  const cmp = primary[mode];
  return items.slice().sort((a, b) => cmp(a, b) || fallback(a, b));
}

export function sortInventory(profile: Profile, mode: SortMode): void {
  profile.inventory = sortItems(profile.inventory, mode);
}

export interface ItemFilter {
  kinds?: ItemKind[];
  /** Exact rarities … */
  rarities?: Rarity[];
  /** … or a lower bound. */
  minRarity?: Rarity;
  /** Only items this class can equip. */
  usableBy?: ClassId;
  onlyNew?: boolean;
  locked?: boolean;
  /** Only set pieces / uniques. */
  onlySet?: boolean;
  onlyUnique?: boolean;
  /** Case-insensitive name search. */
  text?: string;
}

function usableByClass(item: ItemInstance, classId: ClassId): boolean {
  if (item.artifact) return true;
  const base = itemBase(item);
  if (!base) return false;
  if (base.classes && !base.classes.includes(classId)) return false;
  if (base.weaponFamily && !classWeaponFamilies(classId).includes(base.weaponFamily)) return false;
  const unique = item.unique ? DB.uniques.find(item.unique) : undefined;
  return !(unique?.classes && !unique.classes.includes(classId));
}

export function filterItems(items: readonly ItemInstance[], f: ItemFilter): ItemInstance[] {
  const text = f.text?.trim().toLocaleLowerCase('de');
  return items.filter((it) => {
    if (f.kinds && !f.kinds.includes(itemKind(it))) return false;
    if (f.rarities && !f.rarities.includes(it.rarity)) return false;
    if (f.minRarity && rarityRank(it.rarity) < rarityRank(f.minRarity)) return false;
    if (f.usableBy && !usableByClass(it, f.usableBy)) return false;
    if (f.onlyNew && !it.isNew) return false;
    if (f.locked !== undefined && !!it.locked !== f.locked) return false;
    if (f.onlySet && !it.set) return false;
    if (f.onlyUnique && !it.unique) return false;
    if (text && !itemName(it).toLocaleLowerCase('de').includes(text)) return false;
    return true;
  });
}

// ── Compare ──────────────────────────────────────────────────────────────────

export interface CompareLine {
  stat: StatId;
  op: StatOp;
  /** Value on the candidate item / on the reference item (0 when absent). */
  a: number;
  b: number;
  delta: number;
  /** Formatted delta, e.g. "+12 Waffenschaden" or "−3 % Lauftempo". */
  text: string;
  /** True when the change is good for the player. */
  better: boolean;
}
export interface ItemComparison {
  lines: CompareLine[];
  /** itemPower(a) − itemPower(b). */
  powerDelta: number;
  /** Non-numeric properties gained / lost when switching from b to a (power, set, enchant, weapon mods). */
  gains: string[];
  losses: string[];
}

function specials(item: ItemInstance | null): Map<string, string> {
  const out = new Map<string, string>();
  if (!item) return out;
  if (item.power) out.set('p:' + item.power, `Kraft: ${DB.legendaryPowers.find(item.power)?.name ?? item.power}`);
  if (item.set) out.set('s:' + item.set, `Set: ${DB.sets.find(item.set)?.name ?? item.set}`);
  if (item.enchant) out.set('e:' + item.enchant, `Verzauberung: ${DB.enchants.find(item.enchant)?.name ?? item.enchant}`);
  if (item.weaponMods) for (const m of item.weaponMods) out.set('m:' + m, `Waffenmod: ${DB.weaponMods.find(m)?.name ?? m}`);
  if (item.artifact && item.identified !== false) out.set('a:' + item.artifact, `Artefakt: ${DB.artifacts.find(item.artifact)?.name ?? item.artifact}`);
  return out;
}

/** Stat differences when using `a` instead of `b` (b = null: compare against an empty slot). */
export function compareItems(a: ItemInstance, b: ItemInstance | null): ItemComparison {
  const ta = itemStatTotals(a);
  const tb = b ? itemStatTotals(b) : new Map<string, { stat: StatId; op: StatOp; value: number }>();
  const lines: CompareLine[] = [];
  const keys = new Set<string>([...ta.keys(), ...tb.keys()]);
  for (const key of keys) {
    const ea = ta.get(key);
    const eb = tb.get(key);
    const ref = (ea ?? eb) as { stat: StatId; op: StatOp; value: number };
    const va = ea?.value ?? 0;
    const vb = eb?.value ?? 0;
    const delta = Math.round((va - vb) * 10000) / 10000;
    if (delta === 0) continue;
    lines.push({
      stat: ref.stat,
      op: ref.op,
      a: va,
      b: vb,
      delta,
      text: formatStatMod({ stat: ref.stat, op: ref.op, value: delta }),
      better: higherIsBetter(ref.stat) ? delta > 0 : delta < 0,
    });
  }
  lines.sort((x, y) => Number(y.better) - Number(x.better));
  const sa = specials(a);
  const sb = specials(b);
  const gains: string[] = [];
  const losses: string[] = [];
  for (const [k, v] of sa) if (!sb.has(k)) gains.push(v);
  for (const [k, v] of sb) if (!sa.has(k)) losses.push(v);
  return { lines, powerDelta: itemPower(a) - (b ? itemPower(b) : 0), gains, losses };
}

/** Compare an item with what the character wears in every slot it fits (two entries for rings / artifacts). */
export function compareWithEquipped(profile: Profile, classId: ClassId, item: ItemInstance): { slot: EquipSlot; equipped: ItemInstance | null; comparison: ItemComparison }[] {
  const character = profile.characters[classId];
  const out: { slot: EquipSlot; equipped: ItemInstance | null; comparison: ItemComparison }[] = [];
  for (const slot of KIND_SLOTS[itemKind(item)]) {
    const equipped = character?.equipment[slot] ?? null;
    out.push({ slot, equipped, comparison: compareItems(item, equipped) });
  }
  return out;
}

// ── Salvage / sell ───────────────────────────────────────────────────────────

function removable(profile: Profile, uid: string): Result<{ index: number; item: ItemInstance }> {
  const index = profile.inventory.findIndex((it) => it.uid === uid);
  if (index < 0) return fail('Der Gegenstand liegt nicht im Inventar.');
  const item = profile.inventory[index] as ItemInstance;
  if (item.locked) return fail('Der Gegenstand ist gesperrt.');
  return ok({ index, item });
}

/** Preview of the salvage result including the smith bonus. */
export function salvagePreview(profile: Profile, item: ItemInstance): Record<string, number> {
  return salvageYield(item, hasFeature(profile.campaign, FEATURE.SMITH_SALVAGE_BONUS) ? ECONOMY.salvageBonus : 1);
}

/** Salvage an inventory item into materials (needs the smith; locked items are refused). */
export function salvage(profile: Profile, uid: string): Result<{ materials: Record<string, number> }> {
  if (!hasFeature(profile.campaign, FEATURE.SMITH_SALVAGE)) return fail('Zum Zerlegen wird die Schmiede benötigt.');
  const r = removable(profile, uid);
  if (!r.ok) return r;
  const materials = salvagePreview(profile, r.item);
  profile.inventory.splice(r.index, 1);
  addMaterials(profile, materials);
  return ok({ materials });
}

/** Salvage several items; locked or missing ones are skipped and reported. */
export function salvageMany(profile: Profile, uids: readonly string[]): { materials: Record<string, number>; salvaged: number; skipped: string[] } {
  const total: Record<string, number> = {};
  const skipped: string[] = [];
  let salvaged = 0;
  for (const uid of uids) {
    const r = salvage(profile, uid);
    if (!r.ok) {
      skipped.push(uid);
      continue;
    }
    salvaged++;
    for (const id of Object.keys(r.materials)) total[id] = (total[id] ?? 0) + (r.materials[id] as number);
  }
  return { materials: total, salvaged, skipped };
}

export function sellItem(profile: Profile, uid: string): Result<{ gold: number }> {
  const r = removable(profile, uid);
  if (!r.ok) return r;
  const gold = sellValue(r.item);
  profile.inventory.splice(r.index, 1);
  profile.gold += gold;
  return ok({ gold });
}
