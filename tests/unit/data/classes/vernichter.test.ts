/**
 * Self-check of the Vernichter talent trees (class tree, three specialisations, passives) against the existing
 * class kit (ClassDef + abilities + mods tree): ids, references, tree structure, description values, engine
 * semantics, budgets, the example builds and the completeness of the engine requirement list in
 * docs/classes/vernichter.md.
 *
 * Pure data test: it imports the class file, the mods file, the trees module and the registry — not the sim.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import '../../../../src/data/content/classes/vernichter';
import '../../../../src/data/content/classes/vernichter_mods';
import { VERNICHTER_TREES } from '../../../../src/data/content/classes/vernichter_trees';
import { DB } from '../../../../src/data/registry';
import type { AbilityDef, EffectOp, StatMod, TalentNode } from '../../../../src/data/types';
import { DAMAGE_TYPES, STATUS_IDS } from '../../../../src/shared/ids';
import {
  ABILITIES,
  ABILITY_CORE_FIELDS,
  ALL_TREES,
  CLASS,
  CLASS_ID,
  COND_KEYS,
  EFFECT_TARGETS,
  EVENTS_WITH_ABILITY,
  EVENTS_WITH_DTYPE,
  EVENTS_WITH_ENEMY_TARGET,
  EVENTS_WITH_POSITION,
  EXISTING_ABILITY_FLAGS,
  EXPECTED_ABILITY_FLAGS,
  EXPECTED_BUNDLE_FLAGS,
  EXPECTED_EFFECT_SCRIPTS,
  EXPECTED_NEW_PARAMS,
  FLAT_STATS,
  GENERIC_FLAG_RE,
  ID_RE,
  MODS_TREE,
  NEW_TREES,
  RAGE_MAX,
  SPEC_IDS,
  STANDARD,
  STATS_WITH_BASE,
  STAT_IDS,
  STAT_OPS,
  TREE_PREFIX,
  TRIGGER_EVENTS,
  VFX_RE,
  abilityById,
  abilityTags,
  allNodes,
  bundlesOf,
  close,
  flagsOf,
  grantsOf,
  hasDrawback,
  iconValid,
  isPlainStatNode,
  modsAtMax,
  modsOf,
  newNodes,
  newTriggers,
  nodeById,
  numericLeaves,
  paramKnown,
  pointsBefore,
  rankTotal,
  resolveParam,
  statsOf,
  targetsOf,
  triggersOf,
} from './vernichter.testkit';

// ── Tests ────────────────────────────────────────────────────────────────────

describe('vernichter trees: registration and class contract', () => {
  it('registers the five new trees and resolves every tree id of the ClassDef', () => {
    expect(NEW_TREES).toBe(VERNICHTER_TREES);
    expect(VERNICHTER_TREES).toHaveLength(5);
    for (const t of VERNICHTER_TREES) expect(DB.talentTrees.get(t.id)).toBe(t);
    expect(ALL_TREES.map((t) => t.id).sort()).toEqual(Object.keys(TREE_PREFIX).sort());
    expect(DB.talentTrees.get(CLASS.classTree).kind).toBe('class');
    expect(DB.talentTrees.get(CLASS.modsTree).kind).toBe('mods');
    expect(DB.talentTrees.get(CLASS.passivesTree).kind).toBe('passives');
    expect(CLASS.specs.map((s) => s.id)).toEqual(SPEC_IDS);
    for (const s of CLASS.specs) {
      const tree = DB.talentTrees.get(s.tree);
      expect(tree.kind, s.id).toBe('spec');
      expect(tree.specId, s.id).toBe(s.id);
      expect(tree.color, s.id).toBe(s.color);
      expect(tree.name, s.id).toBe(s.name);
    }
    for (const t of ALL_TREES) {
      expect(t.pool, t.id).toBe('class');
      expect(t.classId, t.id).toBe(CLASS_ID);
      expect(t.name.length, t.id).toBeGreaterThan(2);
      expect(t.desc.length, t.id).toBeGreaterThan(10);
    }
  });
  it('has the required node counts per tree', () => {
    const count = (id: string): number => DB.talentTrees.get(id).nodes.length;
    expect(count('vernichter_class')).toBeGreaterThanOrEqual(24);
    expect(count('vernichter_class')).toBeLessThanOrEqual(30);
    for (const s of SPEC_IDS) {
      expect(count(s), s).toBeGreaterThanOrEqual(16);
      expect(count(s), s).toBeLessThanOrEqual(20);
    }
    expect(count('vernichter_passives')).toBeGreaterThanOrEqual(10);
    expect(count('vernichter_passives')).toBeLessThanOrEqual(12);
  });
  it('builds on the kit that exists in the class file', () => {
    // the ids the trees rely on — if the class file changes them, the trees have to follow
    for (const id of [
      'vn_basic_grossschwert', 'vn_basic_kriegshammer', 'vn_basic_doppelaxt', 'vn_dash', 'vn_zerschmetterer', 'vn_wirbelsturm', 'vn_kriegsschrei',
      'vn_blutrausch', 'vn_rasende_klinge', 'vn_unaufhaltsam', 'vn_erderschuetterung', 'vn_blutdurst', 'vn_todesurteil', 'vn_weltenspalter',
      'vn_bollwerk', 'vn_seelenernte',
    ]) {
      expect(abilityById.has(id), id).toBe(true);
    }
    expect(CLASS.resource.max).toBe(RAGE_MAX);
    for (const spec of SPEC_IDS) {
      expect(ABILITIES.filter((a) => a.spec === spec && a.slot === 'skill'), spec).toHaveLength(2);
      expect(ABILITIES.filter((a) => a.spec === spec && a.slot === 'ultimate'), spec).toHaveLength(1);
    }
    // custom scripts that apply self_/ally_ statuses keep doing so (see SELF_STATUS_ABILITIES)
    expect(abilityById.get('vn_dash')?.script).toBe('dash');
    expect(abilityById.get('vn_unaufhaltsam')?.script).toBeUndefined(); // own script: selfBuff + ram loop
    // binding rule (GAME_DESIGN §2): specialisation abilities come only from their talent nodes
    for (const a of ABILITIES) {
      if (a.spec) expect(a.unlockLevel, `${a.id} is talent-granted`).toBeUndefined();
      else expect(a.unlockLevel, a.id).toBe(1);
    }
  });
});

describe('vernichter trees: nodes', () => {
  it('has globally unique, correctly prefixed node ids and valid basic fields', () => {
    const ids = allNodes.map((x) => x.node.id);
    expect(new Set(ids).size).toBe(ids.length);
    const kinds = new Set(['passive', 'active', 'mod', 'branch', 'synergy', 'ultimate', 'mechanic', 'coop', 'mastery', 'keystone']);
    for (const { tree, node } of allNodes) {
      expect(node.id.startsWith(TREE_PREFIX[tree.id] as string), `${node.id} prefix`).toBe(true);
      expect(node.id).toMatch(ID_RE);
      expect(kinds.has(node.kind), `${node.id} kind`).toBe(true);
      expect(Number.isInteger(node.maxRank) && node.maxRank >= 1 && node.maxRank <= 5, `${node.id} maxRank`).toBe(true);
      expect(iconValid(node.icon), `${node.id} icon ${node.icon}`).toBe(true);
      expect(node.name.length, `${node.id} name`).toBeGreaterThan(2);
      expect(node.desc.length, `${node.id} desc`).toBeGreaterThan(10);
      expect(bundlesOf(node).length, `${node.id} has an effect`).toBeGreaterThan(0);
      expect(node.cost, `${node.id}: class trees cost 1 point per rank`).toBeUndefined();
    }
    for (const { node } of newNodes) expect(node.requiredPoints, `${node.id} requiredPoints`).toBeGreaterThanOrEqual(0);
    // names are unique within the class (no two talents with the same title)
    const names = allNodes.map((x) => x.node.name);
    const activeNames = new Set(allNodes.filter((x) => x.node.kind === 'active' || x.node.kind === 'ultimate').map((x) => x.node.name));
    expect(new Set(names).size, 'node names unique').toBe(names.length);
    // ability nodes carry the name of the ability they unlock
    for (const { node } of newNodes) {
      if (node.kind === 'active' || node.kind === 'ultimate') expect(abilityById.get(grantsOf(node)[0] as string)?.name, node.id).toBe(node.name);
      else expect(activeNames.has(node.name), `${node.id}: name collides with an ability node`).toBe(false);
    }
  });
  it('lays nodes out on a tidy grid without collisions', () => {
    for (const tree of ALL_TREES) {
      const seen = new Set<string>();
      for (const n of tree.nodes) {
        expect(Number.isInteger(n.pos.x) && n.pos.x >= 0 && n.pos.x <= 8, `${n.id} x`).toBe(true);
        expect(Number.isInteger(n.pos.y) && n.pos.y >= 0 && n.pos.y <= 9, `${n.id} y`).toBe(true);
        const key = `${n.pos.x}/${n.pos.y}`;
        expect(seen.has(key), `${tree.id}: collision at ${key} (${n.id})`).toBe(false);
        seen.add(key);
      }
    }
    for (const tree of NEW_TREES) {
      // tiers are contiguous starting at 0, share one point gate and the gates never decrease
      const tiers = [...new Set(tree.nodes.map((n) => n.pos.y))].sort((a, b) => a - b);
      expect(tiers[0]).toBe(0);
      tiers.forEach((y, i) => expect(y, `${tree.id}: tier gap`).toBe(i));
      const gate = new Map<number, number>();
      for (const n of tree.nodes) {
        const g = gate.get(n.pos.y);
        if (g !== undefined) expect(n.requiredPoints, `${n.id}: same gate within a tier`).toBe(g);
        gate.set(n.pos.y, n.requiredPoints ?? 0);
      }
      expect(gate.get(0)).toBe(0);
      for (let i = 1; i < tiers.length; i++) expect(gate.get(i) as number, `${tree.id}: gate tier ${i}`).toBeGreaterThan(gate.get(i - 1) as number);
      // neighbours in a tier keep one column of air unless they are an exclusive pair's anchor points
      for (const n of tree.nodes) for (const m of tree.nodes) if (n !== m && n.pos.y === m.pos.y) expect(Math.abs(n.pos.x - m.pos.x), `${n.id} / ${m.id}`).toBeGreaterThanOrEqual(2);
    }
  });
  it('resolves requires within the tree, flows downward (acyclic) and keeps exclusive branches side by side', () => {
    for (const tree of ALL_TREES) {
      const isNew = NEW_TREES.includes(tree);
      const byId = new Map(tree.nodes.map((n) => [n.id, n]));
      for (const n of tree.nodes) {
        if (isNew && n.pos.y > 0) expect(n.requires?.length ?? 0, `${n.id}: non-root node needs a prerequisite`).toBeGreaterThan(0);
        const req = (n.requires ?? []).map((id) => byId.get(id));
        req.forEach((r, i) => {
          expect(r, `${n.id}: requires ${(n.requires ?? [])[i]}`).toBeDefined();
          if (r) expect(r.pos.y, `${n.id}: prerequisite ${r.id} must be in an earlier tier`).toBeLessThan(n.pos.y);
          // lines stay short: a prerequisite is at most three columns away
          if (r && isNew) expect(Math.abs(r.pos.x - n.pos.x), `${n.id}: prerequisite ${r.id} is far away`).toBeLessThanOrEqual(3);
        });
        if (n.requiresAny) {
          expect(req.length, `${n.id}: requiresAny needs >= 2`).toBeGreaterThanOrEqual(2);
        } else {
          // "all of" prerequisites must not be mutually exclusive
          const groups = req.map((r) => r?.exclusiveGroup).filter((g): g is string => !!g);
          expect(groups.length, `${n.id}: requires an exclusive node without requiresAny`).toBe(0);
        }
      }
      const groups = new Map<string, TalentNode[]>();
      for (const n of tree.nodes) if (n.exclusiveGroup) groups.set(n.exclusiveGroup, [...(groups.get(n.exclusiveGroup) ?? []), n]);
      for (const [g, members] of groups) {
        if (isNew) expect(g.startsWith(TREE_PREFIX[tree.id] as string), `${g}: group prefix`).toBe(true);
        expect(members.length, `${g}: members`).toBeGreaterThanOrEqual(2);
        expect(new Set(members.map((m) => m.pos.y)).size, `${g}: same tier`).toBe(1);
        expect(new Set(members.map((m) => JSON.stringify(m.requires ?? []))).size, `${g}: same prerequisites`).toBe(1);
        const xs = members.map((m) => m.pos.x).sort((a, b) => a - b);
        expect((xs[xs.length - 1] as number) - (xs[0] as number), `${g}: side by side`).toBeLessThanOrEqual(2 * (members.length - 1));
        for (const m of members) {
          expect(m.kind, `${m.id}: exclusive nodes are branches`).toBe('branch');
          expect(m.maxRank).toBe(1);
          if (isNew) for (const other of members) if (other !== m) expect(m.desc, `${m.id}: names the excluded choice`).toContain(`Schließt ${other.name} aus`);
        }
      }
      for (const n of tree.nodes) if (n.kind === 'branch') expect(n.exclusiveGroup, `${n.id}: branch without group`).toBeDefined();
    }
    // exclusive group ids are unique across the class
    const owners = new Map<string, string>();
    for (const { tree, node } of allNodes) {
      if (!node.exclusiveGroup) continue;
      expect(owners.get(node.exclusiveGroup) ?? tree.id, `${node.exclusiveGroup} spans trees`).toBe(tree.id);
      owners.set(node.exclusiveGroup, tree.id);
    }
  });
  it('makes every node reachable from tier 0 within its requiredPoints and level', () => {
    for (const tree of ALL_TREES) {
      const reachable = new Set<string>();
      for (const n of [...tree.nodes].sort((a, b) => a.pos.y - b.pos.y)) {
        const req = n.requires ?? [];
        const reqOk = req.length === 0 || (n.requiresAny ? req.some((r) => reachable.has(r)) : req.every((r) => reachable.has(r)));
        expect(reqOk, `${n.id}: prerequisites reachable`).toBe(true);
        expect(pointsBefore(tree, n), `${n.id}: needs ${n.requiredPoints} points before tier ${n.pos.y}`).toBeGreaterThanOrEqual(n.requiredPoints ?? 0);
        if (n.requiredLevel !== undefined) expect(n.requiredLevel >= 1 && n.requiredLevel <= 60, `${n.id}: level gate`).toBe(true);
        // a level-N character owns N − 1 class points: the point gate must be payable at the level gate of the last tier
        expect(n.requiredPoints ?? 0, `${n.id}: point gate`).toBeLessThanOrEqual(59);
        reachable.add(n.id);
      }
      expect(reachable.size).toBe(tree.nodes.length);
    }
  });
  it('keeps descValues in sync with maxRank, the placeholders and the actual numbers', () => {
    for (const { tree, node } of allNodes) {
      const placeholders = new Set([...node.desc.matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((m) => m[1] as string));
      expect(node.desc.replace(/\{[a-zA-Z0-9_]+\}/g, ''), `${node.id}: stray braces`).not.toMatch(/[{}]/);
      const dv = node.descValues ?? {};
      expect(Object.keys(dv).sort(), `${node.id}: placeholders vs descValues`).toEqual([...placeholders].sort());
      for (const [key, arr] of Object.entries(dv)) expect(arr.length, `${node.id}.${key}: one value per rank`).toBe(node.maxRank);
      if (!NEW_TREES.includes(tree)) continue;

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
      // numbers of once-only stat / param mods are shown as well — except "more −1" (= removes it) and a
      // guaranteed status application (`st_<status>` = 1), which the text states in words
      const once = [
        ...(node.atRank1?.stats ?? []).map((s) => s.value),
        ...(node.atRank1?.abilityMods ?? []).filter((m) => m.param && m.value !== -1 && !(m.value === 1 && /^st_[a-z]+$/.test(m.param))).map((m) => m.value ?? 0),
      ];
      const shownValues = Object.values(dv).flat();
      for (const n of once) expect(shownValues.some((d) => close(d, Math.abs(n)) || close(d, Math.abs(n) * 100)), `${node.id}: value ${n} is not described`).toBe(true);
      // multi-rank nodes describe something that grows; single-rank nodes never use per-rank bundles
      if (node.maxRank > 1) expect(scaled.length, `${node.id}: multi-rank node without per-rank growth`).toBeGreaterThan(0);
      else expect(node.perRank, `${node.id}: single-rank node uses atRank1`).toBeUndefined();
      expect(node.atMax, `${node.id}: atMax is not used by this class`).toBeUndefined();
    }
  });
});

describe('vernichter trees: mod bundles (stats, ability mods, triggers, effects)', () => {
  it('uses only valid stat ids and ops with the engine semantics of each stat kind', () => {
    const check = (where: string, s: StatMod): void => {
      expect(STAT_IDS.has(s.stat), `${where}: stat ${s.stat}`).toBe(true);
      expect(STAT_OPS.has(s.op), `${where}: op ${s.op}`).toBe(true);
      expect(Number.isFinite(s.value) && s.value !== 0, `${where}: value`).toBe(true);
      // `inc` on a standard stat without a base value does nothing
      if (STANDARD.has(s.stat) && s.op === 'inc') expect(STATS_WITH_BASE.has(s.stat), `${where}: inc on base-less ${s.stat}`).toBe(true);
      // percentages of maxHp / armor are never written as flat adds
      if ((s.stat === 'maxHp' || s.stat === 'armor') && s.op === 'add') expect(Math.abs(s.value), `${where}: flat ${s.stat}`).toBeGreaterThanOrEqual(1);
      if (s.stat === 'damageTaken') expect(s.op, `${where}: damageTaken uses more`).toBe('more');
      if (s.op === 'more') expect(s.value, `${where}: more below −1`).toBeGreaterThan(-1);
    };
    for (const { node } of newNodes) for (const s of statsOf(node)) check(node.id, s);
    for (const { node, t } of newTriggers()) {
      for (const fx of t.effects) {
        if (fx.op !== 'buff') continue;
        expect(fx.stats.length, `${node.id}: buff ${fx.id}`).toBeGreaterThan(0);
        for (const s of fx.stats) check(`${node.id}/${fx.id}`, s);
      }
    }
  });
  it('resolves every AbilityMod (ability / tag: / slot:, param or flag) against the real kit', () => {
    const customFlags = new Set<string>();
    const newParams = new Set<string>();
    for (const { tree, node } of allNodes) {
      for (const m of modsOf(node)) {
        const where = node.id;
        const targets = targetsOf(m.ability);
        if (m.ability.startsWith('tag:')) expect(abilityTags.has(m.ability.slice(4)), `${where}: ${m.ability}`).toBe(true);
        else if (m.ability.startsWith('slot:')) expect(['basic', 'skill', 'dash', 'ultimate'], `${where}: ${m.ability}`).toContain(m.ability.slice(5));
        expect(targets.length, `${where}: ${m.ability} addresses an ability`).toBeGreaterThan(0);
        expect((m.param !== undefined) !== (m.flag !== undefined), `${where}: exactly one of param / flag`).toBe(true);
        if (m.flag !== undefined) {
          expect(m.op === undefined && m.value === undefined, `${where}: flag mods carry no number`).toBe(true);
          if (GENERIC_FLAG_RE.test(m.flag)) continue; // dtype:<type> / tag:<tag> are resolved by the engine itself
          expect(m.flag, `${where}: flag name`).toMatch(ID_RE);
          expect(m.ability.includes(':'), `${where}: script flags address one ability`).toBe(false);
          if (!EXISTING_ABILITY_FLAGS.includes(`${m.ability}:${m.flag}`)) customFlags.add(`${m.ability}:${m.flag}`);
          continue;
        }
        const param = m.param as string;
        expect(m.op !== undefined && STAT_OPS.has(m.op), `${where}: op of ${param}`).toBe(true);
        expect(typeof m.value === 'number' && m.value !== 0, `${where}: value of ${param}`).toBe(true);
        if (!NEW_TREES.includes(tree)) continue;
        for (const a of targets) {
          if (!paramKnown(a, param)) {
            expect(m.ability, `${where}: unknown param ${param} must address one ability`).toBe(a.id);
            newParams.add(`${a.id}:${param}`);
          }
          // inc / more on a missing or zero base would silently do nothing
          const base = ABILITY_CORE_FIELDS.has(param) ? ((a as unknown as Record<string, number | undefined>)[param] ?? (param === 'charges' ? 1 : 0)) : (a.params[param] ?? 0);
          if (m.op !== 'add') expect(base, `${where}: ${m.op} on zero ${a.id}.${param}`).not.toBe(0);
          // selectors never touch resource generation (engine rule) — generation is changed by id only
          if (param === 'cost' && a.cost < 0) expect(m.ability, `${where}: generation of ${a.id}`).toBe(a.id);
        }
      }
    }
    expect([...customFlags].sort()).toEqual(EXPECTED_ABILITY_FLAGS);
    expect([...newParams].sort()).toEqual(EXPECTED_NEW_PARAMS);
    // every new param belongs to a requested flag on the same ability and is introduced by the node that sets the flag
    for (const p of EXPECTED_NEW_PARAMS) {
      const [ability, param] = p.split(':') as [string, string];
      const setters = newNodes.filter(({ node }) => modsOf(node).some((m) => m.ability === ability && m.param === param));
      expect(setters.length, p).toBe(1);
      const flags = modsOf((setters[0] as { node: TalentNode }).node).filter((m) => m.ability === ability && m.flag && !GENERIC_FLAG_RE.test(m.flag));
      expect(flags.length, `${p}: set together with its flag`).toBe(1);
    }
  });
  it('keeps ability numbers sane when a node is maxed', () => {
    for (const { node } of newNodes) {
      const mods = modsAtMax(node);
      for (const m of mods) {
        if (!m.mod.param) continue;
        for (const a of targetsOf(m.mod.ability)) {
          const v = resolveParam(a, m.mod.param, mods);
          if (m.mod.param === 'cost' && a.cost < 0) expect(v, `${node.id}: ${a.id} generation`).toBeLessThanOrEqual(0);
          else expect(v, `${node.id}: ${a.id}.${m.mod.param}`).toBeGreaterThanOrEqual(0);
          if (m.mod.param === 'cooldown') expect(v, `${node.id}: ${a.id} cooldown`).toBeGreaterThanOrEqual(a.cooldown * 0.5);
          if (m.mod.param === 'charges') expect(v, `${node.id}: ${a.id} charges`).toBeGreaterThanOrEqual(1);
        }
      }
    }
    const at = (ability: string, param: string, ...nodes: string[]): number =>
      resolveParam(abilityById.get(ability) as AbilityDef, param, nodes.flatMap((id) => modsAtMax(nodeById(id))));
    // spot checks of the documented numbers
    expect(at('vn_kriegsschrei', 'cost', 'vnc_markerschuetternd')).toBeCloseTo(-40);
    expect(at('vn_kriegsschrei', 'cost', 'vnc_markerschuetternd', 'vnc_ewiger_zorn')).toBeCloseTo(0);
    expect(at('vn_kriegsschrei', 'cooldown', 'vnc_hallender_schrei')).toBeCloseTo(18 * 0.76);
    expect(at('vn_kriegsschrei', 'ally_might_stacks', 'vnc_kriegsherr')).toBe(2);
    expect(at('vn_zerschmetterer', 'cost', 'vnc_urgewalt')).toBeCloseTo(17);
    expect(at('vn_zerschmetterer', 'coeff', 'vnc_zertruemmern')).toBeCloseTo(2.8 * 1.24);
    expect(at('vn_dash', 'charges', 'vnw_koloss')).toBe(1);
    expect(at('vn_dash', 'charges', 'vnw_koloss', 'vnm_dash_ladung')).toBe(2);
    expect(at('vn_dash', 'distance', 'vnc_ansturm_eisenschritt')).toBeCloseTo(4);
    expect(at('vn_blutrausch', 'self_enrage', 'vnb_rausch_todesrausch')).toBeCloseTo(5);
    expect(at('vn_blutrausch', 'self_might', 'vnb_rausch_todesrausch')).toBeCloseTo(at('vn_blutrausch', 'self_enrage', 'vnb_rausch_todesrausch'));
    expect(at('vn_blutrausch', 'cooldown', 'vnb_blutgier', 'vnb_rausch_todesrausch')).toBeCloseTo(15 * 0.82);
    expect(at('vn_blutrausch', 'lifesteal', 'vnb_blutgier')).toBeCloseTo(0.08);
    expect(at('vn_rasende_klinge', 'charges', 'vnb_klinge_zerfleischen')).toBe(3);
    expect(at('vn_rasende_klinge', 'charges', 'vnb_klinge_wiederkehr')).toBe(1);
    expect(at('vn_rasende_klinge', 'cost', 'vnb_klingentanz')).toBeCloseTo(14);
    expect(at('vn_unaufhaltsam', 'shieldPct', 'vnw_eiserner_wille', 'vnw_haltung_rammbock')).toBeCloseTo(0.16);
    expect(at('vn_unaufhaltsam', 'self_fortify_stacks', 'vnw_haltung_fels')).toBe(3);
    expect(at('vn_erderschuetterung', 'knockback', 'vnw_beben_fessel')).toBe(0);
    expect(at('vn_erderschuetterung', 'length', 'vnw_bebende_erde')).toBeCloseTo(11);
    expect(at('vn_erderschuetterung', 'range', 'vnw_bebende_erde')).toBeCloseTo(at('vn_erderschuetterung', 'length', 'vnw_bebende_erde'));
    expect(at('vn_blutdurst', 'healPct', 'vns_seelentrunk', 'vns_durst_seelenschlag')).toBeCloseTo(0.09);
    expect(at('vn_blutdurst', 'arc', 'vns_durst_weit')).toBeCloseTo(180);
    expect(at('vn_todesurteil', 'executeBelow', 'vns_richtspruch')).toBeCloseTo(0.44);
    expect(at('vn_todesurteil', 'st_soulrot_stacks', 'vns_urteil_verdammnis')).toBe(2);
    expect(at('vn_basic_grossschwert', 'arc', 'vnc_waffenmeister')).toBeCloseTo(160);
    expect(at('vn_basic_grossschwert', 'armorPen', 'vns_brechende_hiebe')).toBeCloseTo(0.35 + 0.18);
  });
  it('does not repeat what the existing mods tree already offers', () => {
    const concrete = (nodes: TalentNode[]): Map<string, string> => {
      const out = new Map<string, string>();
      for (const n of nodes) {
        for (const m of modsOf(n)) {
          if (m.param !== undefined && ABILITY_CORE_FIELDS.has(m.param)) continue; // core fields (cooldown, cost …) are shared ground
          for (const a of targetsOf(m.ability)) out.set(`${a.id}:${m.param ?? `flag ${m.flag}`}`, n.id);
        }
      }
      return out;
    };
    const mods = concrete(MODS_TREE.nodes);
    const mine = concrete(newNodes.map((x) => x.node));
    for (const [key, id] of mine) expect(mods.has(key), `${id} repeats ${mods.get(key)} (${key})`).toBe(false);
    // and no two selectors of the new trees set the same script flag twice
    const flagSetters = newNodes.flatMap(({ node }) => modsOf(node).filter((m) => m.flag && !GENERIC_FLAG_RE.test(m.flag)).map((m) => `${m.ability}:${m.flag}`));
    expect(new Set(flagSetters).size).toBe(flagSetters.length);
  });
  it('declares exactly the documented bundle flags and effect scripts', () => {
    const flags = new Set<string>();
    for (const { node } of newNodes) for (const f of flagsOf(node)) flags.add(f);
    for (const f of flags) expect(f).toMatch(/^vn_[a-z0-9_]+$/);
    expect([...flags].sort()).toEqual(EXPECTED_BUNDLE_FLAGS);
    expect(flagsOf(MODS_TREE.nodes[0] as TalentNode)).toEqual([]);
    for (const n of MODS_TREE.nodes) expect(flagsOf(n), `${n.id}: mods tree has no bundle flags`).toEqual([]);
    const scripts = new Set<string>();
    for (const { t } of newTriggers()) for (const fx of t.effects) if (fx.op === 'script') scripts.add(fx.id);
    expect([...scripts].sort()).toEqual(EXPECTED_EFFECT_SCRIPTS);
  });
  it('has well-formed triggers that the trigger engine can actually evaluate', () => {
    const ids: string[] = [...(CLASS.passive.bundle.triggers ?? []).map((t) => t.id as string)];
    for (const { node, t } of newTriggers()) {
      const where = `${node.id}/${t.id}`;
      expect(t.id, `${where}: trigger id`).toMatch(ID_RE);
      expect((t.id as string) === node.id || (t.id as string).startsWith(`${node.id}_`), `${where}: trigger id derives from the node id`).toBe(true);
      ids.push(t.id as string);
      expect(TRIGGER_EVENTS.has(t.on), `${where}: event ${t.on}`).toBe(true);
      expect(t.effects.length, `${where}: effects`).toBeGreaterThan(0);
      const c = t.cond ?? {};
      for (const k of Object.keys(c)) expect(COND_KEYS.has(k), `${where}: cond ${k}`).toBe(true);
      if (t.on === 'onInterval') expect(t.interval, `${where}: interval`).toBeGreaterThan(0);
      else expect(t.interval, `${where}: interval only for onInterval`).toBeUndefined();
      if (t.chance !== undefined) expect(t.chance > 0 && t.chance <= 1).toBe(true);
      if (t.icd !== undefined) expect(t.icd).toBeGreaterThan(0);
      for (const frac of [c.hpBelow, c.hpAbove, c.targetHpBelow, c.targetHpAbove]) {
        if (frac !== undefined) expect(frac > 0 && frac < 1, `${where}: hp conditions are fractions`).toBe(true);
      }
      // resource conditions are fractions of the current maximum (SIM_GUIDE T3)
      for (const f of [c.resourceAbove, c.resourceBelow]) {
        if (f !== undefined) expect(f > 0 && f < 1, `${where}: resource conditions are fractions`).toBe(true);
      }
      // context the sim really provides for the event
      if (c.abilityId !== undefined || c.abilityTag !== undefined) expect(EVENTS_WITH_ABILITY.has(t.on), `${where}: ${t.on} has no ability context`).toBe(true);
      if (c.dtype !== undefined) expect(EVENTS_WITH_DTYPE.has(t.on), `${where}: ${t.on} has no damage type`).toBe(true);
      if (c.targetStatus !== undefined || c.targetHpBelow !== undefined || c.targetHpAbove !== undefined) {
        expect(EVENTS_WITH_ENEMY_TARGET.has(t.on), `${where}: ${t.on} has no living enemy target`).toBe(true);
      }
      if (c.targetIsElite !== undefined || c.targetIsBoss !== undefined) expect(EVENTS_WITH_ENEMY_TARGET.has(t.on) || t.on === 'onKill', `${where}: target kind`).toBe(true);
      if (c.status !== undefined) expect(t.on, `${where}: cond.status`).toBe('onStatusApplied');
      if (c.synergyId !== undefined) expect(t.on, `${where}: cond.synergyId`).toBe('onSynergy');
      if (t.on === 'onLowHp') expect(c.hpBelow, `${where}: onLowHp names its threshold`).toBeDefined();
      if (c.abilityId) {
        const a = abilityById.get(c.abilityId);
        expect(a, `${where}: cond.abilityId`).toBeDefined();
        // onCast only fires for skills and ultimates, onDash only for the dash
        if (t.on === 'onCast') expect(['skill', 'ultimate'], `${where}: onCast ability slot`).toContain(a?.slot);
      }
      if (c.abilityTag) expect(abilityTags.has(c.abilityTag), `${where}: cond.abilityTag ${c.abilityTag}`).toBe(true);
      if (c.dtype) expect((DAMAGE_TYPES as readonly string[]).includes(c.dtype)).toBe(true);
      for (const st of [c.targetStatus, c.selfStatus, c.status]) if (st) expect((STATUS_IDS as readonly string[]).includes(st), `${where}: status ${st}`).toBe(true);
      if (c.everyNth !== undefined) expect(Number.isInteger(c.everyNth) && c.everyNth >= 2).toBe(true);
      if (c.enemiesNear !== undefined) expect(Number.isInteger(c.enemiesNear) && c.enemiesNear >= 1).toBe(true);
      // triggers that can fire many times per second are throttled or counted
      if (['onHit', 'onBasicHit', 'onSkillHit', 'onCrit', 'onDamaged', 'onStatusApplied', 'onBlock'].includes(t.on)) {
        expect(t.icd !== undefined || c.everyNth !== undefined, `${where}: needs an icd or everyNth`).toBe(true);
      }
    }
    expect(new Set(ids).size, 'trigger ids unique').toBe(ids.length);
    // perRank never holds triggers / flags / grants (the trees keep rank scaling to stats and ability mods)
    for (const { node } of newNodes) {
      expect(node.perRank?.triggers, `${node.id}: perRank triggers`).toBeUndefined();
      expect(node.perRank?.flags, `${node.id}: perRank flags`).toBeUndefined();
      expect(node.perRank?.grantAbilities, `${node.id}: perRank grants`).toBeUndefined();
    }
  });
  it('resolves every reference inside effect ops', () => {
    const buffDefs = new Map<string, string>();
    for (const { node, t } of newTriggers()) {
      for (const fx of t.effects as EffectOp[]) {
        const where = `${node.id}/${t.id}`;
        if ('target' in fx && fx.target !== undefined) {
          expect(EFFECT_TARGETS.has(fx.target), `${where}: target ${fx.target}`).toBe(true);
          if (fx.target === 'target') expect(EVENTS_WITH_ENEMY_TARGET.has(t.on), `${where}: 'target' needs an event target`).toBe(true);
          if (fx.target === 'aoeTarget') expect(EVENTS_WITH_POSITION.has(t.on), `${where}: 'aoeTarget' needs an event position`).toBe(true);
        }
        switch (fx.op) {
          case 'damage':
            expect((DAMAGE_TYPES as readonly string[]).includes(fx.dtype), where).toBe(true);
            expect((fx.coeff ?? 0) + (fx.flat ?? 0) + (fx.pctTargetMaxHp ?? 0), `${where}: damage magnitude`).toBeGreaterThan(0);
            if (fx.target === 'aoeTarget' || fx.target === 'aoeSelf') expect(fx.radius, `${where}: aoe radius`).toBeGreaterThan(0);
            if (fx.vfx) expect(fx.vfx, where).toMatch(VFX_RE);
            break;
          case 'status':
            expect((STATUS_IDS as readonly string[]).includes(fx.status), `${where}: status ${fx.status}`).toBe(true);
            if (fx.duration !== undefined) expect(fx.duration).toBeGreaterThan(0);
            if (fx.stacks !== undefined) expect(fx.stacks).toBeLessThanOrEqual(DB.statuses.find(fx.status)?.maxStacks ?? 5);
            if (fx.target === 'aoeSelf') expect(fx.radius, `${where}: aoe radius`).toBeGreaterThan(0);
            break;
          case 'heal':
            expect((fx.pctMaxHp ?? 0) + (fx.coeff ?? 0) + (fx.flat ?? 0), `${where}: heal magnitude`).toBeGreaterThan(0);
            if (fx.vfx) expect(fx.vfx, where).toMatch(VFX_RE);
            break;
          case 'shield':
            expect((fx.pctMaxHp ?? 0) + (fx.coeff ?? 0) + (fx.flat ?? 0), `${where}: shield magnitude`).toBeGreaterThan(0);
            expect(fx.duration).toBeGreaterThan(0);
            break;
          case 'buff': {
            expect(fx.duration).toBeGreaterThan(0);
            expect(fx.name?.length ?? 0, `${where}: buff name`).toBeGreaterThan(2);
            expect(fx.icon !== undefined && iconValid(fx.icon), `${where}: buff icon`).toBe(true);
            // a buff id belongs to one node — or it is the class passive's Schlachtenzorn with identical numbers
            const sig = JSON.stringify([fx.stats, fx.duration, fx.maxStacks ?? 1]);
            if (fx.id === 'vn_schlachtenzorn') {
              const own = (CLASS.passive.bundle.triggers ?? []).flatMap((p) => p.effects).find((e) => e.op === 'buff' && e.id === fx.id);
              expect(own && own.op === 'buff' ? JSON.stringify([own.stats, own.duration, own.maxStacks ?? 1]) : '', `${where}: Schlachtenzorn numbers`).toBe(sig);
            } else {
              expect(fx.id, `${where}: buff id`).toBe(node.id);
              expect(buffDefs.get(fx.id) ?? sig, `${where}: buff ${fx.id} defined twice with different numbers`).toBe(sig);
              buffDefs.set(fx.id, sig);
            }
            // an interval-refreshed aura must outlive its interval
            if (t.on === 'onInterval') expect(fx.duration, `${where}: aura duration`).toBeGreaterThan(t.interval ?? 1);
            break;
          }
          case 'resource':
            expect((fx.amount ?? 0) + (fx.pct ?? 0), `${where}: resource amount`).toBeGreaterThan(0);
            if (fx.amount !== undefined) expect(fx.amount, `${where}: Wut points`).toBeLessThanOrEqual(RAGE_MAX);
            if (fx.pct !== undefined) expect(fx.pct).toBeLessThanOrEqual(1);
            break;
          case 'cooldown':
            if (fx.ability) expect(abilityById.has(fx.ability), `${where}: cooldown ability`).toBe(true);
            expect((fx.seconds ?? 0) + (fx.pct ?? 0)).toBeGreaterThan(0);
            break;
          case 'ultCharge':
          case 'soulEnergy':
            expect(fx.amount > 0 && fx.amount <= 25, `${where}: amount`).toBe(true);
            break;
          case 'cleanse':
            break;
          default:
            // projectile / zone / summon / knockback / vfx / script ops would need defs this class does not have
            expect(fx.op, `${where}: unexpected op`).toBe('cleanse');
        }
      }
    }
  });
});

describe('vernichter trees: structure', () => {
  it('resolves grantAbilities and previewAbility, and unlocks the spec skills and ultimates in their trees', () => {
    const granted = new Map<string, string>();
    for (const { tree, node } of allNodes) {
      if (node.previewAbility) expect(abilityById.has(node.previewAbility), `${node.id}: previewAbility`).toBe(true);
      const grants = grantsOf(node);
      for (const g of grants) {
        expect(abilityById.has(g), `${node.id}: grants ${g}`).toBe(true);
        expect(granted.has(g), `${g} granted twice`).toBe(false);
        granted.set(g, tree.id);
        expect(node.previewAbility, `${node.id}: preview of granted ability`).toBe(g);
        expect(abilityById.get(g)?.spec, `${node.id}: grants an ability of its own specialisation`).toBe(tree.specId);
      }
      if (node.kind === 'active' || node.kind === 'ultimate') {
        expect(grants.length, `${node.id}: grants an ability`).toBe(1);
        expect(node.maxRank).toBe(1);
        expect(abilityById.get(grants[0] as string)?.slot).toBe(node.kind === 'ultimate' ? 'ultimate' : 'skill');
        expect(node.requiredLevel, `${node.id}: level gate`).toBeDefined();
      } else expect(grants.length, `${node.id}: only active / ultimate nodes grant abilities`).toBe(0);
      if (!NEW_TREES.includes(tree)) continue;
      if (node.kind === 'mod') {
        expect(node.previewAbility, `${node.id}: mod nodes preview an ability`).toBeDefined();
        expect(modsOf(node).length, `${node.id}: mod nodes carry ability mods`).toBeGreaterThan(0);
      }
      for (const m of modsOf(node)) {
        if (node.previewAbility && !m.ability.includes(':')) expect(m.ability, `${node.id}: mods its preview ability`).toBe(node.previewAbility);
      }
    }
    // every specialisation ability is unlocked by exactly one node of its own tree
    for (const a of ABILITIES) {
      if (a.spec) expect(granted.get(a.id), `${a.id}: unlocked in its tree`).toBe(a.spec);
      else expect(granted.has(a.id), `${a.id}: class abilities are not talent-granted`).toBe(false);
    }
    // binding level gates (GAME_DESIGN §2): the two skill nodes of a specialisation at 4 / 8, the ultimate at 12
    for (const spec of SPEC_IDS) {
      const nodes = DB.talentTrees.get(spec).nodes;
      expect(nodes.filter((n) => n.kind === 'active').map((n) => n.requiredLevel).sort(), spec).toEqual([4, 8]);
      expect(nodes.filter((n) => n.kind === 'ultimate').map((n) => n.requiredLevel), spec).toEqual([12]);
      // … and the point gates can be paid at those levels (level N owns at least N − 1 points)
      for (const n of nodes) if (n.kind === 'active' || n.kind === 'ultimate') expect((n.requiredPoints ?? 0) + 1, `${n.id}: payable at level ${n.requiredLevel}`).toBeLessThanOrEqual((n.requiredLevel ?? 1) - 1);
    }
  });
  it('gives every specialisation tree its required structure', () => {
    const coopEvents = new Set(['onRevive', 'onAllyDowned', 'onSynergy', 'onSoulAct']);
    for (const specId of SPEC_IDS) {
      const tree = DB.talentTrees.get(specId);
      const spec = CLASS.specs.find((s) => s.id === specId);
      const kind = (k: string): TalentNode[] => tree.nodes.filter((n) => n.kind === k);
      expect(kind('active'), `${specId}: two skill nodes`).toHaveLength(2);
      expect(kind('ultimate'), `${specId}: one ultimate node`).toHaveLength(1);
      expect(kind('ultimate')[0]?.atRank1?.grantAbilities).toEqual([spec?.ultimate]);
      // each granted ability has an upgrade node and the two skills each have an exclusive form choice
      for (const n of [...kind('active'), ...kind('ultimate')]) {
        const ability = grantsOf(n)[0] as string;
        expect(tree.nodes.some((m) => m.kind === 'mod' && m.previewAbility === ability && m.maxRank > 1), `${specId}: upgrade for ${ability}`).toBe(true);
        if (n.kind === 'active') expect(new Set(kind('branch').filter((m) => m.previewAbility === ability).map((m) => m.exclusiveGroup)).size, `${specId}: forms of ${ability}`).toBe(1);
      }
      expect(new Set(kind('branch').map((n) => n.exclusiveGroup)).size, `${specId}: exclusive choices`).toBeGreaterThanOrEqual(2);
      const partnerNodes = [...kind('synergy'), ...kind('coop')];
      expect(partnerNodes.length, `${specId}: synergy / coop nodes`).toBeGreaterThanOrEqual(2);
      expect(kind('synergy').length, `${specId}: a synergy node`).toBeGreaterThanOrEqual(1);
      expect(kind('coop').length, `${specId}: a coop node`).toBeGreaterThanOrEqual(1);
      for (const n of partnerNodes) {
        const partnerAware = triggersOf(n).some(
          (t) => coopEvents.has(t.on) || t.cond?.partnerWithin !== undefined || t.cond?.partnerDowned !== undefined || t.cond?.partnerBeyond !== undefined,
        );
        expect(partnerAware, `${n.id}: rewards acting with the partner through a real trigger`).toBe(true);
      }
      for (const n of kind('synergy')) expect(triggersOf(n).some((t) => t.on === 'onSynergy'), `${n.id}: listens to onSynergy`).toBe(true);
      const lastTier = Math.max(...tree.nodes.map((n) => n.pos.y));
      const keystone = kind('keystone');
      const mastery = kind('mastery');
      expect(keystone, `${specId}: keystone`).toHaveLength(1);
      expect(mastery, `${specId}: mastery`).toHaveLength(1);
      expect(keystone[0]?.pos.y).toBe(lastTier);
      expect(mastery[0]?.pos.y).toBe(lastTier);
      expect(mastery[0]?.maxRank).toBe(5);
      expect(keystone[0]?.maxRank).toBe(1);
      expect(tree.nodes.filter((n) => n.pos.y === lastTier)).toHaveLength(2);
      expect(tree.nodes[0]?.pos.y).toBe(0);
    }
  });
  it('gives keystones a real drawback and gates keystones and ultimates by level', () => {
    const keystones = newNodes.filter((x) => x.node.kind === 'keystone').map((x) => x.node);
    expect(keystones).toHaveLength(4); // class tree + three specialisations
    for (const node of keystones) {
      expect(node.requiredLevel, `${node.id}: level gate`).toBeGreaterThanOrEqual(30);
      expect(hasDrawback(node), `${node.id}: keystone needs a drawback`).toBe(true);
      expect(node.desc, `${node.id}: the text names the price`).toContain('Dafür');
      // and it is not a pure stat trade: it changes a rule (flag or ability mod)
      expect(flagsOf(node).length + modsOf(node).length, `${node.id}: changes a rule`).toBeGreaterThan(0);
    }
    for (const { node } of newNodes) if (node.kind === 'mastery') expect(isPlainStatNode(node), `${node.id}: mastery is a stat sink`).toBe(true);
  });
  it('builds the passives tree from three lanes that each end in more than numbers', () => {
    const tree = DB.talentTrees.get('vernichter_passives');
    const lanes = new Map<number, TalentNode[]>();
    for (const n of tree.nodes) lanes.set(n.pos.x, [...(lanes.get(n.pos.x) ?? []), n]);
    expect(lanes.size).toBe(3);
    for (const [x, ns] of lanes) {
      expect(ns.length, `lane ${x}`).toBe(4);
      expect(ns.filter((n) => n.kind === 'mechanic').length, `lane ${x}: one mechanic`).toBe(1);
      for (const n of ns) if (n.pos.y > 0) expect(ns.some((m) => m.id === (n.requires ?? [])[0] && m.pos.y === n.pos.y - 1), `${n.id}: chain`).toBe(true);
      expect(isPlainStatNode(ns.find((n) => n.pos.y === 3) as TalentNode), `lane ${x}: last node is not a plain stat node`).toBe(false);
    }
  });
  it('keeps the share of plain stat nodes at or below 35 % and the point totals inside the budget', () => {
    for (const [label, nodes] of [
      ['new trees', newNodes],
      ['all six trees', allNodes],
    ] as const) {
      const share = nodes.filter((x) => isPlainStatNode(x.node)).length / nodes.length;
      expect(share, `${label}: plain stat share ${(share * 100).toFixed(1)} %`).toBeLessThanOrEqual(0.35);
    }
    for (const tree of NEW_TREES) {
      const share = tree.nodes.filter(isPlainStatNode).length / tree.nodes.length;
      expect(share, `${tree.id}: plain stat share ${(share * 100).toFixed(1)} %`).toBeLessThanOrEqual(0.45);
    }
    const total = ALL_TREES.reduce((sum, t) => sum + rankTotal(t), 0);
    expect(total, 'total ranks').toBeGreaterThanOrEqual(180);
    expect(total, 'total ranks').toBeLessThanOrEqual(230);
    // a single tree must never be able to swallow the whole level-60 budget (~70 points)
    for (const t of ALL_TREES) expect(rankTotal(t), t.id).toBeLessThanOrEqual(60);
    // per-rank stat steps stay small
    for (const { node } of newNodes) {
      for (const s of node.perRank?.stats ?? []) {
        if (FLAT_STATS.has(s.stat)) continue;
        expect(Math.abs(s.value), `${node.id}: ${s.stat} per rank`).toBeLessThanOrEqual(0.08);
      }
    }
    // the numbers quoted in the documentation
    expect(NEW_TREES.map((t) => [t.id, t.nodes.length, rankTotal(t), t.nodes.filter(isPlainStatNode).length])).toEqual([
      ['vernichter_class', 27, 52, 4],
      ['vn_berserker', 20, 36, 2],
      ['vn_waechter', 20, 35, 2],
      ['vn_seelenbrecher', 20, 34, 2],
      ['vernichter_passives', 12, 38, 5],
    ]);
    expect([MODS_TREE.nodes.length, rankTotal(MODS_TREE)]).toEqual([12, 22]);
    expect(total).toBe(217);
  });
});

describe('vernichter trees: documentation', () => {
  const readDoc = (): string => readFileSync(fileURLToPath(new URL('../../../../docs/classes/vernichter.md', import.meta.url)), 'utf8');
  it('lists every engine requirement by id', () => {
    const doc = readDoc();
    expect(doc).toContain('Engine-Anforderungen');
    for (const f of EXPECTED_ABILITY_FLAGS) {
      const [ability, flag] = f.split(':') as [string, string];
      expect(doc, `ability flag ${f}`).toContain(`\`${ability}\` · \`${flag}\``);
    }
    for (const p of EXPECTED_NEW_PARAMS) expect(doc, `new param ${p}`).toContain(`\`${p.split(':')[1]}\``);
    for (const f of EXPECTED_BUNDLE_FLAGS) expect(doc, `bundle flag ${f}`).toContain(`\`${f}\``);
    for (const s of EXPECTED_EFFECT_SCRIPTS) expect(doc, `effect script ${s}`).toContain(`\`${s}\``);
    // the node that sets a flag is named next to it
    for (const { node } of newNodes) {
      const custom = modsOf(node).some((m) => m.flag && !GENERIC_FLAG_RE.test(m.flag)) || flagsOf(node).length > 0;
      if (custom) expect(doc, `${node.id} (sets a flag)`).toContain(`\`${node.id}\``);
    }
    // generic engine flags used by the trees are documented as such
    const generic = new Set(newNodes.flatMap(({ node }) => modsOf(node).filter((m) => m.flag && GENERIC_FLAG_RE.test(m.flag)).map((m) => m.flag as string)));
    for (const f of generic) expect(doc, `generic flag ${f}`).toContain(`\`${f}\``);
  });
  it('mentions every ability, every tree and the tree statistics', () => {
    const doc = readDoc();
    for (const a of ABILITIES) {
      expect(doc, a.id).toContain(`\`${a.id}\``);
      expect(doc, a.name).toContain(a.name);
    }
    for (const t of ALL_TREES) {
      expect(doc, t.id).toContain(`\`${t.id}\``);
      expect(doc, `${t.id} row`).toContain(`| \`${t.id}\` | ${t.nodes.length} | ${rankTotal(t)} | ${t.nodes.filter(isPlainStatNode).length} |`);
    }
    // every node is listed in the node tables
    for (const { node } of newNodes) expect(doc, node.id).toContain(`\`${node.id}\``);
  });
  it('describes three example builds that are valid 70-point allocations', () => {
    const section = readDoc().split('\n## 4. ')[1]?.split('\n## 5. ')[0] ?? '';
    const builds = section.split('\n### 4.').slice(1);
    expect(builds).toHaveLength(3);
    const specsUsed = new Set<string>();
    for (const build of builds) {
      const title = build.split('\n')[0] as string;
      const ranks = new Map<string, number>();
      let total = 0;
      const treeBullets = [...build.matchAll(/^- `([a-z_]+)` \((\d+)\): ([^]*?)(?=\n- `|\n\n)/gm)];
      expect(treeBullets.length, `${title}: tree bullets`).toBeGreaterThanOrEqual(4);
      for (const m of treeBullets) {
        const tree = ALL_TREES.find((t) => t.id === m[1]);
        expect(tree, `${title}: tree ${m[1]}`).toBeDefined();
        let sum = 0;
        for (const e of (m[3] as string).matchAll(/`([a-z0-9_]+)` (\d)/g)) {
          const n = tree?.nodes.find((x) => x.id === e[1]);
          expect(n, `${title}: node ${e[1]} in ${m[1]}`).toBeDefined();
          const r = Number(e[2]);
          expect(r >= 1 && r <= (n?.maxRank ?? 0), `${title}: rank of ${e[1]}`).toBe(true);
          expect(ranks.has(e[1] as string), `${title}: ${e[1]} listed twice`).toBe(false);
          ranks.set(e[1] as string, r);
          sum += r * (n?.cost ?? 1);
        }
        expect(sum, `${title}: points in ${m[1]}`).toBe(Number(m[2]));
        total += sum;
      }
      expect(total, `${title}: total points`).toBe(70);
      const specTrees = SPEC_IDS.filter((s) => DB.talentTrees.get(s).nodes.some((n) => ranks.has(n.id)));
      expect(specTrees, `${title}: exactly one specialisation`).toHaveLength(1);
      specsUsed.add(specTrees[0] as string);
      for (const tree of ALL_TREES) {
        const taken = tree.nodes.filter((n) => ranks.has(n.id));
        const groups = taken.map((n) => n.exclusiveGroup).filter((g): g is string => !!g);
        expect(new Set(groups).size, `${title}: exclusive nodes in ${tree.id}`).toBe(groups.length);
        for (const n of taken) {
          const req = n.requires ?? [];
          const ok = req.length === 0 || (n.requiresAny ? req.some((r) => ranks.has(r)) : req.every((r) => ranks.has(r)));
          expect(ok, `${title}: prerequisites of ${n.id}`).toBe(true);
          const before = taken.filter((m) => m.pos.y < n.pos.y).reduce((acc, m) => acc + (ranks.get(m.id) ?? 0) * (m.cost ?? 1), 0);
          expect(before, `${title}: ${n.id} needs ${n.requiredPoints} points in earlier tiers`).toBeGreaterThanOrEqual(n.requiredPoints ?? 0);
          expect(n.requiredLevel ?? 1, `${title}: ${n.id} level`).toBeLessThanOrEqual(60);
        }
      }
      // a spec build plays its spec: both skills, the ultimate and the keystone are taken
      const spec = DB.talentTrees.get(specTrees[0] as string);
      for (const n of spec.nodes) if (['active', 'ultimate', 'keystone'].includes(n.kind)) expect(ranks.has(n.id), `${title}: takes ${n.id}`).toBe(true);
    }
    expect(specsUsed.size, 'one build per specialisation').toBe(3);
  });
});
