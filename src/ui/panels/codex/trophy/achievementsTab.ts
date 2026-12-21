/** Trophy hall tab "Erfolge": overview with progress and reward claim. */
import { FEATURE, type AchievementView } from '@/meta';
import { badge, button, progressBar } from '../../../core/components';
import { h } from '../../../core/dom';
import { fmtInt, fmtPercent } from '../../../core/format';
import { icon } from '../../../core/icon';
import type { Scope } from '../../../core/lifecycle';
import { BUILD_TAB, TabView, type BuildingPanel } from '../shared/base';
import { featureOpen, featureRequirement } from '../shared/building';
import { emblemRing } from '../shared/ring';
import { emptyState, lockedFeature, scrollBox } from '../shared/widgets';
import { claimAchievementAction } from './actions';
import { achievementClaimable, achievementList, rewardSummary } from './model';

export class AchievementsTab extends TabView {
  private readonly box: HTMLDivElement;

  constructor(host: BuildingPanel, scope: Scope) {
    super(host, scope);
    this.box = scrollBox(scope, 'rd-cx-page');
  }

  render(): void {
    const profile = this.ctx.profile.profile;
    if (!featureOpen(profile.campaign, FEATURE.TROPHY_HALL)) {
      this.el.replaceChildren(
        lockedFeature({ title: 'Noch keine Chronik der Taten', text: 'Fenn führt die Liste eurer Erfolge, sobald die Halle steht.', requirement: featureRequirement(FEATURE.TROPHY_HALL), onUpgrade: () => this.host.showTab(BUILD_TAB) }),
      );
      return;
    }
    const vm = achievementList(profile);
    if (vm.total === 0) {
      this.el.replaceChildren(emptyState({ icon: 'star:gold', title: 'Keine Erfolge verzeichnet', text: 'In dieser Spielversion gibt es noch keine Erfolge.' }));
      return;
    }
    if (!this.el.contains(this.box)) this.el.replaceChildren(this.box);
    const top = this.box.scrollTop;
    const head = h(
      'div.rd-cx-statshead',
      emblemRing(vm.total > 0 ? vm.done / vm.total : 0, `${vm.done}/${vm.total}`, 'Erreicht', 88),
      h(
        'div.rd-cx-achhead',
        h('div.rd-h2', vm.done === 0 ? 'Noch kein Erfolg erreicht' : `${fmtPercent(vm.done / vm.total)} aller Erfolge erreicht`),
        h('p.rd-text-sm.rd-dim', vm.claimable > 0 ? `${vm.claimable} Belohnung${vm.claimable === 1 ? '' : 'en'} warten auf euch.` : 'Erfolge entstehen aus euren Entscheidungen und Siegen. Manche zeigen sich erst, wenn ihr sie erreicht habt.'),
      ),
    );
    const list = h('div.rd-cx-rows', ...vm.rows.map((a) => this.row(a)));
    const hidden = vm.hidden > 0 ? h('div.rd-cx-hiddenrow', icon('question', 24, { dim: true }), h('span', vm.hidden === 1 ? '1 verborgener Erfolg wartet noch darauf, entdeckt zu werden.' : `${fmtInt(vm.hidden)} verborgene Erfolge warten noch darauf, entdeckt zu werden.`)) : null;
    this.box.replaceChildren(head, list, ...(hidden ? [hidden] : []));
    this.box.scrollTop = top;
  }

  private row(a: AchievementView): HTMLElement {
    let right: Node;
    if (achievementClaimable(a)) {
      const btn = button({ label: 'Abholen', variant: 'primary', size: 'sm', onClick: () => claimAchievementAction(this.ctx, a.def.id) });
      btn.dataset.claim = a.def.id;
      right = btn;
    } else if (a.done) {
      right = badge('Erreicht', { tone: 'good', icon: 'check' });
    } else if (a.target > 1) {
      const bar = progressBar({ value: a.progress, max: a.target });
      right = h('div.rd-cx-ach__progress', bar.el, h('span.rd-num', `${fmtInt(a.progress)} / ${fmtInt(a.target)}`));
    } else {
      right = badge('Offen');
    }
    const reward = rewardSummary(a.def.reward);
    return h(
      'div.rd-cx-ach',
      { class: a.done ? 'is-done' : undefined, data: { achievement: a.def.id } },
      icon(a.def.icon, 36, { frame: 'round', dim: !a.done }),
      h('div.rd-cx-ach__text', h('div.rd-cx-ach__name', a.def.name, a.def.trophy ? icon('trophy:gold', 16) : null), h('div.rd-cx-ach__desc', a.def.desc), reward ? h('div.rd-cx-ach__reward', icon('chest', 14), h('span', reward)) : null),
      right,
    );
  }
}
