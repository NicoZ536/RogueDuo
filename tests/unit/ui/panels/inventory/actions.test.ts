// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { DB } from '@/data/registry';
import { elixirSlots, itemKind } from '@/meta';
import { InventoryActions } from '@/ui/panels/inventory/actions';
import { EQUIP_BLOCKED_TEXT, usableBy } from '@/ui/panels/inventory/model';
import { makeCtx } from './fixtures';

describe('InventoryActions on a real ProfileStore', () => {
  it('equips in the hub and pushes the new loadout to the session', async () => {
    const ctx = await makeCtx({ scene: 'hub' });
    const a = new InventoryActions(ctx);
    const p = ctx.profile.profile;
    const ring = p.inventory.find((i) => itemKind(i) === 'ring' && usableBy(p, a.classId, i))!;
    expect(a.equip(ring.uid, 'ring2')).toBe(true);
    expect(ctx.profile.profile.characters[a.classId!]!.equipment.ring2?.uid).toBe(ring.uid);
    expect(ctx.game!.loadouts.length).toBe(1);
  });

  it('refuses gear changes during combat with the German hint', async () => {
    const ctx = await makeCtx({ scene: 'combat' });
    const a = new InventoryActions(ctx);
    const p = ctx.profile.profile;
    const ring = p.inventory.find((i) => itemKind(i) === 'ring' && usableBy(p, a.classId, i))!;
    expect(a.equip(ring.uid)).toBe(false);
    expect(ctx.toasts.at(-1)?.text).toBe(EQUIP_BLOCKED_TEXT);
    expect(ctx.game!.loadouts.length).toBe(0);
    // once the room is cleared it works
    ctx.game!.setPhase('cleared');
    expect(a.equip(ring.uid)).toBe(true);
  });

  it('shows the meta error for an item of another class', async () => {
    const ctx = await makeCtx({ scene: 'hub' });
    const a = new InventoryActions(ctx);
    const p = ctx.profile.profile;
    const foreign = p.inventory.find((i) => !usableBy(p, a.classId, i))!;
    expect(a.equip(foreign.uid)).toBe(false);
    expect(ctx.toasts.at(-1)?.style).toBe('bad');
  });

  it('unequip puts the item back into the stash', async () => {
    const ctx = await makeCtx();
    const a = new InventoryActions(ctx);
    const boots = ctx.profile.profile.characters[a.classId!]!.equipment.boots!;
    expect(a.unequip('boots')).toBe(true);
    expect(ctx.profile.profile.inventory.some((i) => i.uid === boots.uid)).toBe(true);
  });

  it('locked items are protected from salvage and sale', async () => {
    const ctx = await makeCtx();
    const a = new InventoryActions(ctx);
    const locked = ctx.profile.profile.inventory.find((i) => i.locked)!;
    expect(await a.salvageOne(locked.uid)).toBe(false);
    expect(await a.sell(locked.uid)).toBe(false);
    expect(ctx.profile.profile.inventory.some((i) => i.uid === locked.uid)).toBe(true);
    expect(a.toggleLock(locked.uid)).toBe(true);
    expect(ctx.profile.profile.inventory.find((i) => i.uid === locked.uid)!.locked).toBeFalsy();
  });

  it('rare salvage asks first; declining keeps the item, accepting yields materials', async () => {
    const ctx = await makeCtx();
    const a = new InventoryActions(ctx);
    const rare = ctx.profile.profile.inventory.find((i) => i.rarity === 'rare' && !i.locked)!;
    ctx.confirmAnswer = false;
    expect(await a.salvageOne(rare.uid)).toBe(false);
    expect(ctx.confirms.length).toBe(1);
    expect(ctx.profile.profile.inventory.some((i) => i.uid === rare.uid)).toBe(true);
    const before = { ...ctx.profile.profile.materials };
    ctx.confirmAnswer = true;
    expect(await a.salvageOne(rare.uid)).toBe(true);
    expect(ctx.profile.profile.inventory.some((i) => i.uid === rare.uid)).toBe(false);
    const after = ctx.profile.profile.materials;
    expect(Object.keys(after).some((k) => (after[k] ?? 0) > (before[k] ?? 0))).toBe(true);
    expect(ctx.toasts.at(-1)?.style).toBe('loot');
  });

  it('a plain common item is salvaged without a confirm', async () => {
    const ctx = await makeCtx();
    const a = new InventoryActions(ctx);
    const common = ctx.profile.profile.inventory.find((i) => i.rarity === 'common' && !i.locked && i.upgrade === 0 && !i.enchant)!;
    expect(await a.salvageOne(common.uid)).toBe(true);
    expect(ctx.confirms.length).toBe(0);
  });

  it('mass salvage skips locked items', async () => {
    const ctx = await makeCtx();
    const a = new InventoryActions(ctx);
    const p = ctx.profile.profile;
    const commons = p.inventory.filter((i) => i.rarity === 'common' && !i.locked).map((i) => i.uid);
    const locked = p.inventory.find((i) => i.locked)!.uid;
    const n = p.inventory.length;
    expect(await a.salvageSelection([...commons, locked])).toBe(true);
    expect(ctx.profile.profile.inventory.length).toBe(n - commons.length);
    expect(ctx.profile.profile.inventory.some((i) => i.uid === locked)).toBe(true);
  });

  it('sell adds gold', async () => {
    const ctx = await makeCtx();
    const a = new InventoryActions(ctx);
    const item = ctx.profile.profile.inventory.find((i) => i.rarity === 'uncommon' && !i.locked && i.upgrade === 0 && !i.enchant)!;
    const gold = ctx.profile.profile.gold;
    expect(await a.sell(item.uid)).toBe(true);
    expect(ctx.profile.profile.gold).toBeGreaterThan(gold);
  });

  it('claims the mailbox as far as the stash allows', async () => {
    const ctx = await makeCtx({ seed: { mailbox: 'partial' } });
    const a = new InventoryActions(ctx);
    const waiting = ctx.profile.profile.mailbox!.length;
    expect(waiting).toBeGreaterThan(0);
    const moved = a.claimMailbox();
    expect(moved).toBeGreaterThan(0);
    expect(ctx.profile.profile.mailbox?.length ?? 0).toBe(waiting - moved);
  });

  it('chooses the potion and queues elixirs within the slot limit', async () => {
    const ctx = await makeCtx({ scene: 'hub' });
    const a = new InventoryActions(ctx);
    const p = ctx.profile.profile;
    const potions = DB.consumables.all().filter((c) => c.kind === 'potion' && (p.consumables[c.id] ?? 0) > 0);
    const other = potions.find((c) => c.id !== p.characters[a.classId!]!.potion);
    if (other) {
      expect(a.setPotion(other.id)).toBe(true);
      expect(ctx.profile.profile.characters[a.classId!]!.potion).toBe(other.id);
      expect(ctx.game!.loadouts.length).toBe(1);
    }
    const slots = elixirSlots(p);
    const elixirs = DB.consumables.all().filter((c) => c.kind === 'elixir' && (p.consumables[c.id] ?? 0) > 0 && !p.activeElixirs.includes(c.id));
    for (const e of elixirs) a.queueElixir(e.id);
    expect(ctx.profile.profile.activeElixirs.length).toBeLessThanOrEqual(slots);
    const queued = ctx.profile.profile.activeElixirs[0];
    if (queued) {
      expect(a.unqueueElixir(queued)).toBe(true);
      expect(ctx.profile.profile.activeElixirs).not.toContain(queued);
    }
  });

  it('potion change is blocked in combat', async () => {
    const ctx = await makeCtx({ scene: 'combat' });
    const a = new InventoryActions(ctx);
    expect(a.setPotion('anything')).toBe(false);
    expect(ctx.toasts.at(-1)?.text).toBe(EQUIP_BLOCKED_TEXT);
  });
});
