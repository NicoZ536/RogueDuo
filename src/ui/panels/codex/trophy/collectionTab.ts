/** Trophy hall tab "Sammlung": every unique item, set piece and artifact, found ones in colour, the rest as silhouettes. */
import { FEATURE } from '@/meta';
import { RARITY_NAMES } from '@/shared/ids';
import { sectionTitle, segmented } from '../../../core/components';
import { h } from '../../../core/dom';
import { fmtInt } from '../../../core/format';
import { icon } from '../../../core/icon';
import type { Scope } from '../../../core/lifecycle';
import { BUILD_TAB, TabView, type BuildingPanel } from '../shared/base';
import { featureOpen, featureRequirement } from '../shared/building';
import { lockedFeature, scrollBox } from '../shared/widgets';
import { collectionDetail, collectionVm, type CollectionItemVm, type CollectionKind, type CollectionVm } from './collection';

export class CollectionTab extends TabView {
  private readonly head = h('div.rd-cx-wallhead.rd-cx-colhead');
  private readonly box: HTMLDivElement;
  private vm: CollectionVm = { found: 0, total: 0, pages: [] };
  private kind: CollectionKind = 'unique';

  constructor(host: BuildingPanel, scope: Scope) {
    super(host, scope);
    this.box = scrollBox(scope, 'rd-cx-page');
  }

  render(): void {
    const profile = this.ctx.profile.profile;
    if (!featureOpen(profile.campaign, FEATURE.TROPHY_HALL)) {
      this.el.replaceChildren(
        lockedFeature({
          title: 'Noch keine Vitrinen',
          text: 'Fenn merkt sich jedes seltene Stück, das ihr findet. Ausstellen kann er es erst in seiner Halle.',
          requirement: featureRequirement(FEATURE.TROPHY_HALL),
          onUpgrade: () => this.host.showTab(BUILD_TAB),
        }),
      );
      return;
    }
    this.vm = collectionVm(profile);
    if (!this.el.contains(this.box)) this.el.replaceChildren(this.head, this.box);
    const pages = segmented<CollectionKind>({
      label: 'Sammlung anzeigen',
      options: this.vm.pages.map((p) => ({ value: p.kind, label: `${p.label} ${p.found}/${p.total}` })),
      value: this.kind,
      onChange: (kind) => {
        this.kind = kind;
        this.paint();
        this.box.scrollTop = 0;
      },
    });
    this.head.replaceChildren(icon('chest:gold', 28), h('div', h('div.rd-h2', `${fmtInt(this.vm.found)} von ${fmtInt(this.vm.total)} gefunden`)), pages.el);
    const top = this.box.scrollTop;
    this.paint();
    this.box.scrollTop = top;
  }

  private paint(): void {
    const page = this.vm.pages.find((p) => p.kind === this.kind);
    const nodes: Node[] = [];
    for (const s of page?.sections ?? []) {
      nodes.push(sectionTitle(`${s.title} · ${s.found} / ${s.items.length}`));
      nodes.push(h('div.rd-cx-wall.rd-cx-colgrid', ...s.items.map((i) => this.tile(i))));
    }
    this.box.replaceChildren(...nodes);
  }

  private tile(i: CollectionItemVm): HTMLElement {
    const el = h(
      'button.rd-cx-plaque.rd-cx-colitem',
      { type: 'button', class: i.found ? 'is-owned' : 'is-empty', data: { item: i.id, rarity: i.rarity }, aria: { label: i.found ? `${i.name}, ${i.kind}` : `Noch nicht gefunden: ${i.kind}` } },
      h('span.rd-cx-plaque__icon', icon(i.icon, 32)),
      h('span.rd-cx-plaque__name', i.found ? i.name : '???'),
      h('span.rd-cx-plaque__sub', i.kind),
    );
    el.addEventListener('click', () => this.show(i.id));
    return el;
  }

  private show(id: string): void {
    const d = collectionDetail(this.ctx.profile.profile, id);
    if (!d) return;
    this.ui.sheet({
      title: d.title,
      sub: `${RARITY_NAMES[d.item.rarity]} · ${d.sub}`,
      icon: d.item.icon,
      iconFrame: 'item',
      rarity: d.item.found ? d.item.rarity : undefined,
      body: d.body,
      stats: d.sources,
    });
  }
}
