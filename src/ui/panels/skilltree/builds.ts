/** Saved builds in the side sheet: store the current build under a name, apply (with cost preview), delete. */
import { MAX_BUILD_NAME } from '@/meta';
import { badge, button, scrollArea, textInput } from '../../core/components';
import { clear, h } from '../../core/dom';
import { fmtInt } from '../../core/format';
import { icon } from '../../core/icon';
import type { Scope } from '../../core/lifecycle';
import type { BuildView, BuildsView } from './loadout_model';
import { pointsWord } from './text';

export interface BuildsCallbacks {
  select(index: number | 'new'): void;
  store(name: string): void;
  overwrite(index: number): void;
  apply(index: number): void;
  remove(index: number): void;
  explain(text: string): void;
}

export interface BuildsContext {
  /** Selected entry: build index or the free slot. */
  selected: number | 'new' | null;
  /** Points currently spent in the class trees. */
  currentPoints: number;
  gold: number;
  /** Null when builds may be applied; otherwise the reason. */
  lockHint: string | null;
}

function costText(b: BuildView): string {
  if (b.active) return 'Entspricht deinem aktuellen Build';
  return b.cost > 0 ? `Wechsel kostet ${fmtInt(b.cost)} Gold` : 'Wechsel ist kostenlos';
}

export class BuildsSheet {
  readonly head = h('div.st-detail__head');
  readonly body: HTMLElement;
  private readonly list: HTMLElement;
  private readonly detail: HTMLElement;
  /** Action bar pinned under the detail column (stays in view however long the detail is). */
  private readonly foot = h('div.st-split__foot');
  /** Text typed for a new build; survives re-renders. */
  private draftName = '';

  constructor(
    scope: Scope,
    private readonly cb: BuildsCallbacks,
  ) {
    this.list = scrollArea(scope, { class: 'st-split__list' });
    this.detail = scrollArea(scope, { class: 'st-split__detail' });
    this.body = h('div.st-split', this.list, h('div.st-split__side', this.detail, this.foot));
  }

  render(view: BuildsView, c: BuildsContext): void {
    clear(this.head);
    this.head.append(h('div.st-detail__title', h('div.st-detail__name', 'Gespeicherte Builds'), h('div.st-detail__meta', h('span.st-detail__rank', `${view.builds.length} von ${view.capacity} Plätzen belegt`))));

    const scroll = this.list.scrollTop;
    clear(this.list);
    for (const b of view.builds) {
      const row = h(
        'button.st-pick',
        { type: 'button', class: c.selected === b.index ? 'is-active' : undefined, data: { build: b.index } },
        h('span.st-pick__num', String(b.index + 1)),
        h('span.st-pick__text', h('span.st-pick__name', b.name), h('span.st-pick__sub', `${fmtInt(b.points)} ${pointsWord(b.points)}`)),
        b.active ? badge('Aktiv', { tone: 'gold' }) : null,
      );
      row.addEventListener('click', () => this.cb.select(b.index));
      this.list.appendChild(row);
    }
    if (view.canStore) {
      const row = h(
        'button.st-pick.st-pick--new',
        { type: 'button', class: c.selected === 'new' ? 'is-active' : undefined, data: { build: 'new' } },
        h('span.st-pick__num', icon('plus', 16)),
        h('span.st-pick__text', h('span.st-pick__name', 'Freier Platz'), h('span.st-pick__sub', 'Aktuellen Build speichern')),
      );
      row.addEventListener('click', () => this.cb.select('new'));
      this.list.appendChild(row);
    }
    if (view.expandable) this.list.appendChild(h('div.st-split__note', icon('training:gold', 16), h('span', 'Weitere Plätze schaltet der Ausbau der Trainingshalle frei.')));
    this.list.scrollTop = scroll;

    clear(this.detail);
    clear(this.foot);
    this.foot.hidden = true;
    if (c.selected === 'new' && view.canStore) {
      this.renderNew(view, c);
      return;
    }
    const build = typeof c.selected === 'number' ? view.builds[c.selected] : undefined;
    if (!build) {
      this.detail.appendChild(
        h(
          'div.st-empty',
          icon('journal:gold', 28),
          h('p', view.builds.length === 0 ? 'Noch kein Build gespeichert. Sichere deine Talente und deine Fähigkeitenleiste unter einem Namen, um später schnell zu wechseln.' : 'Wähle links einen Build aus oder speichere deinen aktuellen in einem freien Platz.'),
        ),
      );
      return;
    }
    this.renderBuild(build, c);
  }

  private renderNew(view: BuildsView, c: BuildsContext): void {
    const fallback = `Build ${view.builds.length + 1}`;
    const input = textInput({ value: this.draftName, label: 'Name des Builds', placeholder: fallback, maxLength: MAX_BUILD_NAME, onCommit: (v) => void (this.draftName = v), onInput: (v) => void (this.draftName = v) });
    const save = button({
      label: 'Speichern',
      variant: 'primary',
      onClick: () => {
        const name = this.draftName.trim() || fallback;
        this.draftName = '';
        this.cb.store(name);
      },
    });
    this.detail.append(
      h('div.st-detail__name', 'Aktuellen Build speichern'),
      h('p.st-detail__desc', `Gesichert werden deine Klassentalente (${fmtInt(c.currentPoints)} ${pointsWord(c.currentPoints)}) und die Fähigkeitenleiste. Charakter-, Vermächtnis- und Pakt-Talente gehören nicht dazu.`),
      h('label.st-builds__field', h('span.st-detail__section', 'Name'), input),
    );
    this.foot.append(h('div.st-pickd__actions', save));
    this.foot.hidden = false;
  }

  private renderBuild(b: BuildView, c: BuildsContext): void {
    this.detail.append(h('div.st-detail__name', b.name), h('div.st-detail__rank', `${fmtInt(b.points)} ${pointsWord(b.points)} verteilt`));
    if (b.perTree.length > 0) {
      const trees = h('div.st-pickd__stats.st-builds__trees');
      for (const t of b.perTree) trees.appendChild(h('div.rd-kv', h('span', t.name), h('span', fmtInt(t.points))));
      this.detail.appendChild(trees);
    } else {
      this.detail.appendChild(h('p.st-detail__desc', 'In diesem Build sind keine Klassentalente vergeben.'));
    }
    const skills = h('div.st-builds__skills');
    for (const s of b.skills) skills.appendChild(h('span.st-builds__skill', icon(s.icon, 32, { frame: 'ability', title: s.name })));
    if (b.ultimate) skills.appendChild(h('span.st-builds__skill.is-ult', icon(b.ultimate.icon, 32, { frame: 'ability', title: b.ultimate.name })));
    this.detail.appendChild(skills);

    let reason: string | null = null;
    if (b.active) reason = 'Dieser Build ist bereits aktiv.';
    else if (c.lockHint) reason = c.lockHint;
    else if (b.cost > c.gold) reason = `Nicht genug Gold (benötigt: ${fmtInt(b.cost)}, vorhanden: ${fmtInt(c.gold)}).`;
    this.detail.appendChild(h('div.st-detail__why', { data: { tone: b.active ? 'good' : reason ? 'bad' : 'info' } }, icon(b.active ? 'check' : 'coins:gold', 14), h('span', reason && !b.active ? reason : costText(b))));

    const apply = button({ label: 'Anwenden', variant: 'primary', class: 'st-builds__apply' });
    apply.classList.toggle('is-off', reason !== null);
    apply.setAttribute('aria-disabled', String(reason !== null));
    apply.addEventListener('click', () => {
      if (reason !== null) this.cb.explain(reason);
      else this.cb.apply(b.index);
    });
    this.foot.hidden = false;
    this.foot.append(h('div.st-pickd__actions', apply));
    this.detail.append(
      h('div.st-pickd__actions.is-wrap', button({ label: 'Überschreiben', size: 'sm', onClick: () => this.cb.overwrite(b.index) }), button({ label: 'Löschen', size: 'sm', variant: 'danger', onClick: () => this.cb.remove(b.index) })),
    );
  }
}
