// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h, setText } from '@/ui/core/dom';
import { Scope } from '@/ui/core/lifecycle';
import { fmtBytes, fmtClock, fmtCompact, fmtDesc, fmtDuration, fmtInt, fmtLobbyCode, fmtMs, fmtNum, fmtPercent, fmtSeconds, fmtSigned, fmtSignedPercent } from '@/ui/core/format';
import { longPress } from '@/ui/core/gestures';
import { hasPanel, registerPanel, registerScreen } from '@/ui/core/registry';
import { createUi, getUi, openPanel, openWorldPanel } from '@/ui/core/ui';
import type { UiRoot } from '@/ui/core/types';
import { Panel, Screen } from '@/ui/core/view';
import { Emitter } from '@/shared/emitter';
import { createMockContext, type MockContext } from '@/ui/harness/mockContext';
import type { ScreenId } from '@/app/api';

const NBSP = ' ';

describe('h()', () => {
  it('builds elements from a selector, attributes and children', () => {
    const onclick = vi.fn();
    const el = h('button.a.b', { class: ['c', false, 'd e'], data: { id: 7 }, aria: { label: 'Los' }, onclick, disabled: false, title: 'T' }, 'Text', [h('span', 'x'), null, 3]);
    expect(el.tagName).toBe('BUTTON');
    expect(el.className.split(' ').sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(el.dataset.id).toBe('7');
    expect(el.getAttribute('aria-label')).toBe('Los');
    expect(el.title).toBe('T');
    expect(el.disabled).toBe(false);
    expect(el.textContent).toBe('Textx3');
    el.click();
    expect(onclick).toHaveBeenCalledTimes(1);
  });

  it('treats a non-attribute second argument as a child and sets custom properties', () => {
    const el = h('div', 'hallo');
    expect(el.textContent).toBe('hallo');
    const styled = h('div', { style: { '--rd-accent': '#fff', width: '10px' } });
    expect(styled.style.getPropertyValue('--rd-accent')).toBe('#fff');
    expect(styled.style.width).toBe('10px');
    setText(el, 'neu');
    expect(el.textContent).toBe('neu');
  });
});

describe('formatters (de-DE)', () => {
  it('formats numbers', () => {
    expect(fmtInt(12345.6)).toBe('12.346');
    expect(fmtInt(NaN)).toBe('0');
    expect(fmtNum(1.25, 2)).toBe('1,25');
    expect(fmtNum(2, 2)).toBe('2');
    expect(fmtCompact(9999)).toBe('9.999');
    expect(fmtCompact(12345)).toBe(`12,3${NBSP}Tsd.`);
    expect(fmtCompact(3_400_000)).toBe(`3,4${NBSP}Mio.`);
    expect(fmtPercent(0.256)).toBe(`26${NBSP}%`);
    expect(fmtPercent(0.256, 1)).toBe(`25,6${NBSP}%`);
    expect(fmtSignedPercent(0.12)).toBe(`+12${NBSP}%`);
    expect(fmtSignedPercent(-0.05)).toBe(`−5${NBSP}%`);
    expect(fmtSigned(5)).toBe('+5');
    expect(fmtSigned(-3)).toBe('−3');
    expect(fmtBytes(1536)).toBe(`1,5${NBSP}KB`);
    expect(fmtMs(42.4)).toBe(`42${NBSP}ms`);
  });

  it('formats times', () => {
    expect(fmtClock(65)).toBe('1:05');
    expect(fmtClock(3723)).toBe('1:02:03');
    expect(fmtClock(-4)).toBe('0:00');
    expect(fmtDuration(45)).toBe(`45${NBSP}Sek.`);
    expect(fmtDuration(720)).toBe(`12${NBSP}Min.`);
    expect(fmtDuration(3 * 3600 + 12 * 60)).toBe(`3${NBSP}Std. 12${NBSP}Min.`);
    expect(fmtSeconds(0.5)).toBe(`0,5${NBSP}s`);
    expect(fmtSeconds(12)).toBe(`12${NBSP}s`);
  });

  it('formats lobby codes and description placeholders', () => {
    expect(fmtLobbyCode('abcdef')).toBe('ABC-DEF');
    expect(fmtLobbyCode('ab')).toBe('AB');
    expect(fmtLobbyCode('abc-de f9')).toBe('ABC-DEF');
    expect(fmtDesc('Trifft {count} Gegner für {coeff%} Schaden, {dur:s}, {x}.', { count: 3, coeff: 1.2, dur: 4 })).toBe(`Trifft 3 Gegner für 120${NBSP}% Schaden, 4${NBSP}s, {x}.`);
  });
});

describe('Scope', () => {
  it('runs cleanups in reverse order exactly once and cleans late additions immediately', () => {
    const order: number[] = [];
    const scope = new Scope();
    scope.add(() => order.push(1));
    scope.add({ dispose: () => order.push(2) });
    const child = scope.child();
    child.add(() => order.push(3));
    scope.dispose();
    scope.dispose();
    expect(order).toEqual([3, 2, 1]);
    scope.add(() => order.push(4));
    expect(order).toEqual([3, 2, 1, 4]);
  });

  it('removes DOM listeners and emitter subscriptions', () => {
    const scope = new Scope();
    const el = document.createElement('div');
    const fn = vi.fn();
    scope.listen(el, 'click', fn);
    const em = new Emitter<{ x: number }>();
    scope.add(em.on('x', fn));
    el.click();
    em.emit('x', 1);
    expect(fn).toHaveBeenCalledTimes(2);
    scope.dispose();
    el.click();
    em.emit('x', 2);
    expect(fn).toHaveBeenCalledTimes(2);
  });
});

describe('longPress', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const pointer = (type: string, x = 0, y = 0): Event => {
    const e = new Event(type, { bubbles: true }) as Event & { clientX: number; clientY: number; pointerType: string; button: number };
    e.clientX = x;
    e.clientY = y;
    e.pointerType = 'touch';
    e.button = 0;
    return e;
  };

  it('fires after the hold time and swallows the following click', () => {
    const el = document.createElement('button');
    const held = vi.fn();
    const clicked = vi.fn();
    el.addEventListener('click', clicked);
    longPress(el, held, { ms: 400 });
    el.dispatchEvent(pointer('pointerdown'));
    vi.advanceTimersByTime(399);
    expect(held).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2);
    expect(held).toHaveBeenCalledTimes(1);
    el.dispatchEvent(pointer('pointerup'));
    el.click();
    expect(clicked).not.toHaveBeenCalled();
    el.click();
    expect(clicked).toHaveBeenCalledTimes(1);
  });

  it('is cancelled by movement or an early release', () => {
    const el = document.createElement('button');
    const held = vi.fn();
    const off = longPress(el, held, { ms: 400, tolerance: 10 });
    el.dispatchEvent(pointer('pointerdown'));
    el.dispatchEvent(pointer('pointermove', 30, 0));
    vi.advanceTimersByTime(500);
    el.dispatchEvent(pointer('pointerdown'));
    el.dispatchEvent(pointer('pointerup'));
    vi.advanceTimersByTime(500);
    expect(held).not.toHaveBeenCalled();
    off();
    el.dispatchEvent(pointer('pointerdown'));
    vi.advanceTimersByTime(500);
    expect(held).not.toHaveBeenCalled();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
class TestScreen extends Screen {
  static log: string[] = [];
  constructor(ctx: MockContext, params: Record<string, unknown> | undefined, private readonly name: string, back: ScreenId | null) {
    super(ctx, params);
    this.backTarget = back;
  }
  mount(): void {
    TestScreen.log.push(`mount:${this.name}:${String(this.params.n ?? '')}`);
    this.el.textContent = this.name;
    this.sub(() => TestScreen.log.push(`cleanup:${this.name}`));
  }
  override unmount(): void {
    TestScreen.log.push(`unmount:${this.name}`);
  }
}

class TestPanel extends Panel {
  static log: string[] = [];
  backHandled = false;
  constructor(ctx: MockContext, params: Record<string, unknown> | undefined, private readonly name: string) {
    super(ctx, params);
    this.title = `Titel ${name}`;
  }
  mount(): void {
    TestPanel.log.push(`mount:${this.name}`);
    this.sub(() => TestPanel.log.push(`cleanup:${this.name}`));
  }
  override onResume(): void {
    TestPanel.log.push(`resume:${this.name}`);
  }
  override onBack(): boolean {
    if (this.params.swallowBack && !this.backHandled) {
      this.backHandled = true;
      return true;
    }
    return false;
  }
}

describe('UiRoot', () => {
  let ctx: MockContext;
  let ui: UiRoot;
  let root: HTMLElement;

  beforeEach(() => {
    TestScreen.log = [];
    TestPanel.log = [];
    ctx = createMockContext({ delay: 0, net: { speed: 0 } });
    root = document.createElement('div');
    document.body.appendChild(root);
    registerScreen('main', (c, p) => new TestScreen(c as MockContext, p, 'main', null));
    registerScreen('settings', (c, p) => new TestScreen(c as MockContext, p, 'settings', 'main'));
    registerScreen('credits', (c, p) => new TestScreen(c as MockContext, p, 'credits', 'settings'));
    registerPanel('t_a', (c, p) => new TestPanel(c as MockContext, p, 'a'));
    registerPanel('t_b', (c, p) => new TestPanel(c as MockContext, p, 'b'));
    ui = createUi(ctx, root, { transitions: false, backHandling: false, guards: false });
    ctx.navigate = (s, p) => ui.show(s, p);
  });

  afterEach(() => {
    ui.dispose();
    root.remove();
  });

  it('shows screens, passes params and tears the previous one down', () => {
    const changes: string[] = [];
    ui.on('screen', (e) => changes.push(`${e.from}>${e.to}`));
    expect(ui.current).toBe('boot');
    ui.show('main');
    ui.show('settings', { n: 5 });
    expect(ui.current).toBe('settings');
    expect(TestScreen.log).toEqual(['mount:main:', 'unmount:main', 'cleanup:main', 'mount:settings:5']);
    expect(root.querySelectorAll('.rd-screen').length).toBe(1);
    expect(root.querySelector('.rd-screen')?.getAttribute('data-screen')).toBe('settings');
    expect(changes).toEqual(['null>main', 'main>settings']);
  });

  it('keeps the current screen and warns when a screen is not registered', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    ui.show('main');
    ui.show('benchmark');
    expect(ui.current).toBe('main');
    expect(root.querySelector('.rd-toast')).not.toBeNull();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('stacks panels, closes them in order and resumes the one below', () => {
    const events: string[] = [];
    ui.on('panel', (e) => events.push(`${e.top}:${e.depth}`));
    ui.show('main');
    const a = ui.openPanel('t_a');
    const b = ui.openPanel('t_b');
    expect(a).not.toBeNull();
    expect(ui.topPanel).toBe('t_b');
    expect(root.querySelectorAll('.rd-panelhost').length).toBe(2);
    expect(root.querySelector('[data-panel="t_a"] .rd-window__title')?.textContent).toBe('Titel a');
    ui.closePanel();
    expect(ui.topPanel).toBe('t_a');
    expect(TestPanel.log).toEqual(['mount:a', 'mount:b', 'cleanup:b', 'resume:a']);
    b?.close(); // already closed: no-op
    a?.close();
    expect(ui.topPanel).toBeNull();
    expect(events).toEqual(['t_a:1', 't_b:2', 't_a:1', 'null:0']);
    expect(root.querySelectorAll('.rd-panelhost').length).toBe(0);
  });

  it('closing a lower panel closes everything above it; changing screens closes all panels', () => {
    ui.show('main');
    const a = ui.openPanel('t_a');
    ui.openPanel('t_b');
    ui.closePanel(a ?? undefined);
    expect(ui.topPanel).toBeNull();
    ui.openPanel('t_a');
    ui.show('settings');
    expect(ui.topPanel).toBeNull();
    expect(TestPanel.log.filter((l) => l.startsWith('cleanup')).length).toBe(3);
  });

  it('returns null and tells the player when a panel is unknown; the registry replaces factories', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    ui.show('main');
    expect(ui.openPanel('does_not_exist')).toBeNull();
    expect(root.querySelector('.rd-toast')).not.toBeNull();
    warn.mockRestore();
    expect(hasPanel('t_a')).toBe(true);
    registerPanel('t_a', (c, p) => new TestPanel(c as MockContext, p, 'a2'));
    openPanel('t_a');
    expect(TestPanel.log).toContain('mount:a2');
    expect(getUi()).toBe(ui);
  });

  it('handles back in order: sheet, modal, panel (own handler first), then the screen', async () => {
    ui.show('main');
    ui.show('settings');
    ui.show('credits');
    ui.openPanel('t_a', { swallowBack: true });
    const answer = ui.confirm({ title: 'Sicher?', text: 'Text' });
    ui.sheet({ title: 'Tooltip', body: 'Inhalt' });
    expect(root.querySelector('.rd-sheethost')).not.toBeNull();

    expect(ui.back()).toBe(true); // sheet
    expect(root.querySelector('.rd-sheethost')).toBeNull();
    expect(root.querySelector('.rd-modalhost')).not.toBeNull();

    expect(ui.back()).toBe(true); // modal → resolves false
    await expect(answer).resolves.toBe(false);
    expect(root.querySelector('.rd-modalhost')).toBeNull();

    expect(ui.back()).toBe(true); // panel handles it internally once
    expect(ui.topPanel).toBe('t_a');
    expect(ui.back()).toBe(true); // panel closes
    expect(ui.topPanel).toBeNull();

    expect(ui.back()).toBe(true); // credits → settings
    expect(ui.current).toBe('settings');
    expect(ui.back()).toBe(true); // settings → main
    expect(ui.current).toBe('main');
    expect(ui.back()).toBe(false); // root screen: not handled, the platform may leave the app
    expect(ui.current).toBe('main');
    expect(ctx.audio.played.filter((id) => id === 'ui_back').length).toBeGreaterThanOrEqual(3);
  });

  it('confirm resolves with the pressed button and toasts respect the stack limit', async () => {
    ui.show('main');
    const p = ui.confirm({ title: 'Löschen?', text: '…', ok: 'Ja', cancel: 'Nein', danger: true });
    const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('.rd-modal .rd-btn'));
    expect(buttons.map((b) => b.textContent)).toEqual(['Nein', 'Ja']);
    buttons[1]!.click();
    await expect(p).resolves.toBe(true);

    for (let i = 0; i < 5; i++) ui.toast(`Meldung ${i}`);
    expect(root.querySelectorAll('.rd-toast').length).toBe(3);
    ui.toast('Status A', 'info', { key: 'k' });
    ui.toast('Status B', 'info', { key: 'k' });
    const texts = Array.from(root.querySelectorAll('.rd-toast__text')).map((e) => e.textContent);
    expect(texts).toContain('Status B');
    expect(texts).not.toContain('Status A');
    const run = vi.fn();
    ui.toast('Mit Aktion', 'good', { action: { label: 'Los', run } });
    root.querySelector<HTMLButtonElement>('.rd-toast__action')!.click();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('a sticky toast that asks for an answer outlives other messages and taps on its text', () => {
    ui.show('main');
    const run = vi.fn();
    ui.toast('Tharok schlägt eine Expedition vor.', 'info', { key: 'ask', sticky: true, keep: true, action: { label: 'Ansehen', run } });
    for (let i = 0; i < 5; i++) ui.toast(`Meldung ${i}`);
    const texts = (): (string | null)[] => Array.from(root.querySelectorAll('.rd-toast__text')).map((e) => e.textContent);
    expect(texts()).toEqual(['Tharok schlägt eine Expedition vor.', 'Meldung 3', 'Meldung 4']);
    for (const t of Array.from(root.querySelectorAll<HTMLElement>('.rd-toast__text'))) t.click();
    expect(texts()).toEqual(['Tharok schlägt eine Expedition vor.']);
    root.querySelector<HTMLButtonElement>('.rd-toast__action')!.click();
    expect(run).toHaveBeenCalledTimes(1);
    expect(texts()).toEqual([]);
    // only sticky ones: the oldest still makes room, and without a button a tap takes them away
    for (let i = 0; i < 4; i++) ui.toast(`Fest ${i}`, 'info', { sticky: true });
    expect(texts()).toEqual(['Fest 1', 'Fest 2', 'Fest 3']);
    // a passing message neither pushes a sticky one out nor piles up
    ui.toast('Meldung a');
    ui.toast('Meldung b');
    expect(texts()).toEqual(['Fest 1', 'Fest 2', 'Fest 3', 'Meldung b']);
    root.querySelector<HTMLElement>('.rd-toast__text')!.click();
    expect(texts()).toEqual(['Fest 2', 'Fest 3', 'Meldung b']);
  });

  it('a sticky offer that needs no answer (app update) can still be tapped away', () => {
    ui.show('main');
    const run = vi.fn();
    ui.toast('Neue Version verfügbar – jetzt laden', 'good', { key: 'pwa-update', sticky: true, action: { label: 'Laden', run } });
    root.querySelector<HTMLElement>('.rd-toast__text')!.click();
    expect(root.querySelectorAll('.rd-toast')).toHaveLength(0);
    expect(run).not.toHaveBeenCalled();
  });

  it('something used twice in the world opens one panel', () => {
    ui.show('main');
    expect(openWorldPanel(ui, 't_a')).not.toBeNull();
    expect(openWorldPanel(ui, 't_a')).toBeNull();
    expect(openWorldPanel(ui, 't_b')).toBeNull();
    expect(root.querySelectorAll('.rd-panelhost')).toHaveLength(1);
    ui.closePanel();
    expect(ui.topPanel).toBeNull();
  });

  it('plays a UI sound for every button tap and removes everything on dispose', () => {
    ui.show('main');
    const btn = h('button', { type: 'button' }, 'x');
    const silent = h('button', { type: 'button', data: { sfx: 'none' } }, 'y');
    root.querySelector('.rd-screen')!.append(btn, silent);
    btn.click();
    silent.click();
    expect(ctx.audio.played).toEqual(['ui_select']);
    ui.dispose();
    expect(root.children.length).toBe(0);
    expect(root.classList.contains('rd-root')).toBe(false);
    expect(TestScreen.log).toContain('cleanup:main');
    expect(getUi()).toBeNull();
  });
});

describe('back handling through history / Escape', () => {
  it('re-arms the sentinel after a handled back and lets the root screen go', () => {
    const ctx = createMockContext({ delay: 0 });
    const root = document.createElement('div');
    document.body.appendChild(root);
    registerScreen('main', (c, p) => new TestScreen(c as MockContext, p, 'main', null));
    registerScreen('settings', (c, p) => new TestScreen(c as MockContext, p, 'settings', 'main'));
    const ui = createUi(ctx, root, { transitions: false, guards: false });
    ctx.navigate = (s, p) => ui.show(s, p);
    ui.show('main');
    ui.show('settings');
    expect((history.state as Record<string, unknown>).rdeBack).toBe(true);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(ui.current).toBe('main');

    ui.show('settings');
    // the platform popped the sentinel
    window.dispatchEvent(new PopStateEvent('popstate', { state: null }));
    expect(ui.current).toBe('main');
    const push = vi.spyOn(history, 'pushState');
    window.dispatchEvent(new PopStateEvent('popstate', { state: null }));
    expect(ui.current).toBe('main');
    expect(push).not.toHaveBeenCalled(); // nothing handled it → not re-armed, next back leaves the app
    push.mockRestore();
    ui.dispose();
    root.remove();
  });
});
