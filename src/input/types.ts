/**
 * INPUT — public types (see docs/UI_GUIDE.md §12).
 *
 * How input reaches the simulation
 * --------------------------------
 *  - Continuous state goes into `PlayerInput` (sample() once per frame): movement, the *held* buttons
 *    `Btn.Attack` (hold = keep attacking) and `Btn.Interact` (hold interactions / revive), and the manual aim
 *    direction while a skill button is dragged.
 *  - Every discrete action is sent exactly once as a reliable `PlayerCommand`: skills / dash / ultimate
 *    (`cast`), potion, soul act and tap interactions. Their Btn bits are deliberately NOT set, because the
 *    simulation also casts on a button's press edge — bit + command would trigger an ability twice.
 */
import type { Unsubscribe } from '../shared/emitter';
import type { PlayerCommand, PlayerInput, SlotHud } from '../sim/api';

export const BUTTON_IDS = ['attack', 'skill1', 'skill2', 'skill3', 'dash', 'ultimate', 'potion', 'soul', 'interact'] as const;
export type ButtonId = (typeof BUTTON_IDS)[number];
export const CONTROL_IDS = ['stick', ...BUTTON_IDS] as const;
export type ControlId = (typeof CONTROL_IDS)[number];

/** German display names (layout editor, aria labels). */
export const CONTROL_NAMES: Record<ControlId, string> = {
  stick: 'Joystick',
  attack: 'Angriff',
  skill1: 'Fähigkeit 1',
  skill2: 'Fähigkeit 2',
  skill3: 'Fähigkeit 3',
  dash: 'Ausweichen',
  ultimate: 'Ultimative Fähigkeit',
  potion: 'Trank',
  soul: 'Seelenakt',
  interact: 'Interagieren',
};

/** How a slot can be aimed manually (null = not aimable, e.g. self-cast: the button always fires on touch-down). */
export interface AimSpec {
  /** Reach in metres (length of the indicator / maximum ground offset). */
  range: number;
  /** True: the ability targets a ground point (drag distance = distance), false: a direction. */
  ground: boolean;
}

/** What the HUD tells the input system about the current situation. All fields are read, never kept. */
export interface InputContext {
  /** Prompt of the contextual interact button; null hides the button. */
  interactPrompt: string | null;
  /** PlayerHud.slots (length SLOT_COUNT). Empty slots hide their button. */
  slots: SlotHud[];
  /** Seconds the interact button must be held (0 = tap). Hold interactions use Btn.Interact instead of a command. */
  interactHold?: number;
  /** Manual-aim description per slot index (missing / null = fires on touch-down with auto aim). */
  aim?: (AimSpec | null)[];
  /** Local player is downed: action buttons are dimmed (movement stays available for crawling). */
  downed?: boolean;
  /** Hide the soul-act button (no soul act equipped). */
  soulHidden?: boolean;
  /** Hide the potion button in addition to the user setting (no potion equipped). */
  potionHidden?: boolean;
}

/** Live manual-aim state for the HUD's aim indicator (one object, mutated in place). */
export interface AimState {
  active: boolean;
  /** Ability slot being aimed. */
  slot: number;
  /** Screen-space unit direction (x right, y down). */
  sx: number;
  sy: number;
  /** 0..1 drag strength (ground-targeted abilities: fraction of the range). */
  power: number;
  ground: boolean;
  range: number;
}

/** Non-simulation actions requested by keyboard / gamepad shortcuts. */
export type UiAction = 'pause' | 'map' | 'inventory' | 'character' | 'quests' | 'skilltree' | 'emotes';

/**
 * A short choice the HUD shows during the fight (the signs for the partner). While it is open it gets the number
 * keys and, on a gamepad, D-pad left / right, A and B; moving and every other button keep working.
 */
export interface PickTarget {
  /** Number key: 0-based index. */
  pick(index: number): void;
  move(step: 1 | -1): void;
  confirm(): void;
  cancel(): void;
}

export type InputDevice = 'touch' | 'keyboard' | 'gamepad';

export interface InputSystem {
  /** Fill `out` with the current movement, held buttons and aim; increments `out.seq`. Allocation free. */
  sample(out: PlayerInput): void;
  onCommand(fn: (cmd: PlayerCommand) => void): Unsubscribe;
  /** Keyboard / gamepad shortcuts that open UI (Tab = map, I = inventory, C = character, O = journal, T = talents, P / Start = pause, V / D-pad down = signs). */
  onAction(fn: (action: UiAction) => void): Unsubscribe;
  /**
   * Disabled: controls fade out, everything held is released, no commands are emitted. A thumb on the stick or the
   * attack button that is still down when the controls come back carries on where it is.
   */
  setEnabled(on: boolean): void;
  readonly enabled: boolean;
  setContext(c: InputContext): void;
  /** Route number keys / D-pad / A / B to an open choice (null = back to the abilities). */
  setPicker(target: PickTarget | null): void;
  /** Root element of the touch controls (child of `opts.root`). */
  readonly el: HTMLElement;
  /** The element inside a control that the HUD decorates (icon, cooldown sweep …); null for unknown ids. */
  face(id: ControlId): HTMLElement | null;
  /** The control's outer element (positioned, receives the pointer events). */
  control(id: ControlId): HTMLElement | null;
  readonly aim: AimState;
  /** Device that produced the most recent input. */
  readonly device: InputDevice;
  /** Re-read settings and re-measure the safe area (also runs on resize / settings change). */
  relayout(): void;
  /** Light haptic pulse through the same gate as button haptics (settings + availability). */
  haptic(pattern: number | number[]): void;
  dispose(): void;
}
