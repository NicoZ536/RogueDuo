/** Library tab "Statistik": how complete the collection is. */
import { sectionTitle } from '../../../core/components';
import { h, setChildren } from '../../../core/dom';
import { fmtInt, fmtPercent } from '../../../core/format';
import type { Scope } from '../../../core/lifecycle';
import { TabView, type BuildingPanel } from '../shared/base';
import { emblemRing } from '../shared/ring';
import { progressLine, scrollBox, statTile } from '../shared/widgets';
import { libraryStats } from './model';

export class LibraryStatsTab extends TabView {
  private readonly box: HTMLDivElement;

  constructor(host: BuildingPanel, scope: Scope) {
    super(host, scope);
    this.box = scrollBox(scope, 'rd-cx-page');
    this.el.appendChild(this.box);
  }

  render(): void {
    const s = libraryStats(this.ctx.profile.profile);
    const top = this.box.scrollTop;
    setChildren(
      this.box,
      h(
        'div.rd-cx-statshead',
        emblemRing(s.overall, fmtPercent(s.overall), 'Wissen'),
        h(
          'div.rd-cx-tiles',
          statTile('Schriftstücke', `${fmtInt(s.lore.found)} / ${fmtInt(s.lore.total)}`),
          statTile('Wesen verzeichnet', `${fmtInt(s.bestiary.seen)} / ${fmtInt(s.bestiary.total)}`),
          statTile('Besiegte Gegner', fmtInt(s.bestiary.kills), undefined, 'blood'),
          statTile('Wächter & Bosse', `${fmtInt(s.bosses.defeated)} / ${fmtInt(s.bosses.total)}`, undefined, 'gold'),
          statTile('Zwischensequenzen', `${fmtInt(s.cutscenes.seen)} / ${fmtInt(s.cutscenes.total)}`, undefined, 'soul'),
          statTile('Gebiete betreten', `${fmtInt(s.regions.unlocked)} / ${fmtInt(s.regions.total)}`),
        ),
      ),
      s.lore.byCategory.length > 0 ? sectionTitle('Schriftstücke nach Art') : null,
      h('div.rd-cx-progresslist.rd-cx-progresslist--cols', ...s.lore.byCategory.map((c) => progressLine(c.label, c.found, c.total, c.icon))),
      s.regions.rows.length > 0 ? sectionTitle('Wissen nach Gebiet') : null,
      h('div.rd-cx-progresslist.rd-cx-progresslist--cols', ...s.regions.rows.map((r) => progressLine(r.name, r.found, r.total, r.icon, 'soul'))),
    );
    this.box.scrollTop = top;
  }
}
