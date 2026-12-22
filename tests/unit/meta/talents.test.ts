import { beforeAll, describe, expect, it } from 'vitest';
import { DB } from '@/data/registry';
import {
  allocate, availableSkills, availableUltimates, canAllocate, canRefund, nodeRank, poolPoints, refund, refundCost, respecCost, respecTree, setSkill, setSoulAct, setUltimate,
  treeView, validateTalents,
} from '@/meta/talents';
import { applyBuild, applyBuildCost, buildSlots, deleteBuild, storeBuild } from '@/meta/talent_builds';
import { accountFlagBonus, accountFlagCount, inventoryCapacity, shardConversionFactor } from '@/meta/flags';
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

  it('character pool = soul rank − 1 + bonus; coop pool = pact level − 1 + bonus', () => {
    const p = makeProfile(1);
    p.soulRank = 4;
    p.bonusCharacterPoints = 1;
    expect(poolPoints(p, 'character').total).toBe(4);
    alloc(p, 'c_a', 4, 'character');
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

  it('permanent unlocks are bought with soul shards, not with character points', () => {
    const p = makeProfile(1);
    p.soulRank = 3;
    p.soulShards = 70;
    expect(poolPoints(p, 'permanent')).toEqual({ total: 70, spent: 0, free: 70 });
    alloc(p, 'p_a', 1, 'permanent'); // 30 shards per rank
    expect(p.soulShards).toBe(40);
    alloc(p, 'p_a', 1, 'permanent');
    expect(p.soulShards).toBe(10);
    expect(p.characterTalents).toEqual({ p_a: 2 }); // stored next to the character tree ranks
    expect(poolPoints(p, 'permanent')).toEqual({ total: 70, spent: 60, free: 10 });
    expect(poolPoints(p, 'character')).toEqual({ total: 2, spent: 0, free: 2 }); // untouched
    expect(err(canAllocate(p, 'permanent', 'p_b'))).toBe('Nicht genug Seelenscherben (benötigt: 50, vorhanden: 10).');
    p.soulShards = 50;
    alloc(p, 'p_b', 1, 'permanent');
    expect(p.soulShards).toBe(0);
    // meta-read flags of the permanent tree
    expect(accountFlagBonus(p, 'inventory_capacity')).toBe(40); // perRank flag × 2 ranks
    expect(inventoryCapacity(p)).toBe(p.inventoryCapacity + 40);
    expect(accountFlagBonus(p, 'elixir_slot')).toBe(1);
    expect(accountFlagCount(p, 'cosmetic_title_testtitel')).toBe(1);
    expect(p.cosmetics.owned).toEqual(['cos_title_testtitel']); // CosmeticDef unlocked by the flag
    expect(shardConversionFactor(p)).toBe(1);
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
  it('only refunds when no dependent talent breaks (requires)', () => {
    const p = makeProfile(12);
    alloc(p, 't_root', 3);
    alloc(p, 't_mid', 2);
    alloc(p, 't_skill');
    must(refund(p, TREE, 't_mid')); // 2 -> 1 keeps t_skill valid
    expect(err(canRefund(p, TREE, 't_mid'))).toBe('„Talent t_skill“ baut auf diesem Talent auf.');
    expect(nodeRank(p, TREE, 't_mid')).toBe(1);
    must(refund(p, TREE, 't_skill'));
    must(refund(p, TREE, 't_mid'));
    expect(p.characters.vernichter!.talents).toEqual({ t_root: 3 }); // rank 0 entries are removed
    expect(err(refund(p, TREE, 't_mid'))).toBe('In diesem Talent ist kein Punkt vergeben.');
  });

  it('respects requiredPoints of deeper talents', () => {
    const p = makeProfile(12);
    alloc(p, 't_root', 2);
    alloc(p, 't_mid', 1);
    expect(err(canRefund(p, TREE, 't_root'))).toBe('„Talent t_mid“ baut auf diesem Talent auf.');
    alloc(p, 't_root', 1);
    alloc(p, 't_mid', 1);
    alloc(p, 't_ult'); // needs 5 points
    expect(err(canRefund(p, TREE, 't_mid'))).toBe('„Talent t_ult“ baut auf diesem Talent auf.');
    must(refund(p, TREE, 't_ult'));
    must(refund(p, TREE, 't_mid'));
  });

  it('costs 25 gold per point like a respec; correcting a fresh rank is free', () => {
    const p = makeProfile(12, 60);
    alloc(p, 't_root', 3);
    expect(refundCost(TREE, 't_root')).toBe(25);
    expect(refund(p, TREE, 't_root')).toEqual({ ok: true, rank: 2, gold: 25 });
    must(refund(p, TREE, 't_root'));
    expect(p.gold).toBe(10);
    expect(err(refund(p, TREE, 't_root'))).toBe('Nicht genug Gold (benötigt: 25).');
    expect([p.gold, nodeRank(p, TREE, 't_root')]).toEqual([10, 1]);
    expect(refund(p, TREE, 't_root', { free: true })).toEqual({ ok: true, rank: 0, gold: 0 });
    expect(p.gold).toBe(10);
  });

  it('never refunds permanent unlocks', () => {
    const p = makeProfile(1);
    p.soulShards = 100;
    alloc(p, 'p_a', 1, 'permanent');
    expect(err(canRefund(p, 'permanent', 'p_a'))).toBe('Permanente Freischaltungen können nicht zurückgenommen werden.');
    expect(err(respecTree(p, 'permanent'))).toBe('Permanente Freischaltungen können nicht zurückgesetzt werden.');
  });
});

describe('abilities from talents', () => {
  it('unlocks skills and the ultimate through talents and repairs the loadout on refund', () => {
    const p = makeProfile(12);
    const ch = p.characters.vernichter!;
    expect(ch.skills).toEqual(['vn_a', 'vn_b', 'vn_c']);
    expect(ch.ultimate).toBeNull();
    expect(availableSkills(p, 'vernichter').map((a) => a.id).sort()).toEqual(['vn_a', 'vn_b', 'vn_c', 'vn_e']); // vn_e by level 8
    expect(err(setSkill(p, 'vernichter', 0, 'vn_d'))).toBe('Diese Fähigkeit ist noch nicht freigeschaltet.');
    alloc(p, 't_root', 3);
    alloc(p, 't_mid', 2);
    alloc(p, 't_skill');
    must(setSkill(p, 'vernichter', 0, 'vn_d'));
    expect(ch.skills).toEqual(['vn_d', 'vn_b', 'vn_c']);
    must(setSkill(p, 'vernichter', 2, 'vn_d')); // already slotted: swaps
    expect(ch.skills).toEqual(['vn_c', 'vn_b', 'vn_d']);
    alloc(p, 't_ult');
    expect(ch.ultimate).toBe('vn_ult'); // auto-slotted when the slot was empty
    expect(availableUltimates(p, 'vernichter').map((a) => a.id)).toEqual(['vn_ult']);
    must(refund(p, TREE, 't_ult'));
    expect(ch.ultimate).toBeNull();
    expect(err(setUltimate(p, 'vernichter', 'vn_ult'))).toBe('Diese Ultimate ist noch nicht freigeschaltet.');
    must(refund(p, TREE, 't_skill'));
    expect(ch.skills).toEqual(['vn_c', 'vn_b', 'vn_a']); // vn_d replaced by a free starter skill
  });

  it('gates soul acts behind their co-op talent', () => {
    const p = makeProfile(1);
    expect(p.characters.vernichter!.soulAct).toBe('sa_default');
    expect(err(setSoulAct(p, 'vernichter', 'sa_locked'))).toContain('Koop-Baum');
    p.campaign.pact.level = 2;
    alloc(p, 'co_a', 1, 'coop');
    must(setSoulAct(p, 'vernichter', 'sa_locked'));
    expect(p.characters.vernichter!.soulAct).toBe('sa_locked');
    // losing the talent (respec, or a merged campaign with another allocation) falls back to a free soul act
    must(respecTree(p, 'coop'));
    expect(p.characters.vernichter!.soulAct).toBe('sa_default');
    p.characters.vernichter!.soulAct = 'sa_locked';
    validateTalents(p);
    expect(p.characters.vernichter!.soulAct).toBe('sa_default');
  });
});

describe('respec', () => {
  it('first reset per tree is free, later resets cost 25 gold per spent point', () => {
    const p = makeProfile(12, 1000);
    alloc(p, 't_root', 3);
    alloc(p, 't_mid', 2);
    alloc(p, 't_cost2'); // costs 2 points -> 7 spent
    alloc(p, 's_a', 2, 'vn_berserker');
    expect(respecCost(p, TREE)).toEqual({ points: 7, gold: 0, free: true });
    const first = respecTree(p, TREE);
    expect(first).toEqual({ ok: true, refunded: 7, gold: 0 });
    expect(p.gold).toBe(1000);
    expect(p.characters.vernichter!.talents).toEqual({ s_a: 2 }); // other trees untouched
    expect(p.respecs).toEqual({ [TREE]: 1 });
    expect(err(respecTree(p, TREE))).toBe('In diesem Baum sind keine Punkte vergeben.');

    alloc(p, 't_root', 3);
    alloc(p, 't_cost2');
    expect(respecCost(p, TREE)).toEqual({ points: 5, gold: 125, free: false });
    expect(respecTree(p, TREE)).toEqual({ ok: true, refunded: 5, gold: 125 });
    expect(p.gold).toBe(875);
    // the spec tree still has its own free reset
    expect(respecCost(p, 'vn_berserker')).toEqual({ points: 2, gold: 0, free: true });

    alloc(p, 't_root', 3);
    p.gold = 10;
    expect(err(respecTree(p, TREE))).toBe('Nicht genug Gold (benötigt: 75).');
    expect(nodeRank(p, TREE, 't_root')).toBe(3);
    // scroll-style free respec does not use up or need the free reset
    expect(respecTree(p, TREE, { free: true })).toEqual({ ok: true, refunded: 3, gold: 0 });
    expect(p.respecs![TREE]).toBe(2);
  });

  it('resets the co-op tree and bumps the pact revision', () => {
    const p = makeProfile(1);
    p.campaign.pact.level = 5;
    alloc(p, 'co_a', 3, 'coop');
    alloc(p, 'co_b', 1, 'coop');
    const rev = p.campaign.pact.rev as number;
    must(respecTree(p, 'coop'));
    expect(p.campaign.pact.talents).toEqual({});
    expect(p.campaign.pact.rev).toBe(rev + 1);
  });
});

describe('validateTalents', () => {
  it('drops ranks of nodes that no longer exist and clamps ranks above the maximum', () => {
    const p = makeProfile(12);
    alloc(p, 't_root', 2);
    const ch = p.characters.vernichter!;
    ch.talents.removed_node = 2;
    ch.talents.t_root = 9;
    ch.builds.push({ name: 'Alt', talents: { removed_node: 1, t_root: 1 }, skills: ['vn_a', 'vn_b', 'vn_c'], ultimate: null });
    p.characterTalents.old_char_node = 1;
    p.characterTalents.p_a = 2; // permanent unlocks share the record and must survive
    p.campaign.pact.talents.old_coop_node = 3;
    const rev = p.campaign.pact.rev ?? 0;
    const report = validateTalents(p);
    expect(report.changed).toBe(true);
    expect(report.removed).toEqual(
      expect.arrayContaining([
        { store: 'class', classId: 'vernichter', nodeId: 'removed_node', ranks: 2 },
        { store: 'class', classId: 'vernichter', nodeId: 't_root', ranks: 6 },
        { store: 'character', classId: undefined, nodeId: 'old_char_node', ranks: 1 },
        { store: 'coop', classId: undefined, nodeId: 'old_coop_node', ranks: 3 },
      ]),
    );
    expect(ch.talents).toEqual({ t_root: 3 });
    expect(ch.builds[0]!.talents).toEqual({ t_root: 1 });
    expect(p.characterTalents).toEqual({ p_a: 2 });
    expect(p.campaign.pact.talents).toEqual({});
    expect(p.campaign.pact.rev).toBe(rev + 1);
    expect(validateTalents(p).changed).toBe(false);
    // overspent character points reset the character tree but never the permanent unlocks
    p.soulRank = 2;
    p.characterTalents.c_a = 4;
    expect(validateTalents(p).resetTrees).toEqual(['character']);
    expect(p.characterTalents).toEqual({ p_a: 2 });
  });

  it('clears trees whose allocation became inconsistent or unaffordable, but leaves unknown classes alone', () => {
    const p = makeProfile(12);
    const ch = p.characters.vernichter!;
    ch.talents = { t_skill: 1, s_a: 2 }; // t_skill without its prerequisite
    let report = validateTalents(p);
    expect(report.resetTrees).toEqual(['vernichter_class']);
    expect(ch.talents).toEqual({ s_a: 2 });

    ch.level = 2; // 1 point, 2 spent
    report = validateTalents(p);
    expect(report.resetTrees).toEqual(['vn_berserker']);
    expect(ch.talents).toEqual({});

    // a class whose trees are not registered (content missing) keeps its ranks
    p.characters.arkanistin = { ...JSON.parse(JSON.stringify(ch)), classId: 'arkanistin', talents: { arf_meteor: 3 } };
    expect(validateTalents(p).changed).toBe(false);
    expect(p.characters.arkanistin!.talents).toEqual({ arf_meteor: 3 });
  });
});

describe('saved builds', () => {
  it('stores, overwrites and deletes builds within the slot limit', () => {
    const p = makeProfile(12);
    alloc(p, 't_root', 2);
    expect(buildSlots(p)).toBe(2);
    expect(storeBuild(p, 'vernichter', '  Wirbelwind  ')).toEqual({ ok: true, index: 0 });
    expect(storeBuild(p, 'vernichter', '')).toEqual({ ok: true, index: 1 });
    const ch = p.characters.vernichter!;
    expect(ch.builds.map((b) => b.name)).toEqual(['Wirbelwind', 'Build 2']);
    expect(err(storeBuild(p, 'vernichter', 'Drei'))).toBe('Alle 2 Build-Plätze sind belegt.');
    must(storeBuild(p, 'vernichter', 'Neu', 0));
    expect(ch.builds[0]!.name).toBe('Neu');
    p.campaign.hubLevels.training = 2; // 'training.builds.3'
    expect(buildSlots(p)).toBe(3);
    must(storeBuild(p, 'vernichter', 'Drei'));
    must(deleteBuild(p, 'vernichter', 1));
    expect(ch.builds.map((b) => b.name)).toEqual(['Neu', 'Drei']);
    expect(err(deleteBuild(p, 'vernichter', 5))).toBe('Diesen Build gibt es nicht.');
    // a stored build is a copy
    ch.talents.t_root = 3;
    expect(ch.builds[0]!.talents.t_root).toBe(2);
  });

  it('applies a build: charges 25 gold per removed point, ignores unknown nodes, refuses invalid builds', () => {
    const p = makeProfile(12, 1000);
    const ch = p.characters.vernichter!;
    alloc(p, 't_root', 3);
    alloc(p, 't_mid', 2);
    alloc(p, 't_skill');
    alloc(p, 't_ult');
    must(setSkill(p, 'vernichter', 1, 'vn_d'));
    must(storeBuild(p, 'vernichter', 'Voll'));
    must(respecTree(p, TREE)); // free first reset
    expect(ch.ultimate).toBeNull();
    alloc(p, 's_a', 4, 'vn_berserker');
    must(storeBuild(p, 'vernichter', 'Spec'));

    // Spec -> Voll: 4 points in s_a have to be taken back
    expect(applyBuildCost(p, 'vernichter', 0)).toBe(100);
    expect(applyBuild(p, 'vernichter', 0)).toEqual({ ok: true, gold: 100 });
    expect(p.gold).toBe(900);
    expect(ch.talents).toEqual({ t_root: 3, t_mid: 2, t_skill: 1, t_ult: 1 });
    expect(ch.skills).toEqual(['vn_a', 'vn_d', 'vn_c']);
    expect(ch.ultimate).toBe('vn_ult');
    // applying the active build again is free
    expect(applyBuild(p, 'vernichter', 0)).toEqual({ ok: true, gold: 0 });

    ch.builds[1]!.talents.removed_node = 3; // unknown nodes are ignored
    expect(applyBuild(p, 'vernichter', 1)).toEqual({ ok: true, gold: 175 });
    expect(ch.talents).toEqual({ s_a: 4 });
    expect(ch.skills).toEqual(['vn_a', 'vn_b', 'vn_c']); // vn_d is no longer available

    ch.builds[0]!.talents = { t_skill: 1 }; // inconsistent
    expect(err(applyBuild(p, 'vernichter', 0))).toBe('Dieser Build passt nicht mehr zu den aktuellen Talentbäumen.');
    ch.builds[0]!.talents = { t_root: 3, s_a: 5 };
    ch.level = 5;
    expect(err(applyBuild(p, 'vernichter', 0))).toBe('Dieser Build benötigt 8 Talentpunkte, verfügbar sind 4.');
    expect(DB.talentTrees.has(TREE)).toBe(true);
  });
});
