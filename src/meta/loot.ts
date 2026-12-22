/**
 * Loot generator (injected into the simulation as LootService).
 *
 * Rules (docs/GAME_DESIGN.md §7):
 *  - rarity: relative weights, shifted towards higher rarities by magicFind and lootQuality
 *  - bases: weapons only from the class's three families, armour / jewellery for everyone; base tiers by `minIlvl`
 *  - affixes: common 0 · uncommon 1–2 · rare 3–4 · epic 4–5 (rolled in the upper part of the range) ·
 *    legendary 4 · mythic 5 (including the unique's fixed affixes); never two affixes with the same stat;
 *    prefixes and suffixes are balanced (at most ceil(n / 2) of one type while the other is available)
 *  - legendary / mythic: a UniqueItemDef valid for class, region, boss, difficulty and NG+; mythic falls back to
 *    legendary, legendary falls back to epic when no unique qualifies
 *
 * All randomness comes from the passed Rng; nothing here keeps state between calls.
 */
import { CLASS_WEAPONS, RARITIES } from '../shared/ids';
import type { ClassId, ItemKind, Rarity, RegionId, WeaponFamilyId } from '../shared/ids';
import type { Rng } from '../shared/rng';
import { DB } from '../data/registry';
import type { AffixDef, ArtifactDef, ItemBaseDef, ItemInstance, StatMod, StatRange, UniqueItemDef } from '../data/types';
import { ECONOMY } from '../data/content/items/economy';
import type { LootRollOptions, LootService } from '../sim/api';
import { roundStatValue } from './stat_text';

export const AFFIX_COUNT: Record<Rarity, [number, number]> = {
  common: [0, 0],
  uncommon: [1, 2],
  rare: [3, 4],
  epic: [4, 5],
  legendary: [4, 4],
  mythic: [5, 5],
};

/** Lower bound of the roll quality (0 = whole range, 0.5 = upper half): "stronger tiers" of high rarities. */
const ROLL_FLOOR: Record<Rarity, number> = { common: 0, uncommon: 0, rare: 0, epic: 0.35, legendary: 0.5, mythic: 0.65 };

/** How strongly a rarity's weight reacts to the quality bonus (negative: becomes rarer). */
const RARITY_SHIFT: Record<Rarity, number> = { common: -0.4, uncommon: 0.2, rare: 0.6, epic: 1, legendary: 1.3, mythic: 1.5 };

/** Slot distribution when no kind is requested. */
const KIND_WEIGHTS: readonly (readonly [ItemKind, number])[] = [
  ['weapon', 22],
  ['helm', 13],
  ['armor', 13],
  ['gloves', 13],
  ['boots', 13],
  ['amulet', 10],
  ['ring', 16],
];

/** Weights of the base tiers that are eligible at an item level, best tier first. */
const TIER_WEIGHTS = [6, 2, 1];

export const MAX_ITEM_LEVEL = 60;

export function rarityIndex(rarity: Rarity): number {
  return RARITIES.indexOf(rarity);
}

/**
 * Effective weights after magic find and loot quality.
 * `magicFind` is the stat fraction (0 = none, 0.5 = +50 %); `lootQuality` is a multiplier (1 = neutral, values
 * <= 0 are treated as 1). The combined bonus is (1 + magicFind) × lootQuality − 1.
 */
export function shiftRarityWeights(
  weights: Partial<Record<Rarity, number>>,
  magicFind: number,
  lootQuality: number,
  minRarity?: Rarity,
): Record<Rarity, number> {
  const quality = lootQuality > 0 ? lootQuality : 1;
  const bonus = Math.max(-0.9, (1 + Math.max(-0.9, magicFind)) * quality - 1);
  const min = minRarity ? rarityIndex(minRarity) : 0;
  const out = {} as Record<Rarity, number>;
  for (let i = 0; i < RARITIES.length; i++) {
    const r = RARITIES[i] as Rarity;
    const w = Math.max(0, weights[r] ?? 0);
    out[r] = i < min ? 0 : w * Math.max(0.05, 1 + bonus * RARITY_SHIFT[r]);
  }
  return out;
}

export function rollRarity(
  rng: Rng,
  weights: Partial<Record<Rarity, number>>,
  magicFind: number,
  lootQuality: number,
  minRarity?: Rarity,
): Rarity {
  const shifted = shiftRarityWeights(weights, magicFind, lootQuality, minRarity);
  const picked = rng.weighted(RARITIES, (r) => shifted[r]);
  return picked ?? minRarity ?? 'common';
}

/** Weapon families of a class (ClassDef when registered, otherwise the shared constant). */
export function classWeaponFamilies(classId: ClassId): readonly WeaponFamilyId[] {
  return DB.classes.find(classId)?.weapons ?? CLASS_WEAPONS[classId] ?? [];
}

export function baseUsableBy(base: ItemBaseDef, classId: ClassId): boolean {
  if (base.classes && !base.classes.includes(classId)) return false;
  if (base.weaponFamily && !classWeaponFamilies(classId).includes(base.weaponFamily)) return false;
  return true;
}

export function uniqueUsableBy(unique: UniqueItemDef, classId: ClassId): boolean {
  if (unique.classes && !unique.classes.includes(classId)) return false;
  const base = DB.itemBases.find(unique.base);
  return !!base && baseUsableBy(base, classId);
}

/** 15-character item uid drawn from the Rng (two 32-bit draws, base 36). */
export function rollUid(rng: Rng): string {
  return 'i' + rng.u32().toString(36).padStart(7, '0') + rng.u32().toString(36).padStart(7, '0');
}

function ilvlT(ilvl: number): number {
  const t = (ilvl - 1) / (MAX_ITEM_LEVEL - 1);
  return t < 0 ? 0 : t > 1.25 ? 1.25 : t;
}

/** Value of a [min, max]@ilvl1 … [min, max]@ilvl60 range at `ilvl` with roll quality q in [floor, 1). */
function rollRange(rng: Rng, lo: readonly [number, number], hi: readonly [number, number], ilvl: number, floor: number): number {
  const t = ilvlT(ilvl);
  const min = lo[0] + (hi[0] - lo[0]) * t;
  const max = lo[1] + (hi[1] - lo[1]) * t;
  const q = floor + (1 - floor) * rng.next();
  return min + (max - min) * q;
}

function rollImplicits(rng: Rng, ranges: readonly StatRange[], ilvl: number, floor: number): StatMod[] {
  const out: StatMod[] = [];
  for (const r of ranges) out.push({ stat: r.stat, op: r.op, value: roundStatValue(r.stat, r.op, rollRange(rng, r.lo, r.hi, ilvl, floor)) });
  return out;
}

function rollAffixValue(rng: Rng, def: AffixDef, ilvl: number, rarity: Rarity): number {
  return roundStatValue(def.stat, def.op, rollRange(rng, def.lo, def.hi, ilvl, ROLL_FLOOR[rarity]));
}

/** Affixes that may roll on an item of this kind / rarity for this class. */
export function affixPool(kind: ItemKind, classId: ClassId, rarity: Rarity): AffixDef[] {
  const ri = rarityIndex(rarity);
  const out: AffixDef[] = [];
  for (const a of DB.affixes.all()) {
    if (!a.kinds.includes(kind)) continue;
    if (a.classes && !a.classes.includes(classId)) continue;
    if (a.minRarity && rarityIndex(a.minRarity) > ri) continue;
    if (a.weight <= 0) continue;
    out.push(a);
  }
  return out;
}

function rollAffixes(
  rng: Rng,
  kind: ItemKind,
  classId: ClassId,
  rarity: Rarity,
  ilvl: number,
  count: number,
  fixed: readonly string[] | undefined,
): ItemInstance['affixes'] {
  const out: ItemInstance['affixes'] = [];
  const usedStats = new Set<string>();
  let prefixes = 0;
  let suffixes = 0;
  const take = (def: AffixDef): void => {
    usedStats.add(def.stat);
    if (def.type === 'prefix') prefixes++;
    else suffixes++;
    out.push({ id: def.id, stat: def.stat, op: def.op, value: rollAffixValue(rng, def, ilvl, rarity) });
  };
  if (fixed) {
    for (const id of fixed) {
      const def = DB.affixes.find(id);
      if (def && !usedStats.has(def.stat)) take(def);
    }
  }
  if (out.length >= count) return out;
  const pool = affixPool(kind, classId, rarity);
  const maxPerType = Math.ceil(count / 2);
  while (out.length < count) {
    const free = pool.filter((a) => !usedStats.has(a.stat));
    if (free.length === 0) break;
    const want = prefixes >= maxPerType ? 'suffix' : suffixes >= maxPerType ? 'prefix' : null;
    let candidates = want ? free.filter((a) => a.type === want) : free;
    if (candidates.length === 0) candidates = free;
    const pick = rng.weighted(candidates, (a) => a.weight);
    if (!pick) break;
    take(pick);
  }
  return out;
}

/** Pick a base of `kind` for the class: uniform over groups (weapon family / armour weight / single base), then by tier. */
function pickBase(rng: Rng, kind: ItemKind, classId: ClassId, ilvl: number): ItemBaseDef {
  const groups = new Map<string, ItemBaseDef[]>();
  for (const b of DB.itemBases.all()) {
    if (b.kind !== kind || !baseUsableBy(b, classId)) continue;
    const key = b.weaponFamily ?? b.weight ?? b.id;
    const g = groups.get(key);
    if (g) g.push(b);
    else groups.set(key, [b]);
  }
  if (groups.size === 0) throw new Error(`[loot] no item base of kind "${kind}" for class "${classId}"`);
  const group = rng.pick(Array.from(groups.values()));
  const sorted = group.slice().sort((a, b) => (b.minIlvl ?? 1) - (a.minIlvl ?? 1));
  const eligible = sorted.filter((b) => (b.minIlvl ?? 1) <= ilvl);
  if (eligible.length === 0) return sorted[sorted.length - 1] as ItemBaseDef;
  return rng.weighted(eligible, (b) => TIER_WEIGHTS[eligible.indexOf(b)] ?? 1) ?? (eligible[0] as ItemBaseDef);
}

/**
 * Weapon bases of the class that open between two class levels (base tiers by `minIlvl`: forged items and quest
 * rewards have the class level as item level). In the order of the class's weapon families.
 */
export function weaponTierUnlocks(classId: ClassId, fromLevel: number, toLevel: number): ItemBaseDef[] {
  const families = classWeaponFamilies(classId);
  return DB.itemBases
    .all()
    .filter((b) => b.kind === 'weapon' && baseUsableBy(b, classId) && (b.minIlvl ?? 1) > fromLevel && (b.minIlvl ?? 1) <= toLevel)
    .sort((a, b) => (a.minIlvl ?? 1) - (b.minIlvl ?? 1) || families.indexOf(a.weaponFamily!) - families.indexOf(b.weaponFamily!));
}

/** Random equipment slot (weighted); only slots for which the class has at least one base are considered. */
function pickKind(rng: Rng, classId: ClassId): ItemKind {
  const present = new Set<ItemKind>();
  for (const b of DB.itemBases.all()) if (b.kind !== 'artifact' && baseUsableBy(b, classId)) present.add(b.kind);
  const picked = rng.weighted(KIND_WEIGHTS, (k) => (present.has(k[0]) ? k[1] : 0));
  if (!picked) throw new Error(`[loot] no item base for class "${classId}"`);
  return picked[0];
}

export interface UniqueFilter {
  classId: ClassId;
  kind?: ItemKind;
  region?: RegionId;
  boss?: string;
  difficulty?: number;
  ngPlus?: boolean;
}

/** Uniques of `rarity` that may drop in this context. */
export function uniqueCandidates(rarity: 'legendary' | 'mythic', f: UniqueFilter): UniqueItemDef[] {
  const out: UniqueItemDef[] = [];
  for (const u of DB.uniques.all()) {
    if (u.rarity !== rarity) continue;
    if (!uniqueUsableBy(u, f.classId)) continue;
    if (f.kind && DB.itemBases.find(u.base)?.kind !== f.kind) continue;
    if (u.region && u.region !== f.region) continue;
    if (u.boss && u.boss !== f.boss) continue;
    if (u.minDifficulty !== undefined && (f.difficulty ?? 0) < u.minDifficulty) continue;
    if (u.ngPlus && !f.ngPlus) continue;
    out.push(u);
  }
  return out;
}

export interface GenerateOptions {
  classId: ClassId;
  ilvl: number;
  /** Exact rarity (legendary / mythic fall back as described in the module header). */
  rarity: Rarity;
  kind?: ItemKind;
  /** Force an item base (crafting, starter gear). Ignored for uniques. */
  base?: string;
  /** Force a unique (drop restrictions are not checked). */
  unique?: string;
  region?: RegionId;
  boss?: string;
  difficulty?: number;
  ngPlus?: boolean;
}

function makeUnique(rng: Rng, u: UniqueItemDef, opts: GenerateOptions): ItemInstance {
  const base = DB.itemBases.get(u.base);
  const ilvl = Math.max(1, Math.round(opts.ilvl));
  const count = AFFIX_COUNT[u.rarity][1];
  const item: ItemInstance = {
    uid: rollUid(rng),
    base: base.id,
    rarity: u.rarity,
    ilvl,
    implicit: rollImplicits(rng, base.implicit, ilvl, ROLL_FLOOR[u.rarity]),
    affixes: rollAffixes(rng, base.kind, opts.classId, u.rarity, ilvl, count, u.fixedAffixes),
    unique: u.id,
    power: u.power,
    upgrade: 0,
    isNew: true,
  };
  if (u.set) item.set = u.set;
  return item;
}

/** Generate one piece of equipment of an exact rarity. */
export function generateItem(rng: Rng, opts: GenerateOptions): ItemInstance {
  if (opts.unique) return makeUnique(rng, DB.uniques.get(opts.unique), opts);
  if (opts.kind === 'artifact') return generateArtifact(rng, { rarity: opts.rarity, region: opts.region, ilvl: opts.ilvl });

  let rarity = opts.rarity;
  if ((rarity === 'legendary' || rarity === 'mythic') && !opts.base) {
    let pool = uniqueCandidates(rarity, opts);
    if (pool.length === 0 && rarity === 'mythic') pool = uniqueCandidates('legendary', opts);
    if (pool.length > 0) return makeUnique(rng, rng.pick(pool), opts);
    rarity = 'epic';
  } else if (rarity === 'legendary' || rarity === 'mythic') {
    rarity = 'epic'; // a forced base cannot become a unique
  }

  const ilvl = Math.max(1, Math.round(opts.ilvl));
  let base: ItemBaseDef;
  if (opts.base) base = DB.itemBases.get(opts.base);
  else {
    base = pickBase(rng, opts.kind ?? pickKind(rng, opts.classId), opts.classId, ilvl);
  }
  const range = AFFIX_COUNT[rarity];
  const count = rng.int(range[0], range[1]);
  return {
    uid: rollUid(rng),
    base: base.id,
    rarity,
    ilvl,
    implicit: rollImplicits(rng, base.implicit, ilvl, 0),
    affixes: rollAffixes(rng, base.kind, opts.classId, rarity, ilvl, count, undefined),
    upgrade: 0,
    isNew: true,
  };
}

/** Re-roll the values of all affixes (ids stay) — Schriftrolle der Neuschmiedung. */
export function rerollAffixValues(rng: Rng, item: ItemInstance): void {
  for (const a of item.affixes) {
    const def = DB.affixes.find(a.id);
    if (def) a.value = rollAffixValue(rng, def, item.ilvl, item.rarity);
  }
}

// ── Artifacts ────────────────────────────────────────────────────────────────

export function makeArtifactItem(rng: Rng, def: ArtifactDef, ilvl: number): ItemInstance {
  return {
    uid: rollUid(rng),
    base: ECONOMY.artifactBase,
    rarity: def.rarity,
    ilvl: Math.max(1, Math.round(ilvl)),
    implicit: [],
    affixes: [],
    artifact: def.id,
    artifactLevel: 0,
    identified: !def.needsIdentify,
    upgrade: 0,
    isNew: true,
  };
}

/** Artifact of (preferably) the given rarity; falls back to the nearest rarity that has a candidate. */
export function generateArtifact(rng: Rng, opts: { rarity: Rarity; region?: RegionId; ilvl: number; id?: string }): ItemInstance {
  if (opts.id) return makeArtifactItem(rng, DB.artifacts.get(opts.id), opts.ilvl);
  const usable = DB.artifacts.all().filter((a) => !a.region || a.region === opts.region);
  if (usable.length === 0) throw new Error('[loot] no artifact definitions registered');
  const want = rarityIndex(opts.rarity);
  // search order: wanted rarity, then lower rarities, then higher ones
  const order: number[] = [];
  for (let i = want; i >= 0; i--) order.push(i);
  for (let i = want + 1; i < RARITIES.length; i++) order.push(i);
  for (const ri of order) {
    const pool = usable.filter((a) => rarityIndex(a.rarity) === ri);
    if (pool.length > 0) return makeArtifactItem(rng, rng.pick(pool), opts.ilvl);
  }
  return makeArtifactItem(rng, rng.pick(usable), opts.ilvl);
}

// ── Prices ───────────────────────────────────────────────────────────────────

/** Merchant price in run shards. */
export function shopPrice(item: ItemInstance): number {
  const base = ECONOMY.shopBase[item.rarity] ?? ECONOMY.shopBase.common;
  const price = base * (1 + item.ilvl / MAX_ITEM_LEVEL) * (item.artifact ? 1.2 : 1);
  return Math.max(1, Math.round(price / 5) * 5);
}

// ── Service ──────────────────────────────────────────────────────────────────

function rollArtifact(rng: Rng, opts: Parameters<LootService['rollArtifact']>[1]): ItemInstance {
  if (opts.id) return generateArtifact(rng, { rarity: 'common', region: opts.region, ilvl: opts.ilvl, id: opts.id });
  const rarity = rollRarity(rng, opts.rarityWeights, opts.magicFind, 1);
  return generateArtifact(rng, { rarity, region: opts.region, ilvl: opts.ilvl });
}

function rollItem(rng: Rng, opts: LootRollOptions): ItemInstance {
  if (opts.kind === 'artifact' && !opts.unique) {
    return rollArtifact(rng, { rarityWeights: opts.rarityWeights, magicFind: opts.magicFind, region: opts.region, ilvl: opts.ilvl });
  }
  const rarity = opts.unique
    ? DB.uniques.get(opts.unique).rarity
    : rollRarity(rng, opts.rarityWeights, opts.magicFind, opts.lootQuality, opts.minRarity);
  return generateItem(rng, {
    classId: opts.classId,
    ilvl: opts.ilvl,
    rarity,
    kind: opts.kind,
    unique: opts.unique,
    region: opts.region,
    boss: opts.boss,
    difficulty: opts.difficulty,
    ngPlus: opts.ngPlus,
  });
}

/** The service has no state and its methods do not depend on `this` (safe to destructure). */
export function createLootService(): LootService {
  return { rollItem, rollArtifact, price: shopPrice };
}

/** Shared stateless instance for meta code that needs to roll items (rewards, crafting, starter gear). */
export const LOOT: LootService = createLootService();

export { itemName, itemKind, itemIcon, itemStatsLines, itemPower, sellValue, salvageYield, itemStatTotals } from './items';
export type { ItemLine } from './items';
