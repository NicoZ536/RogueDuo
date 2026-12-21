/**
 * Guard against "talents that only exist visually".
 *
 * For EVERY talent node of every registered tree (class trees of the registered classes, character, permanent,
 * co-op) a build is compiled with and without the node — at rank 1 and at the maximum rank, on top of the node's
 * prerequisites — and something observable must differ: compiled stats, flags, triggers, granted abilities or the
 * resolved numbers / flags / tags of an ability.
 *
 * On top of that every piece of a node must have a reader:
 *  - `ModBundle.flags`           → registered in KNOWN_FLAGS (src/sim/combat/flags.ts, `registerKnownFlags`)
 *  - `AbilityMod.flag`           → declared by the script of at least one ability the mod reaches
 *                                  (`registerAbilityFlags`; `tag:` / `dtype:` flags are built in)
 *  - `AbilityMod.ability`        → reaches at least one ability
 *  - `{ op: 'script' }` effects  → a registered effect script
 *  - zones / projectiles / summons / statuses / granted abilities referenced by a node exist
 *  - every additional rank changes something (a node with maxRank > 1 must not stop scaling after rank 1)
 *
 * Class wiring: when this test fails for your class, register the flag next to its reader — do not weaken the test.
 */
import { describe, expect, it } from 'vitest';
import '../../../src/data/content/progression';
import { DB, campaign, loadout } from './helpers';
import type { AbilityDef, AbilityMod, EffectOp, ModBundle, TalentNode, TalentTreeDef } from '../../../src/data/types';
import { STATUS_IDS, type ClassId } from '../../../src/shared/ids';
import { getAbilityScript } from '../../../src/sim/abilities/registry';
import { abilityModMatches } from '../../../src/sim/build/ability';
import { compileBuild, type CompiledBuild } from '../../../src/sim/build/compile';
import { getEffectScript } from '../../../src/sim/combat/effects';
import { KNOWN_ABILITY_FLAGS, KNOWN_FLAGS, isKnownAbilityFlag, isKnownFlag, registerAbilityFlags, registerKnownFlags } from '../../../src/sim/combat/flags';
import { statIndex } from '../../../src/sim/core/stats';

const trees = DB.talentTrees.all().filter((t) => !t.id.startsWith('t_') && !t.id.startsWith('tt_') && !t.id.startsWith('tk_'));
const playable = (classId: string): AbilityDef[] => DB.abilities.all().filter((a) => a.owner === classId || a.owner === 'shared');

/** Everything observable about a compiled build, as one comparable string. */
function fingerprint(b: CompiledBuild): string {
  const parts: string[] = [];
  parts.push(`add:${Array.from(b.stats.add).join(',')}`, `inc:${Array.from(b.stats.inc).join(',')}`, `more:${Array.from(b.stats.more).join(',')}`);
  parts.push(`flags:${Array.from(b.flags.entries()).sort().join(';')}`);
  parts.push(`granted:${Array.from(b.granted).sort().join(',')}`);
  parts.push(`triggers:${b.triggers.map((t) => `${t.id}@${t.scale}:${JSON.stringify(t.def)}`).join('|')}`);
  for (const def of playable(b.classDef.id)) {
    const ab = b.ability(def.id);
    if (!ab) continue;
    const params = Object.keys(ab.params)
      .sort()
      .map((k) => `${k}=${ab.params[k]}`)
      .join(',');
    parts.push(`${ab.id}:${ab.cooldown}/${ab.cost}/${ab.windup}/${ab.recover}/${ab.range}/${ab.charges}/${ab.dtype}/[${params}]/[${Array.from(ab.flags).sort().join(',')}]/[${ab.tags.join(',')}]`);
  }
  return parts.join('\n');
}

function withPrereqs(tree: TalentTreeDef, node: TalentNode, out: Record<string, number> = {}): Record<string, number> {
  const req = node.requires ?? [];
  const list = node.requiresAny ? req.slice(0, 1) : req;
  for (const id of list) {
    if (out[id]) continue;
    const dep = tree.nodes.find((n) => n.id === id);
    if (!dep) continue;
    out[id] = 1;
    withPrereqs(tree, dep, out);
  }
  return out;
}

function build(tree: TalentTreeDef, classId: ClassId, talents: Record<string, number>): CompiledBuild {
  const coop = tree.kind === 'coop' || tree.id === 'coop';
  return compileBuild(loadout(classId, { talents: coop ? {} : talents, level: 60 }), campaign({ coopTalents: coop ? talents : {} }));
}

function bundlesOf(node: TalentNode): ModBundle[] {
  return [node.perRank, node.atRank1, node.atMax].filter((b): b is ModBundle => !!b);
}

function checkOps(ops: readonly EffectOp[], where: string, problems: string[]): void {
  for (const op of ops) {
    switch (op.op) {
      case 'script':
        if (!getEffectScript(op.id)) problems.push(`${where}: effect script "${op.id}" is not registered`);
        break;
      case 'status':
        if (!STATUS_IDS.includes(op.status)) problems.push(`${where}: unknown status "${op.status}"`);
        break;
      case 'zone':
        if (!DB.zones.has(op.zone)) problems.push(`${where}: unknown zone "${op.zone}"`);
        break;
      case 'projectile':
        if (!DB.projectiles.has(op.proj)) problems.push(`${where}: unknown projectile "${op.proj}"`);
        break;
      case 'summon':
        if (!DB.summons.has(op.summon)) problems.push(`${where}: unknown summon "${op.summon}"`);
        break;
      case 'buff':
        for (const m of op.stats) if (statIndex(m.stat) < 0) problems.push(`${where}: buff "${op.id}" uses unknown stat "${m.stat}"`);
        break;
      default:
        break;
    }
  }
}

function checkMod(mod: AbilityMod, pool: readonly AbilityDef[], where: string, problems: string[]): void {
  const reached = pool.filter((a) => abilityModMatches(mod, a));
  if (reached.length === 0) {
    problems.push(`${where}: ability selector "${mod.ability}" reaches no ability`);
    return;
  }
  if (!mod.flag && !mod.param) problems.push(`${where}: ability mod on "${mod.ability}" has neither param nor flag`);
  if (mod.flag) {
    const read = reached.some((a) => isKnownAbilityFlag(a.script ?? a.id, mod.flag as string));
    if (!read) problems.push(`${where}: ability flag "${mod.flag}" on "${mod.ability}" has no reader (registerAbilityFlags) — scripts: ${[...new Set(reached.map((a) => a.script ?? a.id))].join(', ')}`);
  }
  for (const a of reached) if (!getAbilityScript(a.script ?? a.id)) problems.push(`${where}: ability "${a.id}" has no script "${a.script ?? a.id}"`);
}

function checkNode(tree: TalentTreeDef, node: TalentNode, classId: ClassId): string[] {
  const problems: string[] = [];
  const pool = playable(classId);
  for (const b of bundlesOf(node)) {
    for (const f of b.flags ?? []) if (!isKnownFlag(f)) problems.push(`${node.id}: flag "${f}" is not in KNOWN_FLAGS — nobody reads it`);
    for (const m of b.abilityMods ?? []) checkMod(m, pool, node.id, problems);
    for (const t of b.triggers ?? []) checkOps(t.effects, `${node.id} trigger ${t.id ?? t.on}`, problems);
    for (const g of b.grantAbilities ?? []) if (!DB.abilities.has(g)) problems.push(`${node.id}: grants unknown ability "${g}"`);
    for (const s of b.stats ?? []) if (statIndex(s.stat) < 0) problems.push(`${node.id}: unknown stat "${s.stat}"`);
  }
  const pre = withPrereqs(tree, node);
  const without = build(tree, classId, pre);
  const rank1 = build(tree, classId, { ...pre, [node.id]: 1 });
  const max = build(tree, classId, { ...pre, [node.id]: node.maxRank });
  const warnings = max.warnings.filter((w) => !/unknown (item|elixir|boon|modifier)/.test(w));
  if (warnings.length > 0) problems.push(`${node.id}: build warnings: ${warnings.join(' | ')}`);
  const f0 = fingerprint(without);
  const f1 = fingerprint(rank1);
  const fm = fingerprint(max);
  if (f1 === f0) problems.push(`${node.id}: rank 1 changes nothing observable`);
  if (fm === f0) problems.push(`${node.id}: max rank changes nothing observable`);
  if (node.maxRank > 1) {
    if (fm === f1) problems.push(`${node.id}: ranks above 1 change nothing (maxRank ${node.maxRank})`);
    if (node.maxRank > 2 && !node.atMax) {
      // intermediate ranks must scale as well (perRank), not only the first and the last
      const mid = fingerprint(build(tree, classId, { ...pre, [node.id]: 2 }));
      if (mid === f1) problems.push(`${node.id}: rank 2 equals rank 1`);
    }
  }
  return problems;
}

describe('registry helpers', () => {
  it('KNOWN_FLAGS entries carry a description with a reader prefix; prefixes and registration work', () => {
    for (const [flag, desc] of KNOWN_FLAGS) expect(/^\[(sim|meta|ui)(\+(sim|meta|ui|render))*\] \S/.test(desc), `${flag}: "${desc}"`).toBe(true);
    expect(isKnownFlag('definitely_not_a_flag')).toBe(false);
    expect(isKnownFlag('consume_buff_on_attack:whatever_buff')).toBe(true);
    registerKnownFlags({ t_te_flag: '[sim] test flag', 't_te_prefix:': '[sim] test prefix' });
    expect([isKnownFlag('t_te_flag'), isKnownFlag('t_te_prefix:abc'), isKnownFlag('t_te_other:abc')]).toEqual([true, true, false]);
    KNOWN_FLAGS.delete('t_te_flag');
    KNOWN_FLAGS.delete('t_te_prefix:');
    expect(isKnownAbilityFlag('some_script', 'tag:fire') && isKnownAbilityFlag('some_script', 'dtype:frost')).toBe(true);
    expect(isKnownAbilityFlag('some_script', 'pull')).toBe(true); // generic primitive flag
    expect(isKnownAbilityFlag('some_script', 't_te_x')).toBe(false);
    registerAbilityFlags('some_script', { t_te_x: 'test' });
    expect(isKnownAbilityFlag('some_script', 't_te_x')).toBe(true);
    KNOWN_ABILITY_FLAGS.delete('some_script:t_te_x');
  });

  it('the guard itself catches dead nodes', () => {
    const tree: TalentTreeDef = {
      id: 't_te_tree',
      name: 'T',
      desc: '',
      kind: 'character',
      pool: 'character',
      nodes: [
        { id: 't_te_empty', name: 'leer', desc: 'tut nichts', icon: 'power', kind: 'passive', maxRank: 1, pos: { x: 0, y: 0 } },
        { id: 't_te_flag', name: 'flag', desc: '', icon: 'power', kind: 'mechanic', maxRank: 1, pos: { x: 1, y: 0 }, atRank1: { flags: ['t_te_unread_flag'] } },
        { id: 't_te_mod', name: 'mod', desc: '', icon: 'power', kind: 'mod', maxRank: 1, pos: { x: 2, y: 0 }, atRank1: { abilityMods: [{ ability: 'slot:skill', flag: 't_te_unread_ability_flag' }, { ability: 't_te_no_such_ability', param: 'coeff', op: 'add', value: 1 }] } },
        { id: 't_te_ranks', name: 'ranks', desc: '', icon: 'power', kind: 'passive', maxRank: 3, pos: { x: 3, y: 0 }, atRank1: { stats: [{ stat: 'power', op: 'add', value: 0.1 }] } },
        { id: 't_te_script', name: 'script', desc: '', icon: 'power', kind: 'mechanic', maxRank: 1, pos: { x: 4, y: 0 }, atRank1: { triggers: [{ id: 't_te_s', on: 'onHit', effects: [{ op: 'script', id: 't_te_missing_script' }] }] } },
        { id: 't_te_ok', name: 'ok', desc: '', icon: 'power', kind: 'passive', maxRank: 2, pos: { x: 5, y: 0 }, perRank: { stats: [{ stat: 'power', op: 'add', value: 0.1 }] } },
      ],
    };
    DB.talentTrees.add(tree);
    const cls = DB.classes.all()[0].id;
    const res = Object.fromEntries(tree.nodes.map((n) => [n.id, checkNode(tree, n, cls).join(' || ')]));
    expect(res.t_te_empty).toMatch(/rank 1 changes nothing observable/);
    expect(res.t_te_flag).toMatch(/flag "t_te_unread_flag" is not in KNOWN_FLAGS/);
    expect(res.t_te_mod).toMatch(/ability flag "t_te_unread_ability_flag".*has no reader/);
    expect(res.t_te_mod).toMatch(/selector "t_te_no_such_ability" reaches no ability/);
    expect(res.t_te_ranks).toMatch(/ranks above 1 change nothing/);
    expect(res.t_te_script).toMatch(/effect script "t_te_missing_script" is not registered/);
    expect(res.t_te_ok).toBe('');
  });
});

describe('every talent node has an observable effect', () => {
  it('the shared trees are registered', () => {
    const ids = trees.map((t) => t.id);
    for (const id of ['character', 'permanent', 'coop']) expect(ids, id).toContain(id);
    // class trees: whatever is registered is checked below (the class data self-tests own "tree exists" checks)
    expect(trees.every((t) => t.nodes.length > 0)).toBe(true);
  });

  for (const tree of trees) {
    // class trees are checked with their class; shared trees with every registered class
    const classes = (tree.classId ? [tree.classId] : DB.classes.all().map((c) => c.id)).filter((id) => DB.classes.has(id) && !id.startsWith('t_'));
    it(`${tree.id} (${tree.nodes.length} nodes, ${tree.kind}${tree.classId ? `, ${tree.classId}` : ''})`, () => {
      expect(classes.length, `tree ${tree.id}: class ${tree.classId} is not registered`).toBeGreaterThan(0);
      const problems: string[] = [];
      for (const cls of classes) {
        for (const node of tree.nodes) {
          for (const p of checkNode(tree, node, cls)) {
            const msg = tree.classId ? p : `[${cls}] ${p}`;
            if (!problems.includes(msg)) problems.push(msg);
          }
        }
      }
      expect(problems).toEqual([]);
    });
  }
});
