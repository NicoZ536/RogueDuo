/**
 * View models shared by the three crafting panels (smith, alchemist, artifact master).
 * Pure functions over the profile and the content registry — no DOM, so everything here is unit-testable.
 */
import type { ClassId, EquipSlot, HubBuildingId, ItemKind, Rarity } from '@/shared/ids';
import { CLASS_IDS, RARITIES } from '@/shared/ids';
import { DB } from '@/data/registry';
import type { HubBuildingDef, HubBuildingLevel, ItemInstance, MaterialDef, ModBundle, NpcDef } from '@/data/types';
import type { Profile } from '@/save/schema';
import {
  FEATURE,
  HUB_MAX_LEVEL,
  buildingLevel,
  canUpgradeBuilding,
  formatStatMod,
  hasFeature,
  hasFlag,
  itemIcon,
  itemKind,
  itemName,
  materialCount,
  nextBuildingLevel,
  sortItems,
  type Cost,
} from '@/meta';

export type CraftBuilding = Extract<HubBuildingId, 'smith' | 'alchemist' | 'artifact'>;

// ── Costs ────────────────────────────────────────────────────────────────────

export interface CostRow {
  key: string;
  kind: 'gold' | 'shards' | 'material';
  name: string;
  icon: string;
  need: number;
  have: number;
  enough: boolean;
  rarity?: Rarity;
}

export const GOLD_ICON = 'coins:gold';
export const SHARD_ICON = 'shard:soul';

/** One row per currency / material of a cost with the owned amount next to the needed one. */
export function costRows(profile: Profile, cost: Cost | null | undefined): CostRow[] {
  const rows: CostRow[] = [];
  if (!cost) return rows;
  if (cost.gold) rows.push({ key: 'gold', kind: 'gold', name: 'Gold', icon: GOLD_ICON, need: cost.gold, have: profile.gold, enough: profile.gold >= cost.gold });
  if (cost.soulShards) rows.push({ key: 'shards', kind: 'shards', name: 'Seelenscherben', icon: SHARD_ICON, need: cost.soulShards, have: profile.soulShards, enough: profile.soulShards >= cost.soulShards });
  if (cost.materials) {
    for (const id of Object.keys(cost.materials)) {
      const need = cost.materials[id] as number;
      if (need <= 0) continue;
      const def = DB.materials.find(id);
      const have = materialCount(profile, id);
      rows.push({ key: id, kind: 'material', name: def?.name ?? id, icon: def?.icon ?? 'ore', need, have, enough: have >= need, rarity: def?.rarity });
    }
  }
  return rows;
}

export function costAffordable(rows: readonly CostRow[]): boolean {
  return rows.every((r) => r.enough);
}

// ── Story gates ──────────────────────────────────────────────────────────────

const ORDINALS = ['erste', 'zweite', 'dritte', 'vierte', 'fünfte', 'sechste', 'siebte'];

/** In-world explanation of a story flag that gates a building level or recipe. */
export function flagRequirement(flag: string): string {
  for (const region of DB.regions.all()) {
    for (const exp of region.expeditions) {
      if (exp.completeFlag === flag) return `Schließt zuerst die Expedition „${exp.name}“ (${region.name}) ab.`;
    }
  }
  const seal = /^seal_(\d+)_restored$/.exec(flag);
  if (seal) {
    const n = Number(seal[1]);
    const region = DB.regions.all().find((r) => r.order === n);
    const ordinal = ORDINALS[n - 1] ?? `${n}.`;
    return region ? `Stellt zuerst das ${ordinal} Siegel wieder her – es liegt im Gebiet „${region.name}“.` : `Stellt zuerst das ${ordinal} Siegel wieder her.`;
  }
  if (flag === 'ngplus_unlocked') return 'Erst wenn die Ewige Finsternis anbricht – nach dem Ende eurer Reise.';
  return 'Dafür müsst ihr in der Geschichte weiter voranschreiten.';
}

// ── Feature keys ─────────────────────────────────────────────────────────────

const FEATURE_LABELS: Record<string, string> = {
  [FEATURE.SMITH_SALVAGE]: 'Zerlegen',
  [FEATURE.SMITH_CRAFT]: 'Ausrüstung schmieden',
  [FEATURE.SMITH_ENCHANT]: 'Verzauberungen',
  [FEATURE.SMITH_WEAPONMODS]: 'Waffenmods (1 Platz)',
  [`${FEATURE.SMITH_WEAPONMODS}.2`]: 'Zweiter Waffenmod-Platz',
  [FEATURE.SMITH_SALVAGE_BONUS]: '+25 % Material beim Zerlegen',
  [FEATURE.SMITH_CRAFT_LEGENDARY]: 'Legendäre Meisterstücke',
  [FEATURE.ALCH_POTIONS]: 'Tränke brauen',
  [FEATURE.ALCH_ELIXIRS]: 'Elixiere brauen',
  [FEATURE.ALCH_SCROLLS]: 'Schriftrollen',
  [FEATURE.ALCH_TRANSMUTE]: 'Materialien umwandeln',
  [FEATURE.ART_IDENTIFY]: 'Artefakte identifizieren',
  [FEATURE.ART_CRAFT]: 'Artefakte fügen',
  [FEATURE.ART_RESONANCE]: 'Resonanzen einsehen',
  [FEATURE.ART_CRAFT_LEGENDARY]: 'Legendäre Artefakte fügen',
};

/** German label of a feature key of the three crafting buildings (ladders included). */
export function featureLabel(key: string): string {
  const direct = FEATURE_LABELS[key];
  if (direct) return direct;
  const dot = key.lastIndexOf('.');
  const n = Number(key.slice(dot + 1));
  const ladder = key.slice(0, dot);
  if (Number.isFinite(n)) {
    if (ladder === FEATURE.SMITH_UPGRADE) return `Aufwerten bis +${n}`;
    if (ladder === FEATURE.ALCH_ELIXIRS) return n === 1 ? '1 Elixier pro Expedition' : `${n} Elixiere pro Expedition`;
    if (ladder === FEATURE.ART_UPGRADE) return `Artefakte bis Stufe ${n} verstärken`;
  }
  return key;
}

/** First level of a building that unlocks a feature key (null when no level does). */
export function featureUnlockLevel(building: HubBuildingId, key: string): HubBuildingLevel | null {
  const def = DB.hubBuildings.find(building);
  if (!def) return null;
  for (const l of def.levels) if (l.unlocks.includes(key)) return l;
  return null;
}

export interface LockInfo {
  locked: boolean;
  /** Building level that unlocks the feature (0 when unknown). */
  level: number;
  levelName: string;
  /** German sentence for the locked state. */
  text: string;
}

/** Lock state of a feature: which level of the building unlocks it and a sentence that says so. */
export function featureLock(profile: Profile, building: HubBuildingId, key: string, what: string): LockInfo {
  const locked = !hasFeature(profile.campaign, key);
  const lvl = featureUnlockLevel(building, key);
  const def = DB.hubBuildings.find(building);
  const text = lvl ? `${what}: verfügbar ab ${def?.name ?? 'Gebäude'} Stufe ${lvl.level} („${lvl.name}“).` : `${what}: hier noch nicht verfügbar.`;
  return { locked, level: lvl?.level ?? 0, levelName: lvl?.name ?? '', text };
}

// ── Building (header + "Ausbau" tab) ─────────────────────────────────────────

export interface BuildingLevelView {
  def: HubBuildingLevel;
  state: 'done' | 'current' | 'next' | 'future';
  features: string[];
  bonus: string[];
}

export interface BuildingModel {
  id: CraftBuilding;
  def: HubBuildingDef;
  npc: NpcDef | undefined;
  level: number;
  maxLevel: number;
  current: HubBuildingLevel | null;
  next: HubBuildingLevel | null;
  levels: BuildingLevelView[];
  cost: CostRow[];
  /** Story gate of the next level, explained in-world. */
  requirement: { text: string; met: boolean } | null;
  canUpgrade: boolean;
  /** Reason from the meta layer when the upgrade is refused. */
  blocked?: string;
}

/** Passive bonus of a bundle as German lines ("+5 Rüstung"). */
export function bundleLines(bundle: ModBundle | undefined): string[] {
  return (bundle?.stats ?? []).map((s) => formatStatMod(s));
}

export function buildingModel(profile: Profile, id: CraftBuilding): BuildingModel {
  const def = DB.hubBuildings.get(id);
  const level = buildingLevel(profile.campaign, id);
  const next = nextBuildingLevel(profile.campaign, id);
  const can = canUpgradeBuilding(profile, id);
  const levels: BuildingLevelView[] = def.levels.map((l) => ({
    def: l,
    state: l.level < level ? 'done' : l.level === level ? 'current' : l.level === level + 1 ? 'next' : 'future',
    features: l.unlocks.map(featureLabel),
    bonus: bundleLines(l.bundle),
  }));
  const model: BuildingModel = {
    id,
    def,
    npc: DB.npcs.find(def.npc),
    level,
    maxLevel: Math.max(HUB_MAX_LEVEL, def.levels.length),
    current: def.levels.find((l) => l.level === level) ?? null,
    next,
    levels,
    cost: next ? costRows(profile, next.cost) : [],
    requirement: next?.requiresFlag ? { text: flagRequirement(next.requiresFlag), met: hasFlag(profile.campaign, next.requiresFlag) } : null,
    canUpgrade: can.ok,
  };
  if (!can.ok) model.blocked = can.error;
  return model;
}

// ── Item picker ──────────────────────────────────────────────────────────────

export interface PickerEntry {
  item: ItemInstance;
  uid: string;
  name: string;
  icon: string;
  kind: ItemKind;
  rarity: Rarity;
  where: 'inventory' | 'equipped';
  /** Equipped items: who wears it and where. */
  classId?: ClassId;
  slot?: EquipSlot;
  /** Small corner text: "+3" (smith upgrade) or "St. 2" (artifact level). */
  badge?: string;
  /** Reason why the item cannot be chosen (shown dimmed, tap explains). */
  disabled?: string;
}

export type PickerSource = 'all' | 'equipped' | 'inventory';

export interface PickerFilter {
  source: PickerSource;
  kind: ItemKind | 'all';
  minRarity: Rarity | 'all';
}

export const DEFAULT_PICKER_FILTER: PickerFilter = { source: 'all', kind: 'all', minRarity: 'all' };

const KIND_ORDER: ItemKind[] = ['weapon', 'helm', 'armor', 'gloves', 'boots', 'amulet', 'ring', 'artifact'];
export const KIND_ICONS: Record<ItemKind, string> = { weapon: 'sword', helm: 'helm', armor: 'armor', gloves: 'gloves', boots: 'boots', amulet: 'amulet', ring: 'ring', artifact: 'relic' };

function entryOf(item: ItemInstance, where: PickerEntry['where'], classId?: ClassId, slot?: EquipSlot): PickerEntry {
  const e: PickerEntry = { item, uid: item.uid, name: itemName(item), icon: itemIcon(item), kind: itemKind(item), rarity: item.rarity, where };
  if (classId) e.classId = classId;
  if (slot) e.slot = slot;
  if (item.artifact) {
    if (item.identified !== false && (item.artifactLevel ?? 0) > 0) e.badge = `St. ${item.artifactLevel}`;
  } else if (item.upgrade > 0) e.badge = `+${item.upgrade}`;
  return e;
}

export interface CollectOptions {
  /** Keep only items this returns true for. */
  accept?: (item: ItemInstance) => boolean;
  /** Include equipped items of all characters (default true). */
  equipped?: boolean;
  /** Mark entries that are visible but cannot be chosen. */
  disabled?: (entry: PickerEntry) => string | undefined;
}

/**
 * Items a crafting action can work on: equipment of the active class first, then of the other characters, then the
 * shared stash sorted by rarity. The mailbox is never included (the meta layer refuses it).
 */
export function collectItems(profile: Profile, opts: CollectOptions = {}): PickerEntry[] {
  const out: PickerEntry[] = [];
  const accept = opts.accept ?? (() => true);
  if (opts.equipped !== false) {
    const order: ClassId[] = [];
    if (profile.activeClass) order.push(profile.activeClass);
    for (const c of CLASS_IDS) if (c !== profile.activeClass) order.push(c);
    for (const classId of order) {
      const ch = profile.characters[classId];
      if (!ch) continue;
      for (const slot of Object.keys(ch.equipment) as EquipSlot[]) {
        const it = ch.equipment[slot];
        if (it && accept(it)) out.push(entryOf(it, 'equipped', classId, slot));
      }
    }
  }
  for (const it of sortItems(profile.inventory, 'rarity')) if (accept(it)) out.push(entryOf(it, 'inventory'));
  if (opts.disabled) {
    for (const e of out) {
      const reason = opts.disabled(e);
      if (reason) e.disabled = reason;
    }
  }
  return out;
}

export function filterEntries(entries: readonly PickerEntry[], f: PickerFilter): PickerEntry[] {
  const min = f.minRarity === 'all' ? 0 : RARITIES.indexOf(f.minRarity);
  return entries.filter((e) => {
    if (f.source !== 'all' && e.where !== f.source) return false;
    if (f.kind !== 'all' && e.kind !== f.kind) return false;
    return RARITIES.indexOf(e.rarity) >= min;
  });
}

/** Item kinds present in a list, in slot order (for the kind chips of the picker). */
export function presentKinds(entries: readonly PickerEntry[]): ItemKind[] {
  const seen = new Set<ItemKind>();
  for (const e of entries) seen.add(e.kind);
  return KIND_ORDER.filter((k) => seen.has(k));
}

/** "Lager" or "Getragen von <Klasse> (<Slot>)". */
export function entryLocation(entry: PickerEntry, slotNames: Record<EquipSlot, string>): string {
  if (entry.where === 'inventory') return 'Im Lager';
  const cls = entry.classId ? (DB.classes.find(entry.classId)?.name ?? entry.classId) : '';
  return `Getragen: ${cls}${entry.slot ? ` · ${slotNames[entry.slot]}` : ''}`;
}

/** Number of filter settings that differ from the default (for the badge on the filter button). */
export function activeFilterCount(f: PickerFilter): number {
  return (f.source !== 'all' ? 1 : 0) + (f.minRarity !== 'all' ? 1 : 0);
}

// ── Materials ────────────────────────────────────────────────────────────────

export interface MaterialView {
  def: MaterialDef;
  count: number;
  /** Region name for regional materials. */
  region?: string;
  /** Names of recipes of this building that need the material. */
  usedBy: string[];
}

/** Material stock. `all` also lists materials the player does not own (dimmed in the UI). */
export function materialViews(profile: Profile, building: CraftBuilding, all = false): MaterialView[] {
  const recipes = DB.recipes.all().filter((r) => r.building === building);
  return DB.materials
    .all()
    .map((def) => {
      const view: MaterialView = { def, count: materialCount(profile, def.id), usedBy: recipes.filter((r) => (r.cost.materials[def.id] ?? 0) > 0).map((r) => r.name) };
      const region = def.region ? DB.regions.find(def.region)?.name : undefined;
      if (region) view.region = region;
      return view;
    })
    .filter((v) => all || v.count > 0)
    .sort((a, b) => Number(!!a.def.region) - Number(!!b.def.region) || RARITIES.indexOf(a.def.rarity) - RARITIES.indexOf(b.def.rarity) || a.def.name.localeCompare(b.def.name, 'de'));
}

/** Name of the NPC who runs a building ("Brannok"). */
export function npcName(building: CraftBuilding): string {
  const def = DB.hubBuildings.find(building);
  return DB.npcs.find(def?.npc)?.name ?? def?.name ?? '';
}
