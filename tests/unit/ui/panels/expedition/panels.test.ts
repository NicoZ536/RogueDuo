// @vitest-environment happy-dom
/**
 * DOM tests for the expedition panels on the real UI root + real ProfileStore + the scripted GameClient
 * stand-in: the portal step flow and start / co-op handshake, the portal upgrade, journal claims (with the
 * hub-only rule), the map in hub and expedition, and the co-op overview.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { DB } from '@/data/registry';
import { applyProgress, applyReward, buildingLevel, buildingViews } from '@/meta';
import { Rng } from '@/shared/rng';
import { registerScreen } from '@/ui/core/registry';
import type { UiRoot } from '@/ui/core/types';
import { createUi } from '@/ui/core/ui';
import { Panel, Screen } from '@/ui/core/view';
import '@/ui/panels/expedition';
import { makeCtx, type CtxOptions, type TestCtx } from './fixtures';

class Backdrop extends Screen {
  override backTarget = null;
  mount(): void {
    this.el.dataset.backdrop = '1';
  }
}

let ui: UiRoot | null = null;
let root: HTMLElement;

async function open(panel: string, o: CtxOptions & { params?: Record<string, unknown>; before?: (ctx: TestCtx) => void } = {}): Promise<{ ctx: TestCtx; el: HTMLElement }> {
  const ctx = await makeCtx(o);
  o.before?.(ctx);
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

const $ = <T extends HTMLElement = HTMLElement>(el: ParentNode, sel: string): T => {
  const found = el.querySelector<T>(sel);
  if (!found) throw new Error(`"${sel}" not found`);
  return found;
};
const tap = (el: ParentNode, sel: string): void => $(el, sel).click();
const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const isOpen = (panel: string): boolean => !!root.querySelector(`.rd-panelhost:not(.is-leaving) [data-panel="${panel}"]`);

afterEach(() => {
  ui?.dispose();
  ui = null;
  root?.remove();
});

describe('portal', () => {
  it('walks Gebiet → Expedition → Schwierigkeit → Modifikatoren → Aufbruch', async () => {
    const { el } = await open('portal', { role: 'solo', params: { step: 'region' } });
    expect(el.querySelectorAll('.rdx-region').length).toBe(DB.regions.size);
    expect(el.querySelector('.rdx-step.is-active')?.getAttribute('data-step')).toBe('region');
    for (const step of ['expedition', 'difficulty', 'modifiers', 'summary']) {
      tap(el, '[data-role="next"]');
      expect(el.querySelector('.rdx-step.is-active')?.getAttribute('data-step')).toBe(step);
    }
    expect($(el, '[data-role="depart"]').textContent).toContain('Aufbrechen');
  });

  it('a locked region shows its reason instead of "Weiter"', async () => {
    const { el } = await open('portal', { role: 'solo', params: { step: 'region' } });
    tap(el, '.rdx-region.is-locked');
    expect(el.querySelector('[data-role="next"]')).toBeNull();
    expect($(el, '.rdx-locknote').textContent).toMatch(/versiegelt/i);
  });

  it('solo: "Aufbrechen" requests the expedition and the portal closes when it starts', async () => {
    const { ctx, el } = await open('portal', { role: 'solo', params: { step: 'summary' } });
    tap(el, '[data-role="depart"]');
    const game = ctx.game!;
    expect(game.calls).toContain('requestExpedition');
    expect(game.lastSetup?.seed).toBeGreaterThan(0);
    expect(game.lastSetup?.regionId).toBeTruthy();
    expect(game.run.scene).toBe(game.lastSetup!.regionId);
    await flush();
    expect(isOpen('portal')).toBe(false);
  });

  it('co-op: the own proposal waits for the partner and can be withdrawn', async () => {
    const { ctx, el } = await open('portal', { role: 'host', partnerScript: 'idle', params: { step: 'summary' } });
    const game = ctx.game!;
    expect($(el, '[data-role="depart"]').textContent).toContain('vorschlagen');
    tap(el, '[data-role="depart"]');
    expect(game.proposal?.by).toBe(0);
    expect(game.proposal?.ready).toEqual([true, false]);
    expect(el.textContent).toContain('Warte auf Kael');
    tap(el, '[data-role="withdraw"]');
    expect(game.calls).toContain('cancelProposal');
    expect(game.proposal).toBeNull();
    expect(el.querySelector('[data-role="depart"]')).not.toBeNull();
  });

  it('co-op: a declined proposal is reported', async () => {
    const { ctx, el } = await open('portal', { role: 'host', partnerScript: 'decline', params: { step: 'summary' } });
    tap(el, '[data-role="depart"]');
    expect(ctx.game!.proposal).toBeNull();
    expect(ctx.toasts.some((t) => t.text.includes('abgelehnt'))).toBe(true);
  });

  it("co-op: the partner's proposal is shown and confirming starts the expedition", async () => {
    const { ctx, el } = await open('portal', { role: 'client', params: { step: 'region' } });
    const game = ctx.game!;
    const region = DB.regions.all().slice().sort((a, b) => a.order - b.order)[0]!;
    game.partnerPropose({ regionId: region.id, expeditionId: region.expeditions[0]!.id, difficulty: DB.difficulties.all()[0]!.id, modifiers: [], seed: 99, ngPlus: false });
    expect(el.querySelector('.rdx-step.is-active')?.getAttribute('data-step')).toBe('summary');
    expect(el.textContent).toContain('Vorschlag von Kael');
    tap(el, '[data-role="confirm"]');
    expect(game.calls).toContain('cmd:ready:true');
    expect(game.run.scene).toBe(region.id);
    await flush();
    expect(isOpen('portal')).toBe(false);
  });

  it('declining the partner\'s proposal cancels it for both', async () => {
    const { ctx, el } = await open('portal', { role: 'host' });
    const region = DB.regions.all().slice().sort((a, b) => a.order - b.order)[0]!;
    ctx.game!.partnerPropose({ regionId: region.id, expeditionId: region.expeditions[0]!.id, difficulty: DB.difficulties.all()[0]!.id, modifiers: [], seed: 7, ngPlus: false });
    tap(el, '[data-role="decline"]');
    expect(ctx.game!.calls).toContain('cancelProposal');
    expect(ctx.game!.proposal).toBeNull();
  });

  it('the building upgrade goes through the meta layer and tells the session', async () => {
    const { ctx, el } = await open('portal', {
      seed: 'fresh',
      params: { view: 'upgrade' },
      before: (c) => {
        // pay for the next level through the meta layer (fresh profiles cannot afford it)
        c.profile.update('all', (p) => {
          const next = buildingViews(p).find((v) => v.def.id === 'portal')!.next!;
          if (next.requiresFlag) applyProgress(p, { p: 'flag', flag: next.requiresFlag });
          applyReward(p, { gold: next.cost.gold ?? 0, materials: { ...(next.cost.materials ?? {}) } }, new Rng(1));
        });
      },
    });
    const before = buildingLevel(ctx.profile.profile.campaign, 'portal');
    const btn = $<HTMLButtonElement>(el, '[data-role="upgrade"]');
    expect(btn.disabled).toBe(false);
    btn.click();
    await flush();
    await flush();
    expect(ctx.confirms.length).toBe(1);
    expect(buildingLevel(ctx.profile.profile.campaign, 'portal')).toBe(before + 1);
    expect(ctx.game!.calls).toContain(`hubUpgrade:portal:${before + 1}`);
    expect(ctx.toasts.some((t) => t.style === 'good' && t.text.includes('ausgebaut'))).toBe(true);
  });

  it('a story-gated upgrade explains why it is blocked', async () => {
    const { ctx, el } = await open('portal', { params: { view: 'upgrade' } });
    const view = buildingViews(ctx.profile.profile).find((v) => v.def.id === 'portal')!;
    if (!view.next || view.canUpgrade) return;
    expect(el.textContent).toContain(view.blocked!);
  });

  it('without a session the summary explains where expeditions start', async () => {
    const { el } = await open('portal', { noGame: true, params: { step: 'summary' } });
    expect(el.querySelector('[data-role="depart"]')).toBeNull();
    expect(el.textContent).toContain('Hauptmenü');
  });
});

describe('journal', () => {
  it('claims a ready quest with reward toasts and a loadout push', async () => {
    const { ctx, el } = await open('quests', { params: { tab: 'main' } });
    const row = el.querySelector<HTMLElement>('.rdx-quest.is-claim');
    expect(row).not.toBeNull();
    const id = row!.dataset.id!;
    row!.click();
    const goldBefore = ctx.profile.profile.gold;
    tap(el, '[data-role="claim"]');
    expect(ctx.toasts.some((t) => t.style === 'good')).toBe(true);
    expect(ctx.profile.profile.gold).toBeGreaterThanOrEqual(goldBefore);
    expect(ctx.game!.calls).toContain('updateLoadout');
    expect(el.querySelector(`.rdx-quest.is-claim[data-id="${id}"]`)).toBeNull();
  });

  it('refuses claims during an expedition', async () => {
    const { ctx, el } = await open('quests', {
      params: { tab: 'main' },
      before: (c) => {
        const region = DB.regions.all().slice().sort((a, b) => a.order - b.order)[1]!;
        c.game!.startExpedition({ regionId: region.id, expeditionId: 'free', difficulty: DB.difficulties.all()[0]!.id, modifiers: [], seed: 1, ngPlus: false }, { rooms: 2 });
      },
    });
    el.querySelector<HTMLElement>('.rdx-quest.is-claim')?.click();
    const claim = el.querySelector<HTMLButtonElement>('[data-role="claim"]');
    expect(claim?.disabled).toBe(true);
    expect(el.textContent).toContain('Letzten Zuflucht');
    void ctx;
  });

  it('every tab renders content or a friendly empty state', async () => {
    const { el } = await open('quests', { seed: 'fresh', params: { tab: 'main' } });
    for (const tab of ['side', 'coop', 'bounty', 'achievements', 'main']) {
      tap(el, `.rd-tab[data-tab="${tab}"]`);
      const main = $(el, '.rdx-main');
      expect(main.children.length).toBeGreaterThan(0);
      expect(main.textContent!.length).toBeGreaterThan(10);
    }
  });
});

describe('map', () => {
  it('shows a hint in the hub', async () => {
    const { el } = await open('map');
    expect(el.querySelector('.rdx-empty')).not.toBeNull();
    expect(el.querySelector('.rdx-node')).toBeNull();
  });

  it('draws the running expedition with current, visited and choice nodes', async () => {
    const { ctx, el } = await open('map', {
      before: (c) => {
        const region = DB.regions.all().slice().sort((a, b) => a.order - b.order)[1]!;
        const mods = DB.modifiers.all().slice(0, 2).map((m) => m.id);
        c.game!.startExpedition({ regionId: region.id, expeditionId: region.expeditions[0]!.id, difficulty: DB.difficulties.all()[0]!.id, modifiers: mods, seed: 4242, ngPlus: false }, { rooms: 3, phase: 'choice' });
      },
    });
    const map = ctx.game!.run.expedition!.map;
    expect(el.querySelectorAll('.rdx-node').length).toBe(map.nodes.length);
    expect(el.querySelectorAll('.rdx-node.is-current').length).toBe(1);
    expect(el.querySelectorAll('.rdx-node.is-choice').length).toBe(map.choices.length);
    expect(el.querySelectorAll('.rdx-modrow').length).toBe(2);
  });
});

describe('co-op overview', () => {
  it('shows both players and opens the co-op talent tree', async () => {
    let opened: unknown = null;
    const { el } = await open('coop', {
      params: { tab: 'bond' },
      before: () => {
        // stand-in for the skill-tree panel of another folder: record the params it is opened with
        registerScreen('game', (c, p) => new Backdrop(c, p));
      },
    });
    expect(el.textContent).toContain('Lyra');
    expect(el.textContent).toContain('Kael');
    const { registerPanel } = await import('@/ui/core/registry');
    registerPanel('skilltree', (c, p) => {
      opened = p;
      return new (class extends Panel {
        mount(): void {}
      })(c, p);
    });
    tap(el, '[data-role="open-tree"]');
    expect(opened).toEqual({ tree: 'coop' });
  });

  it('lists the synergy codex with the possible ones for this duo', async () => {
    const { el } = await open('coop', { params: { tab: 'synergies' } });
    const rows = el.querySelectorAll('.rdx-main .rd-listrow');
    expect(rows.length).toBeGreaterThan(0);
    const all = el.querySelectorAll<HTMLButtonElement>('.rd-seg__opt');
    if (all.length > 1) {
      all[all.length - 1]!.click();
      expect(el.querySelectorAll('.rdx-main .rd-listrow').length).toBe(DB.synergies.size);
    }
  });

  it('soul acts tab lists every soul act', async () => {
    const { el } = await open('coop', { params: { tab: 'acts' } });
    expect(el.querySelectorAll('.rdx-main .rd-listrow').length).toBeGreaterThanOrEqual(DB.soulActs.size);
  });
});
