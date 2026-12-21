/**
 * Panel 'inventory': shared stash + equipment doll of the active character, supplies and mailbox.
 *
 *   openPanel('inventory')                       // stash
 *   openPanel('inventory', { tab: 'supplies' })  // consumables / materials
 *   openPanel('inventory', { uid })              // stash with one item opened
 */
import { DB } from '@/data/registry';
import type { ItemInstance } from '@/data/types';
import { KIND_NAMES, SLOT_NAMES, findItem, itemName } from '@/meta';
import { RARITIES, RARITY_NAMES, type EquipSlot } from '@/shared/ids';
import { button, listRow, scrollArea, tabs } from '../../core/components';
import { clear, h } from '../../core/dom';
import { fmtInt } from '../../core/format';
import { icon } from '../../core/icon';
import { Panel } from '../../core/view';
import { InventoryActions } from './actions';
import { DetailView } from './detailView';
import {
  DOLL_SLOTS,
  ITEM_KINDS,
  KIND_GLYPHS,
  SLOT_KIND,
  SORT_HINTS,
  SORT_LABELS,
  SORT_MODES,
  activeFilterCount,
  capacityInfo,
  cellVm,
  defaultFilter,
  detailVm,
  formatMaterials,
  pruneSelection,
  rarityCounts,
  salvageSummary,
  selectRarity,
  suppliesVm,
  toggleIn,
  visibleItems,
  type GearFilterState,
  type InventoryTab,
} from './model';
import { chipButton, emptyState, itemCell } from './parts';
import { SuppliesView } from './suppliesView';

/** Cells rendered at once; more are appended while scrolling (keeps huge stashes cheap). */
export const GRID_PAGE = 120;

export class InventoryPanel extends Panel {
  override title = 'Inventar';
  override layout = 'full' as const;

  private readonly actions = new InventoryActions(this.ctx);
  private tab: InventoryTab = this.param<InventoryTab>('tab', 'gear');
  private filter: GearFilterState = defaultFilter();
  private selected: string | null = this.param<string | null>('uid', null);
  private multi = false;
  private selection = new Set<string>();
  private limit = GRID_PAGE;
  private closing = false;
  private wasBlocked: string | null = null;

  private readonly tabsCtl = tabs({
    items: [
      { id: 'gear', label: 'Ausrüstung', icon: 'backpack' },
      { id: 'supplies', label: 'Vorräte', icon: 'flask' },
      { id: 'mailbox', label: 'Postfach', icon: 'chest' },
    ],
    value: this.tab,
    onChange: (id) => this.setTab(id as InventoryTab),
  });
  private readonly capEl = h('span.rd-inv__cap');
  override headerActions: Node[] = [this.capEl, this.tabsCtl.el];

  private readonly dollEl = h('div.rd-inv__slots');
  private readonly noticeEl = h('div.rd-inv__notice', { hidden: true });
  private readonly barEl = h('div.rd-inv__bar');
  private readonly yieldEl = h('div.rd-inv__yield', { hidden: true });
  private readonly gridEl = h('div.rd-inv__grid');
  private gridScroll!: HTMLElement;
  private supplies!: SuppliesView;
  private detail!: DetailView;
  private mailCount: HTMLElement | null = null;

  mount(): void {
    this.el.classList.add('rd-inv');
    this.tabsCtl.el.classList.add('rd-inv-tabs');
    const mailTab = this.tabsCtl.el.querySelector<HTMLElement>('[data-tab="mailbox"]');
    if (mailTab) {
      this.mailCount = h('span.rd-inv-tabs__count');
      mailTab.appendChild(this.mailCount);
    }

    this.gridScroll = scrollArea(this.scope, { class: 'rd-inv__scroll' }, this.gridEl);
    this.gridScroll.addEventListener('scroll', () => this.onGridScroll(), { passive: true });
    this.supplies = new SuppliesView(this.scope, () => this.ui, this.actions);
    this.detail = new DetailView(this.scope, {
      close: () => this.closeDetail(),
      equip: (uid, slot) => this.equip(uid, slot),
      unequip: (slot) => {
        if (this.actions.unequip(slot)) this.closeDetail();
      },
      swap: (slot) => {
        const other = (slot.endsWith('1') ? slot.replace('1', '2') : slot.replace('2', '1')) as EquipSlot;
        this.actions.swap(slot, other);
      },
      toggleLock: (uid) => void this.actions.toggleLock(uid),
      salvage: (uid) => void this.actions.salvageOne(uid).then((ok) => ok && this.selected === uid && this.closeDetail()),
      sell: (uid) => void this.actions.sell(uid).then((ok) => ok && this.selected === uid && this.closeDetail()),
      claimMailbox: () => {
        this.actions.claimMailbox();
      },
      compareSlot: (slot) => this.markTarget(slot),
    });

    const doll = scrollArea(this.scope, { class: 'rd-inv__doll' }, this.dollEl);
    const main = h('div.rd-inv__main', this.noticeEl, this.barEl, this.yieldEl, this.gridScroll, this.supplies.el, this.detail.el);
    this.el.append(doll, main);

    this.sub(
      this.ctx.profile.on('change', ({ what }) => {
        if (this.closing || what === 'settings') return;
        this.render();
      }),
    );
    if (this.ctx.game) {
      this.sub(
        this.ctx.game.on('run', () => {
          if (this.actions.blocked() !== this.wasBlocked) this.render();
        }),
      );
    }
    // an item opened through params loses its "new" marker like a tapped one
    if (this.selected) this.actions.seen(this.selected);
    this.render();
  }

  override unmount(): void {
    // everything the player has looked at is no longer "new" the next time the stash opens
    this.closing = true;
    this.actions.seen();
  }

  override onBack(): boolean {
    if (this.detail.open) {
      this.closeDetail();
      return true;
    }
    if (this.multi) {
      this.setMulti(false);
      return true;
    }
    return false;
  }

  // ── state changes ──────────────────────────────────────────────────────────

  private setTab(tab: InventoryTab): void {
    this.tab = tab;
    this.tabsCtl.set(tab);
    this.selected = null;
    this.multi = false;
    this.selection.clear();
    this.limit = GRID_PAGE;
    this.gridScroll.scrollTop = 0;
    this.render();
  }

  private setMulti(on: boolean): void {
    this.multi = on;
    this.selection.clear();
    this.selected = null;
    this.render();
  }

  private setFilter(next: Partial<GearFilterState>): void {
    this.filter = { ...this.filter, ...next };
    this.limit = GRID_PAGE;
    this.gridScroll.scrollTop = 0;
    this.render();
  }

  private openItem(uid: string): void {
    this.selected = uid;
    const loc = findItem(this.ctx.profile.profile, uid);
    if (loc?.item.isNew) this.actions.seen(uid); // emits 'change' → render()
    else this.render();
  }

  private closeDetail(): void {
    if (this.selected === null && !this.detail.open) return;
    this.selected = null;
    this.render();
  }

  private equip(uid: string, slot: EquipSlot | undefined): void {
    const name = itemName(findItem(this.ctx.profile.profile, uid)?.item ?? ({} as ItemInstance));
    if (!this.actions.equip(uid, slot)) return;
    this.ctx.toast(`${name} angelegt.`, 'good');
    this.closeDetail();
  }

  private onCell(uid: string): void {
    if (!this.multi) {
      this.openItem(uid);
      return;
    }
    const item = this.ctx.profile.profile.inventory.find((it) => it.uid === uid);
    if (!item) return;
    if (item.locked) {
      this.ctx.toast('Gesperrte Gegenstände sind vor dem Zerlegen geschützt.', 'info');
      return;
    }
    if (this.selection.has(uid)) this.selection.delete(uid);
    else this.selection.add(uid);
    this.render();
  }

  private onGridScroll(): void {
    const el = this.gridScroll;
    if (el.scrollTop + el.clientHeight < el.scrollHeight - 160) return;
    const total = this.tab === 'mailbox' ? (this.ctx.profile.profile.mailbox?.length ?? 0) : this.ctx.profile.profile.inventory.length;
    if (this.limit >= total) return;
    this.limit += GRID_PAGE / 2;
    this.renderGrid();
  }

  // ── rendering ──────────────────────────────────────────────────────────────

  private render(): void {
    const profile = this.ctx.profile.profile;
    const cap = capacityInfo(profile);
    if (this.tab === 'mailbox' && cap.mailbox === 0) {
      this.tab = 'gear';
      this.tabsCtl.set('gear');
    }
    const mailTab = this.tabsCtl.el.querySelector<HTMLElement>('[data-tab="mailbox"]');
    if (mailTab) mailTab.hidden = cap.mailbox === 0;
    if (this.mailCount) this.mailCount.textContent = String(cap.mailbox);
    clear(this.capEl);
    this.capEl.classList.toggle('is-full', cap.full);
    this.capEl.setAttribute('aria-label', `Lager: ${cap.used} von ${cap.capacity} Plätzen belegt`);
    this.capEl.append(icon('backpack', 16), `${fmtInt(cap.used)} / ${fmtInt(cap.capacity)}`);

    this.selection = pruneSelection(profile, this.selection);
    this.el.classList.toggle('rd-inv--multi', this.multi);

    const blocked = this.actions.blocked();
    this.wasBlocked = blocked;
    clear(this.noticeEl);
    this.noticeEl.hidden = !blocked;
    if (blocked) this.noticeEl.append(icon('lock', 16), h('span', blocked));

    // detail first: it decides which doll slot is highlighted
    const vm = this.selected ? detailVm(profile, this.actions.classId, this.selected) : null;
    if (!vm) {
      this.selected = null;
      this.detail.hide();
    } else {
      this.detail.show(vm, blocked, true);
    }

    this.renderDoll();
    this.renderBar();
    this.gridScroll.hidden = this.tab === 'supplies';
    this.supplies.el.hidden = this.tab !== 'supplies';
    if (this.tab === 'supplies') this.supplies.render(suppliesVm(profile, this.actions.classId));
    else this.renderGrid();
  }

  private markTarget(slot: EquipSlot | null): void {
    for (const el of Array.from(this.dollEl.children) as HTMLElement[]) el.classList.toggle('is-target', slot !== null && el.dataset.slot === slot);
  }

  private renderDoll(): void {
    const profile = this.ctx.profile.profile;
    const classId = this.actions.classId;
    const character = classId ? profile.characters[classId] : undefined;
    clear(this.dollEl);
    if (!character) {
      this.dollEl.classList.remove('rd-inv__slots');
      this.dollEl.classList.add('rd-inv__nochar');
      this.dollEl.append(
        icon('user', 32),
        h('span', 'Noch kein Charakter. Wähle eine Klasse, um Ausrüstung anzulegen.'),
        button({ label: 'Klasse wählen', size: 'sm', onClick: () => this.ctx.navigate('class_select') }),
      );
      return;
    }
    this.dollEl.classList.add('rd-inv__slots');
    this.dollEl.classList.remove('rd-inv__nochar');
    const target = this.detail.open && this.selected && !Object.values(character.equipment).some((it) => it?.uid === this.selected) ? this.detail.targetSlot : null;
    for (const slot of DOLL_SLOTS) {
      const item = character.equipment[slot];
      const kind = SLOT_KIND[slot];
      const el = h('button.rd-inv-slot', {
        type: 'button',
        class: [item ? 'is-filled' : 'is-empty', item && item.uid === this.selected && 'is-active', slot === target && 'is-target'],
        data: { slot },
        aria: { label: item ? `${SLOT_NAMES[slot]}: ${itemName(item)}` : `${SLOT_NAMES[slot]}: leer` },
      });
      if (item) {
        const cell = cellVm(profile, classId, item);
        el.append(icon(cell.icon, 48, { frame: 'item', rarity: cell.rarity }));
        if (cell.locked) el.appendChild(h('span.rd-inv-cell__lock', icon('lock', 12)));
        if (cell.set) el.appendChild(h('span.rd-inv-cell__set', icon('link', 12)));
        if (cell.level) el.appendChild(h('span.rd-inv-cell__lvl', cell.level));
        el.addEventListener('click', () => this.openItem(item.uid));
      } else {
        el.appendChild(icon(KIND_GLYPHS[kind], 24));
        // an empty slot shows what could go there
        el.addEventListener('click', () => {
          if (this.tab !== 'gear') this.setTab('gear');
          this.multi = false;
          this.selected = null;
          this.setFilter({ kinds: [kind] });
          this.ctx.toast(`${SLOT_NAMES[slot]} ist frei – das Lager zeigt jetzt passende Gegenstände.`, 'info');
        });
      }
      this.dollEl.appendChild(el);
    }
  }

  private renderBar(): void {
    const el = this.barEl;
    const prevChips = el.querySelector<HTMLElement>('.rd-inv__chips');
    const prevMode = el.dataset.mode;
    const scrollLeft = prevChips?.scrollLeft ?? 0;
    clear(el);
    this.yieldEl.hidden = true;
    el.hidden = this.tab === 'supplies';
    if (this.tab === 'supplies') return;

    const profile = this.ctx.profile.profile;
    const cap = capacityInfo(profile);

    if (this.tab === 'mailbox') {
      el.dataset.mode = 'mailbox';
      el.className = 'rd-inv__mailhead';
      const fits = Math.min(cap.free, cap.mailbox);
      el.append(
        h(
          'p',
          cap.free === 0
            ? `Im Postfach warten ${cap.mailbox === 1 ? 'ein Gegenstand' : `${cap.mailbox} Gegenstände`}, aber das Lager ist voll (${cap.used} / ${cap.capacity}). Zerlege oder verkaufe etwas, um Platz zu schaffen.`
            : `Beute, die nicht mehr ins Lager gepasst hat, wartet hier. Frei im Lager: ${cap.free} – ${fits === cap.mailbox ? 'alles passt hinein' : `${fits} von ${cap.mailbox} passen hinein`}.`,
        ),
        button({ label: fits === cap.mailbox ? 'Alle abholen' : `${fits} abholen`, variant: 'primary', size: 'sm', disabled: cap.free === 0, onClick: () => this.actions.claimMailbox() }),
      );
      return;
    }

    el.className = 'rd-inv__bar';
    const mode = this.multi ? 'multi' : 'filter';
    el.dataset.mode = mode;
    const chips = h('div.rd-scroll.rd-scroll--x.rd-inv__chips');
    const f = this.filter;
    const classId = this.actions.classId;

    if (this.multi) {
      const visible = visibleItems(profile, f, classId);
      const counts = rarityCounts(visible);
      for (const r of RARITIES) {
        if (counts[r] === 0) continue;
        const all = visible.filter((it) => it.rarity === r && !it.locked).every((it) => this.selection.has(it.uid));
        chips.appendChild(
          chipButton({
            label: RARITY_NAMES[r],
            gem: true,
            count: counts[r],
            active: all,
            color: `var(--rd-rarity-${r})`,
            ariaLabel: `Alle ${RARITY_NAMES[r]} auswählen`,
            onClick: () => {
              this.selection = selectRarity(visible, r, this.selection);
              this.render();
            },
          }),
        );
      }
      if (!chips.childElementCount) chips.appendChild(h('span.rd-inv__cap', 'Nichts zum Auswählen – gesperrte Gegenstände sind geschützt.'));
      const summary = salvageSummary(profile, this.selection);
      el.append(
        chips,
        h('span.rd-inv__selinfo', `${summary.count} gewählt`),
        button({
          label: 'Zerlegen',
          variant: 'danger',
          size: 'sm',
          icon: 'anvil',
          disabled: summary.count === 0,
          onClick: () => void this.actions.salvageSelection(Array.from(this.selection)).then((ok) => ok && this.setMulti(false)),
        }),
        button({ label: 'Fertig', variant: 'ghost', size: 'sm', onClick: () => this.setMulti(false) }),
      );
      this.yieldEl.hidden = false;
      clear(this.yieldEl);
      if (summary.count > 0) this.yieldEl.append('Ertrag: ', h('b', formatMaterials(summary.materials)));
      else this.yieldEl.append('Tippe Gegenstände an oder wähle oben eine ganze Seltenheit. Gesperrtes bleibt unberührt.');
    } else {
      const className = classId ? (DB.classes.find(classId)?.name ?? null) : null;
      const newCount = profile.inventory.reduce((n, it) => n + (it.isNew ? 1 : 0), 0);
      chips.append(
        (() => {
          const b = chipButton({ label: '', icon: 'sort', class: 'rd-inv-chip--sort', ariaLabel: `Sortierung: ${SORT_LABELS[f.sort]}`, onClick: () => this.openSort() });
          (b.querySelector('span') as HTMLElement).append(h('b', SORT_LABELS[f.sort]));
          b.removeAttribute('aria-pressed');
          return b;
        })(),
        h('i.rd-inv__chipsep'),
        chipButton({ label: className ? `Für ${className}` : 'Nutzbar', icon: 'user', active: f.usable, disabled: !classId, onClick: () => this.setFilter({ usable: !f.usable }) }),
        chipButton({ label: 'Neu', count: newCount, active: f.onlyNew, color: 'var(--rd-ember)', onClick: () => this.setFilter({ onlyNew: !f.onlyNew }) }),
        chipButton({ label: 'Sets', icon: 'link', active: f.sets, color: 'var(--rd-good)', onClick: () => this.setFilter({ sets: !f.sets }) }),
        h('i.rd-inv__chipsep'),
        ...ITEM_KINDS.map((k) => chipButton({ label: KIND_NAMES[k], icon: KIND_GLYPHS[k], active: f.kinds.includes(k), onClick: () => this.setFilter({ kinds: toggleIn(f.kinds, k, ITEM_KINDS) }) })),
        h('i.rd-inv__chipsep'),
        ...RARITIES.map((r) => chipButton({ label: RARITY_NAMES[r], gem: true, active: f.rarities.includes(r), color: `var(--rd-rarity-${r})`, onClick: () => this.setFilter({ rarities: toggleIn(f.rarities, r, RARITIES) }) })),
      );
      if (activeFilterCount(f) > 0) {
        chips.insertBefore(chipButton({ label: 'Filter löschen', icon: 'close', onClick: () => this.setFilter({ ...defaultFilter(), sort: f.sort }) }), chips.children[1] ?? null);
      }
      el.append(
        chips,
        button({ label: 'Auswahl', size: 'sm', icon: 'check', disabled: profile.inventory.length === 0, onClick: () => this.setMulti(true) }),
      );
    }
    if (prevMode === mode) chips.scrollLeft = scrollLeft;
  }

  private openSort(): void {
    const body = h('div.rd-inv-sort');
    const close = this.ui.sheet({ title: 'Sortieren', sub: 'Reihenfolge der Gegenstände im Lager', icon: 'sort', iconFrame: 'round', body });
    for (const mode of SORT_MODES) {
      body.appendChild(
        listRow({
          title: SORT_LABELS[mode],
          sub: SORT_HINTS[mode],
          active: this.filter.sort === mode,
          onClick: () => {
            close();
            this.setFilter({ sort: mode });
          },
        }),
      );
    }
  }

  private renderGrid(): void {
    const profile = this.ctx.profile.profile;
    const classId = this.actions.classId;
    const grid = this.gridEl;
    const mailbox = this.tab === 'mailbox';
    const all = mailbox ? (profile.mailbox ?? []) : visibleItems(profile, this.filter, classId);

    if (all.length === 0) {
      grid.classList.remove('rd-inv__grid');
      clear(grid);
      if (profile.inventory.length === 0) {
        grid.appendChild(emptyState('backpack', 'Das Lager ist leer', 'Beute aus Expeditionen, Questbelohnungen und geschmiedete Stücke landen hier – für alle deine Charaktere.'));
      } else {
        grid.appendChild(
          emptyState(
            'filter',
            'Nichts gefunden',
            'Kein Gegenstand im Lager passt zu den gewählten Filtern.',
            button({ label: 'Filter löschen', size: 'sm', onClick: () => this.setFilter({ ...defaultFilter(), sort: this.filter.sort }) }),
          ),
        );
      }
      return;
    }
    if (!grid.classList.contains('rd-inv__grid')) {
      grid.classList.add('rd-inv__grid');
      clear(grid);
    }

    const old = new Map<string, HTMLElement>();
    for (const el of Array.from(grid.children) as HTMLElement[]) if (el.dataset.uid) old.set(el.dataset.uid, el);
    const next: HTMLElement[] = [];
    const shown = all.slice(0, this.limit);
    for (const item of shown) {
      const vm = cellVm(profile, classId, item);
      const active = item.uid === this.selected;
      const checked = this.multi && this.selection.has(item.uid);
      const prot = this.multi && vm.locked;
      let el = old.get(item.uid);
      if (el && el.dataset.sig === vm.sig) {
        el.classList.toggle('is-active', active);
        el.classList.toggle('is-checked', checked);
        el.classList.toggle('is-protected', prot);
      } else {
        el = itemCell(vm, { active, checked, protected: prot, onClick: (uid) => this.onCell(uid) });
      }
      next.push(el);
    }
    // only touch the DOM when the order / set of cells changed
    const same = next.length === grid.childElementCount && next.every((el, i) => grid.children[i] === el);
    if (!same) grid.replaceChildren(...next);
  }
}
