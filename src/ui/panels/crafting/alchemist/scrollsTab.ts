/**
 * Alchemist tab "Schriftrollen": write scrolls and use the ones that work right here (experience scrolls directly,
 * the reforging scroll on an item chosen in a sub view). Scrolls that belong to another panel link to it.
 */
import { RARITY_NAMES } from '@/shared/ids';
import type { ConsumableDef } from '@/data/types';
import { useScroll } from '@/meta';
import { button, scrollArea } from '../../../core/components';
import { clear, h } from '../../../core/dom';
import { fmtInt } from '../../../core/format';
import { hasPanel } from '../../../core/registry';
import { newRng, runMeta, syncLoadout } from '../shared/actions';
import { ItemPicker } from '../shared/itemPicker';
import { collectItems, type PickerEntry } from '../shared/model';
import type { TabHost, TabView } from '../shared/panel';
import { detailHead, detailPane, emptyState, itemDetailHead, itemLines, label, note, openItemSheet, para, row } from '../shared/widgets';
import { scrollViews, type ScrollView } from './model';
import { brewSection } from './tabs';

let lastScroll = '';

export function scrollsTab(host: TabHost): TabView {
  const { ctx, ui } = host;
  const el = h('div.cr-stack');
  /** Scroll whose item target is being chosen (null = list view). */
  let targeting: ConsumableDef | null = null;
  let view: TabView | null = null;
  let scope = host.scope.child();

  const use = (def: ConsumableDef, uid?: string): boolean => {
    const res = runMeta(ctx, uid ? 'inventory' : 'character', (p) => useScroll(p, def.id, uid ? { uid } : {}, newRng()));
    if (!res.ok) return false;
    ctx.toast(`${def.name}: ${res.message}`, 'good');
    syncLoadout(ctx);
    return true;
  };

  function listView(): TabView {
    const list = scrollArea(scope, { class: 'cr-list' });
    const detail = detailPane(scope);
    let selected = lastScroll;

    const renderDetail = (v: ScrollView | undefined): void => {
      if (!v) return detail.set('none', [emptyState({ icon: 'scroll', title: 'Schriftrolle wählen', text: 'Tippe links auf eine Schriftrolle.' })]);
      const brew = brewSection(host, v.recipe, 'Schreiben');
      let useBtn: HTMLButtonElement | null = null;
      let hint: HTMLElement | null = null;
      if (v.use.mode === 'direct') {
        useBtn = button({ label: 'Benutzen', icon: 'scroll', block: true, disabled: v.owned < 1, onClick: () => void use(v.def) });
      } else if (v.use.mode === 'item') {
        useBtn = button({ label: 'Gegenstand wählen', icon: 'scroll', block: true, disabled: v.owned < 1, onClick: () => show(v.def) });
        hint = note('Du wählst im nächsten Schritt den Gegenstand, dessen Werte neu ausgewürfelt werden.', 'info');
      } else {
        hint = note(v.use.hint, 'info');
        const target = v.use.panel;
        if (target && hasPanel(target)) useBtn = button({ label: v.use.panelLabel ?? 'Öffnen', block: true, onClick: () => void ui.openPanel(target, target === 'artifact' ? { tab: 'identifizieren' } : undefined) });
      }
      if (useBtn) useBtn.dataset.action = 'use-scroll';
      detail.set(
        v.def.id,
        [
          detailHead({ icon: v.def.icon, rarity: v.def.rarity, title: v.def.name, sub: `${RARITY_NAMES[v.def.rarity]} · Schriftrolle` }),
          para(v.def.desc),
          h('div.cr-kvline', h('span', 'Vorrat'), h('b.rd-num', fmtInt(v.owned))),
          hint,
          brew.body,
        ],
        [brew.why, h('div.cr-foot__row', brew.button, useBtn)],
      );
    };

    const refresh = (): void => {
      const views = scrollViews(ctx.profile.profile);
      if (!views.some((v) => v.def.id === selected)) selected = views[0]?.def.id ?? '';
      const top = list.scrollTop;
      clear(list);
      if (views.length === 0) list.appendChild(emptyState({ icon: 'scroll', title: 'Keine Schriftrollen bekannt', text: 'Die Alchemistin kennt noch keine Schriftrollen.' }));
      for (const v of views) {
        list.appendChild(
          row({
            id: v.def.id,
            icon: v.def.icon,
            rarity: v.def.rarity,
            title: v.def.name,
            sub: v.def.desc,
            right: h('span.cr-owned.rd-num', `×${fmtInt(v.owned)}`),
            active: v.def.id === selected,
            dim: v.owned === 0 && !!v.recipe && v.recipe.lockLevel > 0,
            onClick: () => {
              selected = lastScroll = v.def.id;
              for (const r of Array.from(list.querySelectorAll<HTMLElement>('.cr-row'))) r.classList.toggle('is-active', r.dataset.row === selected);
              renderDetail(v);
            },
          }),
        );
      }
      list.scrollTop = top;
      renderDetail(views.find((v) => v.def.id === selected));
    };
    refresh();
    return { el: h('div.cr-split', h('div.cr-col', list), detail.el), refresh };
  }

  function targetView(def: ConsumableDef): TabView {
    const detail = detailPane(scope);
    const render = (entry: PickerEntry | null): void => {
      const profile = ctx.profile.profile;
      const owned = profile.consumables[def.id] ?? 0;
      if (!entry) return detail.set('none', [emptyState({ icon: 'scroll', title: 'Gegenstand wählen', text: 'Nur Gegenstände mit Affixen lassen sich neu auswürfeln.' })]);
      const cta = button({ label: 'Neu auswürfeln', icon: 'dice', variant: 'primary', block: true, disabled: owned < 1, onClick: () => void use(def, entry.uid) });
      cta.dataset.action = 'use-scroll-item';
      detail.set(entry.uid, [...itemDetailHead(ui, profile, entry), label('Aktuelle Werte'), itemLines(profile, entry.item), note('Die Affixe bleiben, nur ihre Werte werden neu gewürfelt – besser oder schlechter.', 'warn')], [h('div.cr-foot__why', `${def.name}: ${fmtInt(owned)} im Vorrat`), cta]);
    };
    const picker = new ItemPicker({
      scope,
      ui,
      entries: () => collectItems(ctx.profile.profile, { accept: (it) => !it.artifact && it.affixes.length > 0 }),
      onSelect: render,
      onInspect: (e) => openItemSheet(ui, ctx.profile.profile, e.item),
      empty: { icon: 'scroll', title: 'Kein passender Gegenstand', text: 'Ihr besitzt keine Ausrüstung mit Affixen.' },
    });
    picker.select(picker.visible[0]?.uid ?? null);
    const back = button({ label: 'Zurück zu den Schriftrollen', icon: 'back', size: 'sm', variant: 'ghost', sfx: 'ui_back', onClick: () => show(null) });
    return {
      el: h('div.cr-stack', h('div.cr-subhead', back, h('span.cr-subhead__title', def.name)), h('div.cr-stack__body', h('div.cr-split', h('div.cr-col', picker.el), detail.el))),
      refresh() {
        picker.refresh();
        render(picker.entry(picker.value));
      },
    };
  }

  function show(def: ConsumableDef | null): void {
    targeting = def;
    scope.dispose();
    scope = host.scope.child();
    clear(el);
    view = def ? targetView(def) : listView();
    el.appendChild(view.el);
  }
  show(null);

  return {
    el,
    refresh: () => view?.refresh(),
    onBack() {
      if (!targeting) return false;
      show(null);
      return true;
    },
  };
}
