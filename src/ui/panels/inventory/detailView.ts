/**
 * Item detail (side sheet over the stash): name in rarity colour, kind, item level, stat lines, set, lore, the
 * live comparison against the equipped item(s) and the actions for this item.
 */
import { itemIcon } from '@/meta';
import { RARITY_NAMES, type EquipSlot } from '@/shared/ids';
import { badge, iconButton, scrollArea, segmented } from '../../core/components';
import { clear, h } from '../../core/dom';
import { fmtInt } from '../../core/format';
import { icon } from '../../core/icon';
import type { Scope } from '../../core/lifecycle';
import { formatMaterials, type ComparisonVm, type DetailVm } from './model';
import { actionButton, linesEl, setEl } from './parts';

export interface DetailHandlers {
  close(): void;
  equip(uid: string, slot: EquipSlot | undefined): void;
  unequip(slot: EquipSlot): void;
  swap(slot: EquipSlot): void;
  toggleLock(uid: string): void;
  salvage(uid: string): void;
  sell(uid: string): void;
  claimMailbox(): void;
  /** The slot the comparison looks at changed (the doll highlights it). */
  compareSlot(slot: EquipSlot | null): void;
}

const PARTNER_SLOT: Partial<Record<EquipSlot, EquipSlot>> = { ring1: 'ring2', ring2: 'ring1', artifact1: 'artifact2', artifact2: 'artifact1' };

export class DetailView {
  readonly el = h('div.rd-inv__detail', { hidden: true, role: 'region', aria: { label: 'Gegenstandsdetails' } });
  private scope: Scope | null = null;
  private uid: string | null = null;
  private slot: EquipSlot | null = null;
  private infoScroll: HTMLElement | null = null;

  constructor(
    private readonly parent: Scope,
    private readonly handlers: DetailHandlers,
  ) {}

  get open(): boolean {
    return this.uid !== null;
  }
  /** Slot the comparison currently targets (null when closed / not comparable). */
  get targetSlot(): EquipSlot | null {
    return this.slot;
  }

  hide(): void {
    if (this.uid === null) return;
    this.uid = null;
    this.slot = null;
    this.scope?.dispose();
    this.scope = null;
    this.infoScroll = null;
    clear(this.el);
    this.el.hidden = true;
  }

  /** Render (or refresh) the detail for a view model; `blocked` = why gear cannot be changed right now. */
  show(vm: DetailVm, blocked: string | null, animate: boolean): void {
    const same = this.uid === vm.item.uid;
    const scrollTop = same ? (this.infoScroll?.scrollTop ?? 0) : 0;
    this.uid = vm.item.uid;
    this.scope?.dispose();
    this.scope = this.parent.child();
    clear(this.el);

    // comparison slot: keep the player's choice while the same item stays open
    const valid = vm.comparisons.some((c) => c.slot === this.slot);
    if (!same || !valid) this.slot = vm.defaultSlot;
    const cmp = vm.comparisons.find((c) => c.slot === this.slot) ?? null;

    const item = vm.item;
    const sub = [vm.kindLabel, `Gegenstandsstufe ${item.ilvl}`];
    if (!item.artifact) sub.push(`Stärke ${fmtInt(vm.power)}`);
    const head = h(
      'div.rd-inv-d__head',
      iconButton({ icon: 'back', label: 'Zurück zum Lager', sfx: 'ui_back', onClick: () => this.handlers.close() }),
      icon(vm.icon, 44, { frame: 'item', rarity: vm.rarity }),
      h('div.rd-inv-d__titles', h('div.rd-inv-d__name', { class: `rd-rarity-${vm.rarity}` }, vm.name), h('div.rd-inv-d__sub', sub.join(' · '))),
      h(
        'div.rd-inv-d__badges',
        badge(RARITY_NAMES[vm.rarity], { rarity: vm.rarity }),
        vm.where === 'equipped' ? badge('Angelegt', { tone: 'good', icon: 'check' }) : vm.where === 'mailbox' ? badge('Postfach', { tone: 'soul' }) : item.locked ? badge('Gesperrt', { tone: 'gold', icon: 'lock' }) : null,
      ),
    );

    const cols = h('div.rd-inv-d__cols');
    const stats = h('div', linesEl(vm.lines, vm.rarity));
    if (vm.set) stats.firstElementChild?.insertBefore(setEl(vm.set), stats.firstElementChild.querySelector('.rd-inv-line--lore'));
    cols.appendChild(stats);
    if (vm.comparisons.length) {
      cols.classList.add('rd-inv-d__cols--cmp');
      cols.appendChild(this.comparison(vm, cmp));
    }
    const info = scrollArea(this.scope, { class: 'rd-inv-d__info' }, cols);
    this.infoScroll = info;

    const actions = scrollArea(this.scope, { class: 'rd-inv-d__actions' });
    this.actions(actions, vm, blocked);

    this.el.append(head, h('div.rd-inv-d__body', info, actions));
    this.el.hidden = false;
    if (scrollTop) info.scrollTop = scrollTop;
    if (animate && !same) {
      this.el.classList.add('is-entering');
      void this.el.offsetWidth;
      requestAnimationFrame(() => this.el.classList.remove('is-entering'));
    }
    this.handlers.compareSlot(vm.where === 'equipped' ? null : this.slot);
  }

  private comparison(vm: DetailVm, cmp: ComparisonVm | null): HTMLElement {
    const el = h('div.rd-inv-cmp', h('div.rd-inv-cmp__head', 'Vergleich'));
    if (vm.comparisons.length > 1) {
      const seg = segmented<EquipSlot>({
        label: 'Vergleichen mit Platz',
        options: vm.comparisons.map((c) => ({ value: c.slot, label: c.slotName })),
        value: (cmp ?? (vm.comparisons[0] as ComparisonVm)).slot,
        onChange: (slot) => {
          this.slot = slot;
          const next = h('div');
          this.fillComparison(next, vm.comparisons.find((c) => c.slot === slot) as ComparisonVm);
          body.replaceChildren(...Array.from(next.childNodes));
          this.updateEquipLabel(vm);
          this.handlers.compareSlot(slot);
        },
      });
      el.appendChild(seg.el);
    }
    const body = h('div.rd-inv-cmp', { data: { cmp: '' } });
    if (cmp) this.fillComparison(body, cmp);
    el.appendChild(body);
    return el;
  }

  private fillComparison(el: HTMLElement, c: ComparisonVm): void {
    if (c.equipped) {
      el.appendChild(
        h(
          'div.rd-inv-cmp__vs',
          icon(itemIcon(c.equipped), 32, { frame: 'item', rarity: c.equipped.rarity }),
          h('span.rd-inv-cmp__vsname', { class: `rd-rarity-${c.equipped.rarity}` }, c.equippedName, h('span.rd-inv-cmp__vssub', `angelegt · ${c.slotName}`)),
        ),
      );
    } else {
      el.appendChild(h('div.rd-inv-cmp__vs', h('span.rd-inv-cmp__vsname.rd-dim', `${c.slotName} ist frei`, h('span.rd-inv-cmp__vssub', 'Alle Werte kommen neu hinzu.'))));
    }
    const cmp = c.comparison;
    const delta = Math.round(cmp.powerDelta);
    if (delta !== 0) el.appendChild(this.delta(`Stärke ${delta > 0 ? '+' : '−'}${fmtInt(Math.abs(delta))}`, delta > 0, 'rd-inv-cmp__power'));
    for (const g of cmp.gains) el.appendChild(this.delta(`Neu: ${g}`, true));
    for (const l of cmp.losses) el.appendChild(this.delta(`Entfällt: ${l}`, false));
    for (const line of cmp.lines) el.appendChild(this.delta(line.text, line.better));
    if (delta === 0 && !cmp.lines.length && !cmp.gains.length && !cmp.losses.length) el.appendChild(h('div.rd-inv-line--note', 'Keine Unterschiede bei den Werten.'));
  }

  private delta(text: string, better: boolean, cls?: string): HTMLElement {
    return h('div.rd-inv-cmp__delta', { class: [better ? 'is-better' : 'is-worse', cls] }, icon(better ? 'upgrade' : 'minus', 14), h('span', text));
  }

  private equipBtn: HTMLButtonElement | null = null;

  private updateEquipLabel(vm: DetailVm): void {
    const sub = this.equipBtn?.querySelector('.rd-inv-act__sub');
    if (sub && vm.comparisons.length > 1) sub.textContent = vm.comparisons.find((c) => c.slot === this.slot)?.slotName ?? '';
  }

  private actions(el: HTMLElement, vm: DetailVm, blocked: string | null): void {
    const item = vm.item;
    const uid = item.uid;
    this.equipBtn = null;
    const lockBtn = actionButton({
      label: item.locked ? 'Entsperren' : 'Sperren',
      act: 'lock',
      sub: item.locked ? 'Schutz aufheben' : 'Schützt vor Zerlegen',
      icon: item.locked ? 'unlock' : 'lock',
      onClick: () => this.handlers.toggleLock(uid),
    });

    if (vm.where === 'equipped' && vm.slot) {
      const slot = vm.slot;
      el.appendChild(actionButton({ label: 'Ablegen', act: 'unequip', sub: 'Zurück ins Lager', icon: 'backpack', variant: 'primary', disabled: !!blocked, onClick: () => this.handlers.unequip(slot) }));
      const partner = PARTNER_SLOT[slot];
      if (partner) el.appendChild(actionButton({ label: 'Platz tauschen', act: 'swap', sub: slot.endsWith('1') ? 'Auf Platz 2 legen' : 'Auf Platz 1 legen', icon: 'swap', disabled: !!blocked, onClick: () => this.handlers.swap(slot) }));
      el.appendChild(lockBtn);
      if (blocked) el.appendChild(h('div.rd-inv-d__note.is-bad', blocked));
      return;
    }

    if (vm.where === 'mailbox') {
      el.appendChild(actionButton({ label: 'Postfach leeren', act: 'claim', sub: 'Alles ins Lager holen', icon: 'backpack', variant: 'primary', onClick: () => this.handlers.claimMailbox() }));
      el.appendChild(h('div.rd-inv-d__note', 'Der Gegenstand wartet im Postfach. Hole ihn ab, um ihn anzulegen, zu sperren oder zu zerlegen.'));
      return;
    }

    const cannot = vm.equipError ?? blocked;
    this.equipBtn = actionButton({
      label: 'Ausrüsten',
      act: 'equip',
      sub: vm.comparisons.length > 1 ? (vm.comparisons.find((c) => c.slot === this.slot)?.slotName ?? '') : undefined,
      icon: 'check',
      variant: 'primary',
      disabled: !!cannot,
      onClick: () => this.handlers.equip(uid, this.slot ?? undefined),
    });
    el.appendChild(this.equipBtn);
    if (cannot) el.appendChild(h('div.rd-inv-d__note.is-bad', cannot));
    el.appendChild(lockBtn);
    el.appendChild(
      actionButton({
        label: 'Zerlegen',
        act: 'salvage',
        sub: vm.salvageAvailable ? formatMaterials(vm.salvage) : 'Schmiede benötigt',
        icon: 'anvil',
        disabled: !!item.locked || !vm.salvageAvailable,
        onClick: () => this.handlers.salvage(uid),
      }),
    );
    el.appendChild(actionButton({ label: 'Verkaufen', act: 'sell', sub: `${fmtInt(vm.sellGold)} Gold`, icon: 'coins', disabled: !!item.locked, onClick: () => this.handlers.sell(uid) }));
  }
}
