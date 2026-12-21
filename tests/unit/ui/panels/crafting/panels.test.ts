// @vitest-environment happy-dom
/**
 * DOM tests for the hub building panels 'smith', 'alchemist' and 'artifact' on the real UI root + a real
 * ProfileStore: tabs and feature gates, the building upgrade, item upgrade / enchant / salvage, brewing, potions,
 * elixir queue, identification and artifact levels — every action goes through the real '@/meta' functions.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { DB } from '@/data/registry';
import { buildingLevel, findItem } from '@/meta';
import { registerScreen } from '@/ui/core/registry';
import type { UiRoot } from '@/ui/core/types';
import { createUi } from '@/ui/core/ui';
import { Screen } from '@/ui/core/view';
import '@/ui/panels/crafting';
import type { SeedState } from '@/ui/harness/panels/crafting_seed';
import { makeCtx, type TestCtx } from './fixtures';

class Backdrop extends Screen {
  override backTarget = null;
  mount(): void {
    this.el.dataset.backdrop = '1';
  }
}

let ui: UiRoot | null = null;
let root: HTMLElement;

type CraftPanel = 'smith' | 'alchemist' | 'artifact';

async function open(panel: CraftPanel, tab: string, state: SeedState = 'rich'): Promise<{ ctx: TestCtx; el: HTMLElement }> {
  const ctx = await makeCtx(state);
  root = document.createElement('div');
  document.body.appendChild(root);
  registerScreen('game', (c, p) => new Backdrop(c, p));
  ui = createUi(ctx, root, { transitions: false, backHandling: false, guards: false });
  ui.show('game');
  ui.openPanel(panel, { tab });
  const el = root.querySelector<HTMLElement>(`[data-panel="${panel}"]`);
  if (!el) throw new Error('panel not mounted');
  return { ctx, el };
}

const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const q = <T extends HTMLElement = HTMLElement>(sel: string): T | null => root.querySelector<T>(sel);
function tap(sel: string): void {
  const b = q(sel);
  if (!b) throw new Error(`"${sel}" not found`);
  b.click();
}
const activeTab = (): string | undefined => q('.cr-main')?.dataset.tab;

afterEach(() => {
  ui?.dispose();
  ui = null;
  root?.remove();
});

describe('building head and tabs', () => {
  it('smith: NPC name, building level, rail with all tabs', async () => {
    await open('smith', 'aufwerten');
    const npc = DB.npcs.get(DB.hubBuildings.get('smith').npc);
    expect(q('.cr-head__name')!.textContent).toContain(npc.name);
    expect(q('.cr-head__lvl')!.textContent).toBe('Stufe 3');
    const tabs = Array.from(root.querySelectorAll<HTMLElement>('.cr-tab')).map((t) => t.dataset.tab);
    expect(tabs).toEqual(['aufwerten', 'herstellen', 'verzaubern', 'mods', 'zerlegen', 'material', 'ausbau']);
    expect(activeTab()).toBe('aufwerten');
    expect(q('[aria-label="Zurück"]')).not.toBeNull();
  });

  it('early profile: locked tabs name the unlocking level and lead to the building tab', async () => {
    await open('smith', 'verzaubern', 'early');
    expect(activeTab()).toBe('verzaubern');
    const locked = q('.cr-empty--locked')!;
    expect(locked.textContent).toMatch(/Stufe \d/);
    expect(q('.cr-tab[data-tab="verzaubern"]')!.classList.contains('is-locked')).toBe(true);
    const go = Array.from(locked.querySelectorAll('button'))[0]!;
    go.click();
    expect(activeTab()).toBe('ausbau');
  });

  it('an unbuilt alchemist opens on the building tab; building it reports the upgrade', async () => {
    const { ctx } = await open('alchemist', 'traenke', 'early');
    expect(activeTab()).toBe('ausbau');
    expect(q('.cr-head__lvl')!.textContent).toBe('Verfallen');
    tap('[data-action="upgrade-building"]');
    expect(buildingLevel(ctx.profile.profile.campaign, 'alchemist')).toBe(1);
    expect(ctx.calls.hub).toEqual([['alchemist', 1]]);
    expect(ctx.toasts.at(-1)?.style).toBe('good');
    expect(q('.cr-head__lvl')!.textContent).toBe('Stufe 1');
  });

  it('upgrade refused for lack of gold: the button is disabled and the costs show what is missing', async () => {
    const { ctx } = await open('smith', 'ausbau', 'poor');
    const btn = q<HTMLButtonElement>('[data-action="upgrade-building"]')!;
    expect(btn.disabled).toBe(true);
    expect(root.querySelectorAll('.cr-cost__row.is-missing').length).toBeGreaterThan(0);
    expect(ctx.calls.hub).toEqual([]);
  });

  it('a fully built building says so', async () => {
    await open('artifact', 'ausbau', 'max');
    expect(q('.cr-maxed')).not.toBeNull();
    expect(q('[data-action="upgrade-building"]')).toBeNull();
  });
});

describe('smith', () => {
  it('Aufwerten raises the selected worn weapon by one and pushes the loadout', async () => {
    const { ctx } = await open('smith', 'aufwerten');
    const p = ctx.profile.profile;
    const weapon = p.characters[p.activeClass!]!.equipment.weapon!;
    tap(`.cr-tile[data-uid="${weapon.uid}"]`);
    const before = weapon.upgrade;
    const gold = p.gold;
    tap('[data-action="upgrade-item"]');
    const after = findItem(ctx.profile.profile, weapon.uid)!.item;
    expect(after.upgrade).toBe(before + 1);
    expect(ctx.profile.profile.gold).toBeLessThan(gold);
    expect(ctx.calls.loadouts.length).toBe(1);
    expect(ctx.toasts.at(-1)?.text).toContain(`+${before + 1}`);
  });

  it('Verzaubern asks before replacing an existing enchantment and keeps it when cancelled', async () => {
    const { ctx } = await open('smith', 'verzaubern');
    const p = ctx.profile.profile;
    const weapon = p.characters[p.activeClass!]!.equipment.weapon!;
    expect(weapon.enchant).toBeTruthy();
    tap(`.cr-tile[data-uid="${weapon.uid}"]`);
    ctx.confirmAnswer = false;
    tap('[data-action="enchant"]');
    await flush();
    expect(ctx.confirms.length).toBe(1);
    expect(ctx.confirms[0]!.title).toBe('Verzauberung ersetzen?');
    expect(findItem(ctx.profile.profile, weapon.uid)!.item.enchant).toBe(weapon.enchant);
    ctx.confirmAnswer = true;
    const old = weapon.enchant;
    tap('[data-action="enchant"]');
    await flush();
    expect(findItem(ctx.profile.profile, weapon.uid)!.item.enchant).not.toBe(old);
    expect(ctx.calls.loadouts.length).toBe(1);
  });

  it('Zerlegen: quick selection → yield preview → confirm → items gone, materials added', async () => {
    const { ctx } = await open('smith', 'zerlegen');
    const countBefore = ctx.profile.profile.inventory.length;
    tap('[data-quick="common"]');
    expect(q('[data-yield]')).not.toBeNull();
    const salvage = q<HTMLButtonElement>('[data-action="salvage"]')!;
    expect(salvage.disabled).toBe(false);
    const n = Number(/\((\d+)\)/.exec(salvage.textContent ?? '')![1]);
    expect(n).toBeGreaterThan(0);
    salvage.click();
    await flush();
    expect(ctx.confirms.length).toBe(1);
    expect(ctx.profile.profile.inventory.length).toBe(countBefore - n);
    expect(ctx.toasts.at(-1)?.style).toBe('good');
  });

  it('Herstellen crafts an item and shows the reveal', async () => {
    const { ctx } = await open('smith', 'herstellen');
    const before = ctx.profile.profile.inventory.length;
    const craftBtn = q<HTMLButtonElement>('[data-action="craft"]')!;
    expect(craftBtn.disabled).toBe(false);
    craftBtn.click();
    expect(ctx.calls.progress.length).toBe(1);
    expect((ctx.calls.progress[0] as { p: string }).p).toBe('craft');
    // either a new item (reveal) or a material / consumable recipe at the top of the list
    if (ctx.profile.profile.inventory.length > before) expect(q('.cr-reveal')).not.toBeNull();
  });
});

describe('alchemist', () => {
  it('Tränke: equipping another potion changes the character and pushes the loadout', async () => {
    const { ctx } = await open('alchemist', 'traenke');
    const p = ctx.profile.profile;
    const classId = p.activeClass!;
    const current = p.characters[classId]!.potion;
    const row = Array.from(root.querySelectorAll<HTMLElement>('.cr-row[data-row]')).find((r) => r.dataset.row !== current && !r.classList.contains('is-dim'))!;
    expect(row).toBeDefined();
    row.click();
    const eq = q<HTMLButtonElement>('[data-action="equip-potion"]')!;
    expect(eq.disabled).toBe(false);
    eq.click();
    expect(ctx.profile.profile.characters[classId]!.potion).toBe(row.dataset.row);
    expect(ctx.calls.loadouts.length).toBe(1);
  });

  it('Elixiere: queueing fills a slot up to the limit', async () => {
    const { ctx } = await open('alchemist', 'elixiere');
    const filled = root.querySelectorAll('.cr-slot.is-filled').length;
    expect(filled).toBe(ctx.profile.profile.activeElixirs.length);
    const row = q('.cr-row:not(.is-active):not(.is-dim)');
    if (!row) return; // nothing else in stock
    row.click();
    tap('[data-action="queue-elixir"]');
    expect(ctx.profile.profile.activeElixirs.length).toBe(filled + 1);
    expect(root.querySelectorAll('.cr-slot.is-filled').length).toBe(filled + 1);
  });

  it('Elixiere are locked on an early profile', async () => {
    await open('alchemist', 'elixiere', 'early');
    // unbuilt building → opens on the building tab, the elixir tab is marked as locked
    expect(q('.cr-tab[data-tab="elixiere"]')!.classList.contains('is-locked')).toBe(true);
  });
});

describe('artifact master', () => {
  it('Identifizieren pays the cost and reveals the artifact', async () => {
    const { ctx } = await open('artifact', 'identifizieren');
    const unknownBefore = ctx.profile.profile.inventory.filter((i) => i.artifact && i.identified === false).length;
    tap('[data-action="identify"]');
    const unknownAfter = ctx.profile.profile.inventory.filter((i) => i.artifact && i.identified === false).length;
    expect(unknownAfter).toBe(unknownBefore - 1);
    expect(q('.cr-reveal')).not.toBeNull();
  });

  it('Verbessern raises the artifact level', async () => {
    const { ctx } = await open('artifact', 'verbessern');
    const uid = q('.cr-tile.is-selected')!.dataset.uid!;
    const before = findItem(ctx.profile.profile, uid)!.item.artifactLevel ?? 0;
    tap('[data-action="upgrade-artifact"]');
    expect(findItem(ctx.profile.profile, uid)!.item.artifactLevel).toBe(before + 1);
    expect(ctx.toasts.at(-1)?.style).toBe('good');
  });

  it('Resonanzen lists active, ready and hint pairs; the empty profile explains itself', async () => {
    await open('artifact', 'resonanzen');
    expect(root.querySelectorAll('.cr-pair').length).toBeGreaterThan(0);
    expect(root.querySelectorAll('.cr-row.is-dim').length).toBeGreaterThan(0);
    ui?.dispose();
    root.remove();
    await open('artifact', 'resonanzen', 'empty');
    expect(q('.cr-empty')!.textContent!.length).toBeGreaterThan(20);
  });
});
