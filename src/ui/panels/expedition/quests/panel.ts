/**
 * 'quests' panel — the journal. Tabs: Hauptquest, Nebenquests, Koop-Aufträge, Kopfgelder, Erfolge.
 * List on the left (tap = select), details with objectives, rewards and the claim button on the right.
 *
 * Params: { tab?: JournalTab, quest?: string } (quest = id to select).
 */
import type { QuestDef } from '@/data/types';
import { objectiveText } from '@/meta';
import { badge, button, progressBar, scrollArea, tabs } from '../../../core/components';
import { clear, h } from '../../../core/dom';
import { fmtInt, fmtPercent } from '../../../core/format';
import { icon } from '../../../core/icon';
import type { Scope } from '../../../core/lifecycle';
import { Panel } from '../../../core/view';
import { compactTabs, emptyState, headerRow, regionAccent, rewardChips, rewardParts } from '../shared';
import { CLAIM_BLOCKED_TEXT, canClaimNow, claimAchievementReward, claimQuestReward, markQuestSeen } from './actions';
import { JOURNAL_TABS, KIND_LABEL, achievementList, currentMainObjective, defaultTab, emptyText, journalList, tabCounts, type AchievementEntry, type JournalTab, type QuestEntry } from './model';

export class QuestsPanel extends Panel {
  override title = 'Journal';
  override layout = 'full' as const;

  private tab: JournalTab = 'main';
  /** Selected quest / achievement id per tab. */
  private readonly selected: Partial<Record<JournalTab, string>> = {};
  private archiveOpen = false;
  private renderScope: Scope | null = null;
  private readonly mainEl = h('div.rdx-main.rdx-main--journal');
  private tabsCtl: ReturnType<typeof tabs> | null = null;
  private listScrollTop = 0;
  private listScroll: HTMLElement | null = null;

  mount(): void {
    this.el.classList.add('rdx-body', 'rdx-journal');
    const profile = this.ctx.profile.profile;
    const wanted = this.param<JournalTab | null>('tab', null);
    this.tab = wanted && JOURNAL_TABS.some((t) => t.id === wanted) ? wanted : defaultTab(profile);
    const quest = this.param<string | null>('quest', null);
    if (quest) this.selected[this.tab] = quest;

    const head = headerRow({ backLabel: 'Journal schließen', onBack: () => this.close() });
    this.tabsCtl = tabs({
      items: JOURNAL_TABS,
      value: this.tab,
      onChange: (id) => {
        this.tab = id as JournalTab;
        this.archiveOpen = false;
        this.listScrollTop = 0;
        this.render();
      },
    });
    this.tabsCtl.el.classList.add('rdx-journal__tabs');
    compactTabs(this.tabsCtl.el, JOURNAL_TABS);
    head.el.appendChild(this.tabsCtl.el);
    this.el.append(head.el, this.mainEl);

    this.sub(this.ctx.profile.on('change', (e) => e.what !== 'settings' && this.render()));
    if (this.ctx.game) this.sub(this.ctx.game.on('run', () => this.onRun()));
    this.render();
  }

  private lastScene = '';
  private onRun(): void {
    // only the "claim in the hub" rule depends on the session
    const scene = this.ctx.game?.run.scene ?? '';
    if (scene === this.lastScene) return;
    this.lastScene = scene;
    this.render();
  }

  private paintTabBadges(): void {
    const counts = tabCounts(this.ctx.profile.profile);
    for (const b of Array.from(this.tabsCtl?.el.querySelectorAll<HTMLElement>('.rd-tab') ?? [])) {
      const c = counts[b.dataset.tab as JournalTab];
      b.querySelector('.rdx-tabdot')?.remove();
      if (!c) continue;
      if (c.claim > 0) b.appendChild(h('i.rdx-tabdot.is-claim', { title: 'Belohnung abholbereit' }, fmtInt(c.claim)));
      else if (c.fresh > 0) b.appendChild(h('i.rdx-tabdot.is-new', { title: 'Neu' }, fmtInt(c.fresh)));
    }
  }

  private render(): void {
    if (this.scope.disposed) return;
    if (this.listScroll) this.listScrollTop = this.listScroll.scrollTop;
    this.renderScope?.dispose();
    const scope = (this.renderScope = this.scope.child());
    this.lastScene = this.ctx.game?.run.scene ?? '';
    clear(this.mainEl);
    this.listScroll = null;
    this.paintTabBadges();
    if (this.tab === 'achievements') this.renderAchievements(scope);
    else this.renderQuests(scope, this.tab);
    if (this.listScroll) (this.listScroll as HTMLElement).scrollTop = this.listScrollTop;
  }

  // ── quests ─────────────────────────────────────────────────────────────────
  private renderQuests(scope: Scope, kind: QuestDef['kind']): void {
    const profile = this.ctx.profile.profile;
    const { open, archive } = journalList(profile, kind);
    if (open.length === 0 && archive.length === 0) {
      this.mainEl.appendChild(emptyState(emptyText(profile, kind)));
      return;
    }
    const all = [...open, ...archive];
    const list = h('div.rd-list', { role: 'listbox', aria: { label: KIND_LABEL[kind] } });
    const side = h('div.rdx-side.rdx-side--wide');
    const rows = new Map<string, HTMLElement>();

    const select = (entry: QuestEntry, user: boolean): void => {
      this.selected[kind] = entry.view.def.id;
      for (const [id, row] of rows) row.classList.toggle('is-active', id === entry.view.def.id);
      if (entry.isNew && user) {
        markQuestSeen(this.ctx, entry.view.def.id);
        entry.isNew = false;
        rows.get(entry.view.def.id)?.querySelector('.rdx-quest__new')?.remove();
        this.paintTabBadges();
      }
      this.renderQuestDetail(scope, side, entry);
    };

    const addRow = (entry: QuestEntry): void => {
      const def = entry.view.def;
      const where = [entry.region?.name, entry.giver?.name].filter(Boolean).join(' · ');
      const right =
        entry.status === 'claim'
          ? badge('Abholbereit', { tone: 'gold', icon: 'exclaim' })
          : entry.status === 'done'
            ? badge(def.repeatable ? `${fmtInt(entry.view.times)}×` : 'Erledigt', { tone: 'good', icon: 'check' })
            : h('span.rd-num.rdx-quest__pct', fmtPercent(entry.progress));
      const row = h(
        'button.rd-listrow.rdx-quest',
        { type: 'button', class: `is-${entry.status}`, data: { id: def.id, status: entry.status } },
        h('span.rdx-quest__mark', icon(entry.status === 'claim' ? 'chest:gold' : entry.status === 'done' ? 'check:nature' : kind === 'bounty' ? 'skull' : kind === 'coop' ? 'duo:soul' : 'quest', 20)),
        h('div.rd-listrow__text', h('div.rd-listrow__title', def.name, entry.isNew ? h('span.rdx-quest__new', 'Neu') : null), h('div.rd-listrow__sub.rd-ellipsis', where || KIND_LABEL[kind])),
        h('div.rd-listrow__right', right),
      );
      row.addEventListener('click', () => select(entry, true));
      rows.set(def.id, row);
      list.appendChild(row);
    };

    const listCol = h('div.rdx-listcol');
    if (kind === 'main') {
      const cur = currentMainObjective(profile);
      if (cur) {
        const bar = progressBar({ value: cur.progress, max: cur.target });
        const banner = h(
          'button.rdx-current',
          { type: 'button', data: { role: 'current-objective' } },
          h('span.rd-eyebrow', 'Aktuelles Ziel'),
          h('span.rdx-current__text', cur.text),
          h('span.rdx-current__foot', h('span.rd-note.rd-ellipsis', `„${cur.entry.view.def.name}“`), cur.target > 1 ? h('span.rd-note.rd-num', `${fmtInt(cur.progress)} / ${fmtInt(cur.target)}`) : null),
          cur.target > 1 ? bar.el : null,
        );
        banner.addEventListener('click', () => select(cur.entry, true));
        listCol.appendChild(banner);
      }
    }
    for (const e of open) addRow(e);
    if (open.length === 0) list.appendChild(h('p.rd-note.rdx-list__note', kind === 'bounty' ? 'Alle Kopfgelder sind eingelöst.' : 'Alles erledigt – hier ist gerade nichts offen.'));
    if (archive.length > 0) {
      const showArchive = this.archiveOpen || open.length === 0;
      const toggle = h('button.rdx-archive', { type: 'button', aria: { expanded: showArchive }, data: { role: 'archive' } }, icon(showArchive ? 'minus' : 'plus', 16), h('span', `Abgeschlossen (${fmtInt(archive.length)})`));
      toggle.addEventListener('click', () => {
        this.archiveOpen = !showArchive;
        this.render();
      });
      list.appendChild(toggle);
      if (showArchive) for (const e of archive) addRow(e);
    }
    const scroll = scrollArea(scope, { class: 'rd-grow' }, list);
    this.listScroll = scroll;
    listCol.appendChild(scroll);
    this.mainEl.append(listCol, side);

    const wanted = this.selected[kind];
    const visible = all.filter((e) => rows.has(e.view.def.id));
    const initial = visible.find((e) => e.view.def.id === wanted) ?? (kind === 'main' ? currentMainObjective(profile)?.entry : undefined) ?? visible[0];
    if (initial) select(visible.find((e) => e.view.def.id === initial.view.def.id) ?? initial, false);
  }

  private renderQuestDetail(scope: Scope, side: HTMLElement, entry: QuestEntry): void {
    clear(side);
    const { view } = entry;
    const def = view.def;
    side.style.setProperty('--rdx-accent', entry.region ? regionAccent(entry.region) : 'var(--rd-gold)');

    const objectives = h('div.rdx-objs');
    for (const o of view.objectives) {
      const bar = o.target > 1 ? progressBar({ value: o.progress, max: o.target, variant: o.done ? 'gold' : 'soul' }) : null;
      objectives.appendChild(
        h(
          'div.rdx-obj',
          { class: o.done ? 'is-done' : undefined },
          h('i.rd-pip', { class: o.done ? 'is-on' : undefined }),
          h('div.rd-grow', h('div.rdx-obj__text', o.text), bar ? h('div.rdx-obj__bar', bar.el, h('span.rd-note.rd-num', `${fmtInt(o.progress)} / ${fmtInt(o.target)}`)) : null),
        ),
      );
    }

    const state =
      entry.status === 'claim' ? badge('Belohnung wartet', { tone: 'gold' }) : entry.status === 'done' ? badge('Abgeschlossen', { tone: 'good', icon: 'check' }) : badge(`${fmtInt(entry.doneObjectives)} / ${fmtInt(view.objectives.length)} Ziele`, { tone: 'soul' });
    const giver = entry.giver ? h('div.rdx-giver', icon('user', 16), h('span', `${entry.giver.name} · ${entry.giver.title}`)) : null;
    const hasRewards = rewardParts(def.rewards).length > 0;

    side.append(
      h('div.rdx-detail__head', h('div.rd-grow', h('div.rd-eyebrow.rd-ellipsis', [KIND_LABEL[def.kind], entry.region?.name].filter(Boolean).join(' · ')), h('div.rd-h2.rdx-side__title', def.name)), state),
      scrollArea(
        scope,
        { class: 'rd-grow rdx-side__scroll' },
        giver,
        h('p.rd-text-sm.rdx-detail__desc', def.desc),
        h('div.rd-section', 'Ziele'),
        objectives,
        h('div.rd-section', 'Belohnung'),
        hasRewards ? rewardChips(def.rewards) : h('p.rd-note', 'Diese Quest bringt euch in der Geschichte voran.'),
        def.repeatable ? h('p.rd-note', view.times > 0 ? `Wiederholbar · bereits ${fmtInt(view.times)}-mal abgeschlossen.` : 'Wiederholbar – nach dem Abholen beginnt der Auftrag von vorn.') : null,
      ),
    );
    if (entry.status === 'claim') {
      const allowed = canClaimNow(this.ctx);
      if (!allowed) side.appendChild(h('p.rd-note.rdx-blocked', CLAIM_BLOCKED_TEXT));
      const b = button({ label: 'Belohnung abholen', variant: 'primary', block: true, icon: 'chest', disabled: !allowed, onClick: () => void claimQuestReward(this.ctx, def.id) });
      b.dataset.role = 'claim';
      side.appendChild(b);
    }
  }

  // ── achievements ───────────────────────────────────────────────────────────
  private renderAchievements(scope: Scope): void {
    const profile = this.ctx.profile.profile;
    const data = achievementList(profile);
    if (data.total === 0) {
      this.mainEl.appendChild(emptyState(emptyText(profile, 'achievements')));
      return;
    }
    const list = h('div.rd-list', { role: 'listbox', aria: { label: 'Erfolge' } });
    const side = h('div.rdx-side.rdx-side--wide');
    const rows = new Map<string, HTMLElement>();
    const select = (entry: AchievementEntry): void => {
      this.selected.achievements = entry.view.def.id;
      for (const [id, row] of rows) row.classList.toggle('is-active', id === entry.view.def.id);
      this.renderAchievementDetail(scope, side, entry);
    };
    for (const entry of data.entries) {
      const v = entry.view;
      const right = entry.status === 'claim' ? badge('Abholbereit', { tone: 'gold', icon: 'exclaim' }) : entry.status === 'done' ? badge('Erreicht', { tone: 'good', icon: 'check' }) : h('span.rd-num.rdx-quest__pct', v.target > 1 ? `${fmtInt(v.progress)} / ${fmtInt(v.target)}` : 'Offen');
      const row = h(
        'button.rd-listrow.rdx-quest',
        { type: 'button', class: `is-${entry.status === 'progress' ? 'active' : entry.status}`, data: { id: v.def.id, status: entry.status } },
        icon(v.def.icon, 32, { frame: 'round', dim: entry.status === 'progress' }),
        h('div.rd-listrow__text', h('div.rd-listrow__title', v.def.name), h('div.rd-listrow__sub.rd-ellipsis', v.def.trophy ? 'Trophäe' : 'Erfolg')),
        h('div.rd-listrow__right', right),
      );
      row.addEventListener('click', () => select(entry));
      rows.set(v.def.id, row);
      list.appendChild(row);
    }
    if (data.entries.length === 0) list.appendChild(h('p.rd-note.rdx-list__note', 'Noch ist kein Erfolg sichtbar.'));
    if (data.hidden > 0) list.appendChild(h('p.rd-note.rdx-list__note', icon('question', 14), ` ${fmtInt(data.hidden)} ${data.hidden === 1 ? 'verborgener Erfolg wartet' : 'verborgene Erfolge warten'} darauf, entdeckt zu werden.`));
    const summary = h('div.rdx-achsum', h('span.rd-eyebrow', 'Erfolge'), h('span.rd-num.rd-gold', `${fmtInt(data.done)} / ${fmtInt(data.total)}`), progressBar({ value: data.done, max: data.total }).el);
    const scroll = scrollArea(scope, { class: 'rd-grow' }, list);
    this.listScroll = scroll;
    this.mainEl.append(h('div.rdx-listcol', summary, scroll), side);
    const initial = data.entries.find((e) => e.view.def.id === this.selected.achievements) ?? data.entries[0];
    if (initial) select(initial);
    else side.append(h('div.rd-h2', 'Verborgene Erfolge'), h('p.rd-text-sm.rd-dim', 'Manche Taten zeigen sich erst, wenn sie vollbracht sind.'));
  }

  private renderAchievementDetail(scope: Scope, side: HTMLElement, entry: AchievementEntry): void {
    clear(side);
    const v = entry.view;
    const def = v.def;
    const bar = progressBar({ value: v.progress, max: v.target, thick: true });
    const hasReward = rewardParts(def.reward).length > 0;
    side.append(
      h(
        'div.rdx-detail__head',
        icon(def.icon, 44, { frame: 'talent', dim: !v.done }),
        h('div.rd-grow', h('div.rd-eyebrow', def.trophy ? 'Erfolg · Trophäe' : 'Erfolg'), h('div.rd-h2.rdx-side__title', def.name)),
        entry.status === 'done' ? badge('Erreicht', { tone: 'good', icon: 'check' }) : entry.status === 'claim' ? badge('Belohnung wartet', { tone: 'gold' }) : null,
      ),
      scrollArea(
        scope,
        { class: 'rd-grow rdx-side__scroll' },
        h('p.rd-text-sm.rdx-detail__desc', def.desc),
        h('div.rd-section', 'Fortschritt'),
        h('div.rdx-obj__text', objectiveText(def.objective)),
        h('div.rdx-obj__bar', bar.el, h('span.rd-note.rd-num', `${fmtInt(v.progress)} / ${fmtInt(v.target)}`)),
        h('div.rd-section', 'Belohnung'),
        hasReward ? rewardChips(def.reward) : h('p.rd-note', def.trophy ? 'Ein Ausstellungsstück für die Trophäenhalle.' : 'Ruhm und Ehre – dieser Erfolg bringt keine weitere Belohnung.'),
      ),
    );
    if (entry.status === 'claim') {
      const allowed = canClaimNow(this.ctx);
      if (!allowed) side.appendChild(h('p.rd-note.rdx-blocked', CLAIM_BLOCKED_TEXT));
      const b = button({ label: 'Belohnung abholen', variant: 'primary', block: true, icon: 'chest', disabled: !allowed, onClick: () => void claimAchievementReward(this.ctx, def.id) });
      b.dataset.role = 'claim';
      side.appendChild(b);
    }
  }
}
