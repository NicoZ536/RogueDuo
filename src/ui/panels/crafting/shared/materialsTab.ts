/**
 * Material tab (smith: "Material", alchemist: "Material"): the shared material stock as a grid and the building's
 * conversion recipes ("Verarbeiten" / "Umwandeln").
 */
import { RARITY_NAMES } from '@/shared/ids';
import { hasFeature } from '@/meta';
import { scrollArea } from '../../../core/components';
import { clear, h } from '../../../core/dom';
import { fmtCompact, fmtInt } from '../../../core/format';
import { icon } from '../../../core/icon';
import { featureLock, materialViews, type MaterialView } from './model';
import { UPGRADE_TAB, type TabHost, type TabView } from './panel';
import { recipesTab } from './recipesTab';
import { chipStrip, detailHead, detailPane, emptyState, label, lockedState, para } from './widgets';

export interface MaterialsTabOptions {
  /** Label of the conversion mode and its button ("Verarbeiten", "Umwandeln"). */
  convertLabel: string;
  verb: string;
  /** Feature key that gates the conversion recipes as a whole (alchemist: transmutation). */
  convertFeature?: string;
  convertWhat?: string;
  emptyRecipes: { icon: string; title: string; text: string };
}

type Mode = 'convert' | 'stock';
const lastMode = new Map<string, Mode>();

function stockView(host: TabHost): TabView {
  const grid = h('div.cr-picker__grid', { role: 'listbox', aria: { label: 'Materialien' } });
  const scroll = scrollArea(host.scope, { class: 'cr-picker__scroll' }, grid);
  const detail = detailPane(host.scope);
  const el = h('div.cr-split', h('div.cr-col', scroll), detail.el);
  let selected = '';

  const renderDetail = (v: MaterialView | undefined): void => {
    if (!v) {
      detail.set('none', [emptyState({ icon: 'bag', title: 'Material wählen', text: 'Tippe auf ein Material, um zu sehen, woher es stammt und wofür es gebraucht wird.' })]);
      return;
    }
    detail.set(v.def.id, [
      detailHead({ icon: v.def.icon, rarity: v.def.rarity, title: v.def.name, sub: `${RARITY_NAMES[v.def.rarity]} · Material` }),
      h('div.cr-kvline', h('span', 'Im Besitz'), h('b.rd-num', fmtInt(v.count))),
      para(v.def.desc),
      v.region ? h('div.cr-kvline', h('span', 'Fundort'), h('b', v.region)) : h('div.cr-kvline', h('span', 'Herkunft'), h('b', 'Zerlegen, Beute, Verarbeitung')),
      v.usedBy.length ? [label('Wird hier gebraucht für'), h('div.cr-taglist', v.usedBy.slice(0, 8).map((n) => h('span.cr-unlock', n)), v.usedBy.length > 8 ? h('span.cr-unlock', `+${v.usedBy.length - 8} weitere`) : null)] : null,
    ]);
  };

  const refresh = (): void => {
    const views = materialViews(host.ctx.profile.profile, host.building);
    clear(grid);
    scroll.querySelector('.cr-empty')?.remove();
    if (views.length === 0) {
      scroll.appendChild(emptyState({ icon: 'bag', title: 'Noch keine Materialien', text: 'Zerlegt Ausrüstung beim Schmied oder sammelt Materialien auf Expeditionen – sie landen hier im gemeinsamen Vorrat.' }));
      renderDetail(undefined);
      return;
    }
    if (!views.some((v) => v.def.id === selected)) selected = views[0]!.def.id;
    for (const v of views) {
      const b = h(
        'button.cr-tile',
        { type: 'button', role: 'option', class: [`cr-tile--${v.def.rarity}`, v.def.id === selected && 'is-selected'], aria: { selected: v.def.id === selected, label: `${v.def.name}, ${v.count}` }, data: { uid: v.def.id } },
        icon(v.def.icon, 48, { frame: 'item', rarity: v.def.rarity }),
        h('span.cr-tile__badge', fmtCompact(v.count)),
      );
      b.addEventListener('click', () => {
        selected = v.def.id;
        for (const t of Array.from(grid.children) as HTMLElement[]) {
          t.classList.toggle('is-selected', t.dataset.uid === selected);
          t.setAttribute('aria-selected', String(t.dataset.uid === selected));
        }
        renderDetail(v);
      });
      grid.appendChild(b);
    }
    renderDetail(views.find((v) => v.def.id === selected));
  };
  refresh();
  return { el, refresh };
}

export function materialsTab(host: TabHost, o: MaterialsTabOptions): TabView {
  const key = host.building;
  let mode: Mode = lastMode.get(key) ?? 'convert';
  let scope = host.scope.child();
  let inner: TabView | null = null;
  let innerLocked = false;
  const strip = chipStrip<Mode>({
    label: 'Ansicht',
    items: [
      { id: 'convert', label: o.convertLabel },
      { id: 'stock', label: 'Vorrat' },
    ],
    value: mode,
    onChange: (m) => {
      mode = m;
      lastMode.set(key, m);
      build();
    },
  });
  const body = h('div.cr-stack__body');
  const el = h('div.cr-stack', strip.el, body);

  const convertLocked = (): boolean => !!o.convertFeature && !hasFeature(host.ctx.profile.profile.campaign, o.convertFeature);

  function build(): void {
    scope.dispose();
    scope = host.scope.child();
    clear(body);
    const sub: TabHost = { ...host, scope };
    innerLocked = mode === 'convert' && convertLocked();
    if (innerLocked && o.convertFeature) {
      const lock = featureLock(host.ctx.profile.profile, host.building, o.convertFeature, o.convertWhat ?? o.convertLabel);
      inner = { el: lockedState(lock, 'Der Vorrat ist trotzdem jederzeit einsehbar.', () => host.goTab(UPGRADE_TAB)), refresh: () => undefined };
    } else if (mode === 'convert') {
      inner = recipesTab(sub, { groups: ['material'], verb: o.verb, revealTitle: o.verb, empty: o.emptyRecipes });
    } else {
      inner = stockView(sub);
    }
    body.appendChild(inner.el);
  }
  build();
  return {
    el,
    refresh() {
      if (mode === 'convert' && convertLocked() !== innerLocked) build();
      else inner?.refresh();
    },
  };
}
