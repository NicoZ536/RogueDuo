import { beforeAll, describe, expect, it } from 'vitest';
import { DB } from '@/data/registry';
import type { ItemInstance } from '@/data/types';
import { ECONOMY } from '@/data/content/items/economy';
import { generateItem, itemKind } from '@/meta/loot';
import { buildLoadout, createCharacter, createProfile, defaultSettings, ensureCharacter, profileShapeError, sanitizeProfile, setActiveClass } from '@/meta/profile';
import {
  MAX_CLASS_LEVEL, MAX_PACT_LEVEL, MAX_SOUL_RANK, SOLO_PACT_SHARE, addClassXp, addPactXp, addSoulXp, addXp, applyGrant, applyReward, classXpToNext, grantSeen,
  levelProgress, pactXpToNext, soulXpToNext,
} from '@/meta/progression';
import type { GrantEvent } from '@/meta/progression';
import { poolPoints } from '@/meta/talents';
import type { Profile } from '@/save/schema';
import { CLASS_IDS, CLASS_WEAPONS, SAVE_VERSION } from '@/shared/ids';
import { Rng } from '@/shared/rng';
import { makeProfile, registerFixtures } from './fixtures';

function grant(gid: number, extra: Partial<GrantEvent> = {}): GrantEvent {
  return { t: 'grant', gid, player: -1, source: 'drop', ...extra };
}
function item(seed: number): ItemInstance {
  return generateItem(new Rng(seed), { classId: 'vernichter', ilvl: 10, rarity: 'rare', kind: 'helm' });
}

beforeAll(() => registerFixtures());

describe('xp curves', () => {
  it('are strictly increasing for class level, soul rank and pact level', () => {
    for (let l = 1; l < MAX_CLASS_LEVEL; l++) expect(classXpToNext(l + 1)).toBeGreaterThan(classXpToNext(l));
    for (let l = 1; l < MAX_SOUL_RANK; l++) expect(soulXpToNext(l + 1)).toBeGreaterThan(soulXpToNext(l));
    for (let l = 1; l < MAX_PACT_LEVEL; l++) expect(pactXpToNext(l + 1)).toBeGreaterThan(pactXpToNext(l));
    expect(classXpToNext(1)).toBe(137);
    expect(MAX_CLASS_LEVEL).toBe(60);
    expect(MAX_SOUL_RANK).toBe(100);
    expect(MAX_PACT_LEVEL).toBe(50);
  });

  it('levels up across several levels, keeps the remainder and grants one point per level', () => {
    const p = makeProfile(1);
    const ch = p.characters.vernichter!;
    const need = classXpToNext(1) + classXpToNext(2) + 40;
    const g = addClassXp(ch, need);
    expect(g).toEqual({ from: 1, to: 3, gained: 2 });
    expect(ch.level).toBe(3);
    expect(ch.xp).toBe(40);
    expect(poolPoints(p, 'class', 'vernichter').total).toBe(2);
    expect(addClassXp(ch, 0)).toEqual({ from: 3, to: 3, gained: 0 });
    expect(levelProgress(ch.level, ch.xp, MAX_CLASS_LEVEL, classXpToNext)).toBeCloseTo(40 / classXpToNext(3));
  });

  it('stops at the caps', () => {
    const p = makeProfile(1);
    const ch = p.characters.vernichter!;
    expect(addClassXp(ch, 1e9).to).toBe(60);
    expect(ch.xp).toBe(0);
    expect(addClassXp(ch, 500)).toEqual({ from: 60, to: 60, gained: 0 });
    expect(ch.xp).toBe(0);
    expect(addSoulXp(p, 1e12).to).toBe(100);
    expect(p.soulXp).toBe(0);
    expect(addPactXp(p.campaign, 1e12).to).toBe(50);
    expect(p.campaign.pact.xp).toBe(0);
    expect(levelProgress(60, 0, MAX_CLASS_LEVEL, classXpToNext)).toBe(1);
  });

  it('distributes xp to class, soul rank and pact (full pact share only in co-op)', () => {
    const solo = makeProfile(1);
    const r = addXp(solo, 200);
    expect(r.class).toEqual({ from: 1, to: 2, gained: 1 });
    expect(solo.soulXp).toBe(200);
    expect(solo.campaign.pact.xp).toBe(200 * SOLO_PACT_SHARE);
    const coop = makeProfile(1);
    addXp(coop, 200, { coop: true });
    expect(coop.campaign.pact.xp).toBe(200);
    // no character for the class: soul and pact still progress
    const none = makeProfile(1);
    expect(addXp(none, 200, { classId: 'paladin' }).class).toBeNull();
    expect(none.soulXp).toBe(200);
    // points follow the levels
    addXp(coop, 1e6, { coop: true });
    expect(poolPoints(coop, 'character').total).toBe(coop.soulRank - 1);
    expect(poolPoints(coop, 'coop').total).toBe(coop.campaign.pact.level - 1);
  });
});

describe('applyGrant', () => {
  it('applies items, gold, xp, shards, materials and consumables', () => {
    const p = makeProfile(1, 0);
    const it1 = item(1);
    const res = applyGrant(p, grant(1, { items: [it1], gold: 40, xp: 150, soulShards: 3, materials: { mat_eisenschrott: 2 }, consumables: { potion_regen: 1 } }), 's1', { coop: true });
    expect(res.applied).toBe(true);
    expect(p.gold).toBe(40);
    expect(p.soulShards).toBe(3);
    expect(p.materials).toEqual({ mat_eisenschrott: 2 });
    expect(p.consumables.potion_regen).toBe(1);
    expect(p.inventory.map((i) => i.uid)).toEqual([it1.uid]);
    expect(p.inventory[0]).not.toBe(it1); // stored as a copy
    expect(p.inventory[0]!.isNew).toBe(true);
    expect(p.characters.vernichter!.level).toBe(2);
    expect(res.xp?.class?.gained).toBe(1);
    expect(res.items.length).toBe(1);
  });

  it('de-duplicates by gid per session (re-sent grants after a reconnect)', () => {
    const p = makeProfile(1, 0);
    expect(applyGrant(p, grant(1, { gold: 10 }), 's1').applied).toBe(true);
    expect(applyGrant(p, grant(2, { gold: 10, items: [item(2)] }), 's1').applied).toBe(true);
    // replay of both grants
    const replay1 = applyGrant(p, grant(1, { gold: 10 }), 's1');
    const replay2 = applyGrant(p, grant(2, { gold: 10, items: [item(2)] }), 's1');
    expect(replay1).toMatchObject({ applied: false, skipped: 'duplicate' });
    expect(replay2).toMatchObject({ applied: false, skipped: 'duplicate' });
    expect(p.gold).toBe(20);
    expect(p.inventory.length).toBe(1);
    expect(p.appliedGrants).toEqual({ s1: 2 });
    expect(grantSeen(p, 's1', 2)).toBe(true);
    expect(grantSeen(p, 's1', 3)).toBe(false);
    // gids restart in a new session
    expect(applyGrant(p, grant(1, { gold: 5 }), 's2').applied).toBe(true);
    expect(p.gold).toBe(25);
    expect(applyGrant(p, grant(0, { gold: 5 }), 's3').applied).toBe(true); // gid 0 is a valid first id
    expect(applyGrant(p, grant(0, { gold: 5 }), 's3').applied).toBe(false);
    expect(p.gold).toBe(30);
  });

  it('skips grants for the other player but still remembers their gid', () => {
    const p = makeProfile(1, 0);
    const other = applyGrant(p, grant(1, { player: 1, gold: 99, items: [item(3)] }), 's1', { localPlayer: 0 });
    expect(other).toMatchObject({ applied: false, skipped: 'other_player' });
    expect(p.gold).toBe(0);
    expect(p.inventory.length).toBe(0);
    expect(p.appliedGrants.s1).toBe(1);
    expect(applyGrant(p, grant(2, { player: 0, gold: 7 }), 's1', { localPlayer: 0 }).applied).toBe(true);
    expect(applyGrant(p, grant(3, { player: -1, gold: 1 }), 's1', { localPlayer: 0 }).applied).toBe(true);
    expect(p.gold).toBe(8);
  });

  it('never loses items when the inventory is full: overflow goes to the mailbox', () => {
    const p = makeProfile(1, 0);
    p.inventoryCapacity = 1;
    const res = applyGrant(p, grant(1, { items: [item(4), item(5), item(6)] }), 's1');
    expect(res.items.length).toBe(1);
    expect(res.overflow.length).toBe(2);
    expect(p.inventory.length).toBe(1);
    expect(p.mailbox!.length).toBe(2);
  });

  it('applies the permanent shard-conversion unlock to run-end grants only', () => {
    const p = makeProfile(1, 0);
    p.characterTalents = { p_c: 3 }; // shard_conversion_+10 × 3 ranks
    applyGrant(p, grant(1, { soulShards: 25, source: 'pickup' }), 's1');
    expect(p.soulShards).toBe(25);
    const res = applyGrant(p, grant(2, { soulShards: 25, source: 'run_end' }), 's1');
    expect(res.soulShards).toBe(32); // floor(25 × 1.3)
    expect(p.soulShards).toBe(57);
  });

  it('applies embedded rewards deterministically and keeps only the most recent sessions', () => {
    const run = (): Profile => {
      const p = makeProfile(5, 0);
      applyGrant(p, grant(4, { source: 'quest', reward: { gold: 100, items: [{ rarity: 'epic', kind: 'weapon' }, { rarity: 'rare' }], flags: ['seal_1_restored'], lore: ['lore_1'] } }), 'sess');
      return p;
    };
    const a = run();
    const b = run();
    expect(a.inventory).toEqual(b.inventory); // rng derived from session id + gid
    expect(a.inventory.length).toBe(2);
    expect(a.inventory[0]!.rarity).toBe('epic');
    expect(itemKind(a.inventory[0]!)).toBe('weapon');
    expect(a.inventory[0]!.ilvl).toBe(5);
    expect(a.campaign.flags).toContain('seal_1_restored');
    expect(a.campaign.lore).toEqual(['lore_1']);
    expect(a.gold).toBe(100);
    const p = makeProfile(1, 0);
    for (let i = 0; i < 30; i++) applyGrant(p, grant(1, { gold: 1 }), 'session-' + i);
    expect(Object.keys(p.appliedGrants).length).toBe(16);
    expect(p.appliedGrants['session-29']).toBe(1);
    expect(p.appliedGrants['session-0']).toBeUndefined();
    expect(p.gold).toBe(30);
  });
});

describe('costs from event rooms', () => {
  it('never push the gold below zero and report what was really paid', () => {
    const p = makeProfile(1, 100);
    const poor = applyGrant(p, grant(1, { player: -1, gold: -600, source: 'event' }), 's1', { localPlayer: 1 });
    expect(p.gold).toBe(0);
    expect(poor.gold).toBe(-100);
    applyGrant(p, grant(2, { gold: 50 }), 's1');
    expect(p.gold).toBe(50); // no hidden debt
    const rich = makeProfile(1, 700);
    expect(applyGrant(rich, grant(1, { player: -1, gold: -600, source: 'event' }), 's1').gold).toBe(-600);
    expect(rich.gold).toBe(100);
  });
});

describe('applyReward', () => {
  it('grants every reward field and reports only what was new', () => {
    const p = makeProfile(10, 0);
    ensureCharacter(p, 'arkanistin');
    p.campaign.flags.push('known');
    p.cosmetics.owned.push('aura_a');
    const res = applyReward(
      p,
      {
        gold: 300, xp: 50, soulShards: 12, materials: { mat_runenstaub: 4 }, consumables: { elixir_macht: 2 },
        items: [{ rarity: 'legendary', unique: 'uq_seelenschneider' }, { rarity: 'rare', kind: 'ring' }, { rarity: 'epic', artifact: 'art_blutkristall' }, { rarity: 'uncommon', kind: 'artifact' }],
        talentPoints: 2, characterPoints: 1, coopPoints: 1, flags: ['known', 'fresh'], cosmetics: ['aura_a', 'aura_b'], lore: ['lore_9'],
      },
      new Rng(5),
    );
    expect(p.gold).toBe(300);
    expect(p.soulShards).toBe(12);
    expect(p.materials.mat_runenstaub).toBe(4);
    expect(p.consumables.elixir_macht).toBe(2);
    expect(res.items.map((i) => i.unique ?? i.artifact ?? itemKind(i))).toEqual(['uq_seelenschneider', 'ring', 'art_blutkristall', expect.any(String)]);
    expect(itemKind(res.items[3]!)).toBe('artifact');
    expect(DB.artifacts.get(res.items[3]!.artifact!).rarity).toBe('uncommon');
    expect(res.items.every((i) => i.ilvl === 10)).toBe(true);
    // class points go to every character and to characters created later
    expect(p.characters.vernichter!.bonusTalentPoints).toBe(2);
    expect(p.characters.arkanistin!.bonusTalentPoints).toBe(2);
    expect(ensureCharacter(p, 'paladin').bonusTalentPoints).toBe(2);
    expect(p.bonusCharacterPoints).toBe(1);
    expect(p.campaign.pact.bonusPoints).toBe(1);
    expect(res.flags).toEqual(['fresh']);
    expect(res.cosmetics).toEqual(['aura_b']);
    expect(res.lore).toEqual(['lore_9']);
    expect(p.cosmetics.owned).toEqual(['aura_a', 'aura_b']);
    expect(res.xp?.amount).toBe(50);
  });
});

describe('profile and characters', () => {
  it('creates a complete profile with sensible defaults', () => {
    const p = createProfile('  Mira  ', { id: 'pid', campaignId: 'cid', now: 123 });
    expect(p).toMatchObject({ version: SAVE_VERSION, id: 'pid', name: 'Mira', createdAt: 123, updatedAt: 123, soulRank: 1, gold: ECONOMY.starterGold, activeClass: null, inventoryCapacity: 80 });
    expect(p.campaign.id).toBe('cid');
    expect(p.settings).toEqual(defaultSettings('Mira'));
    expect(p.settings.gameplay.language).toBe('de');
    expect(p.mailbox).toEqual([]);
    expect(createProfile('').name).toBe('Wanderer');
    expect(createProfile('Mira').id).toBe(createProfile('Mira').id); // deterministic default id
    expect(profileShapeError(p)).toBeNull();
  });

  it('creates characters with starter gear for every class: common weapon of the first family plus basic armour', () => {
    for (const classId of CLASS_IDS) {
      const ch = createCharacter(classId);
      const weapon = ch.equipment.weapon!;
      const base = DB.itemBases.get(weapon.base);
      expect(base.weaponFamily, classId).toBe(CLASS_WEAPONS[classId][0]);
      expect(base.minIlvl).toBe(1);
      expect(weapon.rarity).toBe('common');
      expect(weapon.affixes).toEqual([]);
      expect(weapon.isNew).toBe(false);
      expect(ch.equipment.armor && itemKind(ch.equipment.armor)).toBe('armor');
      expect(ch.equipment.boots && itemKind(ch.equipment.boots)).toBe('boots');
      expect(ch.level).toBe(1);
      expect(ch.potion).toBe('potion_heal');
      expect(ch.soulAct).toBe('sa_default');
      expect(ch.ultimate).toBeNull();
      expect(createCharacter(classId)).toEqual(ch); // deterministic
    }
    expect(createCharacter('vernichter').skills).toEqual(['vn_a', 'vn_b', 'vn_c']); // from the ClassDef
    expect(createCharacter('paladin').skills).toEqual(['', '', '']); // class content not registered in this test
  });

  it('builds the loadout the simulation needs', () => {
    const p = makeProfile(7);
    p.soulRank = 3;
    p.settings.gameplay.playerName = 'Mira';
    const ch = p.characters.vernichter!;
    ch.talents = { t_root: 2 };
    p.characterTalents = { c_a: 1 };
    p.activeElixirs = ['elixir_macht'];
    p.cosmetics.equipped = { title: 'title_x' };
    const l = buildLoadout(p, 'vernichter');
    expect(l).toMatchObject({ name: 'Mira', classId: 'vernichter', level: 7, soulRank: 3, talents: { t_root: 2, c_a: 1 }, skills: ['vn_a', 'vn_b', 'vn_c'], ultimate: null, soulAct: 'sa_default', potion: 'potion_heal', elixirs: ['elixir_macht'], cosmetics: { title: 'title_x' } });
    expect(l.items.map((i) => itemKind(i)).sort()).toEqual(['armor', 'boots', 'weapon']);
    // copies: mutating the loadout does not touch the profile
    l.talents.t_root = 9;
    l.elixirs.push('x');
    expect(ch.talents.t_root).toBe(2);
    expect(p.activeElixirs).toEqual(['elixir_macht']);
    // a potion that is out of stock falls back to the default
    ch.potion = 'potion_seele';
    expect(buildLoadout(p, 'vernichter').potion).toBe('potion_heal');
    p.consumables.potion_seele = 1;
    expect(buildLoadout(p, 'vernichter').potion).toBe('potion_seele');
    // no character yet: a fresh one is used without modifying the profile
    expect(buildLoadout(p, 'schatten').level).toBe(1);
    expect(p.characters.schatten).toBeUndefined();
    expect(setActiveClass(p, 'schatten').classId).toBe('schatten');
    expect(p.activeClass).toBe('schatten');
    expect(p.settings.gameplay.lastClass).toBe('schatten');
  });

  it('repairs incomplete profiles without removing data', () => {
    const p = makeProfile(9, 555);
    p.inventory.push(item(9));
    const raw = JSON.parse(JSON.stringify(p)) as Record<string, any>;
    delete raw.mailbox;
    delete raw.settings.audio;
    delete raw.settings.controls.haptics;
    delete raw.campaign.pact;
    delete raw.campaign.trophies;
    delete raw.characters.vernichter.builds;
    delete raw.characters.vernichter.stats.deaths;
    raw.gold = 'viel';
    raw.soulRank = -4;
    raw.inventoryCapacity = null;
    raw.materials = { mat_eisenschrott: 7 };
    raw.inventory.push(null, { broken: true });
    const fixed = sanitizeProfile(raw as unknown as Profile);
    expect(fixed.mailbox).toEqual([]);
    expect(fixed.settings.audio).toEqual(defaultSettings('x').audio);
    expect(fixed.settings.controls.haptics).toBe(true);
    expect(fixed.campaign.pact).toEqual({ level: 1, xp: 0, talents: {}, bonusPoints: 0, rev: 0 });
    expect(fixed.campaign.trophies).toEqual([]);
    expect(fixed.characters.vernichter!.builds).toEqual([]);
    expect(fixed.characters.vernichter!.stats.deaths).toBe(0);
    expect(fixed.characters.vernichter!.level).toBe(9); // existing data untouched
    expect(Object.keys(fixed.characters.vernichter!.equipment).sort()).toEqual(['armor', 'boots', 'weapon']);
    expect(fixed.gold).toBe(ECONOMY.starterGold); // wrong type -> default of a fresh profile
    expect(fixed.soulRank).toBe(1);
    expect(fixed.inventoryCapacity).toBe(80);
    expect(fixed.materials).toEqual({ mat_eisenschrott: 7 });
    expect(fixed.inventory.length).toBe(1);
    expect(fixed.id).toBe('profile-a');
    expect(profileShapeError({})).toBe('Dem Profil fehlt die Kennung.');
    expect(profileShapeError(null)).toBe('Die Daten enthalten kein Profil.');
    expect(profileShapeError({ id: 'x', version: 1, inventory: 5 })).toBe('Das Inventar des Profils ist beschädigt.');
  });
});
