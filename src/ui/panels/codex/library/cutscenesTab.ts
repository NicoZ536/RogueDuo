/** Library tab "Sequenzen": seen cutscenes by region with a readable transcript (and a replay when the app offers it). */
import type { CutsceneDef } from '@/data/types';
import { FEATURE } from '@/meta';
import { badge, button } from '../../../core/components';
import { h } from '../../../core/dom';
import { icon } from '../../../core/icon';
import type { Scope } from '../../../core/lifecycle';
import { getCutsceneReplayHook } from '../hooks';
import { BUILD_TAB, TabView, type BuildingPanel } from '../shared/base';
import { featureOpen, featureRequirement } from '../shared/building';
import { Accordion, codexRow, emptyState, lockedFeature, markActiveRow, splitView, type SplitView } from '../shared/widgets';
import { cutsceneArchive, cutsceneTranscript, type CutsceneArchiveVm } from './model';

export class CutscenesTab extends TabView {
  private readonly split: SplitView;
  private readonly acc: Accordion;
  private archive: CutsceneArchiveVm = { groups: [], seen: 0, total: 0 };
  private selected: string | null = null;
  private openGroup: string | null = null;
  private touched = false;
  private busy = false;

  constructor(host: BuildingPanel, scope: Scope) {
    super(host, scope);
    this.split = splitView(scope);
    this.acc = new Accordion((key) => {
      this.openGroup = key;
      this.touched = true;
    });
    this.split.list.appendChild(this.acc.el);
  }

  render(): void {
    const profile = this.ctx.profile.profile;
    if (!featureOpen(profile.campaign, FEATURE.LIB_CUTSCENES)) {
      this.el.replaceChildren(
        lockedFeature({
          title: 'Kein Archiv für Erlebtes',
          text: 'Selma kann Zwischensequenzen erst festhalten, wenn ihr Archiv steht.',
          requirement: featureRequirement(FEATURE.LIB_CUTSCENES),
          onUpgrade: () => this.host.showTab(BUILD_TAB),
        }),
      );
      return;
    }
    this.archive = cutsceneArchive(profile);
    if (this.archive.seen === 0) {
      this.el.replaceChildren(
        emptyState({
          icon: 'eye:gold',
          title: 'Noch nichts festgehalten',
          text: this.archive.total > 0 ? `Zwischensequenzen, die ihr auf euren Expeditionen erlebt, erscheinen hier zum Nachlesen. ${this.archive.total} warten noch auf euch.` : 'In dieser Spielversion gibt es noch keine Zwischensequenzen für das Archiv.',
        }),
      );
      return;
    }
    if (!this.el.contains(this.split.el)) this.el.replaceChildren(this.split.el);
    if (!this.touched && this.selected === null) {
      const g = this.archive.groups[this.archive.groups.length - 1]!;
      this.openGroup = g.key;
      this.selected = g.items[g.items.length - 1]?.id ?? null;
    }
    const top = this.split.list.scrollTop;
    this.acc.set(
      this.archive.groups.map((g) => ({
        key: g.key,
        icon: g.icon,
        title: g.name,
        count: String(g.items.length),
        rows: () => g.items.map((def) => codexRow({ id: def.id, icon: icon('eye', 22), title: def.name, active: def.id === this.selected, onClick: () => this.select(def.id) })),
      })),
      this.openGroup,
    );
    const rest = this.archive.total - this.archive.seen;
    this.acc.el.append(h('p.rd-note.rd-cx-acc__note', rest > 0 ? `${rest} weitere Zwischensequenzen habt ihr noch nicht erlebt.` : 'Ihr habt alle Zwischensequenzen erlebt.'));
    this.split.list.scrollTop = top;
    this.renderDetail(false);
  }

  private find(id: string | null): CutsceneDef | undefined {
    if (!id) return undefined;
    for (const g of this.archive.groups) for (const d of g.items) if (d.id === id) return d;
    return undefined;
  }

  private select(id: string): void {
    this.selected = id;
    this.touched = true;
    markActiveRow(this.split.list, id);
    this.renderDetail(true);
  }

  private renderDetail(scrollTop: boolean): void {
    const def = this.find(this.selected);
    const keep = scrollTop ? 0 : this.split.detail.scrollTop;
    if (!def) {
      this.split.setDetail(emptyState({ icon: 'eye:gold', title: `${this.archive.seen} von ${this.archive.total} erlebt`, text: 'Wählt links eine Zwischensequenz, um ihre Mitschrift zu lesen.' }));
      return;
    }
    const lines = cutsceneTranscript(def, this.ctx.profile.profile.name);
    const group = this.archive.groups.find((g) => g.items.includes(def));
    const replay = lines.length > 0 ? getCutsceneReplayHook() : null; // a scene without words has nothing to replay here
    const head = h(
      'header.rd-cx-reader__head',
      h('div.rd-cx-reader__heading', h('h2.rd-cx-reader__title', def.name), h('div.rd-cx-meta', badge('Zwischensequenz', { tone: 'gold' }), group ? badge(group.name) : null)),
      replay
        ? h(
            'div.rd-cx-reader__actions',
            button({
              label: 'Ansehen',
              icon: 'play',
              size: 'sm',
              onClick: () => void this.replay(def),
            }),
          )
        : null,
    );
    const body = h('div.rd-cx-transcript');
    if (lines.length === 0) body.append(h('p.rd-note', 'Diese Sequenz kommt ohne Worte aus – Selma hat nur ihren Titel notiert.'));
    for (const l of lines) {
      if (l.kind === 'title') body.append(h('div.rd-cx-transcript__title', h('span', l.text), l.sub ? h('small', l.sub) : null));
      else if (l.kind === 'line') body.append(h('p.rd-cx-transcript__line', h('b', l.speaker), h('span', l.text)));
    }
    this.split.setDetail(h('article.rd-cx-reader', { data: { cutscene: def.id } }, head, h('div.rd-eyebrow', 'Mitschrift'), body));
    this.split.detail.scrollTop = keep;
  }

  private async replay(def: CutsceneDef): Promise<void> {
    const hook = getCutsceneReplayHook();
    if (!hook || this.busy) return;
    this.busy = true;
    try {
      await hook(this.ctx, def.id);
    } catch (err) {
      console.error(`[codex] replaying cutscene "${def.id}" failed`, err);
      this.ctx.toast('Die Zwischensequenz kann gerade nicht abgespielt werden.', 'bad');
    } finally {
      this.busy = false;
    }
  }
}
