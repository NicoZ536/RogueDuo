import { beforeAll, describe, expect, it } from 'vitest';
import { DB } from '@/data/registry';
import {
  allocate, applyBuild, applyBuildCost, availableSkills, availableUltimates, buildSlots, canAllocate, canRefund, deleteBuild, nodeRank, poolPoints, refund,
  respecCost, respecTree, setSkill, setSoulAct, setUltimate, storeBuild, treeView, validateTalents,
} from '@/meta/talents';
import type { Profile } from '@/save/schema';
import { makeProfile, registerFixtures } from './fixtures';

const TREE = 'vernichter_class';

function err(r: { ok: boolean; error?: string }): string {
  expect(r.ok).toBe(false);
  return (r as { error: string }).error;
}
function must(r: { ok: boolean; error?: string }): void {
  expect(r.ok, (r as { error?: string }).error).toBe(true);
}
function alloc(p: Profile, node: string, times = 1, tree = TREE): void {
  for (let i = 0; i < times; i++) must(allocate(p, tree, node));
}

beforeAll(() => registerFixtures());

describe('point pools', () => {
  it('class pool = level − 1 + bonus, spent across all trees of the class', () => {
    const p = makeProfile(6);
    expect(poolPoints(p, 'class', 'vernichter')).toEqual({ total: 5, spent: 0, free: 5 });
    p.characters.vernichter!.bonusTalentPoints = 2;
    alloc(p, 't_root', 2);
    alloc(p, 's_a', 1, 'vn_berserker');
    expect(poolPoints(p, 'class', 'vernichter')).toEqual({ total: 7, spent: 3, free: 4 });
    expect(poolPoints(p, 'class', 'arkanistin')).toEqual({ total: 0, spent: 0, free: 0 });
  });

  it('character pool = soul rank − 1 + bonus (shared by character and permanent trees); coop pool = pact level − 1 + bonus', () => {
    const p = makeProfile(1);
    p.soulRank = 4;
    p.bonusCharacterPoints = 1;
    expect(poolPoints(p, 'character').total).toBe(4);
    alloc(p, 'c_a', 2, 'character');
    alloc(p, 'p_a', 2, 'permanent');
    expect(poolPoints(p, 'character')).toEqual({ total: 4, spent: 4, free: 0 });
    expect(err(canAllocate(p, 'character', 'c_a'))).toContain('Nicht genug Punkte');
    p.campaign.pact.level = 3;
    p.campaign.pact.bonusPoints = 1;
    expect(poolPoints(p, 'coop')).toEqual({ total: 3, spent: 0, free: 3 });
    const rev = p.campaign.pact.rev ?? 0;
    alloc(p, 'co_a', 1, 'coop');
    expect(p.campaign.pact.talents.co_a).toBe(1);
    expect(p.campaign.pact.rev).toBe(rev + 1);
  });
});

describe('canAllocate', () => {
  it('refuses with German reasons: points, max rank, requires, requiresAny, requiredPoints, level, exclusive group, cost', () => {
    const p = makeProfile(1);
    expect(err(canAllocate(p, TREE, 't_root'))).toBe('Nicht genug Punkte (benötigt: 1, verfügbar: 0).');
    p.characters.vernichter!.level = 9;
    expect(err(canAllocate(p, TREE, 't_mid'))).toBe('Benötigt 2 vergebene Punkte in diesem Baum (aktuell 0).');
    expect(err(canAllocate(p, TREE, 't_branch_a'))).toBe('Benötigt: „Talent t_root“.');
    expect(err(canAllocate(p, TREE, 't_any'))).toBe('Benötigt eines von: „Talent t_branch_a“, „Talent t_branch_b“.');
    expect(err(canAllocate(p, TREE, 't_level'))).toBe('Benötigt Stufe 10.');
    expect(err(canAllocate(p, 'coop', 'co_b'))).toContain('Benötigt: „Talent co_a“');
    expect(err(canAllocate(p, 'character', 'c_b'))).toContain('Benötigt Seelenrang 5');
    expect(err(canAllocate(p, 'nope', 'x'))).toBe('Unbekannter Talentbaum.');
    expect(err(canAllocate(p, TREE, 'nope'))).toBe('Unbekanntes Talent.');
    expect(err(canAllocate(p, 'ar_feuer', 'x'))).toBe('Unbekannter Talentbaum.');

    alloc(p, 't_root', 3);
    expect(err(canAllocate(p, TREE, 't_root'))).toBe('Maximaler Rang erreicht.');
    alloc(p, 't_branch_a');
    expect(err(canAllocate(p, TREE, 't_branch_b'))).toBe('Schließt sich mit „Talent t_branch_a“ aus.');
    alloc(p, 't_any'); // one of the two branches is enough
    alloc(p, 't_mid', 2);
    // 7 spent, 1 free: a node costing 2 is refused, then allowed after a level-up
    expect(poolPoints(p, 'class', 'vernichter').free).toBe(1);
    expect(err(canAllocate(p, TREE, 't_cost2'))).toBe('Nicht genug Punkte (benötigt: 2, verfügbar: 1).');
    p.characters.vernichter!.level = 10;
    alloc(p, 't_cost2');
    expect(poolPoints(p, 'class', 'vernichter')).toEqual({ total: 9, spent: 9, free: 0 });
    expect(nodeRank(p, TREE, 't_cost2')).toBe(1);
  });

  it('needs a character for class trees', () => {
    const p = makeProfile(5);
    delete p.characters.vernichter;
    expect(err(canAllocate(p, TREE, 't_root'))).toBe('Für diese Klasse gibt es noch keinen Charakter.');
  });

  it('reports node states for the tree screen', () => {
    const p = makeProfile(3);
    alloc(p, 't_root', 2);
    const view = treeView(p, TREE);
    const by = (id: string) => view.find((v) => v.node.id === id)!;
    expect(by('t_root').state).toBe('allocated'); // 2/3 but no points left
    expect(by('t_root').reason).toContain('Nicht genug Punkte');
    expect(by('t_root').canRefund).toBe(true);
    expect(by('t_level').state).toBe('locked');
    expect(by('t_level').reason).toBe('Benötigt Stufe 10.');
    p.characters.vernichter!.level = 4;
    expect(treeView(p, TREE).find((v) => v.node.id === 't_mid')!.state).toBe('available');
  });
});

describe('refund', () => {
  it('only refunds when no dependent talent breaks (requires, requiredPoints)', () => {
    const p = makeProfile(12);
    alloc(p, 't_root', 3);
    alloc(p, 't_mid', 2);
    alloc(p, 't_skill');
    // t_mid is required by t_skill
    expect(err(canRefund(p, TREE, 't_mid'))).toBe('Für ein Refund wäre … ');
  });
});
