/** Trophy hall tab "Trophäen": boss trophies by region plus earned honour trophies; details in a bottom sheet. */
import type { CosmeticDef } from '@/data/types';
import { FEATURE, type AchievementView } from '@/meta';
import { sectionTitle } from '../../../core/components';
import { h } from '../../../core/dom';
import { fmtClock, fmtInt } from '../../../core/format';
import { icon } from '../../../core/icon';
import type { Scope } from '../../../core/lifecycle';
import { BUILD_TAB, TabView, type BuildingPanel } from '../shared/base';
import { featureOpen, featureRequirement } from '../shared/building';
import { ENEMY_CATEGORY_NAMES } from '../shared/names';
import { emptyState, lockedFeature, scrollBox } from '../shared/widgets';
import { bannerArt } from './bannerArt';
import { trophyWall, type TrophyVm, type TrophyWallVm } from './model';

export class WallTab extends TabView {
  private readonly box: HTMLDivElement;
  private wall: TrophyWallVm | null = null;

  constructor(host: BuildingPanel, scope: Scope) {
    super(host, scope);
    this.box = scrollBox(scope, 'rd-cx-page');
  }

  render(): void {
    const profile = this.ctx.profile.profile;
    if (!featureOpen(profile.campaign, FEATURE.TROPHY_HALL)) {
      this.el.replaceChildren(
        lockedFeature({
          title: 'Die Halle liegt in Trümmern',
          text: 'Fenn hat noch keinen Ort, an dem er eure Taten ausstellen kann.',
          requirement: featureRequirement(FEATURE.TROPHY_HALL),
          onUpgrade: () => this.host.showTab(BUILD_TAB),
        }),
      );
      return;
    }
    const wall = trophyWall(profile);
    this.wall = wall;
    if (wall.total === 0 && wall.honors.length === 0) {
      this.el.replaceChildren(emptyState({ icon: 'trophy:gold', title: 'Leere Sockel', text: 'In dieser Spielversion gibt es noch keine Gegner, die eine Trophäe hinterlassen.' }));
      return;
    }
    if (!this.el.contains(this.box)) this.el.replaceChildren(this.box);
    const top = this.box.scrollTop;
    const head = h(
      'div.rd-cx-wallhead',
      icon('trophy:gold', 28),
      h('div', h('div.rd-h2', `${fmtInt(wall.owned)} von ${fmtInt(wall.total)} Trophäen`), h('div.rd-note', wall.owned === 0 ? 'Besiegt Siegelwächter und Bosse – jede erste Niederlage füllt einen Sockel.' : 'Tippt eine Trophäe an, um Schwierigkeit und Bestzeit zu sehen.')),
      wall.ngPlusBeaten !== null ? h('span.rd-cx-wallhead__ng', icon('eclipse:blood', 20), h('span.rd-num', `${wall.ngPlusBeaten} in der Ewigen Finsternis`)) : null,
    );
    const nodes: Node[] = [head];
    if (wall.banners.length > 0) {
      nodes.push(sectionTitle('Banner'));
      nodes.push(h('div.rd-cx-banners', ...wall.banners.map((b) => this.banner(b))));
    }
    for (const g of wall.groups) {
      nodes.push(sectionTitle(`${g.name} · ${g.owned} / ${g.total}`));
      nodes.push(h('div.rd-cx-wall', ...g.items.map((t) => this.plaque(t))));
    }
    if (wall.honors.length > 0) {
      nodes.push(sectionTitle('Ehrenzeichen'));
      nodes.push(h('div.rd-cx-wall', ...wall.honors.map((a) => this.honor(a))));
    }
    this.box.replaceChildren(...nodes);
    this.box.scrollTop = top;
  }

  private plaque(t: TrophyVm): HTMLElement {
    const named = t.owned || t.known;
    const el = h(
      'button.rd-cx-plaque',
      { type: 'button', class: [t.owned ? 'is-owned' : 'is-empty', `rd-cx-plaque--${t.tier}`], data: { trophy: t.def.id } },
      h('span.rd-cx-plaque__icon', icon(t.owned ? (t.tier === 'boss' ? 'crown:gold' : 'seal:gold') : 'question', 30, { dim: !t.owned })),
      h('span.rd-cx-plaque__name', named ? t.def.name : '???'),
      h('span.rd-cx-plaque__sub', t.owned ? (t.difficulty?.name ?? 'Bezwungen') : t.known ? 'Unbesiegt' : ENEMY_CATEGORY_NAMES[t.def.category]),
      t.owned && t.difficulty?.ngPlus ? h('span.rd-cx-plaque__ng', { title: 'In der Ewigen Finsternis bezwungen' }, icon('eclipse:blood', 16)) : null,
    );
    el.addEventListener('click', () => this.showTrophy(t));
    return el;
  }

  private banner(def: CosmeticDef): HTMLElement {
    const el = h('button.rd-cx-hung', { type: 'button', data: { cosmetic: def.id } }, bannerArt(def.value, 96), h('span.rd-cx-hung__name', def.name));
    el.addEventListener('click', () => this.ui.sheet({ title: def.name, sub: 'Banner', icon: 'banner:gold', iconFrame: 'round', body: `${def.desc}\n\nErhalten durch: ${def.unlockDesc}` }));
    return el;
  }

  private showTrophy(t: TrophyVm): void {
    if (!t.owned) {
      this.ui.sheet({
        title: t.known ? t.def.name : 'Leerer Sockel',
        sub: `${ENEMY_CATEGORY_NAMES[t.def.category]} · ${this.regionOf(t)}`,
        icon: 'question',
        iconFrame: 'round',
        body: t.known ? 'Ihr seid diesem Gegner begegnet, aber er steht noch. Besiegt ihn, und Fenn stellt seine Trophäe auf diesen Sockel.' : `Hier ist Platz für die Trophäe eines Gegners aus dem Gebiet „${this.regionOf(t)}“. Noch wisst ihr nicht, wer es ist.`,
      });
      return;
    }
    const stats = [{ label: 'Siege', value: fmtInt(Math.max(1, t.kills)) }];
    if (t.difficulty) stats.push({ label: 'Höchste Schwierigkeit', value: t.difficulty.name });
    stats.push({ label: 'Bestzeit', value: t.fastest !== null ? fmtClock(t.fastest) : 'Noch keine gemessen' });
    this.ui.sheet({ title: t.def.name, sub: `${t.def.title} · ${this.regionOf(t)}`, icon: t.tier === 'boss' ? 'crown:gold' : 'seal:gold', iconFrame: 'round', body: t.def.lore, stats });
  }

  private regionOf(t: TrophyVm): string {
    return this.wall?.groups.find((g) => g.items.some((i) => i.def.id === t.def.id))?.name ?? 'Die Welt';
  }

  private honor(a: AchievementView): HTMLElement {
    const el = h('button.rd-cx-plaque.is-owned.rd-cx-plaque--honor', { type: 'button', data: { honor: a.def.id } }, h('span.rd-cx-plaque__icon', icon(a.def.icon, 30)), h('span.rd-cx-plaque__name', a.def.name), h('span.rd-cx-plaque__sub', 'Ehrenzeichen'));
    el.addEventListener('click', () => this.ui.sheet({ title: a.def.name, sub: 'Ehrenzeichen', icon: a.def.icon, iconFrame: 'round', body: a.def.desc }));
    return el;
  }
}
