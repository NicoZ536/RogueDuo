/** "Ausbau" tab: NPC portrait, building description, level ladder, costs and the upgrade button. */
import { button } from '../../../core/components';
import { h, setChildren } from '../../../core/dom';
import { fmtInt } from '../../../core/format';
import { icon } from '../../../core/icon';
import type { Scope } from '../../../core/lifecycle';
import { BUILD_TAB, TabView, type BuildingPanel, type TabSpec } from './base';
import { buildingVm, upgradeBuildingAction, type BuildingVm } from './building';
import { emptyState, portrait, scrollBox, type PortraitHandle } from './widgets';

export class BuildingTab extends TabView {
  private readonly npcEl = h('div.rd-cx-build__npc');
  private readonly listEl: HTMLDivElement;
  private readonly footEl = h('div.rd-cx-build__foot');
  private figure: PortraitHandle | null = null;
  private npcId = '';
  private busy = false;

  constructor(host: BuildingPanel, scope: Scope) {
    super(host, scope);
    this.listEl = scrollBox(scope, 'rd-cx-build__list');
    this.el.classList.add('rd-cx-build');
    this.el.append(this.npcEl, h('div.rd-cx-build__info', this.listEl, this.footEl));
  }

  render(): void {
    const vm = buildingVm(this.ctx.profile.profile, this.host.buildingId);
    if (!vm) {
      this.el.replaceChildren(emptyState({ icon: 'warning:gold', title: 'Gebäude unbekannt', text: 'Für dieses Gebäude liegen in dieser Spielversion keine Daten vor.' }));
      return;
    }
    this.renderNpc(vm);
    const top = this.listEl.scrollTop;
    const first = this.listEl.childElementCount === 0;
    this.listEl.replaceChildren(h('p.rd-text-sm.rd-cx-build__desc', vm.def.desc), ...vm.levels.map((l) => this.levelRow(vm, l)));
    this.listEl.scrollTop = top;
    // on short screens the ladder shows only a row or two: start at the level that can be built next
    if (first) this.listEl.querySelector<HTMLElement>('.rd-cx-level.is-next')?.scrollIntoView?.({ block: 'nearest' });
    this.renderFoot(vm);
  }

  private renderNpc(vm: BuildingVm): void {
    const npc = vm.npc;
    const id = npc?.id ?? '';
    if (this.figure && id === this.npcId) return;
    this.figure?.dispose();
    this.npcId = id;
    this.npcEl.replaceChildren();
    if (!npc) {
      this.npcEl.append(icon(vm.def.icon, 64, { frame: 'round' }), h('div.rd-cx-build__name', vm.def.name));
      return;
    }
    this.figure = portrait(this.ctx, this.scope, 'npc', npc.id, 104, 'user', npc.color);
    const bark = npc.barks && npc.barks.length > 0 ? npc.barks[vm.level % npc.barks.length] : null;
    setChildren(this.npcEl, this.figure.el, h('div.rd-cx-build__name', npc.name), h('div.rd-cx-build__title', npc.title), bark ? h('p.rd-cx-build__bark', `„${bark.replace(/^[„"]|[“"]$/g, '')}“`) : null);
  }

  private levelRow(vm: BuildingVm, l: BuildingVm['levels'][number]): HTMLElement {
    const status = l.state === 'built' ? h('span.rd-cx-level__state.rd-good', icon('check', 16), 'Errichtet') : l.state === 'next' ? h('span.rd-cx-level__state.rd-gold', 'Nächste Stufe') : h('span.rd-cx-level__state.rd-dim', icon('lock', 14), 'Später');
    return h(
      'div.rd-cx-level',
      { class: `is-${l.state}`, data: { level: l.def.level } },
      h('span.rd-cx-level__num.rd-num', String(l.def.level)),
      h('div.rd-cx-level__text', h('div.rd-cx-level__name', l.def.name), h('div.rd-cx-level__desc', l.def.desc)),
      status,
    );
  }

  private renderFoot(vm: BuildingVm): void {
    this.footEl.replaceChildren();
    if (!vm.next) {
      this.footEl.append(h('div.rd-cx-build__done', icon('check:gold', 20), h('span', `${vm.def.name} ist vollständig ausgebaut.`)));
      return;
    }
    const costs = h('div.rd-cx-costs');
    if (vm.costs.length === 0) costs.append(h('span.rd-cx-cost.is-ok', 'Kostenlos'));
    for (const c of vm.costs) {
      costs.append(h('span.rd-cx-cost', { class: c.ok ? 'is-ok' : 'is-missing', title: c.label, aria: { label: `${c.label}: ${fmtInt(c.have)} von ${fmtInt(c.need)}` }, data: { cost: c.id } }, icon(c.icon, 20), h('span.rd-num', `${fmtInt(Math.min(c.have, 999999))} / ${fmtInt(c.need)}`), c.id === 'gold' || c.id === 'soulShards' ? null : h('span.rd-cx-cost__label', c.label)));
    }
    const btn = button({
      label: vm.level === 0 ? 'Errichten' : 'Ausbauen',
      sub: `Stufe ${vm.next.level} – ${vm.next.name}`,
      icon: 'upgrade',
      iconSize: 22,
      variant: vm.canUpgrade ? 'primary' : 'secondary',
      class: 'rd-cx-build__btn',
      // a blocked upgrade explains itself in a toast instead of being a dead control
      sfx: vm.canUpgrade ? undefined : 'none',
      onClick: () => void this.upgrade(),
    });
    btn.dataset.action = 'upgrade';
    const left = h('div.rd-cx-build__cost', costs, vm.blocked ? h('div.rd-cx-build__blocked', icon('warning', 16), h('span', vm.blocked)) : null);
    this.footEl.append(left, btn);
  }

  private async upgrade(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      await upgradeBuildingAction(this.ctx, this.host.buildingId);
    } finally {
      this.busy = false;
    }
  }
}

/** Tab spec of the building view; panels append it to their rail. */
export function buildingTabSpec(): TabSpec {
  return { id: BUILD_TAB, label: 'Ausbau', icon: 'upgrade', create: (host, scope) => new BuildingTab(host, scope) };
}

