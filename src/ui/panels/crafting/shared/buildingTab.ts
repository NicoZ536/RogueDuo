/**
 * "Ausbau" tab shared by all three buildings: the five levels with what they unlock, and the next level with its
 * cost (owned amounts), story requirement and the upgrade button.
 */
import { DB } from '@/data/registry';
import { upgradeBuilding } from '@/meta';
import { badge, button, scrollArea } from '../../../core/components';
import { clear, h } from '../../../core/dom';
import { icon } from '../../../core/icon';
import { runMeta, showNotices } from './actions';
import { buildingModel, type BuildingLevelView, type BuildingModel } from './model';
import type { TabHost, TabView } from './panel';
import { costList, detailPane, label, note, para } from './widgets';

const STATE_TEXT: Record<BuildingLevelView['state'], string> = { done: 'Erreicht', current: 'Aktuell', next: 'Nächste Stufe', future: 'Später' };

function levelCard(l: BuildingLevelView): HTMLElement {
  return h(
    'div.cr-level',
    { class: `cr-level--${l.state}`, data: { level: l.def.level } },
    h('div.cr-level__num', h('span', l.state === 'done' ? icon('check', 16) : String(l.def.level))),
    h(
      'div.cr-level__text',
      h('div.cr-level__head', h('span.cr-level__name', l.def.name), l.state === 'current' ? badge(STATE_TEXT.current, { tone: 'gold' }) : l.state === 'next' ? badge(STATE_TEXT.next, { tone: 'soul' }) : null),
      h('div.cr-level__desc', l.def.desc),
      l.features.length || l.bonus.length
        ? h(
            'div.cr-level__unlocks',
            l.features.map((f) => h('span.cr-unlock', icon(l.state === 'done' || l.state === 'current' ? 'unlock' : 'lock', 12), f)),
            l.bonus.map((b) => h('span.cr-unlock.cr-unlock--bonus', icon('duo', 12), `${b} (beide)`)),
          )
        : null,
    ),
  );
}

export function buildingTab(host: TabHost): TabView {
  const { ctx } = host;
  const list = scrollArea(host.scope, { class: 'cr-list' });
  const detail = detailPane(host.scope);
  const el = h('div.cr-split.cr-split--building', list, detail.el);

  const upgrade = (): void => {
    const before = buildingModel(ctx.profile.profile, host.building);
    const res = runMeta(ctx, 'campaign', (p) => upgradeBuilding(p, host.building));
    if (!res.ok) return;
    ctx.game?.reportHubUpgrade(host.building, res.level);
    void ctx.profile.flush();
    const lvl = before.def.levels.find((l) => l.level === res.level);
    ctx.toast(`${before.def.name} ist jetzt Stufe ${res.level}${lvl ? ` – ${lvl.name}` : ''}.`, 'good');
    showNotices(ctx, res.notices);
  };

  const renderDetail = (m: BuildingModel): void => {
    const next = m.next;
    if (!next) {
      detail.set('max', [
        h('div.cr-maxed', icon('sun:gold', 44, { frame: 'round' }), h('div.cr-maxed__title', 'Vollständig ausgebaut'), para(`${m.npc?.name ?? 'Der Meister'} hat hier nichts mehr zu verbessern. Alle Arbeiten stehen euch offen.`)),
      ]);
      return;
    }
    const lvl = m.levels.find((l) => l.def.level === next.level);
    const body = [
      h('div.cr-next', h('div.cr-next__eyebrow', m.level <= 0 ? 'Wiederaufbau' : `Nächste Stufe · ${next.level} von ${m.maxLevel}`), h('div.cr-next__name', next.name), para(next.desc)),
      lvl && (lvl.features.length || lvl.bonus.length)
        ? [label('Schaltet frei'), h('div.cr-level__unlocks', lvl.features.map((f) => h('span.cr-unlock', icon('unlock', 12), f)), lvl.bonus.map((b) => h('span.cr-unlock.cr-unlock--bonus', icon('duo', 12), `${b} (beide)`)))]
        : null,
      label('Kosten'),
      costList(m.cost),
      m.requirement ? [label('Voraussetzung'), note(m.requirement.met ? 'Erfüllt – die Geschichte ist weit genug.' : m.requirement.text, m.requirement.met ? 'good' : 'bad')] : null,
    ];
    const cta = button({ label: m.level <= 0 ? 'Errichten' : 'Ausbauen', icon: 'upgrade', variant: 'primary', block: true, disabled: !m.canUpgrade, onClick: upgrade });
    cta.dataset.action = 'upgrade-building';
    // the reason stays next to the disabled button (the cost / requirement may be scrolled out of view)
    const reason = m.canUpgrade ? '' : m.requirement && !m.requirement.met ? m.requirement.text : (m.blocked ?? '');
    const why = reason ? h('div.cr-foot__why', reason) : null;
    detail.set(`next-${next.level}`, body, [why, cta]);
  };

  const refresh = (): void => {
    const m = buildingModel(ctx.profile.profile, host.building);
    const top = list.scrollTop;
    clear(list);
    const npc = m.npc ?? DB.npcs.find(m.def.npc);
    list.append(h('div.cr-intro', h('div.cr-intro__title', m.def.name), para(m.def.desc), npc ? h('div.cr-intro__npc', `${npc.name} · ${npc.title}`) : null));
    for (const l of m.levels) list.appendChild(levelCard(l));
    list.scrollTop = top;
    renderDetail(m);
  };

  refresh();
  // start with the current level in view
  queueMicrotask(() => list.querySelector<HTMLElement>('.cr-level--current, .cr-level--next')?.scrollIntoView?.({ block: 'nearest' }));
  return { el, refresh };
}
