/** Library tab "Chronik": lore collection by region / category with a reader pane and a full-width reading mode. */
import type { LoreDef } from '@/data/types';
import { FEATURE } from '@/meta';
import { badge, button, iconButton } from '../../../core/components';
import { h } from '../../../core/dom';
import { icon } from '../../../core/icon';
import type { Scope } from '../../../core/lifecycle';
import { BUILD_TAB, TabView, type BuildingPanel } from '../shared/base';
import { featureOpen, featureRequirement } from '../shared/building';
import { LORE_CATEGORY_NAMES, regionName } from '../shared/names';
import { Accordion, codexRow, emptyState, lockedFeature, markActiveRow, paragraphs, silhouette, splitView, type SplitView } from '../shared/widgets';
import { loreGroups, readableLore, type LoreEntryVm, type LoreGroupVm } from './model';

export class LoreTab extends TabView {
  private readonly split: SplitView;
  private readonly acc: Accordion;
  private groups: LoreGroupVm[] = [];
  private selected: string | null = null;
  private openGroup: string | null = null;
  private touched = false;
  private reading = false;
  private speaking: string | null = null;

  constructor(host: BuildingPanel, scope: Scope) {
    super(host, scope);
    this.split = splitView(scope);
    this.acc = new Accordion((key) => {
      this.openGroup = key;
      this.touched = true;
    });
    this.split.list.appendChild(this.acc.el);
    scope.add(() => {
      if (this.speaking) this.ctx.audio.stopVoice();
      this.host.el.classList.remove('rd-cx--focus');
    });
  }

  render(): void {
    const profile = this.ctx.profile.profile;
    if (!featureOpen(profile.campaign, FEATURE.LIB_LORE)) {
      this.el.replaceChildren(
        lockedFeature({ title: 'Das Lesepult fehlt', text: 'Ohne Bibliothek kann Selma eure Funde nicht ordnen.', requirement: featureRequirement(FEATURE.LIB_LORE), onUpgrade: () => this.host.showTab(BUILD_TAB) }),
      );
      return;
    }
    this.groups = loreGroups(profile);
    if (this.groups.length === 0) {
      this.el.replaceChildren(emptyState({ icon: 'book:gold', title: 'Die Regale sind leer', text: 'In dieser Spielversion gibt es noch keine Schriftstücke. Selma hält die Regale trotzdem staubfrei.' }));
      return;
    }
    if (!this.el.contains(this.split.el)) this.el.replaceChildren(this.split.el);

    if (!this.touched && this.selected === null) {
      // open the first group that has something to read and select its first readable entry
      const first = readableLore(this.groups)[0];
      if (first) this.selected = first.id;
      this.openGroup = this.groupOf(this.selected)?.key ?? this.groups[0]!.key;
    }
    const top = this.split.list.scrollTop;
    this.acc.set(
      this.groups.map((g) => ({ key: g.key, icon: g.icon, title: g.name, count: `${g.found} / ${g.total}`, rows: () => this.rows(g) })),
      this.openGroup,
    );
    this.split.list.scrollTop = top;
    this.renderDetail(false);
  }

  private groupOf(id: string | null): LoreGroupVm | undefined {
    if (!id) return undefined;
    return this.groups.find((g) => g.sections.some((s) => s.entries.some((e) => e.def.id === id)));
  }

  private entry(id: string | null): LoreEntryVm | undefined {
    if (!id) return undefined;
    for (const g of this.groups) for (const s of g.sections) for (const e of s.entries) if (e.def.id === id) return e;
    return undefined;
  }

  private rows(g: LoreGroupVm): Node[] {
    const out: Node[] = [];
    for (const s of g.sections) {
      out.push(h('div.rd-cx-acc__label', s.label));
      for (const e of s.entries) {
        const open = e.state === 'open';
        out.push(
          codexRow({
            id: e.def.id,
            icon: icon(e.state === 'missing' ? 'lock' : s.icon, 24, { dim: !open }),
            title: e.state === 'missing' ? 'Unentdeckt' : e.def.title,
            sub: e.state === 'sealed' ? 'Unter Verschluss' : undefined,
            right: e.def.ngPlus ? badge('NG+', { tone: 'bad' }) : null,
            active: e.def.id === this.selected,
            dim: !open,
            onClick: () => this.select(e.def.id),
          }),
        );
      }
    }
    return out;
  }

  private select(id: string): void {
    if (this.speaking) this.stopVoice();
    this.selected = id;
    this.touched = true;
    markActiveRow(this.split.list, id);
    this.renderDetail(true);
  }

  private renderDetail(scrollTop: boolean): void {
    const e = this.entry(this.selected);
    const keep = scrollTop ? 0 : this.split.detail.scrollTop;
    if (!e) this.split.setDetail(this.intro());
    else if (e.state === 'open') this.split.setDetail(...this.reader(e.def));
    else this.split.setDetail(this.lockedEntry(e));
    this.split.detail.scrollTop = keep;
  }

  private intro(): HTMLElement {
    let found = 0;
    let total = 0;
    for (const g of this.groups) {
      found += g.found;
      total += g.total;
    }
    if (found === 0) {
      return emptyState({
        icon: 'scroll:gold',
        title: 'Noch nichts gefunden',
        text: 'Schrifttafeln, Erinnerungsechos und Story-Räume in den Expeditionen füllen diese Regale. Bringt Selma, was ihr findet – sie ordnet es hier ein.',
      });
    }
    return emptyState({ icon: 'book:gold', title: `${found} von ${total} Schriftstücken`, text: 'Wählt links ein Gebiet und einen Eintrag, um ihn zu lesen. Verschlossene Einträge verraten, wo sie zu finden sind.' });
  }

  private lockedEntry(e: LoreEntryVm): HTMLElement {
    const cat = LORE_CATEGORY_NAMES[e.def.category];
    const sealed = e.state === 'sealed';
    return h(
      'div.rd-cx-locked',
      silhouette(84, sealed ? 'lock' : 'scroll'),
      h('div.rd-h2', sealed ? e.def.title : `Unentdeckt: ${cat.one}`),
      h('div.rd-cx-meta', badge(cat.one), badge(regionName(e.def.region)), e.def.ngPlus ? badge('Ewige Finsternis', { tone: 'bad' }) : null),
      h('p.rd-text-sm.rd-dim', e.hint),
      sealed ? button({ label: 'Zum Ausbau', icon: 'upgrade', onClick: () => this.host.showTab(BUILD_TAB) }) : null,
    );
  }

  private reader(def: LoreDef): Node[] {
    const cat = LORE_CATEGORY_NAMES[def.category];
    const order = readableLore(this.groups);
    const index = order.findIndex((d) => d.id === def.id);
    const prev = index > 0 ? order[index - 1] : undefined;
    const next = index >= 0 && index < order.length - 1 ? order[index + 1] : undefined;
    const actions = h('div.rd-cx-reader__actions');
    if (this.reading) actions.append(iconButton({ icon: 'back', label: 'Zurück zur Liste', sfx: 'ui_back', onClick: () => this.setReading(false) }));
    if (def.voice && this.ctx.audio.has(def.voice)) {
      const on = this.speaking === def.id;
      actions.append(iconButton({ icon: on ? 'pause' : 'volume', label: on ? 'Vorlesen beenden' : 'Vorlesen', onClick: () => this.toggleVoice(def) }));
    }
    if (!this.reading) actions.append(iconButton({ icon: 'book', label: 'Lesemodus', onClick: () => this.setReading(true) }));
    const head = h(
      'header.rd-cx-reader__head',
      h('div.rd-cx-reader__heading', h('h2.rd-cx-reader__title', def.title), h('div.rd-cx-meta', badge(cat.one, { tone: 'gold' }), badge(regionName(def.region)), def.ngPlus ? badge('Ewige Finsternis', { tone: 'bad' }) : null)),
      actions,
    );
    const nav = h(
      'footer.rd-cx-reader__nav',
      prev ? button({ label: 'Zurück', sub: prev.title, variant: 'ghost', size: 'sm', onClick: () => this.goto(prev.id) }) : h('span'),
      next ? button({ label: 'Weiter', sub: next.title, variant: 'ghost', size: 'sm', onClick: () => this.goto(next.id) }) : h('span'),
    );
    return [h('article.rd-cx-reader', { data: { lore: def.id } }, head, h('div.rd-cx-reader__text', ...paragraphs(def.text)), nav)];
  }

  /** Select an entry from the reader navigation (opens its group so the list follows). */
  private goto(id: string): void {
    const g = this.groupOf(id);
    this.selected = id;
    this.touched = true;
    if (this.speaking) this.stopVoice();
    if (g && g.key !== this.openGroup) {
      this.openGroup = g.key;
      this.render();
      this.split.detail.scrollTop = 0;
    } else {
      markActiveRow(this.split.list, id);
      this.renderDetail(true);
    }
    this.split.list.querySelector<HTMLElement>(`[data-row="${id}"]`)?.scrollIntoView?.({ block: 'nearest' });
  }

  private setReading(on: boolean): void {
    if (this.reading === on) return;
    this.reading = on;
    this.el.classList.toggle('rd-cx-tab--reading', on);
    this.host.el.classList.toggle('rd-cx--focus', on);
    this.renderDetail(false);
  }

  private toggleVoice(def: LoreDef): void {
    if (this.speaking === def.id) {
      this.stopVoice();
      this.renderDetail(false);
      return;
    }
    this.speaking = def.id;
    this.renderDetail(false);
    void this.ctx.audio.voice(def.voice, 1).then(() => {
      if (this.speaking !== def.id || this.scope.disposed) return;
      this.speaking = null;
      this.renderDetail(false);
    });
  }

  private stopVoice(): void {
    this.speaking = null;
    this.ctx.audio.stopVoice();
  }

  override onBack(): boolean {
    if (this.reading) {
      this.setReading(false);
      return true;
    }
    return false;
  }
}
