/**
 * Component kit: small builder functions that return ready DOM elements styled by src/ui/styles.
 * Stateful controls return `{ el, set(...) }` so callers can update them without rebuilding.
 */
import type { Rarity } from '@/shared/ids';
import { append, h, type Child } from './dom';
import { dragScroll, watchScrollEdges } from './gestures';
import { icon } from './icon';
import type { Scope } from './lifecycle';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

export interface ButtonOptions {
  label: string;
  /** Second line in body type (menu entries). */
  sub?: string;
  icon?: string;
  iconSize?: number;
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
  block?: boolean;
  /** Left-align icon and text (menu entries). */
  left?: boolean;
  disabled?: boolean;
  /** Audio event played on tap (default 'ui_select'; 'none' = silent). */
  sfx?: string;
  class?: string;
  onClick?: (e: MouseEvent) => void;
}

export function button(o: ButtonOptions): HTMLButtonElement {
  const el = h('button.rd-btn', {
    type: 'button',
    class: [
      o.variant && o.variant !== 'secondary' && `rd-btn--${o.variant}`,
      o.size && o.size !== 'md' && `rd-btn--${o.size}`,
      o.block && 'rd-btn--block',
      o.left && 'rd-btn--left',
      o.class,
    ],
    data: { sfx: o.sfx ?? (o.variant === 'primary' ? 'ui_confirm' : undefined) },
  });
  if (o.icon) el.appendChild(icon(o.icon, o.iconSize ?? (o.sub ? 28 : 20)));
  if (o.sub) el.appendChild(h('span.rd-btn__label', h('span', o.label), h('span.rd-btn__sub', o.sub)));
  else el.appendChild(h('span', o.label));
  if (o.disabled) el.disabled = true;
  if (o.onClick) el.addEventListener('click', o.onClick);
  return el;
}

/** Replace the label of a button() created without `sub`. */
export function setButtonLabel(btn: HTMLButtonElement, label: string): void {
  const span = btn.querySelector('span:last-of-type');
  if (span && span.textContent !== label) span.textContent = label;
}

export interface IconButtonOptions {
  icon: string;
  /** Accessible name (German). */
  label: string;
  size?: number;
  variant?: 'default' | 'danger' | 'plain';
  sfx?: string;
  onClick?: (e: MouseEvent) => void;
}

export function iconButton(o: IconButtonOptions): HTMLButtonElement {
  const el = h('button.rd-iconbtn', {
    type: 'button',
    class: o.variant && o.variant !== 'default' ? `rd-iconbtn--${o.variant}` : undefined,
    aria: { label: o.label },
    title: o.label,
    data: { sfx: o.sfx },
  });
  el.appendChild(icon(o.icon, o.size ?? 22));
  if (o.onClick) el.addEventListener('click', o.onClick);
  return el;
}

export interface PanelFrameOptions {
  title?: string;
  /** Corner ornaments (use for the main container of a view, not for every card). */
  ornate?: boolean;
  variant?: 'default' | 'sunken' | 'gold' | 'danger';
  tight?: boolean;
  flush?: boolean;
  class?: string;
}

/** Framed panel (bronze hairline, optional corner ornaments). */
export function panelFrame(o: PanelFrameOptions, ...children: Child[]): HTMLDivElement {
  const el = h('div.rd-panel', {
    class: [o.ornate && 'rd-panel--ornate', o.variant && o.variant !== 'default' && `rd-panel--${o.variant}`, o.tight && 'rd-panel--tight', o.flush && 'rd-panel--flush', o.class],
  });
  if (o.title) el.appendChild(h('div.rd-panel__title', o.title));
  for (const c of children) append(el, c);
  return el;
}

/** Top bar of a menu screen: back button, title, optional right side. */
export function topBar(o: { title: string; sub?: string; onBack?: () => void; backLabel?: string; right?: Child }): HTMLElement {
  const sub = o.sub ? h('div.rd-topbar__sub', o.sub) : null;
  return h(
    'header.rd-topbar',
    o.onBack ? iconButton({ icon: 'back', label: o.backLabel ?? 'Zurück', sfx: 'ui_back', onClick: o.onBack }) : null,
    h('h1.rd-topbar__title', o.title),
    sub,
    h('div.rd-topbar__spacer'),
    o.right,
  );
}

export interface TabItem {
  id: string;
  label: string;
  icon?: string;
}

export function tabs(o: { items: TabItem[]; value: string; vertical?: boolean; onChange: (id: string) => void }): { el: HTMLElement; set(id: string): void; value(): string } {
  let value = o.value;
  const el = h('div.rd-tabs', { class: o.vertical ? 'rd-tabs--vertical' : undefined, role: 'tablist' });
  if (!o.vertical) el.dataset.allowTouch = ''; // horizontal strips scroll sideways (see core/guards.ts)
  const buttons = new Map<string, HTMLButtonElement>();
  const paint = (): void => {
    for (const [id, b] of buttons) {
      b.classList.toggle('is-active', id === value);
      b.setAttribute('aria-selected', String(id === value));
    }
  };
  for (const item of o.items) {
    const b = h('button.rd-tab', { type: 'button', role: 'tab', data: { tab: item.id } }, item.icon ? icon(item.icon, 20) : null, h('span', item.label));
    b.addEventListener('click', () => {
      if (value === item.id) return;
      value = item.id;
      paint();
      o.onChange(item.id);
    });
    buttons.set(item.id, b);
    el.appendChild(b);
  }
  paint();
  return {
    el,
    set(id) {
      value = id;
      paint();
    },
    value: () => value,
  };
}

export function segmented<T extends string | number>(o: { options: { value: T; label: string }[]; value: T; onChange: (value: T) => void; label?: string }): { el: HTMLElement; set(v: T): void } {
  let value = o.value;
  const el = h('div.rd-seg', { role: 'radiogroup', aria: { label: o.label } });
  const buttons: [T, HTMLButtonElement][] = [];
  const paint = (): void => {
    for (const [v, b] of buttons) {
      b.classList.toggle('is-active', v === value);
      b.setAttribute('aria-checked', String(v === value));
    }
  };
  for (const opt of o.options) {
    const b = h('button.rd-seg__opt', { type: 'button', role: 'radio' }, opt.label);
    b.addEventListener('click', () => {
      if (value === opt.value) return;
      value = opt.value;
      paint();
      o.onChange(opt.value);
    });
    buttons.push([opt.value, b]);
    el.appendChild(b);
  }
  paint();
  return {
    el,
    set(v) {
      value = v;
      paint();
    },
  };
}

export function toggle(o: { value: boolean; onChange: (value: boolean) => void; label: string }): { el: HTMLButtonElement; set(v: boolean): void } {
  let value = o.value;
  const el = h('button.rd-toggle', { type: 'button', role: 'switch', aria: { checked: value, label: o.label } }, h('span.rd-toggle__track', h('span.rd-toggle__thumb')));
  el.addEventListener('click', () => {
    value = !value;
    el.setAttribute('aria-checked', String(value));
    o.onChange(value);
  });
  return {
    el,
    set(v) {
      value = v;
      el.setAttribute('aria-checked', String(v));
    },
  };
}

export interface SliderOptions {
  min: number;
  max: number;
  step: number;
  value: number;
  label: string;
  /** Value text shown next to the track. */
  format?: (v: number) => string;
  /** Fires continuously while dragging. */
  onInput: (v: number) => void;
  /** Fires once when the thumb is released. */
  onChange?: (v: number) => void;
}

export function slider(o: SliderOptions): { el: HTMLElement; input: HTMLInputElement; set(v: number): void } {
  const fmt = o.format ?? ((v: number) => String(v));
  const input = h('input', { type: 'range', min: String(o.min), max: String(o.max), step: String(o.step), aria: { label: o.label } });
  const out = h('span.rd-slider__value');
  const paint = (v: number): void => {
    const pct = o.max > o.min ? ((v - o.min) / (o.max - o.min)) * 100 : 0;
    input.style.setProperty('--rd-fill', `${Math.max(0, Math.min(100, pct))}%`);
    out.textContent = fmt(v);
  };
  input.value = String(o.value);
  paint(o.value);
  input.addEventListener('input', () => {
    const v = Number(input.value);
    paint(v);
    o.onInput(v);
  });
  input.addEventListener('change', () => o.onChange?.(Number(input.value)));
  return {
    el: h('div.rd-slider', input, out),
    input,
    set(v) {
      input.value = String(v);
      paint(v);
    },
  };
}

export function textInput(o: {
  value: string;
  label: string;
  placeholder?: string;
  maxLength?: number;
  type?: 'text' | 'password' | 'url';
  /** Fires on blur / Enter with the trimmed value. */
  onCommit: (value: string) => void;
  onInput?: (value: string) => void;
}): HTMLInputElement {
  const el = h('input.rd-input', {
    type: o.type ?? 'text',
    value: o.value,
    placeholder: o.placeholder,
    maxLength: o.maxLength,
    autocomplete: 'off',
    autocapitalize: 'off',
    spellcheck: false,
    enterKeyHint: 'done',
    aria: { label: o.label },
  });
  el.setAttribute('autocorrect', 'off');
  let committed = o.value;
  const commit = (): void => {
    const v = el.value.trim();
    if (v === committed) return;
    committed = v;
    o.onCommit(v);
  };
  el.addEventListener('blur', commit);
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') el.blur();
  });
  if (o.onInput) el.addEventListener('input', () => o.onInput?.(el.value));
  return el;
}

/** Settings row: label + hint left, control(s) right. */
export function field(o: { label: string; hint?: string; stack?: boolean }, ...controls: Child[]): HTMLElement {
  return h(
    'div.rd-field',
    { class: o.stack ? 'rd-field--stack' : undefined },
    h('div.rd-field__text', h('div.rd-field__label', o.label), o.hint ? h('div.rd-field__hint', o.hint) : null),
    h('div.rd-field__control', ...controls),
  );
}

export function sectionTitle(text: string): HTMLElement {
  return h('div.rd-section', text);
}

export function listRow(o: { icon?: string | Node; title: string; sub?: string; right?: Child; active?: boolean; onClick?: () => void }): HTMLElement {
  const el = h(o.onClick ? 'button.rd-listrow' : 'div.rd-listrow', { class: o.active ? 'is-active' : undefined });
  if (o.onClick) {
    (el as HTMLButtonElement).type = 'button';
    el.addEventListener('click', o.onClick);
  }
  if (typeof o.icon === 'string') el.appendChild(icon(o.icon, 32, { frame: 'round' }));
  else if (o.icon) el.appendChild(o.icon);
  el.appendChild(h('div.rd-listrow__text', h('div.rd-listrow__title', o.title), o.sub ? h('div.rd-listrow__sub', o.sub) : null));
  if (o.right !== undefined && o.right !== null) el.appendChild(h('div.rd-listrow__right', o.right));
  return el;
}

export function card(o: { accent?: string; onClick?: () => void; class?: string }, ...children: Child[]): HTMLElement {
  const el = h(o.onClick ? 'button.rd-card' : 'div.rd-card', { class: [o.accent && 'rd-card--accent', o.class], style: o.accent ? { '--rd-accent': o.accent } : undefined });
  if (o.onClick) {
    (el as HTMLButtonElement).type = 'button';
    el.addEventListener('click', o.onClick);
  }
  for (const c of children) append(el, c);
  return el;
}

export function progressBar(o: { value?: number; max?: number; variant?: 'gold' | 'soul' | 'blood'; thick?: boolean; busy?: boolean } = {}): { el: HTMLElement; set(value: number, max?: number): void; setBusy(on: boolean): void } {
  const fill = h('div.rd-progress__fill');
  const el = h('div.rd-progress', { class: [o.variant && o.variant !== 'gold' && `rd-progress--${o.variant}`, o.thick && 'rd-progress--thick', o.busy && 'rd-progress--busy'], role: 'progressbar' }, fill);
  let max = o.max ?? 1;
  const set = (value: number, m?: number): void => {
    if (m !== undefined) max = m;
    const f = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
    fill.style.transform = `scaleX(${f.toFixed(4)})`;
    el.setAttribute('aria-valuenow', String(Math.round(f * 100)));
  };
  set(o.value ?? 0);
  return { el, set, setBusy: (on) => el.classList.toggle('rd-progress--busy', on) };
}

export function badge(text: string, o: { tone?: 'gold' | 'soul' | 'good' | 'bad'; rarity?: Rarity; icon?: string } = {}): HTMLElement {
  return h('span.rd-badge', { class: o.rarity ? `rd-badge--${o.rarity}` : o.tone ? `rd-badge--${o.tone}` : undefined }, o.icon ? icon(o.icon, 14) : null, text);
}

export function pips(value: number, max: number, label?: string): HTMLElement {
  const el = h('span.rd-pips', { role: 'img', aria: { label: label ?? `${value} von ${max}` } });
  for (let i = 0; i < max; i++) el.appendChild(h('i.rd-pip', { class: i < value ? 'is-on' : undefined }));
  return el;
}

export function chip(text: string, iconId?: string): HTMLElement {
  return h('span.rd-chip', iconId ? icon(iconId, 24, { frame: 'round' }) : null, text);
}

export function kv(label: string, value: Child): HTMLElement {
  return h('div.rd-kv', h('span', label), h('span', value));
}

export function spinner(large = false): HTMLElement {
  return h('span.rd-spinner', { class: large ? 'rd-spinner--lg' : undefined, role: 'status', aria: { label: 'Lädt' } });
}

export function divider(): HTMLElement {
  return h('div.rd-divider');
}

/** Connection quality bars (0..4). */
export function signalBars(quality: number): { el: HTMLElement; set(q: number): void } {
  const el = h('span.rd-bars', { role: 'img' }, h('i'), h('i'), h('i'), h('i'));
  const set = (q: number): void => {
    const v = Math.max(0, Math.min(4, Math.round(q)));
    el.dataset.q = String(v);
    el.setAttribute('aria-label', `Verbindungsqualität ${v} von 4`);
  };
  set(quality);
  return { el, set };
}

/**
 * Vertical scroll area with native momentum, fade edges and mouse drag-scroll. Pass the owning scope so the
 * observers are released on unmount.
 */
export function scrollArea(scope: Scope, attrs: { class?: string } = {}, ...children: Child[]): HTMLDivElement {
  const el = h('div.rd-scroll', { class: attrs.class });
  for (const c of children) append(el, c);
  scope.add(watchScrollEdges(el));
  scope.add(dragScroll(el));
  return el;
}
