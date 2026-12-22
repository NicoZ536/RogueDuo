/** Applying RewardDefs (quests, events, dialog choices, achievements) to a profile. */
import type { ClassId } from '../shared/ids';
import type { Rng } from '../shared/rng';
import { DB } from '../data/registry';
import type { ItemInstance, RewardDef } from '../data/types';
import type { Profile } from '../save/schema';
import type { LootService } from '../sim/api';
import { setFlag } from './campaign';
import { addConsumables, addMaterials } from './costs';
import { addItem } from './inventory';
import { LOOT, generateItem } from './loot';
import { addXp } from './xp';
import type { XpResult } from './xp';

export interface RewardResult {
  gold: number;
  soulShards: number;
  xp: XpResult | null;
  materials: Record<string, number>;
  consumables: Record<string, number>;
  /** Items that went into the inventory. */
  items: ItemInstance[];
  /** Items that did not fit and were put into the mailbox. */
  overflow: ItemInstance[];
  talentPoints: number;
  characterPoints: number;
  coopPoints: number;
  /** Flags / lore / cosmetics that were actually new. */
  flags: string[];
  lore: string[];
  cosmetics: string[];
}

export function emptyRewardResult(): RewardResult {
  return { gold: 0, soulShards: 0, xp: null, materials: {}, consumables: {}, items: [], overflow: [], talentPoints: 0, characterPoints: 0, coopPoints: 0, flags: [], lore: [], cosmetics: [] };
}

export interface RewardOptions {
  /** Class that receives xp and for which items are rolled (default: active class). */
  classId?: ClassId | null;
  /** Session is co-op (pact xp at 100 %). */
  coop?: boolean;
  loot?: LootService;
  /** Item level for rolled reward items (default: level of the receiving character). */
  ilvl?: number;
  /** Leave out what belongs to the shared pact (co-op points, pact xp): the merged campaign already contains it. */
  skipShared?: boolean;
}

function mergeCounts(into: Record<string, number>, from: Record<string, number> | undefined): void {
  if (!from) return;
  for (const id of Object.keys(from)) {
    const n = from[id] as number;
    if (n > 0) into[id] = (into[id] ?? 0) + n;
  }
}

/** Put an item into the inventory or — when full — the mailbox, recording where it went. */
export function storeItem(profile: Profile, item: ItemInstance, result: RewardResult): void {
  item.isNew = true;
  (addItem(profile, item) === 'inventory' ? result.items : result.overflow).push(item);
}

/** Give class talent points to every character and remember them for characters created later. */
export function grantClassPoints(profile: Profile, points: number): void {
  if (points <= 0) return;
  profile.classPointsGranted = (profile.classPointsGranted ?? 0) + points;
  for (const classId of Object.keys(profile.characters) as ClassId[]) {
    const ch = profile.characters[classId];
    if (ch) ch.bonusTalentPoints += points;
  }
}

/**
 * Apply a reward and report what happened. Items are rolled for the receiving class with `rng`.
 * Quest states are NOT refreshed here (callers that set flags run quests.refreshQuests afterwards).
 */
export function applyReward(profile: Profile, reward: RewardDef, rng: Rng, opts: RewardOptions = {}, into: RewardResult = emptyRewardResult()): RewardResult {
  const classId = opts.classId ?? profile.activeClass;
  const character = classId ? profile.characters[classId] : undefined;
  if (reward.gold) {
    profile.gold += reward.gold;
    into.gold += reward.gold;
  }
  if (reward.soulShards) {
    profile.soulShards += reward.soulShards;
    into.soulShards += reward.soulShards;
  }
  if (reward.xp) {
    const xp = addXp(profile, reward.xp, { classId, coop: opts.coop, skipPact: opts.skipShared });
    into.xp = into.xp ? combineXp(into.xp, xp) : xp;
  }
  if (reward.materials) {
    addMaterials(profile, reward.materials);
    mergeCounts(into.materials, reward.materials);
  }
  if (reward.consumables) {
    addConsumables(profile, reward.consumables);
    mergeCounts(into.consumables, reward.consumables);
  }
  if (reward.items && classId) {
    const loot = opts.loot ?? LOOT;
    const ilvl = opts.ilvl ?? character?.level ?? 1;
    for (const spec of reward.items) {
      // unknown ids (content typo) degrade to a random item of the stated rarity instead of losing the reward
      const artifactId = spec.artifact && DB.artifacts.has(spec.artifact) ? spec.artifact : undefined;
      const uniqueDef = spec.unique ? DB.uniques.find(spec.unique) : undefined;
      let item: ItemInstance;
      if (spec.artifact || spec.kind === 'artifact') {
        item = artifactId ? loot.rollArtifact(rng, { rarityWeights: {}, magicFind: 0, ilvl, id: artifactId }) : generateItem(rng, { classId, ilvl, rarity: spec.rarity, kind: 'artifact' });
      } else {
        item = generateItem(rng, { classId, ilvl, rarity: uniqueDef ? uniqueDef.rarity : spec.rarity, kind: spec.kind, unique: uniqueDef?.id, ngPlus: profile.campaign.ngPlusLevel > 0, difficulty: Infinity });
      }
      storeItem(profile, item, into);
    }
  }
  if (reward.talentPoints) {
    grantClassPoints(profile, reward.talentPoints);
    into.talentPoints += reward.talentPoints;
  }
  if (reward.characterPoints) {
    profile.bonusCharacterPoints += reward.characterPoints;
    into.characterPoints += reward.characterPoints;
  }
  if (reward.coopPoints && !opts.skipShared) {
    profile.campaign.pact.bonusPoints += reward.coopPoints;
    into.coopPoints += reward.coopPoints;
  }
  if (reward.flags) for (const f of reward.flags) if (setFlag(profile.campaign, f)) into.flags.push(f);
  if (reward.lore) {
    for (const id of reward.lore) {
      if (!profile.campaign.lore.includes(id)) {
        profile.campaign.lore.push(id);
        into.lore.push(id);
      }
    }
  }
  if (reward.cosmetics) {
    for (const id of reward.cosmetics) {
      if (!profile.cosmetics.owned.includes(id)) {
        profile.cosmetics.owned.push(id);
        into.cosmetics.push(id);
      }
    }
  }
  return into;
}

export function combineXp(a: XpResult, b: XpResult): XpResult {
  const join = <T extends { from: number; to: number; gained: number } | null>(x: T, y: T): T =>
    (x && y ? { from: x.from, to: y.to, gained: x.gained + y.gained } : (x ?? y)) as T;
  return { amount: a.amount + b.amount, class: join(a.class, b.class), soul: join(a.soul, b.soul), pact: join(a.pact, b.pact) };
}
