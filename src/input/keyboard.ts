/**
 * Keyboard for desktop testing: WASD / arrows move, J or Space attack (hold), 1/2/3 or K/L/Ö skills, Shift dash,
 * R ultimate, F interact (hold), Q potion, G soul act; Tab map, I inventory, C character, O journal, T talents, P pause,
 * V signs for the partner (then 1–6 to pick one).
 * Escape is left to the UI's back handling (the game screen opens the pause menu on "back").
 */
import type { ActionCore } from './core';
import type { ButtonId, PickTarget, UiAction } from './types';

/** KeyboardEvent.code → button. */
export const KEY_BUTTONS: Record<string, ButtonId> = {
  KeyJ: 'attack',
  Space: 'attack',
  Digit1: 'skill1',
  Digit2: 'skill2',
  Digit3: 'skill3',
  Numpad1: 'skill1',
  Numpad2: 'skill2',
  Numpad3: 'skill3',
  KeyK: 'skill1',
  KeyL: 'skill2',
  Semicolon: 'skill3', // the Ö key on a German layout
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
  KeyR: 'ultimate',
  KeyF: 'interact',
  KeyQ: 'potion',
  KeyG: 'soul',
};

/** KeyboardEvent.key (lower case) fallbacks for layouts where `code` differs or is missing. */
const KEY_FALLBACK: Record<string, ButtonId> = { ö: 'skill3', j: 'attack', ' ': 'attack', k: 'skill1', l: 'skill2', r: 'ultimate', f: 'interact', q: 'potion', g: 'soul', shift: 'dash' };

export const KEY_ACTIONS: Record<string, UiAction> = { Tab: 'map', KeyM: 'map', KeyI: 'inventory', KeyC: 'character', KeyO: 'quests', KeyT: 'skilltree', KeyP: 'pause', KeyV: 'emotes' };

/** Number keys while a choice is open (InputSystem.setPicker). */
const PICK_KEY = /^(?:Digit|Numpad)([1-9])$/;

const MOVE: Record<string, number> = { KeyW: 1, ArrowUp: 1, KeyS: 2, ArrowDown: 2, KeyA: 4, ArrowLeft: 4, KeyD: 8, ArrowRight: 8 };

export function buttonForKey(code: string, key: string): ButtonId | undefined {
  return KEY_BUTTONS[code] ?? KEY_FALLBACK[key.toLowerCase()];
}

export interface KeyboardOptions {
  core: ActionCore;
  now(): number;
  action(a: UiAction): void;
  activity(): void;
  /** Event target (window by default; tests pass their own). */
  target?: EventTarget;
}

export class Keyboard {
  /** Movement in screen axes, already normalised (diagonals have length 1). */
  x = 0;
  y = 0;
  private dirs = 0;
  private readonly down = new Map<string, ButtonId>();
  private readonly target: EventTarget;
  /** Open choice that takes the number keys. */
  picker: PickTarget | null = null;

  constructor(private readonly o: KeyboardOptions) {
    this.target = o.target ?? window;
    this.target.addEventListener('keydown', this.onDown as EventListener);
    this.target.addEventListener('keyup', this.onUp as EventListener);
  }

  private typing(e: KeyboardEvent): boolean {
    const t = e.target as HTMLElement | null;
    return !!t && typeof t.tagName === 'string' && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable === true);
  }

  private onDown = (e: KeyboardEvent): void => {
    if (!this.o.core.enabled || this.typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    const code = e.code || '';
    const move = MOVE[code];
    if (move !== undefined) {
      e.preventDefault();
      this.dirs |= move;
      this.updateMove();
      this.o.activity();
      return;
    }
    const act = KEY_ACTIONS[code];
    if (act) {
      e.preventDefault();
      if (!e.repeat) {
        this.o.activity();
        this.o.action(act);
      }
      return;
    }
    const digit = this.picker ? PICK_KEY.exec(code) : null;
    if (digit) {
      e.preventDefault();
      // a skill key that was already down keeps its release
      if (!e.repeat && !this.down.has(code)) this.picker!.pick(Number(digit[1]) - 1);
      return;
    }
    const id = buttonForKey(code, e.key || '');
    if (!id) return;
    e.preventDefault();
    const slot = code || e.key;
    if (e.repeat || this.down.has(slot)) return;
    this.down.set(slot, id);
    this.o.core.press(id, this.o.now(), false);
    this.o.activity();
  };

  private onUp = (e: KeyboardEvent): void => {
    const code = e.code || '';
    const move = MOVE[code];
    if (move !== undefined) {
      this.dirs &= ~move;
      this.updateMove();
      return;
    }
    const slot = code || e.key;
    const id = this.down.get(slot);
    if (!id) return;
    this.down.delete(slot);
    this.o.core.release(id, false);
  };

  private updateMove(): void {
    const d = this.dirs;
    let x = (d & 8 ? 1 : 0) - (d & 4 ? 1 : 0);
    let y = (d & 2 ? 1 : 0) - (d & 1 ? 1 : 0);
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    this.x = x;
    this.y = y;
  }

  /** Forget everything held (blur: keyup events are lost while the window is unfocused). */
  reset(): void {
    this.dirs = 0;
    this.x = 0;
    this.y = 0;
    // ActionCore.releaseAll() clears the holds; only the bookkeeping is dropped here
    this.down.clear();
  }

  dispose(): void {
    this.target.removeEventListener('keydown', this.onDown as EventListener);
    this.target.removeEventListener('keyup', this.onUp as EventListener);
    this.reset();
  }
}
