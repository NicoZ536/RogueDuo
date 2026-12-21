/** Small DOM builders shared by the crafting tabs (cost lists, empty / locked states, item cards, reveal). */
import type { Rarity } from '@/shared/ids';
import { RARITY_NAMES } from '@/shared/ids';
import type { ItemInstance } from '@/data/types';
import type { Profile } from '@/save/schema';
import { KIND_NAMES, SLOT_NAMES, equippedSetCounts, itemIcon, itemKind, itemName, itemStatsLines, type ItemLine } from '@/meta';
import { badge, button, iconButton, scrollArea, type ButtonOptions } from '../../../core/components';
import { append, clear, h, type Child } from '../../../core/dom';
import { fmtInt } from '../../../core/format';
import { icon } from '../../../core/icon';
import type { Scope } from '../../../core/lifecycle';
import type { UiRoot } from '../../../core/types';
import { entryLocation, type CostRow, type LockInfo, type PickerEntry } from './model';

// ── Costs ────────────────────────────────────────────────────────────────────

/** Cost rows with "owned / needed"; missing amounts are marked red. */
export function costList(rows: readonly CostRow[], title = 'Kosten'): HTMLElement {
  const el = h('div.cr-cost', { role: 'list', aria: { label: title } });
  if (rows.length === 0) {
    el.appendChild(h('div.cr-cost__row.cr-cost__row--free', icon('check', 18), h('span.cr-cost__name', 'Kostenlos')));
    return el;
  }
  for (const r of rows) {
    el.appendChild(
      h(
        'div.cr-cost__row',
        { class: r.enough ? undefined : 'is-missing', role: 'listitem', data: { cost: r.key } },
        icon(r.icon, 26, { frame: 'round' }),
        h('span.cr-cost__name', r.name),
        h('span.cr-cost__amount.rd-num', h('b', fmtInt(r.have)), ` / ${fmtInt(r.need)}`),
      ),
    );
  }
  return el;
}

/** Compact one-line cost for list rows: "120 · 8 Eisenschrott". */
export function costInline(rows: readonly CostRow[]): HTMLElement {
  const el = h('span.cr-costline');
  for (const r of rows) {
    el.appendChild(h('span.cr-costline__part', { class: r.enough ? undefined : 'is-missing' }, icon(r.icon, 14), fmtInt(r.need)));
  }
  return el;
}

// ── States ───────────────────────────────────────────────────────────────────

export function emptyState(o: { icon: string; title: string; text: string; action?: ButtonOptions }): HTMLElement {
  return h(
    'div.cr-empty',
    h('div.cr-empty__icon', icon(o.icon, 44, { frame: 'round', dim: true })),
    h('div.cr-empty__title', o.title),
    h('p.cr-empty__text', o.text),
    o.action ? button({ size: 'sm', ...o.action }) : null,
  );
}

/** Full-tab state for a feature the building does not offer yet. */
export function lockedState(lock: LockInfo, hint: string, onUpgrade: () => void): HTMLElement {
  return h(
    'div.cr-empty.cr-empty--locked',
    { data: { locked: lock.level } },
    h('div.cr-empty__icon', icon('lock:gold', 44, { frame: 'round' })),
    h('div.cr-empty__title', lock.level > 0 ? `Ab Stufe ${lock.level}` : 'Noch nicht verfügbar'),
    h('p.cr-empty__text', lock.text),
    h('p.cr-empty__text.rd-dim', hint),
    button({ label: 'Zum Ausbau', icon: 'upgrade', onClick: onUpgrade }),
  );
}

// ── Detail pane ──────────────────────────────────────────────────────────────

export interface DetailPane {
  el: HTMLElement;
  /** Replace the scrolling content and the pinned footer (keeps the scroll offset on re-render of the same key). */
  set(key: string, body: Child[], footer?: Child[]): void;
}

/** Right-hand side sheet: scrolling body + pinned action footer (thumb reach, right edge). */
export function detailPane(scope: Scope): DetailPane {
  const body = scrollArea(scope, { class: 'cr-detail__body' });
  const foot = h('div.cr-detail__foot');
  const el = h('aside.cr-detail', body, foot);
  let lastKey = '';
  return {
    el,
    set(key, content, footer) {
      const top = key === lastKey ? body.scrollTop : 0;
      lastKey = key;
      clear(body);
      append(body, content);
      clear(foot);
      append(foot, footer ?? []);
      foot.hidden = !footer || footer.length === 0;
      body.scrollTop = top;
    },
  };
}

/** Heading of a detail pane: framed icon, name in rarity colour, secondary line, optional corner action. */
export function detailHead(o: { icon: string; rarity?: Rarity; frame?: 'item' | 'round' | 'talent'; title: string; sub?: string; action?: HTMLElement | null; dim?: boolean }): HTMLElement {
  return h(
    'div.cr-dhead',
    icon(o.icon, 44, { frame: o.frame ?? 'item', rarity: o.rarity, dim: o.dim }),
    h('div.cr-dhead__text', h('div.cr-dhead__title', { class: o.rarity ? `rd-rarity-${o.rarity}` : undefined }, o.title), o.sub ? h('div.cr-dhead__sub', o.sub) : null),
    o.action ?? null,
  );
}

export function label(text: string): HTMLElement {
  return h('div.cr-label', text);
}

export function para(text: string, cls?: string): HTMLElement {
  return h('p.cr-para', { class: cls }, text);
}

/** Note line with an icon (warnings, hints, requirements). */
export function note(text: string, tone: 'info' | 'warn' | 'bad' | 'good' = 'info', iconId?: string): HTMLElement {
  const glyph = iconId ?? (tone === 'warn' ? 'warning' : tone === 'bad' ? 'lock' : tone === 'good' ? 'check' : 'info');
  return h('div.cr-note', { class: `cr-note--${tone}` }, icon(glyph, 18), h('span', text));
}

/** "label   from → to" rows (upgrade / level previews). */
export function deltaList(lines: readonly { label: string; from: string; to: string }[]): HTMLElement {
  const el = h('div.cr-delta');
  for (const l of lines) el.appendChild(h('div.cr-delta__row', h('span.cr-delta__label', l.label), h('span.cr-delta__from.rd-num', l.from), h('span.cr-delta__arrow', { aria: { hidden: true } }, '→'), h('span.cr-delta__to.rd-num', l.to)));
  return el;
}

// ── Items ────────────────────────────────────────────────────────────────────

export function itemSub(item: ItemInstance): string {
  const kind = KIND_NAMES[itemKind(item)];
  if (item.artifact) return item.identified === false ? `${kind} · nicht identifiziert` : `${RARITY_NAMES[item.rarity]} · ${kind}`;
  return `${RARITY_NAMES[item.rarity]} · ${kind} · Stufe ${item.ilvl}`;
}

function lineEl(l: ItemLine): HTMLElement {
  if (l.title) return h('div.cr-iline', { class: `cr-iline--${l.kind}` }, h('b', l.title), h('span', l.text));
  return h('div.cr-iline', { class: [`cr-iline--${l.kind}`, l.active === true && 'is-active', l.active === false && 'is-inactive'] }, l.text);
}

/** Tooltip lines of an item (implicit, affixes, enchant, mods, power, set, lore). */
export function itemLines(profile: Profile, item: ItemInstance): HTMLElement {
  const ch = profile.activeClass ? profile.characters[profile.activeClass] : undefined;
  const el = h('div.cr-ilines');
  for (const l of itemStatsLines(item, ch ? equippedSetCounts(ch) : undefined)) el.appendChild(lineEl(l));
  return el;
}

/** Bottom-sheet tooltip with everything about an item. */
export function openItemSheet(ui: UiRoot, profile: Profile, item: ItemInstance): void {
  ui.sheet({ title: itemName(item), sub: itemSub(item), icon: itemIcon(item), iconFrame: 'item', rarity: item.rarity, body: itemLines(profile, item) });
}

/** Reveal of a freshly crafted item (modal with rarity glow). */
export function revealItem(ui: UiRoot, profile: Profile, item: ItemInstance, o: { title: string; stored: 'inventory' | 'mailbox' }): void {
  const body = h(
    'div.cr-reveal',
    { class: `cr-reveal--${item.rarity}`, data: { reveal: item.uid } },
    h('div.cr-reveal__icon', icon(itemIcon(item), 64, { frame: 'item', rarity: item.rarity })),
    h('div.cr-reveal__name', { class: `rd-rarity-${item.rarity}` }, itemName(item)),
    h('div.cr-reveal__sub', itemSub(item)),
    h('div.rd-scroll.cr-reveal__lines', itemLines(profile, item)),
    h('div.cr-reveal__where', o.stored === 'mailbox' ? 'Das Lager ist voll – der Gegenstand wartet im Postfach.' : 'Der Gegenstand liegt jetzt in eurem Lager.'),
  );
  ui.modal({ title: o.title, body, actions: [{ label: 'Annehmen', variant: 'primary' }] });
}

export function rarityBadge(rarity: Rarity): HTMLElement {
  return badge(RARITY_NAMES[rarity], { rarity });
}

// ── List rows ────────────────────────────────────────────────────────────────

export interface RowOptions {
  id: string;
  icon: string;
  rarity?: Rarity;
  frame?: 'item' | 'round' | 'talent';
  title: string;
  sub?: Child;
  right?: Child;
  active?: boolean;
  dim?: boolean;
  onClick(): void;
}

/** Selectable list row (tap = select; details appear in the side sheet). */
export function row(o: RowOptions): HTMLButtonElement {
  const el = h(
    'button.rd-listrow.cr-row',
    { type: 'button', class: [o.active && 'is-active', o.dim && 'is-dim'], data: { row: o.id }, aria: { pressed: !!o.active } },
    icon(o.icon, 40, { frame: o.frame ?? 'item', rarity: o.rarity, dim: o.dim }),
    h('div.rd-listrow__text', h('div.rd-listrow__title', { class: o.rarity && !o.dim ? `rd-rarity-${o.rarity}` : undefined }, o.title), o.sub ? h('div.rd-listrow__sub', o.sub) : null),
    o.right !== undefined && o.right !== null ? h('div.rd-listrow__right', o.right) : null,
  );
  el.addEventListener('click', o.onClick);
  return el;
}

/** Horizontal chip strip (sub filters of a tab). */
export function chipStrip<T extends string>(o: { label: string; items: { id: T; label: string }[]; value: T; onChange(id: T): void }): { el: HTMLElement; set(id: T): void } {
  const el = h('div.rd-scroll.rd-scroll--x.cr-chips', { role: 'tablist', aria: { label: o.label }, data: { allowTouch: '' } });
  let value = o.value;
  const paint = (): void => {
    for (const b of Array.from(el.children) as HTMLElement[]) {
      const on = b.dataset.chip === value;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', String(on));
    }
  };
  for (const it of o.items) {
    const b = h('button.cr-chip', { type: 'button', role: 'tab', data: { chip: it.id } }, h('span', it.label));
    b.addEventListener('click', () => {
      if (value === it.id) return;
      value = it.id;
      paint();
      o.onChange(it.id);
    });
    el.appendChild(b);
  }
  paint();
  return {
    el,
    set(id) {
      value = id;
      paint();
    },
  };
}

/** Detail heading for a picked item: icon, name, kind line, where it is, and an info button (full tooltip). */
export function itemDetailHead(ui: UiRoot, profile: Profile, entry: PickerEntry): HTMLElement[] {
  const info = iconButton({ icon: 'info', label: 'Alle Eigenschaften anzeigen', onClick: () => openItemSheet(ui, profile, entry.item) });
  return [detailHead({ icon: entry.icon, rarity: entry.rarity, title: entry.name, sub: itemSub(entry.item), action: info }), h('div.cr-where', icon(entry.where === 'equipped' ? 'user' : 'bag', 14), entryLocation(entry, SLOT_NAMES))];
}

/** Option row inside a detail pane (enchantments, weapon mods): selectable, with description and inline cost. */
export function optionRow(o: { id: string; title: string; desc: string; cost?: readonly CostRow[]; tag?: HTMLElement | null; selected?: boolean; dim?: boolean; onClick(): void }): HTMLButtonElement {
  const el = h(
    'button.cr-opt',
    { type: 'button', class: [o.selected && 'is-active', o.dim && 'is-dim'], data: { opt: o.id }, aria: { pressed: !!o.selected } },
    h('div.cr-opt__head', h('span.cr-opt__title', o.title), o.tag ?? null),
    h('div.cr-opt__desc', o.desc),
    o.cost && o.cost.length ? costInline(o.cost) : null,
  );
  el.addEventListener('click', o.onClick);
  return el;
}
