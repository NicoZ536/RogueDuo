/** Small DOM builders shared by the codex panels (kept here instead of src/ui/core, see the panel README). */
import type { AppContext } from '@/app/api';
import { button, progressBar } from '../../../core/components';
import { h, type Child } from '../../../core/dom';
import { fmtInt } from '../../../core/format';
import { icon } from '../../../core/icon';
import type { Scope } from '../../../core/lifecycle';
import { dragScroll, watchScrollEdges } from '../../../core/gestures';

/** Centred explanation for an empty list / missing state. */
export function emptyState(o: { icon: string; title: string; text: string; action?: Child }): HTMLElement {
  return h('div.rd-cx-empty', icon(o.icon, 40), h('div.rd-h2', o.title), h('p.rd-text-sm.rd-dim', o.text), o.action ?? null);
}

/** Explanation for a feature that needs a higher building level, with a shortcut to the upgrade view. */
export function lockedFeature(o: { title: string; text: string; requirement: string; onUpgrade?: () => void }): HTMLElement {
  return emptyState({
    icon: 'lock:gold',
    title: o.title,
    text: o.requirement ? `${o.text} Voraussetzung: ${o.requirement}.` : o.text,
    action: o.onUpgrade ? button({ label: 'Zum Ausbau', icon: 'upgrade', onClick: o.onUpgrade }) : null,
  });
}

/** Number tile for statistics. */
export function statTile(label: string, value: string, sub?: string, tone?: 'gold' | 'soul' | 'blood'): HTMLElement {
  return h('div.rd-cx-stat', { class: tone ? `rd-cx-stat--${tone}` : undefined }, h('div.rd-cx-stat__value.rd-num', value), h('div.rd-cx-stat__label', label), sub ? h('div.rd-cx-stat__sub', sub) : null);
}

/** Labelled progress line: "Dokumente  ▬▬▬▬  12 / 30". */
export function progressLine(label: string, value: number, max: number, iconId?: string, variant?: 'gold' | 'soul' | 'blood'): HTMLElement {
  const bar = progressBar({ value, max: Math.max(1, max), variant });
  return h('div.rd-cx-progress', iconId ? icon(iconId, 20) : null, h('span.rd-cx-progress__label', label), bar.el, h('span.rd-cx-progress__num.rd-num', `${fmtInt(value)} / ${fmtInt(max)}`));
}

/** Scroll area that can be re-filled without losing its observers. */
export function scrollBox(scope: Scope, cls: string): HTMLDivElement {
  const el = h('div.rd-scroll', { class: cls });
  scope.add(watchScrollEdges(el));
  scope.add(dragScroll(el));
  return el;
}

export interface AccordionGroup {
  key: string;
  icon: string;
  title: string;
  /** Right-aligned counter text, e.g. "5 / 14". */
  count: string;
  /** Builds the rows of the group when it is opened. */
  rows(): Child[];
}

/**
 * Single-open accordion list: region headers (44 px) with the rows of the open group underneath. Only the open
 * group has DOM rows, so long collections stay cheap.
 */
export class Accordion {
  readonly el = h('div.rd-cx-acc');
  private groups: AccordionGroup[] = [];
  private openKey: string | null = null;

  constructor(private readonly onToggle?: (key: string | null) => void) {}

  get open(): string | null {
    return this.openKey;
  }

  set(groups: AccordionGroup[], open: string | null): void {
    this.groups = groups;
    this.openKey = open !== null && groups.some((g) => g.key === open) ? open : null;
    this.paint();
  }

  private paint(): void {
    this.el.replaceChildren();
    for (const g of this.groups) {
      const isOpen = g.key === this.openKey;
      const head = h(
        'button.rd-cx-acc__head',
        { type: 'button', class: isOpen ? 'is-open' : undefined, aria: { expanded: isOpen }, data: { group: g.key } },
        icon(g.icon, 24),
        h('span.rd-cx-acc__title', g.title),
        h('span.rd-cx-acc__count.rd-num', g.count),
        h('span.rd-cx-acc__chev', { aria: { hidden: true } }),
      );
      head.addEventListener('click', () => {
        this.openKey = isOpen ? null : g.key;
        this.paint();
        this.onToggle?.(this.openKey);
        if (!isOpen) this.el.querySelector<HTMLElement>(`[data-group="${g.key}"]`)?.scrollIntoView?.({ block: 'start' });
      });
      this.el.appendChild(head);
      if (isOpen) {
        const body = h('div.rd-cx-acc__body');
        for (const row of g.rows()) if (row) body.append(row as Node);
        this.el.appendChild(body);
      }
    }
  }
}

export interface PortraitHandle {
  el: HTMLElement;
  dispose(): void;
}

/**
 * Animated 3D portrait from the renderer inside an eclipse ring. Falls back to an icon when the renderer cannot
 * draw the model (missing model, lost WebGL context) — the layout stays the same.
 */
export function portrait(ctx: AppContext, scope: Scope, kind: 'enemy' | 'npc', id: string, size: number, fallbackIcon: string, accent?: string): PortraitHandle {
  const canvas = h('canvas.rd-cx-portrait__canvas', { style: { width: `${size}px`, height: `${size}px` } });
  const el = h('div.rd-cx-portrait', { style: { width: `${size}px`, height: `${size}px`, '--rd-accent': accent } }, canvas);
  let handle: { update(dt: number): void; dispose(): void } | null = null;
  try {
    handle = ctx.renderer.createPortrait(kind, id, canvas, { size, animated: true, yaw: 0.35 });
  } catch (err) {
    console.warn(`[codex] portrait "${id}" could not be drawn`, err);
    canvas.remove();
    el.classList.add('rd-cx-portrait--icon');
    el.appendChild(icon(fallbackIcon, Math.round(size * 0.5)));
  }
  const stop = handle ? scope.raf((dt) => handle?.update(dt)) : null;
  let dead = false;
  const dispose = (): void => {
    if (dead) return;
    dead = true;
    stop?.();
    try {
      handle?.dispose();
    } catch (err) {
      console.warn('[codex] portrait dispose failed', err);
    }
    handle = null;
  };
  scope.add(dispose);
  return { el, dispose };
}

/** Silhouette placeholder for things the players have not discovered yet. */
export function silhouette(size: number, iconId = 'question'): HTMLElement {
  return h('div.rd-cx-portrait.rd-cx-portrait--unknown', { style: { width: `${size}px`, height: `${size}px` } }, icon(iconId, Math.round(size * 0.46), { dim: true }));
}

/** Small tone chip: weakness (blood), resistance (soul), neutral. */
export function toneChip(text: string, tone: 'weak' | 'resist' | 'immune' | 'neutral' | 'gold', iconId?: string): HTMLElement {
  return h('span.rd-cx-chip', { class: `rd-cx-chip--${tone}` }, iconId ? icon(iconId, 16) : null, text);
}

/** Split lore text into paragraphs (blank line = new paragraph, single newlines stay line breaks). */
export function paragraphs(text: string): HTMLElement[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0)
    .map((p) => h('p', p));
}

/** Master–detail layout: scrolling list on the left, framed scrolling detail pane on the right. */
export interface SplitView {
  el: HTMLElement;
  list: HTMLDivElement;
  detail: HTMLDivElement;
  /** Replace the detail content and scroll it back to the top. */
  setDetail(...children: Child[]): void;
}

export function splitView(scope: Scope): SplitView {
  const list = scrollBox(scope, 'rd-cx-split__list');
  const detail = scrollBox(scope, 'rd-cx-split__detail');
  const el = h('div.rd-cx-split', list, h('div.rd-cx-split__pane', detail));
  return {
    el,
    list,
    detail,
    setDetail(...children) {
      detail.replaceChildren();
      for (const c of children) if (c !== null && c !== undefined && c !== false) detail.append(c as Node | string);
      detail.scrollTop = 0;
    },
  };
}

/** Selectable list row (48 px): icon, title, optional second line and right-hand content. */
export function codexRow(o: { id: string; icon: Node; title: string; sub?: string; right?: Child; active?: boolean; dim?: boolean; onClick(): void }): HTMLButtonElement {
  const el = h(
    'button.rd-cx-row',
    { type: 'button', class: [o.active && 'is-active', o.dim && 'is-dim'], data: { row: o.id } },
    o.icon,
    h('span.rd-cx-row__text', h('span.rd-cx-row__title', o.title), o.sub ? h('span.rd-cx-row__sub', o.sub) : null),
    o.right !== undefined && o.right !== null && o.right !== false ? h('span.rd-cx-row__right', o.right) : null,
  );
  el.addEventListener('click', o.onClick);
  return el;
}

/** Move the `.is-active` marker inside a list without rebuilding it. */
export function markActiveRow(list: HTMLElement, id: string | null): void {
  for (const row of Array.from(list.querySelectorAll<HTMLElement>('[data-row]'))) row.classList.toggle('is-active', row.dataset.row === id);
}
