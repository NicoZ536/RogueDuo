/** Smith tab "Aufwerten": pick an item (stash or worn) and raise its upgrade level by one. */
import { DB } from '@/data/registry';
import { FEATURE, itemName, upgradeItem } from '@/meta';
import { button } from '../../../core/components';
import { h } from '../../../core/dom';
import { runMeta, syncLoadout } from '../shared/actions';
import { ItemPicker } from '../shared/itemPicker';
import { collectItems, npcName, type PickerEntry, type PickerFilter } from '../shared/model';
import type { TabHost, TabView } from '../shared/panel';
import { costList, deltaList, detailPane, emptyState, itemDetailHead, label, note, openItemSheet } from '../shared/widgets';
import { upgradePreview } from './model';

const filter: PickerFilter = { source: 'all', kind: 'all', minRarity: 'all' };
let lastUid: string | null = null;

/** Smith level that raises the upgrade cap above `cap` (null = none). */
function nextCapLevel(cap: number): { level: number; cap: number } | null {
  const prefix = FEATURE.SMITH_UPGRADE + '.';
  for (const l of DB.hubBuildings.get('smith').levels) {
    for (const key of l.unlocks) {
      const n = key.startsWith(prefix) ? Number(key.slice(prefix.length)) : NaN;
      if (Number.isFinite(n) && n > cap) return { level: l.level, cap: n };
    }
  }
  return null;
}

export function upgradeTab(host: TabHost): TabView {
  const { ctx, ui } = host;
  const detail = detailPane(host.scope);
  const smith = npcName(host.building);

  const act = (uid: string): void => {
    const res = runMeta(ctx, 'inventory', (p) => upgradeItem(p, uid));
    if (!res.ok) return;
    const entry = picker.entry(uid);
    ctx.toast(`${entry ? itemName(entry.item) : 'Gegenstand'} ist jetzt +${res.level}.`, 'good');
    syncLoadout(ctx);
  };

  const render = (entry: PickerEntry | null): void => {
    lastUid = entry?.uid ?? null;
    const profile = ctx.profile.profile;
    const pv = entry ? upgradePreview(profile, entry.uid) : null;
    if (!entry || !pv) {
      detail.set('none', [emptyState({ icon: 'anvil', title: 'Gegenstand wählen', text: 'Tippe links auf ein Ausrüstungsstück. Jede Aufwertung verstärkt seine Grundwerte um 8 %.' })]);
      return;
    }
    const body = [
      ...itemDetailHead(ui, profile, entry),
      h('div.cr-step', h('span.cr-step__from', `+${pv.level}`), h('span.cr-step__arrow', { aria: { hidden: true } }, '→'), h('span.cr-step__to', pv.limit === 'max' ? 'Maximum' : `+${pv.level + 1}`), h('span.cr-step__cap', `Schmiede: bis +${pv.cap}`)),
    ];
    if (pv.limit === 'max') {
      detail.set(entry.uid, [...body, note('Dieser Gegenstand ist vollständig aufgewertet.', 'good')]);
      return;
    }
    body.push(label('Grundwerte'), pv.lines.length ? deltaList(pv.lines) : note('Dieser Gegenstand hat keine Grundwerte, die wachsen könnten.', 'warn'));
    if (pv.sheet.length) body.push(label('Dein Charakter danach'), deltaList(pv.sheet));
    body.push(label('Kosten'), costList(pv.cost));
    if (pv.limit === 'cap') {
      const next = nextCapLevel(pv.cap);
      body.push(note(next ? `${smith} schafft derzeit höchstens +${pv.cap}. Ab Ausbaustufe ${next.level} geht es bis +${next.cap}.` : `${smith} schafft derzeit höchstens +${pv.cap}.`, 'bad'));
    }
    const cta = button({ label: `Aufwerten auf +${pv.level + 1}`, icon: 'upgrade', variant: 'primary', block: true, disabled: !pv.can, onClick: () => act(entry.uid) });
    cta.dataset.action = 'upgrade-item';
    detail.set(entry.uid, body, [!pv.can && pv.limit === 'none' && pv.blocked ? h('div.cr-foot__why', pv.blocked) : null, cta]);
  };

  const picker = new ItemPicker({
    scope: host.scope,
    ui,
    filter,
    entries: () => collectItems(ctx.profile.profile, { accept: (it) => !it.artifact }),
    onSelect: render,
    onInspect: (e) => openItemSheet(ui, ctx.profile.profile, e.item),
    empty: { icon: 'anvil', title: 'Nichts zum Aufwerten', text: `Ihr besitzt noch keine Ausrüstung. Geht auf Expedition – ${smith} wartet.` },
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
