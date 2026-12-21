/** Small DOM builders shared by the inventory and character panels (panel-local additions to the UI kit). */
import type { ItemLine } from '@/meta';
import { RARITY_NAMES, type Rarity } from '@/shared/ids';
import { append, h, type Child } from '../../core/dom';
import { icon } from '../../core/icon';
import type { CellVm, SetVm } from './model';

/** Toggle chip (filter / quick select). 44 px tall hit area. */
export function chipButton(o: { label: string; icon?: string; gem?: boolean; count?: number; active?: boolean; color?: string; disabled?: boolean; ariaLabel?: string; class?: string; onClick: () => void }): HTMLButtonElement {
  const el = h(
    'button.rd-inv-chip',
    {
      type: 'button',
      class: [o.active && 'is-active', o.class],
      aria: { pressed: o.active ?? false, label: o.ariaLabel },
      style: o.color ? { '--rd-chip': o.color, '--rd-chip-text': o.color } : undefined,
      onclick: o.onClick,
    },
    o.gem ? h('i.rd-inv-chip__gem') : null,
    o.icon ? icon(o.icon, 18) : null,
    h('span', o.label),
    o.count !== undefined ? h('span.rd-inv-chip__n', String(o.count)) : null,
  );
  if (o.disabled) el.disabled = true;
  return el;
}

export function emptyState(iconId: string, title: string, text: string, ...actions: Child[]): HTMLElement {
  return h('div.rd-inv-empty', icon(iconId, 40), h('div.rd-inv-empty__title', title), h('p.rd-inv-empty__text', text), ...actions);
}

export interface CellOptions {
  active?: boolean;
  checked?: boolean;
  /** Multi-select: locked items cannot be picked. */
  protected?: boolean;
  onClick: (uid: string) => void;
}

function cellLabel(vm: CellVm): string {
  const parts = [vm.name, RARITY_NAMES[vm.rarity]];
  if (vm.level) parts.push(vm.level.startsWith('+') ? `aufgewertet ${vm.level}` : vm.level);
  if (vm.isNew) parts.push('neu');
  if (vm.locked) parts.push('gesperrt');
  if (vm.set) parts.push('Set-Teil');
  if (vm.unusable) parts.push('für diese Klasse nicht nutzbar');
  return parts.join(', ');
}

/** One stash cell: rarity-framed icon with markers (new, locked, set, level, class usability). */
export function itemCell(vm: CellVm, o: CellOptions): HTMLButtonElement {
  const el = h(
    'button.rd-inv-cell',
    {
      type: 'button',
      class: [`rd-inv-cell--${vm.rarity}`, o.active && 'is-active', o.checked && 'is-checked', vm.unusable && 'is-unusable', o.protected && 'is-protected'],
      data: { uid: vm.uid, sig: vm.sig },
      aria: { label: cellLabel(vm) },
      onclick: () => o.onClick(vm.uid),
    },
    icon(vm.icon, 48, { frame: 'item', rarity: vm.rarity }),
    vm.isNew ? h('span.rd-inv-cell__new') : null,
    vm.locked ? h('span.rd-inv-cell__lock', icon('lock', 12)) : null,
    vm.set ? h('span.rd-inv-cell__set', icon('link', 12)) : null,
    vm.level ? h('span.rd-inv-cell__lvl', vm.level) : null,
    h('span.rd-inv-cell__check', icon('check', 26)),
  );
  return el;
}

/** Two-line action button (label + small detail such as the salvage yield). */
export function actionButton(o: { label: string; /** Stable id for tests (data-act). */ act?: string; sub?: string; icon?: string; variant?: 'primary' | 'danger' | 'ghost'; disabled?: boolean; onClick: () => void }): HTMLButtonElement {
  const el = h(
    'button.rd-btn.rd-btn--block.rd-inv-act',
    { type: 'button', class: o.variant ? `rd-btn--${o.variant}` : undefined, data: { act: o.act, sfx: o.variant === 'primary' ? 'ui_confirm' : undefined }, onclick: o.onClick },
    o.icon ? icon(o.icon, 20) : null,
    h('span.rd-inv-act__text', h('span', o.label), o.sub ? h('span.rd-inv-act__sub', o.sub) : null),
  );
  if (o.disabled) el.disabled = true;
  return el;
}

const BLOCK_COLORS: Partial<Record<ItemLine['kind'], string>> = {
  enchant: 'var(--rd-soul)',
  mod: 'var(--rd-bronze-hi)',
  artifact: 'var(--rd-gold)',
};

/** Tooltip lines of an item (implicit, affixes, enchant, mods, power, notes, lore). */
export function linesEl(lines: readonly ItemLine[], rarity: Rarity): HTMLElement {
  const el = h('div.rd-inv-lines');
  const rarityColor = `var(--rd-rarity-${rarity})`;
  for (const l of lines) {
    if (l.kind === 'implicit') el.appendChild(h('div.rd-inv-line--implicit', l.text));
    else if (l.kind === 'affix') el.appendChild(h('div.rd-inv-line--affix', { style: { '--rd-line-color': rarityColor } }, l.text));
    else if (l.kind === 'lore') el.appendChild(h('div.rd-inv-line--lore', l.text));
    else if (l.kind === 'note' && !l.title) el.appendChild(h('div.rd-inv-line--note', l.text));
    else {
      const color = l.kind === 'power' ? rarityColor : (BLOCK_COLORS[l.kind] ?? 'var(--rd-bronze-hi)');
      el.appendChild(h('div.rd-inv-line--block', { style: { '--rd-line-color': color } }, l.title ? h('div.rd-inv-line__title', l.title) : null, h('div', l.text)));
    }
  }
  return el;
}

/** Set block: name, owned pieces and bonuses with their active state. */
export function setEl(set: SetVm): HTMLElement {
  const el = h(
    'div.rd-inv-line--block',
    { style: { '--rd-line-color': 'var(--rd-good)' } },
    h('div.rd-inv-line__title', `${set.name} · ${set.equippedCount} / ${set.pieces.length} angelegt`),
  );
  for (const p of set.pieces) {
    el.appendChild(
      h(
        'div.rd-inv-set__piece',
        { class: [p.equipped && 'is-equipped', p.owned && 'is-owned'] },
        icon(p.equipped ? 'check' : p.owned ? 'backpack' : 'minus', 12),
        h('span', p.name + (p.equipped ? '' : p.owned ? ' (im Lager)' : '')),
      ),
    );
  }
  for (const b of set.bonuses) el.appendChild(h('div.rd-inv-set__bonus', { class: b.active ? 'is-active' : undefined }, b.desc.startsWith('(') ? b.desc : `(${b.count}) ${b.desc}`));
  return el;
}

export function appendAll(parent: HTMLElement, ...children: Child[]): HTMLElement {
  for (const c of children) append(parent, c);
  return parent;
}
