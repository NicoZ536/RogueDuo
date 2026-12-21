/**
 * Building upgrade view of a hub building (used by the portal panel): level ladder, next level with costs
 * (owned / needed), story gate, upgrade action through meta `upgradeBuilding`.
 */
import type { AppContext } from '@/app/api';
import { DB } from '@/data/registry';
import type { HubBuildingLevel } from '@/data/types';
import { HUB_MAX_LEVEL, buildingViews, formatCost, materialCount, upgradeBuilding } from '@/meta';
import type { BuildingView } from '@/meta';
import type { Profile } from '@/save/schema';
import type { HubBuildingId } from '@/shared/ids';
import { badge, button, scrollArea } from '../../../core/components';
import { append, clear, h } from '../../../core/dom';
import { fmtInt } from '../../../core/format';
import { icon } from '../../../core/icon';
import type { Scope } from '../../../core/lifecycle';
import { noticeToasts, roman } from '../shared';

export interface CostLine {
  icon: string;
  name: string;
  have: number;
  need: number;
  enough: boolean;
}

/** Cost of a building level as owned / needed lines. */
export function costLines(profile: Profile, level: HubBuildingLevel): CostLine[] {
  const out: CostLine[] = [];
  const cost = level.cost;
  if (cost.gold > 0) out.push({ icon: 'coins:gold', name: 'Gold', have: profile.gold, need: cost.gold, enough: profile.gold >= cost.gold });
  if (cost.soulShards) out.push({ icon: 'shard:soul', name: 'Seelenscherben', have: profile.soulShards, need: cost.soulShards, enough: profile.soulShards >= cost.soulShards });
  for (const id of Object.keys(cost.materials)) {
    const need = cost.materials[id] as number;
    const have = materialCount(profile, id);
    const def = DB.materials.find(id);
    out.push({ icon: def?.icon ?? 'ore', name: def?.name ?? id, have, need, enough: have >= need });
  }
  return out;
}

export function buildingView(profile: Profile, id: HubBuildingId): BuildingView | null {
  return buildingViews(profile).find((v) => v.def.id === id) ?? null;
}

/** Run the upgrade (after a confirmation) and tell the session. Returns true when the level was built. */
export async function runUpgrade(ctx: AppContext, id: HubBuildingId): Promise<boolean> {
  const view = buildingView(ctx.profile.profile, id);
  if (!view || !view.next) {
    ctx.toast('Dieses Gebäude ist bereits vollständig ausgebaut.', 'info');
    return false;
  }
  if (!view.canUpgrade) {
    ctx.toast(view.blocked ?? 'Der Ausbau ist gerade nicht möglich.', 'bad');
    return false;
  }
  const next = view.next;
  const yes = await ctx.confirm({ title: `${view.def.name} ausbauen?`, text: `Stufe ${next.level} – ${next.name}\nKosten: ${formatCost(next.cost)}`, ok: 'Ausbauen' });
  if (!yes) return false;
  let res!: ReturnType<typeof upgradeBuilding>;
  ctx.profile.update('campaign', (p) => {
    res = upgradeBuilding(p, id);
  });
  if (!res.ok) {
    ctx.toast(res.error, 'bad');
    return false;
  }
  ctx.game?.reportHubUpgrade(id, res.level);
  ctx.toast(`${view.def.name} ausgebaut: ${next.name} (Stufe ${res.level}).`, 'good');
  for (const t of noticeToasts(res.notices)) ctx.toast(t.text, t.style);
  return true;
}

/** The upgrade view. `render()` re-reads the profile; the owner calls it on profile changes. */
export function buildingUpgradeView(ctx: AppContext, scope: Scope, id: HubBuildingId): { el: HTMLElement; render(): void } {
  const el = h('div.rdx-upg');
  let inner: Scope | null = null;

  const render = (): void => {
    inner?.dispose();
    inner = scope.child();
    clear(el);
    const profile = ctx.profile.profile;
    const view = buildingView(profile, id);
    if (!view) {
      el.appendChild(h('p.rd-text-sm.rd-dim', 'Für dieses Gebäude liegen noch keine Ausbaustufen vor.'));
      return;
    }
    const npc = DB.npcs.find(view.def.npc);
    const ladder = h('div.rdx-upg__ladder');
    for (const lvl of view.def.levels) {
      const state = lvl.level <= view.level ? (lvl.level === view.level ? 'current' : 'done') : lvl.level === view.level + 1 ? 'next' : 'future';
      ladder.appendChild(
        h(
          'div.rdx-upg__level',
          { class: `is-${state}`, data: { level: lvl.level } },
          h('span.rdx-numeral', roman(lvl.level)),
          h('div.rdx-upg__leveltext', h('div.rdx-upg__levelname', lvl.name), h('div.rd-note', lvl.desc)),
          state === 'current' ? badge('Aktuell', { tone: 'gold' }) : state === 'done' ? icon('check:gold', 18) : null,
        ),
      );
    }
    const left = h(
      'div.rdx-upg__left',
      h(
        'div.rdx-upg__intro',
        icon(view.def.icon + ':gold', 40, { frame: 'round' }),
        h('div.rd-grow', h('div.rd-h2', `${view.def.name} · Stufe ${fmtInt(view.level)} von ${fmtInt(HUB_MAX_LEVEL)}`), h('div.rd-note', npc ? `${npc.name} – ${view.def.desc}` : view.def.desc)),
      ),
      scrollArea(inner, { class: 'rd-grow' }, ladder),
    );

    const right = h('div.rdx-side');
    if (!view.next) {
      right.append(h('div.rd-eyebrow', 'Ausbau'), h('div.rd-h2', 'Vollständig ausgebaut'), h('p.rd-text-sm.rd-dim', 'Dieses Gebäude hat seine höchste Stufe erreicht. Alle Vorteile sind aktiv.'));
    } else {
      const next = view.next;
      const costs = h('div.rdx-costs');
      const lines = costLines(profile, next);
      for (const c of lines) {
        costs.appendChild(h('div.rdx-cost', { class: c.enough ? undefined : 'is-missing' }, icon(c.icon, 20), h('span.rd-grow.rd-ellipsis', c.name), h('span.rd-num', `${fmtInt(c.have)} / ${fmtInt(c.need)}`)));
      }
      if (lines.length === 0) costs.appendChild(h('div.rd-note', 'Kostenlos'));
      const btn = button({ label: 'Ausbauen', variant: 'primary', block: true, icon: 'upgrade', disabled: !view.canUpgrade, onClick: () => void runUpgrade(ctx, id) });
      btn.dataset.role = 'upgrade';
      append(right, [
        h('div.rd-eyebrow', `Nächste Stufe ${roman(next.level)}`),
        h('div.rd-h2', next.name),
        scrollArea(inner, { class: 'rd-grow rdx-side__scroll' }, h('p.rd-text-sm', next.desc), h('div.rd-eyebrow.rdx-gap-top', 'Kosten (Besitz / Bedarf)'), costs),
        // blocked: the reason replaces the button (missing resources are also marked red in the cost list)
        !view.canUpgrade && view.blocked ? h('div.rdx-locknote', { data: { role: 'upgrade-blocked' } }, icon('lock', 18), h('span', view.blocked)) : btn,
      ]);
    }
    el.append(left, right);
  };

  scope.add(() => inner?.dispose());
  render();
  return { el, render };
}
