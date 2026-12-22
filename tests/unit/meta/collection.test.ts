/** The collection remembers every unique item and artifact that was ever owned, on real content. */
import '@/data';
import { describe, expect, it } from 'vitest';
import type { ItemInstance } from '@/data/types';
import { DB } from '@/data/registry';
import { addItem, applyGrant, collectionId, ensureCharacter, createProfile, identifyArtifact, salvage, sanitizeProfile, syncCosmeticFlags, validateTalents, weaponTierUnlocks } from '@/meta';
import type { Profile } from '@/save/schema';

const unique = DB.uniques.all().find((u) => !u.set)!;
const piece = DB.uniques.all().find((u) => u.set)!;
const hidden = DB.artifacts.all().find((a) => a.needsIdentify)!;

let uid = 0;
const item = (over: Partial<ItemInstance>): ItemInstance => ({ uid: `t${uid++}`, base: unique.base, rarity: 'legendary', ilvl: 10, plus: 0, affixes: [], ...over }) as ItemInstance;
const profile = (): Profile => {
  const p = createProfile('Lyra', { id: 'p-c', campaignId: 'c-c', now: 1000 });
  ensureCharacter(p, 'vernichter');
  p.activeClass = 'vernichter';
  p.gold = 100000;
  return p;
};

describe('collection', () => {
  it('starts empty and ignores ordinary items', () => {
    const p = profile();
    expect(p.collection).toEqual([]);
    addItem(p, item({ rarity: 'rare' }));
    expect(p.collection).toEqual([]);
  });

  it('records uniques and set pieces once, also from grants, and keeps them after salvaging', () => {
    const p = profile();
    const it1 = item({ unique: unique.id });
    addItem(p, it1);
    addItem(p, item({ unique: unique.id }));
    applyGrant(p, { t: 'grant', gid: 1, player: 0, source: 'boss', items: [item({ unique: piece.id, set: piece.set })] } as never, 's', { localPlayer: 0, classId: 'vernichter', coop: false });
    expect(p.collection).toEqual([unique.id, piece.id]);
    expect(salvage(p, it1.uid).ok).toBe(true);
    expect(p.collection).toContain(unique.id);
  });

  it('knows an artifact only once it is identified', () => {
    const p = profile();
    p.campaign.hubLevels.artifact = 5;
    const art = item({ artifact: hidden.id, identified: false });
    expect(collectionId(art)).toBeNull();
    addItem(p, art);
    expect(p.collection).toEqual([]);
    const res = identifyArtifact(p, art.uid);
    expect(res.ok, JSON.stringify(res)).toBe(true);
    expect(p.collection).toEqual([hidden.id]);
  });

  it('fills older saves on load from stash, mailbox and every character', () => {
    const p = profile();
    const [a, b, c] = DB.uniques.all();
    p.inventory.push(item({ unique: a!.id }));
    p.mailbox = [null as never, item({ unique: b!.id })]; // a damaged entry must not make the save unreadable
    p.characters.vernichter!.equipment = { helm: item({ unique: c!.id, base: c!.base }) } as never;
    delete p.collection;
    const loaded = sanitizeProfile(JSON.parse(JSON.stringify(p)));
    expect([...(loaded.collection ?? [])].sort()).toEqual([a!.id, b!.id, c!.id].sort());
  });
});

describe('cosmetics of the legacy tree', () => {
  it('reach players who already bought the nodes when the save is loaded', () => {
    const p = profile();
    const tree = DB.talentTrees.all().find((t) => t.pool === 'permanent')!;
    for (const n of tree.nodes) p.characterTalents[n.id] = n.maxRank;
    validateTalents(p);
    for (const id of ['cos_title_scherbensammler', 'cos_aura_seelenflamme', 'cos_trail_sternenspur', 'cos_banner_ewiger_pakt']) expect(p.cosmetics.owned).toContain(id);
    expect(syncCosmeticFlags(p)).toEqual([]); // nothing twice
  });
});

describe('weapon tiers', () => {
  it('open for the three families of the class at level 20 and 40', () => {
    expect(weaponTierUnlocks('vernichter', 18, 19)).toEqual([]);
    const t2 = weaponTierUnlocks('vernichter', 19, 20);
    expect(t2.map((b) => b.minIlvl)).toEqual([20, 20, 20]);
    expect(t2.map((b) => b.weaponFamily)).toEqual([...DB.classes.get('vernichter').weapons]);
    expect(weaponTierUnlocks('vernichter', 20, 39)).toEqual([]);
    expect(weaponTierUnlocks('vernichter', 1, 60).length).toBe(6);
  });
});
