import { beforeAll, describe, expect, it } from 'vitest';
import type { ItemInstance } from '@/data/types';
import {
  addItem, addItems, canEquip, claimMailbox, compareItems, compareWithEquipped, equip, equippedItems, equippedSetCounts, filterItems, findItem, inventorySpace,
  markSeen, salvage, salvageMany, salvagePreview, sellItem, setLocked, slotsForKind, sortInventory, sortItems, swapSlots, unequip,
} from '@/meta/inventory';
import { generateArtifact, generateItem, itemKind, itemName } from '@/meta/loot';
import type { Profile } from '@/save/schema';
import type { ItemKind, Rarity } from '@/shared/ids';
import { Rng } from '@/shared/rng';
import { makeProfile, registerFixtures } from './fixtures';

let rng: Rng;
function gear(kind: ItemKind, rarity: Rarity = 'rare', ilvl = 20, classId: 'vernichter' | 'arkanistin' = 'vernichter'): ItemInstance {
  return generateItem(rng, { classId, ilvl, rarity, kind });
}
function give(p: Profile, item: ItemInstance): ItemInstance {
  expect(addItem(p, item)).toBe('inventory');
  return item;
}
function err(r: { ok: boolean; error?: string }): string {
  expect(r.ok).toBe(false);
  return (r as { error: string }).error;
}

beforeAll(() => {
  registerFixtures();
  rng = new Rng(2024);
});

describe('capacity and mailbox', () => {
  it('sends overflow to the mailbox instead of losing items and lets the player claim it later', () => {
    const p = makeProfile();
    p.inventoryCapacity = 3;
    const items = [gear('helm'), gear('boots'), gear('ring'), gear('amulet'), gear('armor')];
    const res = addItems(p, items);
    expect(res.stored.length).toBe(3);
    expect(res.overflow.length).toBe(2);
    expect(p.inventory.length).toBe(3);
    expect(p.mailbox!.map((i) => i.uid)).toEqual([items[3]!.uid, items[4]!.uid]);
    expect(inventorySpace(p)).toBe(0);
    expect(claimMailbox(p)).toBe(0);
    expect(findItem(p, items[4]!.uid)?.where).toBe('mailbox');
    p.inventory.pop();
    expect(claimMailbox(p)).toBe(1);
    expect(p.inventory[2]!.uid).toBe(items[3]!.uid);
    p.inventoryCapacity = 10;
    expect(claimMailbox(p)).toBe(1);
    expect(p.mailbox).toEqual([]);
    expect(p.inventory.length + (p.mailbox?.length ?? 0)).toBe(4);
  });

  it('grows with permanent inventory unlocks', () => {
    const p = makeProfile();
    p.inventoryCapacity = 1;
    give(p, gear('helm'));
    expect(inventorySpace(p)).toBe(0);
    p.characterTalents = { p_a: 2 }; // 2 × 'inventory_capacity_+20'
    expect(inventorySpace(p)).toBe(40);
    expect(addItem(p, gear('boots'))).toBe('inventory');
    p.mailbox = [gear('ring')];
    expect(claimMailbox(p)).toBe(1);
  });

  it('keeps uids unique inside a profile', () => {
    const p = makeProfile();
    const a = give(p, gear('helm'));
    const twin: ItemInstance = JSON.parse(JSON.stringify(a));
    addItem(p, twin);
    expect(twin.uid).toBe(a.uid + '-2');
    const third: ItemInstance = JSON.parse(JSON.stringify(a));
    addItem(p, third);
    expect(third.uid).toBe(a.uid + '-3');
  });
});

describe('equip / unequip', () => {
  it('equips into the matching slot and returns the replaced item to the same inventory position', () => {
    const p = makeProfile();
    const ch = p.characters.vernichter!;
    const starterHelm = ch.equipment.helm;
    expect(starterHelm).toBeUndefined();
    const starterArmor = ch.equipment.armor!;
    const filler = give(p, gear('gloves'));
    const armor = give(p, gear('armor', 'epic'));
    const r = equip(p, 'vernichter', armor.uid);
    expect(r).toEqual({ ok: true, slot: 'armor', replaced: starterArmor });
    expect(ch.equipment.armor).toBe(armor);
    expect(armor.isNew).toBe(false);
    expect(p.inventory.map((i) => i.uid)).toEqual([filler.uid, starterArmor.uid]);
    expect(err(equip(p, 'vernichter', 'missing'))).toBe('Der Gegenstand liegt nicht im Inventar.');
    expect(err(equip(p, 'vernichter', filler.uid, 'helm'))).toBe('Dieser Gegenstand passt nicht in den Platz „Helm“.');
  });

  it('enforces class restrictions for weapon families and class uniques', () => {
    const p = makeProfile();
    const staff = give(p, gear('weapon', 'rare', 20, 'arkanistin'));
    expect(err(canEquip(p, 'vernichter', staff))).toBe('Vernichter kann diese Waffenart nicht führen.');
    expect(err(equip(p, 'vernichter', staff.uid))).toBe('Vernichter kann diese Waffenart nicht führen.');
    const robe = give(p, generateItem(rng, { classId: 'arkanistin', ilvl: 30, rarity: 'legendary', unique: 'uq_sternenweberin_ruestung' }));
    expect(err(equip(p, 'vernichter', robe.uid))).toBe('Vernichter kann diesen Gegenstand nicht tragen.');
    expect(err(canEquip(p, 'paladin', staff))).toBe('Für diese Klasse gibt es noch keinen Charakter.');
    const sword = give(p, gear('weapon'));
    expect(equip(p, 'vernichter', sword.uid).ok).toBe(true);
    expect(p.inventory.length).toBe(3); // staff, robe + the starter weapon that came back
  });

  it('fills both ring slots, then replaces ring1 unless a slot is given; swaps slots', () => {
    const p = makeProfile();
    const ch = p.characters.vernichter!;
    const [r1, r2, r3, r4] = [gear('ring'), gear('ring'), gear('ring'), gear('ring')].map((r) => give(p, r)) as [ItemInstance, ItemInstance, ItemInstance, ItemInstance];
    expect(equip(p, 'vernichter', r1.uid)).toMatchObject({ ok: true, slot: 'ring1', replaced: null });
    expect(equip(p, 'vernichter', r2.uid)).toMatchObject({ ok: true, slot: 'ring2', replaced: null });
    expect(equip(p, 'vernichter', r3.uid)).toMatchObject({ ok: true, slot: 'ring1', replaced: r1 });
    expect(equip(p, 'vernichter', r4.uid, 'ring2')).toMatchObject({ ok: true, slot: 'ring2', replaced: r2 });
    expect(ch.equipment.ring1).toBe(r3);
    expect(ch.equipment.ring2).toBe(r4);
    expect(swapSlots(p, 'vernichter', 'ring1', 'ring2').ok).toBe(true);
    expect(ch.equipment.ring1).toBe(r4);
    expect(ch.equipment.ring2).toBe(r3);
    expect(err(swapSlots(p, 'vernichter', 'ring1', 'helm'))).toBe('Diese Plätze lassen sich nicht tauschen.');
    expect(slotsForKind('artifact')).toEqual(['artifact1', 'artifact2']);
    // swapping with an empty slot moves the item
    expect(unequip(p, 'vernichter', 'ring1').ok).toBe(true);
    expect(swapSlots(p, 'vernichter', 'ring1', 'ring2').ok).toBe(true);
    expect(ch.equipment.ring1).toBe(r3);
    expect(ch.equipment.ring2).toBeUndefined();
  });

  it('handles artifacts: two slots, no duplicates, unidentified ones cannot be equipped', () => {
    const p = makeProfile();
    const ch = p.characters.vernichter!;
    const a1 = give(p, generateArtifact(rng, { rarity: 'rare', ilvl: 10, id: 'art_sturmkern' }));
    const a2 = give(p, generateArtifact(rng, { rarity: 'rare', ilvl: 10, id: 'art_sturmkern' }));
    const a3 = give(p, generateArtifact(rng, { rarity: 'rare', ilvl: 10, id: 'art_donnerhorn' }));
    const unknown = give(p, generateArtifact(rng, { rarity: 'legendary', ilvl: 10, id: 'art_zeitlinse' }));
    expect(unknown.identified).toBe(false);
    expect(err(equip(p, 'vernichter', unknown.uid))).toBe('Das Artefakt muss zuerst identifiziert werden.');
    expect(equip(p, 'vernichter', a1.uid)).toMatchObject({ ok: true, slot: 'artifact1' });
    expect(err(equip(p, 'vernichter', a2.uid))).toBe('Dasselbe Artefakt kann nicht zweimal getragen werden.');
    expect(equip(p, 'vernichter', a3.uid)).toMatchObject({ ok: true, slot: 'artifact2' });
    // replacing the same artifact in its own slot is fine
    expect(equip(p, 'vernichter', a2.uid, 'artifact1')).toMatchObject({ ok: true, replaced: a1 });
    expect(equippedItems(ch).filter((i) => i.artifact).length).toBe(2);
  });

  it('refuses a second copy of the same unique ring and counts set pieces', () => {
    const p = makeProfile();
    const ch = p.characters.vernichter!;
    const u1 = give(p, generateItem(rng, { classId: 'vernichter', ilvl: 30, rarity: 'legendary', unique: 'uq_insignien_ring_nacht' }));
    const u2 = give(p, generateItem(rng, { classId: 'vernichter', ilvl: 30, rarity: 'legendary', unique: 'uq_insignien_ring_nacht' }));
    const u3 = give(p, generateItem(rng, { classId: 'vernichter', ilvl: 30, rarity: 'legendary', unique: 'uq_insignien_ring_daemmerung' }));
    const am = give(p, generateItem(rng, { classId: 'vernichter', ilvl: 30, rarity: 'legendary', unique: 'uq_insignien_amulett' }));
    expect(equip(p, 'vernichter', u1.uid).ok).toBe(true);
    expect(err(equip(p, 'vernichter', u2.uid))).toBe('Dieser einzigartige Gegenstand kann nur einmal getragen werden.');
    expect(equip(p, 'vernichter', u3.uid).ok).toBe(true);
    expect(equip(p, 'vernichter', am.uid).ok).toBe(true);
    expect(equippedSetCounts(ch)).toEqual({ set_insignien_der_finsternis: 3 });
  });

  it('unequips only when there is space', () => {
    const p = makeProfile();
    p.inventoryCapacity = 1;
    give(p, gear('helm'));
    expect(err(unequip(p, 'vernichter', 'weapon'))).toBe('Das Inventar ist voll.');
    expect(err(unequip(p, 'vernichter', 'amulet'))).toBe('In diesem Platz ist nichts ausgerüstet.');
    p.inventoryCapacity = 2;
    const weapon = p.characters.vernichter!.equipment.weapon!;
    expect(unequip(p, 'vernichter', 'weapon')).toEqual({ ok: true, item: weapon });
    expect(p.characters.vernichter!.equipment.weapon).toBeUndefined();
    expect(p.inventory[1]).toBe(weapon);
  });
});

describe('lock, seen, sort, filter', () => {
  it('locks items and protects them from salvage and sale', () => {
    const p = makeProfile();
    const item = give(p, gear('helm'));
    expect(setLocked(p, item.uid, true).ok).toBe(true);
    expect(err(salvage(p, item.uid))).toBe('Der Gegenstand ist gesperrt.');
    expect(err(sellItem(p, item.uid))).toBe('Der Gegenstand ist gesperrt.');
    expect(setLocked(p, item.uid, false).ok).toBe(true);
    expect(item.locked).toBeUndefined();
    expect(err(setLocked(p, 'nope', true))).toBe('Gegenstand nicht gefunden.');
  });

  it('marks items as seen', () => {
    const p = makeProfile();
    const a = give(p, gear('helm'));
    const b = give(p, gear('boots'));
    expect(a.isNew && b.isNew).toBe(true);
    markSeen(p, a.uid);
    expect([a.isNew, b.isNew]).toEqual([false, true]);
    markSeen(p);
    expect(b.isNew).toBe(false);
  });

  it('sorts by rarity, item level, kind, new and power deterministically', () => {
    const items = [gear('ring', 'common', 5), gear('weapon', 'epic', 10), gear('helm', 'rare', 40), gear('armor', 'uncommon', 25), gear('amulet', 'legendary', 15)];
    items[0]!.isNew = false;
    items[1]!.isNew = false;
    expect(sortItems(items, 'rarity').map((i) => i.rarity)).toEqual(['legendary', 'epic', 'rare', 'uncommon', 'common']);
    expect(sortItems(items, 'ilvl').map((i) => i.ilvl)).toEqual([40, 25, 15, 10, 5]);
    expect(sortItems(items, 'kind').map((i) => itemKind(i))).toEqual(['weapon', 'helm', 'armor', 'amulet', 'ring']);
    const byNew = sortItems(items, 'new');
    expect(byNew.slice(0, 3).every((i) => i.isNew)).toBe(true);
    expect(byNew.slice(3).every((i) => !i.isNew)).toBe(true);
    const byPower = sortItems(items, 'power');
    expect(byPower[0]!.ilvl).toBe(40);
    expect(sortItems(items.slice().reverse(), 'rarity')).toEqual(sortItems(items, 'rarity')); // input order does not matter
    expect(items[0]!.rarity).toBe('common'); // input untouched
    const p = makeProfile();
    for (const it of items) give(p, it);
    sortInventory(p, 'rarity');
    expect(p.inventory[0]!.rarity).toBe('legendary');
  });

  it('filters by kind, rarity, class usability, flags and text', () => {
    const sword = gear('weapon', 'rare');
    const staff = gear('weapon', 'epic', 20, 'arkanistin');
    const helm = gear('helm', 'common');
    const setPiece = generateItem(rng, { classId: 'vernichter', ilvl: 20, rarity: 'legendary', unique: 'uq_blutschwur_helm' });
    const art = generateArtifact(rng, { rarity: 'rare', ilvl: 5, id: 'art_sturmkern' });
    helm.isNew = false;
    helm.locked = true;
    const all = [sword, staff, helm, setPiece, art];
    expect(filterItems(all, { kinds: ['weapon'] })).toEqual([sword, staff]);
    expect(filterItems(all, { kinds: ['artifact'] })).toEqual([art]);
    expect(filterItems(all, { minRarity: 'epic' })).toEqual([staff, setPiece]);
    expect(filterItems(all, { rarities: ['common', 'legendary'] })).toEqual([helm, setPiece]);
    expect(filterItems(all, { usableBy: 'vernichter' })).toEqual([sword, helm, setPiece, art]);
    expect(filterItems(all, { usableBy: 'arkanistin' })).toEqual([staff, helm, art]);
    expect(filterItems(all, { onlyNew: true })).toEqual([sword, staff, setPiece, art]);
    expect(filterItems(all, { locked: true })).toEqual([helm]);
    expect(filterItems(all, { onlySet: true })).toEqual([setPiece]);
    expect(filterItems(all, { onlyUnique: true })).toEqual([setPiece]);
    expect(filterItems(all, { text: 'STURMKERN' })).toEqual([art]);
    expect(filterItems(all, { text: itemName(sword).slice(2, 8) })).toContain(sword);
    expect(filterItems(all, {})).toEqual(all);
  });
});

describe('compare', () => {
  const base = (over: Partial<ItemInstance>): ItemInstance => ({ uid: 'a', base: 'base_grossschwert_t1', rarity: 'rare', ilvl: 20, upgrade: 0, implicit: [], affixes: [], ...over });

  it('lists stat differences with German text and a better / worse marker', () => {
    const a = base({
      implicit: [{ stat: 'weaponDamage', op: 'add', value: 50 }],
      affixes: [{ id: 'afx_praezis', stat: 'critChance', op: 'add', value: 0.05 }, { id: 'afx_eisern', stat: 'damageTaken', op: 'more', value: -0.03 }],
    });
    const b = base({
      uid: 'b',
      implicit: [{ stat: 'weaponDamage', op: 'add', value: 40 }],
      affixes: [{ id: 'afx_praezis', stat: 'critChance', op: 'add', value: 0.05 }, { id: 'afx_flink', stat: 'attackSpeed', op: 'add', value: 0.08 }],
    });
    const c = compareItems(a, b);
    const line = (stat: string) => c.lines.find((l) => l.stat === stat);
    expect(line('weaponDamage')).toMatchObject({ a: 50, b: 40, delta: 10, text: '+10 Waffenschaden', better: true });
    expect(line('critChance')).toBeUndefined(); // equal values are omitted
    expect(line('attackSpeed')).toMatchObject({ delta: -0.08, text: '−8 % Angriffstempo', better: false });
    expect(line('damageTaken')).toMatchObject({ delta: -0.03, better: true, text: '−3 % erlittener Schaden' });
    expect(c.lines[0]!.better).toBe(true); // improvements first
    expect(c.lines[c.lines.length - 1]!.better).toBe(false);
  });

  it('accounts for upgrades, enchants, weapon mods, powers and sets', () => {
    const plain = base({ implicit: [{ stat: 'weaponDamage', op: 'add', value: 50 }] });
    const upgraded = base({ uid: 'u', implicit: [{ stat: 'weaponDamage', op: 'add', value: 50 }], upgrade: 5, enchant: 'ench_blutdurst', weaponMods: ['wm_wetzstein'] });
    const c = compareItems(upgraded, plain);
    expect(c.lines.find((l) => l.stat === 'weaponDamage')!.delta).toBe(20); // 50 × 0.08 × 5
    expect(c.lines.find((l) => l.stat === 'lifesteal')!.text).toBe('+2 % Lebensraub');
    expect(c.lines.find((l) => l.stat === 'critChance')!.delta).toBe(0.04);
    expect(c.gains).toEqual(['Verzauberung: Blutdurst', 'Waffenmod: Wetzstein']);
    expect(c.losses).toEqual([]);
    expect(c.powerDelta).toBeGreaterThan(0);
    const unique = generateItem(rng, { classId: 'vernichter', ilvl: 20, rarity: 'legendary', unique: 'uq_seelenschneider' });
    const back = compareItems(plain, unique);
    expect(back.losses).toContain('Kraft: Seelenschnitt');
    expect(back.lines.find((l) => l.stat === 'dmg_soul')!.better).toBe(false);
  });

  it('compares against the equipped item(s) or an empty slot', () => {
    const p = makeProfile();
    const sword = gear('weapon', 'epic', 30);
    const vsEquipped = compareWithEquipped(p, 'vernichter', sword);
    expect(vsEquipped.length).toBe(1);
    expect(vsEquipped[0]!.slot).toBe('weapon');
    expect(vsEquipped[0]!.equipped).toBe(p.characters.vernichter!.equipment.weapon);
    expect(vsEquipped[0]!.comparison.lines.find((l) => l.stat === 'weaponDamage')!.better).toBe(true);
    const ring = gear('ring');
    const vsEmpty = compareWithEquipped(p, 'vernichter', ring);
    expect(vsEmpty.map((e) => e.slot)).toEqual(['ring1', 'ring2']);
    expect(vsEmpty[0]!.equipped).toBeNull();
    expect(vsEmpty[0]!.comparison.lines.every((l) => l.b === 0)).toBe(true);
    expect(vsEmpty[0]!.comparison.lines.length).toBeGreaterThan(0);
  });
});

describe('salvage and sell', () => {
  it('turns items into materials by rarity and item level; equipped items must be unequipped first', () => {
    const p = makeProfile();
    const common = give(p, gear('helm', 'common', 1));
    const epic = give(p, gear('helm', 'epic', 60));
    const preview = salvagePreview(p, epic);
    expect(salvage(p, common.uid)).toEqual({ ok: true, materials: { mat_eisenschrott: 2 } });
    expect(salvage(p, epic.uid)).toEqual({ ok: true, materials: preview });
    expect(preview.mat_seelenessenz).toBeGreaterThan(4);
    expect(preview.mat_schattenkristall).toBe(1);
    expect(p.materials).toEqual({ mat_eisenschrott: 2, ...preview });
    expect(p.inventory.length).toBe(0);
    const equippedUid = p.characters.vernichter!.equipment.weapon!.uid;
    expect(err(salvage(p, equippedUid))).toBe('Der Gegenstand liegt nicht im Inventar.');
  });

  it('applies the smith salvage bonus and needs a smith at all', () => {
    const p = makeProfile();
    const item = gear('armor', 'rare', 40);
    const normal = salvagePreview(p, item);
    p.campaign.hubLevels.smith = 4;
    const boosted = salvagePreview(p, item);
    expect(boosted.mat_runenstaub).toBeGreaterThan(normal.mat_runenstaub as number);
    p.campaign.hubLevels.smith = 0;
    give(p, item);
    expect(err(salvage(p, item.uid))).toBe('Zum Zerlegen wird die Schmiede benötigt.');
  });

  it('salvages many at once, skipping locked items, and sells for gold', () => {
    const p = makeProfile(1, 0);
    const a = give(p, gear('helm', 'common', 1));
    const b = give(p, gear('boots', 'common', 1));
    const c = give(p, gear('gloves', 'uncommon', 1));
    c.locked = true;
    const res = salvageMany(p, [a.uid, b.uid, c.uid, 'missing']);
    expect(res.salvaged).toBe(2);
    expect(res.skipped).toEqual([c.uid, 'missing']);
    expect(res.materials).toEqual({ mat_eisenschrott: 4 });
    c.locked = false;
    const sold = sellItem(p, c.uid);
    expect(sold.ok && sold.gold).toBeGreaterThan(0);
    expect(p.gold).toBe(sold.ok ? sold.gold : -1);
    expect(p.inventory).toEqual([]);
  });
});
