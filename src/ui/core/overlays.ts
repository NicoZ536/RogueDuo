/** Toast stack, modal / confirm and bottom-sheet tooltips. Internal to the UI root (use UiRoot methods). */
import { badge, button } from './components';
import { append, h } from './dom';
import { icon } from './icon';
import { RARITY_NAMES } from '@/shared/ids';
import type { ConfirmOptions, ModalHandle, ModalOptions, SheetOptions, ToastOptions, ToastStyle } from './types';

const MAX_TOASTS = 3;

function enter(el: HTMLElement, animate: boolean): void {
  if (!animate) return;
  el.classList.add('is-entering');
  // force a style flush so the transition starts from the entering state
  void el.offsetWidth;
  requestAnimationFrame(() => el.classList.remove('is-entering'));
}

function leave(el: HTMLElement, animate: boolean, ms = 180): void {
  if (!animate) {
    el.remove();
    return;
  }
  el.classList.add('is-leaving');
  setTimeout(() => el.remove(), ms);
}

// ─────────────────────────────────────────────────────────────────────────────
export class ToastStack {
  private readonly el = h('div.rd-toaststack', { aria: { live: 'polite' } });
  private items: { el: HTMLElement; key?: string; sticky: boolean; timer: ReturnType<typeof setTimeout> | null }[] = [];

  constructor(
    layer: HTMLElement,
    private readonly animate: () => boolean,
  ) {
    layer.appendChild(this.el);
  }

  show(text: string, style: ToastStyle = 'info', opts: ToastOptions = {}): void {
    if (opts.key) {
      const same = this.items.find((i) => i.key === opts.key);
      if (same) this.remove(same, false);
    }
    // passing messages make room first: a sticky one waits for an answer and is not shown again. Among sticky ones
    // only another sticky one takes the place of the oldest; a passing message then stands beside them.
    while (this.items.length >= MAX_TOASTS) {
      const out = this.items.find((i) => !i.sticky) ?? (opts.sticky ? this.items[0] : undefined);
      if (!out) break;
      this.remove(out, false);
    }

    const el = h('div.rd-toast', { class: `rd-toast--${style}`, role: style === 'bad' ? 'alert' : 'status', data: { toast: style } }, h('span.rd-toast__text', text));
    const item: (typeof this.items)[number] = { el, key: opts.key, sticky: opts.sticky === true, timer: null };
    if (opts.action) {
      const action = opts.action;
      el.appendChild(
        h(
          'button.rd-toast__action',
          {
            type: 'button',
            onclick: (e: Event) => {
              e.stopPropagation();
              this.remove(item, true);
              action.run();
            },
          },
          action.label,
        ),
      );
    }
    // a message that waits for an answer is not lost by touching its text
    if (!opts.keep || !opts.action) el.addEventListener('click', () => this.remove(item, true));
    this.items.push(item);
    this.el.appendChild(el);
    enter(el, this.animate());
    if (!opts.sticky) {
      const ms = opts.duration ?? (style === 'bad' ? 5000 : 3200);
      item.timer = setTimeout(() => this.remove(item, true), ms);
    }
  }

  get count(): number {
    return this.items.length;
  }

  /** Take back a keyed toast (its subject is gone). */
  dismiss(key: string): void {
    const item = this.items.find((i) => i.key === key);
    if (item) this.remove(item, true);
  }

  private remove(item: (typeof this.items)[number], animated: boolean): void {
    const i = this.items.indexOf(item);
    if (i < 0) return;
    this.items.splice(i, 1);
    if (item.timer) clearTimeout(item.timer);
    leave(item.el, animated && this.animate());
  }

  clear(): void {
    for (const item of this.items.slice()) this.remove(item, false);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
interface OpenModal {
  host: HTMLElement;
  opts: ModalOptions;
  open: boolean;
  close(): void;
}

export class ModalLayer {
  private stack: OpenModal[] = [];

  constructor(
    private readonly layer: HTMLElement,
    private readonly animate: () => boolean,
  ) {}

  get depth(): number {
    return this.stack.length;
  }

  open(opts: ModalOptions): ModalHandle {
    const bare = opts.bare === true;
    const box = bare
      ? h('div.rd-modal--bare', { role: 'dialog', aria: { modal: true, label: opts.title } })
      : h('div.rd-panel.rd-panel--ornate.rd-modal', { class: opts.danger ? 'rd-panel--danger' : undefined, role: 'dialog', aria: { modal: true, label: opts.title } });
    if (!bare) {
      if (opts.icon) box.appendChild(h('div.rd-center', icon(opts.icon, 40, { frame: 'round' })));
      box.appendChild(h('h2.rd-modal__title', opts.title));
      if (opts.text) box.appendChild(h('p.rd-modal__text', opts.text));
    }
    if (opts.body) box.appendChild(opts.body);
    const actions = h('div.rd-modal__actions');
    const host = h('div.rd-modalhost', { class: bare ? 'rd-modalhost--bare' : undefined }, box);
    const entry: OpenModal = {
      host,
      opts,
      open: true,
      close: () => {
        if (!entry.open) return;
        entry.open = false;
        const i = this.stack.indexOf(entry);
        if (i >= 0) this.stack.splice(i, 1);
        leave(host, this.animate());
      },
    };
    for (const a of opts.actions) {
      actions.appendChild(
        button({
          label: a.label,
          variant: a.variant ?? 'secondary',
          onClick: () => {
            if (a.run?.() === false) return;
            entry.close();
          },
        }),
      );
    }
    if (!bare) box.appendChild(actions);
    this.stack.push(entry);
    this.layer.appendChild(host);
    enter(host, this.animate());
    return {
      close: entry.close,
      get open() {
        return entry.open;
      },
    };
  }

  confirm(opts: ConfirmOptions): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      let done = false;
      const finish = (v: boolean): void => {
        if (done) return;
        done = true;
        resolve(v);
      };
      this.open({
        title: opts.title,
        text: opts.text,
        danger: opts.danger,
        actions: [
          { label: opts.cancel ?? 'Abbrechen', variant: 'ghost', run: () => finish(false) },
          { label: opts.ok ?? 'Bestätigen', variant: opts.danger ? 'danger' : 'primary', run: () => finish(true) },
        ],
        onDismiss: () => finish(false),
      });
    });
  }

  /** Back / Escape: dismiss the top modal. Returns true when a modal was open. */
  back(): boolean {
    const top = this.stack[this.stack.length - 1];
    if (!top) return false;
    if (top.opts.onDismiss?.() === false) return true;
    top.close();
    return true;
  }

  clear(): void {
    for (const m of this.stack.slice()) {
      m.opts.onDismiss?.();
      m.close();
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
export class SheetLayer {
  private current: { host: HTMLElement; close(): void } | null = null;

  constructor(
    private readonly layer: HTMLElement,
    private readonly animate: () => boolean,
  ) {}

  get open(): boolean {
    return this.current !== null;
  }

  show(opts: SheetOptions): () => void {
    this.current?.close();
    const head = h('div.rd-sheet__head');
    if (typeof opts.icon === 'string') head.appendChild(icon(opts.icon, 48, { frame: opts.iconFrame ?? 'ability', rarity: opts.rarity }));
    else if (opts.icon) head.appendChild(opts.icon);
    head.appendChild(
      h(
        'div.rd-grow',
        h('div.rd-sheet__title', { class: opts.rarity ? `rd-rarity-${opts.rarity}` : undefined }, opts.title),
        opts.sub ? h('div.rd-sheet__sub', opts.sub) : null,
      ),
    );
    if (opts.rarity) head.appendChild(badge(RARITY_NAMES[opts.rarity], { rarity: opts.rarity }));

    const body = h('div.rd-scroll.rd-sheet__scroll');
    if (typeof opts.body === 'string') body.appendChild(h('div.rd-sheet__body', opts.body));
    else append(body, opts.body);
    if (opts.stats && opts.stats.length) {
      body.appendChild(h('div.rd-sheet__stats', ...opts.stats.map((s) => h('span.rd-chip', h('span.rd-dim', s.label), ' ', s.value))));
    }

    const grip = h('div.rd-sheet__grip');
    const sheet = h('div.rd-panel.rd-sheet', { role: 'dialog', aria: { label: opts.title } }, grip, head, body);
    const host = h('div.rd-sheethost', sheet);
    let open = true;
    const close = (): void => {
      if (!open) return;
      open = false;
      if (this.current === entry) this.current = null;
      leave(host, this.animate(), 200);
    };
    const entry = { host, close };

    if (opts.actions && opts.actions.length) {
      sheet.appendChild(
        h(
          'div.rd-sheet__actions',
          ...opts.actions.map((a) =>
            button({
              label: a.label,
              variant: a.variant ?? 'secondary',
              onClick: () => {
                if (a.run?.() === false) return;
                close();
              },
            }),
          ),
        ),
      );
    }

    // tap on the dimmed area closes; swipe down on the sheet closes
    host.addEventListener('click', (e) => {
      if (e.target === host) close();
    });
    let startY = -1;
    sheet.addEventListener('pointerdown', (e) => {
      if (body.contains(e.target as Node) && body.scrollHeight > body.clientHeight) return;
      startY = e.clientY;
    });
    sheet.addEventListener('pointermove', (e) => {
      if (startY < 0) return;
      const dy = e.clientY - startY;
      if (dy > 0) sheet.style.transform = `translateY(${dy}px)`;
    });
    const end = (e: PointerEvent): void => {
      if (startY < 0) return;
      const dy = e.clientY - startY;
      startY = -1;
      sheet.style.transform = '';
      if (dy > 48) close();
    };
    sheet.addEventListener('pointerup', end);
    sheet.addEventListener('pointercancel', end);

    this.current = entry;
    this.layer.appendChild(host);
    enter(host, this.animate());
    return close;
  }

  back(): boolean {
    if (!this.current) return false;
    this.current.close();
    return true;
  }

  clear(): void {
    this.current?.close();
  }
}
