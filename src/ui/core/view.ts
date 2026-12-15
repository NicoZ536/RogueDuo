/**
 * Screen and Panel base classes.
 *
 * Lifecycle (both):  constructor(ctx, params)  →  [ui assigned]  →  mount()  …  unmount()  →  scope disposed.
 * Everything registered through `this.scope` / `this.sub()` / `this.listen()` is cleaned up automatically.
 */
import type { AppContext, ScreenId } from '@/app/api';
import { h } from './dom';
import { Scope, type Disposable } from './lifecycle';
import type { UiRoot } from './types';

export abstract class View {
  /** Assigned by the UI root right before mount(). */
  ui!: UiRoot;
  readonly scope = new Scope();
  abstract readonly el: HTMLElement;

  constructor(
    protected readonly ctx: AppContext,
    protected readonly params: Record<string, unknown> = {},
  ) {}

  /** Build the DOM into `this.el` and start subscriptions. */
  abstract mount(): void;
  /** Extra cleanup beyond the scope (rarely needed). */
  unmount(): void {}

  /** Register an unsubscribe / disposable that runs on unmount. */
  protected sub<T extends Disposable>(item: T): T {
    return this.scope.add(item);
  }
  protected listen<K extends keyof HTMLElementEventMap>(target: EventTarget, type: K, fn: (e: HTMLElementEventMap[K]) => void, opts?: AddEventListenerOptions | boolean): void {
    this.scope.listen(target, type, fn, opts);
  }
  /** Typed access to a navigation parameter. */
  protected param<T>(key: string, fallback: T): T {
    const v = this.params[key];
    return v === undefined || v === null ? fallback : (v as T);
  }
}

export abstract class Screen extends View {
  readonly el: HTMLElement = h('section.rd-screen');
  /** Screen the default back action navigates to; null = root (back is not handled, the app may close). */
  backTarget: ScreenId | null = 'main';
  /** True = no backdrop and no pointer capture outside of children: the WebGL canvas shows through. */
  clear = false;

  /** Android back / Escape. Return true when handled. */
  onBack(): boolean {
    if (this.backTarget) {
      this.ctx.navigate(this.backTarget);
      return true;
    }
    return false;
  }
}

export type PanelLayout = 'full' | 'window' | 'drawer';

export abstract class Panel extends View {
  /** Content element; the panel stack wraps it in a framed window with title bar and close button. */
  readonly el: HTMLElement = h('div.rd-window__body');
  /** Title in the window header. Use setTitle() after mount. */
  title = '';
  /** 'full' = large window filling the screen, 'window' = centred, sized by content, 'drawer' = right side. */
  layout: PanelLayout = 'full';
  /** Show the close button and allow back / Escape to close. */
  closable = true;
  /** Extra header controls (left of the close button). */
  headerActions: Node[] = [];
  /** @internal set by the panel stack */
  _titleEl: HTMLElement | null = null;
  /** @internal */
  _id = '';

  get id(): string {
    return this._id;
  }

  setTitle(title: string): void {
    this.title = title;
    if (this._titleEl) this._titleEl.textContent = title;
  }

  /** Back / Escape while this panel is on top. Return true when handled internally (e.g. closed a sub view). */
  onBack(): boolean {
    return false;
  }

  /** Called when the panel becomes the top of the stack again after a panel above it closed. */
  onResume(): void {}

  close(): void {
    this.ui.closePanel(this);
  }
}
