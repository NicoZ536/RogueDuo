// @vitest-environment happy-dom
/**
 * DOM tests for the 'library', 'trophy' and 'training' panels on the real UI root + real ProfileStore: tabs and
 * gating, the upgrade flow, reading mode / back, cutscene replay hook, achievement / bounty claims, cosmetics and
 * the training hall controls (commands, scene requests, live meter).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DB } from '@/data/registry';
import { addItem } from '@/meta';
import { registerScreen } from '@/ui/core/registry';
import type { UiRoot } from '@/ui/core/types';
import { createUi } from '@/ui/core/ui';
import { Screen } from '@/ui/core/view';
import { setCutsceneReplayHook } from '@/ui/panels/codex';
import { makeCtx, type TestCtx } from './fixtures';
import type { CodexSeed } from '@/ui/harness/panels/codexSeed';
import type { RunState } from '@/sim/api';

class Backdrop extends Screen {
  override backTarget = null;
  mount(): void {
    this.el.dataset.backdrop = '1';
  }
}

let ui: UiRoot | null = null;
let root: HTMLElement;

async function open(panel: 'library' | 'trophy' | 'training', o: { seed?: CodexSeed; scene?: RunState['scene'] | null; stuck?: boolean; tab?: string } = {}): Promise<{ ctx: TestCtx; el: HTMLElement }> {
  const ctx = await makeCtx({ seed: o.seed, scene: o.scene === undefined ? 'hub' : o.scene, stuck: o.stuck });
  root = document.createElement('div');
  document.body.appendChild(root);
  registerScreen('game', (c, p) => new Backdrop(c, p));
  ui = createUi(ctx, root, { transitions: false, backHandling: false, guards: false });
  ctx.toast = (text, style) => void ctx.toasts.push({ text, style });
  ui.show('game');
  ui.openPanel(panel, o.tab ? { tab: o.tab } : {});
  const el = root.querySelector<HTMLElement>(`[data-panel="${panel}"]`);
  if (!el) throw new Error('panel not mounted');
  return { ctx, el };
}

const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const tabView = (el: HTMLElement): string | undefined => el.querySelector<HTMLElement>('[data-tabview]')?.dataset.tabview;
function tap(el: Element | null | undefined): void {
  if (!el) throw new Error('element not found');
  (el as HTMLElement).click();
}
function btn(el: ParentNode, text: string): HTMLButtonElement {
  const b = Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find((x) => x.textContent?.includes(text));
  if (!b) throw new Error(`button "${text}" not found`);
  return b;
}

afterEach(() => {
  setCutsceneReplayHook(null);
  ui?.dispose();
  ui = null;
  root?.remove();
  vi.useRealTimers();
});

describe('trophy hall: collection and banners', () => {
  it('shows found pieces in rarity colour with their source, the others as silhouettes', async () => {
    const { ctx, el } = await open('trophy', { tab: 'sammlung', seed: 'rich' });
    const u = DB.uniques.all().find((x) => !x.set && !(ctx.profile.profile.collection ?? []).includes(x.id))!;
    expect(el.querySelector(`[data-item="${u.id}"]`)!.textContent).toContain('???');
    ctx.profile.update('inventory', (p) => void addItem(p, { uid: 'x1', base: u.base, rarity: u.rarity, ilvl: 1, plus: 0, affixes: [], unique: u.id } as never));
    await flush();
    const tile = el.querySelector<HTMLElement>(`[data-item="${u.id}"]`)!;
    expect(tile.classList.contains('is-owned')).toBe(true);
    expect(tile.textContent).toContain(u.name);
    tap(tile);
    expect(root.textContent).toContain(u.lore);
    expect(root.textContent).toContain('Fundort');
    tap(btn(el, 'Artefakte'));
    expect(el.querySelectorAll('[data-item]').length).toBe(DB.artifacts.size);
  });

  it('stays closed until the hall exists', async () => {
    const { el } = await open('trophy', { tab: 'sammlung', seed: 'fresh' });
    expect(el.querySelector('[data-item]')).toBeNull();
    expect(el.textContent).toContain('Trophäenhalle Stufe');
  });

  it('hangs owned banners on the wall', async () => {
    const { ctx, el } = await open('trophy', { tab: 'trophaeen', seed: 'rich' });
    ctx.profile.update('all', (p) => void (p.cosmetics.owned = ['cos_banner_zuflucht']));
    await flush();
    expect(Array.from(el.querySelectorAll<HTMLElement>('.rd-cx-hung'), (b) => b.dataset.cosmetic)).toEqual(['cos_banner_zuflucht']);
    expect(el.querySelector('[data-banner="banner_zuflucht"] svg')).not.toBeNull();
  });
});

describe('library panel', () => {
  it('opens on the chronicle with a readable entry, NPC title and a level chip', async () => {
    const { el } = await open('library');
    expect(tabView(el)).toBe('chronik');
    expect(root.querySelector('.rd-window__head')!.textContent).toContain('Archivarin Selma');
    expect(root.querySelector('.rd-cx-levelchip')!.textContent).toContain('Stufe 3');
    expect(el.querySelector('.rd-cx-reader__title')!.textContent!.length).toBeGreaterThan(0);
    expect(el.querySelectorAll('.rd-cx-row').length).toBeGreaterThan(0);
  });

  it('reading mode hides the rail; back returns to the list', async () => {
    const { el } = await open('library');
    const body = el.querySelector<HTMLElement>('.rd-cx') ?? el;
    tap(el.querySelector('[aria-label="Lesemodus"]'));
    expect(body.classList.contains('rd-cx--focus')).toBe(true);
    tap(root.querySelector('.rd-window__head [aria-label="Zurück"]'));
    expect(body.classList.contains('rd-cx--focus')).toBe(false);
    expect(root.querySelector('[data-panel="library"]')).not.toBeNull();
  });

  it('a locked entry explains where to find it', async () => {
    const { el } = await open('library');
    tap(el.querySelector('.rd-cx-row.is-dim'));
    expect(el.querySelector('.rd-cx-locked')!.textContent).toMatch(/Noch nicht|Gefunden, aber/);
  });

  it('bestiary shows a seen enemy with portrait, attacks and weakness section; unseen ones as ???', async () => {
    const { el } = await open('library', { tab: 'bestiarium', seed: 'mid' });
    expect(el.querySelector('.rd-cx-beast__head')).not.toBeNull();
    expect(el.querySelector('.rd-cx-portrait')).not.toBeNull();
    // library level 2 in the mid seed: weaknesses are gated
    expect(el.querySelector('.rd-cx-beast__gate')!.textContent).toContain('Bibliothek Stufe 3');
    // open region groups until one lists an enemy the players have not met
    for (const key of Array.from(el.querySelectorAll<HTMLElement>('.rd-cx-acc__head')).map((h) => h.dataset.group)) {
      if (el.querySelector('.rd-cx-row.is-dim')) break;
      el.querySelector<HTMLElement>(`.rd-cx-acc__head[data-group="${key}"]:not(.is-open)`)?.click();
    }
    tap(el.querySelector('.rd-cx-row.is-dim'));
    expect(el.querySelector('.rd-cx-locked .rd-h2')!.textContent).toBe('???');
  });

  it('cutscenes: transcript always, replay button only with the app hook', async () => {
    let { el } = await open('library', { tab: 'sequenzen' });
    expect(el.querySelector('.rd-cx-transcript')).not.toBeNull();
    expect(() => btn(el, 'Ansehen')).toThrow();
    ui?.dispose();
    root.remove();
    const played: string[] = [];
    setCutsceneReplayHook((_c, id) => void played.push(id));
    ({ el } = await open('library', { tab: 'sequenzen' }));
    tap(btn(el, 'Ansehen'));
    await flush();
    expect(played.length).toBe(1);
  });

  it('upgrade: confirm, pay through meta, report to the session, toast', async () => {
    const { ctx, el } = await open('library', { tab: 'ausbau' });
    const before = ctx.profile.profile.campaign.hubLevels.library;
    tap(el.querySelector('[data-action="upgrade"]'));
    await flush();
    await flush();
    expect(ctx.confirms.length).toBe(1);
    expect(ctx.profile.profile.campaign.hubLevels.library).toBe(before + 1);
    expect(ctx.game!.calls).toContain(`reportHubUpgrade:library:${before + 1}`);
    expect(ctx.game!.calls.some((c) => c.startsWith('updateLoadout:'))).toBe(true);
    expect(ctx.toasts.some((t) => t.style === 'good' && t.text.includes('Bibliothek ausgebaut'))).toBe(true);
  });

  it('upgrade declined changes nothing; a blocked upgrade explains itself', async () => {
    const { ctx, el } = await open('library', { tab: 'ausbau', seed: 'fresh' });
    ctx.confirmAnswer = false;
    const before = ctx.profile.profile.campaign.hubLevels.library;
    tap(el.querySelector('[data-action="upgrade"]'));
    await flush();
    expect(ctx.profile.profile.campaign.hubLevels.library).toBe(before);
    // the fresh profile cannot pay: no confirm, a German reason instead
    expect(ctx.confirms.length).toBe(0);
    expect(ctx.toasts.at(-1)?.style).toBe('bad');
  });

  it('a fresh profile gets friendly empty states', async () => {
    const { el } = await open('library', { tab: 'chronik', seed: 'fresh' });
    expect(el.querySelector('.rd-cx-empty')!.textContent).toContain('Noch nichts gefunden');
  });
});

describe('trophy panel', () => {
  it('wall: owned and empty plaques; tapping opens a sheet with difficulty and best time', async () => {
    const { el } = await open('trophy');
    expect(tabView(el)).toBe('trophaeen');
    expect(el.querySelectorAll('.rd-cx-plaque.is-owned').length).toBeGreaterThan(0);
    tap(el.querySelector('.rd-cx-plaque.is-owned'));
    const sheet = root.querySelector('.rd-sheet');
    expect(sheet).not.toBeNull();
    expect(sheet!.textContent).toContain('Höchste Schwierigkeit');
    expect(sheet!.textContent).toContain('Bestzeit');
  });

  it('achievements: claiming grants the reward through meta and pushes the loadout', async () => {
    const { ctx, el } = await open('trophy', { tab: 'erfolge' });
    const claim = el.querySelector<HTMLButtonElement>('[data-claim]')!;
    const id = claim.dataset.claim!;
    tap(claim);
    await flush();
    expect(ctx.toasts.some((t) => t.style === 'loot')).toBe(true);
    expect(el.querySelector(`[data-claim="${id}"]`)).toBeNull();
    expect(ctx.game!.calls.some((c) => c.startsWith('updateLoadout:'))).toBe(true);
  });

  it('cosmetics: equip an owned piece, locked pieces explain how to unlock them', async () => {
    const { ctx, el } = await open('trophy', { tab: 'zierwerk' });
    tap(el.querySelector('.rd-cx-row.is-dim'));
    expect(el.querySelector('.rd-cx-cosmetic__unlock')!.textContent).toContain('So schaltet ihr es frei');
    expect(el.querySelector('[data-action="equip"]')).toBeNull();
    const ownedRow = Array.from(el.querySelectorAll<HTMLElement>('.rd-cx-row:not(.is-dim)')).find((r) => !r.textContent?.includes('Angelegt') && !r.dataset.row?.startsWith('cos_banner'))!;
    tap(ownedRow);
    tap(el.querySelector('[data-action="equip"]'));
    await flush();
    const equipped = Object.values(ctx.profile.profile.cosmetics.equipped);
    expect(equipped).toContain(ownedRow.dataset.row);
    expect(ctx.game!.calls.some((c) => c.startsWith('updateLoadout:'))).toBe(true);
  });

  it('bounties: claim a fulfilled bounty', async () => {
    const { ctx, el } = await open('trophy', { tab: 'kopfgelder' });
    const claim = el.querySelector<HTMLButtonElement>('[data-claim]');
    expect(claim).not.toBeNull();
    const gold = ctx.profile.profile.gold;
    tap(claim);
    await flush();
    expect(ctx.profile.profile.gold).toBeGreaterThan(gold);
    expect(ctx.toasts.some((t) => t.text.startsWith('Kopfgeld'))).toBe(true);
  });

  it('bounty board closed below trophy level 3 points to the upgrade', async () => {
    const { el } = await open('trophy', { tab: 'kopfgelder', seed: 'mid' });
    expect(el.querySelector('.rd-cx-empty')!.textContent).toContain('Trophäenhalle Stufe 3');
    tap(btn(el, 'Zum Ausbau'));
    expect(tabView(el)).toBe('ausbau');
  });

  it('statistics show characters and the NG+ block', async () => {
    const { el } = await open('trophy', { tab: 'chronik', seed: 'ngplus' });
    expect(el.querySelectorAll('.rd-cx-char').length).toBeGreaterThan(0);
    expect(el.querySelector('[data-ngplus="known"]')).not.toBeNull();
  });
});

describe('training panel', () => {
  it('in the hall: live meter from RunState.training and commands to the session', async () => {
    const { ctx, el } = await open('training', { scene: 'training' });
    expect(tabView(el)).toBe('halle');
    expect(el.querySelector('.rd-cx-meter__dps')!.textContent).toBe('412');
    tap(el.querySelector('[data-action="spawn"]'));
    tap(el.querySelector('[data-action="clear"]'));
    tap(el.querySelector('[data-action="reset"]'));
    tap(el.querySelector('[data-action="godmode"] button, [data-action="godmode"]'));
    const actions = ctx.game!.commands.map((c) => (c.c === 'training' ? `${c.action}${c.arg ? ':' + c.arg : ''}` : c.c));
    expect(actions).toEqual(['spawn:dummy', 'clear', 'reset', 'godmode']);
    // the meter follows run updates without a rebuild
    ctx.game!.runState.training!.dps = 999;
    ctx.game!.runState.rev++;
    ctx.game!.emitRun();
    expect(el.querySelector('.rd-cx-meter__dps')!.textContent).toBe('999');
  });

  it('in the hub: entering the hall goes through requestScene and switches the view', async () => {
    const { ctx, el } = await open('training', { scene: 'hub' });
    tap(el.querySelector('[data-action="enter"]'));
    expect(ctx.game!.calls).toContain('requestScene:training');
    expect(el.querySelector('.rd-cx-meter__dps')).not.toBeNull();
  });

  it('a scene request that is not answered reports honestly', async () => {
    vi.useFakeTimers();
    const { ctx, el } = await open('training', { scene: 'hub', stuck: true });
    tap(el.querySelector('[data-action="enter"]'));
    expect(el.querySelector<HTMLButtonElement>('[data-action="enter"]')!.disabled).toBe(true);
    vi.advanceTimersByTime(3000);
    expect(ctx.toasts.at(-1)?.style).toBe('bad');
    expect(el.querySelector<HTMLButtonElement>('[data-action="enter"]')!.disabled).toBe(false);
  });

  it('enemy picker: summoning sends spawn with the enemy id; outside the hall it only explains', async () => {
    let { ctx, el } = await open('training', { scene: 'training', tab: 'gegner' });
    tap(el.querySelector('[data-action="summon"]'));
    const cmd = ctx.game!.commands.at(-1)!;
    expect(cmd.c === 'training' && cmd.action === 'spawn' && cmd.arg !== 'dummy').toBe(true);
    ui?.dispose();
    root.remove();
    ({ ctx, el } = await open('training', { scene: 'hub', tab: 'gegner' }));
    expect(el.querySelector('[data-action="summon"]')).toBeNull();
    expect(el.querySelector('.rd-cx-beast__gate')!.textContent).toContain('Trainingshalle');
  });

  it('training level 4: the picked affixes are sent with the summon, excluded ones explain themselves', async () => {
    let { ctx, el } = await open('training', { scene: 'training', tab: 'gegner' }); // rich seed: level 3
    expect(el.querySelector('[data-affix]')).toBeNull();
    expect(el.querySelector('.rd-cx-detail, .rd-cx')!.textContent).toContain('Trainingshalle Stufe 4');
    ui?.dispose();
    root.remove();
    ({ ctx, el } = await open('training', { scene: 'training', tab: 'gegner', seed: 'ngplus' }));
    const opt = () => el.querySelector<HTMLElement>('[data-affix]:not(.is-on):not(.is-blocked)')!;
    const first = opt().dataset.affix!;
    tap(opt());
    const second = opt().dataset.affix!;
    tap(opt());
    expect(el.querySelectorAll('[data-affix].is-on').length).toBe(2);
    tap(btn(el, 'Elite beschwören'));
    expect(ctx.game!.commands.at(-1)).toMatchObject({ c: 'training', action: 'spawn', affixes: [first, second] });
    tap(el.querySelector(`[data-affix="${first}"]`));
    tap(el.querySelector(`[data-affix="${second}"]`));
    tap(el.querySelector('[data-action="summon"]'));
    expect(ctx.game!.commands.at(-1)).not.toHaveProperty('affixes');
    const rival = DB.eliteAffixes.all().find((a) => a.excludes?.length)!;
    tap(el.querySelector(`[data-affix="${rival.id}"]`));
    const shut = el.querySelector(`[data-affix="${rival.excludes![0]}"]`)!;
    expect(shut.classList.contains('is-blocked')).toBe(true);
    tap(shut);
    expect(ctx.toasts.at(-1)!.text).toContain('schließt sich');
    expect(el.querySelectorAll('[data-affix].is-on').length).toBe(1);
  });

  it('without a session or during an expedition the hall explains why it is closed', async () => {
    let { el } = await open('training', { scene: null });
    expect(el.querySelector('.rd-cx-train__place')!.textContent).toContain('Kein laufendes Spiel');
    ui?.dispose();
    root.remove();
    ({ el } = await open('training', { scene: 'aschelande' }));
    expect(el.querySelector('.rd-cx-train__place')!.textContent).toContain('Expedition');
  });

  it('meter is gated below training level 2', async () => {
    const { el } = await open('training', { scene: 'training', seed: 'fresh', tab: 'halle' });
    expect(el.querySelector('.rd-cx-meter__locked')!.textContent).toContain('Trainingshalle Stufe 2');
  });
});

