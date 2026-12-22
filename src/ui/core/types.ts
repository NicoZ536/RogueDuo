/** Public types of the UI core. */
import type { AppContext, PanelId, ScreenId } from '@/app/api';
import type { Rarity } from '@/shared/ids';
import type { Panel, Screen } from './view';

export type ToastStyle = 'info' | 'good' | 'bad' | 'loot';

export interface ToastOptions {
  /** Visible time in ms (default 3200, 'bad' 5000). */
  duration?: number;
  /** Stays until tapped / replaced / dismissed by key. */
  sticky?: boolean;
  /**
   * Sticky message that waits for an answer: touching its text does not take it away, only the button does (or the
   * caller, by key, as soon as its subject is gone). Never use it without such a caller.
   */
  keep?: boolean;
  /** Optional action button inside the toast. */
  action?: { label: string; run(): void };
  /** Toasts with the same key replace each other (progress / status messages). */
  key?: string;
}

export interface ConfirmOptions {
  title: string;
  text: string;
  ok?: string;
  cancel?: string;
  danger?: boolean;
}

export interface ModalAction {
  label: string;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  /** Return false to keep the modal open. */
  run?(): void | boolean;
}

export interface ModalOptions {
  title: string;
  text?: string;
  body?: Node;
  icon?: string;
  danger?: boolean;
  actions: ModalAction[];
  /** Called when the modal is dismissed by back / Escape (default: closes). Return false to block. */
  onDismiss?(): void | boolean;
  /**
   * Full-screen custom overlay: `body` fills the whole modal host, no framed box / title / action row is drawn
   * (`title` is only the accessible name). Used by the control layout editor; back / Escape still go to onDismiss.
   */
  bare?: boolean;
}

export interface ModalHandle {
  close(): void;
  readonly open: boolean;
}

/** Content of a bottom-sheet tooltip. */
export interface SheetOptions {
  title: string;
  sub?: string;
  /** Icon id ('<glyph>[:tint]') or a ready element. */
  icon?: string | Node;
  iconFrame?: 'none' | 'ability' | 'talent' | 'item' | 'round';
  rarity?: Rarity;
  /** Plain text (pre-line) or a custom node. */
  body?: string | Node;
  /** Small label/value chips under the body (cooldown, cost, range …). */
  stats?: { label: string; value: string }[];
  actions?: ModalAction[];
}

export type ScreenFactory = (ctx: AppContext, params?: Record<string, unknown>) => Screen;
export type PanelFactory = (ctx: AppContext, params?: Record<string, unknown>) => Panel;

export interface UiOptions {
  /** Disable CSS transitions timing (unit tests, reduced motion). */
  transitions?: boolean;
  /** Install history / Escape back handling (default true). */
  backHandling?: boolean;
  /** Install document-level touch guards (default true). */
  guards?: boolean;
}

export interface UiEvents {
  /** The visible screen changed. */
  screen: { from: ScreenId | null; to: ScreenId };
  /** A panel was opened / closed; `top` is the id of the panel now on top (null = none). */
  panel: { top: string | null; depth: number };
}

export interface UiRoot {
  /** Show a top-level screen (closes all panels). */
  show(screen: ScreenId, params?: Record<string, unknown>): void;
  /** Open an overlay panel on top of the current screen (stacked). Returns null for unknown ids. */
  openPanel(id: PanelId | string, params?: Record<string, unknown>): Panel | null;
  /** Close the top panel (or the given one). */
  closePanel(panel?: Panel): void;
  closeAllPanels(): void;
  toast(text: string, style?: ToastStyle, opts?: ToastOptions): void;
  /** Take back a toast shown with `key` (no-op when it is gone). */
  dismissToast(key: string): void;
  confirm(opts: ConfirmOptions): Promise<boolean>;
  modal(opts: ModalOptions): ModalHandle;
  /** Bottom-sheet tooltip; returns a close function. */
  sheet(opts: SheetOptions): () => void;
  readonly current: ScreenId;
  /** Id of the top panel or null. */
  readonly topPanel: string | null;
  /** The HUD agent registers the 'game' screen. */
  onGameScreen(factory: ScreenFactory): void;
  /** Loading progress shown by the boot screen (0..1). */
  setLoadProgress(fraction: number, label?: string): void;
  /** Perform a "back" (Android back / Escape). Returns false when nothing handled it. */
  back(): boolean;
  on<K extends keyof UiEvents>(event: K, fn: (payload: UiEvents[K]) => void): () => void;
  readonly root: HTMLElement;
  readonly ctx: AppContext;
  dispose(): void;
}
