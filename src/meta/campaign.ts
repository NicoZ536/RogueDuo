/**
 * Shared campaign state: creation, merge (co-op session start) and read helpers.
 *
 * mergeCampaigns is a join in a semilattice — associative, commutative and idempotent — so it does not matter
 * who merges with whom, in which order, or how often (tests/unit/meta/campaign.test.ts checks the laws):
 *  - id: lexicographically smaller id (both devices end up with the same shared id)
 *  - flags / lore / seenEvents / seenCutscenes / expeditions / difficulties / trophies: sorted union
 *  - hubLevels, bossKills, bestiary, ngPlusLevel, stats counters: maximum; stats.fastestBoss: minimum
 *  - decisions (decision dialog -> option flag that counts, src/data/decisions.ts): union; of two answers the newer
 *    one (highest `decisionRevs`), then the lexicographically smaller option id — the flags of both options stay
 *  - pact: (level, xp) by lexicographic maximum, bonusPoints maximum, talents = newest allocation
 *    (highest `rev`, then more ranks, then a canonical string comparison)
 *  - quests: furthest progress — higher completion count, then done > ready > active, then per-objective maximum
 */
import { HUB_BUILDING_IDS } from '../shared/ids';
import type { RegionId } from '../shared/ids';
import { optionOf } from '../data/decisions';
import { DB } from '../data/registry';
import { FEATURE, HUB_START_LEVELS } from '../data/content/hub/config';
import type { CampaignState, QuestState } from '../save/schema';
import type { CampaignView } from '../sim/api';
import { hasFeature } from './features';

export const FLAG_NGPLUS = 'ngplus_unlocked';

export function createCampaign(id: string): CampaignState {
  return {
    id,
    flags: [],
    hubLevels: { ...HUB_START_LEVELS },
    quests: {},
    lore: [],
    bestiary: {},
    seenEvents: [],
    seenCutscenes: [],
    expeditions: [],
    bossKills: {},
    difficulties: [],
    ngPlusLevel: 0,
    pact: { level: 1, xp: 0, talents: {}, bonusPoints: 0, rev: 0 },
    decisions: {},
    decisionRevs: {},
    trophies: [],
    stats: { expeditions: 0, successes: 0, synergies: 0, revives: 0, fastestBoss: {} },
  };
}

// ── merge helpers ────────────────────────────────────────────────────────────

function union(a: readonly string[] | undefined, b: readonly string[] | undefined): string[] {
  const set = new Set<string>(a ?? []);
  if (b) for (const s of b) set.add(s);
  return Array.from(set).sort();
}

function mergeNumbers(a: Record<string, number> | undefined, b: Record<string, number> | undefined, pick: (x: number, y: number) => number): Record<string, number> {
  const out: Record<string, number> = {};
  const keys = union(Object.keys(a ?? {}), Object.keys(b ?? {}));
  for (const k of keys) {
    const x = a?.[k];
    const y = b?.[k];
    out[k] = x === undefined ? (y as number) : y === undefined ? x : pick(x, y);
  }
  return out;
}

function canonicalRecord(rec: Record<string, number>): string {
  return Object.keys(rec)
    .sort()
    .map((k) => `${k}:${rec[k]}`)
    .join(',');
}
function sumValues(rec: Record<string, number>): number {
  let n = 0;
  for (const k of Object.keys(rec)) n += rec[k] as number;
  return n;
}

type Pact = CampaignState['pact'];
/** > 0 when `a`'s talent allocation wins over `b`'s. */
function comparePactTalents(a: Pact, b: Pact): number {
  const ra = a.rev ?? 0;
  const rb = b.rev ?? 0;
  if (ra !== rb) return ra - rb;
  const sa = sumValues(a.talents);
  const sb = sumValues(b.talents);
  if (sa !== sb) return sa - sb;
  const ca = canonicalRecord(a.talents);
  const cb = canonicalRecord(b.talents);
  return ca < cb ? -1 : ca > cb ? 1 : 0;
}

function mergePact(a: Pact, b: Pact): Pact {
  const levelFrom = a.level !== b.level ? (a.level > b.level ? a : b) : a.xp >= b.xp ? a : b;
  const talentsFrom = comparePactTalents(a, b) >= 0 ? a : b;
  return {
    level: levelFrom.level,
    xp: levelFrom.xp,
    talents: { ...talentsFrom.talents },
    bonusPoints: Math.max(a.bonusPoints, b.bonusPoints),
    rev: talentsFrom.rev ?? 0,
  };
}

const QUEST_RANK: Record<QuestState['state'], number> = { active: 0, ready: 1, done: 2 };

function cloneQuest(q: QuestState): QuestState {
  const out: QuestState = { progress: q.progress.slice(), state: q.state };
  if (q.times !== undefined) out.times = q.times;
  return out;
}

export function mergeQuestState(a: QuestState, b: QuestState): QuestState {
  const ta = a.times ?? 0;
  const tb = b.times ?? 0;
  if (ta !== tb) return cloneQuest(ta > tb ? a : b);
  const ra = QUEST_RANK[a.state] ?? 0;
  const rb = QUEST_RANK[b.state] ?? 0;
  if (ra !== rb) return cloneQuest(ra > rb ? a : b);
  const n = Math.max(a.progress.length, b.progress.length);
  const progress: number[] = [];
  for (let i = 0; i < n; i++) progress.push(Math.max(a.progress[i] ?? 0, b.progress[i] ?? 0));
  const out: QuestState = { progress, state: a.state };
  if (a.times !== undefined || b.times !== undefined) out.times = ta;
  return out;
}

/** Merge two campaigns into a new one (inputs are not modified). See the module header for the rules. */
export function mergeCampaigns(a: CampaignState, b: CampaignState): CampaignState {
  const hubLevels = mergeNumbers(a.hubLevels, b.hubLevels, Math.max) as CampaignState['hubLevels'];
  for (const id of HUB_BUILDING_IDS) if (hubLevels[id] === undefined) hubLevels[id] = 0;

  const quests: Record<string, QuestState> = {};
  for (const id of union(Object.keys(a.quests), Object.keys(b.quests))) {
    const qa = a.quests[id];
    const qb = b.quests[id];
    quests[id] = qa && qb ? mergeQuestState(qa, qb) : cloneQuest((qa ?? qb) as QuestState);
  }

  const decisions: Record<string, string> = {};
  for (const id of union(Object.keys(a.decisions), Object.keys(b.decisions))) {
    const da = a.decisions[id];
    const db = b.decisions[id];
    const newer = (a.decisionRevs?.[id] ?? 0) - (b.decisionRevs?.[id] ?? 0);
    decisions[id] = da === undefined ? (db as string) : db === undefined ? da : newer !== 0 ? (newer > 0 ? da : db) : da <= db ? da : db;
  }

  return {
    id: a.id <= b.id ? a.id : b.id,
    flags: union(a.flags, b.flags),
    hubLevels,
    quests,
    lore: union(a.lore, b.lore),
    bestiary: mergeNumbers(a.bestiary, b.bestiary, Math.max),
    seenEvents: union(a.seenEvents, b.seenEvents),
    seenCutscenes: union(a.seenCutscenes, b.seenCutscenes),
    expeditions: union(a.expeditions, b.expeditions),
    bossKills: mergeNumbers(a.bossKills, b.bossKills, Math.max),
    difficulties: union(a.difficulties, b.difficulties),
    ngPlusLevel: Math.max(a.ngPlusLevel, b.ngPlusLevel),
    pact: mergePact(a.pact, b.pact),
    decisions,
    decisionRevs: mergeNumbers(a.decisionRevs, b.decisionRevs, Math.max),
    trophies: union(a.trophies, b.trophies),
    stats: {
      expeditions: Math.max(a.stats.expeditions, b.stats.expeditions),
      successes: Math.max(a.stats.successes, b.stats.successes),
      synergies: Math.max(a.stats.synergies, b.stats.synergies),
      revives: Math.max(a.stats.revives, b.stats.revives),
      fastestBoss: mergeNumbers(a.stats.fastestBoss, b.stats.fastestBoss, Math.min),
    },
  };
}

/** Canonical form (sorted, de-duplicated lists): mergeCampaigns(c, c) deep-equals canonicalCampaign(c). */
export function canonicalCampaign(c: CampaignState): CampaignState {
  return mergeCampaigns(c, c);
}

// ── views & helpers ──────────────────────────────────────────────────────────

export function toCampaignView(c: CampaignState): CampaignView {
  return {
    flags: c.flags.slice(),
    hubLevels: { ...c.hubLevels },
    coopTalents: { ...c.pact.talents },
    lore: c.lore.slice(),
    seenEvents: c.seenEvents.slice(),
    ngPlusLevel: c.ngPlusLevel,
    seenCutscenes: c.seenCutscenes.slice(),
    decisions: { ...c.decisions },
  };
}

export function hasFlag(c: CampaignState, flag: string): boolean {
  return c.flags.includes(flag);
}

/** Adds a flag; returns true when it was new. */
export function setFlag(c: CampaignState, flag: string): boolean {
  // unlocking Ewige Finsternis starts its first cycle
  if (flag === FLAG_NGPLUS && c.ngPlusLevel < 1) c.ngPlusLevel = 1;
  // the option of a story decision taken last is the one that counts (also when its flag was held before)
  const o = flag ? optionOf(flag) : undefined;
  if (o && o.option === flag && c.decisions[o.decision.id] !== flag) {
    const id = o.decision.id;
    c.decisions[id] = flag;
    // … and a partner who was away meanwhile must not bring the old answer back
    const revs = (c.decisionRevs ??= {});
    revs[id] = (revs[id] ?? 0) + 1;
  }
  if (!flag || c.flags.includes(flag)) return false;
  c.flags.push(flag);
  return true;
}

function addUnique(list: string[], id: string): boolean {
  if (!id || list.includes(id)) return false;
  list.push(id);
  return true;
}
export { addUnique as addToList };

export function regionUnlocked(c: CampaignState, regionId: RegionId): boolean {
  const region = DB.regions.find(regionId);
  if (!region) return false;
  return !region.unlockFlag || hasFlag(c, region.unlockFlag);
}

/** All story expeditions of the region are completed. */
export function regionCompleted(c: CampaignState, regionId: RegionId): boolean {
  const region = DB.regions.find(regionId);
  if (!region || region.expeditions.length === 0) return false;
  return region.expeditions.every((e) => hasFlag(c, e.completeFlag) || c.expeditions.includes(e.id));
}

/**
 * Can this expedition be started? Story expeditions need their `requiresFlag`; 'free' expeditions need the
 * portal feature 'portal.free' and a completed region.
 */
export function expeditionAvailable(c: CampaignState, regionId: RegionId, expeditionId: string): boolean {
  if (!regionUnlocked(c, regionId)) return false;
  const region = DB.regions.get(regionId);
  if (expeditionId === 'free') return hasFeature(c, FEATURE.PORTAL_FREE) && regionCompleted(c, regionId);
  const exp = region.expeditions.find((e) => e.id === expeditionId);
  if (!exp) return false;
  return !exp.requiresFlag || hasFlag(c, exp.requiresFlag);
}

export function difficultyUnlocked(c: CampaignState, difficultyId: string): boolean {
  const def = DB.difficulties.find(difficultyId);
  if (!def) return false;
  if (c.difficulties.includes(difficultyId)) return true;
  if (def.ngPlus && c.ngPlusLevel < 1 && !hasFlag(c, FLAG_NGPLUS)) return false;
  return !def.unlockFlag || hasFlag(c, def.unlockFlag);
}

/** Record every difficulty whose conditions are met in `campaign.difficulties`. Returns newly unlocked ids. */
export function refreshDifficulties(c: CampaignState): string[] {
  const added: string[] = [];
  for (const def of DB.difficulties.all()) {
    if (!c.difficulties.includes(def.id) && difficultyUnlocked(c, def.id)) {
      c.difficulties.push(def.id);
      added.push(def.id);
    }
  }
  return added;
}
