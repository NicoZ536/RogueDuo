/** Settings: shared view used by the 'settings' screen and the in-game 'settings' panel. */
import type { AppContext } from '@/app/api';
import { scrollArea, tabs, topBar, type TabItem } from '../../core/components';
import { clear, h, type Child } from '../../core/dom';
import type { Scope } from '../../core/lifecycle';
import type { UiRoot } from '../../core/types';
import { Panel, Screen } from '../../core/view';
import { SettingsBinder } from './bindings';
import { saveTab } from './saveTab';
import { audioTab, controlsTab, gameTab, graphicsTab, networkTab, type TabContext } from './tabs';

export type SettingsTabId = 'controls' | 'graphics' | 'audio' | 'game' | 'network' | 'save';

const TABS: (TabItem & { id: SettingsTabId; build(t: TabContext): Child[] })[] = [
  { id: 'controls', label: 'Steuerung', icon: 'hand', build: controlsTab },
  { id: 'graphics', label: 'Grafik', icon: 'eye', build: graphicsTab },
  { id: 'audio', label: 'Audio', icon: 'volume', build: audioTab },
  { id: 'game', label: 'Spiel', icon: 'dice', build: gameTab },
  { id: 'network', label: 'Netzwerk', icon: 'wifi', build: networkTab },
  { id: 'save', label: 'Spielstand', icon: 'journal', build: saveTab },
];

let lastTab: SettingsTabId = 'controls';

export function buildSettingsView(ctx: AppContext, ui: UiRoot, scope: Scope, initial?: string): HTMLElement {
  const bind = new SettingsBinder(ctx);
  const content = scrollArea(scope, { class: 'rd-settings__content' });
  let tabScope = scope.child();
  const show = (id: string): void => {
    const tab = TABS.find((t) => t.id === id) ?? TABS[0]!;
    lastTab = tab.id;
    tabScope.dispose();
    tabScope = scope.child();
    clear(content);
    content.scrollTop = 0;
    content.dataset.tab = tab.id;
    for (const c of tab.build({ ctx, ui, scope: tabScope, bind })) if (c) content.append(c as Node);
  };
  const start = TABS.some((t) => t.id === initial) ? (initial as SettingsTabId) : lastTab;
  const nav = tabs({ items: TABS, value: start, vertical: true, onChange: show });
  // an imported / reset profile replaces every value: rebuild the visible tab
  scope.add(ctx.profile.on('change', (e) => e.what === 'all' && show(nav.value())));
  show(start);
  return h('div.rd-settings', h('div.rd-scroll.rd-settings__nav', nav.el), h('div.rd-panel.rd-panel--ornate.rd-settings__panel', content));
}

/** Screen 'settings'. Params: `tab` (SettingsTabId). */
export class SettingsScreen extends Screen {
  mount(): void {
    this.el.classList.add('rd-settingsscreen');
    this.el.append(topBar({ title: 'Einstellungen', onBack: () => this.onBack() }), buildSettingsView(this.ctx, this.ui, this.scope, this.param<string | undefined>('tab', undefined)));
  }
}

/** Panel 'settings' (in-game). Params: `tab` (SettingsTabId). */
export class SettingsPanel extends Panel {
  override title = 'Einstellungen';
  override layout = 'full' as const;

  mount(): void {
    this.el.classList.add('rd-settingspanel');
    this.el.appendChild(buildSettingsView(this.ctx, this.ui, this.scope, this.param<string | undefined>('tab', undefined)));
  }
}
