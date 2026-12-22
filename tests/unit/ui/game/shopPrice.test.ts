import { describe, expect, it } from 'vitest';
import '../../../../src/data/content';
import { DB, finalizeRegistry } from '../../../../src/data/registry';
import { createProfile } from '../../../../src/meta';
import { merchantPrice } from '../../../../src/sim';
import type { World } from '../../../../src/sim/core/world';
import { shopDiscounts, shopPrice } from '../../../../src/ui/game/shopPrice';

finalizeRegistry();

const FLAG = 'merchant_discount_+5';

describe('merchant price shown to the local player', () => {
  it('is the price the host charges, for every rank and price', () => {
    for (let ranks = 0; ranks <= 3; ranks++) {
      const w = { players: [{ build: { flagCount: (f: string) => (f === FLAG ? ranks : 0) } }] } as unknown as World;
      for (let price = 0; price <= 400; price++) expect(shopPrice(price, ranks), `${price}@${ranks}`).toBe(merchantPrice(w, 0, price));
    }
  });

  it('reads the ranks from the permanent tree, the only source of the flag', () => {
    const has = (b?: { flags?: string[] }): boolean => !!b?.flags?.includes(FLAG);
    const sources = DB.talentTrees.all().flatMap((t) => t.nodes.filter((n) => has(n.perRank) || has(n.atRank1) || has(n.atMax)).map((n) => ({ pool: t.pool, node: n })));
    expect(sources.map((s) => s.pool)).toEqual(['permanent']);
    const profile = createProfile('Lyra');
    expect(shopDiscounts(profile)).toBe(0);
    profile.characterTalents[sources[0]!.node.id] = 3;
    expect(shopDiscounts(profile)).toBe(3);
  });
});
