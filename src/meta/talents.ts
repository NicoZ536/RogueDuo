/**
 * Talent rules: point pools, allocation, refund, respec, validation and saved builds.
 *
 * Pools (docs/GAME_DESIGN.md §2)
 *  - class:     class level − 1 + CharacterSave.bonusTalentPoints → trees with pool 'class' of that class
 *               (class tree, three spec trees, mods tree, passives tree); ranks in CharacterSave.talents
 *  - character: soul rank − 1 + Profile.bonusCharacterPoints → trees with pool 'character' AND 'permanent'
 *               (both draw from the same budget; permanent unlocks can never be refunded);
 *               ranks in Profile.characterTalents
 *  - coop:      pact level − 1 + pact.bonusPoints → trees with pool 'coop'; ranks in campaign.pact.talents
 *               (every change bumps pact.rev so the campaign merge keeps the newest allocation)
 *
 * Respec: 25 gold per point spent in the tree; the first reset of each tree is free (Profile.respecs).
 */
import type { ClassId } from '../shared/ids';
import { DB } from '../data/registry';
import type { AbilityDef, ModBundle, TalentNode, TalentTreeDef } from '../data/types';
import { ECONOMY } from '../data/content/items/economy';
import { FEATURE } from '../data/content/hub/config';
import type { CharacterSave, Profile } from '../save/schema';
import { featureLevel } from './features';
import { equippedItems } from './inventory';
import { fail, ok } from './result';
import type { Result } from './result';

export type PoolId = 'class' | 'character' | 'coop';
export const RESPEC_GOLD_PER_POINT = 25;
export const MAX_BUILD_NAME = 24;

export function treePool(tree: TalentTreeDef): PoolId {
  return tree.pool === 'permanent' ? 'character' : tree.pool;
}

/** Trees paid from a pool (class pool: only the trees of that class). */
export function treesOfPool(pool: PoolId, classId?: ClassId): TalentTreeDef[] {
  return DB.talentTrees.all().filter((t) => treePool(t) === pool && (pool !== 'class' || t.classId === classId));
}

export function classTrees(classId: ClassId): TalentTreeDef[] {
  return treesOfPool('class', classId);
}

/** The rank record a tree's nodes are stored in, or null when the class has no character yet. */
export function treeRanks(profile: Profile, tree: TalentTreeDef): Record<string, number> | null {
  switch (treePool(tree)) {
    case 'class':
      return (tree.classId && profile.characters[tree.classId]?.talents) || null;
    case 'character':
      return profile.characterTalents;
    case 'coop':
      return profile.campaign.pact.talents;
  }
}

function nodeCost(node: TalentNode): number {
  return node.cost ?? 1;
}

export function pointsSpentInTree(tree: TalentTreeDef, ranks: Record<string, number>): number {
  let n = 0;
  for (const node of tree.nodes) n += (ranks[node.id] ?? 0) * nodeCost(node);
  return n;
}

export interface PoolPoints {
  total: number;
  spent: number;
  free: number;
}

export function poolPoints(profile: Profile, pool: PoolId, classId?: ClassId): PoolPoints {
  let total = 0;
  let ranks: Record<string, number> | null = null;
  if (pool === 'class') {
    const ch = classId ? profile.characters[classId] : undefined;
    if (ch) {
      total = ch.level - 1 + ch.bonusTalentPoints;
      ranks = ch.talents;
    }
  } else if (pool === 'character') {
    total = profile.soulRank - 1 + profile.bonusCharacterPoints;
    ranks = profile.characterTalents;
  } else {
    const pact = profile.campaign.pact;
    total = pact.level - 1 + pact.bonusPoints;
    ranks = pact.talents;
  }
  let spent = 0;
  if (ranks) for (const tree of treesOfPool(pool, classId)) spent += pointsSpentInTree(tree, ranks);
  total = Math.max(0, total);
  return { total, spent, free: total - spent };
}

/** Level that `requiredLevel` of a tree's nodes refers to (class level / soul rank / pact level). */
export function poolLevel(profile: Profile, tree: TalentTreeDef): number {
  switch (treePool(tree)) {
    case 'class':
      return (tree.classId && profile.characters[tree.classId]?.level) || 0;
    case 'character':
      return profile.soulRank;
    case 'coop':
      return profile.campaign.pact.level;
  }
}

const LEVEL_LABEL: Record<PoolId, string> = { class: 'Stufe', character: 'Seelenrang', coop: 'Paktstufe' };

function findNode(tree: TalentTreeDef, nodeId: string): TalentNode | undefined {
  return tree.nodes.find((n) => n.id === nodeId);
}

function nodeNames(tree: TalentTreeDef, ids: readonly string[]): string {
  return ids.map((id) => `„${findNode(tree, id)?.name ?? id}“`).join(', ');
}

function requiresMet(node: TalentNode, ranks: Record<string, number>): boolean {
  if (!node.requires || node.requires.length === 0) return true;
  return node.requiresAny ? node.requires.some((id) => (ranks[id] ?? 0) > 0) : node.requires.every((id) => (ranks[id] ?? 0) > 0);
}

/**
 * Consistency of the allocated ranks of one tree. Returns the first node id whose conditions are violated.
 * requiredPoints uses the strict tier rule: a node with requiredPoints R needs R points in nodes with a
 * LOWER requiredPoints value (every state reachable through allocate() satisfies it).
 */
export function invalidNode(tree: TalentTreeDef, ranks: Record<string, number>): string | null {
  const groups = new Map<string, string>();
  for (const node of tree.nodes) {
    const rank = ranks[node.id] ?? 0;
    if (rank <= 0) continue;
    if (rank > node.maxRank) return node.id;
    if (!requiresMet(node, ranks)) return node.id;
    if (node.requiredPoints) {
      let below = 0;
      for (const other of tree.nodes) if ((other.requiredPoints ?? 0) < node.requiredPoints) below += (ranks[other.id] ?? 0) * nodeCost(other);
      if (below < node.requiredPoints) return node.id;
    }
    if (node.exclusiveGroup) {
      if (groups.has(node.exclusiveGroup)) return node.id;
      groups.set(node.exclusiveGroup, node.id);
    }
  }
  return null;
}

interface Located {
  tree: TalentTreeDef;
  node: TalentNode;
  ranks: Record<string, number>;
  pool: PoolId;
}
function locate(profile: Profile, treeId: string, nodeId: string): Result<Located> {
  const tree = DB.talentTrees.find(treeId);
  if (!tree) return fail('Unbekannter Talentbaum.');
  const node = findNode(tree, nodeId);
  if (!node) return fail('Unbekanntes Talent.');
  const ranks = treeRanks(profile, tree);
  if (!ranks) return fail('Für diese Klasse gibt es noch keinen Charakter.');
  return ok({ tree, node, ranks, pool: treePool(tree) });
}

export function nodeRank(profile: Profile, treeId: string, nodeId: string): number {
  const tree = DB.talentTrees.find(treeId);
  const ranks = tree ? treeRanks(profile, tree) : null;
  return ranks?.[nodeId] ?? 0;
}

/** Can one more rank be bought? `error` carries the German reason when refused. */
export function canAllocate(profile: Profile, treeId: string, nodeId: string): Result {
  const loc = locate(profile, treeId, nodeId);
  if (!loc.ok) return loc;
  const { tree, node, ranks, pool } = loc;
  const rank = ranks[node.id] ?? 0;
  if (rank >= node.maxRank) return fail('Maximaler Rang erreicht.');
  if (node.requiredLevel && poolLevel(profile, tree) < node.requiredLevel) return fail(`Benötigt ${LEVEL_LABEL[pool]} ${node.requiredLevel}.`);
  if (node.requiredPoints) {
    const spent = pointsSpentInTree(tree, ranks);
    if (spent < node.requiredPoints) return fail(`Benötigt ${node.requiredPoints} vergebene Punkte in diesem Baum (aktuell ${spent}).`);
  }
  if (!requiresMet(node, ranks)) {
    const names = nodeNames(tree, node.requires ?? []);
    return fail(node.requiresAny && (node.requires?.length ?? 0) > 1 ? `Benötigt eines von: ${names}.` : `Benötigt: ${names}.`);
  }
  if (node.exclusiveGroup && rank === 0) {
    const rival = tree.nodes.find((n) => n.id !== node.id && n.exclusiveGroup === node.exclusiveGroup && (ranks[n.id] ?? 0) > 0);
    if (rival) return fail(`Schließt sich mit „${rival.name}“ aus.`);
  }
  const points = poolPoints(profile, pool, tree.classId);
  const cost = nodeCost(node);
  if (points.free < cost) return fail(`Nicht genug Punkte (benötigt: ${cost}, verfügbar: ${Math.max(0, points.free)}).`);
  return ok();
}

function touch(profile: Profile, pool: PoolId): void {
  if (pool === 'coop') profile.campaign.pact.rev = (profile.campaign.pact.rev ?? 0) + 1;
}

/** Buy one rank. */
export function allocate(profile: Profile, treeId: string, nodeId: string): Result<{ rank: number }> {
  const check = canAllocate(profile, treeId, nodeId);
  if (!check.ok) return check;
  const loc = locate(profile, treeId, nodeId) as Extract<Result<Located>, { ok: true }>;
  const rank = (loc.ranks[nodeId] ?? 0) + 1;
  loc.ranks[nodeId] = rank;
  touch(profile, loc.pool);
  if (loc.pool === 'class' && loc.tree.classId) sanitizeLoadout(profile, loc.tree.classId);
  return ok({ rank });
}

/** Can one rank be taken back without breaking another allocated talent? */
export function canRefund(profile: Profile, treeId: string, nodeId: string): Result {
  const loc = locate(profile, treeId, nodeId);
  if (!loc.ok) return loc;
  const { tree, node, ranks } = loc;
  if (tree.pool === 'permanent') return fail('Permanente Freischaltungen können nicht zurückgenommen werden.');
  const rank = ranks[node.id] ?? 0;
  if (rank <= 0) return fail('In diesem Talent ist kein Punkt vergeben.');
  const next = { ...ranks, [node.id]: rank - 1 };
  const broken = invalidNode(tree, next);
  if (broken) return fail(`„${findNode(tree, broken)?.name ?? broken}“ baut auf diesem Talent auf.`);
  return ok();
}

/** Take back one rank (free of charge; full resets go through respecTree). */
export function refund(profile: Profile, treeId: string, nodeId: string): Result<{ rank: number }> {
  const check = canRefund(profile, treeId, nodeId);
  if (!check.ok) return check;
  const loc = locate(profile, treeId, nodeId) as Extract<Result<Located>, { ok: true }>;
  const rank = (loc.ranks[nodeId] ?? 0) - 1;
  if (rank > 0) loc.ranks[nodeId] = rank;
  else delete loc.ranks[nodeId];
  touch(profile, loc.pool);
  if (loc.pool === 'class' && loc.tree.classId) sanitizeLoadout(profile, loc.tree.classId);
  return ok({ rank });
}

export interface RespecCost {
  points: number;
  gold: number;
  /** True while the tree's free first reset is still available. */
  free: boolean;
}

export function respecCost(profile: Profile, treeId: string): RespecCost {
  const tree = DB.talentTrees.find(treeId);
  const ranks = tree ? treeRanks(profile, tree) : null;
  const points = tree && ranks ? pointsSpentInTree(tree, ranks) : 0;
  const free = (profile.respecs?.[treeId] ?? 0) === 0;
  return { points, gold: free ? 0 : points * RESPEC_GOLD_PER_POINT, free };
}

/**
 * Reset a whole tree. Costs 25 gold per spent point; the first reset per tree is free. `opts.free` (scroll)
 * waives the cost without using up the free reset.
 */
export function respecTree(profile: Profile, treeId: string, opts: { free?: boolean } = {}): Result<{ refunded: number; gold: number }> {
  const tree = DB.talentTrees.find(treeId);
  if (!tree) return fail('Unbekannter Talentbaum.');
  if (tree.pool === 'permanent') return fail('Permanente Freischaltungen können nicht zurückgesetzt werden.');
  const ranks = treeRanks(profile, tree);
  if (!ranks) return fail('Für diese Klasse gibt es noch keinen Charakter.');
  const cost = respecCost(profile, treeId);
  if (cost.points === 0) return fail('In diesem Baum sind keine Punkte vergeben.');
  const gold = opts.free ? 0 : cost.gold;
  if (profile.gold < gold) return fail(`Nicht genug Gold (benötigt: ${gold}).`);
  profile.gold -= gold;
  for (const node of tree.nodes) delete ranks[node.id];
  if (!opts.free) {
    if (!profile.respecs) profile.respecs = {};
    profile.respecs[treeId] = (profile.respecs[treeId] ?? 0) + 1;
  }
  touch(profile, treePool(tree));
  if (tree.classId && treePool(tree) === 'class') sanitizeLoadout(profile, tree.classId);
  return ok({ refunded: cost.points, gold });
}

// ── Validation after content changes ─────────────────────────────────────────

export interface TalentValidation {
  /** Ranks dropped because the node no longer exists or exceeded its max rank. */
  removed: { store: PoolId; classId?: ClassId; nodeId: string; ranks: number }[];
  /** Trees whose allocation was cleared because it became inconsistent or unaffordable. */
  resetTrees: string[];
  changed: boolean;
}

function validateStore(ranks: Record<string, number>, trees: TalentTreeDef[], total: number, store: PoolId, classId: ClassId | undefined, report: TalentValidation): void {
  const nodes = new Map<string, TalentNode>();
  for (const t of trees) for (const n of t.nodes) nodes.set(n.id, n);
  for (const id of Object.keys(ranks)) {
    const node = nodes.get(id);
    const rank = ranks[id] as number;
    if (!node || !Number.isInteger(rank) || rank <= 0) {
      report.removed.push({ store, classId, nodeId: id, ranks: rank });
      delete ranks[id];
    } else if (rank > node.maxRank) {
      report.removed.push({ store, classId, nodeId: id, ranks: rank - node.maxRank });
      ranks[id] = node.maxRank;
    }
  }
  for (const t of trees) {
    if (invalidNode(t, ranks)) {
      for (const n of t.nodes) delete ranks[n.id];
      report.resetTrees.push(t.id);
    }
  }
  let spent = 0;
  for (const t of trees) spent += pointsSpentInTree(t, ranks);
  if (spent > total) {
    for (const t of trees) {
      if (t.pool === 'permanent') continue;
      if (pointsSpentInTree(t, ranks) > 0 && !report.resetTrees.includes(t.id)) report.resetTrees.push(t.id);
      for (const n of t.nodes) delete ranks[n.id];
    }
  }
}

/**
 * Drop ranks of nodes that no longer exist (content updates), clamp ranks above maxRank, and clear trees whose
 * remaining allocation is inconsistent or exceeds the pool (the points simply become free again — nothing is
 * charged). A pool whose trees are not registered at all is left untouched, so a missing content module never
 * wipes a save.
 */
export function validateTalents(profile: Profile): TalentValidation {
  const report: TalentValidation = { removed: [], resetTrees: [], changed: false };
  for (const classId of Object.keys(profile.characters) as ClassId[]) {
    const ch = profile.characters[classId] as CharacterSave;
    const trees = classTrees(classId);
    if (trees.length === 0) continue;
    validateStore(ch.talents, trees, Math.max(0, ch.level - 1 + ch.bonusTalentPoints), 'class', classId, report);
    const known = new Set<string>();
    for (const t of trees) for (const n of t.nodes) known.add(n.id);
    for (const build of ch.builds) for (const id of Object.keys(build.talents)) if (!known.has(id)) delete build.talents[id];
    sanitizeLoadout(profile, classId);
  }
  const charTrees = treesOfPool('character');
  if (charTrees.length > 0) validateStore(profile.characterTalents, charTrees, Math.max(0, profile.soulRank - 1 + profile.bonusCharacterPoints), 'character', undefined, report);
  const coopTrees = treesOfPool('coop');
  if (coopTrees.length > 0) {
    const pact = profile.campaign.pact;
    const before = report.removed.length + report.resetTrees.length;
    validateStore(pact.talents, coopTrees, Math.max(0, pact.level - 1 + pact.bonusPoints), 'coop', undefined, report);
    if (report.removed.length + report.resetTrees.length !== before) touch(profile, 'coop');
  }
  report.changed = report.removed.length > 0 || report.resetTrees.length > 0;
  return report;
}

// ── Abilities unlocked by talents / level ────────────────────────────────────

function collectGrants(bundle: ModBundle | undefined, out: Set<string>): void {
  if (bundle?.grantAbilities) for (const id of bundle.grantAbilities) out.add(id);
}

/** Ability ids granted by allocated talents (class + character trees) and equipped legendary powers. */
export function grantedAbilities(profile: Profile, classId: ClassId): Set<string> {
  const out = new Set<string>();
  const ch = profile.characters[classId];
  const scan = (trees: TalentTreeDef[], ranks: Record<string, number>): void => {
    for (const t of trees) {
      for (const n of t.nodes) {
        const rank = ranks[n.id] ?? 0;
        if (rank <= 0) continue;
        collectGrants(n.atRank1, out);
        collectGrants(n.perRank, out);
        if (rank >= n.maxRank) collectGrants(n.atMax, out);
      }
    }
  };
  if (ch) {
    scan(classTrees(classId), ch.talents);
    for (const it of equippedItems(ch)) if (it.power) collectGrants(DB.legendaryPowers.find(it.power)?.bundle, out);
  }
  scan(treesOfPool('character'), profile.characterTalents);
  return out;
}

function availableOfSlot(profile: Profile, classId: ClassId, slot: 'skill' | 'ultimate'): AbilityDef[] {
  const ch = profile.characters[classId];
  const level = ch?.level ?? 1;
  const granted = grantedAbilities(profile, classId);
  const starters: readonly string[] = DB.classes.find(classId)?.starterSkills ?? [];
  return DB.abilities.all().filter(
    (a) => a.owner === classId && a.slot === slot && ((a.unlockLevel !== undefined && a.unlockLevel <= level) || granted.has(a.id) || starters.includes(a.id)),
  );
}

/** Skills the character may put into its three skill slots right now. */
export function availableSkills(profile: Profile, classId: ClassId): AbilityDef[] {
  return availableOfSlot(profile, classId, 'skill');
}
export function availableUltimates(profile: Profile, classId: ClassId): AbilityDef[] {
  return availableOfSlot(profile, classId, 'ultimate');
}

/** Put a skill into slot 0..2; a skill already slotted elsewhere swaps places. */
export function setSkill(profile: Profile, classId: ClassId, index: number, abilityId: string): Result {
  const ch = profile.characters[classId];
  if (!ch) return fail('Für diese Klasse gibt es noch keinen Charakter.');
  if (index < 0 || index > 2) return fail('Ungültiger Fähigkeitenplatz.');
  if (!availableSkills(profile, classId).some((a) => a.id === abilityId)) return fail('Diese Fähigkeit ist noch nicht freigeschaltet.');
  const other = ch.skills.indexOf(abilityId);
  if (other >= 0 && other !== index) ch.skills[other] = ch.skills[index] as string;
  ch.skills[index] = abilityId;
  return ok();
}

export function setUltimate(profile: Profile, classId: ClassId, abilityId: string | null): Result {
  const ch = profile.characters[classId];
  if (!ch) return fail('Für diese Klasse gibt es noch keinen Charakter.');
  if (abilityId !== null && !availableUltimates(profile, classId).some((a) => a.id === abilityId)) return fail('Diese Ultimate ist noch nicht freigeschaltet.');
  ch.ultimate = abilityId;
  return ok();
}

/** Equip a soul act (needs its co-op talent when it has one). */
export function setSoulAct(profile: Profile, classId: ClassId, soulActId: string): Result {
  const ch = profile.characters[classId];
  if (!ch) return fail('Für diese Klasse gibt es noch keinen Charakter.');
  const def = DB.soulActs.find(soulActId);
  if (!def) return fail('Unbekannter Seelenakt.');
  if (def.unlockNode && (profile.campaign.pact.talents[def.unlockNode] ?? 0) < 1) return fail('Dieser Seelenakt muss erst im Koop-Baum freigeschaltet werden.');
  ch.soulAct = soulActId;
  return ok();
}

/**
 * Repair the skill loadout after talent changes: skills / ultimate that are no longer available are replaced
 * (starter skill of that slot first, then any free available skill); a newly unlocked ultimate is slotted when
 * the ultimate slot is empty. Does nothing while the class has no ability content registered.
 */
export function sanitizeLoadout(profile: Profile, classId: ClassId): void {
  const ch = profile.characters[classId];
  const def = DB.classes.find(classId);
  if (!ch || !def) return;
  const skills = availableSkills(profile, classId).map((a) => a.id);
  if (skills.length > 0) {
    for (let i = 0; i < 3; i++) {
      const cur = ch.skills[i] as string;
      const duplicate = ch.skills.indexOf(cur) !== i;
      if (skills.includes(cur) && !duplicate) continue;
      const starter = def.starterSkills[i] as string;
      const replacement = skills.includes(starter) && !ch.skills.includes(starter) ? starter : skills.find((id) => !ch.skills.includes(id));
      if (replacement) ch.skills[i] = replacement;
    }
  }
  const ultimates = availableUltimates(profile, classId).map((a) => a.id);
  if (ch.ultimate !== null && !ultimates.includes(ch.ultimate)) ch.ultimate = ultimates[0] ?? null;
  else if (ch.ultimate === null && ultimates.length > 0) ch.ultimate = ultimates[0] as string;
}

// ── Saved builds ─────────────────────────────────────────────────────────────

/** Saved-build slots per character (base 2, raised by the Trainingshalle). */
export function buildSlots(profile: Profile): number {
  return Math.max(ECONOMY.buildSlots, featureLevel(profile.campaign, FEATURE.TRAIN_BUILDS, ECONOMY.buildSlots));
}

/** Store the current class talents + loadout as a build. `index` overwrites an existing slot. */
export function storeBuild(profile: Profile, classId: ClassId, name: string, index?: number): Result<{ index: number }> {
  const ch = profile.characters[classId];
  if (!ch) return fail('Für diese Klasse gibt es noch keinen Charakter.');
  const slots = buildSlots(profile);
  const at = index ?? ch.builds.length;
  if (at < 0 || at >= slots || at > ch.builds.length) return fail(`Alle ${slots} Build-Plätze sind belegt.`);
  const clean = name.trim().slice(0, MAX_BUILD_NAME) || `Build ${at + 1}`;
  ch.builds[at] = { name: clean, talents: { ...ch.talents }, skills: [ch.skills[0], ch.skills[1], ch.skills[2]], ultimate: ch.ultimate };
  return ok({ index: at });
}

export function deleteBuild(profile: Profile, classId: ClassId, index: number): Result {
  const ch = profile.characters[classId];
  if (!ch || !ch.builds[index]) return fail('Diesen Build gibt es nicht.');
  ch.builds.splice(index, 1);
  return ok();
}

/** Gold a build switch costs: 25 per talent point that has to be taken back (unchanged points are free). */
export function applyBuildCost(profile: Profile, classId: ClassId, index: number): number {
  const ch = profile.characters[classId];
  const build = ch?.builds[index];
  if (!ch || !build) return 0;
  let removed = 0;
  for (const tree of classTrees(classId)) {
    for (const node of tree.nodes) {
      const cur = ch.talents[node.id] ?? 0;
      const next = Math.min(node.maxRank, build.talents[node.id] ?? 0);
      if (cur > next) removed += (cur - next) * nodeCost(node);
    }
  }
  return removed * RESPEC_GOLD_PER_POINT;
}

/**
 * Switch to a saved build. Unknown nodes are ignored; the build must still be consistent and affordable with
 * the character's current points, otherwise it is refused.
 */
export function applyBuild(profile: Profile, classId: ClassId, index: number): Result<{ gold: number }> {
  const ch = profile.characters[classId];
  const build = ch?.builds[index];
  if (!ch || !build) return fail('Diesen Build gibt es nicht.');
  const trees = classTrees(classId);
  const next: Record<string, number> = {};
  let spent = 0;
  for (const tree of trees) {
    for (const node of tree.nodes) {
      const rank = Math.min(node.maxRank, Math.floor(build.talents[node.id] ?? 0));
      if (rank > 0) {
        next[node.id] = rank;
        spent += rank * nodeCost(node);
      }
    }
    if (invalidNode(tree, next)) return fail('Dieser Build passt nicht mehr zu den aktuellen Talentbäumen.');
    for (const node of tree.nodes) {
      if (next[node.id] && node.requiredLevel && ch.level < node.requiredLevel) return fail('Dieser Build passt nicht mehr zu den aktuellen Talentbäumen.');
    }
  }
  const total = Math.max(0, ch.level - 1 + ch.bonusTalentPoints);
  if (spent > total) return fail(`Dieser Build benötigt ${spent} Talentpunkte, verfügbar sind ${total}.`);
  const gold = applyBuildCost(profile, classId, index);
  if (profile.gold < gold) return fail(`Nicht genug Gold (benötigt: ${gold}).`);
  profile.gold -= gold;
  ch.talents = next;
  ch.skills = [build.skills[0], build.skills[1], build.skills[2]];
  ch.ultimate = build.ultimate;
  sanitizeLoadout(profile, classId);
  return ok({ gold });
}

// ── UI view ──────────────────────────────────────────────────────────────────

export interface NodeView {
  node: TalentNode;
  rank: number;
  state: 'maxed' | 'allocated' | 'available' | 'locked';
  /** Why no further rank can be bought (German), when locked. */
  reason?: string;
  canRefund: boolean;
}

/** Per-node state of a tree for the skill-tree screen. */
export function treeView(profile: Profile, treeId: string): NodeView[] {
  const tree = DB.talentTrees.find(treeId);
  if (!tree) return [];
  const ranks = treeRanks(profile, tree) ?? {};
  return tree.nodes.map((node) => {
    const rank = ranks[node.id] ?? 0;
    const can = canAllocate(profile, treeId, node.id);
    const view: NodeView = {
      node,
      rank,
      state: rank >= node.maxRank ? 'maxed' : can.ok ? 'available' : rank > 0 ? 'allocated' : 'locked',
      canRefund: rank > 0 && canRefund(profile, treeId, node.id).ok,
    };
    if (!can.ok && rank < node.maxRank) view.reason = can.error;
    return view;
  });
}
