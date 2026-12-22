// @vitest-environment happy-dom
import { beforeAll, describe, expect, it } from 'vitest';
import { DB } from '@/data/registry';
import type { Profile } from '@/save/schema';
import { CLASS_IDS } from '@/shared/ids';
import { createMockGame } from '@/ui/harness/panels/inventorySeed';
import { abilityList, bonusVm, identityVm, runContext, sheetFor, statGroups, statisticsVm } from '@/ui/panels/inventory/characterModel';
import { cosmeticGroups, equipCosmetic, equippedCosmetic, unequipCosmetic } from '@/ui/panels/inventory/cosmetics';
import { seededProfile } from './fixtures';

let p: Profile;
beforeAll(() => {
  p = seededProfile();
});
const cls = (): NonNullable<Profile['activeClass']> => p.activeClass as NonNullable<Profile['activeClass']>;

describe('identity', () => {
  it('has class, level, soul rank and pact bars', () => {
    const id = identityVm(p, cls())!;
    expect(id.className).toBe(DB.classes.find(cls())!.name);
    expect(id.level.level).toBe(p.characters[cls()]!.level);
    expect(id.level.progress).toBeGreaterThanOrEqual(0);
    expect(id.level.progress).toBeLessThanOrEqual(1);
    expect(id.soul.label).toBe('Seelenrang');
    expect(id.pact.label).toBe('Paktstufe');
    expect(id.passive?.name).toBeTruthy();
  });
  it('is null for a class without character', () => {
    const missing = CLASS_IDS.find((c) => !p.characters[c]);
    if (missing) expect(identityVm(p, missing)).toBeNull();
  });
});

describe('stat groups', () => {
  it('groups the real StatSheet into the four groups with explanations', () => {
    const built = sheetFor(p, cls(), runContext(null))!;
    const groups = statGroups(built.sheet, DB.classes.find(cls()));
    expect(groups.map((g) => g.name)).toEqual(['Offensive', 'Defensive', 'Utility', 'Koop']);
    for (const g of groups) {
      expect(g.rows.length).toBeGreaterThan(0);
      for (const r of g.rows) {
        expect(r.desc.length).toBeGreaterThan(5);
        expect(r.value).not.toMatch(/NaN|undefined/);
      }
    }
    const maxHp = groups[1]!.rows.find((r) => r.id === 'maxHp')!;
    expect(maxHp.raw).toBeGreaterThan(0);
  });

  it('run boons change the sheet context', () => {
    const run = runContext(createMockGame('cleared'));
    expect(run.boons).not.toBeNull();
    expect(run.expeditionName).toBeTruthy();
    expect(sheetFor(p, cls(), run)).not.toBeNull();
    expect(runContext(createMockGame('hub')).boons).toBeNull();
  });
});

describe('abilities', () => {
  it('lists basic, three skills, dash, ultimate and soul act with tooltip numbers', () => {
    const run = runContext(null);
    const built = sheetFor(p, cls(), run)!;
    const list = abilityList(p, cls(), built.loadout, run);
    expect(list.map((a) => a.key)).toEqual(['basic', 'skill1', 'skill2', 'skill3', 'dash', 'ultimate', 'soulAct']);
    const basic = list[0]!;
    expect(basic.sheet).not.toBeNull();
    const skill = list.find((a) => a.key === 'skill1' && a.sheet);
    if (skill) expect(skill.sheet!.stats.length).toBeGreaterThan(0);
    for (const a of list) if (!a.sheet) expect(a.emptyText ?? '').not.toBe(undefined);
  });
});

describe('bonuses', () => {
  it('has the active set and artifact resonances of the seeded build', () => {
    const vm = bonusVm(p, cls(), runContext(null));
    expect(vm.boons).toBeNull();
    if (DB.sets.all().length) {
      expect(vm.sets.length).toBeGreaterThan(0);
      expect(vm.sets[0]!.bonuses.some((b) => b.active)).toBe(true);
    }
    expect(vm.elixirs.map((e) => e.id)).toEqual(p.activeElixirs);
  });

  it('shows run boons while an expedition is running', () => {
    const vm = bonusVm(p, cls(), runContext(createMockGame('combat')));
    expect(vm.boons).not.toBeNull();
    if (DB.boons.all().length) expect(vm.boons!.length).toBeGreaterThan(0);
  });
});

describe('statistics', () => {
  it('lifetime + account numbers, live numbers with a session', () => {
    const vm = statisticsVm(p, cls(), null);
    expect(vm.character.length).toBe(6);
    expect(vm.account.length).toBe(6);
    expect(vm.session).toBeNull();
    expect(statisticsVm(p, cls(), createMockGame('combat')).session!.length).toBe(6);
  });
});

describe('cosmetics', () => {
  it('equips owned ones, refuses locked ones with the unlock text, unequips', () => {
    const q = seededProfile();
    const groups = cosmeticGroups(q);
    if (groups.length === 0) return;
    const ownedUnworn = groups.flatMap((g) => g.items).find((c) => c.owned && !c.equipped)!;
    expect(equipCosmetic(q, ownedUnworn.def.id).ok).toBe(true);
    expect(equippedCosmetic(q, ownedUnworn.kind)).toBe(ownedUnworn.def.id);
    const locked = groups.flatMap((g) => g.items).find((c) => !c.owned);
    if (locked) {
      const r = equipCosmetic(q, locked.def.id);
      expect(r.ok).toBe(false);
      expect(!r.ok && r.error).toContain(locked.def.unlockDesc);
    }
    expect(unequipCosmetic(q, ownedUnworn.kind).ok).toBe(true);
    expect(equippedCosmetic(q, ownedUnworn.kind)).toBeUndefined();
    expect(unequipCosmetic(q, ownedUnworn.kind).ok).toBe(false);
    expect(equipCosmetic(q, 'does_not_exist').ok).toBe(false);
  });

  it('has no banner slot: banners hang in the trophy hall', () => {
    const q = seededProfile();
    const banner = DB.cosmetics.all().find((c) => c.kind === 'banner')!;
    if (!q.cosmetics.owned.includes(banner.id)) q.cosmetics.owned.push(banner.id);
    expect(cosmeticGroups(q).flatMap((g) => g.items).some((c) => c.def.kind === 'banner')).toBe(false);
    const before = JSON.stringify(q.cosmetics.equipped);
    expect(equipCosmetic(q, banner.id)).toMatchObject({ ok: false, error: expect.stringContaining('Trophäenhalle') });
    expect(JSON.stringify(q.cosmetics.equipped)).toBe(before);
  });

  it('groups put the worn item first, then owned, then locked', () => {
    for (const g of cosmeticGroups(p)) {
      const order = g.items.map((c) => (c.equipped ? 0 : c.owned ? 1 : 2));
      expect(order).toEqual([...order].sort());
      expect(g.owned).toBe(g.items.filter((c) => c.owned).length);
    }
  });
});
