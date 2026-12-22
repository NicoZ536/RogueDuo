/** Training hall tab "Gegner": summon any enemy from the bestiary, as an elite with chosen affixes (gated by the building level). */
import { DB } from '@/data/registry';
import { badge, button } from '../../../core/components';
import { h } from '../../../core/dom';
import { fmtInt } from '../../../core/format';
import { icon } from '../../../core/icon';
import type { Scope } from '../../../core/lifecycle';
import { BUILD_TAB, TabView, type BuildingPanel } from '../shared/base';
import { ENEMY_CATEGORY_ICONS, ENEMY_CATEGORY_NAMES } from '../shared/names';
import { Accordion, codexRow, emptyState, markActiveRow, portrait, splitView, type PortraitHandle, type SplitView } from '../shared/widgets';
import { affixPicker, type AffixPickerVm } from './affixes';
import { DUMMY_ARG, spawnPicker, trainingAccess, trainingPlace, type SpawnPickerVm, type SpawnRowVm } from './model';

const TIER_ICON = { normal: null, miniboss: 'seal:gold', boss: 'crown:gold' } as const;

export class SpawnTab extends TabView {
  private readonly split: SplitView;
  private readonly acc: Accordion;
  private picker: SpawnPickerVm = { groups: [], unknown: 0, allowed: 0 };
  private selected: string | null = null;
  private openGroup: string | null = null;
  private touched = false;
  private figure: PortraitHandle | null = null;
  private figureId = '';
  private place = trainingPlace(null);
  /** Elite affixes for the next summon; the choice stays while other enemies are looked at. */
  private affixes: string[] = [];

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
    this.place = trainingPlace(this.ctx.game);
    this.picker = spawnPicker(profile);
    if (this.picker.groups.length === 0) {
      this.dropFigure();
      this.el.replaceChildren(
        emptyState({
          icon: 'skull:gold',
          title: 'Noch niemand zum Nachbilden',
          text: 'Reva kann nur Gegner aufstellen, denen ihr schon begegnet seid. Geht auf Expedition – jedes neue Wesen landet hier auf der Liste.',
          action: button({ label: 'Puppe aufstellen', icon: 'target', onClick: () => this.spawn(DUMMY_ARG, 'eine Übungspuppe') }),
        }),
      );
      return;
    }
    if (!this.el.contains(this.split.el)) this.el.replaceChildren(this.split.el);
    if (!this.touched && this.selected === null) {
      const first = this.all().find((r) => r.allowed) ?? this.all()[0]!;
      this.selected = first.def.id;
      this.openGroup = this.picker.groups.find((g) => g.rows.includes(first))?.key ?? null;
    }
    const top = this.split.list.scrollTop;
    this.acc.set(
      this.picker.groups.map((g) => ({ key: g.key, icon: g.icon, title: g.name, count: `${g.allowed} / ${g.rows.length}`, rows: () => g.rows.map((r) => this.row(r)) })),
      this.openGroup,
    );
    if (this.picker.unknown > 0) this.acc.el.append(h('p.rd-note.rd-cx-acc__note', `${fmtInt(this.picker.unknown)} weitere Wesen kennt ihr noch nicht – sie fehlen auf Revas Liste.`));
    this.split.list.scrollTop = top;
    this.renderDetail(false);
  }

  override onRun(): void {
    const place = trainingPlace(this.ctx.game);
    if (place !== this.place) this.render();
  }

  private all(): SpawnRowVm[] {
    return this.picker.groups.flatMap((g) => g.rows);
  }

  private row(r: SpawnRowVm): HTMLElement {
    const tierIcon = TIER_ICON[r.tier];
    return codexRow({
      id: r.def.id,
      icon: icon(tierIcon ?? ENEMY_CATEGORY_ICONS[r.def.category], 24, { dim: !r.allowed }),
      title: r.def.name,
      sub: ENEMY_CATEGORY_NAMES[r.def.category],
      right: r.allowed ? null : icon('lock', 16),
      active: r.def.id === this.selected,
      dim: !r.allowed,
      onClick: () => {
        this.selected = r.def.id;
        this.touched = true;
        markActiveRow(this.split.list, r.def.id);
        this.renderDetail(true);
      },
    });
  }

  private dropFigure(): void {
    this.figure?.dispose();
    this.figure = null;
    this.figureId = '';
  }

  private renderDetail(scrollTop: boolean): void {
    const r = this.all().find((x) => x.def.id === this.selected);
    if (!r) return;
    const keep = scrollTop ? 0 : this.split.detail.scrollTop;
    if (!this.figure || this.figureId !== r.def.id) {
      this.dropFigure();
      this.figure = portrait(this.ctx, this.scope, 'enemy', r.def.id, 96, ENEMY_CATEGORY_ICONS[r.def.category]);
      this.figureId = r.def.id;
    }
    const access = trainingAccess(this.ctx.profile.profile.campaign);
    let action: Node;
    if (!r.allowed) {
      const needsBuilding = r.tier === 'normal' ? !access.enemies : !access.bosses;
      action = h('div.rd-cx-train__blocked', h('p.rd-note.rd-cx-beast__gate', icon('lock', 14), h('span', r.reason ?? '')), needsBuilding ? button({ label: 'Zum Ausbau', icon: 'upgrade', size: 'sm', onClick: () => this.host.showTab(BUILD_TAB) }) : null);
    } else if (this.place !== 'training') {
      action = h('p.rd-note.rd-cx-beast__gate', icon('info', 14), h('span', this.place === 'hub' ? 'Betretet zuerst die Trainingshalle (Reiter „Halle“), dann stellt Reva diesen Gegner auf.' : 'Beschwören könnt ihr nur in der Trainingshalle.'));
    } else {
      const btn = button({ label: this.elite(r) ? 'Elite beschwören' : 'Beschwören', icon: 'summon', variant: 'primary', block: true, onClick: () => this.spawn(r.def.id, r.def.name, r) });
      btn.dataset.action = 'summon';
      action = h('div.rd-cx-train__summon', btn);
    }
    this.split.setDetail(
      h(
        'header.rd-cx-beast__head',
        { data: { enemy: r.def.id } },
        this.figure.el,
        h(
          'div.rd-cx-beast__heading',
          h('h2.rd-cx-reader__title', r.def.name),
          h('div.rd-cx-meta', badge(ENEMY_CATEGORY_NAMES[r.def.category], { tone: r.tier === 'normal' ? undefined : 'gold' })),
          h('div.rd-cx-beast__kills', icon('skull', 18), h('span.rd-num', fmtInt(r.kills)), h('span.rd-dim', r.kills === 1 ? 'Sieg' : 'Siege')),
        ),
      ),
      h('p.rd-text-sm.rd-cx-beast__desc', r.def.desc),
      h('p.rd-note', 'Der Gegner erscheint fünf Schritte vor euch, auf eurer Stufe. Mit ausgeschalteter Gegner-KI bleibt er stehen. Siege in der Halle sind Übung und zählen nicht für Aufträge und Erfolge.'),
      r.allowed && r.tier === 'normal' && this.place === 'training' ? this.affixBox() : null,
      action,
    );
    this.split.detail.scrollTop = keep;
  }

  /** Affixes only go on regular enemies, as in the expeditions. */
  private elite(r: SpawnRowVm): boolean {
    return r.tier === 'normal' && this.affixes.length > 0 && trainingAccess(this.ctx.profile.profile.campaign).elites;
  }

  private affixBox(): HTMLElement {
    const vm: AffixPickerVm = affixPicker(this.ctx.profile.profile, this.affixes);
    if (!vm.open) return h('p.rd-note.rd-cx-beast__gate', icon('lock', 14), h('span', `Elitegegner mit wählbaren Affixen gibt es erst hier: ${vm.requirement}.`));
    const list = h('div.rd-cx-affix__list');
    for (const o of vm.options) {
      const chip = h('button.rd-cx-affix__opt', { type: 'button', class: [o.picked && 'is-on', o.blocked !== null && 'is-blocked'], style: { '--rd-accent': o.def.color }, data: { affix: o.def.id }, aria: { pressed: o.picked } }, o.def.name);
      chip.addEventListener('click', () => {
        if (o.blocked !== null) return void this.ctx.toast(o.blocked, 'info');
        this.affixes = o.picked ? this.affixes.filter((id) => id !== o.def.id) : [...this.affixes, o.def.id];
        this.renderDetail(false);
      });
      list.append(chip);
    }
    const on = vm.options.filter((o) => o.picked);
    return h(
      'div.rd-cx-affix',
      h('div.rd-eyebrow', `Elite-Affixe · ${on.length} / ${vm.max}`),
      list,
      ...on.map((o) => h('p.rd-cx-affix__desc', h('b', `${o.def.name}: `), o.def.desc)),
    );
  }

  private spawn(arg: string, name: string, row?: SpawnRowVm): void {
    const game = this.ctx.game;
    if (!game || trainingPlace(game) !== 'training') {
      this.ctx.toast('Beschwören könnt ihr nur in der Trainingshalle.', 'bad');
      return;
    }
    if (row && this.elite(row)) {
      game.command({ c: 'training', action: 'spawn', arg, affixes: this.affixes.slice() });
      const names = this.affixes.map((id) => DB.eliteAffixes.find(id)?.name ?? id).join(', ');
      this.ctx.toast(`Reva stellt „${name}“ als Elitegegner vor euch auf: ${names}.`, 'info');
      return;
    }
    game.command({ c: 'training', action: 'spawn', arg });
    this.ctx.toast(`Reva stellt ${arg === DUMMY_ARG ? name : `„${name}“`} vor euch auf.`, 'info');
  }
}
