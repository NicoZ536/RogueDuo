/**
 * Filter sheet: highlight nodes of the current tree by keyword and / or kind. The kind chips double as the
 * legend of the node frames. Typing updates the highlight live without rebuilding the sheet (keeps focus).
 */
import type { TalentKind, TalentTreeDef } from '@/data/types';
import { button, scrollArea, textInput } from '../../core/components';
import { clear, h } from '../../core/dom';
import type { Scope } from '../../core/lifecycle';
import { nodeBadge } from './detail';
import { filterActive, kindCounts, type TreeFilter } from './model';
import { KIND_HINTS, KIND_NAMES, KIND_ORDER } from './text';

const KIND_ICON: Record<TalentKind, string> = {
  passive: 'regen:gold',
  active: 'slash:gold',
  mod: 'rune3:gold',
  branch: 'swap:gold',
  synergy: 'link:soul',
  ultimate: 'eclipse:gold',
  mechanic: 'gear:gold',
  coop: 'duo:soul',
  mastery: 'star:gold',
  keystone: 'crown:gold',
};

export class FilterSheet {
  readonly head = h('div.st-detail__head');
  readonly body: HTMLElement;
  readonly foot: HTMLElement;
  private readonly input: HTMLInputElement;
  private readonly chips = h('div.st-kinds');
  private readonly count = h('div.st-filter__count');
  private readonly chipEls = new Map<TalentKind, HTMLButtonElement>();
  private filter: TreeFilter = { text: '', kinds: [] };
  private treeId = '';

  constructor(
    scope: Scope,
    private readonly onChange: (f: TreeFilter) => void,
  ) {
    this.input = textInput({ value: '', label: 'Stichwort', placeholder: 'z. B. Brand, Heilung, Partner', maxLength: 40, onCommit: () => undefined, onInput: (v) => this.emit({ ...this.filter, text: v }) });
    this.body = scrollArea(scope, { class: 'st-detail' }, h('label.st-builds__field', h('span.st-detail__section', 'Stichwort'), this.input), h('div.st-detail__section', 'Talentarten'), this.chips);
    const reset = button({ label: 'Filter löschen', onClick: () => this.emit({ text: '', kinds: [] }, true) });
    this.foot = h('div.st-detail__foot', this.count, h('div.st-detail__buttons', reset));
    this.head.append(h('div.st-detail__title', h('div.st-detail__name', 'Talente hervorheben'), h('div.st-detail__meta', h('span.st-detail__rank', 'Stichwort oder Art – Treffer leuchten im Baum'))));
  }

  private emit(f: TreeFilter, syncInput = false): void {
    this.filter = f;
    if (syncInput) this.input.value = f.text;
    this.onChange(f);
  }

  /** Rebuild the kind chips for a tree (only kinds that occur in it) and paint the current filter. */
  render(tree: TalentTreeDef, f: TreeFilter, matches: number | null): void {
    this.filter = f;
    if (this.input.value !== f.text && document.activeElement !== this.input) this.input.value = f.text;
    if (this.treeId !== tree.id) {
      this.treeId = tree.id;
      clear(this.chips);
      this.chipEls.clear();
      const counts = kindCounts(tree);
      for (const kind of KIND_ORDER) {
        const n = counts.get(kind);
        if (!n) continue;
        const chip = h(
          'button.st-kindchip',
          { type: 'button', data: { kind }, aria: { pressed: 'false' } },
          nodeBadge(kind, 'available', KIND_ICON[kind], 30),
          h('span.st-kindchip__text', h('span.st-kindchip__name', `${KIND_NAMES[kind]} (${n})`), h('span.st-kindchip__hint', KIND_HINTS[kind])),
        );
        chip.addEventListener('click', () => {
          const kinds = this.filter.kinds.includes(kind) ? this.filter.kinds.filter((k) => k !== kind) : [...this.filter.kinds, kind];
          this.emit({ ...this.filter, kinds });
        });
        this.chips.appendChild(chip);
        this.chipEls.set(kind, chip);
      }
    }
    for (const [kind, chip] of this.chipEls) {
      const on = f.kinds.includes(kind);
      chip.classList.toggle('is-on', on);
      chip.setAttribute('aria-pressed', String(on));
    }
    this.count.textContent = !filterActive(f) ? 'Kein Filter aktiv.' : matches === 0 ? 'Kein Talent in diesem Baum passt dazu.' : matches === 1 ? '1 Talent hervorgehoben.' : `${matches} Talente hervorgehoben.`;
  }
}
