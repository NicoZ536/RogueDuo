/** Item display and value helpers (names, tooltip lines, power score, sell / salvage values). */
import type { ItemKind, Rarity } from '../shared/ids';
import { DB } from '../data/registry';
import type { ItemBaseDef, ItemInstance, ModBundle, StatId, StatMod, StatOp } from '../data/types';
import { ECONOMY } from '../data/content/items/economy';
import { formatStatMod, roundStatValue } from './stat_text';

/** Implicit stats grow by 8 % per smith upgrade level (same rule as the simulation). */
export const UPGRADE_IMPLICIT_SCALE = 0.08;
export const MAX_UPGRADE = 10;

export function itemBase(item: ItemInstance): ItemBaseDef | undefined {
  return DB.itemBases.find(item.base);
}

export function itemKind(item: ItemInstance): ItemKind {
  if (item.artifact) return 'artifact';
  return itemBase(item)?.kind ?? 'weapon';
}

/** Decline an adjective stem for a noun without article: "Lodernd" + n -> "Loderndes". */
export function declinePrefix(stem: string, gender: ItemBaseDef['gender']): string {
  switch (gender) {
    case 'm':
      return stem + 'er';
    case 'f':
    case 'pl':
      return stem + 'e';
    case 'n':
      return stem + 'es';
    default:
      return stem;
  }
}

/** German display name: unique name, artifact name, or "<Prefix> <Base> <Suffix>". */
export function itemName(item: ItemInstance): string {
  if (item.artifact) {
    if (item.identified === false) return 'Unbekanntes Artefakt';
    return DB.artifacts.find(item.artifact)?.name ?? 'Artefakt';
  }
  if (item.unique) {
    const u = DB.uniques.find(item.unique);
    if (u) return u.name;
  }
  const base = itemBase(item);
  if (!base) return 'Unbekannter Gegenstand';
  let prefix = '';
  let suffix = '';
  for (const a of item.affixes) {
    const def = DB.affixes.find(a.id);
    if (!def) continue;
    if (def.type === 'prefix' && !prefix) prefix = declinePrefix(def.name, base.gender);
    else if (def.type === 'suffix' && !suffix) suffix = def.name;
  }
  let name = base.name;
  if (prefix) name = base.gender ? `${prefix} ${name}` : `${name} (${prefix})`;
  if (suffix) name = `${name} ${suffix}`;
  return name;
}

export function itemIcon(item: ItemInstance): string {
  if (item.artifact) {
    if (item.identified === false) return 'question';
    return DB.artifacts.find(item.artifact)?.icon ?? 'relic';
  }
  const base = itemBase(item);
  if (!base) return 'question';
  // uniques tint the base glyph with their rarity colour
  return item.unique ? `${base.icon.split(':')[0]}:${item.rarity}` : base.icon;
}

/** Implicit value after smith upgrades. */
export function implicitValue(item: ItemInstance, mod: StatMod): number {
  return roundStatValue(mod.stat, mod.op, mod.value * (1 + UPGRADE_IMPLICIT_SCALE * (item.upgrade || 0)));
}

export interface StatTotal {
  stat: StatId;
  op: StatOp;
  value: number;
}

function addTotal(map: Map<string, StatTotal>, stat: StatId, op: StatOp, value: number): void {
  const key = stat + '|' + op;
  const cur = map.get(key);
  if (cur) cur.value += value;
  else map.set(key, { stat, op, value });
}
function addBundleStats(map: Map<string, StatTotal>, bundle: ModBundle | undefined, times = 1): void {
  if (!bundle?.stats) return;
  for (const s of bundle.stats) addTotal(map, s.stat, s.op, s.value * times);
}

/**
 * Sum of all numeric stat modifiers an item contributes on its own (implicit incl. upgrades, affixes, enchant,
 * weapon mods, legendary power, artifact incl. levels). Set bonuses and triggers are not numeric and not included.
 * Key: `${stat}|${op}`.
 */
export function itemStatTotals(item: ItemInstance): Map<string, StatTotal> {
  const map = new Map<string, StatTotal>();
  for (const m of item.implicit) addTotal(map, m.stat, m.op, implicitValue(item, m));
  for (const a of item.affixes) addTotal(map, a.stat, a.op, a.value);
  if (item.enchant) addBundleStats(map, DB.enchants.find(item.enchant)?.bundle);
  if (item.weaponMods) for (const id of item.weaponMods) addBundleStats(map, DB.weaponMods.find(id)?.bundle);
  if (item.power) addBundleStats(map, DB.legendaryPowers.find(item.power)?.bundle);
  if (item.artifact && item.identified !== false) {
    const def = DB.artifacts.find(item.artifact);
    if (def) {
      addBundleStats(map, def.bundle);
      addBundleStats(map, def.perLevel, item.artifactLevel ?? 0);
    }
  }
  return map;
}

export interface ItemLine {
  kind: 'implicit' | 'affix' | 'enchant' | 'mod' | 'power' | 'set' | 'setBonus' | 'artifact' | 'note' | 'lore';
  text: string;
  /** Heading for power / enchant / mod / set lines. */
  title?: string;
  /** Set bonus lines: whether the bonus is currently active (only when `setCounts` was passed). */
  active?: boolean;
}

/**
 * Tooltip lines in display order. Pass `setCounts` (set id -> equipped pieces, see inventory.equippedSetCounts)
 * to mark active set bonuses.
 */
export function itemStatsLines(item: ItemInstance, setCounts?: Record<string, number>): ItemLine[] {
  const lines: ItemLine[] = [];
  if (item.artifact) {
    const def = DB.artifacts.find(item.artifact);
    if (item.identified === false) {
      lines.push({ kind: 'note', text: 'Nicht identifiziert – bringe das Artefakt zum Artefaktmeister oder nutze eine Schriftrolle der Identifikation.' });
      return lines;
    }
    if (def) {
      lines.push({ kind: 'artifact', title: def.name, text: def.desc });
      lines.push({ kind: 'note', text: `Artefaktstufe ${item.artifactLevel ?? 0} / ${def.maxLevel}` });
      if (def.resonance) {
        const partner = DB.artifacts.find(def.resonance.with);
        lines.push({ kind: 'note', title: 'Resonanz', text: `Mit ${partner?.name ?? def.resonance.with}: ${def.resonance.desc}` });
      }
      for (const other of DB.artifacts.all()) {
        if (other.resonance?.with === def.id) lines.push({ kind: 'note', title: 'Resonanz', text: `Mit ${other.name}: ${other.resonance.desc}` });
      }
      lines.push({ kind: 'lore', text: def.lore });
    }
    return lines;
  }
  for (const m of item.implicit) lines.push({ kind: 'implicit', text: formatStatMod({ stat: m.stat, op: m.op, value: implicitValue(item, m) }) });
  for (const a of item.affixes) lines.push({ kind: 'affix', text: formatStatMod(a) });
  if (item.enchant) {
    const e = DB.enchants.find(item.enchant);
    if (e) lines.push({ kind: 'enchant', title: `Verzauberung: ${e.name}`, text: e.desc });
  }
  if (item.weaponMods) {
    for (const id of item.weaponMods) {
      const m = DB.weaponMods.find(id);
      if (m) lines.push({ kind: 'mod', title: `Waffenmod: ${m.name}`, text: m.desc });
    }
  }
  if (item.power) {
    const p = DB.legendaryPowers.find(item.power);
    if (p) lines.push({ kind: 'power', title: p.name, text: p.desc });
  }
  if (item.set) {
    const set = DB.sets.find(item.set);
    if (set) {
      const have = setCounts?.[set.id];
      lines.push({ kind: 'set', title: set.name, text: have === undefined ? `Set (${set.pieces.length} Teile)` : `Set (${have} / ${set.pieces.length} Teile)` });
      for (const b of set.bonuses) lines.push({ kind: 'setBonus', text: b.desc, active: have !== undefined ? have >= b.count : undefined });
    }
  }
  if (item.upgrade > 0) lines.push({ kind: 'note', text: `Aufgewertet: +${item.upgrade}` });
  const lore = (item.unique && DB.uniques.find(item.unique)?.lore) || itemBase(item)?.desc;
  if (lore) lines.push({ kind: 'lore', text: lore });
  return lines;
}

const RARITY_POWER: Record<Rarity, number> = { common: 1, uncommon: 1.15, rare: 1.35, epic: 1.6, legendary: 2, mythic: 2.4 };

/** Rough item score for sorting and "is this an upgrade?" hints (not a balance value). */
export function itemPower(item: ItemInstance): number {
  let score = (10 + item.ilvl * 6) * (RARITY_POWER[item.rarity] ?? 1) * (1 + 0.05 * (item.upgrade || 0));
  score += (item.artifactLevel ?? 0) * 12;
  if (item.enchant) score += 15;
  score += (item.weaponMods?.length ?? 0) * 10;
  return Math.round(score);
}

/** Gold when sold to a hub merchant. */
export function sellValue(item: ItemInstance): number {
  const base = ECONOMY.sellBase[item.rarity] ?? ECONOMY.sellBase.common;
  return Math.max(1, Math.round(base * (1 + item.ilvl / 20) * (1 + 0.1 * (item.upgrade || 0))));
}

/** Share of the materials spent on smith upgrades that salvaging returns (before the smith bonus). */
export const SALVAGE_UPGRADE_SHARE = 0.4;

/**
 * Materials gained by salvaging (deterministic, so the UI can preview it exactly). The first material scales
 * with item level; smith upgrades return a rounded-down share of the very materials they cost, so an upgrade
 * never turns cheap materials into rare ones. `bonus` is the multiplier from the 'smith.salvage.bonus' feature.
 */
export function salvageYield(item: ItemInstance, bonus = 1): Record<string, number> {
  const out: Record<string, number> = {};
  if (item.artifact) {
    const n = ECONOMY.salvageArtifact.byRarity[item.rarity] ?? 1;
    out[ECONOMY.salvageArtifact.id] = Math.max(1, Math.round((n + (item.artifactLevel ?? 0)) * bonus));
    return out;
  }
  const table = ECONOMY.salvage[item.rarity] ?? ECONOMY.salvage.common;
  table.forEach((entry, i) => {
    const mid = (entry.count[0] + entry.count[1]) / 2;
    const amount = i === 0 ? mid * (1 + item.ilvl / ECONOMY.salvageIlvlDivisor) : mid;
    out[entry.id] = (out[entry.id] ?? 0) + Math.max(1, Math.round(amount * bonus));
  });
  const spent: Record<string, number> = {};
  for (const step of ECONOMY.upgrade.slice(0, item.upgrade || 0)) for (const m of step.materials) spent[m.id] = (spent[m.id] ?? 0) + m.count;
  for (const id of Object.keys(spent)) {
    const back = Math.floor((spent[id] as number) * SALVAGE_UPGRADE_SHARE * bonus);
    if (back > 0) out[id] = (out[id] ?? 0) + back;
  }
  return out;
}
