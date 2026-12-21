/**
 * Base class of the three hub building panels (smith, alchemist, artifact master).
 *
 * Layout: the window head carries a back button (top-left), the building's NPC with a bark, the building level and
 * the shared resources; the body has a vertical tab rail on the left and the active tab on the right. Tabs whose
 * feature key is not unlocked yet show which building level unlocks them.
 */
import type { AppContext } from '@/app/api';
import type { Profile } from '@/save/schema';
import { hasFeature } from '@/meta';
import { iconButton } from '../../../core/components';
import { clear, h, setText } from '../../../core/dom';
import { fmtCompact } from '../../../core/format';
import { icon } from '../../../core/icon';
import type { Scope } from '../../../core/lifecycle';
import type { UiRoot } from '../../../core/types';
import { Panel } from '../../../core/view';
import { GOLD_ICON, SHARD_ICON, buildingModel, featureLock, type BuildingModel, type CraftBuilding } from './model';
import { lockedState } from './widgets';

export interface TabHost {
  readonly ctx: AppContext;
  readonly ui: UiRoot;
  /** Scope of the active tab (disposed when the tab is left or rebuilt). */
  readonly scope: Scope;
  readonly building: CraftBuilding;
  /** Switch to another tab of this panel. */
  goTab(id: string): void;
}

export interface TabView {
  el: HTMLElement;
  /** The profile changed: re-read everything shown. */
  refresh(): void;
  /** Back / Escape: return true when a sub view was closed. */
  onBack?(): boolean;
}

export interface TabSpec {
  id: string;
  label: string;
  icon: string;
  /** Feature key that gates the tab; `what` names it in the locked sentence ("Verzauberungen"). */
  feature?: string;
  what?: string;
  /** Extra line under the locked sentence. */
  lockedHint?: string;
  /** The tab stays usable without the feature when this returns true (e.g. owned scrolls work without the building). */
  bypass?(profile: Profile): boolean;
  build(host: TabHost): TabView;
}

export const UPGRADE_TAB = 'ausbau';

/** A tab is locked while its feature key is missing (and no bypass applies). */
export function tabLocked(spec: TabSpec, profile: Profile): boolean {
  return !!spec.feature && !hasFeature(profile.campaign, spec.feature) && !spec.bypass?.(profile);
}

const lastTab = new Map<string, string>();
const opened = new Map<string, number>();

export abstract class CraftingPanel extends Panel {
  override layout = 'full' as const;
  protected abstract readonly building: CraftBuilding;
  /** Tabs in rail order, including the building tab (id UPGRADE_TAB). */
  protected abstract tabSpecs(): TabSpec[];

  private readonly head = h('div.cr-head');
  private readonly rail = h('div.rd-tabs.rd-tabs--vertical.cr-rail__tabs', { role: 'tablist' });
  private readonly main = h('div.cr-main');
  private specs: TabSpec[] = [];
  private activeId = '';
  private active: TabView | null = null;
  private activeLocked = false;
  private tabScope: Scope | null = null;
  private bark = '';
  private refs: { gold?: HTMLElement; shards?: HTMLElement; level?: HTMLElement; levelName?: HTMLElement } = {};

  constructor(ctx: AppContext, params?: Record<string, unknown>) {
    super(ctx, params);
    // the panel stack reads headerActions right after construction, before mount()
    this.headerActions = [this.head];
  }

  mount(): void {
    const id = this.building;
    this.el.classList.add('cr', `cr--${id}`);
    // the framed window around this.el: lets the stylesheet turn the head into the NPC plate
    this.el.parentElement?.classList.add('cr-window');
    this.specs = this.tabSpecs();
    const model = buildingModel(this.ctx.profile.profile, id);
    const n = (opened.get(id) ?? 0) + 1;
    opened.set(id, n);
    const barks = model.npc?.barks ?? [];
    this.bark = barks.length ? (barks[(n - 1 + model.level) % barks.length] as string) : '';
    this.setTitle(model.def.name);
    this.buildHead(model);
    this.el.append(h('div.rd-scroll.cr-rail', this.rail), this.main);

    const wanted = this.param<string>('tab', '');
    const remembered = lastTab.get(id) ?? '';
    const first = model.level <= 0 ? UPGRADE_TAB : (this.specs.find((s) => s.id === wanted) ?? this.specs.find((s) => s.id === remembered) ?? this.specs[0])?.id ?? UPGRADE_TAB;
    this.buildRail(model);
    this.show(first);
    this.sub(this.ctx.profile.on('change', () => this.refresh()));
  }

  override onBack(): boolean {
    return this.active?.onBack?.() ?? false;
  }

  override onResume(): void {
    this.refresh();
  }

  /** Id of the tab on screen. */
  get tab(): string {
    return this.activeId;
  }

  /** Switch tabs (also used by the locked states and by tests). */
  show(id: string): void {
    const spec = this.specs.find((s) => s.id === id) ?? this.specs[0];
    if (!spec) return;
    this.tabScope?.dispose();
    const scope = this.scope.child();
    this.tabScope = scope;
    this.activeId = spec.id;
    lastTab.set(this.building, spec.id);
    clear(this.main);
    this.main.dataset.tab = spec.id;
    const profile = this.ctx.profile.profile;
    this.activeLocked = tabLocked(spec, profile);
    if (this.activeLocked && spec.feature) {
      const lock = featureLock(profile, this.building, spec.feature, spec.what ?? spec.label);
      this.active = { el: lockedState(lock, spec.lockedHint ?? 'Baut das Gebäude aus, um diese Arbeit freizuschalten.', () => this.show(UPGRADE_TAB)), refresh: () => undefined };
    } else {
      try {
        this.active = spec.build({ ctx: this.ctx, ui: this.ui, scope, building: this.building, goTab: (t) => this.show(t) });
      } catch (err) {
        console.error(`[crafting] building tab "${spec.id}" failed`, err);
        this.active = { el: h('div.cr-empty', h('div.cr-empty__title', 'Dieser Bereich konnte nicht geladen werden.')), refresh: () => undefined };
      }
    }
    this.main.appendChild(this.active.el);
    this.paintRail();
  }

  private refresh(): void {
    const profile = this.ctx.profile.profile;
    const model = buildingModel(profile, this.building);
    this.paintHead(model);
    this.buildRail(model);
    const spec = this.specs.find((s) => s.id === this.activeId);
    const locked = !!spec && tabLocked(spec, profile);
    if (locked !== this.activeLocked) this.show(this.activeId);
    else this.active?.refresh();
  }

  // ── head ───────────────────────────────────────────────────────────────────
  private buildHead(model: BuildingModel): void {
    const npc = model.npc;
    clear(this.head);
    this.refs.level = h('span.cr-head__lvl');
    this.refs.levelName = h('span.cr-head__lvlname');
    this.refs.gold = h('span.rd-num');
    this.refs.shards = h('span.rd-num');
    this.head.append(
      iconButton({ icon: 'back', label: 'Zurück', sfx: 'ui_back', onClick: () => void this.ui.back() }),
      h('div.cr-head__npc', { style: npc ? { '--cr-npc': npc.color } : undefined }, icon(npc ? `${model.def.icon}:${npc.color}` : model.def.icon, 38, { frame: 'round' })),
      h(
        'div.cr-head__text',
        h('div.cr-head__name', h('span', npc?.name ?? model.def.name), npc ? h('small', npc.title) : null),
        this.bark ? h('div.cr-head__bark', `„${this.bark}“`) : h('div.cr-head__bark', model.def.desc),
      ),
      h('div.cr-head__level', { title: 'Ausbaustufe' }, this.refs.level, this.refs.levelName),
      h('div.cr-head__res', { aria: { label: 'Gold' } }, icon(GOLD_ICON, 20), this.refs.gold),
      h('div.cr-head__res.cr-head__res--soul', { aria: { label: 'Seelenscherben' } }, icon(SHARD_ICON, 20), this.refs.shards),
    );
    this.paintHead(model);
  }

  private paintHead(model: BuildingModel): void {
    const p = this.ctx.profile.profile;
    if (this.refs.gold) setText(this.refs.gold, fmtCompact(p.gold));
    if (this.refs.shards) setText(this.refs.shards, fmtCompact(p.soulShards));
    if (this.refs.level) setText(this.refs.level, model.level > 0 ? `Stufe ${model.level}` : 'Verfallen');
    if (this.refs.levelName) setText(this.refs.levelName, model.current?.name ?? model.def.name);
  }

  // ── rail ───────────────────────────────────────────────────────────────────
  private buildRail(model: BuildingModel): void {
    const profile = this.ctx.profile.profile;
    clear(this.rail);
    for (const spec of this.specs) {
      const locked = tabLocked(spec, profile);
      const lock = locked && spec.feature ? featureLock(profile, this.building, spec.feature, spec.what ?? spec.label) : null;
      let sub: HTMLElement | null = null;
      if (spec.id === UPGRADE_TAB) sub = h('span.cr-tab__sub', { class: model.canUpgrade ? 'is-ready' : undefined }, model.canUpgrade ? 'Ausbau möglich' : model.next ? `Stufe ${model.level} von ${model.maxLevel}` : 'Voll ausgebaut');
      else if (lock) sub = h('span.cr-tab__sub.cr-tab__sub--lock', icon('lock', 12), lock.level > 0 ? `ab Stufe ${lock.level}` : 'gesperrt');
      const b = h(
        'button.rd-tab.cr-tab',
        { type: 'button', role: 'tab', class: locked ? 'is-locked' : undefined, data: { tab: spec.id }, aria: { label: lock ? `${spec.label}, gesperrt bis Stufe ${lock.level}` : spec.label } },
        icon(spec.icon, 20),
        h('span.cr-tab__text', h('span.cr-tab__label', spec.label), sub),
      );
      b.addEventListener('click', () => {
        if (this.activeId !== spec.id) this.show(spec.id);
      });
      this.rail.appendChild(b);
    }
    this.paintRail();
  }

  private paintRail(): void {
    for (const b of Array.from(this.rail.children) as HTMLElement[]) {
      const on = b.dataset.tab === this.activeId;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', String(on));
    }
  }
}
