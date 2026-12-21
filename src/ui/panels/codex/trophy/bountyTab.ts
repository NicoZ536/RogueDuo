/** Trophy hall tab "Kopfgelder": repeatable bounty quests from the journal with progress and claim. */
import { badge, button, progressBar } from '../../../core/components';
import { h } from '../../../core/dom';
import { fmtInt } from '../../../core/format';
import { icon } from '../../../core/icon';
import type { Scope } from '../../../core/lifecycle';
import { BUILD_TAB, TabView, type BuildingPanel } from '../shared/base';
import { emptyState, lockedFeature, scrollBox } from '../shared/widgets';
import { claimBountyAction } from './actions';
import { bountyBoard, type BountyVm } from './model';

export class BountyTab extends TabView {
  private readonly box: HTMLDivElement;

  constructor(host: BuildingPanel, scope: Scope) {
    super(host, scope);
    this.box = scrollBox(scope, 'rd-cx-page');
  }

  render(): void {
    const board = bountyBoard(this.ctx.profile.profile);
    if (!board.open) {
      this.el.replaceChildren(
        lockedFeature({ title: 'Kein Kopfgeldbrett', text: 'Auftraggeber melden sich erst, wenn euer Ruhm ein Brett füllt.', requirement: board.requirement, onUpgrade: () => this.host.showTab(BUILD_TAB) }),
      );
      return;
    }
    if (board.rows.length === 0) {
      this.el.replaceChildren(emptyState({ icon: 'quest:gold', title: 'Das Brett ist leer', text: 'Zurzeit hängt kein Kopfgeld aus. Schaut nach eurer nächsten Expedition wieder vorbei.' }));
      return;
    }
    if (!this.el.contains(this.box)) this.el.replaceChildren(this.box);
    const top = this.box.scrollTop;
    const ready = board.rows.filter((r) => r.claimable).length;
    const head = h(
      'div.rd-cx-wallhead',
      icon('quest:gold', 28),
      h(
        'div',
        h('div.rd-h2', ready > 0 ? `${ready} Kopfgeld${ready === 1 ? '' : 'er'} abholbereit` : 'Kopfgeldbrett'),
        h('div.rd-note', `Kopfgelder lassen sich beliebig oft erledigen. Bisher kassiert: ${fmtInt(board.completed)}.`),
      ),
    );
    this.box.replaceChildren(head, h('div.rd-cx-bounties', ...board.rows.map((b) => this.card(b))));
    this.box.scrollTop = top;
  }

  private card(b: BountyVm): HTMLElement {
    const body = h('div.rd-cx-bounty__body');
    if (b.state === 'locked') {
      body.append(h('p.rd-note.rd-cx-beast__gate', icon('lock', 14), h('span', b.lockedReason ?? 'Noch nicht ausgeschrieben.')));
    } else {
      body.append(h('p.rd-cx-bounty__desc', b.def.desc));
      for (const o of b.objectives) {
        const bar = progressBar({ value: o.progress, max: o.target, variant: o.done ? 'gold' : 'blood' });
        body.append(h('div.rd-cx-bounty__goal', h('span.rd-cx-bounty__goaltext', o.text), bar.el, h('span.rd-num', `${fmtInt(o.progress)} / ${fmtInt(o.target)}`)));
      }
    }
    let action: Node | null = null;
    if (b.claimable) {
      const btn = button({ label: 'Kassieren', variant: 'primary', size: 'sm', onClick: () => claimBountyAction(this.ctx, b.def.id) });
      btn.dataset.claim = b.def.id;
      action = btn;
    }
    // reward and claim button share the bottom row, so the header keeps its room for name and badges
    if (b.reward || action) body.append(h('div.rd-cx-bounty__foot', b.reward ? h('div.rd-cx-ach__reward', icon('chest', 14), h('span', b.reward)) : h('span'), action));
    return h(
      'div.rd-cx-bounty',
      { class: `is-${b.state}`, data: { bounty: b.def.id } },
      h(
        'div.rd-cx-bounty__head',
        icon(b.state === 'locked' ? 'lock' : 'skull:blood', 28, { frame: 'round', dim: b.state === 'locked' }),
        h('div.rd-cx-bounty__title', h('span.rd-cx-ach__name', b.def.name), h('span.rd-cx-meta', badge(b.region), b.times > 0 ? badge(`${fmtInt(b.times)} × erledigt`, { tone: 'gold' }) : null, b.claimable ? badge('Erfüllt', { tone: 'good', icon: 'check' }) : null)),
      ),
      body,
    );
  }
}
