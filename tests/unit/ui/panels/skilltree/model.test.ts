import { beforeAll, describe, expect, it } from 'vitest';
import { DB } from '@/data/registry';
import type { TalentNode } from '@/data/types';
import { canAllocate, createProfile, poolPoints, treeView } from '@/meta';
import type { ClassId } from '@/shared/ids';
import { seedSkilltreeProfile } from '@/ui/harness/panels/skilltree_seed';
import { EMPTY_FILTER, allTabs, defaultTreeId, descParts, descText, filterActive, kindCounts, matchNodes, nodeDetail, nodeRequirements, nodeVisuals, poolDetailText, poolFreeText, rankTable, treeGroups } from '@/ui/panels/skilltree/model';
import { loadClasses } from './fixtures';

beforeAll(async () => {
  expect(await loadClasses()).toEqual([]);
});

function seeded(classId: ClassId = 'paladin') {
  const p = createProfile('Lyra', { id: 'p-test', campaignId: 'c-test', now: 1000 });
  seedSkilltreeProfile(p, { classId });
  return p;
}

describe('tree groups / tabs', () => {
  it('lists Klasse (class tree, 3 specs, mods, passives), Charakter, Vermächtnis and Pakt for every complete class', () => {
    for (const cls of DB.classes.all()) {
      if (!DB.talentTrees.has(cls.classTree)) continue; // some classes only ship their mods tree yet
      const p = seeded(cls.id);
      const groups = treeGroups(p, cls.id);
      expect(groups.map((g) => g.pool)).toEqual(['class', 'character', 'permanent', 'coop']);
      const klass = groups[0]!;
      expect(klass.tabs.map((t) => t.role)).toEqual(['class', 'spec', 'spec', 'spec', 'mods', 'passives']);
      expect(klass.tabs.map((t) => t.treeId)).toEqual([cls.classTree, ...cls.specs.map((s) => s.tree), cls.modsTree, cls.passivesTree]);
      // spec tabs keep the colour of their specialisation
      cls.specs.forEach((s, i) => expect(klass.tabs[i + 1]!.color).toBe(DB.talentTrees.get(s.tree).color ?? s.color));
      for (const g of groups.slice(1)) expect(g.tabs.length).toBeGreaterThan(0);
      // points shown per group come from meta's poolPoints
      expect(klass.points).toEqual(poolPoints(p, 'class', cls.id));
      expect(klass.tabs.reduce((n, t) => n + t.spent, 0)).toBe(klass.points.spent);
    }
  });

  it('explains missing class trees instead of showing an empty rail', () => {
    const p = createProfile('Lyra', { id: 'p', campaignId: 'c', now: 1 });
    const none = treeGroups(p, null);
    expect(none[0]!.tabs).toEqual([]);
    expect(none[0]!.note).toContain('Klasse');
    const noChar = treeGroups(p, 'paladin');
    expect(noChar[0]!.note).toContain('noch keinen Charakter');
    // the account trees are usable without a character
    expect(allTabs(noChar).length).toBeGreaterThan(0);
  });

  it('defaultTreeId accepts a tree id, a pool id or falls back to the first tab', () => {
    const groups = treeGroups(seeded(), 'paladin');
    expect(defaultTreeId(groups, 'pa_schutz')).toBe('pa_schutz');
    expect(defaultTreeId(groups, 'coop')).toBe(groups[3]!.tabs[0]!.treeId);
    expect(defaultTreeId(groups, 'permanent')).toBe(groups[2]!.tabs[0]!.treeId);
    expect(defaultTreeId(groups, 'nope')).toBe('paladin_class');
    expect(defaultTreeId(groups, null)).toBe('paladin_class');
  });

  it('formats pool budgets (Seelenscherben without "frei")', () => {
    expect(poolFreeText('class', { total: 25, spent: 8, free: 17 })).toBe('17 frei');
    expect(poolDetailText('class', { total: 25, spent: 8, free: 17 })).toBe('8 von 25 vergeben');
    expect(poolFreeText('permanent', { total: 0, spent: 30, free: 1232 })).toBe('1.232');
    expect(poolDetailText('permanent', { total: 0, spent: 30, free: 1232 })).toBe('30 investiert');
  });
});

describe('node visuals', () => {
  it('maps meta treeView to the five visual states and marks the excluded sibling', () => {
    const p = seeded();
    const vis = nodeVisuals(p, 'pa_licht');
    const meta = treeView(p, 'pa_licht');
    expect(vis.length).toBe(meta.length);
    const states = new Set(vis.map((v) => v.state));
    for (const s of ['maxed', 'available', 'locked', 'excluded'] as const) expect(states.has(s)).toBe(true);
    for (const v of vis) {
      const m = meta.find((x) => x.node.id === v.node.id)!;
      expect(v.rank).toBe(m.rank);
      expect(v.canLearn).toBe(m.state === 'available');
      if (v.state === 'available') expect(canAllocate(p, 'pa_licht', v.node.id).ok).toBe(true);
      if (v.state === 'excluded') {
        expect(v.rival).toBeDefined();
        expect(v.rival!.exclusiveGroup).toBe(v.node.exclusiveGroup);
        expect(canAllocate(p, 'pa_licht', v.node.id).ok).toBe(false);
      }
    }
  });

  it('keeps the meta refusal sentence for locked nodes', () => {
    const p = seeded();
    const locked = nodeVisuals(p, 'pa_licht').find((v) => v.state === 'locked')!;
    const res = canAllocate(p, 'pa_licht', locked.node.id);
    expect(res.ok).toBe(false);
    if (!res.ok) expect(locked.reason).toBe(res.error);
  });
});

describe('requirements and detail', () => {
  it('lists every requirement with met / unmet marks and the exclusive alternatives', () => {
    const p = seeded();
    const excluded = nodeVisuals(p, 'pa_licht').find((v) => v.state === 'excluded')!;
    const d = nodeDetail(p, 'pa_licht', excluded.node.id)!;
    expect(d.learn.ok).toBe(false);
    expect(d.learn.reason).toBeTruthy();
    expect(d.alternatives.length).toBeGreaterThan(0);
    expect(d.alternatives.some((a) => a.rank > 0)).toBe(true);
    const excl = d.requirements.find((r) => r.kind === 'exclusive')!;
    expect(excl.met).toBe(false);
    expect(excl.text).toContain('Schließt sich mit');
    expect(d.rankText).toBe(`Rang 0 von ${excluded.node.maxRank}`);
  });

  it('marks a missing tier as unmet with the current amount', () => {
    const p = seeded();
    const deep = DB.talentTrees.get('pa_licht').nodes.reduce((a, b) => ((b.requiredPoints ?? 0) > (a.requiredPoints ?? 0) ? b : a));
    const reqs = nodeRequirements(p, 'pa_licht', deep.id);
    const pts = reqs.find((r) => r.kind === 'points')!;
    expect(pts.met).toBe(false);
    expect(pts.text).toMatch(/in diesem Baum \(aktuell \d+\)/);
  });

  it('prices legacy unlocks in Seelenscherben', () => {
    const p = seeded();
    const tree = DB.talentTrees.all().find((t) => t.pool === 'permanent')!;
    const v = nodeVisuals(p, tree.id).find((x) => x.state === 'available')!;
    const cost = nodeRequirements(p, tree.id, v.node.id).find((r) => r.kind === 'cost')!;
    expect(cost.text).toContain('Seelenscherben je Rang');
    expect(cost.met).toBe(true);
  });
});

describe('descriptions with rank values', () => {
  const node = (over: Partial<TalentNode>): TalentNode => ({ id: 'x', name: 'Test', icon: 'talent', kind: 'passive', maxRank: 3, pos: { x: 0, y: 0 }, desc: '+{v} % Schaden, {v2} m', descValues: { v: [5, 10, 15], v2: [2, 2, 2] }, ...over }) as TalentNode;

  it('shows the first rank at rank 0 as the upcoming value', () => {
    expect(descParts(node({}), 0)).toEqual([
      { kind: 'text', text: '+' },
      { kind: 'to', text: '5' },
      { kind: 'text', text: ' % Schaden, ' },
      { kind: 'to', text: '2' },
      { kind: 'text', text: ' m' },
    ]);
  });

  it('highlights current → next where the value changes and keeps unchanged values plain', () => {
    const parts = descParts(node({}), 1);
    expect(parts.filter((p) => p.kind === 'from').map((p) => p.text)).toEqual(['5']);
    expect(parts.filter((p) => p.kind === 'to').map((p) => p.text)).toEqual(['10']);
    expect(parts.filter((p) => p.kind === 'value').map((p) => p.text)).toEqual(['2']);
  });

  it('shows final values when maxed and keeps unknown placeholders verbatim', () => {
    expect(descParts(node({}), 3).filter((p) => p.kind !== 'text').map((p) => `${p.kind}:${p.text}`)).toEqual(['value:15', 'value:2']);
    expect(descText(node({ desc: 'Mehr {zz}' }), 1)).toBe('Mehr {zz}');
    expect(descText(node({}), 2)).toBe('+10 % Schaden, 2 m');
    expect(rankTable(node({}))).toEqual([{ key: 'v', values: ['5', '10', '15'] }]);
  });
});

describe('filter', () => {
  it('matches keyword (accent-insensitive) AND kind', () => {
    const tree = DB.talentTrees.get('pa_licht');
    expect(matchNodes(tree, EMPTY_FILTER)).toBeNull();
    expect(filterActive({ text: '  ', kinds: [] })).toBe(false);
    const syn = matchNodes(tree, { text: '', kinds: ['synergy'] })!;
    expect(syn.size).toBe(kindCounts(tree).get('synergy'));
    const first = tree.nodes[0]!;
    const byName = matchNodes(tree, { text: first.name.toUpperCase(), kinds: [] })!;
    expect(byName.has(first.id)).toBe(true);
    const accent = matchNodes(tree, { text: 'Göttliche', kinds: [] })!;
    const folded = matchNodes(tree, { text: 'gottliche', kinds: [] })!;
    expect(accent.size).toBeGreaterThan(0);
    expect([...folded]).toEqual([...accent]);
    const none = matchNodes(tree, { text: first.name, kinds: ['keystone'] })!;
    if (first.kind !== 'keystone') expect(none.has(first.id)).toBe(false);
  });
});
