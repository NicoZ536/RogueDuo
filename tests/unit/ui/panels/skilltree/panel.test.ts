// @vitest-environment happy-dom
/**
 * DOM tests for the 'skilltree' panel on the real UI root + real ProfileStore: rail, node selection, detail sheet,
 * learn / unlearn, respec confirmation, read-only mode, loadout picker, builds and the filter.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DB } from '@/data/registry';
import { treeView, treesOfPool } from '@/meta';
import { registerScreen } from '@/ui/core/registry';
import type { UiRoot } from '@/ui/core/types';
import { createUi } from '@/ui/core/ui';
import { Screen } from '@/ui/core/view';
import '@/ui/panels/skilltree';
import type { MockScene } from '@/ui/harness/panels/inventorySeed';
import { holdRepeat } from '@/ui/panels/skilltree/detail';
import { makeCtx, type TestCtx } from './fixtures';

class Backdrop extends Screen {
  override backTarget = null;
  mount(): void {
    this.el.dataset.backdrop = '1';
  }
}

let ui: UiRoot | null = null;
let root: HTMLElement;

async function open(o: { scene?: MockScene | null; role?: 'host'; params?: Record<string, unknown>; seed?: 'rich' | 'light' | false } = {}): Promise<{ ctx: TestCtx; el: HTMLElement }> {
  const ctx = await makeCtx({ scene: o.scene === undefined ? 'hub' : o.scene, role: o.role, seed: o.seed });
  root = document.createElement('div');
  document.body.appendChild(root);
  registerScreen('game', (c, p) => new Backdrop(c, p));
  ui = createUi(ctx, root, { transitions: false, backHandling: false, guards: false });
  ui.show('game');
  ui.openPanel('skilltree', { classId: 'paladin', ...(o.params ?? {}) });
  const el = root.querySelector<HTMLElement>('[data-panel="skilltree"]');
  if (!el) throw new Error('panel not mounted');
  return { ctx, el };
}

const $ = <T extends Element = HTMLElement>(el: ParentNode, sel: string): T => {
  const x = el.querySelector<T>(sel as never);
  if (!x) throw new Error(`"${sel}" not found`);
  return x as T;
};
const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

afterEach(() => {
  ui?.dispose();
  ui = null;
  root?.remove();
});

describe('skilltree panel', () => {
  it('renders the rail with all four groups and the class tree nodes', async () => {
    const { el } = await open();
    expect([...el.querySelectorAll<HTMLElement>('.st-pooltab')].map((g) => g.dataset.pool)).toEqual(['class', 'character', 'permanent', 'coop']);
    expect(el.querySelectorAll('.st-treelist .st-tab').length).toBe(6);
    expect($(el, '.st-tab.is-active').dataset.tree).toBe('paladin_class');
    expect(el.querySelectorAll('.st-node[data-node]').length).toBe(DB.talentTrees.get('paladin_class').nodes.length);
    // the pool chip always shows the free points of the current pool
    expect($(el, '.st-pool').textContent).toMatch(/frei/);
    // the loadout bar: 3 skills + ultimate + soul act
    expect(el.querySelectorAll('.st-slot').length).toBe(5);
  });

  it('opens the shared co-op tree from a pool id', async () => {
    const { el } = await open({ params: { tree: 'coop' }, role: 'host' });
    expect($(el, '.st-pooltab.is-active').dataset.pool).toBe('coop');
    expect(el.querySelectorAll('.st-node[data-node]').length).toBe(treesOfPool('coop')[0]!.nodes.length);
    // a pool with a single tree gives its list column back to the canvas
    expect($(el, '.st-treelist').hidden).toBe(true);
    expect($(el, '.st-treeinfo').textContent).toContain('geteilt');
  });

  it('switches trees from the rail', async () => {
    const { el } = await open();
    $<HTMLButtonElement>(el, '.st-tab[data-tree="pa_licht"]').click();
    expect($(el, '.st-tab.is-active').dataset.tree).toBe('pa_licht');
    expect(el.querySelectorAll('.st-node[data-state="excluded"]').length).toBeGreaterThan(0);
    // changing the pool and back returns to the tree that was open
    $<HTMLButtonElement>(el, '.st-pooltab[data-pool="permanent"]').click();
    expect($(el, '.st-pooltab.is-active').dataset.pool).toBe('permanent');
    $<HTMLButtonElement>(el, '.st-pooltab[data-pool="class"]').click();
    expect($(el, '.st-tab.is-active').dataset.tree).toBe('pa_licht');
  });

  it('selects a node, shows its details and learns a rank', async () => {
    const { ctx, el } = await open({ params: { tree: 'pa_licht' } });
    const id = treeView(ctx.profile.profile, 'pa_licht').find((v) => v.state === 'available')!.node.id;
    const before = ctx.profile.profile.characters.paladin!.talents[id] ?? 0;
    $<HTMLButtonElement>(el, `.st-node[data-node="${id}"]`).click();
    const sheet = $(el, '.st-sheet');
    expect(sheet.classList.contains('is-open')).toBe(true);
    expect(sheet.dataset.sheet).toBe('node');
    expect($(sheet, '.st-detail__name').textContent).toBe(DB.talentTrees.get('pa_licht').nodes.find((n) => n.id === id)!.name);
    $<HTMLButtonElement>(sheet, '.st-detail__learn').click();
    expect(ctx.profile.profile.characters.paladin!.talents[id]).toBe(before + 1);
    expect(ctx.game!.loadouts.length).toBe(1);
  });

  it('explains a locked node instead of learning it', async () => {
    const { ctx, el } = await open({ params: { tree: 'pa_licht' } });
    const locked = treeView(ctx.profile.profile, 'pa_licht').find((v) => v.state === 'locked')!;
    $<HTMLButtonElement>(el, `.st-node[data-node="${locked.node.id}"]`).click();
    const learn = $<HTMLButtonElement>(el, '.st-detail__learn');
    expect(learn.getAttribute('aria-disabled')).toBe('true');
    expect($(el, '.st-detail__why').textContent).toContain(locked.reason!);
    learn.click();
    expect(ctx.toasts.at(-1)?.text).toBe(locked.reason);
    expect(ctx.profile.profile.characters.paladin!.talents[locked.node.id] ?? 0).toBe(0);
    expect(el.querySelectorAll('.st-req.is-unmet').length).toBeGreaterThan(0);
  });

  it('shows the ability preview for a mod node', async () => {
    const { el } = await open({ params: { tree: 'paladin_mods', node: 'pam_lanze_sonnenspeer' } });
    expect($(el, '.st-sheet').classList.contains('is-open')).toBe(true);
    expect(el.querySelector('.st-preview')).not.toBeNull();
    expect(el.querySelectorAll('.st-alts .st-alt').length).toBeGreaterThan(0);
  });

  it('asks before a reset and shows the cost (first reset free)', async () => {
    const { ctx, el } = await open({ params: { tree: 'pa_licht' } });
    ctx.confirmAnswer = false;
    $<HTMLButtonElement>(el, '.st-top__reset').click();
    await flush();
    expect(ctx.confirms.at(-1)?.text).toContain('kostenlos');
    expect(Object.keys(ctx.profile.profile.characters.paladin!.talents).some((id) => id.startsWith('pal_'))).toBe(true);
    ctx.confirmAnswer = true;
    $<HTMLButtonElement>(el, '.st-top__reset').click();
    await flush();
    await flush();
    const left = DB.talentTrees.get('pa_licht').nodes.filter((n) => (ctx.profile.profile.characters.paladin!.talents[n.id] ?? 0) > 0);
    expect(left).toEqual([]);
  });

  it('hides the reset for the legacy tree', async () => {
    const { el } = await open({ params: { tree: 'permanent' } });
    expect($(el, '.st-top__reset').hidden).toBe(true);
    expect($(el, '.st-top__static').hidden).toBe(false);
  });

  it('is read-only in combat with a hint', async () => {
    const { ctx, el } = await open({ scene: 'combat', params: { tree: 'pa_licht' } });
    expect($(el, '.st-banner').hidden).toBe(false);
    const id = treeView(ctx.profile.profile, 'pa_licht').find((v) => v.state === 'available')!.node.id;
    $<HTMLButtonElement>(el, `.st-node[data-node="${id}"]`).click();
    $<HTMLButtonElement>(el, '.st-detail__learn').click();
    expect(ctx.toasts.at(-1)?.text).toContain('Zuflucht');
    expect(ctx.game!.loadouts.length).toBe(0);
  });

  it('opens the ability picker from a loadout slot', async () => {
    const { el } = await open();
    $<HTMLButtonElement>(el, '.st-slot[data-slot="skill0"]').click();
    const sheet = $(el, '.st-sheet');
    expect(sheet.dataset.sheet).toBe('picker');
    expect(sheet.querySelectorAll('.st-pick').length).toBeGreaterThan(0);
    expect(sheet.querySelector('.st-pick.is-locked')).not.toBeNull();
  });

  it('lists the saved builds', async () => {
    const { el } = await open();
    $<HTMLButtonElement>(el, '.st-top__builds').click();
    expect($(el, '.st-sheet').dataset.sheet).toBe('builds');
    expect(el.querySelectorAll('.st-pick[data-build]:not([data-build="new"])').length).toBe(2);
  });

  it('highlights nodes by kind', async () => {
    const { el } = await open({ params: { tree: 'pa_licht' } });
    $<HTMLButtonElement>(el, '[aria-label="Talente hervorheben"]').click();
    $<HTMLButtonElement>(el, '.st-kindchip[data-kind="synergy"]').click();
    const n = DB.talentTrees.get('pa_licht').nodes.filter((x) => x.kind === 'synergy').length;
    expect(el.querySelectorAll('.st-node.is-match').length).toBe(n);
    expect($(el, '.st-filterchip').hidden).toBe(false);
  });

  it('explains the empty class group without a character', async () => {
    const { ctx, el } = await open({ seed: false });
    expect($(el, '.st-treelist__note').textContent).toContain('Charakter');
    $<HTMLButtonElement>(el, '.st-pooltab[data-pool="class"]').click();
    expect(ctx.toasts.at(-1)?.text).toContain('Charakter');
  });
});

describe('holdRepeat', () => {
  it('steps once per tap, repeats while held, stops when the step refuses and swallows the final click', () => {
    vi.useFakeTimers();
    try {
      const btn = document.createElement('button');
      let n = 0;
      const off = holdRepeat(btn, () => ++n < 4, 450, 170);
      btn.click();
      expect(n).toBe(1);
      btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      vi.advanceTimersByTime(449);
      expect(n).toBe(1);
      vi.advanceTimersByTime(3000);
      expect(n).toBe(4);
      btn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
      btn.click();
      expect(n).toBe(4);
      off();
    } finally {
      vi.useRealTimers();
    }
  });
});
