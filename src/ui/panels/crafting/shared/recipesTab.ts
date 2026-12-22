/**
 * Generic recipe tab (smith: Herstellen / Material, artifact master: Fügen, alchemist: transmutation):
 * recipe list on the left, output preview + cost + craft button in the side sheet.
 */
import { RARITY_NAMES } from '@/shared/ids';
import { craft, itemName } from '@/meta';
import { badge, button, scrollArea } from '../../../core/components';
import { clear, h, type Child } from '../../../core/dom';
import { fmtInt } from '../../../core/format';
import { newRng, runMeta, showNotices, syncLoadout } from './actions';
import type { TabHost, TabView } from './panel';
import { recipeStatus, recipeViews, type RecipeGroup, type RecipeView } from './recipeModel';
import { chipStrip, costInline, costList, detailHead, detailPane, emptyState, label, note, para, revealItem, row } from './widgets';
import type { AppContext } from '@/app/api';
import type { UiRoot } from '../../../core/types';

export interface RecipeSegment {
  id: string;
  label: string;
  match(v: RecipeView): boolean;
}

export interface RecipesTabOptions {
  groups: readonly RecipeGroup[];
  /** Button label ("Schmieden", "Fügen", "Verarbeiten"). */
  verb: string;
  /** Title of the item reveal. */
  revealTitle: string;
  /** Optional sub filter chips above the list. */
  segments?: RecipeSegment[];
  empty: { icon: string; title: string; text: string };
  /** Extra detail content above the cost (e.g. stock of a consumable). */
  extra?(v: RecipeView): Child;
  /** Element placed above the list (e.g. the material stock toggle). */
  above?: HTMLElement;
}

/** Craft a recipe through the meta layer, report it to the session and show the result. Returns true on success. */
export function craftRecipe(ctx: AppContext, ui: UiRoot, v: RecipeView, revealTitle: string): boolean {
  const { game } = ctx;
  // a running session books the progress for both players (and shows its notices)
  const res = runMeta(ctx, 'inventory', (p) => craft(p, v.recipe.id, newRng(), { bookProgress: !game }));
  if (!res.ok) return false;
  game?.reportProgress(res.progress);
  if (res.item) {
    ctx.toast(`${revealTitle}: ${itemName(res.item)}`, 'loot');
    revealItem(ui, ctx.profile.profile, res.item, { title: revealTitle, stored: res.stored ?? 'inventory' });
    void ctx.profile.flush();
  } else if (res.consumable) {
    ctx.toast(`${v.output} hergestellt.`, 'good');
    syncLoadout(ctx);
  } else if (res.material) {
    ctx.toast(`${v.output} gewonnen.`, 'good');
  }
  showNotices(ctx, res.notices);
  return true;
}

/** Notes that explain why a recipe cannot be crafted yet (level, story gate, meta reason). */
export function recipeBlockers(v: RecipeView): HTMLElement[] {
  const out: HTMLElement[] = [];
  if (v.lockLevel > 0) out.push(note(`Benötigt Ausbaustufe ${v.lockLevel}.`, 'bad'));
  if (v.gate) out.push(note(v.gate, 'bad'));
  return out;
}

export function recipesTab(host: TabHost, o: RecipesTabOptions): TabView {
  const { ctx, ui } = host;
  const list = scrollArea(host.scope, { class: 'cr-list' });
  const detail = detailPane(host.scope);
  let segment = o.segments?.[0]?.id ?? '';
  let selected = '';

  const strip = o.segments
    ? chipStrip({
        label: 'Auswahl',
        items: o.segments.map((s) => ({ id: s.id, label: s.label })),
        value: segment,
        onChange: (id) => {
          segment = id;
          selected = '';
          list.scrollTop = 0;
          refresh();
        },
      })
    : null;
  const el = h('div.cr-split', h('div.cr-col', o.above ?? null, strip?.el ?? null, list), detail.el);

  const renderDetail = (v: RecipeView | undefined): void => {
    if (!v) {
      detail.set('none', [emptyState({ icon: 'info', title: 'Rezept wählen', text: 'Tippe links auf ein Rezept, um Ergebnis und Kosten zu sehen.' })]);
      return;
    }
    const cta = button({ label: o.verb, variant: 'primary', block: true, disabled: !v.craftable, onClick: () => craftRecipe(ctx, ui, v, o.revealTitle) });
    cta.dataset.action = 'craft';
    const blockers = recipeBlockers(v);
    detail.set(
      v.recipe.id,
      [
        detailHead({ icon: v.icon, rarity: v.rarity, title: v.name, sub: v.output }),
        v.desc ? para(v.desc) : null,
        v.owned !== null ? h('div.cr-kvline', h('span', 'Im Besitz'), h('b.rd-num', fmtInt(v.owned))) : null,
        o.extra?.(v) ?? null,
        label('Kosten'),
        costList(v.cost),
        blockers,
      ],
      [!v.craftable && blockers.length === 0 && v.blocked ? h('div.cr-foot__why', v.blocked) : null, cta],
    );
  };

  function refresh(): void {
    const all = recipeViews(ctx.profile.profile, host.building, o.groups);
    const seg = o.segments?.find((s) => s.id === segment);
    const views = seg ? all.filter((v) => seg.match(v)) : all;
    const top = list.scrollTop;
    clear(list);
    if (views.length === 0) {
      list.appendChild(emptyState(o.empty));
      selected = '';
      renderDetail(undefined);
      return;
    }
    if (!views.some((v) => v.recipe.id === selected)) selected = (views.find((v) => v.craftable) ?? views[0]!).recipe.id;
    for (const v of views) {
      const st = recipeStatus(v);
      list.appendChild(
        row({
          id: v.recipe.id,
          icon: v.icon,
          rarity: v.rarity,
          title: v.name,
          sub: st.tone === 'locked' ? st.text : costInline(v.cost),
          right: st.tone === 'locked' ? badge(st.text, { tone: 'bad', icon: 'lock' }) : v.owned !== null ? h('span.cr-owned.rd-num', `×${fmtInt(v.owned)}`) : badge(RARITY_NAMES[v.rarity], { rarity: v.rarity }),
          active: v.recipe.id === selected,
          dim: st.tone === 'locked',
          onClick: () => {
            selected = v.recipe.id;
            for (const r of Array.from(list.querySelectorAll<HTMLElement>('.cr-row'))) {
              r.classList.toggle('is-active', r.dataset.row === selected);
              r.setAttribute('aria-pressed', String(r.dataset.row === selected));
            }
            renderDetail(v);
          },
        }),
      );
    }
    list.scrollTop = top;
    renderDetail(views.find((v) => v.recipe.id === selected));
  }

  refresh();
  return { el, refresh };
}
