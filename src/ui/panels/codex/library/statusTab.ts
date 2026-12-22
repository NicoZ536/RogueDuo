/** Library tab "Zustände": the reference of all status effects with their rules, reactions and synergies. Always open. */
import { badge, sectionTitle } from '../../../core/components';
import { h } from '../../../core/dom';
import { icon } from '../../../core/icon';
import type { Scope } from '../../../core/lifecycle';
import type { StatusDef } from '@/data/types';
import { formatNumber } from '@/meta';
import { TabView, type BuildingPanel } from '../shared/base';
import { Accordion, codexRow, emptyState, markActiveRow, splitView, toneChip, type SplitView } from '../shared/widgets';
import { statusDetail, statusGroups, type StatusDetailVm, type StatusGroupVm } from './statusModel';

export class StatusTab extends TabView {
  private readonly split: SplitView;
  private readonly acc: Accordion;
  private readonly groups: StatusGroupVm[] = statusGroups();
  private selected: string | null = null;
  private openGroup: string | null = null;

  constructor(host: BuildingPanel, scope: Scope) {
    super(host, scope);
    this.split = splitView(scope);
    this.acc = new Accordion((key) => {
      this.openGroup = key;
    });
    this.split.list.appendChild(this.acc.el);
    const first = this.groups[0];
    this.openGroup = first?.kind ?? null;
    this.selected = first?.rows[0]?.id ?? null;
  }

  render(): void {
    if (this.groups.length === 0) {
      this.el.replaceChildren(emptyState({ icon: 'curse:gold', title: 'Keine Einträge', text: 'In dieser Spielversion sind keine Zustände verzeichnet.' }));
      return;
    }
    if (this.el.contains(this.split.el)) return; // reference data: it never changes while the panel is open
    this.el.replaceChildren(this.split.el);
    this.acc.set(
      this.groups.map((g) => ({ key: g.kind, icon: g.icon, title: g.name, count: String(g.rows.length), rows: () => g.rows.map((d) => this.row(d)) })),
      this.openGroup,
    );
    this.renderDetail();
  }

  private row(d: StatusDef): HTMLElement {
    return codexRow({
      id: d.id,
      icon: icon(d.icon, 24),
      title: d.name,
      sub: `${formatNumber(d.duration, 1)} s${d.maxStacks > 1 ? ` · bis zu ${d.maxStacks} Stapel` : ''}`,
      active: d.id === this.selected,
      onClick: () => {
        this.selected = d.id;
        markActiveRow(this.split.list, d.id);
        this.renderDetail();
      },
    });
  }

  private renderDetail(): void {
    const vm = this.selected ? statusDetail(this.selected) : null;
    if (vm) this.split.setDetail(...this.detail(vm));
  }

  private detail(vm: StatusDetailVm): Node[] {
    const { def } = vm;
    const out: Node[] = [
      h(
        'header.rd-cx-state__head',
        { data: { status: def.id } },
        icon(def.icon, 44, { frame: 'round' }),
        h('div.rd-cx-beast__heading', h('h2.rd-cx-reader__title', def.name), h('div.rd-cx-meta', badge(vm.kindName, { tone: def.kind === 'buff' ? 'gold' : undefined }), vm.dtypeName ? badge(vm.dtypeName) : null)),
      ),
      h('p.rd-text-sm.rd-cx-state__desc', def.desc),
      h('dl.rd-cx-state__facts', ...vm.facts.flatMap((f) => [h('dt', f.label), h('dd', f.value)])),
    ];
    if (vm.stats.length > 0) {
      out.push(sectionTitle(def.maxStacks > 1 ? 'Wirkung je Stapel' : 'Wirkung'));
      out.push(h('div.rd-cx-chips', ...vm.stats.map((s) => toneChip(s, 'neutral'))));
    }
    out.push(sectionTitle('Wechselwirkungen'));
    if (vm.reactions.length === 0) out.push(h('p.rd-note', 'Dieser Zustand reagiert mit keinem anderen.'));
    else {
      out.push(
        h(
          'div.rd-cx-attacks',
          ...vm.reactions.map((r) =>
            h(
              'div.rd-cx-attack.rd-cx-attack--top',
              { data: { reaction: r.def.id } },
              icon(r.icon, 28, { frame: 'round' }),
              h('div.rd-cx-attack__text', h('div.rd-cx-attack__name', r.def.name), h('div.rd-cx-attack__sub', r.def.desc), h('div.rd-cx-state__rules', [r.parts, r.rules].filter(Boolean).join(' · '))),
            ),
          ),
        ),
      );
    }
    if (vm.synergies.length > 0) {
      out.push(sectionTitle('Synergien zu zweit'));
      out.push(
        h(
          'div.rd-cx-attacks',
          ...vm.synergies.map((s) =>
            h(
              'div.rd-cx-attack.rd-cx-attack--top',
              { data: { synergy: s.id } },
              icon('duo:soul', 28, { frame: 'round' }),
              h('div.rd-cx-attack__text', h('div.rd-cx-attack__name', s.name), h('div.rd-cx-attack__sub', s.desc), h('div.rd-cx-state__rules', s.hint)),
            ),
          ),
        ),
      );
    }
    return out;
  }
}
