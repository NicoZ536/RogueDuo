/**
 * The four selection steps of the portal flow (Gebiet, Expedition, Schwierigkeit, Modifikatoren).
 * Each renderer fills a list column and a detail side column; tapping a row selects it and updates the side.
 */
import { DB } from '@/data/registry';
import { FEATURE, featureLevel } from '@/meta';
import type { CampaignState } from '@/save/schema';
import type { RegionId } from '@/shared/ids';
import { badge, button, pips, scrollArea } from '../../../core/components';
import { clear, h } from '../../../core/dom';
import { fmtInt, fmtNum, fmtPercent, fmtSignedPercent } from '../../../core/format';
import { dragScroll } from '../../../core/gestures';
import { icon } from '../../../core/icon';
import type { Scope } from '../../../core/lifecycle';
import { emptyState, regionAccent, roman, statTile } from '../shared';
import {
  difficultyOptions,
  expeditionOptions,
  lootFactor,
  modifierOptions,
  modifierSlots,
  regionCards,
  rewardPreview,
  sanitizeModifiers,
  toggleModifier,
  type DifficultyOption,
  type ExpeditionOption,
  type PortalSelection,
  type RegionCard,
} from './model';

/** What the step renderers need from the panel. */
export interface StepHost {
  readonly campaign: CampaignState;
  readonly sel: PortalSelection;
  /** Scope of the current render (disposed on the next one). */
  readonly scope: Scope;
  readonly list: HTMLElement;
  readonly side: HTMLElement;
  toast(text: string, style?: 'info' | 'good' | 'bad'): void;
  /** Advance to the next step (validates the current one). */
  next(): void;
  /** Show the building upgrade view. */
  openUpgrade(): void;
}

export const mul = (v: number): string => `×${fmtNum(v, 2)}`;

function nextButton(host: StepHost, label = 'Weiter'): HTMLButtonElement {
  const b = button({ label, variant: 'primary', block: true, onClick: () => host.next() });
  b.dataset.role = 'next';
  return b;
}

function lockNote(text: string): HTMLElement {
  return h('div.rdx-locknote', icon('lock', 18), h('span', text));
}

function setActive(container: HTMLElement, id: string): void {
  for (const el of Array.from(container.querySelectorAll<HTMLElement>('[data-id]'))) {
    const on = el.dataset.id === id;
    el.classList.toggle('is-active', on);
    el.setAttribute('aria-pressed', String(on));
  }
}

// ── Gebiet ───────────────────────────────────────────────────────────────────

function regionSide(host: StepHost, card: RegionCard): void {
  const side = host.side;
  clear(side);
  const def = card.def;
  side.style.setProperty('--rdx-accent', regionAccent(def));
  const materials = def.materials.map((id) => DB.materials.find(id)).filter((m) => !!m);
  side.append(
    h('div.rd-eyebrow', `Kapitel ${roman(def.order)} · ${def.subtitle}`),
    h('div.rd-h2.rdx-side__title', def.name),
    scrollArea(
      host.scope,
      { class: 'rd-grow rdx-side__scroll' },
      h('p.rd-text-sm', def.desc),
      h('div.rdx-kvs', h('div.rd-kv', h('span', 'Empfohlene Stufe'), h('span', `${fmtInt(def.levels[0])}–${fmtInt(def.levels[1])}`)), h('div.rd-kv', h('span', 'Story-Etappen'), h('span', `${fmtInt(card.done)} von ${fmtInt(card.total)}`))),
      materials.length ? h('div.rdx-chiprow', ...materials.map((m) => h('span.rd-chip', icon(m!.icon, 20), m!.name))) : null,
    ),
    card.unlocked ? nextButton(host) : lockNote(card.lockedReason ?? 'Noch versiegelt.'),
  );
}

export function renderRegionStep(host: StepHost): void {
  const cards = regionCards(host.campaign);
  if (cards.length === 0) {
    host.list.appendChild(emptyState({ icon: 'portal:gold', title: 'Das Portal schweigt', text: 'Diese Spielversion enthält noch keine Gebiete. Sobald Gebiete verfügbar sind, wählt ihr hier euer Ziel.' }));
    host.side.hidden = true;
    return;
  }
  const row = h('div.rd-scroll.rd-scroll--x.rdx-regions', { role: 'listbox', aria: { label: 'Gebiete' } });
  host.scope.add(dragScroll(row, { axis: 'x' }));
  const select = (card: RegionCard, scroll: boolean): void => {
    if (host.sel.regionId !== card.def.id) {
      host.sel.regionId = card.def.id;
      host.sel.expeditionId = null;
      host.sel.modifiers = sanitizeModifiers(host.campaign, DB.difficulties.find(host.sel.difficultyId), card.def.id, host.sel.modifiers);
    }
    setActive(row, card.def.id);
    regionSide(host, card);
    if (scroll) row.querySelector<HTMLElement>(`[data-id="${card.def.id}"]`)?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  };
  for (const card of cards) {
    const def = card.def;
    const el = h(
      'button.rdx-region',
      { type: 'button', class: [`is-${card.seal}`], style: { '--rdx-accent': regionAccent(def), '--rdx-ground': def.color }, data: { id: def.id }, aria: { label: `${def.name}, ${card.sealText}` } },
      h('span.rdx-region__chapter', `Kapitel ${roman(def.order)}`),
      h('span.rdx-region__disc', icon(card.unlocked ? def.icon : 'lock', 30)),
      h('span.rdx-region__name', def.name),
      h('span.rdx-region__sub', def.subtitle),
      h('span.rdx-region__lvl.rd-num', `Stufe ${fmtInt(def.levels[0])}–${fmtInt(def.levels[1])}`),
      h('span.rdx-region__seal', card.unlocked ? pips(card.done, card.total, `${card.done} von ${card.total} Etappen`) : null, h('span', card.sealText)),
    );
    el.addEventListener('click', () => select(card, false));
    row.appendChild(el);
  }
  host.list.appendChild(row);
  const current = cards.find((c) => c.def.id === host.sel.regionId) ?? cards.find((c) => c.unlocked) ?? cards[0]!;
  select(current, true);
}

// ── Expedition ───────────────────────────────────────────────────────────────

function expeditionSide(host: StepHost, opt: ExpeditionOption): void {
  const side = host.side;
  clear(side);
  const kvs = h('div.rdx-kvs');
  const lvl = opt.enemyLevel === opt.enemyLevelMax ? fmtInt(opt.enemyLevel) : `${fmtInt(opt.enemyLevel)}–${fmtInt(opt.enemyLevelMax)}`;
  kvs.appendChild(h('div.rd-kv', h('span', 'Gegnerstufe'), h('span', lvl)));
  // `layers` counts the layers between start and finale
  if (opt.layers) kvs.appendChild(h('div.rd-kv', h('span', 'Räume bis zum Ziel'), h('span', fmtInt(opt.layers + 2))));
  if (opt.finaleKind) kvs.appendChild(h('div.rd-kv', h('span', opt.finaleKind === 'boss' ? 'Finale: Boss' : 'Finale: Siegelwächter'), h('span', opt.finale ?? 'Unbekannt')));
  if (opt.questName) kvs.appendChild(h('div.rd-kv', h('span', 'Hauptquest'), h('span', `„${opt.questName}“`)));
  side.append(
    h('div.rd-eyebrow', opt.free ? opt.kind : `Etappe ${roman(opt.index)} · ${opt.kind}`),
    h('div.rd-h2.rdx-side__title', opt.name),
    scrollArea(host.scope, { class: 'rd-grow rdx-side__scroll' }, h('p.rd-text-sm', opt.desc), kvs),
    opt.available ? nextButton(host) : lockNote(opt.lockedReason ?? 'Noch nicht verfügbar.'),
  );
  // a locked free expedition that only needs the portal upgrade offers the way there
  if (!opt.available && opt.free && featureLevel(host.campaign, FEATURE.PORTAL_FREE, 0) === 0 && !opt.lockedReason?.startsWith('Schließt')) {
    side.appendChild(button({ label: 'Zum Portal-Ausbau', icon: 'upgrade', block: true, onClick: () => host.openUpgrade() }));
  }
}

export function renderExpeditionStep(host: StepHost): void {
  const regionId = host.sel.regionId as RegionId;
  const region = DB.regions.find(regionId);
  const opts = region ? expeditionOptions(host.campaign, regionId) : [];
  if (!region || opts.length === 0) {
    host.list.appendChild(emptyState({ icon: 'map:gold', title: 'Keine Expeditionen', text: 'Für dieses Gebiet sind noch keine Expeditionen bekannt.' }));
    host.side.hidden = true;
    return;
  }
  host.side.style.setProperty('--rdx-accent', regionAccent(region));
  const list = h('div.rd-list', { role: 'listbox', aria: { label: 'Expeditionen' } });
  const select = (opt: ExpeditionOption): void => {
    host.sel.expeditionId = opt.id;
    setActive(list, opt.id);
    expeditionSide(host, opt);
  };
  for (const opt of opts) {
    const state = opt.done ? badge('Abgeschlossen', { tone: 'good', icon: 'check' }) : !opt.available ? icon('lock', 20) : opt.free ? badge('Frei', { tone: 'soul' }) : badge('Offen', { tone: 'gold' });
    const lvl = opt.enemyLevel === opt.enemyLevelMax ? `Gegnerstufe ${fmtInt(opt.enemyLevel)}` : `Gegnerstufe ${fmtInt(opt.enemyLevel)}–${fmtInt(opt.enemyLevelMax)}`;
    const el = h(
      'button.rd-listrow.rdx-exp',
      { type: 'button', class: [!opt.available && 'is-locked', opt.done && 'is-done'], data: { id: opt.id } },
      h('span.rdx-numeral', opt.free ? icon('dice', 18) : roman(opt.index)),
      h('div.rd-listrow__text', h('div.rd-listrow__title', opt.name), h('div.rd-listrow__sub', `${opt.kind} · ${lvl}${opt.layers ? ` · ${fmtInt(opt.layers)} Ebenen` : ''}`)),
      h('div.rd-listrow__right', state),
    );
    el.addEventListener('click', () => select(opt));
    list.appendChild(el);
  }
  host.list.appendChild(scrollArea(host.scope, { class: 'rd-grow' }, list));
  select(opts.find((o) => o.id === host.sel.expeditionId) ?? opts.find((o) => o.available && !o.done && !o.free) ?? opts.find((o) => o.available) ?? opts[0]!);
}

// ── Schwierigkeit ────────────────────────────────────────────────────────────

function difficultySide(host: StepHost, opt: DifficultyOption): void {
  const side = host.side;
  clear(side);
  const d = opt.def;
  const reward = rewardPreview(d, []);
  side.style.setProperty('--rdx-accent', d.color);
  const portalSlots = Math.max(0, featureLevel(host.campaign, FEATURE.PORTAL_MODIFIERS, 0));
  const kv = (label: string, value: string): HTMLElement => h('div.rd-kv', h('span', label), h('span', value));
  side.append(
    h('div.rd-eyebrow', `Schwierigkeit ${roman(d.order + 1)}`),
    h('div.rd-h2.rdx-side__title', { style: { color: d.color } }, d.name),
    scrollArea(
      host.scope,
      { class: 'rd-grow rdx-side__scroll' },
      h('p.rd-text-sm', d.desc),
      h('div.rd-eyebrow.rdx-gap-top', 'Gegner'),
      h(
        'div.rdx-kvs',
        kv('Leben', mul(d.enemyHp)),
        kv('Schaden', mul(d.enemyDmg)),
        d.enemyLevelBonus ? kv('Stufe', `+${fmtInt(d.enemyLevelBonus)}`) : null,
        kv('Elite-Chance', fmtPercent(d.eliteChance)),
        kv('Elite-Affixe', d.eliteAffixes[0] === d.eliteAffixes[1] ? fmtInt(d.eliteAffixes[0]) : `${fmtInt(d.eliteAffixes[0])}–${fmtInt(d.eliteAffixes[1])}`),
      ),
      h('div.rd-eyebrow.rdx-gap-top', 'Belohnungen'),
      h('div.rdx-kvs', kv('Beutequalität', mul(lootFactor(d))), kv('Erfahrung', mul(reward.xp)), kv('Gold', mul(reward.gold))),
      h('div.rd-eyebrow.rdx-gap-top', 'Modifikatoren'),
      h('div.rdx-kvs', kv('Freiwillige Plätze', portalSlots > 0 ? `${fmtInt(d.modifierSlots)} + ${fmtInt(portalSlots)} (Portal)` : fmtInt(d.modifierSlots)), kv('Zufällige Pflicht-Modifikatoren', fmtInt(d.forcedModifiers))),
    ),
    opt.unlocked ? nextButton(host) : lockNote(opt.lockedReason ?? 'Noch nicht freigeschaltet.'),
  );
}

export function renderDifficultyStep(host: StepHost): void {
  const opts = difficultyOptions(host.campaign);
  if (opts.length === 0) {
    host.list.appendChild(emptyState({ icon: 'skull:gold', title: 'Keine Schwierigkeitsgrade', text: 'Diese Spielversion enthält noch keine Schwierigkeitsgrade. Ohne sie kann das Portal keine Expedition öffnen.' }));
    host.side.hidden = true;
    return;
  }
  const list = h('div.rd-list', { role: 'listbox', aria: { label: 'Schwierigkeitsgrade' } });
  const select = (opt: DifficultyOption): void => {
    if (host.sel.difficultyId !== opt.def.id) {
      host.sel.difficultyId = opt.def.id;
      host.sel.modifiers = sanitizeModifiers(host.campaign, opt.def, host.sel.regionId, host.sel.modifiers);
    }
    setActive(list, opt.def.id);
    difficultySide(host, opt);
  };
  for (const opt of opts) {
    const d = opt.def;
    const el = h(
      'button.rd-listrow.rdx-diff',
      { type: 'button', class: !opt.unlocked ? 'is-locked' : undefined, style: { '--rdx-accent': d.color }, data: { id: d.id } },
      h('span.rdx-numeral', roman(d.order + 1)),
      h('div.rd-listrow__text', h('div.rd-listrow__title.rdx-diff__name', d.name), h('div.rd-listrow__sub', `Gegner: ${mul(d.enemyHp)} Leben · ${mul(d.enemyDmg)} Schaden`)),
      h('div.rd-listrow__right', opt.unlocked ? badge(`Beute ${mul(lootFactor(d))}`, { tone: 'gold' }) : icon('lock', 20)),
    );
    el.addEventListener('click', () => select(opt));
    list.appendChild(el);
  }
  host.list.appendChild(scrollArea(host.scope, { class: 'rd-grow' }, list));
  select(opts.find((o) => o.def.id === host.sel.difficultyId) ?? opts.find((o) => o.unlocked) ?? opts[0]!);
}

// ── Modifikatoren ────────────────────────────────────────────────────────────

export function renderModifierStep(host: StepHost): void {
  const diff = DB.difficulties.find(host.sel.difficultyId);
  const slots = modifierSlots(host.campaign, diff);
  const list = h('div.rd-list', { role: 'group', aria: { label: 'Expeditions-Modifikatoren' } });
  let focusId: string | null = host.sel.modifiers[host.sel.modifiers.length - 1] ?? null;

  const paintSide = (): void => {
    const side = host.side;
    clear(side);
    const preview = rewardPreview(diff, host.sel.modifiers);
    const focus = DB.modifiers.find(focusId);
    const chosen = host.sel.modifiers.length;
    side.append(
      h('div.rd-eyebrow', 'Risiko & Belohnung'),
      h('div.rdx-slots', h('span.rd-text-sm', `Plätze ${fmtInt(chosen)} / ${fmtInt(slots)}`), slots > 0 ? pips(chosen, slots, `${chosen} von ${slots} Plätzen belegt`) : null),
      h('div.rdx-tiles', statTile('Belohnung', mul(preview.rewardMul), 'gold'), statTile('Beute', mul(preview.loot)), statTile('EP', mul(preview.xp)), statTile('Gold', mul(preview.gold))),
      scrollArea(
        host.scope,
        { class: 'rd-grow rdx-side__scroll' },
        focus ? h('div.rdx-focus', h('div.rdx-focus__name', focus.name, ' ', h('span.rd-gold', fmtSignedPercent(focus.risk))), h('p.rd-text-sm.rd-dim', focus.desc)) : h('p.rd-text-sm.rd-dim', 'Jeder Modifikator erhöht das Risiko – und mit ihm Beutequalität, Gold und Erfahrung.'),
        diff && diff.forcedModifiers > 0
          ? h('p.rd-note.rdx-forced', icon('warning', 16), `Auf „${diff.name}“ kommen ${fmtInt(diff.forcedModifiers)} zufällige Pflicht-Modifikator${diff.forcedModifiers === 1 ? '' : 'en'} hinzu. Sie zählen zusätzlich zur Belohnung.`)
          : null,
      ),
      nextButton(host, chosen > 0 ? 'Weiter' : 'Ohne Modifikator weiter'),
    );
  };

  const paintList = (): void => {
    clear(list);
    for (const opt of modifierOptions(host.campaign, diff, host.sel.regionId, host.sel.modifiers)) {
      const m = opt.def;
      const el = h(
        'button.rd-listrow.rdx-mod',
        { type: 'button', role: 'switch', class: [opt.selected && 'is-active', !opt.selected && !opt.selectable && 'is-blocked'], aria: { checked: opt.selected }, data: { id: m.id } },
        icon(m.icon, 36, { frame: 'round', dim: !opt.selected && !opt.selectable }),
        h('div.rd-listrow__text', h('div.rd-listrow__title', m.name), h('div.rd-listrow__sub.rdx-clamp2', m.desc)),
        h('div.rd-listrow__right', badge(fmtSignedPercent(m.risk), { tone: 'gold' }), h('i.rd-pip', { class: opt.selected ? 'is-on' : undefined })),
      );
      el.addEventListener('click', () => {
        focusId = m.id;
        const res = toggleModifier(host.campaign, diff, host.sel.regionId, host.sel.modifiers, m.id);
        if (res.ok) host.sel.modifiers = res.selected;
        else host.toast(res.error, 'info');
        const top = scroll.scrollTop;
        paintList();
        scroll.scrollTop = top;
        paintSide();
      });
      list.appendChild(el);
    }
  };

  const scroll = scrollArea(host.scope, { class: 'rd-grow' }, list);
  if (DB.modifiers.size === 0) {
    host.list.appendChild(emptyState({ icon: 'dice:gold', title: 'Keine Modifikatoren bekannt', text: 'Für das Portal sind noch keine Expeditions-Modifikatoren verzeichnet. Ihr könnt ohne Zusatzrisiko aufbrechen.' }));
  } else if (slots === 0) {
    host.list.appendChild(
      emptyState({
        icon: 'lock:gold',
        title: 'Keine freien Plätze',
        text: `Auf „${diff?.name ?? 'dieser Schwierigkeit'}“ gibt es keine freiwilligen Modifikator-Plätze. Höhere Schwierigkeitsgrade und der Ausbau des Portals schalten Plätze frei.`,
        action: { label: 'Zum Portal-Ausbau', run: () => host.openUpgrade() },
      }),
    );
  } else {
    paintList();
    host.list.appendChild(scroll);
  }
  paintSide();
}
