/** Trophy hall tab "Zierwerk": cosmetics gallery (owned vs locked with unlock descriptions) and equip. */
import { FEATURE } from '@/meta';
import { badge, button } from '../../../core/components';
import { h } from '../../../core/dom';
import { icon } from '../../../core/icon';
import type { Scope } from '../../../core/lifecycle';
import { BUILD_TAB, TabView, type BuildingPanel } from '../shared/base';
import { featureOpen, featureRequirement } from '../shared/building';
import { COSMETIC_KIND_NAMES } from '../shared/names';
import { codexRow, emptyState, lockedFeature, markActiveRow, splitView, type SplitView } from '../shared/widgets';
import { toggleCosmeticAction } from './actions';
import { bannerArt } from './bannerArt';
import { cosmeticGroups, type CosmeticGroupVm, type CosmeticVm } from './model';

export class CosmeticsTab extends TabView {
  private readonly split: SplitView;
  private groups: CosmeticGroupVm[] = [];
  private selected: string | null = null;

  constructor(host: BuildingPanel, scope: Scope) {
    super(host, scope);
    this.split = splitView(scope);
  }

  render(): void {
    const profile = this.ctx.profile.profile;
    if (!featureOpen(profile.campaign, FEATURE.TROPHY_COSMETICS)) {
      this.el.replaceChildren(
        lockedFeature({
          title: 'Noch keine Vitrinen',
          text: 'Auren, Spuren, Banner und Titel stellt Fenn aus, sobald die Chronik eingerichtet ist.',
          requirement: featureRequirement(FEATURE.TROPHY_COSMETICS),
          onUpgrade: () => this.host.showTab(BUILD_TAB),
        }),
      );
      return;
    }
    this.groups = cosmeticGroups(profile);
    if (this.groups.length === 0) {
      this.el.replaceChildren(emptyState({ icon: 'aura:gold', title: 'Leere Vitrinen', text: 'In dieser Spielversion gibt es noch kein Zierwerk.' }));
      return;
    }
    if (!this.el.contains(this.split.el)) this.el.replaceChildren(this.split.el);
    let reveal = false;
    if (!this.find(this.selected)) {
      // start with something the players own, otherwise the first exhibit
      this.selected = (this.all().find((c) => c.equipped) ?? this.all().find((c) => c.owned) ?? this.all()[0]!).def.id;
      reveal = true;
    }
    const top = this.split.list.scrollTop;
    const rows = h('div.rd-cx-rows');
    for (const g of this.groups) {
      rows.append(h('div.rd-cx-acc__label', `${g.label} · ${g.owned} / ${g.items.length}`));
      for (const c of g.items) rows.append(this.row(c));
    }
    this.split.list.replaceChildren(rows);
    this.split.list.scrollTop = top;
    if (reveal) this.split.list.querySelector<HTMLElement>('.rd-cx-row.is-active')?.scrollIntoView?.({ block: 'center' });
    this.renderDetail(false);
  }

  private all(): CosmeticVm[] {
    return this.groups.flatMap((g) => g.items);
  }

  private find(id: string | null): CosmeticVm | undefined {
    return id ? this.all().find((c) => c.def.id === id) : undefined;
  }

  private swatch(c: CosmeticVm, size: number): HTMLElement {
    const kind = COSMETIC_KIND_NAMES[c.def.kind];
    return h('span.rd-cx-swatch', { class: [!c.owned && 'is-locked', `rd-cx-swatch--${c.def.kind}`], style: { width: `${size}px`, height: `${size}px`, '--rd-accent': c.color ?? undefined } }, icon(c.owned ? kind.icon : 'lock', Math.round(size * 0.5), { dim: !c.owned }));
  }

  private row(c: CosmeticVm): HTMLElement {
    return codexRow({
      id: c.def.id,
      icon: this.swatch(c, 32),
      title: c.def.name,
      sub: c.equipped ? 'Angelegt' : c.owned ? 'Freigeschaltet' : 'Gesperrt',
      right: c.equipped ? icon('check:gold', 18) : null,
      active: c.def.id === this.selected,
      dim: !c.owned,
      onClick: () => {
        this.selected = c.def.id;
        markActiveRow(this.split.list, c.def.id);
        this.renderDetail(true);
      },
    });
  }

  private renderDetail(scrollTop: boolean): void {
    const c = this.find(this.selected);
    if (!c) return;
    const keep = scrollTop ? 0 : this.split.detail.scrollTop;
    const kind = COSMETIC_KIND_NAMES[c.def.kind];
    const preview =
      c.def.kind === 'title'
        ? h('div.rd-cx-cosmetic__titlepreview', { class: c.owned ? undefined : 'is-locked' }, h('span.rd-eyebrow', 'Titel unter eurem Namen'), h('span.rd-cx-cosmetic__titletext', c.owned ? c.def.value : '???'))
        : h('div.rd-cx-cosmetic__preview', c.def.kind === 'banner' && c.owned ? bannerArt(c.def.value, 108) : this.swatch(c, 84));
    let action: Node | null = null;
    if (c.owned && !c.equipBlocked) {
      const btn = button({ label: c.equipped ? 'Ablegen' : 'Anlegen', icon: c.equipped ? 'close' : 'check', variant: c.equipped ? 'secondary' : 'primary', block: true, onClick: () => toggleCosmeticAction(this.ctx, c.def.id) });
      btn.dataset.action = 'equip';
      action = btn;
    } else if (c.owned && c.equipBlocked) {
      action = h('p.rd-note.rd-cx-beast__gate', icon('info', 14), h('span', c.equipBlocked));
    }
    this.split.setDetail(
      h(
        'div.rd-cx-cosmetic',
        { data: { cosmetic: c.def.id } },
        preview,
        h('h2.rd-cx-reader__title', c.def.name),
        h('div.rd-cx-meta', badge(kind.one, { tone: 'gold' }), c.equipped ? badge('Angelegt', { tone: 'good', icon: 'check' }) : c.owned ? badge('Freigeschaltet', { tone: 'soul' }) : badge('Gesperrt', { icon: 'lock' })),
        h('p.rd-text-sm', c.def.desc),
        h('div.rd-cx-cosmetic__unlock', icon(c.owned ? 'unlock' : 'lock', 16), h('span', c.owned ? `Freigeschaltet durch: ${c.def.unlockDesc}` : `So schaltet ihr es frei: ${c.def.unlockDesc}`)),
        action,
      ),
    );
    this.split.detail.scrollTop = keep;
  }
}
