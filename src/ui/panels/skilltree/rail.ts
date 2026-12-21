/**
 * Tree navigation: a strip with the four point pools (Klasse, Charakter, Vermächtnis, Pakt), each with its free
 * points, and next to it the trees of the open pool when it has more than one. Everything fits without scrolling,
 * so no pool is ever hidden below the fold.
 */
import type { PoolId } from '@/meta';
import { clear, h } from '../../core/dom';
import { fmtInt } from '../../core/format';
import { icon } from '../../core/icon';
import { poolFreeText, type TreeGroup, type TreeTab } from './model';
import { POOL_TEXT } from './text';

const POOL_ICON: Record<PoolId, string> = { class: 'crown:gold', character: 'soul:soul', permanent: 'seal:gold', coop: 'handshake:soul' };

export interface RailCallbacks {
  show(treeId: string): void;
  /** A pool without any tree was tapped: tell the player why. */
  explain(text: string): void;
}

export class TreeRail {
  readonly el: HTMLElement;
  private readonly strip = h('div.st-strip', { role: 'tablist', aria: { label: 'Talentbereiche' } });
  private readonly list = h('div.st-treelist', { role: 'tablist', aria: { label: 'Talentbäume' } });
  private readonly pools = new Map<PoolId, { btn: HTMLButtonElement; free: HTMLElement }>();
  private readonly tabs = new Map<string, { btn: HTMLButtonElement; count: HTMLElement }>();
  /** Last tree shown per pool: tapping the pool returns to it. */
  private readonly last = new Map<PoolId, string>();
  private groups: readonly TreeGroup[] = [];
  private listSig = '';

  constructor(private readonly cb: RailCallbacks) {
    this.el = h('nav.st-rail', this.strip, this.list);
  }

  /** The tree list is showing (the rail is then wider). */
  get hasList(): boolean {
    return !this.list.hidden;
  }

  render(groups: readonly TreeGroup[], activeTree: string | null): void {
    this.groups = groups;
    const active = groups.find((g) => g.tabs.some((t) => t.treeId === activeTree)) ?? null;
    if (active && activeTree) this.last.set(active.pool, activeTree);
    for (const g of groups) this.renderPool(g, g === active);
    this.renderList(groups, active, activeTree);
  }

  private renderPool(g: TreeGroup, on: boolean): void {
    let els = this.pools.get(g.pool);
    if (!els) {
      const free = h('span.st-pooltab__free');
      const btn = h('button.st-pooltab', { type: 'button', role: 'tab', data: { pool: g.pool } }, icon(POOL_ICON[g.pool], 28, { frame: 'round' }), h('span.st-pooltab__name', g.title), free);
      btn.addEventListener('click', () => this.openPool(g.pool));
      els = { btn, free };
      this.pools.set(g.pool, els);
      this.strip.appendChild(btn);
    }
    const usable = g.tabs.length > 0;
    els.btn.classList.toggle('is-active', on);
    els.btn.classList.toggle('is-empty', !usable);
    els.btn.setAttribute('aria-selected', String(on));
    els.btn.setAttribute('aria-label', `${g.title}: ${fmtInt(g.points.free)} ${POOL_TEXT[g.pool].unit} frei, ${fmtInt(g.points.spent)} vergeben`);
    els.free.textContent = usable ? poolFreeText(g.pool, g.points) : '–';
    els.free.classList.toggle('has-points', usable && g.points.free > 0);
  }

  private openPool(pool: PoolId): void {
    const g = this.groups.find((x) => x.pool === pool);
    if (!g) return;
    const last = this.last.get(pool);
    const tab = g.tabs.find((t) => t.treeId === last) ?? g.tabs[0];
    if (tab) this.cb.show(tab.treeId);
    else this.cb.explain(g.note ?? 'In dieser Version noch nicht enthalten.');
  }

  private renderList(groups: readonly TreeGroup[], active: TreeGroup | null, activeTree: string | null): void {
    // a missing class explains itself permanently; otherwise only pools with a choice of trees need the list
    const missing = groups.find((g) => g.pool === 'class' && g.tabs.length === 0 && g.note);
    const tabs = active && active.tabs.length > 1 ? active.tabs : [];
    const note = tabs.length === 0 ? (missing?.note ?? null) : null;
    this.list.hidden = tabs.length === 0 && !note;
    const sig = `${note ?? ''}|${tabs.map((t) => t.treeId).join(',')}`;
    if (sig !== this.listSig) {
      this.listSig = sig;
      clear(this.list);
      this.tabs.clear();
      for (const tab of tabs) this.list.appendChild(this.createTab(tab));
      if (note) this.list.appendChild(h('p.st-treelist__note', note));
    }
    for (const tab of tabs) {
      const els = this.tabs.get(tab.treeId);
      if (!els) continue;
      const on = tab.treeId === activeTree;
      els.btn.classList.toggle('is-active', on);
      els.btn.setAttribute('aria-selected', String(on));
      els.btn.setAttribute('aria-label', `${tab.label.replace(/\u00AD/g, '')}: ${fmtInt(tab.spent)} ${tab.pool === 'permanent' ? 'Seelenscherben investiert' : 'Punkte vergeben'}`);
      els.count.textContent = fmtInt(tab.spent);
      els.count.hidden = tab.spent === 0;
    }
  }

  private createTab(tab: TreeTab): HTMLElement {
    const count = h('span.st-tab__count');
    const btn = h(
      'button.st-tab',
      { type: 'button', role: 'tab', data: { tree: tab.treeId, role: tab.role }, style: { '--st-accent': tab.color } },
      h('span.st-tab__icon', icon(tab.icon, 28, { frame: 'round' }), count),
      h('span.st-tab__label', tab.label),
    );
    btn.addEventListener('click', () => this.cb.show(tab.treeId));
    this.tabs.set(tab.treeId, { btn, count });
    return btn;
  }
}
