// @vitest-environment happy-dom
/**
 * DOM tests for the 'inventory' and 'character' panels on the real UI root + real ProfileStore: selection,
 * filters, detail sheet, equip / gating, multi-select salvage, supplies, character tabs and cosmetics.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { itemKind } from '@/meta';
import { registerScreen } from '@/ui/core/registry';
import type { UiRoot } from '@/ui/core/types';
import { createUi } from '@/ui/core/ui';
import { Screen } from '@/ui/core/view';
import '@/ui/panels/inventory';
import { usableBy } from '@/ui/panels/inventory/model';
import type { MockScene } from '@/ui/harness/panels/inventorySeed';
import { makeCtx, type TestCtx } from './fixtures';

class Backdrop extends Screen {
  override backTarget = null;
  mount(): void {
    this.el.dataset.backdrop = '1';
  }
}

let ui: UiRoot | null = null;
let root: HTMLElement;

async function open(panel: 'inventory' | 'character', o: { scene?: MockScene | null; params?: Record<string, unknown>; seed?: NonNullable<Parameters<typeof makeCtx>[0]>['seed'] } = {}): Promise<{ ctx: TestCtx; el: HTMLElement }> {
  const ctx = await makeCtx({ scene: o.scene ?? 'hub', seed: o.seed });
  root = document.createElement('div');
  document.body.appendChild(root);
  registerScreen('game', (c, p) => new Backdrop(c, p));
  ui = createUi(ctx, root, { transitions: false, backHandling: false, guards: false });
  ui.show('game');
  ui.openPanel(panel, o.params ?? {});
  const el = root.querySelector<HTMLElement>(`[data-panel="${panel}"]`);
  if (!el) throw new Error('panel not mounted');
  return { ctx, el };
}

function btn(el: ParentNode, text: string, sel = 'button'): HTMLButtonElement {
  const b = Array.from(el.querySelectorAll<HTMLButtonElement>(sel)).find((x) => x.textContent?.includes(text));
  if (!b) throw new Error(`button "${text}" not found`);
  return b;
}
const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

afterEach(() => {
  ui?.dispose();
  ui = null;
  root?.remove();
});

describe('inventory panel', () => {
  it('renders the doll (10 slots), the grid and the capacity', async () => {
    const { ctx, el } = await open('inventory');
    expect(el.querySelectorAll('.rd-inv-slot').length).toBe(10);
    const cells = el.querySelectorAll('.rd-inv__grid .rd-inv-cell');
    expect(cells.length).toBe(Math.min(120, ctx.profile.profile.inventory.length));
    expect(root.querySelector('.rd-inv__cap')!.textContent).toContain(String(ctx.profile.profile.inventory.length));
    expect(el.querySelectorAll('.rd-inv-cell.is-unusable').length).toBeGreaterThan(0);
  });

  it('kind filter chip narrows the grid, "Filter löschen" resets it', async () => {
    const { ctx, el } = await open('inventory');
    const total = el.querySelectorAll('.rd-inv-cell').length;
    btn(el, 'Ring', '.rd-inv-chip').click();
    const rings = ctx.profile.profile.inventory.filter((i) => itemKind(i) === 'ring').length;
    expect(el.querySelectorAll('.rd-inv__grid .rd-inv-cell').length).toBe(rings);
    btn(el, 'Filter löschen', '.rd-inv-chip').click();
    expect(el.querySelectorAll('.rd-inv__grid .rd-inv-cell').length).toBe(total);
  });

  it('tapping a ring opens the detail with a two-slot comparison and equips into the chosen slot', async () => {
    const { ctx, el } = await open('inventory');
    const p = ctx.profile.profile;
    const ring = p.inventory.find((i) => itemKind(i) === 'ring' && usableBy(p, p.activeClass, i))!;
    el.querySelector<HTMLButtonElement>(`.rd-inv-cell[data-uid="${ring.uid}"]`)!.click();
    const detail = el.querySelector<HTMLElement>('.rd-inv__detail')!;
    expect(detail.hidden).toBe(false);
    expect(detail.querySelector('.rd-inv-cmp')).not.toBeNull();
    btn(detail, 'Ring 2', '.rd-seg__opt, [role="radio"], button').click();
    expect(el.querySelector('.rd-inv-slot.is-target')?.getAttribute('data-slot')).toBe('ring2');
    detail.querySelector<HTMLButtonElement>('[data-act="equip"]')!.click();
    expect(ctx.profile.profile.characters[p.activeClass!]!.equipment.ring2?.uid).toBe(ring.uid);
    expect(ctx.game!.loadouts.length).toBe(1);
    expect(el.querySelector<HTMLElement>('.rd-inv__detail')!.hidden).toBe(true);
  });

  it('during combat the notice is shown and "Ausrüsten" is disabled', async () => {
    const { ctx, el } = await open('inventory', { scene: 'combat' });
    expect(el.querySelector<HTMLElement>('.rd-inv__notice')!.hidden).toBe(false);
    const p = ctx.profile.profile;
    const ring = p.inventory.find((i) => itemKind(i) === 'ring' && usableBy(p, p.activeClass, i))!;
    el.querySelector<HTMLButtonElement>(`.rd-inv-cell[data-uid="${ring.uid}"]`)!.click();
    expect(el.querySelector<HTMLButtonElement>('[data-act="equip"]')!.disabled).toBe(true);
    // the room gets cleared → the panel re-renders and allows it
    ctx.game!.setPhase('cleared');
    expect(el.querySelector<HTMLElement>('.rd-inv__notice')!.hidden).toBe(true);
    expect(el.querySelector<HTMLButtonElement>('[data-act="equip"]')!.disabled).toBe(false);
  });

  it('a locked item cannot be salvaged or sold, and can be unlocked', async () => {
    const { ctx, el } = await open('inventory');
    const locked = ctx.profile.profile.inventory.find((i) => i.locked)!;
    el.querySelector<HTMLButtonElement>(`.rd-inv-cell[data-uid="${locked.uid}"]`)!.click();
    expect(el.querySelector<HTMLButtonElement>('[data-act="salvage"]')!.disabled).toBe(true);
    expect(el.querySelector<HTMLButtonElement>('[data-act="sell"]')!.disabled).toBe(true);
    el.querySelector<HTMLButtonElement>('[data-act="lock"]')!.click();
    expect(ctx.profile.profile.inventory.find((i) => i.uid === locked.uid)!.locked).toBeFalsy();
    expect(el.querySelector<HTMLButtonElement>('[data-act="salvage"]')!.disabled).toBe(false);
  });

  it('multi-select: a rarity chip selects all unlocked items of it and salvages them after confirm', async () => {
    const { ctx, el } = await open('inventory');
    btn(el, 'Auswahl', '.rd-inv__bar .rd-btn').click();
    btn(el, 'Gewöhnlich', '.rd-inv-chip').click();
    const commons = ctx.profile.profile.inventory.filter((i) => i.rarity === 'common' && !i.locked).length;
    expect(el.querySelectorAll('.rd-inv-cell.is-checked').length).toBe(commons);
    expect(el.querySelector('.rd-inv__yield b')?.textContent).toBeTruthy();
    const n = ctx.profile.profile.inventory.length;
    btn(el, 'Zerlegen', '.rd-inv__bar .rd-btn').click();
    await flush();
    await flush();
    expect(ctx.confirms.length).toBe(1);
    expect(ctx.profile.profile.inventory.length).toBe(n - commons);
  });

  it('supplies tab lists potions, elixirs and materials', async () => {
    const { el } = await open('inventory', { params: { tab: 'supplies' } });
    expect(el.querySelectorAll('.rd-inv-prep .rd-inv-tile').length).toBeGreaterThanOrEqual(1);
    expect(el.querySelectorAll('[data-material]').length).toBeGreaterThan(0);
    expect(el.querySelectorAll('[data-consumable]').length).toBeGreaterThan(0);
  });

  it('mailbox tab appears only with waiting items and claims them', async () => {
    const { ctx, el } = await open('inventory', { seed: { mailbox: 'partial' }, params: { tab: 'mailbox' } });
    const waiting = ctx.profile.profile.mailbox!.length;
    expect(el.querySelectorAll('.rd-inv__grid .rd-inv-cell').length).toBe(waiting);
    btn(el, 'abholen', '.rd-inv__mailhead .rd-btn').click();
    expect(ctx.profile.profile.mailbox?.length ?? 0).toBeLessThan(waiting);
  });

  it('empty stash shows a friendly explanation', async () => {
    const { el } = await open('inventory', { seed: false });
    expect(el.querySelector('.rd-inv-empty')?.textContent).toMatch(/Lager ist leer|Klasse/);
  });
});

describe('character panel', () => {
  it('overview shows identity, the three bars and key stats', async () => {
    const { el } = await open('character');
    expect(el.querySelector('.rd-char-id')).not.toBeNull();
    expect(el.querySelectorAll('.rd-char-bar').length).toBe(3);
    expect(el.querySelectorAll('.rd-char-key').length).toBeGreaterThanOrEqual(4);
  });

  it('stats tab switches groups', async () => {
    const { el } = await open('character', { params: { tab: 'stats' } });
    expect(el.querySelector('[data-stat="attack"]')).not.toBeNull();
    btn(el, 'Koop').click();
    expect(el.querySelector('[data-stat="soulGain"]')).not.toBeNull();
    expect(el.querySelector('[data-stat="attack"]')).toBeNull();
  });

  it('abilities tab lists all slots incl. the soul act', async () => {
    const { el } = await open('character', { params: { tab: 'abilities' } });
    for (const key of ['basic', 'skill1', 'dash', 'ultimate', 'soulAct']) expect(el.querySelector(`[data-ability="${key}"]`)).not.toBeNull();
  });

  it('bonuses tab shows run boons only in an expedition', async () => {
    const hub = await open('character', { params: { tab: 'bonuses' } });
    expect(hub.el.textContent).not.toContain('Segen dieser Expedition');
    ui?.dispose();
    root.remove();
    const run = await open('character', { scene: 'cleared', params: { tab: 'bonuses' } });
    expect(run.el.textContent).toContain('Segen dieser Expedition');
  });

  it('cosmetics: tapping an owned one equips it and syncs the loadout', async () => {
    const { ctx, el } = await open('character', { params: { tab: 'cosmetics' } });
    const b = el.querySelector<HTMLButtonElement>('button.rd-char-cosm:not(.is-equipped)');
    if (!b) return;
    const id = b.dataset.cosmetic!;
    b.click();
    expect(Object.values(ctx.profile.profile.cosmetics.equipped)).toContain(id);
    expect(ctx.game!.loadouts.length).toBe(1);
    expect(el.querySelector(`button.rd-char-cosm.is-equipped[data-cosmetic="${id}"]`)).not.toBeNull();
    // locked ones are not buttons and show their unlock description
    const locked = el.querySelector('.rd-char-cosm.is-locked');
    if (locked) expect(locked.textContent).toContain('Freischalten:');
  });

  it('without a character the sheet explains what to do', async () => {
    const { el } = await open('character', { seed: false });
    expect(el.textContent).toContain('Noch kein Charakter');
  });
});
