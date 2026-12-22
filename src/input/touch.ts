/**
 * Touch layer: floating / fixed joystick on the movement side and the action cluster on the other.
 *
 * Every control handles its own pointer (Pointer Events + per-pointer capture), so the joystick and several
 * buttons can be held at the same time. Buttons react on pointerdown — never on click. Nothing in here runs
 * per frame: the DOM is touched only from pointer events, layout passes and context changes.
 */
import type { ControlSettings } from '../save/schema';
import type { ActionCore } from './core';
import { createLayoutMap, resolveLayout, type LayoutMap, type Rect } from './layout';
import { hudScale } from './scale';
import { createStick, screenToWorld, stickEnd, stickMove, stickStart, type StickConfig, type StickState } from './stick';
import { BUTTON_IDS, CONTROL_NAMES, type ButtonId, type ControlId, type InputContext } from './types';

interface ButtonView {
  id: ButtonId;
  el: HTMLElement;
  face: HTMLElement;
  pointerId: number;
  /** Press origin (client px) — the reference point of a manual-aim drag. */
  sx: number;
  sy: number;
  hidden: boolean;
}

export interface TouchOptions {
  root: HTMLElement;
  core: ActionCore;
  yaw(): number;
  now(): number;
  /** Called on every accepted touch (device tracking, audio unlock). */
  activity(): void;
}

/** Fraction of the screen width (from the movement side) in which a touch starts the joystick. */
export const STICK_ZONE = 0.45;
/** Knob travel of the joystick as a fraction of its diameter. */
const STICK_TRAVEL = 0.42;
/** Extra reach around a fixed joystick base, in px. */
const FIXED_REACH = 28;

function div(cls: string): HTMLDivElement {
  const el = document.createElement('div');
  el.className = cls;
  return el;
}

export class TouchControls {
  readonly el = div('rdi-root');
  readonly stick: StickState = createStick();
  readonly layout: LayoutMap = createLayoutMap();
  /** Safe area in layer coordinates (measured on relayout). */
  readonly safe: Rect = { x: 0, y: 0, w: 0, h: 0 };
  /** Mouse aim (desktop): unit direction from the screen centre to the cursor while the attack button is held. */
  readonly mouseAim = { active: false, sx: 0, sy: 0 };

  private readonly probe = div('rdi-probe');
  private readonly mouse = div('rdi-mouse');
  private readonly zone = div('rdi-zone');
  private readonly stickEl = div('rdi-stick');
  private readonly knob = div('rdi-stick__knob');
  private readonly stickFace = div('rdi-stick__base');
  private readonly buttons = {} as Record<ButtonId, ButtonView>;
  private readonly stickCfg: StickConfig = { radius: STICK_TRAVEL * 100, deadzone: 0.12, follow: true };
  private readonly world = { x: 0, y: 0 };
  private settings: ControlSettings | null = null;
  private ox = 0;
  private oy = 0;
  private width = 0;
  private height = 0;
  /** Global HUD scale the current layout was resolved with. */
  hud = 1;
  private fixed = false;
  private mousePointer = -1;
  private mouseButton: ButtonId | null = null;
  private lastPrompt: string | null | undefined = undefined;
  private lastDowned = false;
  private disposed = false;
  /** Fingers that were on the glass when the controls were switched off (-1 = none); see suspend(). */
  private readonly resting = { stick: -1, cx: 0, cy: 0, x: 0, y: 0, attack: -1 };
  /** The stick was taken up by resume(), not by a touch: a new touch in the zone may replace it. */
  private resumed = false;
  private readonly unlisten: (() => void)[] = [];

  constructor(private readonly o: TouchOptions) {
    const el = this.el;
    el.dataset.allowTouch = '';
    el.append(this.probe, this.mouse, this.zone, this.stickEl);
    this.stickEl.append(this.stickFace, this.knob);
    this.stickEl.dataset.control = 'stick';
    this.listen(this.zone, 'pointerdown', this.onStickDown);
    this.listen(this.zone, 'pointermove', this.onStickMove);
    this.listen(this.zone, 'pointerup', this.onStickUp);
    this.listen(this.zone, 'pointercancel', this.onStickUp);
    this.listen(this.zone, 'lostpointercapture', this.onStickUp);
    this.listen(this.mouse, 'pointerdown', this.onMouseDown);
    this.listen(this.mouse, 'pointermove', this.onMouseMove);
    this.listen(this.mouse, 'pointerup', this.onMouseUp);
    this.listen(this.mouse, 'pointercancel', this.onMouseUp);
    this.listen(this.mouse, 'contextmenu', (e) => e.preventDefault());

    for (const id of BUTTON_IDS) {
      const b = div('rdi-btn');
      b.dataset.control = id;
      b.setAttribute('aria-label', CONTROL_NAMES[id]);
      const face = div('rdi-btn__face');
      b.appendChild(face);
      const view: ButtonView = { id, el: b, face, pointerId: -1, sx: 0, sy: 0, hidden: false };
      this.buttons[id] = view;
      this.listen(b, 'pointerdown', (e) => this.onButtonDown(view, e as PointerEvent));
      this.listen(b, 'pointermove', (e) => this.onButtonMove(view, e as PointerEvent));
      this.listen(b, 'pointerup', (e) => this.onButtonUp(view, e as PointerEvent, false));
      this.listen(b, 'pointercancel', (e) => this.onButtonUp(view, e as PointerEvent, true));
      this.listen(b, 'lostpointercapture', (e) => this.onButtonUp(view, e as PointerEvent, true));
      this.listen(b, 'contextmenu', (e) => e.preventDefault());
      el.appendChild(b);
    }
    this.setVisible('interact', false);
    o.root.appendChild(el);
  }

  private listen(target: EventTarget, type: string, fn: (e: Event) => void): void {
    target.addEventListener(type, fn, { passive: false });
    this.unlisten.push(() => target.removeEventListener(type, fn));
  }

  face(id: ControlId): HTMLElement | null {
    if (id === 'stick') return this.stickFace;
    return this.buttons[id]?.face ?? null;
  }

  control(id: ControlId): HTMLElement | null {
    if (id === 'stick') return this.stickEl;
    return this.buttons[id]?.el ?? null;
  }

  // ── layout ─────────────────────────────────────────────────────────────────
  /** Measure the layer + safe area and place every control. The only place that reads layout. */
  apply(settings: ControlSettings): void {
    if (this.disposed) return;
    this.settings = settings;
    // layout boxes, not getBoundingClientRect(): the screen may still be inside its enter transition (transform)
    const probe = this.probe;
    this.width = this.el.clientWidth;
    this.height = this.el.clientHeight;
    this.measureOrigin();
    const s = this.safe;
    // environments without layout report empty boxes: fall back to the layer box
    const has = probe.offsetWidth > 0 && probe.offsetHeight > 0;
    s.x = has ? probe.offsetLeft : 0;
    s.y = has ? probe.offsetTop : 0;
    s.w = has ? probe.offsetWidth : this.width;
    s.h = has ? probe.offsetHeight : this.height;
    this.hud = hudScale(this.width, this.height, settings);
    resolveLayout(settings, s, this.layout, this.hud);

    this.fixed = settings.joystickMode === 'fixed';
    const sens = Math.max(0.5, Math.min(1.5, settings.sensitivity || 1));
    const size = this.layout.stick.size;
    this.stickCfg.radius = Math.max(18, (size * STICK_TRAVEL) / sens);
    this.stickCfg.deadzone = settings.joystickDeadzone;
    this.stickCfg.follow = !this.fixed;

    const el = this.el;
    el.style.setProperty('--rdi-opacity', String(Math.max(0.25, Math.min(1, settings.buttonOpacity))));
    el.classList.toggle('is-left', settings.leftHanded);
    el.classList.toggle('is-fixed', this.fixed);
    this.stickEl.style.setProperty('--size', `${size.toFixed(1)}px`);
    if (!this.stick.active) this.placeStick(this.layout.stick.x, this.layout.stick.y, 0, 0);
    for (const id of BUTTON_IDS) {
      const p = this.layout[id];
      const b = this.buttons[id].el;
      b.style.setProperty('--size', `${p.size.toFixed(1)}px`);
      b.style.transform = `translate3d(${(p.x - p.size / 2).toFixed(1)}px,${(p.y - p.size / 2).toFixed(1)}px,0)`;
    }
    this.setVisible('potion', settings.showPotionButton && !this.potionHidden);
  }

  /** Client position of the layer (pointer events → layer coordinates). */
  private measureOrigin(): void {
    const r = this.el.getBoundingClientRect();
    this.ox = r.left;
    this.oy = r.top;
  }

  private potionHidden = false;

  private placeStick(cx: number, cy: number, kx: number, ky: number): void {
    this.stickEl.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0)`;
    this.knob.style.transform = `translate3d(${kx.toFixed(1)}px,${ky.toFixed(1)}px,0)`;
  }

  setVisible(id: ButtonId, on: boolean): void {
    const b = this.buttons[id];
    if (b.hidden === !on) return;
    b.hidden = !on;
    b.el.classList.toggle('is-hidden', !on);
    if (!on && b.pointerId !== -1) this.dropButton(b, true);
  }

  /** Called every frame by the HUD — compares before touching the DOM. */
  setContext(c: InputContext): void {
    if (c.interactPrompt !== this.lastPrompt) {
      this.lastPrompt = c.interactPrompt;
      this.setVisible('interact', c.interactPrompt !== null);
    }
    const slots = c.slots;
    if (slots.length >= 6) {
      this.setVisible('skill1', (slots[1] as (typeof slots)[number]).ability !== '');
      this.setVisible('skill2', (slots[2] as (typeof slots)[number]).ability !== '');
      this.setVisible('skill3', (slots[3] as (typeof slots)[number]).ability !== '');
      this.setVisible('ultimate', (slots[5] as (typeof slots)[number]).ability !== '');
    }
    this.setVisible('soul', c.soulHidden !== true);
    const potionHidden = c.potionHidden === true;
    if (potionHidden !== this.potionHidden) {
      this.potionHidden = potionHidden;
      this.setVisible('potion', (this.settings?.showPotionButton ?? true) && !potionHidden);
    }
    const downed = c.downed === true;
    if (downed !== this.lastDowned) {
      this.lastDowned = downed;
      this.el.classList.toggle('is-downed', downed);
    }
  }

  // ── joystick ───────────────────────────────────────────────────────────────
  private onStickDown = (ev: Event): void => {
    const e = ev as PointerEvent;
    const s = this.stick;
    if (!this.o.core.enabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (s.active && !this.resumed) return;
    this.measureOrigin();
    const x = e.clientX - this.ox;
    const y = e.clientY - this.oy;
    const home = this.layout.stick;
    let bx = x;
    let by = y;
    if (this.fixed) {
      // fixed stick: only touches on / near the base take it
      const dx = x - home.x;
      const dy = y - home.y;
      const reach = home.size * 0.5 + FIXED_REACH;
      if (dx * dx + dy * dy > reach * reach) return;
      bx = home.x;
      by = home.y;
    } else {
      // keep the whole base on screen so the thumb always has travel in every direction
      const half = home.size / 2;
      if (this.width > home.size) bx = Math.max(half, Math.min(this.width - half, bx));
      if (this.height > home.size) by = Math.max(half, Math.min(this.height - half, by));
    }
    e.preventDefault();
    this.dropStick(); // a resumed one gives way
    try {
      this.zone.setPointerCapture(e.pointerId);
    } catch {
      // capture is best effort (synthetic events, old WebViews)
    }
    stickStart(s, this.stickCfg, e.pointerId, bx, by, x, y);
    this.stickEl.classList.add('is-active');
    this.placeStick(s.cx, s.cy, s.kx, s.ky);
    this.o.activity();
  };

  private onStickMove = (ev: Event): void => {
    const e = ev as PointerEvent;
    const s = this.stick;
    if (!s.active || e.pointerId !== s.pointerId) return;
    e.preventDefault();
    stickMove(s, this.stickCfg, e.clientX - this.ox, e.clientY - this.oy);
    this.placeStick(s.cx, s.cy, s.kx, s.ky);
  };

  private onStickUp = (ev: Event): void => {
    const e = ev as PointerEvent;
    if (!this.stick.active || e.pointerId !== this.stick.pointerId) return;
    this.dropStick();
  };

  private dropStick(): void {
    const s = this.stick;
    if (!s.active) return;
    const id = s.pointerId;
    stickEnd(s);
    this.resumed = false;
    try {
      this.zone.releasePointerCapture(id);
    } catch {
      // already released
    }
    this.stickEl.classList.remove('is-active');
    this.placeStick(this.layout.stick.x, this.layout.stick.y, 0, 0);
  }

  // ── buttons ────────────────────────────────────────────────────────────────
  private onButtonDown(b: ButtonView, e: PointerEvent): void {
    if (b.pointerId !== -1 || b.hidden) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const result = this.o.core.press(b.id, this.o.now(), true);
    if (result === 'ignored') return;
    b.pointerId = e.pointerId;
    b.sx = e.clientX;
    b.sy = e.clientY;
    try {
      b.el.setPointerCapture(e.pointerId);
    } catch {
      // best effort
    }
    b.el.classList.add('is-down');
    if (result === 'aiming') b.el.classList.add('is-aiming');
    this.o.activity();
  }

  private onButtonMove(b: ButtonView, e: PointerEvent): void {
    if (e.pointerId !== b.pointerId) return;
    e.preventDefault();
    this.o.core.drag(b.id, e.clientX - b.sx, e.clientY - b.sy);
  }

  private onButtonUp(b: ButtonView, e: PointerEvent, cancelled: boolean): void {
    if (e.pointerId !== b.pointerId) return;
    this.dropButton(b, cancelled);
  }

  private dropButton(b: ButtonView, cancelled: boolean): void {
    const id = b.pointerId;
    b.pointerId = -1;
    const core = this.o.core;
    const drag = core.dragOf(b.id);
    if (drag.active) screenToWorld(drag.sx, drag.sy, this.o.yaw(), this.world);
    else this.world.x = this.world.y = 0;
    core.release(b.id, cancelled, this.world.x, this.world.y);
    try {
      b.el.releasePointerCapture(id);
    } catch {
      // already released
    }
    b.el.classList.remove('is-down', 'is-aiming');
  }

  // ── mouse on the world (desktop testing): left = attack towards the cursor, right = dash ──
  private onMouseDown = (ev: Event): void => {
    const e = ev as PointerEvent;
    if (e.pointerType !== 'mouse' || this.mousePointer !== -1) return;
    const id: ButtonId | null = e.button === 0 ? 'attack' : e.button === 2 ? 'dash' : null;
    if (!id) return;
    e.preventDefault();
    if (this.o.core.press(id, this.o.now(), false) === 'ignored') return;
    this.measureOrigin();
    this.mousePointer = e.pointerId;
    this.mouseButton = id;
    try {
      this.mouse.setPointerCapture(e.pointerId);
    } catch {
      // best effort
    }
    if (id === 'attack') this.aimMouse(e);
    this.o.activity();
  };

  private onMouseMove = (ev: Event): void => {
    const e = ev as PointerEvent;
    if (e.pointerId === this.mousePointer && this.mouseButton === 'attack') this.aimMouse(e);
  };

  private onMouseUp = (ev: Event): void => {
    const e = ev as PointerEvent;
    if (e.pointerId !== this.mousePointer) return;
    this.dropMouse(false);
  };

  private aimMouse(e: PointerEvent): void {
    const dx = e.clientX - this.ox - this.width / 2;
    const dy = e.clientY - this.oy - this.height / 2;
    const len = Math.sqrt(dx * dx + dy * dy);
    const m = this.mouseAim;
    m.active = len > 12;
    m.sx = len > 0 ? dx / len : 0;
    m.sy = len > 0 ? dy / len : 0;
  }

  private dropMouse(cancelled: boolean): void {
    if (this.mousePointer === -1 || !this.mouseButton) return;
    this.o.core.release(this.mouseButton, cancelled);
    this.mousePointer = -1;
    this.mouseButton = null;
    this.mouseAim.active = false;
  }

  // ── fingers that stay on the glass while the controls are off ──────────────
  /**
   * Switched off (pause, dialog, panel): release everything like reset(), but remember a thumb on the stick and a
   * finger on the attack button. While the controls are off their pointers are followed on the window; whoever is
   * still down when they come back continues without lifting the finger.
   */
  suspend(): void {
    const s = this.stick;
    const stick = s.active ? s.pointerId : -1;
    const { cx, cy, kx, ky } = s;
    const attack = this.buttons.attack.pointerId;
    this.reset();
    if (stick === -1 && attack === -1) return;
    const r = this.resting;
    r.stick = stick;
    r.cx = cx;
    r.cy = cy;
    r.x = cx + kx;
    r.y = cy + ky;
    r.attack = attack;
    window.addEventListener('pointermove', this.onRestingMove, true);
    window.addEventListener('pointerup', this.onRestingUp, true);
    window.addEventListener('pointercancel', this.onRestingUp, true);
  }

  /** The controls are on again. */
  resume(): void {
    const { stick, cx, cy, x, y, attack } = this.resting;
    this.forgetResting();
    if (stick !== -1 && !this.stick.active && this.capture(this.zone, stick)) {
      stickStart(this.stick, this.stickCfg, stick, cx, cy, x, y);
      this.resumed = true;
      this.stickEl.classList.add('is-active');
      this.placeStick(this.stick.cx, this.stick.cy, this.stick.kx, this.stick.ky);
    }
    const b = this.buttons.attack;
    if (attack !== -1 && b.pointerId === -1 && this.capture(b.el, attack)) {
      if (this.o.core.press('attack', this.o.now(), false) === 'ignored') return;
      b.pointerId = attack;
      b.el.classList.add('is-down');
    }
  }

  /** Capture a pointer again; false when the browser no longer knows it (the finger is gone after all). */
  private capture(el: HTMLElement, pointerId: number): boolean {
    try {
      el.setPointerCapture(pointerId);
    } catch (err) {
      return (err as Error | null)?.name !== 'NotFoundError';
    }
    return true;
  }

  private onRestingMove = (e: PointerEvent): void => {
    const r = this.resting;
    if (e.pointerId !== r.stick) return;
    r.x = e.clientX - this.ox;
    r.y = e.clientY - this.oy;
  };

  private onRestingUp = (e: PointerEvent): void => {
    const r = this.resting;
    if (e.pointerId === r.stick) r.stick = -1;
    if (e.pointerId === r.attack) r.attack = -1;
    if (r.stick === -1 && r.attack === -1) this.forgetResting();
  };

  private forgetResting(): void {
    this.resting.stick = this.resting.attack = -1;
    window.removeEventListener('pointermove', this.onRestingMove, true);
    window.removeEventListener('pointerup', this.onRestingUp, true);
    window.removeEventListener('pointercancel', this.onRestingUp, true);
  }

  /** Release everything (blur, visibility change). Nothing is cast, no finger is remembered. */
  reset(): void {
    this.forgetResting();
    this.dropStick();
    for (const id of BUTTON_IDS) {
      const b = this.buttons[id];
      if (b.pointerId !== -1) this.dropButton(b, true);
    }
    this.dropMouse(true);
  }

  /** Number of pointers currently owned by controls (tests / diagnostics). */
  get activePointers(): number {
    let n = this.stick.active ? 1 : 0;
    for (const id of BUTTON_IDS) if (this.buttons[id].pointerId !== -1) n++;
    if (this.mousePointer !== -1) n++;
    return n;
  }

  dispose(): void {
    if (this.disposed) return;
    this.reset();
    this.disposed = true;
    for (const fn of this.unlisten) fn();
    this.unlisten.length = 0;
    this.el.remove();
  }
}
