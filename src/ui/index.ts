/**
 * UI package entry (see docs/UI_GUIDE.md).
 *
 *   import { createUi } from '@/ui';
 *   const ui = createUi(ctx, document.getElementById('app')!);
 *   ui.show('boot');
 */
import './styles';
import type { AppContext } from '@/app/api';
import { createUi as createUiRoot } from './core/ui';
import type { UiOptions, UiRoot } from './core/types';
import { registerCoreScreens } from './screens/register';

/** Create the UI root inside `root` and register the built-in menu screens / panels. */
export function createUi(ctx: AppContext, root: HTMLElement, opts?: UiOptions): UiRoot {
  registerCoreScreens();
  return createUiRoot(ctx, root, opts);
}

// core
export { h, append, clear, setChildren, setText, toggleClass, fromHtml, esc, type Attrs, type Child } from './core/dom';
export { Scope, type Disposable } from './core/lifecycle';
export { View, Screen, Panel, type PanelLayout } from './core/view';
export { registerScreen, registerPanel, hasScreen, hasPanel, registeredPanels } from './core/registry';
export { getUi, openPanel, openWorldPanel, closePanel, toast, confirmDialog, showSheet } from './core/ui';
export type { UiRoot, UiOptions, UiEvents, ToastStyle, ToastOptions, ConfirmOptions, ModalOptions, ModalAction, ModalHandle, SheetOptions, ScreenFactory, PanelFactory } from './core/types';
export { longPress, dragScroll, watchScrollEdges, type LongPressOptions } from './core/gestures';
export * from './core/format';
export * from './core/components';
export { icon, iconSvg, hasIcon, type IconOpts } from './core/icon';
export { emblemSvg, emblemEl, type EmblemOptions } from './core/emblem';

// screens: hooks for the app layer and reusable pieces for panel authors
export { setLobbyStartHooks, getLobbySession, type LobbyStartHooks } from './screens/lobby/common';
export { ClassBrowser, abilitySheet, type ClassBrowserOptions } from './screens/classes/browser';
export { newCharacter, selectClass, setClassSelector, type ClassSelector } from './screens/classes/character';
export { buildSettingsView, type SettingsTabId } from './screens/settings/view';
export { SettingsBinder, SETTING_RANGES } from './screens/settings/bindings';
export { WEAPON_NAMES, WEAPON_GLYPHS, ROUTE_TEXT, classIcon, availableClasses, localName } from './screens/shared';
export { hasJoinLink, takeJoinLink } from './screens/joinLink';
