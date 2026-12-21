/** Artifact master tabs: "Identifizieren", "Verbessern", "Resonanzen". */
import { DB } from '@/data/registry';
import type { ArtifactDef } from '@/data/types';
import { identifyArtifact, itemName, upgradeArtifact } from '@/meta';
import { badge, button, scrollArea } from '../../../core/components';
import { clear, h } from '../../../core/dom';
import { fmtInt } from '../../../core/format';
import { icon } from '../../../core/icon';
import { hasPanel } from '../../../core/registry';
import { runMeta, syncLoadout } from '../shared/actions';
import { ItemPicker } from '../shared/itemPicker';
import { collectItems, npcName, type PickerEntry, type PickerFilter } from '../shared/model';
import type { TabHost, TabView } from '../shared/panel';
import { costList, deltaList, detailHead, detailPane, emptyState, itemDetailHead, label, note, openItemSheet, para, revealItem, row } from '../shared/widgets';
import { identifyModel, improveModel, isKnownArtifact, isUnidentified, resonanceViews, type ResonanceView } from './model';

// ── Identifizieren ───────────────────────────────────────────────────────────

export function identifyTab(host: TabHost): TabView {
  const { ctx, ui } = host;
  const detail = detailPane(host.scope);
  const master = npcName(host.building);

  const act = (entry: PickerEntry, useScroll: boolean): void => {
    const res = runMeta(ctx, 'inventory', (p) => identifyArtifact(p, entry.uid, { useScroll }));
    if (!res.ok) return;
    ctx.toast(`Identifiziert: ${res.artifact.name}`, 'loot');
    revealItem(ui, ctx.profile.profile, entry.item, { title: 'Artefakt erkannt', stored: 'inventory' });
    syncLoadout(ctx);
  };

  const render = (entry: PickerEntry | null): void => {
    const profile = ctx.profile.profile;
    if (!entry) {
      detail.set('none', [emptyState({ icon: 'question', title: 'Artefakt wählen', text: `Unbekannte Artefakte geben ihre Kraft erst preis, wenn ${master} sie gedeutet hat – oder eine Schriftrolle der Identifikation.` })]);
      return;
    }
    const m = identifyModel(profile, entry.item);
    const pay = button({ label: 'Identifizieren', icon: 'eye', variant: 'primary', block: true, disabled: !m.offered || !m.canPay, onClick: () => act(entry, false) });
    pay.dataset.action = 'identify';
    const scroll = button({ label: `Schriftrolle (${fmtInt(m.scrolls)})`, icon: 'scroll', block: true, disabled: m.scrolls < 1, onClick: () => act(entry, true) });
    scroll.dataset.action = 'identify-scroll';
    detail.set(
      entry.uid,
      [
        ...itemDetailHead(ui, profile, entry),
        para(`Was in diesem Artefakt steckt, weiß noch niemand. ${master} sieht es sich gegen Gold an; eine ${m.scrollName} erledigt dasselbe ohne Kosten.`),
        label(`Deutung durch ${master}`),
        costList(m.cost),
        !m.offered ? note('Die Artefaktkammer muss zuerst errichtet werden – bis dahin hilft nur eine Schriftrolle.', 'bad') : null,
        h('div.cr-kvline', h('span', m.scrollName), h('b.rd-num', `${fmtInt(m.scrolls)} im Vorrat`)),
      ],
      [h('div.cr-foot__row', pay, scroll)],
    );
  };

  const picker = new ItemPicker({
    scope: host.scope,
    ui,
    sources: false,
    entries: () => collectItems(ctx.profile.profile, { accept: isUnidentified, equipped: false }),
    onSelect: render,
    empty: { icon: 'eye', title: 'Alles gedeutet', text: 'Ihr besitzt keine unbekannten Artefakte. Neue Funde von Expeditionen landen hier, bis sie identifiziert sind.' },
  });
  picker.select(picker.visible[0]?.uid ?? null);
  render(picker.entry(picker.value));

  return {
    el: h('div.cr-split', h('div.cr-col', picker.el), detail.el),
    refresh() {
      picker.refresh();
      if (!picker.value) picker.select(picker.visible[0]?.uid ?? null, false);
      render(picker.entry(picker.value));
    },
  };
}

// ── Verbessern ───────────────────────────────────────────────────────────────

const improveFilter: PickerFilter = { source: 'all', kind: 'all', minRarity: 'all' };
let lastImprove: string | null = null;

export function improveTab(host: TabHost): TabView {
  const { ctx, ui } = host;
  const detail = detailPane(host.scope);
  const master = npcName(host.building);

  const act = (entry: PickerEntry): void => {
    const res = runMeta(ctx, 'inventory', (p) => upgradeArtifact(p, entry.uid));
    if (!res.ok) return;
    ctx.toast(`${itemName(entry.item)} ist jetzt Stufe ${res.level}.`, 'good');
    syncLoadout(ctx);
  };

  const render = (entry: PickerEntry | null): void => {
    lastImprove = entry?.uid ?? null;
    const profile = ctx.profile.profile;
    const m = entry ? improveModel(profile, entry.uid) : null;
    if (!entry || !m) {
      detail.set('none', [emptyState({ icon: 'relic', title: 'Artefakt wählen', text: 'Identifizierte Artefakte lassen sich Stufe um Stufe verstärken.' })]);
      return;
    }
    const body = [
      ...itemDetailHead(ui, profile, entry),
      para(m.def.desc),
      h('div.cr-step', h('span.cr-step__from', `Stufe ${m.level}`), h('span.cr-step__arrow', { aria: { hidden: true } }, '→'), h('span.cr-step__to', m.limit === 'max' ? 'Maximum' : `Stufe ${m.level + 1}`), h('span.cr-step__cap', `Kammer: bis ${Math.min(m.cap, m.max)} · Artefakt: bis ${m.max}`)),
    ];
    if (m.limit === 'max') {
      detail.set(entry.uid, [...body, note('Dieses Artefakt hat seine höchste Stufe erreicht.', 'good')]);
      return;
    }
    body.push(label('Pro Stufe'), m.lines.length ? deltaList(m.lines) : note('Dieses Artefakt gewinnt durch Stufen keine zusätzlichen Zahlenwerte.', 'warn'));
    body.push(label('Kosten'), costList(m.cost));
    if (m.limit === 'cap') body.push(note(`${master} kann derzeit nur bis Stufe ${m.cap} verstärken. Baut die Kammer weiter aus.`, 'bad'));
    if (m.limit === 'closed') body.push(note('Zum Verstärken wird die Artefaktkammer benötigt.', 'bad'));
    const cta = button({ label: `Verstärken auf Stufe ${m.level + 1}`, icon: 'upgrade', variant: 'primary', block: true, disabled: m.limit !== 'none' || !m.affordable, onClick: () => act(entry) });
    cta.dataset.action = 'upgrade-artifact';
    detail.set(entry.uid, body, [m.limit === 'none' && !m.affordable ? h('div.cr-foot__why', 'Es fehlen Materialien, Gold oder Seelenscherben.') : null, cta]);
  };

  const picker = new ItemPicker({
    scope: host.scope,
    ui,
    filter: improveFilter,
    entries: () => collectItems(ctx.profile.profile, { accept: isKnownArtifact }),
    onSelect: render,
    onInspect: (e) => openItemSheet(ui, ctx.profile.profile, e.item),
    empty: { icon: 'relic', title: 'Keine Artefakte', text: 'Ihr besitzt noch kein identifiziertes Artefakt. Bosse, Schatzräume und das Fügen bringen welche.' },
  });
  picker.select(lastImprove && picker.entry(lastImprove) ? lastImprove : (picker.visible[0]?.uid ?? null));
  render(picker.entry(picker.value));

  return {
    el: h('div.cr-split', h('div.cr-col', picker.el), detail.el),
    refresh() {
      picker.refresh();
      render(picker.entry(picker.value));
    },
  };
}

// ── Resonanzen ───────────────────────────────────────────────────────────────

const STATE_BADGE: Record<ResonanceView['state'], () => HTMLElement> = {
  active: () => badge('Aktiv', { tone: 'soul', icon: 'link' }),
  ready: () => badge('Bereit', { tone: 'gold' }),
  hint: () => badge('Hinweis', {}),
};

function artifactChip(def: ArtifactDef, missing: boolean): HTMLElement {
  return h('div.cr-pairitem', { class: missing ? 'is-missing' : undefined }, icon(def.icon, 44, { frame: 'item', rarity: def.rarity, dim: missing }), h('span', { class: missing ? undefined : `rd-rarity-${def.rarity}` }, def.name), missing ? h('small', 'fehlt euch noch') : null);
}

export function resonanceTab(host: TabHost): TabView {
  const { ctx, ui } = host;
  const list = scrollArea(host.scope, { class: 'cr-list' });
  const detail = detailPane(host.scope);
  let selected = '';

  const renderDetail = (v: ResonanceView | undefined): void => {
    if (!v) {
      detail.set('none', [emptyState({ icon: 'link', title: 'Resonanz wählen', text: 'Manche Artefakte antworten aufeinander, wenn dieselbe Heldin oder derselbe Held beide trägt.' })]);
      return;
    }
    const profile = ctx.profile.profile;
    const cls = profile.activeClass ? DB.classes.find(profile.activeClass)?.name : undefined;
    const body = [
      h('div.cr-next', h('div.cr-next__eyebrow', 'Resonanz'), h('div.cr-next__name', v.title)),
      h('div.cr-pair', artifactChip(v.a, v.missing?.id === v.a.id), h('span.cr-pair__plus', { aria: { hidden: true } }, icon('link', 18)), artifactChip(v.b, v.missing?.id === v.b.id)),
      label('Wirkung'),
      para(v.effect),
    ];
    let cta: HTMLButtonElement | null = null;
    if (v.state === 'active') body.push(note(`Beide Artefakte werden ${cls ? `von ${cls} ` : ''}getragen – die Resonanz wirkt.`, 'good', 'link'));
    else if (v.state === 'ready') {
      body.push(note('Ihr besitzt beide Hälften. Rüstet beide Artefakte am selben Charakter aus, um die Resonanz zu wecken.', 'info'));
      if (hasPanel('inventory')) cta = button({ label: 'Zum Inventar', icon: 'backpack', block: true, onClick: () => void ui.openPanel('inventory') });
    } else if (v.missing) {
      const craftable = DB.recipes.all().some((r) => r.output.t === 'artifact' && r.output.id === v.missing?.id);
      body.push(note(v.missingRegion ? `„${v.missing.name}“ wurde bisher nur im Gebiet „${v.missingRegion}“ gesehen.` : `„${v.missing.name}“ kann überall auftauchen, wo Artefakte zu finden sind.`, 'info', 'compass'));
      if (craftable) {
        body.push(note(`${npcName(host.building)} kennt einen Weg, es selbst zu fügen.`, 'good'));
        cta = button({ label: 'Zum Fügen', icon: 'relic', block: true, onClick: () => host.goTab('fuegen') });
      }
    }
    detail.set(v.key, body, cta ? [cta] : undefined);
  };

  const refresh = (): void => {
    const views = resonanceViews(ctx.profile.profile);
    const top = list.scrollTop;
    clear(list);
    if (views.length === 0) {
      list.appendChild(emptyState({ icon: 'link', title: 'Noch keine Resonanzen', text: 'Keines eurer identifizierten Artefakte hat ein Gegenstück. Sammelt weiter – manche Paare finden erst spät zueinander.' }));
      selected = '';
      renderDetail(undefined);
      return;
    }
    if (!views.some((v) => v.key === selected)) selected = views[0]!.key;
    for (const v of views) {
      list.appendChild(
        row({
          id: v.key,
          icon: 'link:soul',
          frame: 'round',
          title: v.title,
          sub: `${v.a.name} + ${v.b.name}`,
          right: STATE_BADGE[v.state](),
          active: v.key === selected,
          dim: v.state === 'hint',
          onClick: () => {
            selected = v.key;
            for (const r of Array.from(list.querySelectorAll<HTMLElement>('.cr-row'))) r.classList.toggle('is-active', r.dataset.row === selected);
            renderDetail(v);
          },
        }),
      );
    }
    list.scrollTop = top;
    renderDetail(views.find((v) => v.key === selected));
  };
  refresh();
  return { el: h('div.cr-split', h('div.cr-col', list), detail.el), refresh };
}
