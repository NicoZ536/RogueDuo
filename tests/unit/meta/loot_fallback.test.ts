/** Loot generator against a tiny registry without uniques: legendary / mythic rolls fall back to epic. */
import { describe, expect, it } from 'vitest';
import { DB } from '@/data/registry';
import { createLootService } from '@/meta/loot';
import { Rng } from '@/shared/rng';

DB.itemBases.addAll([
  { id: 'b_sword', name: 'Schwert', kind: 'weapon', weaponFamily: 'grossschwert', gender: 'n', icon: 'sword', implicit: [{ stat: 'weaponDamage', op: 'add', lo: [5, 6], hi: [50, 60] }] },
  { id: 'b_helm', name: 'Helm', kind: 'helm', gender: 'm', icon: 'helm', implicit: [{ stat: 'armor', op: 'add', lo: [5, 6], hi: [50, 60] }] },
]);
const stats = ['maxHp', 'armor', 'critChance', 'cdr', 'moveSpeed', 'power'] as const;
stats.forEach((stat, i) => DB.affixes.add({ id: `a_${stat}`, name: i % 2 ? 'des Tests' : 'Test', type: i % 2 ? 'suffix' : 'prefix', kinds: ['weapon', 'helm'], stat, op: 'add', lo: [1, 2], hi: [3, 4], weight: 10 }));

describe('loot fallback without unique content', () => {
  it('turns legendary and mythic rolls into epic items', () => {
    const loot = createLootService();
    const rng = new Rng(5);
    for (let i = 0; i < 200; i++) {
      const item = loot.rollItem(rng, { classId: 'vernichter', ilvl: 30, rarityWeights: { legendary: 1, mythic: 1 }, magicFind: 0, lootQuality: 1, difficulty: 4, ngPlus: true });
      expect(item.rarity).toBe('epic');
      expect(item.unique).toBeUndefined();
      expect(item.affixes.length).toBeGreaterThanOrEqual(4);
      expect(['b_sword', 'b_helm']).toContain(item.base);
    }
  });

  it('throws a clear error when a class has no base for the requested kind', () => {
    const loot = createLootService();
    expect(() => loot.rollItem(new Rng(1), { classId: 'arkanistin', ilvl: 5, rarityWeights: { common: 1 }, magicFind: 0, lootQuality: 1, kind: 'weapon', difficulty: 0, ngPlus: false })).toThrow(/no item base/);
    expect(() => loot.rollArtifact(new Rng(1), { rarityWeights: { common: 1 }, magicFind: 0, ilvl: 5 })).toThrow(/no artifact/);
  });
});
