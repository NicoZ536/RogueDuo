/** Smith tab "Zerlegen": multi-select stash items, preview the exact material yield, salvage in bulk. */
import type { Rarity } from '@/shared/ids';
import { RARITIES } from '@/shared/ids';
import type { Profile } from '@/save/schema';
import { FEATURE, hasFeature, salvageMany } from '@/meta';
import { button } from '../../../core/components';
import { h } from '../../../core/dom';
import { fmtInt } from '../../../core/format';
import { icon } from '../../../core/icon';
import { listAmounts } from '../shared/actions';
import { ItemPicker } from '../shared/itemPicker';
import { collectItems, type PickerFilter } from '../shared/model';
import type { TabHost, TabView } from '../shared/panel';
import { detailPane, emptyState, label, note, openItemSheet } from '../shared/widgets';
import { salvageTotals, selectUpTo } from './model';

const filter: PickerFilter = { source: 'all', kind: 'all', minRarity: 'all' };

const QUICK: { rarity: Rarity; label: string }[] = [
  { rarity: 'common', label: 'Gewöhnliche' },
  { rarity: 'uncommon', label: 'Bis Ungewöhnlich' },
  { rarity: 'rare', label: 'Bis Selten' },
];

export function salvageTab(host: TabHost): TabView {
  const { ctx, ui } = host;
  const detail = detailPane(host.scope);

  const entries = (p: Profile) => collectItems(p, { equipped: false, disabled: (e) => (e.item.locked ? 'gesperrt' : undefined) });

  const act = async (uids: string[]): Promise<void> => {
    const profile = ctx.profile.profile;
    const items = uids.map((u) => profile.inventory.find((it) => it.uid === u)).filter((it): it is NonNullable<typeof it> => !!it);
    if (items.length === 0) return;
    const precious = items.filter((it) => RARITIES.indexOf(it.rarity) >= RARITIES.indexOf('epic')).length;
    const text = (items.length === 1 ? 'Der Gegenstand wird unwiderruflich zu Material.' : `${items.length} Gegenstände werden unwiderruflich zu Material.`) + (precious ? `\nDarunter ${precious === 1 ? 'ein epischer oder besserer Gegenstand' : `${precious} epische oder bessere Gegenstände`}.` : '');
    if (!(await ctx.confirm({ title: 'Zerlegen?', text, ok: 'Zerlegen', cancel: 'Abbrechen', danger: true }))) return;
    const names = salvageTotals(ctx.profile.profile, items);
    const box: { out: ReturnType<typeof salvageMany> | null } = { out: null };
    ctx.profile.update('inventory', (p) => {
      box.out = salvageMany(p, uids);
    });
    const out = box.out;
    if (!out || out.salvaged === 0) {
      ctx.toast('Es konnte nichts zerlegt werden.', 'bad');
      return;
    }
    const got = Object.keys(out.materials).map((id) => ({ name: names.find((n) => n.id === id)?.name ?? id, count: out.materials[id] as number }));
    ctx.toast(`${out.salvaged === 1 ? '1 Gegenstand' : `${out.salvaged} Gegenstände`} zerlegt: ${listAmounts(got)}.`, 'good');
    if (out.skipped.length) ctx.toast(`${out.skipped.length === 1 ? '1 Gegenstand wurde' : `${out.skipped.length} Gegenstände wurden`} übersprungen (gesperrt oder nicht mehr im Lager).`, 'info');
  };

  const render = (uids: string[]): void => {
    const profile = ctx.profile.profile;
    const items = uids.map((u) => profile.inventory.find((it) => it.uid === u)).filter((it): it is NonNullable<typeof it> => !!it);
    const quick = h(
      'div.cr-quick',
      QUICK.map((q) => {
        const b = button({ label: q.label, size: 'sm', variant: 'ghost', onClick: () => picker.setMulti(selectUpTo(picker.visible, q.rarity)) });
        b.dataset.quick = q.rarity;
        return b;
      }),
      items.length ? button({ label: 'Auswahl leeren', size: 'sm', variant: 'ghost', icon: 'close', onClick: () => picker.setMulti([]) }) : null,
    );
    const bonus = hasFeature(profile.campaign, FEATURE.SMITH_SALVAGE_BONUS);
    const body: HTMLElement[] = [h('div.cr-next', h('div.cr-next__eyebrow', 'Zerlegen'), h('div.cr-next__name', items.length === 0 ? 'Nichts ausgewählt' : items.length === 1 ? '1 Gegenstand' : `${items.length} Gegenstände`))];
    if (items.length > 0) {
      // the yield is what the player decides on: show it right under the title, quick selection below
      const totals = salvageTotals(profile, items);
      body.push(
        label('Ihr erhaltet'),
        h(
          'div.cr-cost',
          { data: { yield: '' } },
          totals.map((t) => h('div.cr-cost__row', { data: { cost: t.id } }, icon(t.icon, 26, { frame: 'round' }), h('span.cr-cost__name', t.name), h('span.cr-cost__amount.cr-cost__amount--gain.rd-num', h('b', `+${fmtInt(t.count)}`)))),
        ),
      );
    }
    body.push(label('Schnellauswahl'), quick);
    if (items.length === 0) body.push(emptyState({ icon: 'trash', title: 'Gegenstände antippen', text: 'Wähle links alles aus, was zu Material werden soll. Getragene und gesperrte Gegenstände bleiben unberührt.' }));
    if (bonus) body.push(note('Meisterschmiede: +25 % Material ist bereits eingerechnet.', 'good'));
    const cta = button({ label: items.length ? `Zerlegen (${items.length})` : 'Zerlegen', icon: 'trash', variant: 'danger', block: true, disabled: items.length === 0, onClick: () => void act(uids) });
    cta.dataset.action = 'salvage';
    detail.set('salvage', body, [cta]);
  };

  const picker = new ItemPicker({
    scope: host.scope,
    ui,
    filter,
    multi: true,
    sources: false,
    entries: () => entries(ctx.profile.profile),
    onMulti: render,
    onInspect: (e) => openItemSheet(ui, ctx.profile.profile, e.item),
    onDisabled: () => ctx.toast('Dieser Gegenstand ist gesperrt. Entsperre ihn im Inventar, wenn er zerlegt werden soll.', 'info'),
    empty: { icon: 'backpack', title: 'Das Lager ist leer', text: 'Hier erscheint Beute, die ihr nicht tragt. Getragene Ausrüstung wird nie zerlegt.' },
  });
  render([]);

  return {
    el: h('div.cr-split', h('div.cr-col', picker.el), detail.el),
    refresh() {
      picker.refresh();
      render(picker.multiValue);
    },
  };
}
