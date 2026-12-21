// @vitest-environment happy-dom
import { beforeAll, describe, expect, it } from 'vitest';
import { DB } from '@/data/registry';
import { equip, inventoryCapacity, itemKind, setLocked } from '@/meta';
import type { Profile } from '@/save/schema';
import { RARITIES } from '@/shared/ids';
import type { RunState } from '@/sim/api';
import {
  EQUIP_BLOCKED_TEXT,
  activeFilterCount,
  capacityInfo,
  cellVm,
  defaultFilter,
  detailVm,
  equipBlockReason,
  needsConfirm,
  pruneSelection,
  rarityCounts,
  salvageConfirmText,
  salvageSummary,
  selectRarity,
  suppliesVm,
  toggleIn,
  usableBy,
  visibleItems,
} from '@/ui/panels/inventory/model';
import { seededProfile } from './fixtures';

let p: Profile;
beforeAll(() => {
  p = seededProfile();
});

const cls = (): NonNullable<Profile['activeClass']> => p.activeClass as NonNullable<Profile['activeClass']>;

describe('seeded profile (sanity)', () => {
  it('is rich enough for the panel', () => {
    expect(p.activeClass).not.toBeNull();
    expect(p.inventory.length).toBeGreaterThanOrEqual(40);
    const rarities = new Set(p.inventory.map((i) => i.rarity));
    for (const r of ['common', 'uncommon', 'rare', 'epic', 'legendary'] as const) expect(rarities.has(r)).toBe(true);
    expect(p.inventory.some((i) => i.artifact)).toBe(true);
    expect(Object.values(p.characters[cls()]!.equipment).filter(Boolean).length).toBeGreaterThanOrEqual(5);
  });
});

describe('filter + sort', () => {
  it('toggleIn keeps the given order', () => {
    expect(toggleIn(['ring'], 'weapon', ['weapon', 'ring'])).toEqual(['weapon', 'ring']);
    expect(toggleIn(['weapon', 'ring'], 'weapon')).toEqual(['ring']);
  });

  it('counts active filters', () => {
    expect(activeFilterCount(defaultFilter())).toBe(0);
    expect(activeFilterCount({ ...defaultFilter(), kinds: ['ring'], usable: true, onlyNew: true })).toBe(3);
  });

  it('filters by kind and rarity without changing the stored order', () => {
    const before = p.inventory.map((i) => i.uid);
    const rings = visibleItems(p, { ...defaultFilter(), kinds: ['ring'] }, cls());
    expect(rings.length).toBeGreaterThan(0);
    expect(rings.every((i) => itemKind(i) === 'ring')).toBe(true);
    const leg = visibleItems(p, { ...defaultFilter(), rarities: ['legendary'] }, cls());
    expect(leg.every((i) => i.rarity === 'legendary')).toBe(true);
    expect(p.inventory.map((i) => i.uid)).toEqual(before);
  });

  it('sorts by rarity (best first) by default', () => {
    const list = visibleItems(p, defaultFilter(), cls());
    const ranks = list.map((i) => RARITIES.indexOf(i.rarity));
    for (let i = 1; i < ranks.length; i++) expect(ranks[i]).toBeLessThanOrEqual(ranks[i - 1] as number);
  });

  it('"usable" hides items of other classes, "new" only shows new ones', () => {
    const all = visibleItems(p, defaultFilter(), cls());
    const usable = visibleItems(p, { ...defaultFilter(), usable: true }, cls());
    expect(usable.length).toBeLessThan(all.length);
    expect(usable.every((i) => usableBy(p, cls(), i))).toBe(true);
    const fresh = visibleItems(p, { ...defaultFilter(), onlyNew: true }, cls());
    expect(fresh.length).toBeGreaterThan(0);
    expect(fresh.every((i) => i.isNew)).toBe(true);
  });

  it('cells mark unusable, locked and upgraded items', () => {
    const foreign = p.inventory.find((i) => !usableBy(p, cls(), i));
    expect(foreign).toBeDefined();
    expect(cellVm(p, cls(), foreign!).unusable).toBe(true);
    const locked = p.inventory.find((i) => i.locked)!;
    expect(cellVm(p, cls(), locked).locked).toBe(true);
    const up = p.inventory.find((i) => i.upgrade > 0 && !i.artifact);
    if (up) expect(cellVm(p, cls(), up).level).toBe(`+${up.upgrade}`);
  });
});

describe('capacity', () => {
  it('reports used / capacity / mailbox', () => {
    const c = capacityInfo(p);
    expect(c.used).toBe(p.inventory.length);
    expect(c.capacity).toBe(inventoryCapacity(p));
    expect(c.free).toBe(Math.max(0, c.capacity - c.used));
    expect(c.mailbox).toBe(0);
  });

  it('an overfilled profile has a full stash and a mailbox', () => {
    const full = seededProfile({ mailbox: true });
    const c = capacityInfo(full);
    expect(c.full).toBe(true);
    expect(c.mailbox).toBeGreaterThan(0);
  });
});

describe('equip gating', () => {
  const game = (scene: string, phase: string) => ({ run: { scene, phase } as unknown as RunState });
  it('is open without a session, in the hub, in training and in cleared / choice / idle rooms', () => {
    expect(equipBlockReason(null)).toBeNull();
    expect(equipBlockReason(game('hub', 'combat'))).toBeNull();
    expect(equipBlockReason(game('training', 'combat'))).toBeNull();
    for (const phase of ['cleared', 'choice', 'idle']) expect(equipBlockReason(game('fluesterwald', phase))).toBeNull();
  });
  it('is sealed during combat / boss fights', () => {
    expect(equipBlockReason(game('fluesterwald', 'combat'))).toBe(EQUIP_BLOCKED_TEXT);
    expect(equipBlockReason(game('fluesterwald', 'boss'))).toBe(EQUIP_BLOCKED_TEXT);
  });
});

describe('detail view model', () => {
  it('compares a ring with both ring slots', () => {
    const ring = p.inventory.find((i) => itemKind(i) === 'ring' && usableBy(p, cls(), i))!;
    const vm = detailVm(p, cls(), ring.uid)!;
    expect(vm.where).toBe('inventory');
    expect(vm.comparisons.map((c) => c.slot).sort()).toEqual(['ring1', 'ring2']);
    expect(vm.defaultSlot).not.toBeNull();
    expect(vm.sellGold).toBeGreaterThan(0);
  });

  it('a worn item has no comparison and knows its slot', () => {
    const weapon = p.characters[cls()]!.equipment.weapon!;
    const vm = detailVm(p, cls(), weapon.uid)!;
    expect(vm.where).toBe('equipped');
    expect(vm.slot).toBe('weapon');
    expect(vm.comparisons).toHaveLength(0);
  });

  it('a set piece lists the pieces with owned / worn counts and active bonuses', () => {
    const piece = p.inventory.find((i) => i.set);
    if (!piece) return; // no set content registered
    const vm = detailVm(p, cls(), piece.uid)!;
    expect(vm.set).not.toBeNull();
    const set = vm.set!;
    expect(set.pieces.length).toBe(DB.sets.find(piece.set!)!.pieces.length);
    expect(set.equippedCount).toBeGreaterThanOrEqual(2);
    expect(set.ownedCount).toBeGreaterThanOrEqual(set.equippedCount);
    expect(set.bonuses.some((b) => b.active)).toBe(true);
    // set lines are not repeated in the generic lines
    expect(vm.lines.some((l) => l.kind === 'set' || l.kind === 'setBonus')).toBe(false);
  });

  it('an item of another class carries the German reason', () => {
    const foreign = p.inventory.find((i) => !usableBy(p, cls(), i))!;
    const vm = detailVm(p, cls(), foreign.uid)!;
    expect(vm.equipError).toMatch(/[a-zäöü]/);
  });

  it('unknown uids yield null', () => {
    expect(detailVm(p, cls(), 'nope')).toBeNull();
  });
});

describe('salvage helpers', () => {
  it('rare+ / improved items need a confirmation, plain commons do not', () => {
    const common = p.inventory.find((i) => i.rarity === 'common' && i.upgrade === 0 && !i.enchant)!;
    const rare = p.inventory.find((i) => i.rarity === 'rare')!;
    expect(needsConfirm(common)).toBe(false);
    expect(needsConfirm(rare)).toBe(true);
  });

  it('summary skips locked items and sums the yield', () => {
    const q = seededProfile();
    const locked = q.inventory.find((i) => i.locked)!;
    const commons = q.inventory.filter((i) => i.rarity === 'common' && !i.locked).slice(0, 3);
    const s = salvageSummary(q, [locked.uid, ...commons.map((i) => i.uid), 'missing']);
    expect(s.locked).toBe(1);
    expect(s.count).toBe(commons.length);
    expect(s.uids).not.toContain(locked.uid);
    expect(s.materials.length).toBeGreaterThan(0);
    expect(salvageConfirmText(s)).toContain('unwiderruflich');
  });

  it('selectRarity toggles every unlocked item of a rarity', () => {
    const items = p.inventory;
    const sel = selectRarity(items, 'legendary', new Set());
    const expected = items.filter((i) => i.rarity === 'legendary' && !i.locked).map((i) => i.uid);
    expect([...sel].sort()).toEqual(expected.sort());
    expect(selectRarity(items, 'legendary', sel).size).toBe(0);
    expect(rarityCounts(items).legendary).toBe(expected.length);
  });

  it('pruneSelection drops items that became locked', () => {
    const q = seededProfile();
    const it = q.inventory.find((i) => !i.locked)!;
    setLocked(q, it.uid, true);
    expect(pruneSelection(q, new Set([it.uid])).size).toBe(0);
  });
});

describe('supplies', () => {
  it('shows the equipped potion, queued elixirs and elixir slots', () => {
    const vm = suppliesVm(p, cls());
    expect(vm.potion).toBe(p.characters[cls()]!.potion);
    expect(vm.potions.some((c) => c.active)).toBe(true);
    expect(vm.potions[0]!.unlimited).toBe(true);
    expect(vm.queued).toEqual(p.activeElixirs);
    expect(vm.elixirSlots).toBeGreaterThanOrEqual(vm.queued.length);
    expect(vm.materials.length).toBeGreaterThan(0);
    expect(vm.materials.every((m) => m.count > 0)).toBe(true);
  });

  it('without a character no potion is equipped', () => {
    const vm = suppliesVm(p, null);
    expect(vm.potion).toBeNull();
  });
});

describe('equip through meta keeps view models consistent', () => {
  it('after equipping a ring it is shown as worn', () => {
    const q = seededProfile();
    const c = q.activeClass!;
    const ring = q.inventory.find((i) => itemKind(i) === 'ring' && usableBy(q, c, i))!;
    expect(equip(q, c, ring.uid, 'ring2').ok).toBe(true);
    expect(detailVm(q, c, ring.uid)!.slot).toBe('ring2');
  });
});
