/**
 * Self-check of the Arkanistin talent trees, part 3 of 3: docs/classes/arkanistin.md — every engine requirement
 * is listed by id (and nothing else is promised), the three example builds are valid 70-point allocations, tables
 * and node ids match the data.
 */
import { describe, expect, it } from 'vitest';
import {
  ARKANISTIN_BUFF_IDS,
  ARKANISTIN_EXTERNAL_DEFS,
  ARKANISTIN_REQUESTED_DEFS,
} from '../../../../src/data/content/classes/arkanistin_trees';
import { DB } from '../../../../src/data/registry';
import type { AbilityDef, TalentTreeDef } from '../../../../src/data/types';
import {
  ABILITIES,
  ABILITY_CORE_FIELDS,
  abilityById,
  allNodes,
  bundlesOf,
  CLASS,
  exampleBuilds,
  EXPECTED_BUNDLE_FLAGS,
  EXPECTED_EFFECT_SCRIPTS,
  EXPECTED_GENERIC_ABILITY_FLAGS,
  EXPECTED_NEW_ABILITY_FLAGS,
  isPlainStatNode,
  ownNodes,
  ownTriggers,
  rankTotal,
  readDoc,
  SPEC_IDS,
  TREES,
} from './arkanistin.testkit';

describe('arkanistin: documentation', () => {
  it('lists every engine requirement by id', () => {
    const doc = readDoc();
    expect(doc).toContain('Engine-Anforderungen');
    const section = doc.split('\n## 5. ')[1]?.split('\n## 6. ')[0] ?? '';
    for (const f of EXPECTED_NEW_ABILITY_FLAGS) {
      const [ability, flag] = f.split(':') as [string, string];
      expect(section, `ability flag ${f}`).toContain(`\`${ability}\` · \`${flag}\``);
    }
    for (const f of EXPECTED_GENERIC_ABILITY_FLAGS) {
      const [sel, flag] = f.split('|') as [string, string];
      expect(section, `generic flag ${f}`).toContain(`\`${sel}\` · \`${flag}\``);
    }
    for (const f of EXPECTED_BUNDLE_FLAGS) expect(section, `bundle flag ${f}`).toContain(`\`${f}\``);
    for (const s of EXPECTED_EFFECT_SCRIPTS) expect(section, `effect script ${s}`).toContain(`\`${s}\``);
    for (const b of ARKANISTIN_BUFF_IDS) expect(section, `buff ${b}`).toContain(`\`${b}\``);
    for (const id of [...ARKANISTIN_EXTERNAL_DEFS.zones, ...ARKANISTIN_EXTERNAL_DEFS.projectiles]) expect(section, id).toContain(`\`${id}\``);
    // params introduced on abilities whose def does not list them are part of the hand-over as well
    for (const { node } of ownNodes) {
      for (const m of bundlesOf(node).flatMap((b) => b.abilityMods ?? [])) {
        if (!m.param || m.ability.includes(':')) continue;
        const a = abilityById.get(m.ability) as AbilityDef;
        if (m.param in a.params || ABILITY_CORE_FIELDS.has(m.param)) continue;
        expect(section, `${node.id}: new param ${m.ability}.${m.param}`).toContain(`\`${m.ability}\` · \`${m.param}\``);
      }
    }
    // nothing else that looks like a flag / script id of this class is promised in the requirement section
    const promised = new Set([...section.matchAll(/`(ar_[a-z0-9_]+)`/g)].map((m) => m[1] as string));
    const known = new Set<string>([
      ...ABILITIES.map((a) => a.id),
      ...DB.projectiles.all().map((p) => p.id),
      ...DB.zones.all().map((z) => z.id),
      ...TREES.map((t) => t.id),
      ...EXPECTED_BUNDLE_FLAGS,
      ...EXPECTED_EFFECT_SCRIPTS,
      ...ARKANISTIN_REQUESTED_DEFS.zones,
      ...ARKANISTIN_REQUESTED_DEFS.projectiles,
      'ar_arkane_aufladung',
    ]);
    for (const id of [...ARKANISTIN_REQUESTED_DEFS.zones, ...ARKANISTIN_REQUESTED_DEFS.projectiles]) expect(section, `requested def ${id}`).toContain(`\`${id}\``);
    // the buff the surge flag reads is the one the class passive really applies
    const passiveBuffs = (CLASS.passive.bundle.triggers ?? []).flatMap((t) => t.effects).flatMap((fx) => (fx.op === 'buff' ? [fx.id] : []));
    expect(passiveBuffs).toContain('ar_arkane_aufladung');
    for (const id of promised) expect(known.has(id), `doc mentions unknown id ${id}`).toBe(true);
  });
  it('describes three example builds that are valid 70-point allocations', () => {
    const builds = exampleBuilds();
    expect(builds).toHaveLength(3);
    const specOfBuild: string[] = [];
    for (const { title, trees, ranks } of builds) {
      expect(trees.length, `${title}: tree bullets`).toBeGreaterThanOrEqual(4);
      let total = 0;
      let mainSpec = '';
      let mainPoints = 0;
      const seen = new Set<string>();
      for (const { tree: treeId, claimed, entries } of trees) {
        const tree = TREES.find((t) => t.id === treeId);
        expect(tree, `${title}: tree ${treeId}`).toBeDefined();
        let sum = 0;
        for (const [id, r] of entries) {
          const n = tree?.nodes.find((x) => x.id === id);
          expect(n, `${title}: node ${id} in ${treeId}`).toBeDefined();
          expect(r >= 1 && r <= (n?.maxRank ?? 0), `${title}: rank of ${id}`).toBe(true);
          expect(seen.has(id), `${title}: ${id} listed twice`).toBe(false);
          seen.add(id);
          sum += r * (n?.cost ?? 1);
        }
        expect(sum, `${title}: points in ${treeId}`).toBe(claimed);
        total += sum;
        if (SPEC_IDS.includes(treeId) && sum > mainPoints) {
          mainPoints = sum;
          mainSpec = treeId;
        }
      }
      expect(total, `${title}: total points`).toBe(70);
      specOfBuild.push(mainSpec);
      for (const tree of TREES) {
        const taken = tree.nodes.filter((n) => n.id in ranks);
        const groups = taken.map((n) => n.exclusiveGroup).filter((g): g is string => !!g);
        expect(new Set(groups).size, `${title}: exclusive nodes in ${tree.id}`).toBe(groups.length);
        for (const n of taken) {
          const req = n.requires ?? [];
          const ok = req.length === 0 || (n.requiresAny ? req.some((r) => r in ranks) : req.every((r) => r in ranks));
          expect(ok, `${title}: prerequisites of ${n.id}`).toBe(true);
          // meta rule (meta/talents.ts): points in nodes with a LOWER gate
          const before = taken.filter((m) => (m.requiredPoints ?? 0) < (n.requiredPoints ?? 0)).reduce((acc, m) => acc + (ranks[m.id] ?? 0) * (m.cost ?? 1), 0);
          expect(before, `${title}: ${n.id} needs ${n.requiredPoints} points below its gate`).toBeGreaterThanOrEqual(n.requiredPoints ?? 0);
          if (n.requiredLevel !== undefined) expect(n.requiredLevel, `${title}: ${n.id} level`).toBeLessThanOrEqual(60);
        }
      }
      // every build reaches the ultimate and the keystone of its main specialisation
      const main = TREES.find((t) => t.id === mainSpec) as TalentTreeDef;
      for (const k of ['ultimate', 'keystone']) expect(main.nodes.some((n) => n.kind === k && n.id in ranks), `${title}: ${k} of ${mainSpec}`).toBe(true);
    }
    // the three builds cover the three specialisations
    expect([...specOfBuild].sort()).toEqual([...SPEC_IDS].sort());
  });
  it('mentions every ability, every tree and the node counts that are really in the data', () => {
    const doc = readDoc();
    for (const a of ABILITIES) {
      expect(doc, a.id).toContain(`\`${a.id}\``);
      expect(doc, a.name).toContain(a.name);
    }
    for (const t of TREES) {
      const plain = t.nodes.filter(isPlainStatNode).length;
      expect(doc, `${t.id} table row`).toContain(`| \`${t.id}\` | ${t.nodes.length} | ${rankTotal(t)} | ${plain} |`);
    }
    const nodes = allNodes.length;
    const ranks = TREES.reduce((s, t) => s + rankTotal(t), 0);
    const plain = allNodes.filter((x) => isPlainStatNode(x.node)).length;
    expect(doc).toContain(`| **${nodes}** | **${ranks}** | **${plain}`);
    // every node the doc names in backticks exists (no stale ids)
    const nodeIds = new Set(allNodes.map((x) => x.node.id));
    for (const m of doc.matchAll(/`(ar(?:c|f|fr|a|p|m)_[a-z0-9_]+)`/g)) {
      const id = m[1] as string;
      if (id.endsWith('_')) continue;
      const isGroup = allNodes.some((x) => x.node.exclusiveGroup === id);
      const isBuff = (ARKANISTIN_BUFF_IDS as readonly string[]).includes(id);
      const isTrigger = ownTriggers().some((x) => x.t.id === id);
      expect(nodeIds.has(id) || isGroup || isBuff || isTrigger, `doc names unknown node ${id}`).toBe(true);
    }
  });
});
