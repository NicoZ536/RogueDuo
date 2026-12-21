/**
 * View models of the skill-tree panel: tab groups, per-node visual state, requirement lists, rank-aware
 * descriptions and the node filter. Pure functions over Profile + registry; every rule comes from '@/meta'.
 */
import { DB } from '@/data/registry';
import type { ClassDef, TalentKind, TalentNode, TalentTreeDef } from '@/data/types';
import { canAllocate, canRefund, nodeCost, pointsSpentInTree, poolLevel, poolPoints, treePool, treeRanks, treesOfPool, treeView, type PoolId, type PoolPoints } from '@/meta';
import type { Profile } from '@/save/schema';
import type { ClassId } from '@/shared/ids';
import { fmtInt, fmtNum } from '../../core/format';
import { KIND_NAMES, POOL_TEXT, pointsWord } from './text';

// ── tabs ─────────────────────────────────────────────────────────────────────

export type TreeRole = 'class' | 'spec' | 'mods' | 'passives' | 'character' | 'permanent' | 'coop';

export interface TreeTab {
  treeId: string;
  tree: TalentTreeDef;
  role: TreeRole;
  label: string;
  icon: string;
  color: string;
  pool: PoolId;
  /** Points (Seelenscherben for the permanent tree) invested in this tree. */
  spent: number;
}

export interface TreeGroup {
  pool: PoolId;
  title: string;
  points: PoolPoints;
  tabs: TreeTab[];
  /** Friendly explanation when the group has no usable tree. */
  note: string | null;
}

const FALLBACK_COLOR = '#d9b36a';

function spentIn(profile: Profile, tree: TalentTreeDef): number {
  const ranks = treeRanks(profile, tree);
  return ranks ? pointsSpentInTree(tree, ranks) : 0;
}

function classTabs(profile: Profile, def: ClassDef): TreeTab[] {
  const tabs: TreeTab[] = [];
  const seen = new Set<string>();
  const push = (treeId: string, role: TreeRole, label: string, icon: string, color: string): void => {
    const tree = DB.talentTrees.find(treeId);
    if (!tree || seen.has(treeId) || tree.pool !== 'class') return;
    seen.add(treeId);
    tabs.push({ treeId, tree, role, label, icon, color: tree.color ?? color, pool: 'class', spent: spentIn(profile, tree) });
  };
  push(def.classTree, 'class', 'Klassen\u00ADbaum', `crown:${def.color}`, def.color);
  for (const spec of def.specs) push(spec.tree, 'spec', spec.name, spec.icon, spec.color);
  push(def.modsTree, 'mods', 'Modifika\u00ADtionen', `rune3:${def.color}`, def.color);
  push(def.passivesTree, 'passives', 'Passive', `talent:${def.color}`, def.color);
  // class trees the ClassDef does not reference (future content) still get a tab
  for (const tree of treesOfPool('class', def.id)) push(tree.id, tree.kind === 'spec' ? 'spec' : 'class', tree.name, `talent:${def.color}`, def.color);
  // a spec tab keeps the colour of its specialisation
  for (const tab of tabs) {
    const spec = def.specs.find((s) => s.tree === tab.treeId);
    if (spec) tab.color = spec.color;
  }
  return tabs;
}

function poolTabs(profile: Profile, pool: Exclude<PoolId, 'class'>, icon: string, color: string): TreeTab[] {
  return treesOfPool(pool).map((tree) => ({ treeId: tree.id, tree, role: pool, label: tree.name, icon, color: tree.color ?? color, pool, spent: spentIn(profile, tree) }));
}

/** Rail groups in display order: Klasse, Charakter, Vermächtnis, Pakt. */
export function treeGroups(profile: Profile, classId: ClassId | null): TreeGroup[] {
  const def = classId ? DB.classes.find(classId) : undefined;
  const hasCharacter = !!(classId && profile.characters[classId]);
  const tabs = def && hasCharacter ? classTabs(profile, def) : [];
  let note: string | null = null;
  if (!def) note = 'Wähle zuerst eine Klasse, um Klassentalente zu vergeben.';
  else if (!hasCharacter) note = `Für ${def.name} gibt es noch keinen Charakter.`;
  else if (tabs.length === 0) note = `Die Talentbäume für ${def.name} sind in dieser Version noch nicht enthalten.`;

  const groups: TreeGroup[] = [{ pool: 'class', title: POOL_TEXT.class.group, points: poolPoints(profile, 'class', classId ?? undefined), tabs, note }];
  const rest: [Exclude<PoolId, 'class'>, string, string][] = [
    ['character', 'soul:soul', '#6fe3e1'],
    ['permanent', 'seal:gold', '#d9b36a'],
    ['coop', 'handshake:soul', '#6fe3e1'],
  ];
  for (const [pool, icon, color] of rest) {
    const list = poolTabs(profile, pool, icon, color);
    groups.push({ pool, title: POOL_TEXT[pool].group, points: poolPoints(profile, pool), tabs: list, note: list.length ? null : 'In dieser Version noch nicht enthalten.' });
  }
  return groups;
}

export function allTabs(groups: readonly TreeGroup[]): TreeTab[] {
  const out: TreeTab[] = [];
  for (const g of groups) for (const t of g.tabs) out.push(t);
  return out;
}

/**
 * The tree to show first: the requested tree id, or the first tree of a requested pool ('class', 'character',
 * 'permanent', 'coop' — e.g. the co-op panel opens `{ tree: 'coop' }`), else the first class tree, else the
 * first tree at all.
 */
export function defaultTreeId(groups: readonly TreeGroup[], wanted?: string | null): string | null {
  const tabs = allTabs(groups);
  if (wanted && tabs.some((t) => t.treeId === wanted)) return wanted;
  if (wanted) {
    const byPool = groups.find((g) => g.pool === wanted)?.tabs[0];
    if (byPool) return byPool.treeId;
  }
  return tabs[0]?.treeId ?? null;
}

/** "11 frei" / "37" (shards) — the short budget text of a pool. */
export function poolFreeText(pool: PoolId, points: PoolPoints): string {
  return pool === 'permanent' ? fmtInt(points.free) : `${fmtInt(points.free)} frei`;
}

/** Second line of the header chip. */
export function poolDetailText(pool: PoolId, points: PoolPoints): string {
  return pool === 'permanent' ? `${fmtInt(points.spent)} investiert` : `${fmtInt(points.spent)} von ${fmtInt(points.total)} vergeben`;
}

// ── node state ───────────────────────────────────────────────────────────────

/** allocated / available / locked / excluded as the task demands; 'maxed' is the completed form of allocated. */
export type VisualState = 'maxed' | 'allocated' | 'available' | 'locked' | 'excluded';

export interface NodeVisual {
  node: TalentNode;
  rank: number;
  state: VisualState;
  /** One more rank can be bought right now. */
  canLearn: boolean;
  canRefund: boolean;
  /** German refusal reason of canAllocate (absent when learnable or maxed). */
  reason?: string;
  /** The allocated sibling that excludes this node. */
  rival?: TalentNode;
  /** Locked only because points / shards are missing — every other requirement is met. */
  reachable: boolean;
  /** Short tag above the node: unmet tier / level, or a price that is not "1 point". */
  tag: { text: string; kind: 'lock' | 'cost' } | null;
}

/** Rows whose nodes all share a points threshold: the tier band already shows it, nodes need no tag. */
function uniformRows(tree: TalentTreeDef): Set<number> {
  const min = new Map<number, number>();
  for (const n of tree.nodes) {
    const cur = min.get(n.pos.y);
    const v = n.requiredPoints ?? 0;
    min.set(n.pos.y, cur === undefined ? v : Math.min(cur, v));
  }
  const out = new Set<number>();
  for (const [row, v] of min) if (v > 0) out.add(row);
  return out;
}

function rivalOf(tree: TalentTreeDef, node: TalentNode, ranks: Record<string, number>): TalentNode | undefined {
  if (!node.exclusiveGroup) return undefined;
  return tree.nodes.find((n) => n.id !== node.id && n.exclusiveGroup === node.exclusiveGroup && (ranks[n.id] ?? 0) > 0);
}

function requiresMet(node: TalentNode, ranks: Record<string, number>): boolean {
  const reqs = node.requires ?? [];
  if (reqs.length === 0) return true;
  return node.requiresAny ? reqs.some((id) => (ranks[id] ?? 0) > 0) : reqs.every((id) => (ranks[id] ?? 0) > 0);
}

/** Per-node visual state of a tree (meta's treeView plus what the canvas needs to draw). */
export function nodeVisuals(profile: Profile, treeId: string): NodeVisual[] {
  const tree = DB.talentTrees.find(treeId);
  if (!tree) return [];
  const ranks = treeRanks(profile, tree) ?? {};
  const pool = treePool(tree);
  const level = poolLevel(profile, tree);
  const spent = pointsSpentInTree(tree, ranks);
  const uniform = uniformRows(tree);
  return treeView(profile, treeId).map((v) => {
    const node = v.node;
    const maxed = v.rank >= node.maxRank;
    const canLearn = v.state === 'available';
    const rival = v.rank === 0 ? rivalOf(tree, node, ranks) : undefined;
    const levelOk = !node.requiredLevel || level >= node.requiredLevel;
    const pointsOk = !node.requiredPoints || spent >= node.requiredPoints;
    const structureOk = levelOk && pointsOk && requiresMet(node, ranks) && !rival;
    let state: VisualState;
    if (maxed) state = 'maxed';
    else if (v.rank > 0) state = 'allocated';
    else if (canLearn) state = 'available';
    else if (rival) state = 'excluded';
    else state = 'locked';

    let tag: NodeVisual['tag'] = null;
    if (!maxed && !rival) {
      const cost = nodeCost(node);
      if (!levelOk) tag = { text: `${pool === 'class' ? 'Stufe' : POOL_TEXT[pool].level} ${node.requiredLevel}`, kind: 'lock' };
      else if (!pointsOk && !uniform.has(node.pos.y)) tag = { text: `${node.requiredPoints} Pkt.`, kind: 'lock' };
      else if (pool === 'permanent') tag = { text: fmtInt(cost), kind: 'cost' };
      else if (cost !== 1) tag = { text: `${cost} Pkt.`, kind: 'cost' };
    }
    const out: NodeVisual = { node, rank: v.rank, state, canLearn, canRefund: v.canRefund, reachable: !maxed && !canLearn && structureOk, tag };
    if (v.reason) out.reason = v.reason;
    if (rival) out.rival = rival;
    return out;
  });
}

// ── requirements ─────────────────────────────────────────────────────────────

export interface Requirement {
  kind: 'level' | 'points' | 'requires' | 'exclusive' | 'cost';
  text: string;
  met: boolean;
}

function quote(name: string): string {
  return `„${name}“`;
}

/** Every condition of a node with a met / unmet mark (informational — canAllocate decides). */
export function nodeRequirements(profile: Profile, treeId: string, nodeId: string): Requirement[] {
  const tree = DB.talentTrees.find(treeId);
  const node = tree?.nodes.find((n) => n.id === nodeId);
  if (!tree || !node) return [];
  const ranks = treeRanks(profile, tree) ?? {};
  const pool = treePool(tree);
  const out: Requirement[] = [];
  const nameOf = (id: string): string => tree.nodes.find((n) => n.id === id)?.name ?? id;

  if (node.requiredLevel) {
    const level = poolLevel(profile, tree);
    out.push({ kind: 'level', text: `${POOL_TEXT[pool].level} ${node.requiredLevel} (aktuell ${level})`, met: level >= node.requiredLevel });
  }
  if (node.requiredPoints) {
    const spent = pointsSpentInTree(tree, ranks);
    const unit = pool === 'permanent' ? 'Seelenscherben' : pointsWord(node.requiredPoints);
    out.push({ kind: 'points', text: `${fmtInt(node.requiredPoints)} ${unit} in diesem Baum (aktuell ${fmtInt(spent)})`, met: spent >= node.requiredPoints });
  }
  const reqs = node.requires ?? [];
  if (reqs.length > 0) {
    if (node.requiresAny && reqs.length > 1) {
      out.push({ kind: 'requires', text: `Eines von: ${reqs.map((id) => quote(nameOf(id))).join(', ')}`, met: reqs.some((id) => (ranks[id] ?? 0) > 0) });
    } else {
      for (const id of reqs) out.push({ kind: 'requires', text: `Talent ${quote(nameOf(id))}`, met: (ranks[id] ?? 0) > 0 });
    }
  }
  const rank = ranks[node.id] ?? 0;
  if (node.exclusiveGroup) {
    const rival = rank === 0 ? rivalOf(tree, node, ranks) : undefined;
    const others = tree.nodes.filter((n) => n.id !== node.id && n.exclusiveGroup === node.exclusiveGroup);
    if (others.length > 0) {
      out.push({
        kind: 'exclusive',
        text: rival ? `Schließt sich mit ${quote(rival.name)} aus (bereits gewählt)` : `Nur eines von ${others.length + 1} Talenten dieser Wahl`,
        met: !rival,
      });
    }
  }
  if (rank < node.maxRank) {
    const cost = nodeCost(node);
    const free = Math.max(0, poolPoints(profile, pool, tree.classId).free);
    if (pool === 'permanent') out.push({ kind: 'cost', text: `${fmtInt(cost)} Seelenscherben je Rang (vorhanden: ${fmtInt(free)})`, met: free >= cost });
    else out.push({ kind: 'cost', text: `${fmtInt(cost)} ${pool === 'coop' ? (cost === 1 ? 'Paktpunkt' : 'Paktpunkte') : pointsWord(cost)} je Rang (verfügbar: ${fmtInt(free)})`, met: free >= cost });
  }
  return out;
}

// ── description with rank values ─────────────────────────────────────────────

export interface DescPart {
  /** 'text' = prose, 'value' = unchanged number, 'from' = current rank value, 'to' = value after the next rank. */
  kind: 'text' | 'value' | 'from' | 'to';
  text: string;
}

function valueAt(values: readonly number[] | undefined, rank: number): number | undefined {
  if (!values || values.length === 0 || rank <= 0) return undefined;
  return values[Math.min(rank, values.length) - 1];
}

/**
 * Split a talent description at its {v}/{v2}… placeholders and resolve them for the current rank and the
 * next one. Rank 0 shows the first rank's values, a maxed node its final values.
 */
export function descParts(node: TalentNode, rank: number): DescPart[] {
  const parts: DescPart[] = [];
  const re = /\{(\w+)\}/g;
  let last = 0;
  let m: RegExpExecArray | null;
  const text = (s: string): void => {
    if (s) parts.push({ kind: 'text', text: s });
  };
  while ((m = re.exec(node.desc))) {
    text(node.desc.slice(last, m.index));
    last = m.index + m[0].length;
    const values = node.descValues?.[m[1] as string];
    const cur = valueAt(values, rank);
    const next = rank < node.maxRank ? valueAt(values, rank + 1) : undefined;
    if (cur === undefined && next === undefined) text(m[0]);
    else if (cur === undefined) parts.push({ kind: 'to', text: fmtNum(next as number, 2) });
    else if (next === undefined || next === cur) parts.push({ kind: 'value', text: fmtNum(cur, 2) });
    else {
      parts.push({ kind: 'from', text: fmtNum(cur, 2) });
      parts.push({ kind: 'to', text: fmtNum(next, 2) });
    }
  }
  text(node.desc.slice(last));
  return parts;
}

/** Plain description for one rank (filter matching, aria labels). */
export function descText(node: TalentNode, rank: number): string {
  const r = Math.max(1, Math.min(node.maxRank, rank));
  return node.desc.replace(/\{(\w+)\}/g, (whole, key: string) => {
    const v = valueAt(node.descValues?.[key], r);
    return v === undefined ? whole : fmtNum(v, 2);
  });
}

/** Value table of a multi-rank node: one line per placeholder, e.g. "15 / 30 / 45". */
export function rankTable(node: TalentNode): { key: string; values: string[] }[] {
  if (node.maxRank < 2 || !node.descValues) return [];
  const out: { key: string; values: string[] }[] = [];
  for (const key of Object.keys(node.descValues)) {
    const values = node.descValues[key] as number[];
    if (values.length < 2 || values.every((v) => v === values[0])) continue; // constant values need no table
    out.push({ key, values: values.slice(0, node.maxRank).map((v) => fmtNum(v, 2)) });
  }
  return out;
}

// ── detail ───────────────────────────────────────────────────────────────────

export interface NodeDetail {
  tree: TalentTreeDef;
  pool: PoolId;
  visual: NodeVisual;
  requirements: Requirement[];
  /** The other members of the node's exclusive group. */
  alternatives: NodeVisual[];
  learn: { ok: boolean; reason: string | null };
  refund: { ok: boolean; reason: string | null };
  /** "Rang 2 von 3" */
  rankText: string;
}

export function nodeDetail(profile: Profile, treeId: string, nodeId: string): NodeDetail | null {
  const tree = DB.talentTrees.find(treeId);
  if (!tree) return null;
  const visuals = nodeVisuals(profile, treeId);
  const visual = visuals.find((v) => v.node.id === nodeId);
  if (!visual) return null;
  const node = visual.node;
  const can = canAllocate(profile, treeId, nodeId);
  const back = canRefund(profile, treeId, nodeId);
  return {
    tree,
    pool: treePool(tree),
    visual,
    requirements: nodeRequirements(profile, treeId, nodeId),
    alternatives: node.exclusiveGroup ? visuals.filter((v) => v.node.id !== nodeId && v.node.exclusiveGroup === node.exclusiveGroup) : [],
    learn: { ok: can.ok, reason: can.ok ? null : can.error },
    refund: { ok: back.ok, reason: back.ok ? null : back.error },
    rankText: `Rang ${visual.rank} von ${node.maxRank}`,
  };
}

// ── filter ───────────────────────────────────────────────────────────────────

export interface TreeFilter {
  text: string;
  kinds: TalentKind[];
}

export const EMPTY_FILTER: TreeFilter = { text: '', kinds: [] };

export function filterActive(f: TreeFilter): boolean {
  return f.text.trim().length > 0 || f.kinds.length > 0;
}

function fold(s: string): string {
  return s.toLocaleLowerCase('de-DE').normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Ids of the nodes that match keyword AND kind; null when no filter is set. */
export function matchNodes(tree: TalentTreeDef, f: TreeFilter): Set<string> | null {
  if (!filterActive(f)) return null;
  const words = fold(f.text).split(/\s+/).filter(Boolean);
  const out = new Set<string>();
  for (const n of tree.nodes) {
    if (f.kinds.length > 0 && !f.kinds.includes(n.kind)) continue;
    if (words.length > 0) {
      const hay = fold(`${n.name} ${descText(n, n.maxRank)} ${KIND_NAMES[n.kind]}`);
      if (!words.every((w) => hay.includes(w))) continue;
    }
    out.add(n.id);
  }
  return out;
}

/** Kinds that occur in a tree, with their node count (filter chips only offer what exists). */
export function kindCounts(tree: TalentTreeDef): Map<TalentKind, number> {
  const out = new Map<TalentKind, number>();
  for (const n of tree.nodes) out.set(n.kind, (out.get(n.kind) ?? 0) + 1);
  return out;
}
