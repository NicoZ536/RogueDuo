/** Smith tab "Waffenmods": weapons only; slots depend on the smith level; apply or remove (mod is destroyed). */
import { DB } from '@/data/registry';
import type { WeaponModDef } from '@/data/types';
import { FEATURE, applyWeaponMod, itemName, removeWeaponMod } from '@/meta';
import { badge, button, pips } from '../../../core/components';
import { h } from '../../../core/dom';
import { fmtInt } from '../../../core/format';
import { runMeta, syncLoadout } from '../shared/actions';
import { ItemPicker } from '../shared/itemPicker';
import { collectItems, featureUnlockLevel, type PickerEntry, type PickerFilter } from '../shared/model';
import type { TabHost, TabView } from '../shared/panel';
import { costList, detailPane, emptyState, itemDetailHead, label, note, openItemSheet, optionRow } from '../shared/widgets';
import { isWeapon, modModel, type ModOption } from './model';

const filter: PickerFilter = { source: 'all', kind: 'all', minRarity: 'all' };
let lastUid: string | null = null;
/** Most mod slots a weapon can ever have (second slot = ladder key 'smith.weaponmods.2'). */
const MAX_SLOTS = 2;

export function modsTab(host: TabHost): TabView {
  const { ctx, ui } = host;
  const detail = detailPane(host.scope);
  let chosen = '';
  let chosenFor = '';

  const apply = (entry: PickerEntry, opt: ModOption): void => {
    const res = runMeta(ctx, 'inventory', (p) => applyWeaponMod(p, entry.uid, opt.def.id));
    if (!res.ok) return;
    ctx.toast(`„${opt.def.name}“ an ${itemName(entry.item)} angebracht.`, 'good');
    syncLoadout(ctx);
  };

  const remove = async (entry: PickerEntry, mod: WeaponModDef, gold: number): Promise<void> => {
    if (!(await ctx.confirm({ title: 'Waffenmod entfernen?', text: `„${mod.name}“ wird beim Ausbau zerstört. Das Entfernen kostet ${fmtInt(gold)} Gold.`, ok: 'Entfernen', cancel: 'Behalten', danger: true }))) return;
    const res = runMeta(ctx, 'inventory', (p) => removeWeaponMod(p, entry.uid, mod.id));
    if (!res.ok) return;
    ctx.toast(`„${mod.name}“ wurde entfernt.`, 'info');
    syncLoadout(ctx);
  };

  const render = (entry: PickerEntry | null): void => {
    lastUid = entry?.uid ?? null;
    const profile = ctx.profile.profile;
    if (!entry) {
      detail.set('none', [emptyState({ icon: 'gear', title: 'Waffe wählen', text: 'Waffenmods verändern, wie eine Waffe trifft. Tippe links auf eine Waffe.' })]);
      return;
    }
    const m = modModel(profile, entry.item);
    if (chosenFor !== entry.uid || !m.options.some((o) => o.def.id === chosen && !o.applied)) {
      chosenFor = entry.uid;
      chosen = m.free > 0 ? (m.options.find((o) => o.available && !o.applied && o.affordable)?.def.id ?? m.options.find((o) => o.available && !o.applied)?.def.id ?? '') : '';
    }
    const pick = m.options.find((o) => o.def.id === chosen);
    const second = featureUnlockLevel('smith', `${FEATURE.SMITH_WEAPONMODS}.2`);
    const body = [
      ...itemDetailHead(ui, profile, entry),
      h('div.cr-slots', h('span', 'Mod-Plätze'), pips(m.applied.length, MAX_SLOTS, `${m.applied.length} von ${m.slots} Plätzen belegt`), h('b.rd-num', `${m.applied.length} / ${m.slots}`)),
      m.slots < MAX_SLOTS && second ? note(`Ein zweiter Platz kommt mit Ausbaustufe ${second.level} („${second.name}“).`, 'info', 'lock') : null,
      label('Angebracht'),
      m.applied.length
        ? m.applied.map((mod) => {
            const rm = button({ label: `Entfernen · ${fmtInt(m.removeGold)} Gold`, size: 'sm', variant: 'danger', icon: 'trash', disabled: !m.canPayRemoval, onClick: () => void remove(entry, mod, m.removeGold) });
            rm.dataset.action = 'remove-mod';
            return h('div.cr-applied', h('div.cr-applied__text', h('b', mod.name), h('span', mod.desc)), rm);
          })
        : h('div.cr-current.cr-current--none', 'Noch kein Mod an dieser Waffe.'),
      label('Passende Mods'),
      m.options.length
        ? m.options
            .filter((o) => !o.applied)
            .map((o) =>
              optionRow({
                id: o.def.id,
                title: o.def.name,
                desc: o.def.desc,
                cost: o.available ? o.cost : undefined,
                tag: !o.available ? badge(`Stufe ${o.requiredLevel}`, { tone: 'bad', icon: 'lock' }) : null,
                selected: o.def.id === chosen,
                dim: !o.available,
                onClick: () => {
                  if (!o.available) return void ctx.toast(`„${o.def.name}“ fertigt der Schmied erst ab Ausbaustufe ${o.requiredLevel}.`, 'info');
                  chosen = o.def.id;
                  render(entry);
                },
              }),
            )
        : note('Für diese Waffenart gibt es keine Mods.', 'warn'),
    ];
    if (pick) body.push(label(`Kosten · ${pick.def.name}`), costList(pick.cost));
    const full = m.free <= 0;
    const cta = button({ label: 'Anbringen', icon: 'gear', variant: 'primary', block: true, disabled: !pick || full || !pick.affordable, onClick: () => pick && apply(entry, pick) });
    cta.dataset.action = 'apply-mod';
    const why = full ? (m.slots === 1 ? 'Der Mod-Platz ist belegt. Entferne zuerst den vorhandenen Mod.' : 'Alle Mod-Plätze sind belegt.') : pick && !pick.affordable ? 'Es fehlen Materialien oder Gold.' : '';
    detail.set(entry.uid, body, [why ? h('div.cr-foot__why', why) : null, cta]);
  };

  const picker = new ItemPicker({
    scope: host.scope,
    ui,
    filter,
    entries: () => collectItems(ctx.profile.profile, { accept: isWeapon }),
    onSelect: render,
    onInspect: (e) => openItemSheet(ui, ctx.profile.profile, e.item),
    empty: { icon: 'sword', title: 'Keine Waffe vorhanden', text: `${DB.npcs.find(DB.hubBuildings.get('smith').npc)?.name ?? 'Der Schmied'} braucht eine Waffe, an der er arbeiten kann.` },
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
