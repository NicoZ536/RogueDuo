/**
 * Crafting at the hub: recipes (smith / alchemist / artifact master), smith upgrades, enchantments, weapon mods,
 * artifact identification / upgrades / resonances, elixir queue, potions and scrolls.
 * Everything mutates the profile in place and returns a Result with a German error text when refused.
 */
import type { ClassId } from '../shared/ids';
import type { Rng } from '../shared/rng';
import { DB } from '../data/registry';
import type { ArtifactDef, ConsumableDef, EnchantDef, ItemInstance, RecipeDef, WeaponModDef } from '../data/types';
import { ECONOMY } from '../data/content/items/economy';
import { FEATURE } from '../data/content/hub/config';
import type { CampaignState, CharacterSave, Profile } from '../save/schema';
import type { ProgressEvent } from '../sim/api';
import { hasFlag } from './campaign';
import { recordItem } from './collection';
import { addConsumables, addMaterials, costError, payCost } from './costs';
import type { Cost } from './costs';
import { featureLevel, hasFeature } from './features';
import { accountFlagBonus } from './flags';
import { addItem, equippedItems, findItem } from './inventory';
import { MAX_UPGRADE, itemBase, itemKind } from './items';
import { generateArtifact, generateItem, rerollAffixValues } from './loot';
import { applyProgress } from './quests';
import type { QuestNotice } from './quests';
import { fail, ok } from './result';
import type { Result } from './result';
import { respecTree } from './talents';
import { MAX_CLASS_LEVEL, MAX_SOUL_RANK, addClassXp, addSoulXp, classXpToNext, soulXpToNext } from './xp';

// ── Recipes ──────────────────────────────────────────────────────────────────

/** Feature key a recipe needs in addition to its building level (null = level only). */
export function recipeFeature(recipe: RecipeDef): string | null {
  const out = recipe.output;
  switch (recipe.building) {
    case 'smith':
      if (out.t === 'item' && (out.unique || out.rarity === 'legendary' || out.rarity === 'mythic')) return FEATURE.SMITH_CRAFT_LEGENDARY;
      return FEATURE.SMITH_CRAFT;
    case 'alchemist': {
      if (out.t === 'material') return FEATURE.ALCH_TRANSMUTE;
      if (out.t !== 'consumable') return FEATURE.ALCH_POTIONS;
      const kind = DB.consumables.find(out.id)?.kind;
      return kind === 'elixir' ? FEATURE.ALCH_ELIXIRS : kind === 'scroll' ? FEATURE.ALCH_SCROLLS : FEATURE.ALCH_POTIONS;
    }
    case 'artifact': {
      if (out.t !== 'artifact') return FEATURE.ART_IDENTIFY;
      const rarity = out.id ? DB.artifacts.find(out.id)?.rarity : out.rarity;
      return rarity === 'legendary' || rarity === 'mythic' ? FEATURE.ART_CRAFT_LEGENDARY : FEATURE.ART_CRAFT;
    }
    default:
      return null;
  }
}

export function canCraft(profile: Profile, recipeId: string): Result<{ recipe: RecipeDef }> {
  const recipe = DB.recipes.find(recipeId);
  if (!recipe) return fail('Unbekanntes Rezept.');
  const c = profile.campaign;
  const building = DB.hubBuildings.find(recipe.building);
  if ((c.hubLevels[recipe.building] ?? 0) < recipe.requiresLevel) return fail(`Benötigt ${building?.name ?? 'das Gebäude'} auf Stufe ${recipe.requiresLevel}.`);
  const feature = recipeFeature(recipe);
  if (feature && !hasFeature(c, feature)) return fail(`${building?.name ?? 'Das Gebäude'} muss dafür weiter ausgebaut werden.`);
  if (recipe.requiresFlag && !hasFlag(c, recipe.requiresFlag)) return fail('Dieses Rezept ist noch nicht freigeschaltet.');
  if ((recipe.output.t === 'item' || recipe.output.t === 'artifact') && !profile.activeClass) return fail('Wähle zuerst eine Klasse.');
  const err = costError(profile, recipe.cost);
  if (err) return fail(err);
  return ok({ recipe });
}

export interface CraftResult {
  recipe: RecipeDef;
  /** Crafted equipment / artifact and where it was stored. */
  item?: ItemInstance;
  stored?: 'inventory' | 'mailbox';
  consumable?: { id: string; count: number };
  material?: { id: string; count: number };
  /** For GameClient.reportProgress, which books it locally and for the partner (see `bookProgress`). */
  progress: ProgressEvent;
  notices: QuestNotice[];
}

/**
 * Craft a recipe. Equipment is rolled for the active class (or `opts.classId`) at that character's level.
 * A full inventory sends the item to the mailbox. With `bookProgress: false` the quest progress is left to the
 * caller: a running session books the reported event itself and would count it a second time.
 */
export function craft(profile: Profile, recipeId: string, rng: Rng, opts: { classId?: ClassId; bookProgress?: boolean } = {}): Result<CraftResult> {
  const check = canCraft(profile, recipeId);
  if (!check.ok) return check;
  const recipe = check.recipe;
  const out = recipe.output;
  const classId = opts.classId ?? profile.activeClass;
  const ilvl = (classId && profile.characters[classId]?.level) || 1;
  const result: CraftResult = { recipe, progress: { p: 'craft', recipe: recipe.id }, notices: [] };
  if (out.t === 'item') {
    if (!classId) return fail('Wähle zuerst eine Klasse.');
    result.item = generateItem(rng, { classId, ilvl, rarity: out.rarity, kind: out.kind, base: out.unique ? undefined : out.base, unique: out.unique, ngPlus: profile.campaign.ngPlusLevel > 0, difficulty: Infinity });
  } else if (out.t === 'artifact') {
    result.item = generateArtifact(rng, { rarity: out.rarity ?? 'uncommon', ilvl, id: out.id });
  }
  payCost(profile, recipe.cost);
  if (result.item) result.stored = addItem(profile, result.item);
  if (out.t === 'consumable') {
    addConsumables(profile, { [out.id]: out.count });
    result.consumable = { id: out.id, count: out.count };
  } else if (out.t === 'material') {
    addMaterials(profile, { [out.id]: out.count });
    result.material = { id: out.id, count: out.count };
  }
  if (opts.bookProgress !== false) result.notices = applyProgress(profile, result.progress);
  return ok(result);
}

/** Recipes of a building with their current availability (for the crafting screens). */
export function recipeList(profile: Profile, building: RecipeDef['building']): { recipe: RecipeDef; craftable: boolean; blocked?: string }[] {
  return DB.recipes
    .all()
    .filter((r) => r.building === building)
    .sort((a, b) => a.requiresLevel - b.requiresLevel || (a.id < b.id ? -1 : 1))
    .map((recipe) => {
      const can = canCraft(profile, recipe.id);
      return can.ok ? { recipe, craftable: true } : { recipe, craftable: false, blocked: can.error };
    });
}

// ── Item lookup for smith operations ─────────────────────────────────────────

function workItem(profile: Profile, uid: string): Result<{ item: ItemInstance }> {
  const loc = findItem(profile, uid);
  if (!loc || loc.where === 'mailbox') return fail('Der Gegenstand liegt weder im Inventar noch ist er ausgerüstet.');
  return ok({ item: loc.item });
}

// ── Smith: upgrade +1 … +10 ──────────────────────────────────────────────────

/** Highest upgrade level the smith can currently reach (0 without a smith). */
export function maxUpgradeLevel(campaign: CampaignState): number {
  return Math.min(MAX_UPGRADE, featureLevel(campaign, FEATURE.SMITH_UPGRADE, 0));
}

/** Cost of the next upgrade level of this item (null at +10). */
export function upgradeCost(item: ItemInstance): Cost | null {
  const entry = ECONOMY.upgrade[item.upgrade];
  if (!entry || item.upgrade >= MAX_UPGRADE) return null;
  const materials: Record<string, number> = {};
  for (const m of entry.materials) materials[m.id] = m.count;
  const factor = (1 + item.ilvl / 30) * (ECONOMY.upgradeRarityFactor[item.rarity] ?? 1);
  return { gold: Math.round((entry.gold * factor) / 5) * 5, materials };
}

export function canUpgradeItem(profile: Profile, uid: string): Result<{ item: ItemInstance; cost: Cost }> {
  const w = workItem(profile, uid);
  if (!w.ok) return w;
  const item = w.item;
  if (item.artifact) return fail('Artefakte verstärkt der Artefaktmeister, nicht der Schmied.');
  if (item.upgrade >= MAX_UPGRADE) return fail('Der Gegenstand ist bereits maximal aufgewertet (+10).');
  const max = maxUpgradeLevel(profile.campaign);
  if (max <= 0) return fail('Zum Aufwerten wird die Schmiede benötigt.');
  if (item.upgrade >= max) return fail(`Die Schmiede kann derzeit nur bis +${max} aufwerten.`);
  const cost = upgradeCost(item) as Cost;
  const err = costError(profile, cost);
  if (err) return fail(err);
  return ok({ item, cost });
}

/** Raise the smith upgrade by one level (implicit stats ×(1 + 0.08 × level)). */
export function upgradeItem(profile: Profile, uid: string): Result<{ level: number }> {
  const check = canUpgradeItem(profile, uid);
  if (!check.ok) return check;
  payCost(profile, check.cost);
  check.item.upgrade += 1;
  return ok({ level: check.item.upgrade });
}

// ── Smith: enchantments ──────────────────────────────────────────────────────

function smithLevel(campaign: CampaignState): number {
  return campaign.hubLevels.smith ?? 0;
}

/** Enchantments that fit the item, with availability. */
export function enchantsFor(profile: Profile, item: ItemInstance): { def: EnchantDef; available: boolean }[] {
  const kind = itemKind(item);
  const level = smithLevel(profile.campaign);
  return DB.enchants
    .all()
    .filter((e) => e.kinds.includes(kind))
    .map((def) => ({ def, available: level >= (def.requiresSmithLevel ?? 1) }));
}

/** Apply an enchantment (replaces an existing one). */
export function enchantItem(profile: Profile, uid: string, enchantId: string): Result<{ replaced: string | null }> {
  if (!hasFeature(profile.campaign, FEATURE.SMITH_ENCHANT)) return fail('Die Schmiede muss für Verzauberungen weiter ausgebaut werden.');
  const def = DB.enchants.find(enchantId);
  if (!def) return fail('Unbekannte Verzauberung.');
  const w = workItem(profile, uid);
  if (!w.ok) return w;
  if (!def.kinds.includes(itemKind(w.item))) return fail('Diese Verzauberung passt nicht auf diesen Gegenstand.');
  if (smithLevel(profile.campaign) < (def.requiresSmithLevel ?? 1)) return fail(`Benötigt die Schmiede auf Stufe ${def.requiresSmithLevel}.`);
  if (w.item.enchant === enchantId) return fail('Der Gegenstand trägt diese Verzauberung bereits.');
  const err = costError(profile, def.cost);
  if (err) return fail(err);
  payCost(profile, def.cost);
  const replaced = w.item.enchant ?? null;
  w.item.enchant = enchantId;
  return ok({ replaced });
}

// ── Smith: weapon mods ───────────────────────────────────────────────────────

/** Mod slots per weapon: 0 without the feature, 1 with 'smith.weaponmods', 2 with 'smith.weaponmods.2'. */
export function weaponModSlots(campaign: CampaignState): number {
  if (!hasFeature(campaign, FEATURE.SMITH_WEAPONMODS)) return 0;
  return Math.max(1, featureLevel(campaign, FEATURE.SMITH_WEAPONMODS, 1));
}

export function weaponModsFor(profile: Profile, item: ItemInstance): { def: WeaponModDef; available: boolean }[] {
  const family = itemBase(item)?.weaponFamily;
  if (!family) return [];
  const level = smithLevel(profile.campaign);
  return DB.weaponMods
    .all()
    .filter((m) => !m.families || m.families.includes(family))
    .map((def) => ({ def, available: level >= (def.requiresSmithLevel ?? 1) }));
}

export function applyWeaponMod(profile: Profile, uid: string, modId: string): Result<{ mods: string[] }> {
  const slots = weaponModSlots(profile.campaign);
  if (slots <= 0) return fail('Die Schmiede muss für Waffenmods weiter ausgebaut werden.');
  const def = DB.weaponMods.find(modId);
  if (!def) return fail('Unbekannter Waffenmod.');
  const w = workItem(profile, uid);
  if (!w.ok) return w;
  const family = itemBase(w.item)?.weaponFamily;
  if (!family) return fail('Waffenmods lassen sich nur an Waffen anbringen.');
  if (def.families && !def.families.includes(family)) return fail('Dieser Mod passt nicht an diese Waffenart.');
  if (smithLevel(profile.campaign) < (def.requiresSmithLevel ?? 1)) return fail(`Benötigt die Schmiede auf Stufe ${def.requiresSmithLevel}.`);
  const mods = w.item.weaponMods ?? [];
  if (mods.includes(modId)) return fail('Dieser Mod ist bereits angebracht.');
  if (mods.length >= slots) return fail(slots === 1 ? 'Die Waffe hat nur einen Mod-Platz. Entferne zuerst den vorhandenen Mod.' : `Alle ${slots} Mod-Plätze sind belegt.`);
  const err = costError(profile, def.cost);
  if (err) return fail(err);
  payCost(profile, def.cost);
  w.item.weaponMods = [...mods, modId];
  return ok({ mods: w.item.weaponMods });
}

/** Remove a weapon mod (costs a little gold; the mod is destroyed). */
export function removeWeaponMod(profile: Profile, uid: string, modId: string): Result {
  const w = workItem(profile, uid);
  if (!w.ok) return w;
  const mods = w.item.weaponMods ?? [];
  if (!mods.includes(modId)) return fail('Dieser Mod ist nicht angebracht.');
  const cost: Cost = { gold: ECONOMY.weaponModRemoveGold };
  const err = costError(profile, cost);
  if (err) return fail(err);
  payCost(profile, cost);
  const left = mods.filter((m) => m !== modId);
  if (left.length > 0) w.item.weaponMods = left;
  else delete w.item.weaponMods;
  return ok();
}

// ── Artifacts ────────────────────────────────────────────────────────────────

export function identifyCost(item: ItemInstance): Cost {
  return { gold: ECONOMY.identifyGold[item.rarity] ?? ECONOMY.identifyGold.common };
}

/** Identify an artifact at the Artefaktmeister (gold) or with a Schriftrolle der Identifikation. */
export function identifyArtifact(profile: Profile, uid: string, opts: { useScroll?: boolean } = {}): Result<{ artifact: ArtifactDef }> {
  const w = workItem(profile, uid);
  if (!w.ok) return w;
  const def = w.item.artifact ? DB.artifacts.find(w.item.artifact) : undefined;
  if (!def) return fail('Das ist kein Artefakt.');
  if (w.item.identified !== false) return fail('Dieses Artefakt ist bereits identifiziert.');
  if (opts.useScroll) {
    if ((profile.consumables[ECONOMY.identifyScroll] ?? 0) < 1) return fail('Du besitzt keine Schriftrolle der Identifikation.');
    takeConsumable(profile, ECONOMY.identifyScroll);
  } else {
    if (!hasFeature(profile.campaign, FEATURE.ART_IDENTIFY)) return fail('Zum Identifizieren wird die Artefaktkammer benötigt.');
    const cost = identifyCost(w.item);
    const err = costError(profile, cost);
    if (err) return fail(err);
    payCost(profile, cost);
  }
  w.item.identified = true;
  recordItem(profile, w.item);
  return ok({ artifact: def });
}

/** Highest artifact level reachable right now for this artifact. */
export function maxArtifactLevel(campaign: CampaignState, def: ArtifactDef): number {
  return Math.min(def.maxLevel, featureLevel(campaign, FEATURE.ART_UPGRADE, 0));
}

/** Cost of the next artifact level (null at the artifact's maximum). */
export function artifactUpgradeCost(item: ItemInstance): Cost | null {
  const def = item.artifact ? DB.artifacts.find(item.artifact) : undefined;
  const next = (item.artifactLevel ?? 0) + 1;
  if (!def || next > def.maxLevel) return null;
  const cfg = ECONOMY.artifactUpgrade;
  const materials: Record<string, number> = { [cfg.material]: cfg.materialPerLevel * next };
  if (next >= cfg.highMaterial.fromLevel) materials[cfg.highMaterial.id] = cfg.highMaterial.count * (next - cfg.highMaterial.fromLevel + 1);
  return { gold: Math.round(cfg.goldBase * next * (cfg.rarityFactor[def.rarity] ?? 1)), soulShards: cfg.shardsPerLevel * next, materials };
}

export function upgradeArtifact(profile: Profile, uid: string): Result<{ level: number }> {
  const w = workItem(profile, uid);
  if (!w.ok) return w;
  const def = w.item.artifact ? DB.artifacts.find(w.item.artifact) : undefined;
  if (!def) return fail('Das ist kein Artefakt.');
  if (w.item.identified === false) return fail('Das Artefakt muss zuerst identifiziert werden.');
  const level = w.item.artifactLevel ?? 0;
  if (level >= def.maxLevel) return fail('Dieses Artefakt hat seine höchste Stufe erreicht.');
  const max = maxArtifactLevel(profile.campaign, def);
  if (max <= 0) return fail('Zum Verstärken wird die Artefaktkammer benötigt.');
  if (level >= max) return fail(`Die Artefaktkammer kann derzeit nur bis Stufe ${max} verstärken.`);
  const cost = artifactUpgradeCost(w.item) as Cost;
  const err = costError(profile, cost);
  if (err) return fail(err);
  payCost(profile, cost);
  w.item.artifactLevel = level + 1;
  return ok({ level: level + 1 });
}

export interface ResonanceInfo {
  /** Artifact that declares the resonance and its partner. */
  a: ArtifactDef;
  b: ArtifactDef;
  desc: string;
  /** Both artifacts are equipped (and identified). */
  active: boolean;
}

/** All resonance pairs an artifact takes part in (resonances are declared on one side, but work both ways). */
export function resonancesOf(artifactId: string): { partner: ArtifactDef; desc: string }[] {
  const out: { partner: ArtifactDef; desc: string }[] = [];
  const self = DB.artifacts.find(artifactId);
  if (self?.resonance) {
    const partner = DB.artifacts.find(self.resonance.with);
    if (partner) out.push({ partner, desc: self.resonance.desc });
  }
  for (const other of DB.artifacts.all()) if (other.resonance?.with === artifactId && other.id !== artifactId) out.push({ partner: other, desc: other.resonance.desc });
  return out;
}

/** Resonances involving the character's equipped artifacts, with their active state. */
export function equippedResonances(character: CharacterSave): ResonanceInfo[] {
  const equipped = equippedItems(character)
    .filter((it) => it.artifact && it.identified !== false)
    .map((it) => it.artifact as string);
  const out: ResonanceInfo[] = [];
  const seen = new Set<string>();
  for (const id of equipped) {
    const def = DB.artifacts.find(id);
    if (!def) continue;
    for (const r of resonancesOf(id)) {
      const declaring = def.resonance?.with === r.partner.id ? def : r.partner;
      const other = declaring === def ? r.partner : def;
      const key = declaring.id + '|' + other.id;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ a: declaring, b: other, desc: r.desc, active: equipped.includes(declaring.id) && equipped.includes(other.id) });
    }
  }
  return out;
}

// ── Alchemy: elixirs, potions, scrolls ───────────────────────────────────────

function takeConsumable(profile: Profile, id: string): void {
  const left = (profile.consumables[id] ?? 0) - 1;
  if (left > 0) profile.consumables[id] = left;
  else delete profile.consumables[id];
}

/**
 * Elixirs that can be active in one expedition: the Alchemist's ladder ('alchemist.elixirs.<n>') plus permanent
 * unlocks (`elixir_slot_+<n>` flags). 0 until the Alchemist offers elixirs at all.
 */
export function elixirSlots(profile: Profile): number {
  const base = Math.max(0, featureLevel(profile.campaign, FEATURE.ALCH_ELIXIRS, 0));
  return base > 0 ? base + accountFlagBonus(profile, 'elixir_slot') : 0;
}

/** Queue an owned elixir for the next expedition (the unit is reserved immediately). */
export function queueElixir(profile: Profile, elixirId: string): Result<{ queued: string[] }> {
  const def = DB.consumables.find(elixirId);
  if (!def || def.kind !== 'elixir') return fail('Das ist kein Elixier.');
  const slots = elixirSlots(profile);
  if (slots <= 0) return fail('Elixiere benötigen ein ausgebautes Alchemielabor.');
  if (profile.activeElixirs.includes(elixirId)) return fail('Dieses Elixier ist bereits vorbereitet.');
  if (profile.activeElixirs.length >= slots) return fail(slots === 1 ? 'Es kann nur ein Elixier pro Expedition vorbereitet werden.' : `Es können höchstens ${slots} Elixiere pro Expedition vorbereitet werden.`);
  if ((profile.consumables[elixirId] ?? 0) < 1) return fail('Du besitzt dieses Elixier nicht.');
  takeConsumable(profile, elixirId);
  profile.activeElixirs.push(elixirId);
  return ok({ queued: profile.activeElixirs.slice() });
}

/** Take an elixir out of the queue again (the unit returns to the stock). */
export function unqueueElixir(profile: Profile, elixirId: string): Result {
  const i = profile.activeElixirs.indexOf(elixirId);
  if (i < 0) return fail('Dieses Elixier ist nicht vorbereitet.');
  profile.activeElixirs.splice(i, 1);
  addConsumables(profile, { [elixirId]: 1 });
  return ok();
}

/** Potions a character can equip: the default potion plus every owned potion. */
export function availablePotions(profile: Profile): ConsumableDef[] {
  return DB.consumables.all().filter((c) => c.kind === 'potion' && (c.id === ECONOMY.defaultPotion || (profile.consumables[c.id] ?? 0) > 0));
}

export function setPotion(profile: Profile, classId: ClassId, potionId: string): Result {
  const ch = profile.characters[classId];
  if (!ch) return fail('Für diese Klasse gibt es noch keinen Charakter.');
  const def = DB.consumables.find(potionId);
  if (!def || def.kind !== 'potion') return fail('Das ist kein Trank.');
  if (potionId !== ECONOMY.defaultPotion && (profile.consumables[potionId] ?? 0) < 1) return fail('Du besitzt diesen Trank nicht.');
  ch.potion = potionId;
  return ok();
}

/**
 * Call when an expedition starts (after building the loadout): the queued elixirs are used up and one unit of
 * a non-default potion is consumed. When the potion stock runs out the character falls back to the default
 * potion for the following expeditions.
 */
export function consumeExpeditionSupplies(profile: Profile, classId: ClassId): { elixirs: string[]; potion: string; potionRanOut: boolean } {
  const elixirs = profile.activeElixirs.slice();
  profile.activeElixirs.length = 0;
  const ch = profile.characters[classId];
  let potion: string = ECONOMY.defaultPotion;
  let potionRanOut = false;
  if (ch) {
    potion = ch.potion;
    if (potion !== ECONOMY.defaultPotion) {
      if ((profile.consumables[potion] ?? 0) > 0) {
        takeConsumable(profile, potion);
        if ((profile.consumables[potion] ?? 0) <= 0) {
          potionRanOut = true;
          ch.potion = ECONOMY.defaultPotion;
        }
      } else {
        potion = ECONOMY.defaultPotion;
        ch.potion = potion;
      }
    }
  }
  return { elixirs, potion, potionRanOut };
}

export interface ScrollTarget {
  /** Item uid (identify, reforge). */
  uid?: string;
  /** Talent tree id (respec). */
  treeId?: string;
  /** Class for class xp (default: active class). */
  classId?: ClassId;
}

type ScrollScript = (profile: Profile, args: Record<string, number | string | boolean>, target: ScrollTarget, rng: Rng) => Result<{ message: string }>;

/** Meta-layer scripts for scroll consumables (ConsumableDef.effects: { op: 'script', id: 'meta_*' }). */
const SCROLL_SCRIPTS: Record<string, ScrollScript> = {
  meta_identify(profile, _args, target) {
    if (!target.uid) return fail('Wähle ein Artefakt aus.');
    const w = workItem(profile, target.uid);
    if (!w.ok) return w;
    const def = w.item.artifact ? DB.artifacts.find(w.item.artifact) : undefined;
    if (!def) return fail('Das ist kein Artefakt.');
    if (w.item.identified !== false) return fail('Dieses Artefakt ist bereits identifiziert.');
    w.item.identified = true;
    recordItem(profile, w.item);
    return ok({ message: `Identifiziert: ${def.name}.` });
  },
  meta_respec(profile, _args, target) {
    if (!target.treeId) return fail('Wähle einen Talentbaum aus.');
    const r = respecTree(profile, target.treeId, { free: true });
    if (!r.ok) return r;
    return ok({ message: `${r.refunded} Talentpunkte wurden zurückerstattet.` });
  },
  meta_class_xp(profile, args, target) {
    const classId = target.classId ?? profile.activeClass;
    const ch = classId ? profile.characters[classId] : undefined;
    if (!ch) return fail('Wähle zuerst eine Klasse.');
    if (ch.level >= MAX_CLASS_LEVEL) return fail('Diese Klasse hat bereits die Höchststufe erreicht.');
    const amount = Math.round(classXpToNext(ch.level) * Number(args.levelFraction ?? 0.4));
    addClassXp(ch, amount);
    return ok({ message: `${amount} Erfahrung erhalten.` });
  },
  meta_soul_xp(profile, args) {
    if (profile.soulRank >= MAX_SOUL_RANK) return fail('Dein Seelenrang hat bereits das Maximum erreicht.');
    const amount = Math.round(soulXpToNext(profile.soulRank) * Number(args.levelFraction ?? 0.3));
    addSoulXp(profile, amount);
    return ok({ message: `${amount} Seelenrang-Erfahrung erhalten.` });
  },
  meta_reroll_affixes(profile, _args, target, rng) {
    if (!target.uid) return fail('Wähle einen Gegenstand aus.');
    const w = workItem(profile, target.uid);
    if (!w.ok) return w;
    if (w.item.affixes.length === 0) return fail('Dieser Gegenstand hat keine Affixe.');
    rerollAffixValues(rng, w.item);
    return ok({ message: 'Die Affixe wurden neu ausgewürfelt.' });
  },
};

/** Use a scroll from the stock. The scroll is only consumed when its effect succeeded. */
export function useScroll(profile: Profile, scrollId: string, target: ScrollTarget, rng: Rng): Result<{ message: string }> {
  const def = DB.consumables.find(scrollId);
  if (!def || def.kind !== 'scroll') return fail('Das ist keine Schriftrolle.');
  if ((profile.consumables[scrollId] ?? 0) < 1) return fail('Du besitzt diese Schriftrolle nicht.');
  let last: Result<{ message: string }> = fail('Diese Schriftrolle hat hier keine Wirkung.');
  for (const eff of def.effects ?? []) {
    if (eff.op !== 'script') continue;
    const script = SCROLL_SCRIPTS[eff.id];
    if (!script) continue;
    last = script(profile, eff.args ?? {}, target, rng);
    if (!last.ok) return last;
  }
  if (last.ok) takeConsumable(profile, scrollId);
  return last;
}
