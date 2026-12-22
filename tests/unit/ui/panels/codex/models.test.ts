/**
 * View models of the codex panels (library, trophy hall, training hall) on real content and profiles that were
 * changed only through '@/meta' functions.
 */
import { describe, expect, it } from 'vitest';
import { DB, isBossDef } from '@/data/registry';
import { FEATURE, applyProgress, applyReward, claimAchievement, hasFeature } from '@/meta';
import { Rng } from '@/shared/rng';
import { buildingVm, costLines, featureOpen, featureRequirement } from '@/ui/panels/codex/shared/building';
import { bestiaryGroups, cutsceneArchive, cutsceneRegions, cutsceneTranscript, enemyDetail, libraryStats, loreEntry, loreFound, loreGroups, readableLore, resistChips } from '@/ui/panels/codex/library/model';
import { achievementClaimable, achievementList, bountyBoard, campaignStats, cosmeticGroups, cosmeticSlot, equipCosmetic, rewardSummary, trophyWall, unequipCosmetic } from '@/ui/panels/codex/trophy/model';
import { collectionDetail, collectionVm } from '@/ui/panels/codex/trophy/collection';
import { averageDps, spawnPicker, trainingAccess, trainingPlace } from '@/ui/panels/codex/training/model';
import { freshProfile, makeGame, seededProfile, setHub } from './fixtures';

const firstRegionalEnemy = () => DB.enemies.all().find((e) => !isBossDef(e) && e.region !== 'any' && e.category !== 'boss' && e.category !== 'miniboss')!;
const firstBoss = () => DB.enemies.all().find((e) => isBossDef(e) && e.category === 'boss')!;

describe('shared building model', () => {
  it('describes level, ladder and costs of a building from the profile', () => {
    const p = freshProfile();
    const vm = buildingVm(p, 'library')!;
    expect(vm.def.id).toBe('library');
    expect(vm.npc?.id).toBe('npc_selma');
    expect(vm.levels.length).toBe(vm.def.levels.length);
    expect(vm.levels.filter((l) => l.state === 'next').length).toBe(vm.next ? 1 : 0);
    expect(vm.levels.filter((l) => l.state === 'built').length).toBe(vm.level);
    if (vm.next) {
      expect(vm.costs.length).toBeGreaterThan(0);
      // a new profile cannot pay the next level and gets the German reason
      expect(vm.canUpgrade).toBe(false);
      expect(vm.blocked).toMatch(/[a-zäöü]/i);
    }
  });

  it('cost lines compare stock and price', () => {
    const p = freshProfile();
    const start = p.gold;
    applyReward(p, { gold: 500 }, new Rng(1));
    const lines = costLines(p, { gold: 400, materials: { mat_al_gluterz: 3 } });
    expect(lines[0]).toMatchObject({ id: 'gold', have: start + 500, need: 400, ok: true });
    expect(lines[1]).toMatchObject({ id: 'mat_al_gluterz', need: 3, ok: false });
  });

  it('features are gated by the building level that unlocks them', () => {
    const p = freshProfile();
    setHub(p, 'library', 2);
    expect(featureOpen(p.campaign, FEATURE.LIB_BESTIARY)).toBe(true);
    expect(featureOpen(p.campaign, FEATURE.LIB_WEAKNESSES)).toBe(false);
    expect(featureRequirement(FEATURE.LIB_WEAKNESSES)).toMatch(/^Bibliothek Stufe 3 – /);
    // keys that no content defines are always open
    expect(featureOpen(p.campaign, 'library.does_not_exist')).toBe(true);
    expect(featureRequirement('library.does_not_exist')).toBe('');
  });
});

describe('library model', () => {
  it('lore: missing → found through applyProgress, bossakte sealed below library level 4', () => {
    const p = freshProfile();
    const plain = DB.lore.all().find((l) => !l.ngPlus && !l.unlockFlag && l.category !== 'bossakte')!;
    const file = DB.lore.all().find((l) => !l.ngPlus && !l.unlockFlag && l.category === 'bossakte')!;
    expect(loreEntry(p.campaign, plain).state).toBe('missing');
    expect(loreEntry(p.campaign, plain).hint).toMatch(/Noch nicht gefunden|Noch nicht/);
    applyProgress(p, { p: 'lore', id: plain.id });
    applyProgress(p, { p: 'lore', id: file.id });
    expect(loreEntry(p.campaign, plain).state).toBe('open');
    setHub(p, 'library', 3);
    expect(loreEntry(p.campaign, file).state).toBe('sealed');
    expect(loreEntry(p.campaign, file).hint).toContain('Bibliothek Stufe 4');
    setHub(p, 'library', 4);
    expect(loreEntry(p.campaign, file).state).toBe('open');
  });

  it('lore groups: every non-NG+ entry once, NG+ entries hidden until NG+ is known', () => {
    const p = freshProfile();
    const groups = loreGroups(p);
    const listed = groups.flatMap((g) => g.sections.flatMap((s) => s.entries.map((e) => e.def.id)));
    expect(new Set(listed).size).toBe(listed.length);
    expect(listed.length).toBe(DB.lore.all().filter((l) => !l.ngPlus).length);
    expect(groups.every((g) => g.found === 0)).toBe(true);
    expect(readableLore(groups)).toEqual([]);
  });

  it('lore groups of the NG+ seed list the Ewige-Finsternis entries and readable ones in order', async () => {
    const p = await seededProfile('ngplus');
    const groups = loreGroups(p);
    const listed = groups.flatMap((g) => g.sections.flatMap((s) => s.entries));
    expect(listed.some((e) => e.def.ngPlus)).toBe(true);
    const readable = readableLore(groups);
    expect(readable.length).toBe(listed.filter((e) => e.state === 'open').length);
    expect(readable.length).toBeGreaterThan(10);
  });

  it('lore: an NG+ entry has to be found, the flag that opens the search is not enough', () => {
    const p = freshProfile();
    const ng = DB.lore.all().find((l) => l.ngPlus && l.unlockFlag)!;
    const event = DB.lore.all().find((l) => !l.ngPlus && l.unlockFlag && l.category !== 'bossakte')!;
    applyProgress(p, { p: 'flag', flag: ng.unlockFlag! });
    applyProgress(p, { p: 'flag', flag: event.unlockFlag! });
    expect(loreFound(p.campaign, ng)).toBe(false);
    expect(loreEntry(p.campaign, ng)).toMatchObject({ state: 'missing', hint: expect.stringContaining('Ewigen Finsternis') });
    expect(loreFound(p.campaign, event)).toBe(true); // revealed by its event, as before
    applyProgress(p, { p: 'lore', id: ng.id });
    expect(loreFound(p.campaign, ng)).toBe(true);
  });

  it('bestiary: unseen enemies are counted but not named; kills come from campaign.bestiary', () => {
    const p = freshProfile();
    const e = firstRegionalEnemy();
    let groups = bestiaryGroups(p);
    const total = groups.reduce((n, g) => n + g.total, 0);
    expect(total).toBeGreaterThan(10);
    expect(groups.reduce((n, g) => n + g.seen, 0)).toBe(0);
    applyProgress(p, { p: 'codex', enemy: e.id });
    for (let i = 0; i < 3; i++) applyProgress(p, { p: 'kill', enemy: e.id, category: e.category, region: e.region, elite: false, boss: false });
    groups = bestiaryGroups(p);
    const row = groups.flatMap((g) => g.rows).find((r) => r.def.id === e.id)!;
    expect(row.seen).toBe(true);
    expect(row.kills).toBe(3);
  });

  it('enemy detail: weaknesses from library level 3, boss phases from level 4', () => {
    const p = freshProfile();
    const boss = firstBoss();
    applyProgress(p, { p: 'codex', enemy: boss.id });
    setHub(p, 'library', 2);
    let vm = enemyDetail(p, boss.id)!;
    expect(vm.seen).toBe(true);
    expect(vm.weakness).toBeNull();
    expect(vm.weaknessLocked).toContain('Bibliothek Stufe 3');
    expect(vm.boss?.phases).toBeNull();
    setHub(p, 'library', 4);
    vm = enemyDetail(p, boss.id)!;
    expect(vm.weakness).not.toBeNull();
    expect(vm.boss?.phases?.length).toBeGreaterThan(0);
    expect(vm.boss?.phases?.[0]?.from).toBe('Kampfbeginn');
    expect(vm.attacks.every((a) => a.name.length > 0 && a.dtypeName.length > 0)).toBe(true);
    expect(vm.boss?.title).toBe((boss as { title: string }).title);
  });

  it('resist chips: weakness, resistance and immunity in German', () => {
    const def = { ...firstRegionalEnemy(), resist: { fire: -0.25, frost: 0.5, shadow: 1 }, statusImmune: [], armor: 10, flying: true, ccResist: 0 };
    const chips = resistChips(def);
    expect(chips.map((c) => c.tone)).toEqual(['weak', 'resist', 'immune', 'neutral', 'neutral']);
    expect(chips[0]!.text).toMatch(/^Schwach: .+ \+25 %$/);
  });

  it('cutscene archive: only seen codex cutscenes, grouped by region', async () => {
    const p = freshProfile();
    expect(cutsceneArchive(p).seen).toBe(0);
    expect(cutsceneArchive(p).total).toBe(DB.cutscenes.all().filter((c) => c.codex).length);
    const rich = await seededProfile('rich');
    const archive = cutsceneArchive(rich);
    expect(archive.seen).toBeGreaterThan(0);
    const ids = archive.groups.flatMap((g) => g.items.map((c) => c.id));
    expect(ids.every((id) => rich.campaign.seenCutscenes.includes(id) && DB.cutscenes.find(id)!.codex)).toBe(true);
    const regions = cutsceneRegions();
    for (const g of archive.groups) for (const c of g.items) if (g.key !== 'welt') expect(regions.get(c.id)).toBe(g.key);
  });

  it('cutscene transcript: titles and spoken lines with resolved speaker names', () => {
    const def = DB.cutscenes.all().find((c) => c.codex && c.steps.some((s) => s.t === 'line'))!;
    const lines = cutsceneTranscript(def, 'Lyra');
    expect(lines.length).toBeGreaterThan(0);
    for (const l of lines) if (l.kind === 'line') expect(l.speaker.length).toBeGreaterThan(0);
  });

  it('statistics add up lore, bestiary and cutscenes', async () => {
    const p = await seededProfile('rich');
    const s = libraryStats(p);
    expect(s.lore.found).toBeLessThanOrEqual(s.lore.total);
    expect(s.lore.byCategory.reduce((n, r) => n + r.total, 0)).toBe(s.lore.total);
    expect(s.bestiary.seen).toBe(Object.keys(p.campaign.bestiary).filter((id) => DB.enemies.has(id)).length);
    expect(s.overall).toBeGreaterThan(0);
    expect(s.overall).toBeLessThan(1);
  });
});

describe('trophy model', () => {
  it('trophy wall: a boss victory fills a plaque with difficulty; NG+ count needs trophy level 5', () => {
    const p = freshProfile();
    const boss = firstBoss();
    let wall = trophyWall(p);
    expect(wall.owned).toBe(0);
    expect(wall.total).toBe(DB.enemies.all().filter(isBossDef).length);
    expect(wall.ngPlusBeaten).toBeNull();
    applyProgress(p, { p: 'codex', enemy: boss.id });
    applyProgress(p, { p: 'boss', boss: boss.id, difficulty: 1, ngPlus: false });
    wall = trophyWall(p);
    const t = wall.groups.flatMap((g) => g.items).find((i) => i.def.id === boss.id)!;
    expect(wall.owned).toBe(1);
    expect(t.owned).toBe(true);
    expect(t.difficulty?.order).toBe(1);
    expect(t.fastest).toBeNull();
    setHub(p, 'trophy', 5);
    expect(trophyWall(p).ngPlusBeaten).toBe(0);
  });

  it('achievements: done-with-reward rows are claimable first; claiming through meta clears it', async () => {
    const p = await seededProfile('rich');
    const vm = achievementList(p);
    expect(vm.total).toBe(DB.achievements.size);
    expect(vm.claimable).toBeGreaterThan(0);
    expect(achievementClaimable(vm.rows[0]!)).toBe(true);
    const first = vm.rows[0]!;
    const res = claimAchievement(p, first.def.id, new Rng(5));
    expect(res.ok).toBe(true);
    expect(achievementList(p).claimable).toBe(vm.claimable - 1);
    expect(achievementList(p).rows.every((r) => r.visible)).toBe(true);
  });

  it('reward summary is German and skips missing parts', () => {
    expect(rewardSummary(undefined)).toBe('');
    expect(rewardSummary({ gold: 1200, xp: 800, talentPoints: 1 })).toBe('1.200 Gold · 800 EP · 1 Talentpunkt');
    const cos = DB.cosmetics.all()[0]!;
    expect(rewardSummary({ cosmetics: [cos.id] })).toBe(`Zierwerk „${cos.name}“`);
  });

  it('cosmetics: owned / locked, equip into the right slot, titles need trophy level 4, banners have no slot', () => {
    const p = freshProfile();
    const aura = DB.cosmetics.all().find((c) => c.kind === 'aura')!;
    const title = DB.cosmetics.all().find((c) => c.kind === 'title')!;
    const banner = DB.cosmetics.all().find((c) => c.kind === 'banner')!;
    expect(cosmeticSlot('weapon_glow')).toBe('weaponGlow');
    expect(cosmeticSlot('banner')).toBeNull();
    expect(equipCosmetic(p, aura.id)).toMatchObject({ ok: false });
    applyReward(p, { cosmetics: [aura.id, title.id, banner.id] }, new Rng(2));
    expect(equipCosmetic(p, aura.id).ok).toBe(true);
    expect(p.cosmetics.equipped.aura).toBe(aura.id);
    const blocked = equipCosmetic(p, title.id);
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.error).toContain('Trophäenhalle Stufe 4');
    setHub(p, 'trophy', 4);
    expect(equipCosmetic(p, title.id).ok).toBe(true);
    expect(equipCosmetic(p, banner.id).ok).toBe(false);
    expect(unequipCosmetic(p, 'aura').ok).toBe(true);
    expect(p.cosmetics.equipped.aura).toBeUndefined();
    expect(unequipCosmetic(p, 'aura').ok).toBe(false);
    const groups = cosmeticGroups(p);
    expect(groups.reduce((n, g) => n + g.items.length, 0)).toBe(DB.cosmetics.size);
    // owned first inside each group
    for (const g of groups) {
      const firstLocked = g.items.findIndex((i) => !i.owned);
      if (firstLocked >= 0) expect(g.items.slice(firstLocked).every((i) => !i.owned)).toBe(true);
    }
  });

  it('bounty board: closed below trophy level 3, then posted bounties first and the rest explained', async () => {
    const p = freshProfile();
    const closed = bountyBoard(p);
    expect(closed.open).toBe(hasFeature(p.campaign, FEATURE.TROPHY_BOUNTIES));
    expect(closed.requirement).toContain('Trophäenhalle Stufe 3');
    const rich = await seededProfile('rich');
    const board = bountyBoard(rich);
    expect(board.open).toBe(true);
    expect(board.rows.length).toBe(DB.quests.all().filter((q) => q.kind === 'bounty').length);
    const ranks = board.rows.map((r) => ({ ready: 0, active: 1, locked: 2 })[r.state]);
    expect([...ranks].sort((a, b) => a - b)).toEqual(ranks);
    for (const r of board.rows) if (r.state === 'locked') expect(r.lockedReason).toMatch(/ausgeschrieben/);
  });

  it('campaign statistics: totals, characters and NG+ status', async () => {
    const p = await seededProfile('ngplus');
    const s = campaignStats(p);
    expect(s.characters.length).toBe(Object.keys(p.characters).length);
    expect(s.characters.filter((c) => c.active).length).toBe(1);
    expect(s.successRate).not.toBeNull();
    expect(s.fastest.length).toBeGreaterThan(0);
    expect(s.fastest[0]!.seconds).toBeLessThanOrEqual(s.fastest.at(-1)!.seconds);
    expect(s.ngPlus.known).toBe(true);
    expect(s.ngPlus.level).toBe(p.campaign.ngPlusLevel);
    expect(s.ngPlus.level).toBeGreaterThan(0);
    expect(s.ngPlus.beaten).not.toBeNull();
  });
});

describe('training model', () => {
  it('place follows the running scene', () => {
    expect(trainingPlace(null)).toBe('none');
    expect(trainingPlace(makeGame('hub'))).toBe('hub');
    expect(trainingPlace(makeGame('training'))).toBe('training');
    expect(trainingPlace(makeGame('aschelande'))).toBe('elsewhere');
  });

  it('access grows with the training hall level', () => {
    const p = freshProfile();
    setHub(p, 'training', 1);
    let a = trainingAccess(p.campaign);
    expect([a.dummy, a.meter, a.enemies, a.bosses]).toEqual([true, false, false, false]);
    expect(a.meterReq).toContain('Trainingshalle Stufe 2');
    setHub(p, 'training', 5);
    a = trainingAccess(p.campaign);
    expect([a.dummy, a.meter, a.enemies, a.bosses]).toEqual([true, true, true, true]);
  });

  it('spawn picker: only met enemies; bosses need training level 5 and a victory', () => {
    const p = freshProfile();
    expect(spawnPicker(p).groups).toEqual([]);
    const e = firstRegionalEnemy();
    const boss = firstBoss();
    applyProgress(p, { p: 'codex', enemy: e.id });
    applyProgress(p, { p: 'codex', enemy: boss.id });
    setHub(p, 'training', 3);
    let rows = spawnPicker(p).groups.flatMap((g) => g.rows);
    expect(rows.find((r) => r.def.id === e.id)?.allowed).toBe(true);
    expect(rows.find((r) => r.def.id === boss.id)?.reason).toContain('Trainingshalle Stufe 5');
    setHub(p, 'training', 5);
    rows = spawnPicker(p).groups.flatMap((g) => g.rows);
    expect(rows.find((r) => r.def.id === boss.id)?.reason).toMatch(/besiegt/);
    applyProgress(p, { p: 'boss', boss: boss.id, difficulty: 0, ngPlus: false });
    rows = spawnPicker(p).groups.flatMap((g) => g.rows);
    expect(rows.find((r) => r.def.id === boss.id)?.allowed).toBe(true);
    expect(spawnPicker(p).unknown).toBeGreaterThan(0);
  });

  it('average DPS over the measured time', () => {
    expect(averageDps({ total: 0, time: 0 })).toBe(0);
    expect(averageDps({ total: 1000, time: 8 })).toBe(125);
  });
});

describe('collection model', () => {
  it('lists every unique, set piece and artifact exactly once', () => {
    const p = freshProfile();
    const ids = collectionVm(p).pages.flatMap((g) => g.sections.flatMap((s) => s.items.map((i) => i.id)));
    expect([...ids].sort()).toEqual([...DB.uniques.all(), ...DB.artifacts.all()].map((d) => d.id).sort());
    p.collection = [ids[0]!, 'gone_from_the_game'];
    expect(collectionVm(p).found).toBe(1);
  });

  it('gives every entry a source and hides name, lore and unknown bosses until it is found', () => {
    const p = freshProfile();
    for (const d of [...DB.uniques.all(), ...DB.artifacts.all()]) {
      const vm = collectionDetail(p, d.id)!;
      expect(vm.sources.length, d.id).toBeGreaterThan(0);
      expect(vm.title).toBe('Noch nicht gefunden');
      expect(vm.body).not.toContain(d.lore);
    }
    const boss = DB.uniques.all().find((u) => u.boss)!;
    const name = DB.enemies.get(boss.boss!).name;
    expect(JSON.stringify(collectionDetail(p, boss.id))).not.toContain(name);
    p.campaign.bestiary[boss.boss!] = 1;
    p.collection = [boss.id];
    expect(collectionDetail(p, boss.id)).toMatchObject({ title: boss.name, sources: expect.arrayContaining([{ label: 'Fundort', value: `Beute von „${name}“` }]) });
  });
});
