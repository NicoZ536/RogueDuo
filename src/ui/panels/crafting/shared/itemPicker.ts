/**
 * Shared item picker: a grid of item tiles with kind chips and a filter dialog (source, minimum rarity).
 * Single selection (tap = select, details live in the tab's side sheet) or multi selection (salvage).
 * Lists longer than PAGE_SIZE are rendered page by page ("Weitere anzeigen").
 */
import type { Rarity } from '@/shared/ids';
import { RARITY_NAMES } from '@/shared/ids';
import { KIND_NAMES } from '@/meta';
import { iconButton, scrollArea, segmented } from '../../../core/components';
import { clear, h } from '../../../core/dom';
import { longPress } from '../../../core/gestures';
import { icon } from '../../../core/icon';
import type { Scope } from '../../../core/lifecycle';
import type { UiRoot } from '../../../core/types';
import { DEFAULT_PICKER_FILTER, KIND_ICONS, activeFilterCount, filterEntries, presentKinds, type PickerEntry, type PickerFilter, type PickerSource } from './model';
import { emptyState } from './widgets';

export const PAGE_SIZE = 120;

export interface ItemPickerOptions {
  scope: Scope;
  ui: UiRoot;
  /** Current candidates (called on every refresh). */
  entries(): PickerEntry[];
  multi?: boolean;
  /** Offer the "Getragen / Lager" source filter (false when only stash items qualify). */
  sources?: boolean;
  /** Single mode: selection changed (null = nothing selected). */
  onSelect?(entry: PickerEntry | null): void;
  /** Multi mode: the set of selected uids changed. */
  onMulti?(uids: string[]): void;
  /** Long press on a tile (full tooltip). */
  onInspect?(entry: PickerEntry): void;
  /** Tap on an entry that cannot be chosen. */
  onDisabled?(entry: PickerEntry): void;
  empty: { icon: string; title: string; text: string };
  /** Filter state shared between rebuilds of the same tab. */
  filter?: PickerFilter;
}

const MIN_RARITIES: (Rarity | 'all')[] = ['all', 'uncommon', 'rare', 'epic', 'legendary'];

export class ItemPicker {
  readonly el: HTMLElement;
  readonly filter: PickerFilter;
  private readonly strip: HTMLElement;
  private readonly grid: HTMLElement;
  private readonly scroll: HTMLElement;
  private all: PickerEntry[] = [];
  private shown: PickerEntry[] = [];
  private pages = 1;
  private selected: string | null = null;
  private readonly multi = new Set<string>();

  constructor(private readonly o: ItemPickerOptions) {
    this.filter = o.filter ?? { ...DEFAULT_PICKER_FILTER };
    this.strip = h('div.cr-picker__strip');
    this.grid = h('div.cr-picker__grid', { role: 'listbox', aria: { label: 'Gegenstände', multiselectable: o.multi ? true : undefined } });
    this.scroll = scrollArea(o.scope, { class: 'cr-picker__scroll' }, this.grid);
    this.el = h('div.cr-picker', this.strip, this.scroll);
    if (o.onInspect) {
      // one delegated long-press for all tiles (hold = full tooltip)
      o.scope.add(
        longPress(this.grid, (ev) => {
          const tile = (ev.target as HTMLElement | null)?.closest?.('.cr-tile') as HTMLElement | null;
          const entry = this.all.find((x) => x.uid === tile?.dataset.uid);
          if (entry) o.onInspect?.(entry);
        }),
      );
    }
    this.refresh();
  }

  /** Uid of the selected entry (single mode). */
  get value(): string | null {
    return this.selected;
  }

  get multiValue(): string[] {
    return Array.from(this.multi);
  }

  /** Entries after filtering (what the grid shows over all pages). */
  get visible(): readonly PickerEntry[] {
    return this.shown;
  }

  entry(uid: string | null): PickerEntry | null {
    return (uid && this.all.find((e) => e.uid === uid)) || null;
  }

  select(uid: string | null, notify = true): void {
    this.selected = uid && this.all.some((e) => e.uid === uid && !e.disabled) ? uid : null;
    this.paintSelection();
    if (notify) this.o.onSelect?.(this.entry(this.selected));
  }

  setMulti(uids: readonly string[], notify = true): void {
    this.multi.clear();
    for (const uid of uids) if (this.all.some((e) => e.uid === uid && !e.disabled)) this.multi.add(uid);
    this.paintSelection();
    if (notify) this.o.onMulti?.(this.multiValue);
  }

  /** Re-read the candidates (after the profile changed); drops selections that no longer exist. */
  refresh(): void {
    this.all = this.o.entries();
    if (this.selected && !this.all.some((e) => e.uid === this.selected && !e.disabled)) {
      this.selected = null;
      this.o.onSelect?.(null);
    }
    let dropped = false;
    for (const uid of Array.from(this.multi)) {
      if (!this.all.some((e) => e.uid === uid && !e.disabled)) {
        this.multi.delete(uid);
        dropped = true;
      }
    }
    if (dropped) this.o.onMulti?.(this.multiValue);
    const kinds = presentKinds(this.all);
    if (this.filter.kind !== 'all' && !kinds.includes(this.filter.kind)) this.filter.kind = 'all';
    this.renderStrip(kinds);
    this.renderGrid();
  }

  private renderStrip(kinds: ReturnType<typeof presentKinds>): void {
    clear(this.strip);
    const active = activeFilterCount(this.filter);
    const filterBtn = iconButton({ icon: 'filter', label: active ? `Filter (${active} aktiv)` : 'Filter', onClick: () => this.openFilter() });
    filterBtn.classList.add('cr-picker__filter');
    filterBtn.classList.toggle('is-on', active > 0);
    this.strip.appendChild(filterBtn);
    const chips = h('div.rd-scroll.rd-scroll--x.cr-picker__chips', { role: 'tablist', aria: { label: 'Art' }, data: { allowTouch: '' } });
    const chip = (value: PickerFilter['kind'], text: string, glyph?: string): void => {
      const b = h('button.cr-chip', { type: 'button', role: 'tab', class: this.filter.kind === value ? 'is-active' : undefined, aria: { selected: this.filter.kind === value, label: text }, data: { kind: value } }, glyph ? icon(glyph, 20) : null, glyph ? null : h('span', text));
      b.addEventListener('click', () => {
        if (this.filter.kind === value) return;
        this.filter.kind = value;
        this.pages = 1;
        this.scroll.scrollTop = 0;
        this.renderStrip(presentKinds(this.all));
        this.renderGrid();
      });
      chips.appendChild(b);
    };
    if (kinds.length > 1) {
      chip('all', 'Alle');
      for (const k of kinds) chip(k, KIND_NAMES[k], KIND_ICONS[k]);
    } else {
      chips.appendChild(h('span.cr-picker__count', this.countText()));
    }
    this.strip.appendChild(chips);
  }

  private countText(): string {
    const n = filterEntries(this.all, this.filter).length;
    return n === 1 ? '1 Gegenstand' : `${n} Gegenstände`;
  }

  private openFilter(): void {
    const f = this.filter;
    const body = h('div.cr-filter');
    if (this.o.sources !== false) {
      const src = segmented<PickerSource>({
        label: 'Herkunft',
        value: f.source,
        options: [
          { value: 'all', label: 'Alles' },
          { value: 'equipped', label: 'Getragen' },
          { value: 'inventory', label: 'Lager' },
        ],
        onChange: (v) => void (f.source = v),
      });
      body.append(h('div.cr-filter__label', 'Herkunft'), src.el);
    }
    const rar = segmented<Rarity | 'all'>({
      label: 'Seltenheit ab',
      value: f.minRarity,
      options: MIN_RARITIES.map((r) => ({ value: r, label: r === 'all' ? 'Alle' : RARITY_NAMES[r] })),
      onChange: (v) => void (f.minRarity = v),
    });
    body.append(h('div.cr-filter__label', 'Seltenheit ab'), h('div.cr-filter__wide', { data: { allowTouch: '' } }, rar.el));
    const apply = (): void => {
      this.pages = 1;
      this.scroll.scrollTop = 0;
      this.refresh();
    };
    this.o.ui.modal({
      title: 'Filter',
      body,
      onDismiss: apply,
      actions: [
        {
          label: 'Zurücksetzen',
          variant: 'ghost',
          run: () => {
            f.source = 'all';
            f.minRarity = 'all';
            apply();
          },
        },
        { label: 'Anwenden', variant: 'primary', run: apply },
      ],
    });
  }

  private renderGrid(): void {
    clear(this.grid);
    this.shown = filterEntries(this.all, this.filter);
    this.scroll.querySelector('.cr-empty')?.remove();
    this.scroll.querySelector('.cr-picker__more')?.remove();
    if (this.shown.length === 0) {
      const filtered = this.all.length > 0;
      this.scroll.appendChild(
        filtered
          ? emptyState({ icon: 'filter', title: 'Nichts gefunden', text: 'Kein Gegenstand passt zu diesem Filter.', action: { label: 'Filter zurücksetzen', onClick: () => this.resetFilter() } })
          : emptyState(this.o.empty),
      );
      return;
    }
    const limit = Math.min(this.shown.length, this.pages * PAGE_SIZE);
    for (let i = 0; i < limit; i++) this.grid.appendChild(this.tile(this.shown[i] as PickerEntry));
    if (limit < this.shown.length) {
      const more = h('button.rd-btn.rd-btn--ghost.rd-btn--block.cr-picker__more', { type: 'button' }, `Weitere anzeigen (${this.shown.length - limit})`);
      more.addEventListener('click', () => {
        this.pages++;
        this.renderGrid();
      });
      this.scroll.appendChild(more);
    }
  }

  private resetFilter(): void {
    this.filter.source = 'all';
    this.filter.minRarity = 'all';
    this.filter.kind = 'all';
    this.pages = 1;
    this.refresh();
  }

  private tile(e: PickerEntry): HTMLElement {
    const on = this.o.multi ? this.multi.has(e.uid) : this.selected === e.uid;
    const el = h(
      'button.cr-tile',
      {
        type: 'button',
        role: 'option',
        class: [`cr-tile--${e.rarity}`, on && 'is-selected', e.disabled && 'is-disabled', e.where === 'equipped' && 'is-equipped'],
        aria: { selected: on, label: e.name + (e.where === 'equipped' ? ', getragen' : '') + (e.disabled ? `, ${e.disabled}` : '') },
        data: { uid: e.uid },
      },
      icon(e.icon, 48, { frame: 'item', rarity: e.rarity, dim: !!e.disabled }),
      e.badge ? h('span.cr-tile__badge', e.badge) : null,
      e.where === 'equipped' ? h('span.cr-tile__worn', { title: 'Getragen' }, icon('user', 12)) : null,
      e.item.locked ? h('span.cr-tile__lock', icon('lock', 12)) : null,
      this.o.multi ? h('span.cr-tile__check', icon('check', 14)) : null,
    );
    el.addEventListener('click', () => this.tap(e));
    return el;
  }

  private tap(e: PickerEntry): void {
    if (e.disabled) {
      this.o.onDisabled?.(e);
      return;
    }
    if (this.o.multi) {
      if (this.multi.has(e.uid)) this.multi.delete(e.uid);
      else this.multi.add(e.uid);
      this.paintSelection();
      this.o.onMulti?.(this.multiValue);
      return;
    }
    this.selected = e.uid;
    this.paintSelection();
    this.o.onSelect?.(e);
  }

  private paintSelection(): void {
    for (const el of Array.from(this.grid.children) as HTMLElement[]) {
      const uid = el.dataset.uid ?? '';
      const on = this.o.multi ? this.multi.has(uid) : this.selected === uid;
      el.classList.toggle('is-selected', on);
      el.setAttribute('aria-selected', String(on));
    }
  }
}
