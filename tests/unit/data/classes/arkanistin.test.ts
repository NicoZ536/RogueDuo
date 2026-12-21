/**
 * Self-check of the Arkanistin talent trees, part 1 of 3: registration, ids, layout, prerequisites, reachability,
 * description values, tree structure and budgets.
 *
 * Part 2: ./arkanistin.bundles.test.ts (stats, ability mods, triggers, effects, real build compiler).
 * Part 3: ./arkanistin.docs.test.ts (docs/classes/arkanistin.md: requirement list, example builds).
 * Run all three: `npx vitest run tests/unit/data/classes/arkanistin`. Vocabulary and helpers: ./arkanistin.testkit.ts.
 *
 * The class def, the ability kit and the mods tree ('arkanistin_mods') are existing content of the sim core; the
 * five authored trees (class, three specialisations, passives) are checked strictly, the mods tree is included in
 * every class-wide rule (unique ids, references, reachability, budgets, example builds).
 */
import { describe, expect, it } from 'vitest';
import {
  ARKANISTIN_AUTHORED_TREES,
  ARKANISTIN_EXTERNAL_DEFS,
} from '../../../../src/data/content/classes/arkanistin_trees';
import { DB } from '../../../../src/data/registry';
import type { AbilityMod, TalentNode, TalentTreeDef } from '../../../../src/data/types';
import {
  ABILITIES,
  abilityById,
  allNodes,
  authored,
  AUTHORED_IDS,
  bundlesOf,
  CLASS,
  close,
  COOP_EVENTS,
  iconValid,
  ID_RE,
  isPlainStatNode,
  KINDS,
  MODS_TREE,
  numericLeaves,
  ownNodes,
  penalties,
  pointsBefore,
  rankTotal,
  SPEC_IDS,
  statusParam,
  targetsOf,
  TREE_PREFIX,
  TREES,
} from './arkanistin.testkit';

describe('arkanistin: registration and class wiring', () => {
  it('registers the five authored trees and resolves the tree ids of the ClassDef', () => {
    expect(ARKANISTIN_AUTHORED_TREES.map((t) => t.id).sort()).toEqual([...AUTHORED_IDS].sort());
    for (const t of ARKANISTIN_AUTHORED_TREES) expect(DB.talentTrees.get(t.id)).toBe(t);
    expect(TREES.map((t) => t.id).sort()).toEqual(Object.keys(TREE_PREFIX).sort());
    expect(CLASS.classTree).toBe('arkanistin_class');
    expect(CLASS.modsTree).toBe('arkanistin_mods');
    expect(CLASS.passivesTree).toBe('arkanistin_passives');
    expect(CLASS.specs.map((s) => s.id)).toEqual(SPEC_IDS);
    for (const s of CLASS.specs) {
      const tree = DB.talentTrees.get(s.tree);
      expect(tree.kind).toBe('spec');
      expect(tree.specId).toBe(s.id);
      expect(tree.color).toBe(s.color);
      expect(abilityById.get(s.ultimate)?.spec).toBe(s.id);
    }
    expect(DB.talentTrees.get(CLASS.classTree).kind).toBe('class');
    expect(DB.talentTrees.get(CLASS.passivesTree).kind).toBe('passives');
    for (const t of TREES) {
      expect(t.pool, t.id).toBe('class');
      expect(t.classId, t.id).toBe('arkanistin');
      expect(t.name.length).toBeGreaterThan(2);
      expect(t.desc.length).toBeGreaterThan(10);
    }
  });
  it('has the kit the trees build on (three starters, two skills and one ultimate per specialisation)', () => {
    for (const id of CLASS.starterSkills) expect(abilityById.get(id)?.slot, id).toBe('skill');
    for (const spec of SPEC_IDS) {
      expect(ABILITIES.filter((a) => a.spec === spec && a.slot === 'skill'), spec).toHaveLength(2);
      expect(ABILITIES.filter((a) => a.spec === spec && a.slot === 'ultimate'), spec).toHaveLength(1);
    }
    for (const id of ARKANISTIN_EXTERNAL_DEFS.zones) expect(DB.zones.has(id), id).toBe(true);
    for (const id of ARKANISTIN_EXTERNAL_DEFS.projectiles) expect(DB.projectiles.has(id), id).toBe(true);
  });
});

describe('arkanistin: node basics and layout', () => {
  it('has the contract node counts', () => {
    const count = (id: string): number => TREES.find((t) => t.id === id)?.nodes.length ?? 0;
    expect(count('arkanistin_class')).toBeGreaterThanOrEqual(24);
    expect(count('arkanistin_class')).toBeLessThanOrEqual(30);
    for (const s of SPEC_IDS) {
      expect(count(s), s).toBeGreaterThanOrEqual(16);
      expect(count(s), s).toBeLessThanOrEqual(20);
    }
    expect(count('arkanistin_passives')).toBeGreaterThanOrEqual(10);
    expect(count('arkanistin_passives')).toBeLessThanOrEqual(12);
  });
  it('has globally unique, correctly prefixed node ids and valid basic fields', () => {
    const ids = allNodes.map((x) => x.node.id);
    expect(new Set(ids).size).toBe(ids.length);
    // unique against every other tree that happens to be registered, too
    const foreign = DB.talentTrees
      .all()
      .filter((t) => !TREES.includes(t))
      .flatMap((t) => t.nodes.map((n) => n.id));
    for (const id of ids) expect(foreign.includes(id), `${id} collides with another tree`).toBe(false);
    for (const { tree, node } of allNodes) {
      expect(node.id.startsWith(TREE_PREFIX[tree.id] as string), `${node.id} prefix`).toBe(true);
      // a Feuer / Frost node must not accidentally carry the other prefix
      if (tree.id === 'ar_feuer') expect(node.id.startsWith('arfr_')).toBe(false);
      expect(node.id).toMatch(ID_RE);
      expect(KINDS.has(node.kind), `${node.id} kind`).toBe(true);
      expect(Number.isInteger(node.maxRank) && node.maxRank >= 1 && node.maxRank <= 5, `${node.id} maxRank`).toBe(true);
      expect(iconValid(node.icon), `${node.id} icon ${node.icon}`).toBe(true);
      expect(node.name.length, `${node.id} name`).toBeGreaterThan(2);
      expect(node.desc.length, `${node.id} desc`).toBeGreaterThan(10);
      expect(bundlesOf(node).length, `${node.id} has an effect`).toBeGreaterThan(0);
      expect(node.cost, `${node.id}: class nodes cost one point per rank`).toBeUndefined();
    }
    const names = ownNodes.map((x) => x.node.name);
    // node names are unique except for nodes named after the ability they unlock
    for (const { node } of ownNodes) {
      if (node.kind === 'active' || node.kind === 'ultimate') continue;
      expect(names.filter((n) => n === node.name), `${node.id}: duplicate name ${node.name}`).toHaveLength(1);
    }
    for (const { node } of ownNodes) expect(node.requiredPoints, `${node.id} requiredPoints`).toBeGreaterThanOrEqual(0);
  });
  it('lays nodes out on a tidy grid without collisions', () => {
    for (const tree of TREES) {
      const seen = new Set<string>();
      for (const n of tree.nodes) {
        expect(Number.isInteger(n.pos.x) && n.pos.x >= 0 && n.pos.x <= 8, `${n.id} x`).toBe(true);
        expect(Number.isInteger(n.pos.y) && n.pos.y >= 0 && n.pos.y <= 9, `${n.id} y`).toBe(true);
        const key = `${n.pos.x}/${n.pos.y}`;
        expect(seen.has(key), `${tree.id}: collision at ${key} (${n.id})`).toBe(false);
        seen.add(key);
      }
      // tiers are contiguous starting at 0
      const tiers = [...new Set(tree.nodes.map((n) => n.pos.y))].sort((a, b) => a - b);
      expect(tiers[0]).toBe(0);
      tiers.forEach((y, i) => expect(y, `${tree.id}: tier gap`).toBe(i));
      if (!authored(tree)) continue;
      // one point gate per tier, strictly increasing (the meta layer counts points in nodes with a LOWER gate)
      const gate = new Map<number, number>();
      for (const n of tree.nodes) {
        const g = gate.get(n.pos.y);
        if (g !== undefined) expect(n.requiredPoints, `${n.id}: same gate within a tier`).toBe(g);
        gate.set(n.pos.y, n.requiredPoints ?? 0);
      }
      expect(gate.get(0)).toBe(0);
      for (let i = 1; i < tiers.length; i++) expect(gate.get(i) as number, `${tree.id}: gate tier ${i}`).toBeGreaterThan(gate.get(i - 1) as number);
    }
  });
  it('resolves requires within the tree, flows downward (acyclic) and keeps exclusive branches side by side', () => {
    for (const tree of TREES) {
      const byId = new Map(tree.nodes.map((n) => [n.id, n]));
      for (const n of tree.nodes) {
        if (authored(tree) && n.pos.y > 0) expect(n.requires?.length ?? 0, `${n.id}: non-root node needs a prerequisite`).toBeGreaterThan(0);
        const req = (n.requires ?? []).map((id) => byId.get(id));
        req.forEach((r, i) => {
          expect(r, `${n.id}: requires ${(n.requires ?? [])[i]}`).toBeDefined();
          if (r) expect(r.pos.y, `${n.id}: prerequisite ${r.id} must be in an earlier tier`).toBeLessThan(n.pos.y);
        });
        expect(new Set(n.requires ?? []).size, `${n.id}: duplicate prerequisite`).toBe((n.requires ?? []).length);
        if (n.requiresAny) expect(req.length, `${n.id}: requiresAny needs >= 2`).toBeGreaterThanOrEqual(2);
        else {
          // "all of" prerequisites must not be mutually exclusive
          const groups = req.map((r) => r?.exclusiveGroup).filter((g): g is string => !!g);
          expect(new Set(groups).size, `${n.id}: requires exclusive nodes`).toBe(groups.length);
        }
      }
      const groups = new Map<string, TalentNode[]>();
      for (const n of tree.nodes) if (n.exclusiveGroup) groups.set(n.exclusiveGroup, [...(groups.get(n.exclusiveGroup) ?? []), n]);
      for (const [g, members] of groups) {
        expect(members.length, `${g}: members`).toBeGreaterThanOrEqual(2);
        expect(new Set(members.map((m) => m.pos.y)).size, `${g}: same tier`).toBe(1);
        expect(new Set(members.map((m) => JSON.stringify(m.requires ?? []))).size, `${g}: same prerequisites`).toBe(1);
        const xs = members.map((m) => m.pos.x).sort((a, b) => a - b);
        expect((xs[xs.length - 1] as number) - (xs[0] as number), `${g}: side by side`).toBeLessThanOrEqual(2 * (members.length - 1));
        // no foreign node sits between the members of a group
        const between = tree.nodes.filter((n) => n.pos.y === members[0]?.pos.y && n.pos.x > (xs[0] as number) && n.pos.x < (xs[xs.length - 1] as number) && n.exclusiveGroup !== g);
        expect(between.map((n) => n.id), `${g}: foreign node between the branches`).toEqual([]);
        for (const m of members) {
          expect(m.kind, `${m.id}: exclusive nodes are branches`).toBe('branch');
          expect(m.maxRank).toBe(1);
          if (authored(tree)) expect(m.desc, `${m.id}: names what it excludes`).toContain('Schließt');
        }
        if (authored(tree)) expect(g.startsWith(TREE_PREFIX[tree.id] as string), `${g}: group prefix`).toBe(true);
      }
      for (const n of tree.nodes) if (n.kind === 'branch') expect(n.exclusiveGroup, `${n.id}: branch without group`).toBeDefined();
      // group names are unique across the class
    }
    const groupTrees = new Map<string, Set<string>>();
    for (const { tree, node } of allNodes) if (node.exclusiveGroup) groupTrees.set(node.exclusiveGroup, (groupTrees.get(node.exclusiveGroup) ?? new Set()).add(tree.id));
    for (const [g, trees] of groupTrees) expect(trees.size, `${g}: one tree`).toBe(1);
  });
  it('makes every node reachable from tier 0 within its requiredPoints', () => {
    for (const tree of TREES) {
      const reachable = new Set<string>();
      for (const n of [...tree.nodes].sort((a, b) => a.pos.y - b.pos.y)) {
        const req = n.requires ?? [];
        const reqOk = req.length === 0 || (n.requiresAny ? req.some((r) => reachable.has(r)) : req.every((r) => reachable.has(r)));
        expect(reqOk, `${n.id}: prerequisites reachable`).toBe(true);
        expect(pointsBefore(tree, n), `${n.id}: needs ${n.requiredPoints} points before tier ${n.pos.y}`).toBeGreaterThanOrEqual(n.requiredPoints ?? 0);
        reachable.add(n.id);
      }
      expect(reachable.size).toBe(tree.nodes.length);
    }
  });
});

describe('arkanistin: descriptions', () => {
  it('keeps descValues in sync with maxRank, the placeholders and the actual numbers', () => {
    for (const { tree, node } of allNodes) {
      const placeholders = new Set([...node.desc.matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((m) => m[1] as string));
      expect(node.desc.replace(/\{[a-zA-Z0-9_]+\}/g, ''), `${node.id}: stray braces`).not.toMatch(/[{}]/);
      const dv = node.descValues ?? {};
      expect(Object.keys(dv).sort(), `${node.id}: placeholders vs descValues`).toEqual([...placeholders].sort());
      for (const [key, arr] of Object.entries(dv)) {
        expect(key, `${node.id}: placeholder name`).toMatch(/^v[2-6]?$/);
        expect(arr.length, `${node.id}.${key}: one value per rank`).toBe(node.maxRank);
      }
      if (!authored(tree)) continue;
      const perRank = numericLeaves(node.perRank);
      const fixed = [...numericLeaves(node.atRank1), ...numericLeaves(node.atMax)];
      for (const [key, arr] of Object.entries(dv)) {
        arr.forEach((d, i) => {
          const rank = i + 1;
          const ok =
            perRank.some((n) => close(d, Math.abs(n) * rank) || close(d, Math.abs(n) * rank * 100)) ||
            fixed.some((n) => close(d, Math.abs(n)) || close(d, Math.abs(n) * 100));
          expect(ok, `${node.id}.${key}[rank ${rank}] = ${d} matches no number of the node`).toBe(true);
        });
      }
      // every rank-scaled number (stats and ability mods in perRank) is shown as a per-rank series
      const scaled = [...(node.perRank?.stats ?? []).map((s) => s.value), ...(node.perRank?.abilityMods ?? []).map((m) => m.value ?? 0)];
      for (const n of scaled) {
        const shown = Object.values(dv).some((arr) => arr.every((d, i) => close(d, Math.abs(n) * (i + 1)) || close(d, Math.abs(n) * (i + 1) * 100)));
        expect(shown, `${node.id}: perRank value ${n} is not described`).toBe(true);
      }
      // numbers of single-rank stat / param mods are shown as well (a guaranteed status, chance 1, is described in words)
      if (node.maxRank === 1) {
        const guaranteed = (m: AbilityMod): boolean => m.value === 1 && !!m.param && statusParam(m.param)?.prefix === 'st' && statusParam(m.param)?.suffix === '';
        const once = [...(node.atRank1?.stats ?? []).map((s) => s.value), ...(node.atRank1?.abilityMods ?? []).filter((m) => m.param && !guaranteed(m)).map((m) => m.value ?? 0)];
        const shownValues = Object.values(dv).flat();
        for (const n of once) expect(shownValues.some((d) => close(d, Math.abs(n)) || close(d, Math.abs(n) * 100)), `${node.id}: value ${n} is not described`).toBe(true);
      }
      // multi-rank nodes show at least one value that grows with the rank
      if (node.maxRank > 1) expect(Object.values(dv).some((arr) => arr[0] !== arr[arr.length - 1]), `${node.id}: nothing grows with the rank`).toBe(true);
    }
  });
  it('writes player-facing text in German with real umlauts', () => {
    for (const { node } of ownNodes) {
      for (const text of [node.name, node.desc]) {
        expect(text, node.id).not.toMatch(/\b(the|and|with|your|damage|cooldown)\b/i);
        expect(text, `${node.id}: ASCII umlaut replacement`).not.toMatch(/Faehig|\bfuer\b|\bueber|zurueck|groess|stoess|moeg|koenn|waehr|laeng|staerk|schliess/i);
      }
    }
  });
});

describe('arkanistin: abilities and tree structure', () => {
  it('resolves grantAbilities and previewAbility, and unlocks skills and ultimates in the right trees', () => {
    const granted = new Map<string, string>();
    for (const { tree, node } of ownNodes) {
      if (node.previewAbility) expect(abilityById.has(node.previewAbility), `${node.id}: previewAbility`).toBe(true);
      const grants = bundlesOf(node).flatMap((b) => b.grantAbilities ?? []);
      for (const g of grants) {
        expect(abilityById.has(g), `${node.id}: grants ${g}`).toBe(true);
        expect(granted.has(g), `${g} granted twice`).toBe(false);
        granted.set(g, tree.id);
        expect(node.previewAbility, `${node.id}: preview of granted ability`).toBe(g);
        expect(node.name, `${node.id}: named after the ability`).toBe(abilityById.get(g)?.name);
        expect(abilityById.get(g)?.spec, `${node.id}: ability of this specialisation`).toBe(tree.specId);
        // the talent gate is never earlier than the level at which the kit hands the ability out
        expect(node.requiredLevel, `${node.id}: level gate`).toBeGreaterThanOrEqual(abilityById.get(g)?.unlockLevel ?? 1);
      }
      if (node.kind === 'active' || node.kind === 'ultimate') {
        expect(grants.length, `${node.id}: grants an ability`).toBe(1);
        expect(node.maxRank).toBe(1);
        expect(abilityById.get(grants[0] as string)?.slot).toBe(node.kind === 'ultimate' ? 'ultimate' : 'skill');
      } else expect(grants.length, `${node.id}: only active / ultimate nodes grant abilities`).toBe(0);
      if (node.kind === 'mod') expect(node.previewAbility, `${node.id}: mod nodes preview an ability`).toBeDefined();
      for (const m of bundlesOf(node).flatMap((b) => b.abilityMods ?? [])) {
        if (node.previewAbility && !m.ability.includes(':')) expect(m.ability, `${node.id}: mods its preview ability`).toBe(node.previewAbility);
      }
    }
    // every specialisation ability is granted by exactly one node of its tree
    for (const a of ABILITIES) if (a.spec) expect(granted.get(a.id), `${a.id}: granted in its tree`).toBe(a.spec);
    expect(granted.size).toBe(ABILITIES.filter((a) => a.spec).length);
    // mods of a spec ability live in the tree that grants it (a build never pays for an ability it cannot use)
    for (const { tree, node } of ownNodes) {
      for (const m of bundlesOf(node).flatMap((b) => b.abilityMods ?? [])) {
        const spec = abilityById.get(m.ability)?.spec;
        if (spec) expect(tree.id, `${node.id}: mods ${m.ability} outside ${spec}`).toBe(spec);
      }
      for (const t of bundlesOf(node).flatMap((b) => b.triggers ?? [])) {
        const spec = t.cond?.abilityId ? abilityById.get(t.cond.abilityId)?.spec : undefined;
        if (spec) expect(tree.id, `${node.id}: trigger on ${t.cond?.abilityId} outside ${spec}`).toBe(spec);
        for (const fx of t.effects) {
          const cdSpec = fx.op === 'cooldown' && fx.ability ? abilityById.get(fx.ability)?.spec : undefined;
          if (cdSpec) expect(tree.id, `${node.id}: cooldown of ${fx.op === 'cooldown' ? fx.ability : ''} outside ${cdSpec}`).toBe(cdSpec);
        }
      }
    }
  });
  it('requires the ability a mod changes: mods and variants hang below the node that grants it', () => {
    for (const tree of ARKANISTIN_AUTHORED_TREES) {
      const byId = new Map(tree.nodes.map((n) => [n.id, n]));
      const grantNode = new Map<string, string>();
      for (const n of tree.nodes) for (const g of n.atRank1?.grantAbilities ?? []) grantNode.set(g, n.id);
      const ancestors = (n: TalentNode, seen = new Set<string>()): Set<string> => {
        for (const r of n.requires ?? []) {
          if (seen.has(r)) continue;
          seen.add(r);
          const rn = byId.get(r);
          if (rn) ancestors(rn, seen);
        }
        return seen;
      };
      for (const n of tree.nodes) {
        const abilities = new Set(bundlesOf(n).flatMap((b) => b.abilityMods ?? []).map((m) => m.ability).filter((a) => grantNode.has(a)));
        for (const a of abilities) expect(ancestors(n).has(grantNode.get(a) as string), `${n.id} mods ${a} without requiring ${grantNode.get(a)}`).toBe(true);
      }
    }
  });
  it('gives every specialisation tree its required structure', () => {
    for (const specId of SPEC_IDS) {
      const tree = TREES.find((t) => t.id === specId) as TalentTreeDef;
      const kind = (k: string): TalentNode[] => tree.nodes.filter((n) => n.kind === k);
      expect(kind('active'), `${specId}: two skill nodes`).toHaveLength(2);
      expect(kind('ultimate'), `${specId}: one ultimate node`).toHaveLength(1);
      expect(kind('ultimate')[0]?.atRank1?.grantAbilities).toEqual([CLASS.specs.find((s) => s.id === specId)?.ultimate]);
      expect(new Set(kind('branch').map((n) => n.exclusiveGroup)).size, `${specId}: exclusive choices`).toBeGreaterThanOrEqual(2);
      const partnerNodes = [...kind('synergy'), ...kind('coop')];
      expect(partnerNodes.length, `${specId}: synergy / coop nodes`).toBeGreaterThanOrEqual(2);
      const lastTier = Math.max(...tree.nodes.map((n) => n.pos.y));
      const keystone = kind('keystone');
      const mastery = kind('mastery');
      expect(keystone, `${specId}: keystone`).toHaveLength(1);
      expect(mastery, `${specId}: mastery`).toHaveLength(1);
      expect(keystone[0]?.pos.y).toBe(lastTier);
      expect(mastery[0]?.pos.y).toBe(lastTier);
      expect(mastery[0]?.maxRank).toBe(5);
      expect(tree.nodes.filter((n) => n.pos.y === lastTier)).toHaveLength(2);
      // the ultimate sits below both skills in point cost and is required for keystone and mastery chain
      const ult = kind('ultimate')[0] as TalentNode;
      for (const a of kind('active')) expect(a.pos.y, `${a.id}: before the ultimate`).toBeLessThan(ult.pos.y);
      expect(keystone[0]?.requires).toContain(ult.id);
    }
  });
  it('makes synergy / coop nodes reward acting with the partner', () => {
    const partnerNodes = ownNodes.filter((x) => x.node.kind === 'synergy' || x.node.kind === 'coop');
    expect(partnerNodes.length).toBeGreaterThanOrEqual(9);
    const used = new Set<string>();
    for (const { node } of partnerNodes) {
      const triggers = bundlesOf(node).flatMap((b) => b.triggers ?? []);
      const aware = triggers.filter((t) => COOP_EVENTS.has(t.on) || t.cond?.partnerWithin !== undefined || t.cond?.partnerDowned !== undefined || t.cond?.partnerBeyond !== undefined);
      expect(aware.length, `${node.id}: rewards acting with the partner`).toBeGreaterThan(0);
      for (const t of aware) {
        if (COOP_EVENTS.has(t.on)) used.add(t.on);
        for (const k of ['partnerWithin', 'partnerBeyond', 'partnerDowned'] as const) if (t.cond?.[k] !== undefined) used.add(k);
      }
      expect(node.kind === 'synergy' ? triggers.some((t) => t.on === 'onSynergy') : true, `${node.id}: synergy nodes react to synergies`).toBe(true);
    }
    // the class uses the whole partner vocabulary at least once
    for (const k of ['onSynergy', 'onRevive', 'onAllyDowned', 'onSoulAct', 'partnerWithin', 'partnerBeyond']) expect(used.has(k), k).toBe(true);
    // every spec has a way to help a downed partner
    for (const specId of SPEC_IDS) {
      const tree = TREES.find((t) => t.id === specId) as TalentTreeDef;
      expect(tree.nodes.some((n) => bundlesOf(n).some((b) => (b.triggers ?? []).some((t) => t.on === 'onAllyDowned'))), `${specId}: onAllyDowned`).toBe(true);
    }
  });
  it('gives keystones a real drawback and level gates to keystones and ultimates', () => {
    const keystones = ownNodes.filter((x) => x.node.kind === 'keystone');
    expect(keystones).toHaveLength(4);
    for (const { node } of keystones) {
      expect(node.requiredLevel, `${node.id}: level gate`).toBeGreaterThanOrEqual(30);
      expect(node.maxRank).toBe(1);
      expect(penalties(node).length, `${node.id}: drawback`).toBeGreaterThan(0);
      expect(node.desc, `${node.id}: names its price`).toContain('Dafür');
    }
    for (const { node } of ownNodes) if (node.kind === 'ultimate') expect(node.requiredLevel, `${node.id}: level gate`).toBeGreaterThanOrEqual(10);
    // nothing but keystones carries a penalty without a compensating exclusive choice
    for (const { node } of ownNodes) if (penalties(node).length > 0) expect(node.kind === 'keystone' || node.kind === 'branch', `${node.id}: penalty outside keystone / branch`).toBe(true);
  });
  it('does not duplicate what the mods tree already offers', () => {
    // upgrade directions of the mods tree = ability mods of its non-branch nodes (`slot:` selectors expanded;
    // `tag:` masteries are global multipliers and do not count as a direction of a single ability)
    const taken = new Set<string>();
    for (const n of MODS_TREE.nodes) {
      if (n.kind === 'branch') continue;
      for (const m of bundlesOf(n).flatMap((b) => b.abilityMods ?? [])) {
        if (m.ability.startsWith('tag:')) continue;
        for (const a of targetsOf(m.ability)) taken.add(`${a.id}|${m.param ?? `flag:${m.flag}`}`);
      }
    }
    expect(taken.size).toBeGreaterThan(10);
    for (const { node } of ownNodes) {
      for (const m of bundlesOf(node).flatMap((b) => b.abilityMods ?? [])) {
        if (m.ability.includes(':')) continue;
        const key = `${m.ability}|${m.param ?? `flag:${m.flag}`}`;
        expect(taken.has(key), `${node.id}: ${key} is already a mods-tree direction`).toBe(false);
      }
    }
    // and no authored node re-implements a Feuerball form
    for (const { node } of ownNodes) expect(node.exclusiveGroup === 'ar_feuerball_form').toBe(false);
  });
  it('keeps the share of plain stat nodes at or below 35 % and the point totals inside the budget', () => {
    const plain = allNodes.filter((x) => isPlainStatNode(x.node));
    const share = plain.length / allNodes.length;
    expect(share, `plain stat share ${(share * 100).toFixed(1)} %`).toBeLessThanOrEqual(0.35);
    for (const tree of TREES) {
      const p = tree.nodes.filter(isPlainStatNode).length / tree.nodes.length;
      expect(p, `${tree.id}: plain stat share ${(p * 100).toFixed(1)} %`).toBeLessThanOrEqual(0.45);
    }
    const total = TREES.reduce((sum, t) => sum + rankTotal(t), 0);
    expect(total, 'total ranks').toBeGreaterThanOrEqual(180);
    expect(total, 'total ranks').toBeLessThanOrEqual(230);
    // a single tree must never be able to swallow more than the whole level-60 budget (~70 points)
    for (const t of TREES) expect(rankTotal(t), t.id).toBeLessThanOrEqual(60);
  });
});
