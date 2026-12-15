/** HARNESS ONLY — component gallery (`?screen=kit`): every kit component in one place for visual review. */
import { badge, button, card, chip, divider, field, iconButton, kv, listRow, panelFrame, pips, progressBar, scrollArea, sectionTitle, segmented, signalBars, slider, spinner, tabs, textInput, toggle, topBar } from '../core/components';
import { h } from '../core/dom';
import { emblemEl } from '../core/emblem';
import { fmtPercent } from '../core/format';
import { icon } from '../core/icon';
import { Screen } from '../core/view';
import { RARITIES, RARITY_NAMES } from '@/shared/ids';

export class KitScreen extends Screen {
  mount(): void {
    const { ctx, ui } = this;
    const note = h('span.rd-note', 'Tippe etwas an.');
    const say = (t: string) => () => (note.textContent = t);
    const bar = progressBar({ value: 0.62 });
    const soul = progressBar({ value: 0.4, variant: 'soul', thick: true });

    const left = scrollArea(
      this.scope,
      { class: 'rd-grow' },
      sectionTitle('Buttons'),
      h(
        'div.rd-row.rd-wrap',
        button({ label: 'Primär', variant: 'primary', onClick: say('Primär') }),
        button({ label: 'Sekundär', icon: 'gear', onClick: say('Sekundär') }),
        button({ label: 'Gefahr', variant: 'danger', icon: 'trash', onClick: say('Gefahr') }),
        button({ label: 'Ghost', variant: 'ghost', onClick: say('Ghost') }),
        button({ label: 'Gesperrt', disabled: true }),
        iconButton({ icon: 'backpack', label: 'Inventar', onClick: say('Icon-Button') }),
        iconButton({ icon: 'close', label: 'Schließen', variant: 'danger', onClick: say('Icon-Button') }),
      ),
      sectionTitle('Tabs & Segmente'),
      tabs({ items: [{ id: 'a', label: 'Waffen', icon: 'sword' }, { id: 'b', label: 'Rüstung', icon: 'armor' }, { id: 'c', label: 'Artefakte', icon: 'relic' }], value: 'a', onChange: (id) => (note.textContent = `Tab ${id}`) }).el,
      field({ label: 'Segmentiert' }, segmented({ options: [{ value: 1, label: 'Eins' }, { value: 2, label: 'Zwei' }, { value: 3, label: 'Drei' }], value: 2, onChange: (v) => (note.textContent = `Segment ${v}`) }).el),
      field({ label: 'Regler', hint: 'Mit Wertanzeige' }, slider({ label: 'Regler', min: 0, max: 1, step: 0.01, value: 0.62, format: fmtPercent, onInput: (v) => bar.set(v) }).el),
      field({ label: 'Schalter' }, toggle({ label: 'Schalter', value: true, onChange: (v) => (note.textContent = v ? 'An' : 'Aus') }).el),
      field({ label: 'Texteingabe', stack: true }, textInput({ label: 'Texteingabe', value: '', placeholder: 'Name der Seelengebundenen', onCommit: (v) => (note.textContent = v) })),
      sectionTitle('Seltenheiten'),
      h('div.rd-row.rd-wrap', ...RARITIES.map((r) => badge(RARITY_NAMES[r], { rarity: r }))),
      h('div.rd-row.rd-wrap', ...RARITIES.map((r) => icon('gem:' + r, 48, { frame: 'item', rarity: r }))),
    );

    const right = scrollArea(
      this.scope,
      { class: 'rd-grow' },
      panelFrame(
        { title: 'Panel mit Ornamenten', ornate: true },
        h('div.rd-row.rd-gap-3', emblemEl({ size: 56, animated: true }), h('div.rd-grow', h('div.rd-h2', 'Die verfinsterte Welt'), h('p.rd-text-sm.rd-dim', 'Bronze-Haarlinien, Eckornamente, Koronagold für Auswahl.'))),
        divider(),
        kv('Seelenrang', '7'),
        kv('Gold', '4.820'),
        h('div.rd-row', h('span.rd-note', 'Fortschritt'), h('div.rd-grow', bar.el)),
        h('div.rd-row', h('span.rd-note', 'Seelenenergie'), h('div.rd-grow', soul.el)),
        h('div.rd-row', spinner(), signalBars(3).el, pips(2, 3), badge('Host', { tone: 'gold', icon: 'crown' }), badge('Koop', { tone: 'soul' }), chip('Großschwert', 'greatsword')),
      ),
      sectionTitle('Listen & Karten'),
      h(
        'div.rd-list',
        listRow({ icon: 'flame:fire', title: 'Feuerball', sub: 'Tippen öffnet den Tooltip', right: '6 s', onClick: () => ui.sheet({ title: 'Feuerball', sub: 'Fähigkeit', icon: 'fireball:fire', body: 'Schleudert einen Feuerball, der beim Einschlag explodiert.', stats: [{ label: 'Abklingzeit', value: '6 s' }, { label: 'Kosten', value: '20 Mana' }] }) }),
        listRow({ icon: 'gem:legendary', title: 'Listenzeile (aktiv)', sub: 'Auswahlzustand', active: true, onClick: say('Zeile') }),
      ),
      h(
        'div.rd-row',
        card({ accent: '#ff7a3c', onClick: () => ctx.toast('Beute: Flammenherz', 'loot') }, h('div.rd-h2', 'Karte'), h('div.rd-note', 'Toast „loot"')),
        card({ accent: '#6fe3e1', onClick: () => void ctx.confirm({ title: 'Bestätigen?', text: 'Modale Rückfrage mit zwei Aktionen.', danger: true }) }, h('div.rd-h2', 'Karte'), h('div.rd-note', 'Bestätigung')),
      ),
    );

    this.el.append(topBar({ title: 'Komponenten', onBack: () => this.onBack(), right: note }), h('div.rd-screen__body', left, right));
  }
}
