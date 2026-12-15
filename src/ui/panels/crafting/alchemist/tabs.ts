/** Alchemist tabs "Tränke" and "Elixiere" (list of consumables + side sheet with brew / equip / queue). */
import { RARITY_NAMES } from '@/shared/ids';
import { DB } from '@/data/registry';
import type { ConsumableDef } from '@/data/types';
import { queueElixir, setPotion, unqueueElixir } from '@/meta';
import { badge, button, scrollArea } from '../../../core/components';
import { clear, h, type Child } from '../../../core/dom';
import { fmtInt, fmtSeconds } from '../../../core/format';
import { icon } from '../../../core/icon';
import { runMeta, syncLoadout } from '../shared/actions';
import { bundleLines } from '../shared/model';
import type { TabHost, TabView } from '../shared/panel';
import type { RecipeView } from '../shared/recipeModel';
import { craftRecipe, recipeBlockers } from '../shared/recipesTab';
import { costList, detailHead, detailPane, emptyState, label, note, para, row } from '../shared/widgets';
import { elixirModel, potionViews, type ElixirView, type PotionView } from './model';

interface Entry {
  def: ConsumableDef;
  recipe: RecipeView | null;
}

/** Row state of a consumable whose recipe is not available yet. */
function lockBadge(recipe: RecipeView | null): HTMLElement | null {
  if (!recipe) return null;
  if (recipe.lockLevel > 0) return badge(`Stufe ${recipe.lockLevel}`, { tone: 'bad', icon: 'lock' });
  if (recipe.gate) return badge('Versiegelt', { tone: 'bad', icon: 'lock' });
  return null;
}

/** Brew section of a consumable detail: cost, blockers and the brew button. */
export function brewSection(host: TabHost, recipe: RecipeView | null, verb = 'Brauen'): { body: Child[]; button: HTMLButtonElement | null; why: HTMLElement | null } {
  if (!recipe) return { body: [note('Dieses Mittel braucht kein Rezept – ihr habt es immer dabei.', 'good')], button: null, why: null };
  const blockers = recipeBlockers(recipe);
  const cta = button({ label: recipe.count > 1 ? `${verb} ×${recipe.count}` : verb, icon: 'cauldron', variant: 'primary', block: true, disabled: !recipe.craftable, onClick: () => craftRecipe(host.ctx, host.ui, recipe, verb) });
  cta.dataset.action = 'craft';
  return {
    body: [label(`Rezept · ergibt ${recipe.count}`), costList(recipe.cost), blockers],
    button: cta,
    why: !recipe.craftable && blockers.length === 0 && recipe.blocked ? h('div.cr-foot__why', recipe.blocked) : null,
  };
}

function paintActive(list: HTMLElement, id: string): void {
  for (const r of Array.from(list.querySelectorAll<HTMLElement>('.cr-row'))) {
    r.classList.toggle('is-active', r.dataset.row === id);
    r.setAttribute('aria-pressed', String(r.dataset.row === id));
  }
}

// ── Tränke ───────────────────────────────────────────────────────────────────

let lastPotion = '';

export function potionsTab(host: TabHost): TabView {
  const { ctx } = host;
  const list = scrollArea(host.scope, { class: 'cr-list' });
  const detail = detailPane(host.scope);
  let selected = lastPotion;

  const equip = (v: PotionView): void => {
    const cls = ctx.profile.profile.activeClass;
    if (!cls) return void ctx.toast('Wähle zuerst eine Klasse.', 'bad');
    const res = runMeta(ctx, 'character', (p) => setPotion(p, cls, v.def.id));
    if (!res.ok) return;
    ctx.toast(`${v.def.name} ist jetzt euer Trank für Expeditionen.`, 'good');
    syncLoadout(ctx);
  };

  const renderDetail = (v: PotionView | undefined): void => {
    if (!v) return detail.set('none', [emptyState({ icon: 'potion', title: 'Trank wählen', text: 'Tippe links auf einen Trank.' })]);
    const profile = ctx.profile.profile;
    const cls = profile.activeClass ? DB.classes.find(profile.activeClass)?.name : undefined;
    const brew = brewSection(host, v.recipe);
    const eq = button({ label: v.equipped ? 'Ausgerüstet' : 'Ausrüsten', icon: v.equipped ? 'check' : 'potion', block: true, disabled: v.equipped || !v.usable || !cls, onClick: () => equip(v) });
    eq.dataset.action = 'equip-potion';
    if (v.equipped) eq.classList.add('is-on');
    detail.set(
      v.def.id,
      [
        detailHead({ icon: v.def.icon, rarity: v.def.rarity, title: v.def.name, sub: `${RARITY_NAMES[v.def.rarity]} · Trank`, frame: 'item' }),
        para(v.def.desc),
        h('div.cr-kvline', h('span', 'Abklingzeit'), h('b.rd-num', v.def.cooldown ? fmtSeconds(v.def.cooldown) : '–')),
        h('div.cr-kvline', h('span', 'Vorrat'), h('b.rd-num', v.owned === null ? 'Unbegrenzt' : fmtInt(v.owned))),
        v.owned !== null ? note('Jede Expedition verbraucht eine Einheit des ausgerüsteten Tranks. Ist der Vorrat leer, greift ihr wieder zum Heiltrank.', 'info') : null,
        !cls ? note('Wähle zuerst eine Klasse, um einen Trank auszurüsten.', 'warn') : v.equipped ? note(`Ausgerüstet von: ${cls}.`, 'good') : !v.usable ? note('Braue zuerst mindestens eine Einheit.', 'warn') : null,
        brew.body,
      ],
      [brew.why, h('div.cr-foot__row', brew.button, eq)],
    );
  };

  const refresh = (): void => {
    const views = potionViews(ctx.profile.profile);
    if (!views.some((v) => v.def.id === selected)) selected = (views.find((v) => v.equipped) ?? views[0])?.def.id ?? '';
    const top = list.scrollTop;
    clear(list);
    for (const v of views) {
      const locked = lockBadge(v.recipe);
      list.appendChild(
        row({
          id: v.def.id,
          icon: v.def.icon,
          rarity: v.def.rarity,
          title: v.def.name,
          sub: v.owned === null ? 'Immer dabei' : `Vorrat: ${fmtInt(v.owned)}`,
          right: v.equipped ? badge('Ausgerüstet', { tone: 'gold', icon: 'check' }) : v.owned === 0 && locked ? locked : null,
          active: v.def.id === selected,
          dim: !v.usable && !!locked,
          onClick: () => {
            selected = lastPotion = v.def.id;
            paintActive(list, selected);
            renderDetail(v);
          },
        }),
      );
    }
    list.scrollTop = top;
    renderDetail(views.find((v) => v.def.id === selected));
  };
  refresh();
  return { el: h('div.cr-split', h('div.cr-col', list), detail.el), refresh };
}

// ── Elixiere ─────────────────────────────────────────────────────────────────

let lastElixir = '';

export function elixirsTab(host: TabHost): TabView {
  const { ctx } = host;
  const list = scrollArea(host.scope, { class: 'cr-list' });
  const queueEl = h('div.cr-queue', { aria: { label: 'Elixiere für die nächste Expedition' } });
  const detail = detailPane(host.scope);
  let selected = lastElixir;

  const queue = (v: ElixirView): void => {
    const res = runMeta(ctx, 'resources', (p) => queueElixir(p, v.def.id));
    if (!res.ok) return;
    ctx.toast(`${v.def.name} ist für die nächste Expedition vorbereitet.`, 'good');
    syncLoadout(ctx);
  };
  const unqueue = (def: ConsumableDef): void => {
    const res = runMeta(ctx, 'resources', (p) => unqueueElixir(p, def.id));
    if (!res.ok) return;
    ctx.toast(`${def.name} liegt wieder im Vorrat.`, 'info');
    syncLoadout(ctx);
  };

  const renderDetail = (v: ElixirView | undefined, slots: number, free: number): void => {
    if (!v) return detail.set('none', [emptyState({ icon: 'elixir', title: 'Elixier wählen', text: 'Tippe links auf ein Elixier.' })]);
    const brew = brewSection(host, v.recipe);
    const effects = bundleLines(v.def.bundle);
    const q = v.queued
      ? button({ label: 'Zurücklegen', icon: 'close', block: true, onClick: () => unqueue(v.def) })
      : button({ label: 'Vorbereiten', icon: 'plus', block: true, disabled: v.owned < 1 || free < 1, onClick: () => queue(v) });
    q.dataset.action = v.queued ? 'unqueue-elixir' : 'queue-elixir';
    const hint = v.queued ? note('Vorbereitet: wirkt während der gesamten nächsten Expedition.', 'good') : v.owned < 1 ? note('Braue zuerst mindestens eine Einheit.', 'warn') : free < 1 ? note(slots === 1 ? 'Der Elixierplatz ist belegt. Lege das vorbereitete Elixier zurück, um zu tauschen.' : `Alle ${slots} Elixierplätze sind belegt.`, 'warn') : null;
    detail.set(
      v.def.id,
      [
        detailHead({ icon: v.def.icon, rarity: v.def.rarity, title: v.def.name, sub: `${RARITY_NAMES[v.def.rarity]} · Elixier` }),
        para(v.def.desc),
        effects.length ? h('div.cr-ilines', effects.map((e) => h('div.cr-iline.cr-iline--affix', e))) : null,
        h('div.cr-kvline', h('span', 'Vorrat'), h('b.rd-num', fmtInt(v.owned))),
        hint,
        brew.body,
      ],
      [brew.why, h('div.cr-foot__row', brew.button, q)],
    );
  };

  const refresh = (): void => {
    const m = elixirModel(ctx.profile.profile);
    // queue bar
    clear(queueEl);
    queueEl.appendChild(h('div.cr-queue__text', h('b', 'Nächste Expedition'), h('span.rd-num', `${m.queue.length} / ${m.slots} Plätze`)));
    for (let i = 0; i < m.slots; i++) {
      const def = m.queue[i];
      if (def) {
        const b = h('button.cr-slot.is-filled', { type: 'button', aria: { label: `${def.name} zurücklegen` }, data: { queued: def.id } }, icon(def.icon, 36, { frame: 'item', rarity: def.rarity }), h('span.cr-slot__x', icon('close', 12)));
        b.addEventListener('click', () => unqueue(def));
        queueEl.appendChild(b);
      } else {
        queueEl.appendChild(h('div.cr-slot', { role: 'img', aria: { label: 'Freier Elixierplatz' } }, icon('plus', 16)));
      }
    }
    // list
    if (!m.elixirs.some((v) => v.def.id === selected)) selected = (m.elixirs.find((v) => v.queued) ?? m.elixirs.find((v) => v.owned > 0) ?? m.elixirs[0])?.def.id ?? '';
    const top = list.scrollTop;
    clear(list);
    for (const v of m.elixirs) {
      const locked = lockBadge(v.recipe);
      list.appendChild(
        row({
          id: v.def.id,
          icon: v.def.icon,
          rarity: v.def.rarity,
          title: v.def.name,
          sub: v.def.desc,
          right: v.queued ? badge('Vorbereitet', { tone: 'soul', icon: 'check' }) : locked && v.owned === 0 ? locked : h('span.cr-owned.rd-num', `×${fmtInt(v.owned)}`),
          active: v.def.id === selected,
          dim: !!locked && v.owned === 0 && !v.queued,
          onClick: () => {
            selected = lastElixir = v.def.id;
            paintActive(list, selected);
            renderDetail(v, m.slots, m.free);
          },
        }),
      );
    }
    list.scrollTop = top;
    renderDetail(m.elixirs.find((v) => v.def.id === selected), m.slots, m.free);
  };
  refresh();
  return { el: h('div.cr-split', h('div.cr-col', queueEl, list), detail.el), refresh };
}
