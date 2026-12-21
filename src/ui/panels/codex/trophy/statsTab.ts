/** Trophy hall tab "Chronik": campaign statistics, character records, fastest boss kills and the NG+ status. */
import { FEATURE } from '@/meta';
import { badge, sectionTitle } from '../../../core/components';
import { h } from '../../../core/dom';
import { fmtClock, fmtCompact, fmtDuration, fmtInt, fmtPercent } from '../../../core/format';
import { icon } from '../../../core/icon';
import type { Scope } from '../../../core/lifecycle';
import { BUILD_TAB, TabView, type BuildingPanel } from '../shared/base';
import { featureOpen, featureRequirement } from '../shared/building';
import { lockedFeature, scrollBox, statTile } from '../shared/widgets';
import { campaignStats, type CampaignStatsVm } from './model';

/** Play time for narrow tiles: whole hours from one hour on ("41 Std."), otherwise minutes / seconds. */
function shortDuration(seconds: number): string {
  return seconds >= 3600 ? `${fmtInt(Math.floor(seconds / 3600))}\u00a0Std.` : fmtDuration(seconds);
}

export class TrophyStatsTab extends TabView {
  private readonly box: HTMLDivElement;

  constructor(host: BuildingPanel, scope: Scope) {
    super(host, scope);
    this.box = scrollBox(scope, 'rd-cx-page');
  }

  render(): void {
    const profile = this.ctx.profile.profile;
    if (!featureOpen(profile.campaign, FEATURE.TROPHY_STATS)) {
      this.el.replaceChildren(
        lockedFeature({ title: 'Fenn zählt noch nicht mit', text: 'Für eine Chronik eurer Kampagne braucht der Chronist Pult und Tinte.', requirement: featureRequirement(FEATURE.TROPHY_STATS), onUpgrade: () => this.host.showTab(BUILD_TAB) }),
      );
      return;
    }
    const s = campaignStats(profile);
    if (!this.el.contains(this.box)) this.el.replaceChildren(this.box);
    const top = this.box.scrollTop;
    const nodes: (Node | null)[] = [
      h(
        'div.rd-cx-tiles.rd-cx-tiles--wide',
        statTile('Expeditionen', fmtInt(s.expeditions), s.successRate !== null ? `${fmtInt(s.successes)} erfolgreich · ${fmtPercent(s.successRate)}` : 'Noch keine unternommen'),
        statTile('Besiegte Gegner', fmtInt(s.kills), undefined, 'blood'),
        statTile('Wächter & Bosse', `${fmtInt(s.bossesDefeated)} / ${fmtInt(s.bossesTotal)}`, undefined, 'gold'),
        statTile('Synergien', fmtInt(s.synergies), undefined, 'soul'),
        statTile('Wiederbelebungen', fmtInt(s.revives), undefined, 'soul'),
        statTile('Spielzeit', s.playSeconds > 0 ? shortDuration(s.playSeconds) : '–', s.playSeconds >= 3600 && Math.floor(s.playSeconds / 60) % 60 > 0 ? `und ${Math.floor(s.playSeconds / 60) % 60} Minuten` : undefined),
        statTile('Seelenrang', fmtInt(s.soulRank)),
        statTile('Paktstufe', fmtInt(s.pactLevel), undefined, 'soul'),
      ),
      sectionTitle('Ewige Finsternis'),
      this.ngPlus(s),
      sectionTitle('Bestzeiten'),
      s.fastest.length > 0
        ? h('div.rd-cx-attacks', ...s.fastest.map((f) => h('div.rd-cx-attack', icon('hourglass:gold', 28, { frame: 'round' }), h('div.rd-cx-attack__text', h('div.rd-cx-attack__name', f.name)), h('span.rd-cx-attack__count.rd-num', fmtClock(f.seconds)))))
        : h('p.rd-note', 'Noch keine Bestzeit gemessen. Fenn stoppt die Zeit, sobald ein Siegelwächter oder Boss fällt.'),
      sectionTitle('Eure Charaktere'),
      s.characters.length > 0 ? this.characters(s) : h('p.rd-note', 'Noch kein Charakter angelegt.'),
    ];
    this.box.replaceChildren(...nodes.filter((n): n is Node => n !== null));
    this.box.scrollTop = top;
  }

  private ngPlus(s: CampaignStatsVm): HTMLElement {
    const ng = s.ngPlus;
    const lines: Node[] = [];
    if (!ng.known) {
      lines.push(h('div.rd-cx-ach__name', 'Noch verschlossen'), h('div.rd-cx-ach__desc', 'Die Ewige Finsternis öffnet sich erst, wenn eure Geschichte ihr Ende gefunden hat. Danach beginnt alles von vorn – härter, mit neuen Schriften und Trophäen.'));
    } else {
      lines.push(h('div.rd-cx-ach__name', ng.level > 0 ? `Durchlauf ${fmtInt(ng.level)} der Ewigen Finsternis` : 'Freigeschaltet – noch nicht begonnen'));
      lines.push(h('div.rd-cx-ach__desc', ng.level > 0 ? 'Gegner beherrschen neue Fähigkeiten, Bosse verändern ihre Phasen, und exklusive Schriften warten.' : 'Am Expeditionsportal könnt ihr die Ewige Finsternis betreten, sobald es stabil genug ist.'));
      if (ng.beaten !== null) lines.push(h('div.rd-cx-ach__reward', icon('trophy', 14), h('span.rd-num', `${fmtInt(ng.beaten)} von ${fmtInt(ng.total)} Wächtern und Bossen in der Ewigen Finsternis bezwungen`)));
      else lines.push(h('div.rd-cx-ach__reward', icon('lock', 14), h('span', `Trophäen der Ewigen Finsternis zeigt Fenn ab: ${ng.requirement}.`)));
    }
    if (ng.difficulties.length > 0) lines.push(h('div.rd-cx-meta', ...ng.difficulties.map((d) => badge(d))));
    return h('div.rd-cx-ach.rd-cx-ngplus', { class: ng.known ? 'is-done' : undefined, data: { ngplus: ng.known ? 'known' : 'locked' } }, icon('eclipse:blood', 40, { frame: 'round', dim: !ng.known }), h('div.rd-cx-ach__text', ...lines));
  }

  private characters(s: CampaignStatsVm): HTMLElement {
    return h(
      'div.rd-cx-chars',
      ...s.characters.map((c) =>
        h(
          'div.rd-cx-char',
          { style: { '--rd-accent': c.color || undefined }, data: { class: c.classId } },
          h('div.rd-cx-char__head', icon(c.icon, 32, { frame: 'round' }), h('div', h('div.rd-cx-ach__name', c.name), h('div.rd-cx-ach__desc', `Stufe ${fmtInt(c.level)}`)), c.active ? badge('Aktiv', { tone: 'gold' }) : null),
          h(
            'div.rd-cx-char__grid',
            h('span', 'Siege'),
            h('span.rd-num', fmtInt(c.kills)),
            h('span', 'Bosse'),
            h('span.rd-num', fmtInt(c.bossKills)),
            h('span', 'Expeditionen'),
            h('span.rd-num', fmtInt(c.expeditions)),
            h('span', 'Niederlagen'),
            h('span.rd-num', fmtInt(c.deaths)),
            h('span', 'Schaden'),
            h('span.rd-num', fmtCompact(c.damage)),
            h('span', 'Spielzeit'),
            h('span.rd-num', c.playSeconds > 0 ? shortDuration(c.playSeconds) : '–'),
          ),
        ),
      ),
    );
  }
}
