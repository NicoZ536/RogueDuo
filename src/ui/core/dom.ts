/**
 * Tiny DOM helper. `h('div.rd-panel', { onclick }, child, 'text')` builds elements without a framework.
 *
 * Attribute rules
 *  - `class`: string or array (falsy entries are skipped); classes from the tag selector are kept.
 *  - `style`: string or partial style object (custom properties allowed: { '--rd-accent': '#f00' }).
 *  - `data`: record written to dataset; `aria`: record written as aria-* attributes.
 *  - `on<event>`: listener (e.g. onclick, oninput, onpointerdown).
 *  - `html`: TRUSTED markup only (inline SVG from the icon library / emblem). Never pass user text.
 *  - everything else: DOM property when the element has it, attribute otherwise (false / null = skipped).
 */
export type Child = Node | string | number | null | undefined | false | Child[];

export interface Attrs {
  class?: string | (string | false | null | undefined)[];
  style?: string | Record<string, string | number | null | undefined>;
  data?: Record<string, string | number | boolean | null | undefined>;
  aria?: Record<string, string | number | boolean | null | undefined>;
  html?: string;
  [key: string]: unknown;
}

type TagOf<S extends string> = S extends `${infer T}.${string}` ? T : S;
type ElOf<S extends string> = TagOf<S> extends keyof HTMLElementTagNameMap ? HTMLElementTagNameMap[TagOf<S>] : HTMLElement;

function isAttrs(v: unknown): v is Attrs {
  return typeof v === 'object' && v !== null && !Array.isArray(v) && !(v as Node).nodeType;
}

export function append(parent: Node, child: Child): void {
  if (child === null || child === undefined || child === false) return;
  if (Array.isArray(child)) {
    for (const c of child) append(parent, c);
  } else if (typeof child === 'string' || typeof child === 'number') {
    parent.appendChild(document.createTextNode(String(child)));
  } else {
    parent.appendChild(child);
  }
}

export function h<S extends string>(selector: S, attrsOrChild?: Attrs | Child, ...children: Child[]): ElOf<S> {
  const parts = selector.split('.');
  const el = document.createElement(parts[0] || 'div');
  if (parts.length > 1) el.className = parts.slice(1).join(' ');
  if (isAttrs(attrsOrChild)) setAttrs(el, attrsOrChild);
  else append(el, attrsOrChild as Child);
  for (const c of children) append(el, c);
  return el as ElOf<S>;
}

export function setAttrs(el: HTMLElement, attrs: Attrs): void {
  for (const key in attrs) {
    const value = attrs[key];
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') {
      const list = Array.isArray(value) ? value : String(value).split(/\s+/);
      for (const c of list) if (c) el.classList.add(...String(c).split(/\s+/).filter(Boolean));
    } else if (key === 'style') {
      if (typeof value === 'string') el.style.cssText = value;
      else {
        const style = value as Record<string, string | number | null | undefined>;
        for (const prop in style) {
          const v = style[prop];
          if (v === null || v === undefined) continue;
          if (prop.startsWith('--')) el.style.setProperty(prop, String(v));
          else (el.style as unknown as Record<string, string>)[prop] = String(v);
        }
      }
    } else if (key === 'data') {
      const data = value as Record<string, unknown>;
      for (const d in data) if (data[d] !== undefined && data[d] !== null) el.dataset[d] = String(data[d]);
    } else if (key === 'aria') {
      const aria = value as Record<string, unknown>;
      for (const a in aria) if (aria[a] !== undefined && aria[a] !== null) el.setAttribute('aria-' + a, String(aria[a]));
    } else if (key === 'html') {
      el.innerHTML = String(value);
    } else if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.slice(2).toLowerCase(), value as EventListener);
    } else if (key in el && key !== 'list' && key !== 'form') {
      (el as unknown as Record<string, unknown>)[key] = value;
    } else {
      el.setAttribute(key, value === true ? '' : String(value));
    }
  }
}

/** Remove all children. */
export function clear(el: Element): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}

/** Replace the children of `el`. */
export function setChildren(el: Element, ...children: Child[]): void {
  clear(el);
  for (const c of children) append(el, c);
}

/** Set text only when it changed (cheap enough for per-second updates; HUD code keeps its own caches). */
export function setText(el: Element, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

export function toggleClass(el: Element, cls: string, on: boolean): void {
  if (el.classList.contains(cls) !== on) el.classList.toggle(cls, on);
}

/** Parse trusted SVG / HTML markup into a single element. */
export function fromHtml<T extends Element = Element>(markup: string): T {
  const tpl = document.createElement('template');
  tpl.innerHTML = markup.trim();
  return tpl.content.firstElementChild as T;
}

/** Escape text for the rare places where markup is assembled as a string. */
export function esc(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
}
