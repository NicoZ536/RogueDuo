/** Library tab "Bestiarium": every enemy by region with a 3D portrait, kill counter, weaknesses and attacks. */
import { FEATURE } from '@/meta';
import { badge, sectionTitle } from '../../../core/components';
import { h } from '../../../core/dom';
import { fmtInt } from '../../../core/format';
import { icon } from '../../../core/icon';
import type { Scope } from '../../../core/lifecycle';
import { BUILD_TAB, TabView, type BuildingPanel } from '../shared/base';
import { featureOpen, featureRequirement } from '../shared/building';
import { DAMAGE_TYPE_ICONS, ENEMY_CATEGORY_ICONS, ENEMY_CATEGORY_NAMES, regionName } from '../shared/names';
import { Accordion, codexRow, emptyState, lockedFeature, markActiveRow, paragraphs, portrait, silhouette, splitView, toneChip, type PortraitHandle, type SplitView } from '../shared/widgets';
import { bestiaryGroups, enemyDetail, type BestiaryGroupVm, type EnemyDetailVm, type EnemyRowVm } from './model';

const TIER_ICON = { normal: null, miniboss: 'seal:gold', boss: 'crown:gold' } as const;

export class BestiaryTab extends TabView {
  private readonly split: SplitView;
  private readonly acc: Accordion;
  private groups: BestiaryGroupVm[] = [];
  private selected: string | null = null;
  private openGroup: string | null = null;
  private touched = false;
  private figure: PortraitHandle | null = null;
  private figureId = '';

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
    if (!featureOpen(profile.campaign, FEATURE.LIB_BESTIARY)) {
      this.dropFigure();
      this.el.replaceChildren(
        lockedFeature({
          title: 'Bestiarium noch nicht angelegt',
          text: 'Selma braucht mehr Regale, um Aufzeichnungen über eure Gegner zu führen.',
          requirement: featureRequirement(FEATURE.LIB_BESTIARY),
          onUpgrade: () => this.host.showTab(BUILD_TAB),
        }),
      );
      return;
    }
    this.groups = bestiaryGroups(profile);
    if (this.groups.length === 0) {
      this.dropFigure();
      this.el.replaceChildren(emptyState({ icon: 'skull:gold', title: 'Keine Einträge', text: 'In dieser Spielversion sind noch keine Gegner verzeichnet.' }));
      return;
    }
    if (!this.el.contains(this.split.el)) this.el.replaceChildren(this.split.el);
    if (!this.touched && this.selected === null) {
      const first = this.firstSeen();
      if (first) this.selected = first.def.id;
      this.openGroup = this.groupOf(this.selected)?.key ?? this.groups[0]!.key;
    }
    const top = this.split.list.scrollTop;
    this.acc.set(
      this.groups.map((g) => ({ key: g.key, icon: g.icon, title: g.name, count: `${g.seen} / ${g.total}`, rows: () => g.rows.map((r) => this.row(r)) })),
      this.openGroup,
    );
    this.split.list.scrollTop = top;
    this.renderDetail(false);
  }

  private firstSeen(): EnemyRowVm | undefined {
    for (const g of this.groups) for (const r of g.rows) if (r.seen) return r;
    return undefined;
  }

  private groupOf(id: string | null): BestiaryGroupVm | undefined {
    return id ? this.groups.find((g) => g.rows.some((r) => r.def.id === id)) : undefined;
  }

  private row(r: EnemyRowVm): HTMLElement {
    const tierIcon = TIER_ICON[r.tier];
    return codexRow({
      id: r.def.id,
      // wardens and bosses carry the gold seal / crown instead of the plain category icon
      icon: icon(r.seen ? (tierIcon ?? ENEMY_CATEGORY_ICONS[r.def.category]) : 'question', 24, { dim: !r.seen }),
      title: r.seen ? r.def.name : '???',
      sub: r.seen ? ENEMY_CATEGORY_NAMES[r.def.category] : r.tier === 'normal' ? 'Noch nicht begegnet' : `${ENEMY_CATEGORY_NAMES[r.def.category]} · unbekannt`,
      right: r.seen ? h('span.rd-num', `× ${fmtInt(r.kills)}`) : null,
      active: r.def.id === this.selected,
      dim: !r.seen,
      onClick: () => this.select(r.def.id),
    });
  }

  private select(id: string): void {
    this.selected = id;
    this.touched = true;
    markActiveRow(this.split.list, id);
    this.renderDetail(true);
  }

  private dropFigure(): void {
    this.figure?.dispose();
    this.figure = null;
    this.figureId = '';
  }

  private renderDetail(scrollTop: boolean): void {
    const vm = this.selected ? enemyDetail(this.ctx.profile.profile, this.selected) : null;
    const keep = scrollTop ? 0 : this.split.detail.scrollTop;
    if (!vm) {
      this.dropFigure();
      this.split.setDetail(this.intro());
    } else if (!vm.seen) {
      this.dropFigure();
      this.split.setDetail(this.unknown(vm));
    } else {
      this.split.setDetail(...this.known(vm));
    }
    this.split.detail.scrollTop = keep;
  }

  private intro(): HTMLElement {
    let seen = 0;
    let total = 0;
    for (const g of this.groups) {
      seen += g.seen;
      total += g.total;
    }
    if (seen === 0) return emptyState({ icon: 'skull:gold', title: 'Noch keinem Wesen begegnet', text: 'Jeder Gegner, dem ihr auf einer Expedition begegnet, bekommt hier einen Eintrag – mit Zählung, Angriffen und später auch Schwächen.' });
    return emptyState({ icon: 'skull:gold', title: `${seen} von ${total} Wesen verzeichnet`, text: 'Wählt links ein Gebiet und einen Eintrag. „???“ steht für Wesen, denen ihr noch nicht begegnet seid.' });
  }

  private unknown(vm: EnemyDetailVm): HTMLElement {
    const where = vm.region === 'Überall' ? 'Es kann euch überall begegnen.' : `Es haust im Gebiet „${regionName(vm.def.region)}“.`;
    const what = vm.tier === 'boss' ? 'Der Herr dieses Gebiets wartet noch auf euch.' : vm.tier === 'miniboss' ? 'Ein Siegelwächter, dem ihr noch nicht gegenübergestanden habt.' : 'Diesem Wesen seid ihr noch nicht begegnet.';
    return h('div.rd-cx-locked', silhouette(96), h('div.rd-h2', '???'), h('div.rd-cx-meta', badge(vm.category), badge(vm.region)), h('p.rd-text-sm.rd-dim', `${what} ${where}`));
  }

  private known(vm: EnemyDetailVm): Node[] {
    const def = vm.def;
    // keep the running portrait when only numbers changed
    if (!this.figure || this.figureId !== def.id) {
      this.dropFigure();
      this.figure = portrait(this.ctx, this.scope, 'enemy', def.id, 96, ENEMY_CATEGORY_ICONS[def.category]);
      this.figureId = def.id;
    }
    const out: Node[] = [];
    out.push(
      h(
        'header.rd-cx-beast__head',
        { data: { enemy: def.id } },
        this.figure.el,
        h(
          'div.rd-cx-beast__heading',
          h('h2.rd-cx-reader__title', def.name),
          vm.boss ? h('div.rd-cx-beast__title', vm.boss.title) : null,
          h('div.rd-cx-meta', badge(vm.category, { tone: vm.tier === 'normal' ? undefined : 'gold' }), badge(vm.region)),
          h('div.rd-cx-beast__kills', icon('skull', 18), h('span.rd-num', fmtInt(vm.kills)), h('span.rd-dim', vm.kills === 1 ? 'Sieg' : 'Siege')),
        ),
      ),
    );
    out.push(h('p.rd-text-sm.rd-cx-beast__desc', def.desc));

    out.push(sectionTitle('Schwächen'));
    if (vm.weakness !== null) {
      out.push(h('p.rd-text-sm.rd-cx-beast__weak', icon('target:gold', 18), h('span', vm.weakness || 'Keine besondere Schwäche bekannt.')));
      if (vm.chips.length > 0) out.push(h('div.rd-cx-chips', ...vm.chips.map((c) => toneChip(c.text, c.tone, c.dtype ? DAMAGE_TYPE_ICONS[c.dtype] : undefined))));
    } else {
      out.push(h('p.rd-note.rd-cx-beast__gate', icon('lock', 14), h('span', `Schwächen und Resistenzen stehen hier ab: ${vm.weaknessLocked}.`)));
    }

    out.push(sectionTitle('Angriffe'));
    if (vm.attacks.length === 0) out.push(h('p.rd-note', 'Dieses Wesen greift nicht an.'));
    else {
      out.push(
        h(
          'div.rd-cx-attacks',
          ...vm.attacks.map((a) =>
            h(
              'div.rd-cx-attack',
              icon(DAMAGE_TYPE_ICONS[a.dtype], 28, { frame: 'round' }),
              h('div.rd-cx-attack__text', h('div.rd-cx-attack__name', a.name), h('div.rd-cx-attack__sub', [a.name !== a.pattern ? a.pattern : null, a.dtypeName, a.status ? `verursacht ${a.status}` : null].filter(Boolean).join(' · '))),
              a.restriction ? badge(a.restriction, { tone: 'bad' }) : null,
            ),
          ),
        ),
      );
    }

    if (vm.boss) {
      out.push(sectionTitle('Akte'));
      out.push(h('div.rd-cx-reader__text.rd-cx-reader__text--sm', ...paragraphs(vm.boss.lore)));
      out.push(sectionTitle('Phasen'));
      if (vm.boss.phases) {
        out.push(
          h(
            'div.rd-cx-phases',
            ...vm.boss.phases.map((p, i) =>
              h('div.rd-cx-phase', h('span.rd-cx-level__num.rd-num', String(i + 1)), h('div.rd-cx-attack__text', h('div.rd-cx-attack__name', p.name), h('div.rd-cx-attack__sub', [p.from, ...p.attacks].join(' · ')))),
            ),
          ),
        );
      } else {
        out.push(h('p.rd-note.rd-cx-beast__gate', icon('lock', 14), h('span', `Phasen und Angriffsmuster stehen hier ab: ${vm.boss.phasesLocked}.`)));
      }
    }
    return out;
  }
}
