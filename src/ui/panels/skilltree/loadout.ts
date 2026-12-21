/** Loadout bar (three skills, ultimate, soul act) and the ability picker shown in the side sheet. */
import { badge, button, kv, scrollArea } from '../../core/components';
import { clear, h } from '../../core/dom';
import { icon } from '../../core/icon';
import type { Scope } from '../../core/lifecycle';
import type { LoadoutSlot } from './actions';
import type { PickDetail, PickOption, SlotView } from './loadout_model';

export function slotKey(slot: LoadoutSlot): string {
  return slot.kind === 'skill' ? `skill${slot.index}` : slot.kind;
}

export class LoadoutBar {
  readonly el = h('div.st-loadout', { role: 'group', aria: { label: 'Fähigkeitenleiste' } });
  private readonly buttons = new Map<string, { btn: HTMLButtonElement; key: string }>();

  constructor(private readonly onOpen: (slot: LoadoutSlot) => void) {}

  render(slots: readonly SlotView[], active: string | null): void {
    this.el.hidden = slots.length === 0;
    const seen = new Set<string>();
    for (const s of slots) {
      const key = slotKey(s.slot);
      seen.add(key);
      const sig = `${s.id ?? ''}|${s.hasNew}`;
      let entry = this.buttons.get(key);
      if (!entry) {
        const btn = h('button.st-slot', { type: 'button', data: { slot: key } });
        btn.addEventListener('click', () => this.onOpen(s.slot));
        entry = { btn, key: '' };
        this.buttons.set(key, entry);
        this.el.appendChild(btn);
      }
      if (entry.key !== sig) {
        entry.key = sig;
        clear(entry.btn);
        entry.btn.append(s.icon ? icon(s.icon, 38, { frame: 'ability' }) : h('span.st-slot__empty', icon('plus', 18)), h('span.st-slot__cap', s.caption));
        if (s.hasNew) entry.btn.appendChild(h('span.st-slot__new', { aria: { label: 'Neu' } }));
        entry.btn.setAttribute('aria-label', `${s.title}: ${s.name ?? 'leer'}${s.hasNew ? ' – neue Fähigkeit verfügbar' : ''}`);
        entry.btn.classList.toggle('has-new', s.hasNew);
      }
      entry.btn.classList.toggle('is-active', key === active);
    }
    for (const [key, entry] of this.buttons) {
      if (seen.has(key)) continue;
      entry.btn.remove();
      this.buttons.delete(key);
    }
  }
}

export interface PickerCallbacks {
  select(id: string): void;
  equip(id: string): void;
  showTalent(treeId: string, nodeId: string): void;
  explain(text: string): void;
}

export class PickerView {
  readonly head = h('div.st-detail__head');
  readonly body: HTMLElement;
  private readonly list: HTMLElement;
  private readonly detail: HTMLElement;
  /** Action bar pinned under the detail column. */
  private readonly foot = h('div.st-split__foot');
  private slotSig = '';

  constructor(
    scope: Scope,
    private readonly cb: PickerCallbacks,
  ) {
    this.list = scrollArea(scope, { class: 'st-split__list' });
    this.detail = scrollArea(scope, { class: 'st-split__detail' });
    this.body = h('div.st-split', this.list, h('div.st-split__side', this.detail, this.foot));
  }

  render(slot: SlotView, options: readonly PickOption[], selected: string | null, detail: PickDetail | null, lockHint: string | null): void {
    clear(this.head);
    this.head.append(h('div.st-detail__title', h('div.st-detail__name', slot.title), h('div.st-detail__meta', h('span.st-detail__rank', slot.name ? `Ausgerüstet: ${slot.name}` : 'Noch nichts ausgerüstet'))));

    const sig = slotKey(slot.slot);
    const scroll = sig === this.slotSig ? this.list.scrollTop : 0;
    this.slotSig = sig;
    clear(this.list);
    if (options.length === 0) {
      this.list.appendChild(h('div.st-empty', icon('scroll:gold', 28), h('p', slot.slot.kind === 'ultimate' ? 'Diese Klasse hat noch keine ultimativen Fähigkeiten in dieser Version.' : 'Für diesen Platz gibt es noch nichts zur Auswahl.')));
    }
    for (const o of options) {
      const row = h(
        'button.st-pick',
        { type: 'button', class: [o.id === selected && 'is-active', !o.available && 'is-locked'], data: { id: o.id } },
        icon(o.icon, 36, { frame: 'ability', dim: !o.available }),
        h('span.st-pick__text', h('span.st-pick__name', o.name), h('span.st-pick__sub', o.available ? o.sub : (o.lockReason ?? ''))),
        o.current ? badge('Aktiv', { tone: 'gold' }) : o.isNew ? badge('Neu', { tone: 'soul' }) : o.elsewhere ? h('span.st-pick__else', o.elsewhere) : !o.available ? icon('lock', 16) : null,
      );
      row.addEventListener('click', () => this.cb.select(o.id));
      this.list.appendChild(row);
    }
    this.list.scrollTop = scroll;

    clear(this.detail);
    clear(this.foot);
    this.foot.hidden = true;
    const opt = options.find((o) => o.id === selected) ?? null;
    if (!opt || !detail) {
      this.detail.appendChild(h('div.st-empty', icon('info', 28), h('p', options.length ? 'Tippe links eine Fähigkeit an, um ihre Details zu sehen.' : 'Sobald du Fähigkeiten freischaltest, erscheinen sie hier.')));
      return;
    }
    this.detail.append(
      h('div.st-pickd__head', icon(detail.icon, 44, { frame: 'ability', dim: !opt.available }), h('div', h('div.st-detail__name', detail.title), h('div.st-detail__rank', detail.sub))),
      h('p.st-detail__desc', detail.desc),
    );
    if (detail.extra) this.detail.appendChild(h('p.st-detail__desc.is-soul', detail.extra));
    if (detail.stats.length > 0) {
      const stats = h('div.st-pickd__stats');
      for (const s of detail.stats) stats.appendChild(kv(s.label, s.value));
      this.detail.appendChild(stats);
    }
    let reason: string | null = null;
    if (lockHint) reason = lockHint;
    else if (!opt.available) reason = opt.lockReason ?? 'Noch nicht freigeschaltet';
    else if (opt.current) reason = 'Ist bereits in diesem Platz ausgerüstet.';
    if (reason && !opt.current) this.detail.appendChild(h('div.st-detail__why', { data: { tone: 'bad' } }, icon('lock', 14), h('span', reason)));
    if (opt.elsewhere && opt.available && !lockHint) this.detail.appendChild(h('div.st-detail__note', `Liegt gerade auf ${opt.elsewhere} – beim Ausrüsten tauschen die beiden Plätze.`));

    const actions = h('div.st-pickd__actions');
    if (!opt.available && opt.lockNode) {
      const node = opt.lockNode;
      actions.appendChild(button({ label: 'Talent zeigen', onClick: () => this.cb.showTalent(node.treeId, node.nodeId) }));
    }
    const equip = button({ label: opt.current ? 'Ausgerüstet' : 'Ausrüsten', variant: 'primary', class: 'st-pickd__equip' });
    equip.classList.toggle('is-off', reason !== null);
    equip.setAttribute('aria-disabled', String(reason !== null));
    equip.addEventListener('click', () => {
      if (reason !== null) this.cb.explain(reason);
      else this.cb.equip(opt.id);
    });
    actions.appendChild(equip);
    this.foot.appendChild(actions);
    this.foot.hidden = false;
  }
}
