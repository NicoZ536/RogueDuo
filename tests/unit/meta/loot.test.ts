import { beforeAll, describe, expect, it } from 'vitest';
import { DB } from '@/data/registry';
import type { ItemInstance } from '@/data/types';
import { AFFIX_COUNT, affixPool, createLootService, generateItem, itemKind, itemName, itemPower, itemStatsLines, rollRarity, salvageYield, sellValue, shiftRarityWeights, uniqueCandidates } from '@/meta/loot';
import { ECONOMY } from '@/data/content/items/economy';
import { declinePrefix } from '@/meta/items';
import type { LootRollOptions } from '@/sim/api';
import { CLASS_IDS, CLASS_WEAPONS, RARITIES } from '@/shared/ids';
import type { ClassId, Rarity } from '@/shared/ids';
import { Rng } from '@/shared/rng';
import { registerFixtures } from './fixtures';

const WEIGHTS: Partial<Record<Rarity, number>> = { common: 60, uncommon: 30, rare: 9, epic: 1, legendary: 0.1 };
const ALL_WEIGHTS: Partial<Record<Rarity, number>> = { common: 40, uncommon: 30, rare: 15, epic: 8, legendary: 5, mythic: 2 };

function opts(classId: ClassId, extra: Partial<LootRollOptions> = {}): LootRollOptions {
  return { classId, ilvl: 30, rarityWeights: WEIGHTS, magicFind: 0, lootQuality: 1, difficulty: 0, ngPlus: false, ...extra };
}

function rollMany(n: number, seed: number, make: (i: number) => LootRollOptions): ItemInstance[] {
  const loot = createLootService();
  const rng = new Rng(seed);
  const out: ItemInstance[] = [];
  for (let i = 0; i < n; i++) out.push(loot.rollItem(rng, make(i)));
  return out;
}

function share(items: ItemInstance[], rarity: Rarity): number {
  return items.filter((i) => i.rarity === rarity).length / items.length;
}

beforeAll(() => registerFixtures());

describe('rarity selection', () => {
  it('follows the weights without bonuses (20 000 rolls)', () => {
    const items = rollMany(20000, 11, (i) => opts(CLASS_IDS[i % 6] as ClassId));
    const total = 60 + 30 + 9 + 1 + 0.1;
    expect(share(items, 'common')).toBeCloseTo(60 / total, 1);
    expect(share(items, 'uncommon')).toBeCloseTo(30 / total, 1);
    expect(Math.abs(share(items, 'rare') - 9 / total)).toBeLessThan(0.012);
    expect(share(items, 'mythic')).toBe(0);
  });

  it('shifts towards higher rarities with magicFind and lootQuality (20 000 rolls each)', () => {
    const base = rollMany(20000, 5, (i) => opts(CLASS_IDS[i % 6] as ClassId));
    const mf = rollMany(20000, 5, (i) => opts(CLASS_IDS[i % 6] as ClassId, { magicFind: 1 }));
    const lq = rollMany(20000, 5, (i) => opts(CLASS_IDS[i % 6] as ClassId, { lootQuality: 2 }));
    for (const shifted of [mf, lq]) {
      expect(share(shifted, 'common')).toBeLessThan(share(base, 'common') - 0.08);
      expect(share(shifted, 'rare')).toBeGreaterThan(share(base, 'rare') * 1.5);
      expect(share(shifted, 'epic')).toBeGreaterThan(share(base, 'epic') * 1.5);
    }
    // negative quality makes good loot rarer, never impossible
    const low = shiftRarityWeights(WEIGHTS, 0, 0.5);
    expect(low.common).toBeGreaterThan(60);
    expect(low.rare).toBeLessThan(9);
    expect(low.rare).toBeGreaterThan(0);
    // lootQuality 0 is treated as neutral (1)
    expect(shiftRarityWeights(WEIGHTS, 0, 0)).toEqual(shiftRarityWeights(WEIGHTS, 0, 1));
  });

  it('honours minRarity and falls back to it when no weight is left', () => {
    const items = rollMany(3000, 3, () => opts('paladin', { minRarity: 'rare' }));
    expect(items.every((i) => RARITIES.indexOf(i.rarity) >= RARITIES.indexOf('rare'))).toBe(true);
    expect(rollRarity(new Rng(1), { common: 1 }, 0, 1, 'epic')).toBe('epic');
  });
});

describe('item generation', () => {
  it('only rolls class-valid bases; weapons come from the three families of the class', () => {
    const items = rollMany(20000, 21, (i) => opts(CLASS_IDS[i % 6] as ClassId, { rarityWeights: ALL_WEIGHTS, ilvl: 1 + (i % 60), difficulty: 4, ngPlus: true }));
    const familiesSeen = new Map<ClassId, Set<string>>();
    items.forEach((item, i) => {
      const classId = CLASS_IDS[i % 6] as ClassId;
      const base = DB.itemBases.get(item.base);
      expect(base.kind).not.toBe('artifact');
      if (base.classes) expect(base.classes).toContain(classId);
      if (base.weaponFamily) {
        expect(CLASS_WEAPONS[classId]).toContain(base.weaponFamily);
        let set = familiesSeen.get(classId);
        if (!set) familiesSeen.set(classId, (set = new Set()));
        set.add(base.weaponFamily);
      }
      if (item.unique) {
        const u = DB.uniques.get(item.unique);
        if (u.classes) expect(u.classes).toContain(classId);
      }
      // non-unique bases respect the item-level tiers
      if (!item.unique) expect(base.minIlvl ?? 1).toBeLessThanOrEqual(item.ilvl);
    });
    for (const c of CLASS_IDS) expect(familiesSeen.get(c)?.size, `${c} should see all three families`).toBe(3);
    // all seven equipment slots occur
    expect(new Set(items.map((i) => itemKind(i))).size).toBe(7);
  });

  it('rolls the affix count of each rarity, never a duplicate stat, with prefix / suffix balance', () => {
    const items = rollMany(20000, 33, (i) => opts(CLASS_IDS[i % 6] as ClassId, { rarityWeights: ALL_WEIGHTS, ilvl: 1 + (i % 60), difficulty: 4, ngPlus: true }));
    const countsSeen = new Map<Rarity, Set<number>>();
    items.forEach((item, i) => {
      const classId = CLASS_IDS[i % 6] as ClassId;
      const [min, max] = AFFIX_COUNT[item.rarity];
      expect(item.affixes.length, `${item.rarity} ${itemName(item)}`).toBeGreaterThanOrEqual(min);
      expect(item.affixes.length).toBeLessThanOrEqual(max);
      let set = countsSeen.get(item.rarity);
      if (!set) countsSeen.set(item.rarity, (set = new Set()));
      set.add(item.affixes.length);
      const stats = item.affixes.map((a) => a.stat);
      expect(new Set(stats).size, `duplicate stat on ${itemName(item)}`).toBe(stats.length);
      const kind = itemKind(item);
      let prefixes = 0;
      let suffixes = 0;
      const fixed = item.unique ? (DB.uniques.get(item.unique).fixedAffixes ?? []) : [];
      for (const a of item.affixes) {
        const def = DB.affixes.get(a.id);
        expect(a.stat).toBe(def.stat);
        expect(a.op).toBe(def.op);
        if (def.type === 'prefix') prefixes++;
        else suffixes++;
        if (!fixed.includes(a.id)) {
          expect(def.kinds).toContain(kind);
          if (def.classes) expect(def.classes).toContain(classId);
          if (def.minRarity) expect(RARITIES.indexOf(def.minRarity)).toBeLessThanOrEqual(RARITIES.indexOf(item.rarity));
        }
        // ilvl-interpolated range (with rounding tolerance)
        const t = (item.ilvl - 1) / 59;
        const lo = def.lo[0] + (def.hi[0] - def.lo[0]) * t;
        const hi = def.lo[1] + (def.hi[1] - def.lo[1]) * t;
        const tol = Math.max(0.51, Math.abs(hi) * 0.02);
        expect(Math.abs(a.value)).toBeGreaterThanOrEqual(Math.min(Math.abs(lo), Math.abs(hi)) - tol);
        expect(Math.abs(a.value)).toBeLessThanOrEqual(Math.max(Math.abs(lo), Math.abs(hi)) + tol);
      }
      if (!item.unique) expect(Math.abs(prefixes - suffixes), `balance on ${itemName(item)}`).toBeLessThanOrEqual(1);
    });
    expect([...(countsSeen.get('common') ?? [])]).toEqual([0]);
    expect([...(countsSeen.get('uncommon') ?? [])].sort()).toEqual([1, 2]);
    expect([...(countsSeen.get('rare') ?? [])].sort()).toEqual([3, 4]);
    expect([...(countsSeen.get('epic') ?? [])].sort()).toEqual([4, 5]);
    expect([...(countsSeen.get('legendary') ?? [])]).toEqual([4]);
    expect([...(countsSeen.get('mythic') ?? [])]).toEqual([5]);
  });

  it('is deterministic for a seed and generates unique uids', () => {
    const a = rollMany(2000, 99, (i) => opts(CLASS_IDS[i % 6] as ClassId, { rarityWeights: ALL_WEIGHTS }));
    const b = rollMany(2000, 99, (i) => opts(CLASS_IDS[i % 6] as ClassId, { rarityWeights: ALL_WEIGHTS }));
    const c = rollMany(2000, 100, (i) => opts(CLASS_IDS[i % 6] as ClassId, { rarityWeights: ALL_WEIGHTS }));
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    expect(new Set(a.map((i) => i.uid)).size).toBe(a.length);
    expect(a.every((i) => /^i[0-9a-z]{14}$/.test(i.uid))).toBe(true);
  });

  it('scales implicit and affix values with item level', () => {
    const rng = new Rng(4);
    const avg = (ilvl: number): number => {
      let sum = 0;
      for (let i = 0; i < 200; i++) sum += generateItem(rng, { classId: 'vernichter', ilvl, rarity: 'common', base: 'base_grossschwert_t1' }).implicit[0]!.value;
      return sum / 200;
    };
    expect(avg(60)).toBeGreaterThan(avg(30));
    expect(avg(30)).toBeGreaterThan(avg(1) * 3);
    // epic rolls sit in the upper part of the range ("stronger tiers")
    const mean = (rarity: Rarity): number => {
      let sum = 0;
      let n = 0;
      for (let i = 0; i < 400; i++) {
        const it = generateItem(rng, { classId: 'vernichter', ilvl: 40, rarity, kind: 'armor' });
        for (const a of it.affixes) {
          if (a.id === 'afx_robust') {
            sum += a.value;
            n++;
          }
        }
      }
      return sum / n;
    };
    expect(mean('epic')).toBeGreaterThan(mean('rare') + 3);
  });
});

describe('uniques', () => {
  it('legendary / mythic rolls become uniques valid for class, region, boss, difficulty and NG+', () => {
    const loot = createLootService();
    const rng = new Rng(8);
    for (let i = 0; i < 3000; i++) {
      const classId = CLASS_IDS[i % 6] as ClassId;
      const ngPlus = i % 2 === 0;
      const difficulty = i % 5;
      const region = i % 3 === 0 ? ('frostkrone' as const) : undefined;
      const boss = i % 7 === 0 ? 'boss_ylvara' : undefined;
      const item = loot.rollItem(rng, opts(classId, { rarityWeights: { legendary: 1, mythic: 1 }, ngPlus, difficulty, region, boss }));
      expect(item.unique, 'unique expected').toBeTruthy();
      const u = DB.uniques.get(item.unique as string);
      expect(item.power).toBe(u.power);
      expect(item.set).toBe(u.set);
      expect(item.rarity).toBe(u.rarity);
      if (u.classes) expect(u.classes).toContain(classId);
      if (u.region) expect(u.region).toBe(region);
      if (u.boss) expect(u.boss).toBe(boss);
      if (u.ngPlus) expect(ngPlus).toBe(true);
      if (u.minDifficulty !== undefined) expect(difficulty).toBeGreaterThanOrEqual(u.minDifficulty);
      for (const id of u.fixedAffixes ?? []) expect(item.affixes.some((a) => a.id === id)).toBe(true);
    }
  });

  it('never drops mythics on low difficulty outside NG+ (falls back to legendary)', () => {
    const items = rollMany(1500, 12, (i) => opts(CLASS_IDS[i % 6] as ClassId, { rarityWeights: { mythic: 1 }, difficulty: 0, ngPlus: false }));
    expect(items.every((i) => i.rarity === 'legendary' && !!i.unique)).toBe(true);
    expect(uniqueCandidates('mythic', { classId: 'paladin', difficulty: 0, ngPlus: false })).toEqual([]);
    expect(uniqueCandidates('mythic', { classId: 'paladin', difficulty: 4, ngPlus: true }).length).toBeGreaterThanOrEqual(4);
  });

  it('boss-bound uniques only drop from their boss', () => {
    const bound = DB.uniques.all().filter((u) => u.boss);
    expect(bound.length).toBeGreaterThan(0);
    const generic = rollMany(4000, 2, (i) => opts(CLASS_IDS[i % 6] as ClassId, { rarityWeights: { legendary: 1 }, region: 'fluesterwald' }));
    expect(generic.some((i) => bound.some((u) => u.id === i.unique))).toBe(false);
    const fromBoss = rollMany(4000, 2, (i) => opts(CLASS_IDS[i % 6] as ClassId, { rarityWeights: { legendary: 1 }, region: 'fluesterwald', boss: 'boss_waldhueter' }));
    expect(fromBoss.some((i) => i.unique === 'uq_geweih_des_waldhueters')).toBe(true);
  });

  it('falls back to epic when no unique qualifies, and can force a unique', () => {
    const loot = createLootService();
    const rng = new Rng(1);
    // a forced base can never become a unique: legendary is downgraded to epic
    const none = generateItem(rng, { classId: 'vernichter', ilvl: 20, rarity: 'legendary', base: 'base_boots_heavy_t1' });
    expect(none.rarity).toBe('epic');
    expect(none.unique).toBeUndefined();
    const forced = loot.rollItem(rng, opts('vernichter', { unique: 'uq_seelenschneider' }));
    expect(forced.unique).toBe('uq_seelenschneider');
    expect(forced.rarity).toBe('legendary');
    expect(itemName(forced)).toBe('Seelenschneider');
    expect(forced.affixes.map((a) => a.id)).toEqual(expect.arrayContaining(['afx_seelengebunden', 'afx_henkers']));
    expect(forced.affixes.length).toBe(4);
  });
});

describe('artifacts', () => {
  it('rolls artifacts by rarity and region, unidentified where required', () => {
    const loot = createLootService();
    const rng = new Rng(17);
    let unidentified = 0;
    for (let i = 0; i < 4000; i++) {
      const region = i % 2 === 0 ? ('abgrund' as const) : undefined;
      const item = loot.rollArtifact(rng, { rarityWeights: ALL_WEIGHTS, magicFind: i % 3, region, ilvl: 25 });
      const def = DB.artifacts.get(item.artifact as string);
      expect(itemKind(item)).toBe('artifact');
      expect(item.rarity).toBe(def.rarity);
      expect(item.artifactLevel).toBe(0);
      expect(item.identified).toBe(!def.needsIdentify);
      if (def.region) expect(def.region).toBe(region);
      if (item.identified === false) {
        unidentified++;
        expect(itemName(item)).toBe('Unbekanntes Artefakt');
      } else expect(itemName(item)).toBe(def.name);
    }
    expect(unidentified).toBeGreaterThan(0);
    const forced = loot.rollArtifact(rng, { rarityWeights: {}, magicFind: 0, ilvl: 1, id: 'art_blutkristall' });
    expect(forced.artifact).toBe('art_blutkristall');
    // rollItem with kind 'artifact' delegates
    expect(loot.rollItem(rng, opts('schatten', { kind: 'artifact' })).artifact).toBeTruthy();
  });
});

describe('display helpers and values', () => {
  it('builds German names with declined prefixes', () => {
    expect(declinePrefix('Lodernd', 'n')).toBe('Loderndes');
    expect(declinePrefix('Lodernd', 'm')).toBe('Lodernder');
    expect(declinePrefix('Lodernd', 'f')).toBe('Lodernde');
    expect(declinePrefix('Lodernd', 'pl')).toBe('Lodernde');
    const item: ItemInstance = {
      uid: 'x', base: 'base_grossschwert_t1', rarity: 'rare', ilvl: 10, upgrade: 0,
      implicit: [{ stat: 'weaponDamage', op: 'add', value: 20 }],
      affixes: [
        { id: 'afx_baeren', stat: 'maxHp', op: 'add', value: 30 },
        { id: 'afx_lodernd', stat: 'dmg_fire', op: 'add', value: 0.08 },
        { id: 'afx_praezis', stat: 'critChance', op: 'add', value: 0.03 },
      ],
    };
    expect(itemName(item)).toBe('Loderndes Großschwert des Bären');
    expect(itemName({ ...item, base: 'base_kriegshammer_t1' })).toBe('Lodernder Kriegshammer des Bären');
    expect(itemName({ ...item, base: 'base_dolche_t1', affixes: [item.affixes[1]!] })).toBe('Lodernde Dolche');
    expect(itemName({ ...item, affixes: [] })).toBe('Großschwert');
    expect(itemKind(item)).toBe('weapon');
  });

  it('formats stat lines in German and scales implicits with upgrades', () => {
    const item: ItemInstance = {
      uid: 'x', base: 'base_grossschwert_t1', rarity: 'rare', ilvl: 10, upgrade: 5,
      implicit: [{ stat: 'weaponDamage', op: 'add', value: 20 }],
      affixes: [{ id: 'afx_praezis', stat: 'critChance', op: 'add', value: 0.035 }, { id: 'afx_eisern', stat: 'damageTaken', op: 'more', value: -0.04 }],
      enchant: 'ench_blutdurst', weaponMods: ['wm_wetzstein'],
    };
    const lines = itemStatsLines(item);
    expect(lines[0]).toEqual({ kind: 'implicit', text: '+28 Waffenschaden' }); // 20 × (1 + 0.08 × 5)
    expect(lines[1]?.text).toBe('+3,5 % kritische Trefferchance');
    expect(lines[2]?.text).toBe('−4 % erlittener Schaden');
    expect(lines.some((l) => l.kind === 'enchant' && l.title === 'Verzauberung: Blutdurst')).toBe(true);
    expect(lines.some((l) => l.kind === 'mod' && l.title === 'Waffenmod: Wetzstein')).toBe(true);
    expect(lines.some((l) => l.kind === 'note' && l.text === 'Aufgewertet: +5')).toBe(true);
    // set lines with active markers
    const rng = new Rng(3);
    const piece = generateItem(rng, { classId: 'vernichter', ilvl: 20, rarity: 'legendary', unique: 'uq_blutschwur_helm' });
    const setLines = itemStatsLines(piece, { set_blutschwur: 2 }).filter((l) => l.kind === 'setBonus');
    expect(setLines.map((l) => l.active)).toEqual([true, false]);
    expect(itemStatsLines(piece).some((l) => l.kind === 'power')).toBe(true);
  });

  it('computes power, sell value, salvage yield and shop price monotonically', () => {
    const rng = new Rng(6);
    const loot = createLootService();
    const mk = (rarity: Rarity, ilvl: number): ItemInstance => generateItem(rng, { classId: 'paladin', ilvl, rarity, kind: 'helm' });
    const common = mk('common', 10);
    const epic = mk('epic', 10);
    const epicHigh = mk('epic', 50);
    expect(itemPower(epic)).toBeGreaterThan(itemPower(common));
    expect(itemPower(epicHigh)).toBeGreaterThan(itemPower(epic));
    expect(itemPower({ ...epic, upgrade: 5 })).toBeGreaterThan(itemPower(epic));
    expect(sellValue(epic)).toBeGreaterThan(sellValue(common));
    expect(loot.price(epicHigh)).toBeGreaterThan(loot.price(epic));
    expect(loot.price(epic)).toBeGreaterThan(loot.price(common));
    expect(salvageYield(common)).toEqual({ mat_eisenschrott: 2 });
    const y = salvageYield(epicHigh);
    expect(Object.keys(y).sort()).toEqual(['mat_schattenkristall', 'mat_seelenessenz']);
    expect(y.mat_seelenessenz).toBeGreaterThan(salvageYield(epic).mat_seelenessenz as number);
    expect(salvageYield(epic, 1.25).mat_seelenessenz).toBeGreaterThanOrEqual(salvageYield(epic).mat_seelenessenz as number);
    const art = loot.rollArtifact(rng, { rarityWeights: {}, magicFind: 0, ilvl: 10, id: 'art_zeitlinse' });
    expect(salvageYield(art)).toEqual({ mat_reliktsplitter: 8 });
  });

  it('returns a share of the materials an upgrade cost, never rarer ones', () => {
    const rng = new Rng(8);
    for (const [rarity, best] of [['legendary', 'mat_schattenkristall'], ['mythic', 'mat_sonnenfunke']] as const) {
      const item = generateItem(rng, { classId: 'paladin', ilvl: 30, rarity, kind: 'armor', difficulty: Infinity });
      const plain = salvageYield(item, 1.25);
      // +4 costs 18 Eisenschrott and 6 Runenstaub: half of it comes back with the smith bonus (40 % × 1.25)
      const four = salvageYield({ ...item, upgrade: 4 }, 1.25);
      expect(four).toEqual({ ...plain, mat_eisenschrott: 9, mat_runenstaub: 3 });
      expect(four[best]).toBe(plain[best]);
    }
    // whatever the item: an upgrade never returns more of a material than was spent on it
    for (const rarity of RARITIES) {
      const item = generateItem(rng, { classId: 'paladin', ilvl: 60, rarity, kind: 'helm', difficulty: Infinity });
      const plain = salvageYield(item, 1.25);
      const spent: Record<string, number> = {};
      ECONOMY.upgrade.forEach((step, i) => {
        for (const m of step.materials) spent[m.id] = (spent[m.id] ?? 0) + m.count;
        const y = salvageYield({ ...item, upgrade: i + 1 }, 1.25);
        for (const id of Object.keys(y)) expect((y[id] as number) - (plain[id] ?? 0), `${rarity} +${i + 1} ${id}`).toBeLessThanOrEqual((spent[id] ?? 0) / 2);
      });
    }
  });

  it('exposes an affix pool that respects kinds, classes and minRarity', () => {
    const pool = affixPool('weapon', 'nekromant', 'uncommon');
    expect(pool.length).toBeGreaterThan(10);
    expect(pool.some((a) => a.id === 'afx_vielzahl')).toBe(false); // epic only
    expect(affixPool('weapon', 'nekromant', 'epic').some((a) => a.id === 'afx_vielzahl')).toBe(true);
    expect(pool.some((a) => a.id === 'afx_zorns')).toBe(false); // Vernichter only
    expect(pool.every((a) => a.kinds.includes('weapon'))).toBe(true);
  });
});
