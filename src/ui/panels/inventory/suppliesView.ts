/**
 * Supplies tab: expedition preparation (equipped potion, queued elixirs), consumables and materials with
 * counts. Tapping a tile opens the kit's bottom sheet with the description and the available action.
 */
import { DB } from '@/data/registry';
import type { ConsumableDef, MaterialDef } from '@/data/types';
import { RARITY_NAMES } from '@/shared/ids';
import { scrollArea, sectionTitle } from '../../core/components';
import { clear, h } from '../../core/dom';
import { fmtInt, fmtSeconds } from '../../core/format';
import { icon } from '../../core/icon';
import type { Scope } from '../../core/lifecycle';
import type { ModalAction, UiRoot } from '../../core/types';
import type { InventoryActions } from './actions';
import { CONSUMABLE_KIND_NAMES, elixirHint, type ConsumableVm, type SuppliesVm } from './model';
import { emptyState } from './parts';

export class SuppliesView {
  readonly el: HTMLElement;
  private readonly content = h('div.rd-inv-sup');

  constructor(
    scope: Scope,
    private readonly ui: () => UiRoot,
    private readonly actions: InventoryActions,
  ) {
    this.el = scrollArea(scope, { class: 'rd-inv__scroll' }, this.content);
  }

  render(vm: SuppliesVm): void {
    const el = this.content;
    clear(el);
    const blocked = this.actions.blocked();
    const hasCharacter = vm.potion !== null;

    // expedition preparation
    el.appendChild(sectionTitle('Für die nächste Expedition'));
    const prep = h('div.rd-inv-prep');
    const potion = vm.potions.find((p) => p.active);
    if (potion) prep.appendChild(this.tile(potion, vm, blocked, 'Trank · ausgerüstet'));
    else prep.appendChild(h('div.rd-inv-prep__free', icon('potion', 24), h('span', hasCharacter ? 'Kein Trank gewählt' : 'Ohne Charakter kein Trank')));
    for (let i = 0; i < vm.elixirSlots; i++) {
      const id = vm.queued[i];
      const queued = id ? vm.elixirs.find((e) => e.def.id === id) : undefined;
      if (queued) prep.appendChild(this.tile(queued, vm, blocked, 'Elixier · vorbereitet'));
      else prep.appendChild(h('div.rd-inv-prep__free', icon('elixir', 24), h('span', `Elixierplatz ${i + 1} frei`)));
    }
    el.appendChild(prep);
    if (vm.elixirSlots === 0) el.appendChild(h('p.rd-inv-sup__hint', elixirHint()));

    this.section(el, 'Tränke', vm.potions, vm, blocked);
    this.section(el, vm.elixirSlots > 0 ? `Elixiere · ${vm.queued.length} / ${vm.elixirSlots} vorbereitet` : 'Elixiere', vm.elixirs, vm, blocked);
    this.section(el, 'Schriftrollen', vm.scrolls, vm, blocked);

    el.appendChild(sectionTitle('Materialien'));
    if (vm.materials.length === 0) {
      el.appendChild(emptyState('ore', 'Noch keine Materialien', 'Zerlege überzählige Ausrüstung oder sammle Rohstoffe auf Expeditionen – die Schmiede macht daraus Neues.'));
    } else {
      const grid = h('div.rd-inv-sup__grid');
      for (const m of vm.materials) grid.appendChild(this.materialTile(m.def, m.count));
      el.appendChild(grid);
    }
  }

  private section(el: HTMLElement, title: string, list: ConsumableVm[], vm: SuppliesVm, blocked: string | null): void {
    if (list.length === 0) return;
    el.appendChild(sectionTitle(title));
    const grid = h('div.rd-inv-sup__grid');
    for (const c of list) grid.appendChild(this.tile(c, vm, blocked));
    el.appendChild(grid);
  }

  private tile(c: ConsumableVm, vm: SuppliesVm, blocked: string | null, subOverride?: string): HTMLElement {
    const def = c.def;
    const sub = subOverride ?? (c.active ? (def.kind === 'potion' ? 'Ausgerüstet' : '1 vorbereitet') : RARITY_NAMES[def.rarity]);
    const prepared = !!subOverride && def.kind === 'elixir';
    return h(
      'button.rd-inv-tile',
      { type: 'button', class: c.active ? 'is-active' : undefined, data: { consumable: def.id }, onclick: () => this.openConsumable(c, vm, blocked) },
      icon(def.icon, 40, { frame: 'item', rarity: def.rarity }),
      h('span.rd-inv-tile__text', h('span.rd-inv-tile__name', def.name), h('span.rd-inv-tile__sub', sub)),
      // a queued elixir already left the stock: the preparation row shows that it is ready, not the rest stock
      prepared ? h('span.rd-inv-tile__count', { aria: { label: 'bereit' } }, icon('check', 22)) : h('span.rd-inv-tile__count', c.unlimited ? '∞' : `×${fmtInt(c.count)}`),
    );
  }

  private materialTile(def: MaterialDef, count: number): HTMLElement {
    const region = def.region ? (DB.regions.find(def.region)?.name ?? 'Gebietsmaterial') : RARITY_NAMES[def.rarity];
    return h(
      'button.rd-inv-tile',
      {
        type: 'button',
        data: { material: def.id },
        onclick: () =>
          this.ui().sheet({
            title: def.name,
            sub: def.region ? `Gebietsmaterial · ${region}` : 'Material',
            icon: def.icon,
            iconFrame: 'item',
            rarity: def.rarity,
            body: def.desc,
            stats: [{ label: 'Im Besitz', value: fmtInt(count) }],
          }),
      },
      icon(def.icon, 40, { frame: 'item', rarity: def.rarity }),
      h('span.rd-inv-tile__text', h('span.rd-inv-tile__name', def.name), h('span.rd-inv-tile__sub', region)),
      h('span.rd-inv-tile__count', `×${fmtInt(count)}`),
    );
  }

  private openConsumable(c: ConsumableVm, vm: SuppliesVm, blocked: string | null): void {
    const def: ConsumableDef = c.def;
    const stats: { label: string; value: string }[] = [{ label: 'Vorrat', value: c.unlimited ? 'unbegrenzt' : fmtInt(c.count) }];
    if (def.cooldown) stats.push({ label: 'Abklingzeit', value: fmtSeconds(def.cooldown) });
    const actions: ModalAction[] = [];
    let note = '';
    if (def.kind === 'potion') {
      if (c.active) note = c.unlimited ? 'Dein ausgerüsteter Trank. Er wird nie verbraucht.' : 'Dein ausgerüsteter Trank. Jede Expedition verbraucht eine Einheit.';
      else if (vm.potion === null) note = 'Wähle zuerst eine Klasse, um einen Trank auszurüsten.';
      else if (blocked) note = blocked;
      else {
        note = c.unlimited ? 'Wird nie verbraucht.' : 'Jede Expedition verbraucht eine Einheit.';
        actions.push({ label: 'Als Trank wählen', variant: 'primary', run: () => void this.actions.setPotion(def.id) });
      }
    } else if (def.kind === 'elixir') {
      if (c.active) {
        note = 'Für die nächste Expedition vorbereitet. Die Wirkung hält die ganze Expedition an.';
        actions.push({ label: 'Zurücklegen', run: () => void this.actions.unqueueElixir(def.id) });
      } else if (vm.elixirSlots === 0) note = elixirHint();
      else {
        note = `Wirkt die ganze nächste Expedition. Plätze: ${vm.queued.length} / ${vm.elixirSlots} belegt.`;
        actions.push({ label: 'Vorbereiten', variant: 'primary', run: () => void this.actions.queueElixir(def.id) });
      }
    } else {
      note = 'Schriftrollen setzt du in den Werkstätten der Zuflucht ein.';
    }
    this.ui().sheet({
      title: def.name,
      sub: CONSUMABLE_KIND_NAMES[def.kind],
      icon: def.icon,
      iconFrame: 'item',
      rarity: def.rarity,
      body: note ? `${def.desc}\n\n${note}` : def.desc,
      stats,
      actions,
    });
  }
}
