/** Library tab "Gebiete": region codex with description, mechanics, hazards and materials. */
import { badge, sectionTitle } from '../../../core/components';
import { h } from '../../../core/dom';
import { fmtInt } from '../../../core/format';
import { icon } from '../../../core/icon';
import type { Scope } from '../../../core/lifecycle';
import { TabView, type BuildingPanel } from '../shared/base';
import { DAMAGE_TYPE_NAMES } from '../shared/names';
import { codexRow, emptyState, markActiveRow, progressLine, silhouette, splitView, toneChip, type SplitView } from '../shared/widgets';
import { regionCodex, type RegionVm } from './model';

export class RegionsTab extends TabView {
  private readonly split: SplitView;
  private regions: RegionVm[] = [];
  private selected: string | null = null;

  constructor(host: BuildingPanel, scope: Scope) {
    super(host, scope);
    this.split = splitView(scope);
  }

  render(): void {
    this.regions = regionCodex(this.ctx.profile.profile);
    if (this.regions.length === 0) {
      this.el.replaceChildren(emptyState({ icon: 'map:gold', title: 'Keine Karten', text: 'In dieser Spielversion sind noch keine Gebiete verzeichnet.' }));
      return;
    }
    if (!this.el.contains(this.split.el)) this.el.replaceChildren(this.split.el);
    if (!this.selected || !this.regions.some((r) => r.def.id === this.selected)) {
      // the furthest region the players have reached is the most interesting one
      const unlocked = this.regions.filter((r) => r.unlocked);
      this.selected = (unlocked[unlocked.length - 1] ?? this.regions[0]!).def.id;
    }
    const top = this.split.list.scrollTop;
    this.split.list.replaceChildren(
      h(
        'div.rd-cx-rows',
        ...this.regions.map((r) =>
          codexRow({
            id: r.def.id,
            icon: icon(r.unlocked ? r.def.icon : 'lock', 28, { frame: 'round', dim: !r.unlocked }),
            title: r.def.name,
            sub: r.unlocked ? (r.completed ? 'Siegel wiederhergestellt' : r.def.subtitle) : 'Noch nicht betreten',
            right: r.completed ? icon('check:gold', 18) : null,
            active: r.def.id === this.selected,
            dim: !r.unlocked,
            onClick: () => {
              this.selected = r.def.id;
              markActiveRow(this.split.list, r.def.id);
              this.renderDetail(true);
            },
          }),
        ),
      ),
    );
    this.split.list.scrollTop = top;
    this.renderDetail(false);
  }

  private renderDetail(scrollTop: boolean): void {
    const r = this.regions.find((x) => x.def.id === this.selected);
    if (!r) return;
    const keep = scrollTop ? 0 : this.split.detail.scrollTop;
    this.split.setDetail(...(r.unlocked ? this.detail(r) : [this.locked(r)]));
    this.split.detail.scrollTop = keep;
  }

  private locked(r: RegionVm): HTMLElement {
    return h(
      'div.rd-cx-locked',
      silhouette(84, 'map'),
      h('div.rd-h2', r.def.name),
      h('div.rd-cx-meta', badge(`Kapitel ${r.def.order}`), badge(`Stufe ${r.def.levels[0]}–${r.def.levels[1]}`)),
      h('p.rd-text-sm.rd-dim', 'Dieses Gebiet habt ihr noch nicht betreten. Der Weg dorthin öffnet sich, sobald das Siegel des vorherigen Gebiets wiederhergestellt ist.'),
    );
  }

  private detail(r: RegionVm): Node[] {
    const def = r.def;
    const out: Node[] = [];
    out.push(
      h(
        'header.rd-cx-region__head',
        { style: { '--rd-accent': def.color }, data: { region: def.id } },
        icon(def.icon, 44, { frame: 'round' }),
        h('div.rd-cx-beast__heading', h('h2.rd-cx-reader__title', def.name), h('div.rd-cx-beast__title', def.subtitle), h('div.rd-cx-meta', badge(`Kapitel ${def.order}`, { tone: 'gold' }), badge(`Stufe ${def.levels[0]}–${def.levels[1]}`), r.completed ? badge('Siegel wiederhergestellt', { tone: 'good' }) : null)),
      ),
    );
    out.push(h('p.rd-text-sm.rd-cx-beast__desc', def.desc));

    out.push(sectionTitle('Fortschritt'));
    const done = r.expeditions.filter((e) => e.done).length;
    out.push(
      h(
        'div.rd-cx-progresslist',
        r.expeditions.length > 0 ? progressLine('Expeditionen', done, r.expeditions.length, 'gate') : null,
        r.lore.total > 0 ? progressLine('Schriftstücke', r.lore.found, r.lore.total, 'scroll') : null,
        r.bestiary.total > 0 ? progressLine('Bestiarium', r.bestiary.seen, r.bestiary.total, 'skull', 'blood') : null,
      ),
    );
    if (r.expeditions.length > 0) {
      out.push(h('div.rd-cx-chips', ...r.expeditions.map((e) => toneChip(e.def.name, e.done ? 'gold' : 'neutral', e.done ? 'check' : 'gate'))));
    }
    if (r.boss) out.push(h('p.rd-note', r.boss.defeated ? `Herr des Gebiets: ${r.boss.name} – besiegt.` : 'Der Herr dieses Gebiets ist noch unbesiegt.'));

    if (def.mechanics.length > 0) {
      out.push(sectionTitle('Besonderheiten'));
      out.push(h('ul.rd-cx-bullets', ...def.mechanics.map((m) => h('li', m))));
    }
    if (r.hazards.length > 0) {
      out.push(sectionTitle('Gefahren'));
      out.push(
        h(
          'div.rd-cx-attacks',
          ...r.hazards.map((hz) =>
            h(
              'div.rd-cx-attack.rd-cx-attack--top',
              icon('warning:blood', 28, { frame: 'round' }),
              h('div.rd-cx-attack__text', h('div.rd-cx-attack__name', hz.name), h('div.rd-cx-attack__sub', hz.desc)),
              hz.dtype ? badge(DAMAGE_TYPE_NAMES[hz.dtype]) : null,
            ),
          ),
        ),
      );
    }
    if (r.materials.length > 0) {
      out.push(sectionTitle('Materialien'));
      out.push(
        h(
          'div.rd-cx-attacks',
          ...r.materials.map((m) =>
            h(
              'div.rd-cx-attack.rd-cx-attack--top',
              icon(m.def?.icon ?? 'ore', 32, { frame: 'item', rarity: m.def?.rarity }),
              h('div.rd-cx-attack__text', h('div.rd-cx-attack__name', m.def?.name ?? 'Unbekanntes Material'), m.def ? h('div.rd-cx-attack__sub', m.def.desc) : null),
              h('span.rd-cx-attack__count.rd-num', `Im Lager: ${fmtInt(m.have)}`),
            ),
          ),
        ),
      );
    }
    return out;
  }
}
