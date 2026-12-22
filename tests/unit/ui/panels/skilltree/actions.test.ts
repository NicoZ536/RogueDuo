// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { DB } from '@/data/registry';
import { applyBuildCost, availableSkills, nodeCost, poolPoints, respecCost, treeView, treesOfPool } from '@/meta';
import { editState, equipAbility, inCoop, learn, removeBuild, resetTree, saveBuild, setSkilltreeHooks, unlearn, unlearnPrice, useBuild } from '@/ui/panels/skilltree/actions';
import { FreshRanks } from '@/ui/panels/skilltree/fresh_ranks';
import { READ_ONLY_HINT } from '@/ui/panels/skilltree/text';
import { makeCtx } from './fixtures';

afterEach(() => setSkilltreeHooks({}));

function available(ctx: { profile: { profile: Parameters<typeof treeView>[0] } }, treeId: string): string {
  const v = treeView(ctx.profile.profile, treeId).find((x) => x.state === 'available');
  if (!v) throw new Error(`no available node in ${treeId}`);
  return v.node.id;
}

describe('edit state', () => {
  it('allows editing without a session, in the hub and in the training hall only', async () => {
    expect(editState(await makeCtx({ seed: false })).editable).toBe(true);
    expect(editState(await makeCtx({ scene: 'hub', seed: false })).editable).toBe(true);
    expect(editState(await makeCtx({ scene: 'training', seed: false })).editable).toBe(true);
    const combat = editState(await makeCtx({ scene: 'combat', seed: false }));
    expect(combat).toEqual({ editable: false, hint: READ_ONLY_HINT });
    expect(editState(await makeCtx({ scene: 'cleared', seed: false })).editable).toBe(false);
  });

  it('knows when the co-op tree is shared', async () => {
    expect(inCoop(await makeCtx({ scene: 'hub', seed: false }))).toBe(false);
    expect(inCoop(await makeCtx({ scene: 'hub', role: 'host', seed: false }))).toBe(true);
    expect(inCoop(await makeCtx({ scene: 'hub', role: 'client', seed: false }))).toBe(true);
  });
});

describe('learn / unlearn through meta', () => {
  it('buys a rank, saves it and pushes the loadout to the session', async () => {
    const ctx = await makeCtx({ scene: 'hub' });
    const id = available(ctx, 'pa_licht');
    const before = poolPoints(ctx.profile.profile, 'class', 'paladin');
    const rank = ctx.profile.profile.characters.paladin!.talents[id] ?? 0;
    const res = learn(ctx, 'pa_licht', id);
    expect(res.ok).toBe(true);
    expect(ctx.profile.profile.characters.paladin!.talents[id]).toBe(rank + 1);
    expect(poolPoints(ctx.profile.profile, 'class', 'paladin').free).toBe(before.free - nodeCost(DB.talentTrees.get('pa_licht').nodes.find((n) => n.id === id)!));
    expect(ctx.game!.loadouts.length).toBe(1);
    // and back
    expect(unlearn(ctx, 'pa_licht', id).ok).toBe(true);
    expect(ctx.profile.profile.characters.paladin!.talents[id] ?? 0).toBe(rank);
    expect(ctx.game!.loadouts.length).toBe(2);
  });

  it('a rank from before the panel was opened costs 25 gold, one learned just now does not', async () => {
    const ctx = await makeCtx({ scene: 'hub' });
    const fresh = new FreshRanks();
    const id = available(ctx, 'pa_licht');
    const ranks = () => ctx.profile.profile.characters.paladin!.talents[id] ?? 0;
    const start = ranks();
    learn(ctx, 'pa_licht', id); // bought in an earlier visit: not noted
    const gold = ctx.profile.profile.gold;
    const price = 25 * nodeCost(DB.talentTrees.get('pa_licht').nodes.find((n) => n.id === id)!);
    expect(unlearnPrice('pa_licht', id, fresh)).toBe(price);
    expect(unlearn(ctx, 'pa_licht', id, fresh)).toMatchObject({ ok: true, gold: price });
    expect(ctx.profile.profile.gold).toBe(gold - price);
    learn(ctx, 'pa_licht', id, fresh);
    expect(unlearnPrice('pa_licht', id, fresh)).toBe(0);
    expect(unlearn(ctx, 'pa_licht', id, fresh)).toMatchObject({ ok: true, gold: 0 });
    expect(ctx.profile.profile.gold).toBe(gold - price);
    expect(unlearnPrice('pa_licht', id, fresh)).toBe(price);
    expect(ranks()).toBe(start);
    // without the gold nothing happens
    learn(ctx, 'pa_licht', id);
    ctx.profile.update('all', (p) => void (p.gold = price - 1));
    expect(unlearn(ctx, 'pa_licht', id, fresh).ok).toBe(false);
    expect([ranks(), ctx.profile.profile.gold]).toEqual([start + 1, price - 1]);
  });

  it('a reset settles the fresh ranks of the tree', async () => {
    const ctx = await makeCtx({ scene: 'hub' });
    const fresh = new FreshRanks();
    const id = available(ctx, 'pa_licht');
    learn(ctx, 'pa_licht', id, fresh);
    expect(resetTree(ctx, 'pa_licht', fresh).ok).toBe(true);
    expect(fresh.has('pa_licht', id)).toBe(false);
  });

  it('shows the German meta refusal as a bad toast and changes nothing', async () => {
    const ctx = await makeCtx({ scene: 'hub' });
    const locked = treeView(ctx.profile.profile, 'pa_licht').find((v) => v.state === 'locked')!;
    const json = JSON.stringify(ctx.profile.profile.characters.paladin!.talents);
    const res = learn(ctx, 'pa_licht', locked.node.id);
    expect(res.ok).toBe(false);
    expect(ctx.toasts.at(-1)).toEqual({ text: locked.reason, style: 'bad' });
    expect(JSON.stringify(ctx.profile.profile.characters.paladin!.talents)).toBe(json);
    expect(ctx.game!.loadouts.length).toBe(0);
  });

  it('is read-only in combat', async () => {
    const ctx = await makeCtx({ scene: 'combat' });
    const id = available(ctx, 'pa_licht');
    expect(learn(ctx, 'pa_licht', id).ok).toBe(false);
    expect(ctx.toasts.at(-1)?.text).toBe(READ_ONLY_HINT);
    expect(ctx.profile.profile.characters.paladin!.talents[id] ?? 0).toBe(0);
  });

  it('spends Seelenscherben for legacy unlocks', async () => {
    const ctx = await makeCtx({ scene: 'hub' });
    const tree = treesOfPool('permanent')[0]!;
    const id = available(ctx, tree.id);
    const shards = ctx.profile.profile.soulShards;
    const cost = tree.nodes.find((n) => n.id === id)!.cost ?? 1;
    expect(learn(ctx, tree.id, id).ok).toBe(true);
    expect(ctx.profile.profile.soulShards).toBe(shards - cost);
    // the legacy tree cannot be reset
    expect(resetTree(ctx, tree.id).ok).toBe(false);
    expect(ctx.toasts.at(-1)?.style).toBe('bad');
  });
});

describe('co-op tree', () => {
  it('bumps pact.rev (so the session sync picks the newer pact) and notifies the hook', async () => {
    const ctx = await makeCtx({ scene: 'hub', role: 'host' });
    const seen: number[] = [];
    setSkilltreeHooks({ pactChanged: (pact) => void seen.push(pact.rev) });
    // the session controllers sync the pact on these two change events
    const changes: string[] = [];
    ctx.profile.on('change', (c) => void changes.push(c.what));
    const tree = treesOfPool('coop')[0]!;
    const rev = ctx.profile.profile.campaign.pact.rev ?? 0;
    const id = available(ctx, tree.id);
    const rank = ctx.profile.profile.campaign.pact.talents[id] ?? 0;
    expect(learn(ctx, tree.id, id).ok).toBe(true);
    expect(ctx.profile.profile.campaign.pact.talents[id]).toBe(rank + 1);
    expect(ctx.profile.profile.campaign.pact.rev).toBe(rev + 1);
    expect(seen).toEqual([rev + 1]);
    expect(changes).toContain('campaign');
    changes.length = 0;
    expect(resetTree(ctx, tree.id).ok).toBe(true);
    expect(changes).toContain('all');
    expect(ctx.profile.profile.campaign.pact.rev).toBeGreaterThan(rev + 1);
  });
});

describe('respec', () => {
  it('first reset per tree is free, the second costs gold', async () => {
    const ctx = await makeCtx({ scene: 'hub' });
    const p = ctx.profile.profile;
    const cost = respecCost(p, 'pa_licht');
    expect(cost.free).toBe(true);
    expect(cost.points).toBeGreaterThan(0);
    const gold = p.gold;
    expect(resetTree(ctx, 'pa_licht').ok).toBe(true);
    expect(ctx.profile.profile.gold).toBe(gold);
    expect(ctx.toasts.at(-1)?.style).toBe('good');
    // spend again: now it costs
    learn(ctx, 'pa_licht', available(ctx, 'pa_licht'));
    const again = respecCost(ctx.profile.profile, 'pa_licht');
    expect(again.free).toBe(false);
    expect(again.gold).toBeGreaterThan(0);
    expect(resetTree(ctx, 'pa_licht').ok).toBe(true);
    expect(ctx.profile.profile.gold).toBe(gold - again.gold);
  });
});

describe('loadout and builds', () => {
  it('equips an available skill into a slot through meta', async () => {
    const ctx = await makeCtx({ scene: 'hub' });
    const p = ctx.profile.profile;
    const skill = availableSkills(p, 'paladin').find((a) => !p.characters.paladin!.skills.includes(a.id));
    if (!skill) return; // every available skill is already slotted
    expect(equipAbility(ctx, 'paladin', { kind: 'skill', index: 2 }, skill.id).ok).toBe(true);
    expect(ctx.profile.profile.characters.paladin!.skills[2]).toBe(skill.id);
    expect(ctx.game!.loadouts.length).toBe(1);
  });

  it('stores, applies (with the meta cost) and deletes builds', async () => {
    const ctx = await makeCtx({ scene: 'hub' });
    const ch = (): NonNullable<typeof ctx.profile.profile.characters.paladin> => ctx.profile.profile.characters.paladin!;
    expect(ch().builds.map((b) => b.name)).toEqual(['Frühere Verteilung', 'Hauptbuild']);
    const cost = applyBuildCost(ctx.profile.profile, 'paladin', 0);
    const gold = ctx.profile.profile.gold;
    expect(useBuild(ctx, 'paladin', 0).ok).toBe(true);
    expect(ctx.profile.profile.gold).toBe(gold - cost);
    expect(ch().talents).toEqual(ch().builds[0]!.talents);
    expect(removeBuild(ctx, 'paladin', 0).ok).toBe(true);
    expect(ch().builds.map((b) => b.name)).toEqual(['Hauptbuild']);
    expect(saveBuild(ctx, 'paladin', 'Neu').ok).toBe(true);
    expect(ch().builds.map((b) => b.name)).toEqual(['Hauptbuild', 'Neu']);
  });

  it('refuses build switches in combat', async () => {
    const ctx = await makeCtx({ scene: 'combat' });
    expect(useBuild(ctx, 'paladin', 0).ok).toBe(false);
    expect(ctx.toasts.at(-1)?.style).toBe('bad');
  });
});
