/**
 * UI root: layers, screen manager with transitions, panel stack, overlays, back handling.
 *
 *   const ui = createUi(ctx, document.getElementById('app')!);
 *   ctx.navigate = (s, p) => ui.show(s, p);  ctx.toast = ui.toast;  ctx.confirm = ui.confirm;   // app wiring
 *   ui.show('boot');
 */
import type { AppContext, PanelId, ScreenId } from '@/app/api';
import { Emitter } from '@/shared/emitter';
import { BackController } from './back';
import { iconButton } from './components';
import { h } from './dom';
import { installGuards } from './guards';
import { ModalLayer, SheetLayer, ToastStack } from './overlays';
import { panelFactory, registerScreen, screenFactory } from './registry';
import type { ConfirmOptions, ModalHandle, ModalOptions, ScreenFactory, SheetOptions, ToastOptions, ToastStyle, UiEvents, UiOptions, UiRoot } from './types';
import type { Panel, Screen } from './view';

const SCREEN_LEAVE_MS = 200;
const PANEL_LEAVE_MS = 180;

interface OpenPanel {
  id: string;
  panel: Panel;
  host: HTMLElement;
}

let activeUi: UiImpl | null = null;

class UiImpl implements UiRoot {
  readonly root: HTMLElement;
  private readonly layers: { bg: HTMLElement; screens: HTMLElement; panels: HTMLElement; sheets: HTMLElement; modals: HTMLElement; toasts: HTMLElement };
  private readonly toasts: ToastStack;
  private readonly modals: ModalLayer;
  private readonly sheets: SheetLayer;
  private readonly events = new Emitter<UiEvents>();
  private readonly backCtl: BackController | null;
  private readonly cleanup: (() => void)[] = [];
  private active: { id: ScreenId; screen: Screen } | null = null;
  private panels: OpenPanel[] = [];
  private animated: boolean;
  private disposed = false;
  private load = { fraction: 0, label: '' };

  constructor(
    readonly ctx: AppContext,
    root: HTMLElement,
    opts: UiOptions,
  ) {
    this.root = root;
    this.animated = opts.transitions !== false;
    root.classList.add('rd-root');
    const layer = (cls: string): HTMLElement => {
      const el = h('div.rd-layer', { class: cls });
      root.appendChild(el);
      return el;
    };
    this.layers = {
      bg: layer('rd-bg'),
      screens: layer('rd-screens'),
      panels: layer('rd-panels'),
      sheets: layer('rd-sheets'),
      modals: layer('rd-modals'),
      toasts: layer('rd-toasts'),
    };
    const rotate = h(
      'div.rd-rotate',
      { role: 'alert' },
      h('div.rd-rotate__phone'),
      h('div.rd-h1', 'Gerät drehen'),
      h('p.rd-text.rd-dim', 'ROGUE DUO – ECLIPSE wird im Querformat gespielt. Bitte drehe dein Gerät.'),
    );
    root.appendChild(rotate);
    this.cleanup.push(() => {
      for (const el of Object.values(this.layers)) el.remove();
      rotate.remove();
      root.classList.remove('rd-root', 'rd-root--clear');
    });

    const animate = (): boolean => this.animated;
    this.toasts = new ToastStack(this.layers.toasts, animate);
    this.modals = new ModalLayer(this.layers.modals, animate);
    this.sheets = new SheetLayer(this.layers.sheets, animate);

    // tap feedback: UI sound + light haptic for every button
    const onClick = (e: MouseEvent): void => {
      const t = (e.target as HTMLElement | null)?.closest?.('button, [role="button"]') as HTMLElement | null;
      if (!t || (t as HTMLButtonElement).disabled) return;
      const sfx = t.dataset.sfx ?? 'ui_select';
      if (sfx !== 'none') this.ctx.audio.play(sfx);
      try {
        if (this.ctx.profile.profile.settings.controls.haptics && typeof navigator.vibrate === 'function') navigator.vibrate(6);
      } catch {
        // vibration is optional
      }
    };
    root.addEventListener('click', onClick);
    this.cleanup.push(() => root.removeEventListener('click', onClick));

    if (opts.guards !== false) this.cleanup.push(installGuards());
    this.backCtl = opts.backHandling !== false ? new BackController(() => this.back()) : null;
  }

  // ── screens ────────────────────────────────────────────────────────────────
  get current(): ScreenId {
    return this.active?.id ?? 'boot';
  }

  show(id: ScreenId, params?: Record<string, unknown>): void {
    if (this.disposed) return;
    const factory = screenFactory(id);
    if (!factory) {
      console.warn(`[ui] screen "${id}" is not registered`);
      this.toast('Dieser Bereich ist noch nicht verfügbar.', 'bad');
      return;
    }
    const prev = this.active;
    let screen: Screen;
    try {
      screen = factory(this.ctx, params);
      screen.ui = this;
      screen.el.dataset.screen = id;
      if (screen.clear) screen.el.classList.add('rd-screen--clear');
    } catch (err) {
      console.error(`[ui] creating screen "${id}" failed`, err);
      this.toast('Der Bildschirm konnte nicht geöffnet werden.', 'bad');
      return;
    }

    this.closeAllPanels();
    this.sheets.clear();

    // tear the previous screen down first so that cameras, sessions listeners etc. stop before the new one starts
    if (prev) this.teardownScreen(prev.screen);

    const animate = this.animated && prev !== null;
    if (animate) {
      screen.el.classList.add('is-entering');
      if (prev && prev.screen.backTarget === id) screen.el.classList.add('is-back');
    }
    this.layers.screens.appendChild(screen.el);
    this.active = { id, screen };
    try {
      screen.mount();
    } catch (err) {
      console.error(`[ui] mounting screen "${id}" failed`, err);
      this.toast('Der Bildschirm konnte nicht aufgebaut werden.', 'bad');
    }
    if (animate) {
      void screen.el.offsetWidth;
      requestAnimationFrame(() => screen.el.classList.remove('is-entering', 'is-back'));
    }
    this.root.classList.toggle('rd-root--clear', screen.clear);
    this.root.dataset.screen = id;
    this.backCtl?.arm();
    this.events.emit('screen', { from: prev?.id ?? null, to: id });
  }

  private teardownScreen(screen: Screen): void {
    try {
      screen.unmount();
    } catch (err) {
      console.error('[ui] unmount failed', err);
    }
    screen.scope.dispose();
    const el = screen.el;
    if (this.animated) {
      el.classList.add('is-leaving');
      setTimeout(() => el.remove(), SCREEN_LEAVE_MS);
    } else {
      el.remove();
    }
  }

  onGameScreen(factory: ScreenFactory): void {
    registerScreen('game', factory);
  }

  setLoadProgress(fraction: number, label?: string): void {
    this.load.fraction = Math.max(0, Math.min(1, fraction));
    if (label !== undefined) this.load.label = label;
    const screen = this.active?.screen as (Screen & { setProgress?(f: number, l: string): void }) | undefined;
    screen?.setProgress?.(this.load.fraction, this.load.label);
  }

  /** @internal read by the boot screen on mount */
  get loadProgress(): { fraction: number; label: string } {
    return this.load;
  }

  // ── panels ─────────────────────────────────────────────────────────────────
  get topPanel(): string | null {
    return this.panels.length ? this.panels[this.panels.length - 1]!.id : null;
  }

  openPanel(id: PanelId | string, params?: Record<string, unknown>): Panel | null {
    if (this.disposed) return null;
    const factory = panelFactory(id);
    if (!factory) {
      console.warn(`[ui] panel "${id}" is not registered`);
      this.toast('Dieser Bereich ist noch nicht verfügbar.', 'bad');
      return null;
    }
    let panel: Panel;
    try {
      panel = factory(this.ctx, params);
    } catch (err) {
      console.error(`[ui] creating panel "${id}" failed`, err);
      this.toast('Das Fenster konnte nicht geöffnet werden.', 'bad');
      return null;
    }
    panel.ui = this;
    panel._id = id;
    this.sheets.clear();

    const title = h('div.rd-window__title', panel.title);
    panel._titleEl = title;
    const head = h(
      'div.rd-window__head',
      title,
      h('div.rd-window__actions', ...panel.headerActions, panel.closable ? iconButton({ icon: 'close', label: 'Schließen', sfx: 'ui_back', onClick: () => this.closePanel(panel) }) : null),
    );
    const win = h('div.rd-panel.rd-panel--ornate.rd-panel--flush.rd-window', { role: 'dialog', aria: { label: panel.title || id } }, head, panel.el);
    const host = h('div.rd-panelhost', { class: `rd-panelhost--${panel.layout}`, data: { panel: id } }, win);
    host.addEventListener('click', (e) => {
      if (e.target === host && panel.closable && panel.layout !== 'full') this.closePanel(panel);
    });

    const below = this.panels[this.panels.length - 1];
    this.panels.push({ id, panel, host });
    if (this.animated) host.classList.add('is-entering');
    this.layers.panels.appendChild(host);
    try {
      panel.mount();
    } catch (err) {
      console.error(`[ui] mounting panel "${id}" failed`, err);
      this.toast('Das Fenster konnte nicht aufgebaut werden.', 'bad');
    }
    // mount() may have changed the title
    title.textContent = panel.title;
    if (this.animated) {
      void host.offsetWidth;
      requestAnimationFrame(() => host.classList.remove('is-entering'));
    }
    // hide a full-size panel underneath (saves overdraw); keep it for small windows / drawers
    if (below && panel.layout === 'full') below.host.classList.add('is-covered');
    this.backCtl?.arm();
    this.events.emit('panel', { top: id, depth: this.panels.length });
    return panel;
  }

  closePanel(panel?: Panel): void {
    const index = panel ? this.panels.findIndex((p) => p.panel === panel) : this.panels.length - 1;
    if (index < 0) return;
    // close the panel and everything stacked above it
    while (this.panels.length > index) {
      const top = this.panels.pop()!;
      try {
        top.panel.unmount();
      } catch (err) {
        console.error('[ui] panel unmount failed', err);
      }
      top.panel.scope.dispose();
      const host = top.host;
      if (this.animated) {
        host.classList.add('is-leaving');
        setTimeout(() => host.remove(), PANEL_LEAVE_MS);
      } else {
        host.remove();
      }
    }
    const now = this.panels[this.panels.length - 1];
    if (now) {
      now.host.classList.remove('is-covered');
      try {
        now.panel.onResume();
      } catch (err) {
        console.error('[ui] panel resume failed', err);
      }
    }
    this.sheets.clear();
    this.events.emit('panel', { top: now?.id ?? null, depth: this.panels.length });
  }

  closeAllPanels(): void {
    if (this.panels.length) this.closePanel(this.panels[0]!.panel);
  }

  // ── overlays ───────────────────────────────────────────────────────────────
  toast = (text: string, style: ToastStyle = 'info', opts?: ToastOptions): void => {
    if (this.disposed) return;
    this.toasts.show(text, style, opts);
    if (style === 'bad') this.ctx.audio.play('ui_error');
  };

  dismissToast(key: string): void {
    this.toasts.dismiss(key);
  }

  confirm = (opts: ConfirmOptions): Promise<boolean> => {
    if (this.disposed) return Promise.resolve(false);
    this.backCtl?.arm();
    return this.modals.confirm(opts);
  };

  modal(opts: ModalOptions): ModalHandle {
    this.backCtl?.arm();
    return this.modals.open(opts);
  }

  sheet(opts: SheetOptions): () => void {
    this.backCtl?.arm();
    return this.sheets.show(opts);
  }

  // ── back ───────────────────────────────────────────────────────────────────
  back(): boolean {
    if (this.disposed) return false;
    if (this.sheets.back()) return true;
    if (this.modals.back()) return true;
    const top = this.panels[this.panels.length - 1];
    if (top) {
      if (top.panel.onBack()) return true;
      if (top.panel.closable) {
        this.ctx.audio.play('ui_back');
        this.closePanel(top.panel);
      }
      return true; // a non-closable panel swallows back
    }
    const handled = this.active?.screen.onBack() ?? false;
    if (handled) this.ctx.audio.play('ui_back');
    return handled;
  }

  on<K extends keyof UiEvents>(event: K, fn: (payload: UiEvents[K]) => void): () => void {
    return this.events.on(event, fn);
  }

  dispose(): void {
    if (this.disposed) return;
    this.animated = false;
    this.closeAllPanels();
    this.sheets.clear();
    this.modals.clear();
    this.toasts.clear();
    if (this.active) this.teardownScreen(this.active.screen);
    this.active = null;
    this.disposed = true;
    this.backCtl?.dispose();
    for (const fn of this.cleanup) fn();
    this.events.clear();
    if (activeUi === this) activeUi = null;
  }
}

export function createUi(ctx: AppContext, root: HTMLElement, opts: UiOptions = {}): UiRoot {
  const ui = new UiImpl(ctx, root, opts);
  activeUi = ui;
  return ui;
}

/** The UI root created last (null before createUi / after dispose). */
export function getUi(): UiRoot | null {
  return activeUi;
}

function need(): UiRoot {
  if (!activeUi) throw new Error('[ui] createUi() has not been called');
  return activeUi;
}

// Module-level conveniences for code that has no reference to the UiRoot (panels opened from HUD buttons etc.).
export function openPanel(id: PanelId | string, params?: Record<string, unknown>): Panel | null {
  return need().openPanel(id, params);
}
/**
 * Open the panel of something the player used in the world, unless a panel is up already: a guest who taps twice
 * within one round trip gets two answers from the host.
 */
export function openWorldPanel(ui: UiRoot, id: PanelId | string): Panel | null {
  return ui.topPanel === null ? ui.openPanel(id) : null;
}
export function closePanel(panel?: Panel): void {
  activeUi?.closePanel(panel);
}
export function toast(text: string, style?: ToastStyle, opts?: ToastOptions): void {
  activeUi?.toast(text, style, opts);
}
export function confirmDialog(opts: ConfirmOptions): Promise<boolean> {
  return need().confirm(opts);
}
export function showSheet(opts: SheetOptions): () => void {
  return need().sheet(opts);
}
