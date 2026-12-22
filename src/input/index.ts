/**
 * Input system: touch joystick + action cluster, keyboard / mouse and gamepad behind one interface.
 *
 *   const input = createInput({ root: hudElement, ctx });
 *   input.onCommand((cmd) => client.command(cmd));
 *   // per frame:  input.sample(playerInput); client.setInput(playerInput);
 *
 * See types.ts for how held buttons and discrete commands are split, docs/UI_GUIDE.md §12 for the API.
 */
import './input.css';
import type { AppContext } from '../app/api';
import type { ControlSettings } from '../save/schema';
import { Emitter, type Unsubscribe } from '../shared/emitter';
import type { PlayerCommand, PlayerInput } from '../sim/api';
import { ActionCore } from './core';
import { GamepadInput } from './gamepad';
import { HAPTIC, vibrate } from './haptics';
import { Keyboard } from './keyboard';
import { screenToWorld } from './stick';
import { TouchControls } from './touch';
import type { ButtonId, ControlId, InputContext, InputDevice, InputSystem, PickTarget, UiAction } from './types';

export * from './types';
export { ActionCore, ATTACK_HOLD_MS, ATTACK_LATCH_MS, AIM_THRESHOLD_PX, AIM_FULL_PX, BUTTON_SLOT } from './core';
export { applyDeadzone, createStick, screenToWorld, stickEnd, stickMove, stickStart, type StickConfig, type StickState } from './stick';
export { DEFAULT_LAYOUT, MIN_SIZE, MIN_TOUCH, SCALE_MAX, SCALE_MIN, createLayoutMap, defaultEntry, defaultPlacement, resolveLayout, resolvePlacement, sanitizeEntry, toEntry, type LayoutEntry, type LayoutMap, type Placement, type Rect } from './layout';
export { HUD_REF_HEIGHT, HUD_SCALE_MAX, HUD_SCALE_MIN, HUD_USER_MAX, HUD_USER_MIN, hudScale, userHudScale, viewportScale } from './scale';
export { KEY_ACTIONS, KEY_BUTTONS, buttonForKey } from './keyboard';
export { PAD_ACTIONS, PAD_BUTTONS } from './gamepad';
export { HAPTIC, hapticsSupported, vibrate } from './haptics';

export interface InputOptions {
  root: HTMLElement;
  ctx: AppContext;
  /** Clock in ms (tests). Default: performance.now(). */
  now?: () => number;
}

interface Events {
  command: PlayerCommand;
  action: UiAction;
}

class InputImpl implements InputSystem {
  private readonly events = new Emitter<Events>();
  private readonly core: ActionCore;
  private readonly touch: TouchControls;
  private readonly keys: Keyboard;
  private readonly pad: GamepadInput;
  private readonly now: () => number;
  private readonly cleanup: (() => void)[] = [];
  private readonly world = { x: 0, y: 0 };
  private haptics = true;
  private _enabled = true;
  private _device: InputDevice = 'touch';
  private disposed = false;
  private layoutQueued = false;

  constructor(private readonly o: InputOptions) {
    this.now = o.now ?? (() => performance.now());
    const ctx = o.ctx;
    this.core = new ActionCore({
      emit: (cmd) => this.events.emit('command', cmd),
      feedback: (kind, id) => this.feedback(kind, id),
    });
    const yaw = (): number => ctx.renderer.camera.yaw || 0;
    this.touch = new TouchControls({ root: o.root, core: this.core, yaw, now: this.now, activity: () => this.touched('touch') });
    this.keys = new Keyboard({ core: this.core, now: this.now, action: (a) => this.events.emit('action', a), activity: () => this.touched('keyboard') });
    this.pad = new GamepadInput({ core: this.core, now: this.now, action: (a) => this.events.emit('action', a), activity: () => this.touched('gamepad') });

    const reset = (): void => this.reset();
    const onVisibility = (): void => {
      if (document.visibilityState !== 'visible') this.reset();
    };
    const relayout = (): void => this.queueLayout();
    window.addEventListener('blur', reset);
    window.addEventListener('pagehide', reset);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('resize', relayout);
    window.addEventListener('orientationchange', relayout);
    window.visualViewport?.addEventListener('resize', relayout);
    this.cleanup.push(() => {
      window.removeEventListener('blur', reset);
      window.removeEventListener('pagehide', reset);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', relayout);
      window.removeEventListener('orientationchange', relayout);
      window.visualViewport?.removeEventListener('resize', relayout);
    });
    this.cleanup.push(
      ctx.profile.on('change', (c) => {
        if (c.what === 'settings' || c.what === 'all') this.relayout();
      }),
    );
    this.relayout();
  }

  private get settings(): ControlSettings {
    return this.o.ctx.profile.profile.settings.controls;
  }

  get el(): HTMLElement {
    return this.touch.el;
  }
  get aim(): ActionCore['aim'] {
    return this.core.aim;
  }
  get enabled(): boolean {
    return this._enabled;
  }
  get device(): InputDevice {
    return this._device;
  }

  private touched(device: InputDevice): void {
    this._device = device;
    const audio = this.o.ctx.audio;
    if (!audio.unlocked) void audio.unlock().catch(() => undefined);
  }

  private feedback(kind: 'press' | 'denied' | 'cast' | 'ultimate', id: ButtonId): void {
    if (kind === 'press') vibrate(this.haptics, HAPTIC.press);
    else if (kind === 'denied') {
      vibrate(this.haptics, HAPTIC.denied);
      const el = this.touch.control(id);
      if (el) {
        // restart the CSS shake without reading layout
        el.classList.remove('is-denied');
        requestAnimationFrame(() => el.classList.add('is-denied'));
      }
    } else if (kind === 'ultimate') vibrate(this.haptics, HAPTIC.ultimate);
  }

  haptic(pattern: number | number[]): void {
    vibrate(this.haptics, pattern);
  }

  sample(out: PlayerInput): void {
    out.seq = (out.seq + 1) | 0;
    if (!this._enabled) {
      out.mx = out.my = out.ax = out.ay = 0;
      out.buttons = 0;
      return;
    }
    const pad = this.pad;
    pad.poll();
    const touch = this.touch;
    const keys = this.keys;
    // movement: the strongest device wins (they are never mixed, so diagonals keep length <= 1)
    let sx = touch.stick.x;
    let sy = touch.stick.y;
    let best = sx * sx + sy * sy;
    let m = keys.x * keys.x + keys.y * keys.y;
    if (m > best) {
      best = m;
      sx = keys.x;
      sy = keys.y;
    }
    m = pad.x * pad.x + pad.y * pad.y;
    if (m > best) {
      sx = pad.x;
      sy = pad.y;
    }
    const yaw = this.o.ctx.renderer.camera.yaw || 0;
    const w = this.world;
    screenToWorld(sx, sy, yaw, w);
    out.mx = w.x;
    out.my = w.y;

    // aim: skill drag > gamepad right stick > mouse cursor while attacking
    const aim = this.core.aim;
    let ax = 0;
    let ay = 0;
    let continuous = false;
    if (aim.active) {
      ax = aim.sx;
      ay = aim.sy;
    } else if (pad.aimActive) {
      ax = pad.aimX;
      ay = pad.aimY;
      continuous = true;
    } else if (touch.mouseAim.active) {
      ax = touch.mouseAim.sx;
      ay = touch.mouseAim.sy;
      continuous = true;
    }
    if (ax !== 0 || ay !== 0) screenToWorld(ax, ay, yaw, w);
    else w.x = w.y = 0;
    out.ax = w.x;
    out.ay = w.y;
    this.core.setAimOverride(continuous, w.x, w.y);
    out.buttons = this.core.buttons(this.now());
  }

  onCommand(fn: (cmd: PlayerCommand) => void): Unsubscribe {
    return this.events.on('command', fn);
  }
  onAction(fn: (action: UiAction) => void): Unsubscribe {
    return this.events.on('action', fn);
  }

  setEnabled(on: boolean): void {
    if (on === this._enabled) return;
    this._enabled = on;
    if (!on) {
      this.touch.suspend();
      this.neutral();
    }
    this.core.enabled = on;
    this.touch.el.classList.toggle('is-off', !on);
    if (on) this.touch.resume();
  }

  setPicker(target: PickTarget | null): void {
    this.keys.picker = target;
    this.pad.picker = target;
  }

  setContext(c: InputContext): void {
    this.core.setContext(c);
    this.touch.setContext(c);
  }

  face(id: ControlId): HTMLElement | null {
    return this.touch.face(id);
  }
  control(id: ControlId): HTMLElement | null {
    return this.touch.control(id);
  }

  private queueLayout(): void {
    if (this.layoutQueued || this.disposed) return;
    this.layoutQueued = true;
    requestAnimationFrame(() => {
      this.layoutQueued = false;
      this.relayout();
    });
  }

  relayout(): void {
    if (this.disposed) return;
    const s = this.settings;
    this.haptics = s.haptics;
    this.core.manualAim = s.manualAim;
    this.core.autoAttack = s.autoAttack;
    this.touch.apply(s);
  }

  /** Everything neutral: stick centred, nothing held, no aim. */
  private reset(): void {
    this.touch.reset();
    this.neutral();
  }

  private neutral(): void {
    this.keys.reset();
    this.pad.reset();
    this.core.releaseAll();
  }

  dispose(): void {
    if (this.disposed) return;
    this.reset();
    this.disposed = true;
    for (const fn of this.cleanup) fn();
    this.touch.dispose();
    this.keys.dispose();
    this.pad.dispose();
    this.events.clear();
  }
}

export function createInput(opts: InputOptions): InputSystem {
  return new InputImpl(opts);
}
