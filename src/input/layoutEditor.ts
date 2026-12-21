/**
 * Control layout editor: a full-screen edit mode in which every touch control can be dragged, scaled (slider or
 * pinch) and reset. Positions are stored in `settings.controls.layout`, normalised to the safe area and always in
 * right-handed orientation (see layout.ts); every change is written through `ctx.profile.updateSettings`, so a
 * running input system re-places its controls live.
 *
 *   await openLayoutEditor(ctx);   // resolves when the player leaves the editor
 *
 * The editor is self-contained DOM (src/input must not import the UI package). The UI installs a host through
 * `setLayoutEditorHost` so the editor takes part in the modal stack / back handling; without a host it mounts
 * itself on top of the app root and handles Escape on its own.
 */
import './input.css';
import type { AppContext } from '../app/api';
import type { ControlSettings } from '../save/schema';
import { DEFAULT_LAYOUT, SCALE_MAX, SCALE_MIN, defaultEntry, resolvePlacement, sanitizeEntry, toEntry, type LayoutEntry, type Placement, type Rect } from './layout';
import { hudScale } from './scale';
import { CONTROL_IDS, CONTROL_NAMES, type ControlId } from './types';

export interface LayoutEditorHost {
  /** Show `el` full-screen. `requestClose` must be called when the host wants to dismiss it (back / Escape). */
  open(el: HTMLElement, requestClose: () => void): { close(): void };
}

let host: LayoutEditorHost | null = null;

/** Installed by the UI (modal stack). Pass null to fall back to the built-in host. */
export function setLayoutEditorHost(h: LayoutEditorHost | null): void {
  host = h;
}

const builtinHost: LayoutEditorHost = {
  open(el, requestClose) {
    const parent = document.querySelector('.rd-root') ?? document.body;
    parent.appendChild(el);
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      requestClose();
    };
    window.addEventListener('keydown', onKey, true);
    return {
      close() {
        window.removeEventListener('keydown', onKey, true);
        el.remove();
      },
    };
  },
};

/** Short captions inside the ghost controls. */
const CAPTIONS: Record<ControlId, string> = {
  stick: 'Bewegen',
  attack: 'Angriff',
  skill1: 'I',
  skill2: 'II',
  skill3: 'III',
  dash: 'Sprint',
  ultimate: 'Ulti',
  potion: 'Trank',
  soul: 'Seele',
  interact: 'Aktion',
};

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

/**
 * Editor state without DOM (unit-tested): the working copy of the layout entries and the operations on it.
 * All px values are in the coordinate space of the editor layer.
 */
export class LayoutEditorModel {
  readonly entries: Partial<Record<ControlId, LayoutEntry>> = {};
  selected: ControlId = 'attack';
  /** Global HUD scale of the edited screen (the view sets it when it measures). */
  hud = 1;
  private readonly tmp: Placement = { x: 0, y: 0, size: 0 };

  constructor(
    private readonly settings: () => ControlSettings,
    readonly safe: Rect,
  ) {
    this.load();
  }

  /** Re-read the stored entries (after an external settings change / reset). */
  load(): void {
    const stored = this.settings().layout ?? {};
    for (const id of CONTROL_IDS) {
      const e = sanitizeEntry(stored[id]);
      if (e) this.entries[id] = e;
      else delete this.entries[id];
    }
  }

  /** Settings view with the working entries applied (what resolvePlacement reads). */
  private view(): ControlSettings {
    const s = this.settings();
    return { ...s, layout: this.entries as ControlSettings['layout'] };
  }

  placement(id: ControlId, out: Placement = this.tmp): Placement {
    return resolvePlacement(id, this.view(), this.safe, out, this.hud);
  }

  /** Entry of a control, created from its default placement on first edit. */
  entry(id: ControlId): LayoutEntry {
    let e = this.entries[id];
    if (!e) {
      e = defaultEntry(id, this.settings(), this.safe, this.hud);
      this.entries[id] = e;
    }
    return e;
  }

  scaleOf(id: ControlId): number {
    return this.entries[id]?.scale ?? defaultEntry(id, this.settings(), this.safe, this.hud).scale;
  }

  /** Move a control so its centre is at (px, py); the result is clamped into the safe area. */
  moveTo(id: ControlId, px: number, py: number): void {
    const cur = this.entry(id);
    const size = this.placement(id).size;
    const half = size / 2;
    const s = this.safe;
    const x = s.w >= size ? Math.max(s.x + half, Math.min(s.x + s.w - half, px)) : px;
    const y = s.h >= size ? Math.max(s.y + half, Math.min(s.y + s.h - half, py)) : py;
    const next = toEntry(x, y, cur.scale, s, this.settings().leftHanded);
    cur.x = next.x;
    cur.y = next.y;
  }

  setScale(id: ControlId, scale: number): void {
    const cur = this.entry(id);
    cur.scale = Math.round(Math.max(SCALE_MIN, Math.min(SCALE_MAX, scale)) * 100) / 100;
    // a grown control may stick out of the safe area: pull it back in
    const p = this.placement(id);
    this.moveTo(id, p.x, p.y);
  }

  reset(id: ControlId): void {
    delete this.entries[id];
  }

  resetAll(): void {
    for (const id of CONTROL_IDS) delete this.entries[id];
  }

  get customised(): boolean {
    for (const id of CONTROL_IDS) if (this.entries[id]) return true;
    return false;
  }

  /** Plain object for settings.controls.layout. */
  toLayout(): ControlSettings['layout'] {
    const out: ControlSettings['layout'] = {};
    for (const id of CONTROL_IDS) {
      const e = this.entries[id];
      if (e) out[id] = { x: e.x, y: e.y, scale: e.scale };
    }
    return out;
  }
}

interface Ghost {
  id: ControlId;
  el: HTMLElement;
}

interface Drag {
  id: ControlId;
  pointerId: number;
  /** Offset of the grab point from the control centre. */
  ox: number;
  oy: number;
  /** Second pointer (pinch) or -1. */
  pinchId: number;
  px: number;
  py: number;
  qx: number;
  qy: number;
  startDist: number;
  startScale: number;
}

class LayoutEditorView {
  readonly el = el('div', 'rdi-edit');
  private readonly probe = el('div', 'rdi-probe');
  private readonly safeBox = el('div', 'rdi-edit__safe');
  private readonly stage = el('div', 'rdi-edit__stage');
  private readonly nameEl = el('span', 'rdi-edit__name');
  private readonly valueEl = el('span', 'rdi-edit__value');
  private readonly slider = el('input', 'rdi-edit__slider');
  private readonly resetBtn = el('button', 'rdi-edit__btn', 'Zurücksetzen');
  private readonly resetAllBtn = el('button', 'rdi-edit__btn', 'Alle zurücksetzen');
  private readonly doneBtn = el('button', 'rdi-edit__btn rdi-edit__btn--primary', 'Fertig');
  private readonly ghosts: Ghost[] = [];
  private readonly safe: Rect = { x: 0, y: 0, w: 0, h: 0 };
  private readonly model: LayoutEditorModel;
  private readonly tmp: Placement = { x: 0, y: 0, size: 0 };
  private drag: Drag | null = null;
  private ox = 0;
  private oy = 0;
  private dirty = false;
  private readonly cleanup: (() => void)[] = [];

  constructor(
    private readonly ctx: AppContext,
    private readonly done: () => void,
  ) {
    this.model = new LayoutEditorModel(() => ctx.profile.profile.settings.controls, this.safe);
    this.el.dataset.allowTouch = '';
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-label', 'Steuerung anpassen');

    this.slider.type = 'range';
    this.slider.min = String(SCALE_MIN);
    this.slider.max = String(SCALE_MAX);
    this.slider.step = '0.02';
    this.slider.setAttribute('aria-label', 'Größe');
    for (const b of [this.resetBtn, this.resetAllBtn, this.doneBtn]) b.type = 'button';

    const title = el('div', 'rdi-edit__title');
    title.append(el('span', 'rdi-edit__eyebrow', 'Steuerung anpassen'), this.nameEl);
    const size = el('label', 'rdi-edit__size');
    size.append(el('span', 'rdi-edit__sizelabel', 'Größe'), this.slider, this.valueEl);
    const bar = el('div', 'rdi-edit__bar');
    bar.append(title, size, this.resetBtn, this.resetAllBtn, this.doneBtn);
    const hint = el('p', 'rdi-edit__hint', 'Ziehe eine Taste an ihren Platz. Größe mit dem Regler oder mit zwei Fingern ändern.');

    this.el.append(this.probe, this.safeBox, this.stage, hint, bar);
    for (const id of CONTROL_IDS) {
      const g = el('div', id === 'stick' ? 'rdi-edit__ctl rdi-edit__ctl--stick' : 'rdi-edit__ctl');
      g.dataset.control = id;
      g.setAttribute('role', 'button');
      g.setAttribute('aria-label', CONTROL_NAMES[id]);
      g.appendChild(el('span', 'rdi-edit__cap', CAPTIONS[id]));
      this.stage.appendChild(g);
      this.ghosts.push({ id, el: g });
      this.on(g, 'pointerdown', (e) => this.onDown(id, e as PointerEvent));
    }
    this.on(this.el, 'pointerdown', (e) => this.onSecond(e as PointerEvent));
    this.on(this.el, 'pointermove', (e) => this.onMove(e as PointerEvent));
    this.on(this.el, 'pointerup', (e) => this.onUp(e as PointerEvent));
    this.on(this.el, 'pointercancel', (e) => this.onUp(e as PointerEvent));
    this.on(this.slider, 'input', () => {
      this.model.setScale(this.model.selected, Number(this.slider.value));
      this.dirty = true;
      this.paint();
    });
    this.on(this.slider, 'change', () => this.commit());
    this.on(this.resetBtn, 'click', () => {
      this.model.reset(this.model.selected);
      this.dirty = true;
      this.commit();
      this.paint();
    });
    this.on(this.resetAllBtn, 'click', () => {
      this.model.resetAll();
      this.dirty = true;
      this.commit();
      this.paint();
    });
    this.on(this.doneBtn, 'click', () => this.done());
    const relayout = (): void => this.measure();
    window.addEventListener('resize', relayout);
    window.visualViewport?.addEventListener('resize', relayout);
    this.cleanup.push(() => {
      window.removeEventListener('resize', relayout);
      window.visualViewport?.removeEventListener('resize', relayout);
    });
    this.cleanup.push(
      ctx.profile.on('change', (c) => {
        // someone else changed the settings (handedness, group scale): re-read unless we are mid-gesture
        if ((c.what === 'settings' || c.what === 'all') && !this.drag && !this.dirty) {
          this.model.load();
          this.paint();
        }
      }),
    );
  }

  private on(target: EventTarget, type: string, fn: (e: Event) => void): void {
    target.addEventListener(type, fn, { passive: false });
    this.cleanup.push(() => target.removeEventListener(type, fn));
  }

  /** Read the layer and safe-area boxes (once after mount and on resize) and place the ghosts. */
  measure(): void {
    const { el, probe } = this;
    const box = el.getBoundingClientRect();
    this.ox = box.left;
    this.oy = box.top;
    const s = this.safe;
    const has = probe.offsetWidth > 0 && probe.offsetHeight > 0;
    s.x = has ? probe.offsetLeft : 0;
    s.y = has ? probe.offsetTop : 0;
    s.w = has ? probe.offsetWidth : el.clientWidth;
    s.h = has ? probe.offsetHeight : el.clientHeight;
    this.model.hud = hudScale(el.clientWidth, el.clientHeight, this.ctx.profile.profile.settings.controls);
    this.paint();
  }

  private paint(): void {
    const m = this.model;
    const left = this.ctx.profile.profile.settings.controls.leftHanded;
    this.el.classList.toggle('is-left', left);
    for (const g of this.ghosts) {
      const p = m.placement(g.id, this.tmp);
      g.el.style.setProperty('--size', `${p.size.toFixed(1)}px`);
      g.el.style.transform = `translate3d(${(p.x - p.size / 2).toFixed(1)}px,${(p.y - p.size / 2).toFixed(1)}px,0)`;
      g.el.classList.toggle('is-selected', g.id === m.selected);
      g.el.classList.toggle('is-custom', m.entries[g.id] !== undefined);
    }
    this.nameEl.textContent = CONTROL_NAMES[m.selected];
    const scale = m.scaleOf(m.selected);
    this.slider.value = String(scale);
    this.valueEl.textContent = `${Math.round(scale * 100)} %`;
    this.resetBtn.disabled = m.entries[m.selected] === undefined;
    this.resetAllBtn.disabled = !m.customised;
  }

  private select(id: ControlId): void {
    this.model.selected = id;
  }

  private onDown(id: ControlId, e: PointerEvent): void {
    if (this.drag) return; // a second finger is handled as a pinch by onSecond
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    this.select(id);
    const p = this.model.placement(id, this.tmp);
    const x = e.clientX - this.ox;
    const y = e.clientY - this.oy;
    this.drag = { id, pointerId: e.pointerId, ox: x - p.x, oy: y - p.y, pinchId: -1, px: x, py: y, qx: 0, qy: 0, startDist: 0, startScale: this.model.scaleOf(id) };
    try {
      this.el.setPointerCapture(e.pointerId);
    } catch {
      // best effort
    }
    this.paint();
  }

  /** A second finger anywhere while a control is held starts a pinch on that control. */
  private onSecond(e: PointerEvent): void {
    const d = this.drag;
    if (!d || d.pinchId !== -1 || e.pointerId === d.pointerId || e.pointerType === 'mouse') return;
    if ((e.target as HTMLElement | null)?.closest?.('.rdi-edit__bar')) return;
    e.preventDefault();
    d.pinchId = e.pointerId;
    d.qx = e.clientX - this.ox;
    d.qy = e.clientY - this.oy;
    d.startDist = Math.max(24, Math.hypot(d.qx - d.px, d.qy - d.py));
    d.startScale = this.model.scaleOf(d.id);
    try {
      this.el.setPointerCapture(e.pointerId);
    } catch {
      // best effort
    }
  }

  private onMove(e: PointerEvent): void {
    const d = this.drag;
    if (!d) return;
    const x = e.clientX - this.ox;
    const y = e.clientY - this.oy;
    if (e.pointerId === d.pointerId) {
      d.px = x;
      d.py = y;
    } else if (e.pointerId === d.pinchId) {
      d.qx = x;
      d.qy = y;
    } else return;
    e.preventDefault();
    if (d.pinchId !== -1) {
      const dist = Math.hypot(d.qx - d.px, d.qy - d.py);
      this.model.setScale(d.id, d.startScale * (dist / d.startDist));
    } else {
      this.model.moveTo(d.id, d.px - d.ox, d.py - d.oy);
    }
    this.dirty = true;
    this.paint();
  }

  private onUp(e: PointerEvent): void {
    const d = this.drag;
    if (!d) return;
    if (e.pointerId === d.pinchId) {
      // pinch finger lifted: continue as a drag from the current centre
      d.pinchId = -1;
      const p = this.model.placement(d.id, this.tmp);
      d.ox = d.px - p.x;
      d.oy = d.py - p.y;
      return;
    }
    if (e.pointerId !== d.pointerId) return;
    this.drag = null;
    this.commit();
    this.paint();
  }

  /** Persist the working copy (live: the input system re-places its controls on the settings change). */
  private commit(): void {
    if (!this.dirty) return;
    const layout = this.model.toLayout();
    this.ctx.profile.updateSettings((s) => {
      s.controls.layout = layout;
    });
    this.dirty = false;
  }

  dispose(): void {
    this.drag = null;
    this.commit();
    for (const fn of this.cleanup) fn();
    this.cleanup.length = 0;
  }
}

let openEditor: Promise<void> | null = null;

/** Open the layout editor. Resolves when it is closed; calling it while open returns the same promise. */
export function openLayoutEditor(ctx: AppContext): Promise<void> {
  if (openEditor) return openEditor;
  openEditor = new Promise<void>((resolve) => {
    let handle: { close(): void } | null = null;
    let closed = false;
    const close = (): void => {
      if (closed) return;
      closed = true;
      view.dispose();
      handle?.close();
      openEditor = null;
      resolve();
    };
    const view = new LayoutEditorView(ctx, close);
    handle = (host ?? builtinHost).open(view.el, close);
    view.measure();
  });
  return openEditor;
}

/** Ids and defaults re-exported for the settings UI ("is the layout customised?"). */
export function hasCustomLayout(c: ControlSettings): boolean {
  if (!c.layout) return false;
  for (const id of CONTROL_IDS) if (sanitizeEntry(c.layout[id])) return true;
  return false;
}

export { DEFAULT_LAYOUT };
