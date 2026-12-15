import { beforeAll, describe, expect, it } from 'vitest';
import { DB } from '@/data/registry';
import type { ItemInstance } from '@/data/types';
import { ECONOMY } from '@/data/content/items/economy';
import {
  applyWeaponMod, artifactUpgradeCost, availablePotions, canCraft, canUpgradeItem, consumeExpeditionSupplies, craft, elixirSlots, enchantItem, enchantsFor,
  equippedResonances, identifyArtifact, identifyCost, maxArtifactLevel, maxUpgradeLevel, queueElixir, recipeList, removeWeaponMod, resonancesOf, setPotion,
  unqueueElixir, upgradeArtifact, upgradeCost, upgradeItem, useScroll, weaponModSlots, weaponModsFor,
} from '@/meta/crafting';
import { FEATURE, activeHubBundles, applyHubLevel, buildingViews, canUpgradeBuilding, featureLevel, hasFeature, nextBuildingLevel, unlockedFeatures, upgradeBuilding } from '@/meta/hub';
import { addItem, equip } from '@/meta/inventory';
import { implicitValue } from '@/meta/items';
import { generateArtifact, generateItem, itemKind } from '@/meta/loot';
import { allocate } from '@/meta/talents';
import { classXpToNext, soulXpToNext } from '@/meta/xp';
import type { Profile } from '@/save/schema';
import { HUB_BUILDING_IDS } from '@/shared/ids';
import { Rng } from '@/shared/rng';
import { makeProfile, makeRich, registerFixtures } from './fixtures';

let rng: Rng;
function err(r: { ok: boolean; error?: string }): string {
  expect(r.ok).toBe(false);
  return (r as { error: string }).error;
}
function must<T extends { ok: boolean; error?: string }>(r: T): Extract<T, { ok: true }> {
  expect(r.ok, (r as { error?: string }).error).toBe(true);
  return r as Extract<T, { ok: true }>;
}
function maxHub(p: Profile): void {
  for (const id of HUB_BUILDING_IDS) p.campaign.hubLevels[id] = 5;
}
function sword(p: Profile, rarity: 'rare' | 'epic' = 'rare'): ItemInstance {
  const item = generateItem(rng, { classId: 'vernichter', ilvl: 30, rarity, kind: 'weapon' });
  addItem(p, item);
  return item;
}

beforeAll(() => {
  registerFixtures();
  rng = new Rng(77);
});

describe('hub buildings', () => {
  it('starts with the basic buildings and exposes feature keys by level', () => {
    const p = makeProfile();
    const c = p.campaign;
    expect(c.hubLevels).toEqual({ smith: 1, alchemist: 0, artifact: 0, library: 1, training: 1, portal: 1, trophy: 0 });
    expect(hasFeature(c, FEATURE.SMITH_SALVAGE)).toBe(true);
    expect(hasFeature(c, FEATURE.SMITH_ENCHANT)).toBe(false);
    expect(hasFeature(c, FEATURE.ALCH_POTIONS)).toBe(false);
    expect(featureLevel(c, FEATURE.SMITH_UPGRADE)).toBe(3);
    expect(featureLevel(c, FEATURE.PORTAL_SPARKS, 2)).toBe(2);
    expect(unlockedFeatures(c).has('portal.story')).toBe(true);
    c.hubLevels.smith = 4;
    expect(featureLevel(c, FEATURE.SMITH_UPGRADE)).toBe(9);
    expect(weaponModSlots(c)).toBe(2);
    c.hubLevels.portal = 5;
    expect(featureLevel(c, FEATURE.PORTAL_SPARKS, 2)).toBe(4);
    expect(featureLevel(c, FEATURE.PORTAL_MODIFIERS)).toBe(3);
  });

  it('upgrades a building: checks story flag and cost, deducts resources, reports progress', () => {
    const p = makeProfile(1, 0);
    expect(nextBuildingLevel(p.campaign, 'smith')!.level).toBe(2);
    expect(err(canUpgradeBuilding(p, 'smith'))).toBe('Es fehlen: 500 Gold, 25 × Eisenschrott, 10 × Flüsterholz.');
    p.gold = 600;
    p.materials = { mat_eisenschrott: 30, mat_fw_fluesterholz: 10 };
    const r = must(upgradeBuilding(p, 'smith'));
    expect(r.level).toBe(2);
    expect(r.progress).toEqual({ p: 'hub', building: 'smith', level: 2 });
    expect(p.campaign.hubLevels.smith).toBe(2);
    expect(p.gold).toBe(100);
    expect(p.materials).toEqual({ mat_eisenschrott: 5 }); // used-up materials are removed
    makeRich(p);
    expect(err(canUpgradeBuilding(p, 'smith'))).toBe('Dafür müsst ihr in der Geschichte weiter voranschreiten.');
    p.campaign.flags.push('seal_1_restored');
    expect(must(upgradeBuilding(p, 'smith')).level).toBe(3);
    const shards = p.soulShards;
    p.campaign.flags.push('seal_3_restored', 'seal_5_restored');
    must(upgradeBuilding(p, 'smith'));
    expect(p.soulShards).toBe(shards - 60);
    must(upgradeBuilding(p, 'smith'));
    expect(err(canUpgradeBuilding(p, 'smith'))).toBe('Dieses Gebäude ist bereits vollständig ausgebaut.');
    expect(nextBuildingLevel(p.campaign, 'smith')).toBeNull();
  });

  it('applies partner upgrades without cost and never lowers a level; bundles are cumulative', () => {
    const p = makeProfile(1, 0);
    applyHubLevel(p, 'library', 3);
    expect(p.campaign.hubLevels.library).toBe(3);
    applyHubLevel(p, 'library', 2);
    expect(p.campaign.hubLevels.library).toBe(3);
    expect(p.gold).toBe(0);
    const xp = activeHubBundles(p.campaign).flatMap((b) => b.stats ?? []).filter((s) => s.stat === 'xpGain').reduce((a, s) => a + s.value, 0);
    expect(xp).toBeCloseTo(0.06);
    const views = buildingViews(p);
    expect(views.length).toBe(7);
    const lib = views.find((v) => v.def.id === 'library')!;
    expect(lib.level).toBe(3);
    expect(lib.current!.name).toBe('Archiv der Schwächen');
    expect(lib.canUpgrade).toBe(false);
    expect(lib.blocked).toBeTruthy();
  });
});

describe('recipes', () => {
  it('gates recipes by building level, feature, story flag and cost', () => {
    const p = makeProfile(10, 0);
    expect(err(canCraft(p, 'rc_smith_helm_rare'))).toBe('Benötigt Schmiede auf Stufe 2.');
    expect(err(canCraft(p, 'rc_alch_potion_regen'))).toBe('Benötigt Alchemielabor auf Stufe 1.');
    expect(err(canCraft(p, 'rc_smith_helm_uncommon'))).toBe('Es fehlen: 120 Gold, 8 × Eisenschrott.');
    expect(err(canCraft(p, 'nope'))).toBe('Unbekanntes Rezept.');
    makeRich(p);
    maxHub(p);
    expect(err(canCraft(p, 'rc_smith_legendary'))).toBe('Dieses Rezept ist noch nicht freigeschaltet.');
    p.campaign.flags.push('seal_3_restored');
    expect(canCraft(p, 'rc_smith_legendary').ok).toBe(true);
    p.activeClass = null;
    expect(err(canCraft(p, 'rc_smith_legendary'))).toBe('Wähle zuerst eine Klasse.');
    const list = recipeList(p, 'alchemist');
    expect(list.length).toBeGreaterThan(20);
    expect(list.every((e) => e.recipe.building === 'alchemist')).toBe(true);
    expect(list[0]!.recipe.requiresLevel).toBe(1);
  });

  it('crafts equipment for the active class at character level, pays the cost and reports progress', () => {
    const p = makeRich(makeProfile(25));
    maxHub(p);
    const goldBefore = p.gold;
    const r = must(craft(p, 'rc_smith_weapon_rare', rng));
    expect(r.item!.rarity).toBe('rare');
    expect(r.item!.ilvl).toBe(25);
    expect(itemKind(r.item!)).toBe('weapon');
    expect(['grossschwert', 'kriegshammer', 'doppelaxt']).toContain(DB.itemBases.get(r.item!.base).weaponFamily);
    expect(r.stored).toBe('inventory');
    expect(p.inventory).toContain(r.item);
    expect(p.gold).toBe(goldBefore - 600);
    expect(p.materials.mat_eisenschrott).toBe(999 - 12);
    expect(r.progress).toEqual({ p: 'craft', recipe: 'rc_smith_weapon_rare' });
    // specific unique
    p.campaign.flags.push('seal_6_restored', 'seal_3_restored', 'seal_4_restored');
    const u = must(craft(p, 'rc_smith_seelenschneider', rng));
    expect(u.item!.unique).toBe('uq_seelenschneider');
    // random legendary is always a unique usable by the class
    const l = must(craft(p, 'rc_smith_legendary', rng));
    expect(l.item!.unique).toBeTruthy();
    // a full inventory sends the result to the mailbox
    p.inventoryCapacity = p.inventory.length;
    const m = must(craft(p, 'rc_smith_helm_uncommon', rng));
    expect(m.stored).toBe('mailbox');
    expect(p.mailbox).toContain(m.item);
  });

  it('crafts consumables, materials and artifacts', () => {
    const p = makeRich(makeProfile(10));
    maxHub(p);
    p.campaign.flags.push('seal_4_restored', 'seal_6_restored');
    const brew = must(craft(p, 'rc_alch_elixir_macht', rng));
    expect(brew.consumable).toEqual({ id: 'elixir_macht', count: 2 });
    expect(p.consumables.elixir_macht).toBe(2);
    const refine = must(craft(p, 'rc_smith_refine_runenstaub', rng));
    expect(refine.material).toEqual({ id: 'mat_runenstaub', count: 2 });
    expect(p.materials.mat_runenstaub).toBe(1001);
    const art = must(craft(p, 'rc_art_sturmkern', rng));
    expect(art.item!.artifact).toBe('art_sturmkern');
    const random = must(craft(p, 'rc_art_random_epic', rng));
    expect(DB.artifacts.get(random.item!.artifact!).rarity).toBe('epic');
    const crown = must(craft(p, 'rc_art_leere_krone', rng));
    expect(crown.item!.artifact).toBe('art_leere_krone');
    expect(crown.item!.identified).toBe(false);
  });

  it('every registered recipe can be crafted on a maxed hub with all story flags', () => {
    const p = makeRich(makeProfile(30));
    maxHub(p);
    for (let i = 1; i <= 7; i++) p.campaign.flags.push(`seal_${i}_restored`);
    p.inventoryCapacity = 500;
    for (const r of DB.recipes.all()) {
      makeRich(p);
      expect(craft(p, r.id, rng).ok, r.id).toBe(true);
    }
  });
});

describe('smith: upgrades', () => {
  it('raises items level by level up to the smith cap with a rising cost curve', () => {
    const p = makeRich(makeProfile(30));
    const item = sword(p);
    const base = item.implicit[0]!.value;
    expect(maxUpgradeLevel(p.campaign)).toBe(3);
    const costs: number[] = [];
    for (let i = 1; i <= 3; i++) {
      costs.push(upgradeCost(item)!.gold as number);
      expect(must(upgradeItem(p, item.uid)).level).toBe(i);
    }
    expect(costs[0]!).toBeLessThan(costs[1]!);
    expect(costs[1]!).toBeLessThan(costs[2]!);
    expect(implicitValue(item, item.implicit[0]!)).toBe(Math.round(base * 1.24));
    expect(err(upgradeItem(p, item.uid))).toBe('Die Schmiede kann derzeit nur bis +3 aufwerten.');
    p.campaign.hubLevels.smith = 5;
    for (let i = 4; i <= 10; i++) expect(must(upgradeItem(p, item.uid)).level).toBe(i);
    expect(upgradeCost(item)).toBeNull();
    expect(err(upgradeItem(p, item.uid))).toBe('Der Gegenstand ist bereits maximal aufgewertet (+10).');
    expect(p.materials.mat_sonnenfunke).toBe(998); // the +10 step needs a Sonnenfunke
  });

  it('refuses without resources, without a smith and for artifacts; works on equipped items', () => {
    const p = makeProfile(30, 0);
    const item = sword(p);
    expect(err(canUpgradeItem(p, item.uid))).toMatch(/^Es fehlen: \d+ Gold, 4 × Eisenschrott\.$/);
    expect(item.upgrade).toBe(0);
    makeRich(p);
    const equipped = p.characters.vernichter!.equipment.weapon!;
    expect(must(upgradeItem(p, equipped.uid)).level).toBe(1);
    const art = generateArtifact(rng, { rarity: 'rare', ilvl: 1, id: 'art_sturmkern' });
    addItem(p, art);
    expect(err(upgradeItem(p, art.uid))).toBe('Artefakte verstärkt der Artefaktmeister, nicht der Schmied.');
    p.campaign.hubLevels.smith = 0;
    expect(err(upgradeItem(p, item.uid))).toBe('Zum Aufwerten wird die Schmiede benötigt.');
    expect(err(upgradeItem(p, 'missing'))).toBe('Der Gegenstand liegt weder im Inventar noch ist er ausgerüstet.');
    // higher rarity and item level cost more gold
    const cheap = generateItem(rng, { classId: 'vernichter', ilvl: 1, rarity: 'common', kind: 'helm' });
    const pricey = generateItem(rng, { classId: 'vernichter', ilvl: 60, rarity: 'epic', kind: 'helm' });
    expect(upgradeCost(pricey)!.gold).toBeGreaterThan((upgradeCost(cheap)!.gold as number) * 2);
  });
});

describe('smith: enchantments and weapon mods', () => {
  it('enchants fitting items once the smith offers it and replaces an old enchantment', () => {
    const p = makeRich(makeProfile(30));
    const item = sword(p);
    expect(err(enchantItem(p, item.uid, 'ench_flammenzunge'))).toBe('Die Schmiede muss für Verzauberungen weiter ausgebaut werden.');
    p.campaign.hubLevels.smith = 2;
    expect(must(enchantItem(p, item.uid, 'ench_flammenzunge')).replaced).toBeNull();
    expect(item.enchant).toBe('ench_flammenzunge');
    expect(err(enchantItem(p, item.uid, 'ench_flammenzunge'))).toBe('Der Gegenstand trägt diese Verzauberung bereits.');
    expect(err(enchantItem(p, item.uid, 'ench_federleicht'))).toBe('Diese Verzauberung passt nicht auf diesen Gegenstand.');
    expect(err(enchantItem(p, item.uid, 'ench_blutdurst'))).toBe('Benötigt die Schmiede auf Stufe 4.');
    expect(must(enchantItem(p, item.uid, 'ench_frostbiss')).replaced).toBe('ench_flammenzunge');
    expect(p.gold).toBe(1_000_000 - 600);
    const options = enchantsFor(p, item);
    expect(options.every((o) => o.def.kinds.includes('weapon'))).toBe(true);
    expect(options.find((o) => o.def.id === 'ench_blutdurst')!.available).toBe(false);
    expect(err(enchantItem(p, item.uid, 'nope'))).toBe('Unbekannte Verzauberung.');
  });

  it('applies weapon mods within the slot limit and family restrictions; removal costs gold', () => {
    const p = makeRich(makeProfile(30));
    const item = generateItem(rng, { classId: 'vernichter', ilvl: 30, rarity: 'rare', base: 'base_grossschwert_t2' });
    addItem(p, item);
    expect(err(applyWeaponMod(p, item.uid, 'wm_wetzstein'))).toBe('Die Schmiede muss für Waffenmods weiter ausgebaut werden.');
    p.campaign.hubLevels.smith = 3;
    expect(weaponModSlots(p.campaign)).toBe(1);
    expect(err(applyWeaponMod(p, item.uid, 'wm_zielfernrohr'))).toBe('Dieser Mod passt nicht an diese Waffenart.');
    expect(err(applyWeaponMod(p, item.uid, 'wm_resonanzkern'))).toBe('Benötigt die Schmiede auf Stufe 4.');
    expect(must(applyWeaponMod(p, item.uid, 'wm_wetzstein')).mods).toEqual(['wm_wetzstein']);
    expect(err(applyWeaponMod(p, item.uid, 'wm_wetzstein'))).toBe('Dieser Mod ist bereits angebracht.');
    expect(err(applyWeaponMod(p, item.uid, 'wm_blutrinne'))).toBe('Die Waffe hat nur einen Mod-Platz. Entferne zuerst den vorhandenen Mod.');
    p.campaign.hubLevels.smith = 4;
    expect(must(applyWeaponMod(p, item.uid, 'wm_blutrinne')).mods).toEqual(['wm_wetzstein', 'wm_blutrinne']);
    expect(err(applyWeaponMod(p, item.uid, 'wm_leichtbaugriff'))).toBe('Alle 2 Mod-Plätze sind belegt.');
    const gold = p.gold;
    must(removeWeaponMod(p, item.uid, 'wm_wetzstein'));
    expect(p.gold).toBe(gold - ECONOMY.weaponModRemoveGold);
    expect(item.weaponMods).toEqual(['wm_blutrinne']);
    must(removeWeaponMod(p, item.uid, 'wm_blutrinne'));
    expect(item.weaponMods).toBeUndefined();
    expect(err(removeWeaponMod(p, item.uid, 'wm_blutrinne'))).toBe('Dieser Mod ist nicht angebracht.');
    const helm = generateItem(rng, { classId: 'vernichter', ilvl: 30, rarity: 'rare', kind: 'helm' });
    addItem(p, helm);
    expect(err(applyWeaponMod(p, helm.uid, 'wm_sturmfeder'))).toBe('Waffenmods lassen sich nur an Waffen anbringen.');
    expect(weaponModsFor(p, helm)).toEqual([]);
    expect(weaponModsFor(p, item).some((m) => m.def.id === 'wm_zielfernrohr')).toBe(false);
    expect(weaponModsFor(p, item).some((m) => m.def.id === 'wm_glutkern')).toBe(true);
  });
});

describe('artifact master', () => {
  it('identifies artifacts for gold or with a scroll', () => {
    const p = makeProfile(10, 0);
    const a = generateArtifact(rng, { rarity: 'legendary', ilvl: 10, id: 'art_zeitlinse' });
    const b = generateArtifact(rng, { rarity: 'epic', ilvl: 10, id: 'art_auge_des_abgrunds' });
    const known = generateArtifact(rng, { rarity: 'rare', ilvl: 10, id: 'art_sturmkern' });
    for (const it of [a, b, known]) addItem(p, it);
    expect(err(identifyArtifact(p, a.uid))).toBe('Zum Identifizieren wird die Artefaktkammer benötigt.');
    p.campaign.hubLevels.artifact = 1;
    expect(identifyCost(a)).toEqual({ gold: 600 });
    expect(err(identifyArtifact(p, a.uid))).toBe('Es fehlen: 600 Gold.');
    p.gold = 700;
    expect(must(identifyArtifact(p, a.uid)).artifact.name).toBe('Zeitlinse');
    expect(a.identified).toBe(true);
    expect(p.gold).toBe(100);
    expect(err(identifyArtifact(p, a.uid))).toBe('Dieses Artefakt ist bereits identifiziert.');
    expect(err(identifyArtifact(p, known.uid))).toBe('Dieses Artefakt ist bereits identifiziert.');
    expect(err(identifyArtifact(p, b.uid, { useScroll: true }))).toBe('Du besitzt keine Schriftrolle der Identifikation.');
    p.consumables.scroll_identifikation = 1;
    p.campaign.hubLevels.artifact = 0; // the scroll works without the building
    must(identifyArtifact(p, b.uid, { useScroll: true }));
    expect(b.identified).toBe(true);
    expect(p.consumables.scroll_identifikation).toBeUndefined();
    expect(equip(p, 'vernichter', b.uid).ok).toBe(true);
  });

  it('upgrades artifacts up to the building cap and the artifact maximum', () => {
    const p = makeRich(makeProfile(10));
    const a = generateArtifact(rng, { rarity: 'epic', ilvl: 10, id: 'art_blutkristall' });
    const hidden = generateArtifact(rng, { rarity: 'legendary', ilvl: 10, id: 'art_zeitlinse' });
    addItem(p, a);
    addItem(p, hidden);
    const def = DB.artifacts.get('art_blutkristall');
    expect(err(upgradeArtifact(p, a.uid))).toBe('Zum Verstärken wird die Artefaktkammer benötigt.');
    p.campaign.hubLevels.artifact = 2;
    expect(maxArtifactLevel(p.campaign, def)).toBe(2);
    expect(err(upgradeArtifact(p, hidden.uid))).toBe('Das Artefakt muss zuerst identifiziert werden.');
    const c1 = artifactUpgradeCost(a)!;
    expect(c1).toEqual({ gold: 350, soulShards: 10, materials: { mat_reliktsplitter: 2 } });
    expect(must(upgradeArtifact(p, a.uid)).level).toBe(1);
    expect(must(upgradeArtifact(p, a.uid)).level).toBe(2);
    expect(err(upgradeArtifact(p, a.uid))).toBe('Die Artefaktkammer kann derzeit nur bis Stufe 2 verstärken.');
    p.campaign.hubLevels.artifact = 5;
    must(upgradeArtifact(p, a.uid));
    expect(artifactUpgradeCost(a)!.materials).toEqual({ mat_reliktsplitter: 8, mat_schattenkristall: 1 });
    must(upgradeArtifact(p, a.uid));
    must(upgradeArtifact(p, a.uid));
    expect(a.artifactLevel).toBe(5);
    expect(artifactUpgradeCost(a)).toBeNull();
    expect(err(upgradeArtifact(p, a.uid))).toBe('Dieses Artefakt hat seine höchste Stufe erreicht.');
    expect(p.soulShards).toBe(9999 - (10 + 20 + 30 + 40 + 50));
    const sw = sword(p);
    expect(err(upgradeArtifact(p, sw.uid))).toBe('Das ist kein Artefakt.');
  });

  it('reports resonances symmetrically and marks them active when both artifacts are equipped', () => {
    const p = makeProfile(10);
    const ch = p.characters.vernichter!;
    expect(resonancesOf('art_blutkristall').map((r) => r.partner.id)).toEqual(['art_hungerndes_idol']);
    expect(resonancesOf('art_hungerndes_idol').map((r) => r.partner.id)).toEqual(['art_blutkristall']); // declared on the other side
    expect(resonancesOf('art_bannstein')).toEqual([]);
    const a = generateArtifact(rng, { rarity: 'epic', ilvl: 10, id: 'art_hungerndes_idol' });
    const b = generateArtifact(rng, { rarity: 'epic', ilvl: 10, id: 'art_blutkristall' });
    addItem(p, a);
    addItem(p, b);
    must(equip(p, 'vernichter', a.uid));
    let res = equippedResonances(ch);
    expect(res).toHaveLength(1);
    expect(res[0]).toMatchObject({ active: false });
    expect([res[0]!.a.id, res[0]!.b.id]).toEqual(['art_blutkristall', 'art_hungerndes_idol']);
    must(equip(p, 'vernichter', b.uid));
    res = equippedResonances(ch);
    expect(res).toHaveLength(1);
    expect(res[0]!.active).toBe(true);
    expect(res[0]!.desc).toContain('Blutopfer');
  });
});

describe('alchemy', () => {
  it('queues elixirs within the slot limit, reserves the unit and consumes them at expedition start', () => {
    const p = makeProfile(10);
    p.consumables = { elixir_macht: 2, elixir_glueck: 1, elixir_weisheit: 1, potion_regen: 1 };
    expect(elixirSlots(p)).toBe(0);
    expect(err(queueElixir(p, 'elixir_macht'))).toBe('Elixiere benötigen ein ausgebautes Alchemielabor.');
    p.characterTalents = { p_a: 1, p_b: 1 }; // permanent unlock 'elixir_slot_+1' only counts once elixirs exist
    expect(elixirSlots(p)).toBe(0);
    p.characterTalents = {};
    p.campaign.hubLevels.alchemist = 2;
    expect(elixirSlots(p)).toBe(1);
    expect(must(queueElixir(p, 'elixir_macht')).queued).toEqual(['elixir_macht']);
    expect(p.consumables.elixir_macht).toBe(1);
    expect(err(queueElixir(p, 'elixir_macht'))).toBe('Dieses Elixier ist bereits vorbereitet.');
    expect(err(queueElixir(p, 'elixir_glueck'))).toBe('Es kann nur ein Elixier pro Expedition vorbereitet werden.');
    expect(err(queueElixir(p, 'potion_regen'))).toBe('Das ist kein Elixier.');
    p.campaign.hubLevels.alchemist = 3;
    must(queueElixir(p, 'elixir_glueck'));
    expect(p.consumables.elixir_glueck).toBeUndefined();
    expect(err(queueElixir(p, 'elixir_weisheit'))).toBe('Es können höchstens 2 Elixiere pro Expedition vorbereitet werden.');
    expect(err(queueElixir(p, 'elixir_berserker'))).toBe('Es können höchstens 2 Elixiere pro Expedition vorbereitet werden.');
    must(unqueueElixir(p, 'elixir_glueck'));
    expect(p.consumables.elixir_glueck).toBe(1);
    expect(err(queueElixir(p, 'elixir_berserker'))).toBe('Du besitzt dieses Elixier nicht.');
    expect(err(unqueueElixir(p, 'elixir_glueck'))).toBe('Dieses Elixier ist nicht vorbereitet.');
    p.characterTalents = { p_a: 1, p_b: 1 };
    expect(elixirSlots(p)).toBe(3); // ladder 2 + permanent unlock
    p.characterTalents = {};
    const used = consumeExpeditionSupplies(p, 'vernichter');
    expect(used).toEqual({ elixirs: ['elixir_macht'], potion: 'potion_heal', potionRanOut: false });
    expect(p.activeElixirs).toEqual([]);
    expect(p.consumables.elixir_macht).toBe(1); // only the queued unit is gone
  });

  it('equips potions; non-default potions use one unit per expedition and fall back when empty', () => {
    const p = makeProfile(10);
    expect(availablePotions(p).map((c) => c.id)).toEqual(['potion_heal']);
    expect(err(setPotion(p, 'vernichter', 'potion_seele'))).toBe('Du besitzt diesen Trank nicht.');
    expect(err(setPotion(p, 'vernichter', 'elixir_macht'))).toBe('Das ist kein Trank.');
    p.consumables.potion_seele = 2;
    must(setPotion(p, 'vernichter', 'potion_seele'));
    expect(consumeExpeditionSupplies(p, 'vernichter')).toEqual({ elixirs: [], potion: 'potion_seele', potionRanOut: false });
    expect(consumeExpeditionSupplies(p, 'vernichter')).toEqual({ elixirs: [], potion: 'potion_seele', potionRanOut: true });
    expect(p.characters.vernichter!.potion).toBe('potion_heal');
    expect(p.consumables.potion_seele).toBeUndefined();
    expect(consumeExpeditionSupplies(p, 'vernichter').potion).toBe('potion_heal');
  });

  it('uses scrolls through the meta scripts and only consumes them on success', () => {
    const p = makeProfile(12, 500);
    const ch = p.characters.vernichter!;
    p.consumables = { scroll_vergessen: 1, scroll_erkenntnis: 1, scroll_seelenkunde: 1, scroll_neuschmiedung: 2, scroll_identifikation: 1 };
    // respec
    expect(err(useScroll(p, 'scroll_vergessen', {}, rng))).toBe('Wähle einen Talentbaum aus.');
    expect(err(useScroll(p, 'scroll_vergessen', { treeId: 'vernichter_class' }, rng))).toBe('In diesem Baum sind keine Punkte vergeben.');
    expect(p.consumables.scroll_vergessen).toBe(1);
    must(allocate(p, 'vernichter_class', 't_root'));
    p.respecs = { vernichter_class: 3 };
    expect(must(useScroll(p, 'scroll_vergessen', { treeId: 'vernichter_class' }, rng)).message).toBe('1 Talentpunkte wurden zurückerstattet.');
    expect(ch.talents).toEqual({});
    expect(p.gold).toBe(500);
    expect(p.consumables.scroll_vergessen).toBeUndefined();
    // class xp
    const xpBefore = ch.xp;
    must(useScroll(p, 'scroll_erkenntnis', {}, rng));
    expect(ch.xp - xpBefore).toBe(Math.round(classXpToNext(12) * 0.4));
    // soul xp
    must(useScroll(p, 'scroll_seelenkunde', {}, rng));
    expect(p.soulXp).toBe(Math.round(soulXpToNext(1) * 0.3));
    // reforge keeps the affixes but changes values
    const item = generateItem(rng, { classId: 'vernichter', ilvl: 40, rarity: 'epic', kind: 'armor' });
    addItem(p, item);
    const before = JSON.parse(JSON.stringify(item.affixes)) as ItemInstance['affixes'];
    must(useScroll(p, 'scroll_neuschmiedung', { uid: item.uid }, rng));
    expect(item.affixes.map((a) => a.id)).toEqual(before.map((a) => a.id));
    expect(item.affixes.some((a, i) => a.value !== before[i]!.value)).toBe(true);
    const plain = generateItem(rng, { classId: 'vernichter', ilvl: 40, rarity: 'common', kind: 'armor' });
    addItem(p, plain);
    expect(err(useScroll(p, 'scroll_neuschmiedung', { uid: plain.uid }, rng))).toBe('Dieser Gegenstand hat keine Affixe.');
    expect(p.consumables.scroll_neuschmiedung).toBe(1);
    // identify
    const art = generateArtifact(rng, { rarity: 'legendary', ilvl: 1, id: 'art_spiegel_der_seelen' });
    addItem(p, art);
    expect(must(useScroll(p, 'scroll_identifikation', { uid: art.uid }, rng)).message).toBe('Identifiziert: Spiegel der Seelen.');
    expect(art.identified).toBe(true);
    // misuse
    expect(err(useScroll(p, 'scroll_identifikation', { uid: art.uid }, rng))).toBe('Du besitzt diese Schriftrolle nicht.');
    expect(err(useScroll(p, 'potion_heal', {}, rng))).toBe('Das ist keine Schriftrolle.');
  });
});
