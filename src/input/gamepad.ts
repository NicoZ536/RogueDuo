/**
 * Gamepad API (standard mapping), polled from InputSystem.sample():
 *   left stick move · right stick manual aim · A attack (hold) · B dash · X / Y / RB skills 1–3 · RT ultimate ·
 *   LB potion · LT soul act · D-pad up interact (hold) · Start pause · Back map · D-pad right inventory.
 */
import type { ActionCore } from './core';
import { applyDeadzone } from './stick';
import type { ButtonId, UiAction } from './types';

/** Standard-mapping button index → action button. */
export const PAD_BUTTONS: readonly (ButtonId | null)[] = ['attack', 'dash', 'skill1', 'skill2', 'potion', 'skill3', 'soul', 'ultimate', null, null, null, null, 'interact'];
export const PAD_ACTIONS: Partial<Record<number, UiAction>> = { 9: 'pause', 8: 'map', 15: 'inventory' };

const STICK_DEADZONE = 0.18;

export interface GamepadOptions {
  core: ActionCore;
  now(): number;
  action(a: UiAction): void;
  activity(): void;
}

export class GamepadInput {
  /** Movement / aim in screen axes. */
  x = 0;
  y = 0;
  aimActive = false;
  aimX = 0;
  aimY = 0;
  /** Number of connected pads (0 = poll() is a no-op). */
  connected = 0;

  private prev = 0;
  private readonly tmp = { x: 0, y: 0, mag: 0 };

  constructor(private readonly o: GamepadOptions) {
    if (typeof window === 'undefined') return;
    window.addEventListener('gamepadconnected', this.onConnect);
    window.addEventListener('gamepaddisconnected', this.onDisconnect);
  }

  private onConnect = (): void => {
    this.connected++;
  };
  private onDisconnect = (): void => {
    this.connected = Math.max(0, this.connected - 1);
    if (this.connected === 0) this.reset();
  };

  /** Read the first connected pad. Only called while a pad is connected (getGamepads() allocates in some browsers). */
  poll(): void {
    if (this.connected === 0 || typeof navigator.getGamepads !== 'function') return;
    const pads = navigator.getGamepads();
    let pad: Gamepad | null = null;
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (p && p.connected) {
        pad = p;
        break;
      }
    }
    if (!pad) return;
    this.apply(pad.axes, pad.buttons);
  }

  /** Apply one pad state (separate from poll() for tests). */
  apply(axes: readonly number[], buttons: readonly { pressed: boolean; value?: number }[]): void {
    const t = this.tmp;
    applyDeadzone(axes[0] ?? 0, axes[1] ?? 0, 1, STICK_DEADZONE, t);
    this.x = t.x;
    this.y = t.y;
    applyDeadzone(axes[2] ?? 0, axes[3] ?? 0, 1, 0.35, t);
    this.aimActive = t.mag > 0;
    if (this.aimActive) {
      this.aimX = t.x / t.mag;
      this.aimY = t.y / t.mag;
    }
    let mask = 0;
    const n = Math.min(buttons.length, 16);
    for (let i = 0; i < n; i++) {
      const b = buttons[i];
      if (b && (b.pressed || (b.value ?? 0) > 0.5)) mask |= 1 << i;
    }
    const changed = mask ^ this.prev;
    if (changed !== 0) {
      const core = this.o.core;
      const now = this.o.now();
      for (let i = 0; i < n; i++) {
        const bit = 1 << i;
        if (!(changed & bit)) continue;
        const pressed = (mask & bit) !== 0;
        const id = PAD_BUTTONS[i];
        if (id) {
          if (pressed) core.press(id, now, false);
          else core.release(id, false);
        } else if (pressed) {
          const act = PAD_ACTIONS[i];
          if (act) this.o.action(act);
        }
      }
      this.prev = mask;
      this.o.activity();
    } else if (this.x !== 0 || this.y !== 0) {
      this.o.activity();
    }
  }

  reset(): void {
    this.x = this.y = 0;
    this.aimActive = false;
    this.prev = 0;
  }

  dispose(): void {
    if (typeof window === 'undefined') return;
    window.removeEventListener('gamepadconnected', this.onConnect);
    window.removeEventListener('gamepaddisconnected', this.onDisconnect);
  }
}
