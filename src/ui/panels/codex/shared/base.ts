/**
 * Base class of the hub building panels in this folder: window title with NPC, a level chip in the window head,
 * a vertical tab rail (content tabs + "Ausbau") and a content area that hosts one TabView at a time.
 */
import type { AppContext } from '@/app/api';
import { DB } from '@/data/registry';
import type { HubBuildingId } from '@/shared/ids';
import { iconButton, pips, tabs, type TabItem } from '../../../core/components';
import { h, setChildren } from '../../../core/dom';
import type { Scope } from '../../../core/lifecycle';
import type { UiRoot } from '../../../core/types';
import { Panel } from '../../../core/view';
import { buildingVm } from './building';
import { scrollBox } from './widgets';

export const BUILD_TAB = 'ausbau';

export abstract class TabView {
  readonly el = h('div.rd-cx-tab');
  constructor(
    protected readonly host: BuildingPanel,
    protected readonly scope: Scope,
  ) {}

  protected get ctx(): AppContext {
    return this.host.app;
  }
  protected get ui(): UiRoot {
    return this.host.ui;
  }

  /** (Re)build the view from the current profile. Must keep selection / scroll state where sensible. */
  abstract render(): void;
  /** Back / Escape: return true when a sub view was closed. */
  onBack(): boolean {
    return false;
  }
  /** The running session's RunState changed. */
  onRun(): void {}
}

export interface TabSpec extends TabItem {
  create(host: BuildingPanel, scope: Scope): TabView;
}

export abstract class BuildingPanel extends Panel {
  override layout = 'full' as const;
  protected abstract readonly building: HubBuildingId;
  private specs: TabSpec[] = [];
  private rail: ReturnType<typeof tabs> | null = null;
  private readonly contentEl = h('div.rd-cx__main');
  private readonly chipEl = h('button.rd-cx-levelchip', { type: 'button' });
  private tab: TabView | null = null;
  private tabScope: Scope | null = null;
  private tabId = '';
  private refreshQueued = false;

  constructor(ctx: AppContext, params?: Record<string, unknown>) {
    super(ctx, params);
    // the panel stack reads headerActions before mount()
    this.headerActions = [this.chipEl];
    this.chipEl.addEventListener('click', () => this.showTab(BUILD_TAB));
  }

  /** Public accessors for tab views. */
  get app(): AppContext {
    return this.ctx;
  }
  get buildingId(): HubBuildingId {
    return this.building;
  }
  get activeTab(): string {
    return this.tabId;
  }

  /** Content tabs of the building (the "Ausbau" tab is appended by the base class). */
  protected abstract contentTabs(): TabSpec[];
  /** The building tab view (each panel may decorate it). */
  protected abstract buildTab(): TabSpec;
  /** Tab opened when no `tab` parameter is given. */
  protected defaultTab(): string {
    const vm = buildingVm(this.ctx.profile.profile, this.building);
    return vm && vm.level > 0 ? (this.specs[0]?.id ?? BUILD_TAB) : BUILD_TAB;
  }

  mount(): void {
    const def = DB.hubBuildings.find(this.building);
    const npc = def ? DB.npcs.find(def.npc) : undefined;
    // "Bibliothek · Archivarin Selma"; long NPC titles ("Meisterin der Trainingshalle") would only repeat the
    // building name and get cut off, so those show the name alone
    this.title = def ? (npc ? `${def.name} · ${npc.title.length <= 14 ? `${npc.title} ` : ''}${npc.name}` : def.name) : this.title;
    this.el.classList.add('rd-cx');
    this.el.dataset.building = this.building;

    // back control at the top-left of the window head (the stack adds the close button on the right)
    this._titleEl?.before(
      iconButton({
        icon: 'back',
        label: 'Zurück',
        sfx: 'ui_back',
        onClick: () => {
          if (!this.onBack()) this.close();
        },
      }),
    );

    this.specs = [...this.contentTabs(), this.buildTab()];
    const wanted = this.param('tab', '');
    const initial = this.specs.some((s) => s.id === wanted) ? wanted : this.defaultTab();
    this.rail = tabs({ items: this.specs.map((s) => ({ id: s.id, label: s.label, icon: s.icon })), value: initial, vertical: true, onChange: (id) => this.showTab(id) });
    for (const s of this.specs) {
      const b = this.rail.el.querySelector<HTMLElement>(`[data-tab="${s.id}"]`);
      b?.setAttribute('aria-label', s.label);
    }
    const railScroll = scrollBox(this.scope, 'rd-cx__rail');
    railScroll.appendChild(this.rail.el);
    this.el.append(railScroll, this.contentEl);

    this.sub(this.ctx.profile.on('change', () => this.queueRefresh()));
    const game = this.ctx.game;
    if (game) this.sub(game.on('run', () => this.tab?.onRun()));
    this.paintChip();
    this.showTab(initial);
  }

  showTab(id: string): void {
    const spec = this.specs.find((s) => s.id === id);
    if (!spec || (this.tab && this.tabId === id)) return;
    this.tabScope?.dispose();
    this.tabScope = this.scope.child();
    this.tabId = id;
    this.rail?.set(id);
    this.chipEl.classList.toggle('is-on', id === BUILD_TAB);
    const tab = spec.create(this, this.tabScope);
    this.tab = tab;
    tab.el.dataset.tabview = id;
    this.contentEl.replaceChildren(tab.el);
    try {
      tab.render();
    } catch (err) {
      console.error(`[codex] rendering tab "${id}" failed`, err);
      this.ctx.toast('Dieser Bereich konnte nicht aufgebaut werden.', 'bad');
    }
  }

  /** Coalesce profile changes into one re-render of the visible tab. */
  private queueRefresh(): void {
    if (this.refreshQueued) return;
    this.refreshQueued = true;
    queueMicrotask(() => {
      this.refreshQueued = false;
      if (this.scope.disposed) return;
      this.paintChip();
      try {
        this.tab?.render();
      } catch (err) {
        console.error('[codex] refresh failed', err);
      }
    });
  }

  private paintChip(): void {
    const vm = buildingVm(this.ctx.profile.profile, this.building);
    if (!vm) {
      this.chipEl.hidden = true;
      return;
    }
    const label = vm.level > 0 ? `Stufe ${vm.level}` : 'Nicht errichtet';
    setChildren(this.chipEl, pips(vm.level, vm.maxLevel, `Ausbaustufe ${vm.level} von ${vm.maxLevel}`), h('span.rd-cx-levelchip__text', label), vm.canUpgrade ? h('span.rd-cx-levelchip__dot', { title: 'Ausbau möglich' }) : null);
    this.chipEl.setAttribute('aria-label', `${label} – Ausbau anzeigen${vm.canUpgrade ? ' (Ausbau möglich)' : ''}`);
    this.chipEl.classList.toggle('can-upgrade', vm.canUpgrade);
  }

  override onBack(): boolean {
    return this.tab?.onBack() ?? false;
  }
}
