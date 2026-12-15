/** Smith tab "Verzaubern": pick an item, choose one of the enchantments valid for its kind, apply (replaces). */
import { enchantItem, enchantsFor, itemName } from '@/meta';
import { badge, button } from '../../../core/components';
import { h } from '../../../core/dom';
import { runMeta, syncLoadout } from '../shared/actions';
import { ItemPicker } from '../shared/itemPicker';
import { collectItems, type PickerEntry, type PickerFilter } from '../shared/model';
import type { TabHost, TabView } from '../shared/panel';
import { costList, detailPane, emptyState, itemDetailHead, label, note, openItemSheet, optionRow } from '../shared/widgets';
import { currentEnchant, enchantOptions, type EnchantOption } from './model';

const filter: PickerFilter = { source: 'all', kind: 'all', minRarity: 'all' };
let lastUid: string | null = null;

export function enchantTab(host: TabHost): TabView {
  const { ctx, ui } = host;
  const detail = detailPane(host.scope);
  /** Chosen enchantment per item uid. */
  let chosen = '';
  let chosenFor = '';

  const act = async (entry: PickerEntry, opt: EnchantOption): Promise<void> => {
    const old = currentEnchant(entry.item);
    if (old && !(await ctx.confirm({ title: 'Verzauberung ersetzen?', text: `„${old.name}“ auf ${entry.name} geht dabei verloren und wird durch „${opt.def.name}“ ersetzt.`, ok: 'Ersetzen', cancel: 'Abbrechen', danger: true }))) return;
    const res = runMeta(ctx, 'inventory', (p) => enchantItem(p, entry.uid, opt.def.id));
    if (!res.ok) return;
    ctx.toast(`${itemName(entry.item)} trägt jetzt „${opt.def.name}“.`, 'good');
    syncLoadout(ctx);
  };

  const render = (entry: PickerEntry | null): void => {
    lastUid = entry?.uid ?? null;
    const profile = ctx.profile.profile;
    if (!entry) {
      detail.set('none', [emptyState({ icon: 'rune3', title: 'Gegenstand wählen', text: 'Jedes Ausrüstungsstück trägt genau eine Verzauberung. Eine neue ersetzt die alte.' })]);
      return;
    }
    const options = enchantOptions(profile, entry.item);
    if (chosenFor !== entry.uid || !options.some((o) => o.def.id === chosen && !o.current)) {
      chosenFor = entry.uid;
      chosen = options.find((o) => o.available && !o.current && o.affordable)?.def.id ?? options.find((o) => o.available && !o.current)?.def.id ?? '';
    }
    const old = currentEnchant(entry.item);
    const pick = options.find((o) => o.def.id === chosen);
    const body = [
      ...itemDetailHead(ui, profile, entry),
      label('Aktuelle Verzauberung'),
      old ? h('div.cr-current', h('b', old.name), h('span', old.desc)) : h('div.cr-current.cr-current--none', 'Keine – dieser Gegenstand ist noch unverzaubert.'),
      label('Verfügbare Verzauberungen'),
      options.map((o) =>
        optionRow({
          id: o.def.id,
          title: o.def.name,
          desc: o.def.desc,
          cost: o.current || !o.available ? undefined : o.cost,
          tag: o.current ? badge('Aktiv', { tone: 'gold' }) : !o.available ? badge(`Stufe ${o.requiredLevel}`, { tone: 'bad', icon: 'lock' }) : null,
          selected: o.def.id === chosen,
          dim: o.current || !o.available,
          onClick: () => {
            if (o.current) return void ctx.toast('Diese Verzauberung ist bereits aktiv.', 'info');
            if (!o.available) return void ctx.toast(`„${o.def.name}“ beherrscht der Schmied erst ab Ausbaustufe ${o.requiredLevel}.`, 'info');
            chosen = o.def.id;
            render(entry);
          },
        }),
      ),
    ];
    if (pick) {
      body.push(label(`Kosten · ${pick.def.name}`), costList(pick.cost));
      if (old) body.push(note(`Ersetzt „${old.name}“ – die alte Verzauberung geht verloren.`, 'warn'));
    }
    const cta = button({ label: old && pick ? 'Ersetzen' : 'Verzaubern', icon: 'rune3', variant: 'primary', block: true, disabled: !pick || !pick.affordable, onClick: () => pick && void act(entry, pick) });
    cta.dataset.action = 'enchant';
    detail.set(entry.uid, body, [pick && !pick.affordable ? h('div.cr-foot__why', 'Es fehlen Materialien oder Gold.') : null, cta]);
  };

  const picker = new ItemPicker({
    scope: host.scope,
    ui,
    filter,
    entries: () => {
      const p = ctx.profile.profile;
      return collectItems(p, { accept: (it) => !it.artifact && enchantsFor(p, it).length > 0 });
    },
    onSelect: render,
    onInspect: (e) => openItemSheet(ui, ctx.profile.profile, e.item),
    empty: { icon: 'rune3', title: 'Nichts zum Verzaubern', text: 'Ihr besitzt noch keine Ausrüstung, die eine Verzauberung tragen kann.' },
  });
  picker.select(lastUid && picker.entry(lastUid) ? lastUid : (picker.visible[0]?.uid ?? null));

  return {
    el: h('div.cr-split', h('div.cr-col', picker.el), detail.el),
    refresh() {
      picker.refresh();
      render(picker.entry(picker.value));
    },
  };
}
