/**
 * Device independent action logic: turns button presses / releases from touch, keyboard and gamepad into held
 * `Btn` flags and reliable `PlayerCommand`s (see types.ts for the split). No DOM in here.
 */
import { Btn, Slot, type PlayerCommand, type SlotHud } from '../sim/api';
import { BUTTON_IDS, type AimSpec, type AimState, type ButtonId, type InputContext } from './types';

/** A press of the attack button is reported as held for at least this long, so a very short tap is never lost. */
export const ATTACK_LATCH_MS = 100;
/**
 * Holding the attack button always keeps attacking. With `autoAttack` off a short press stays exactly one attack:
 * the hold only counts after this time.
 */
export const ATTACK_HOLD_MS = 240;
/** Drag distance in px after which a skill press becomes a manual aim. */
export const AIM_THRESHOLD_PX = 14;
/** Drag distance in px that means "full range" for ground-targeted abilities. */
export const AIM_FULL_PX = 78;

export const BUTTON_SLOT: Partial<Record<ButtonId, number>> = {
  attack: Slot.Basic,
  skill1: Slot.Skill1,
  skill2: Slot.Skill2,
  skill3: Slot.Skill3,
  dash: Slot.Dash,
  ultimate: Slot.Ultimate,
};

export type PressResult = 'fired' | 'held' | 'aiming' | 'ignored';

/** Manual aim of one pressed skill button (screen space, unit direction). */
export interface DragState {
  active: boolean;
  sx: number;
  sy: number;
  power: number;
}

export interface CoreOptions {
  emit(cmd: PlayerCommand): void;
  /** Feedback hook: 'press' on every accepted press, 'denied' when the slot is not usable right now. */
  feedback?(kind: 'press' | 'denied' | 'cast' | 'ultimate', id: ButtonId): void;
}

const NO_SLOTS: SlotHud[] = [];

export class ActionCore {
  /** Settings mirrored by createInput. */
  manualAim = true;
  autoAttack = true;
  enabled = true;

  readonly aim: AimState = { active: false, slot: -1, sx: 0, sy: 0, power: 0, ground: false, range: 0 };

  private readonly holds: Record<ButtonId, number>;
  /** Buttons whose cast is deferred to the release (manual aim candidates). */
  private readonly pending: Record<ButtonId, boolean>;
  /** Every button keeps its own drag: two skills can be aimed at once. `aim` only shows the one moved last. */
  private readonly drags: Record<ButtonId, DragState>;
  private attackLatchUntil = 0;
  private attackHoldFrom = 0;
  private slots: SlotHud[] = NO_SLOTS;
  private aimSpecs: (AimSpec | null)[] | undefined;
  private interactHold = 0;
  private aimButton: ButtonId | null = null;
  private overrideActive = false;
  private overrideX = 0;
  private overrideY = 0;

  constructor(private readonly o: CoreOptions) {
    this.holds = {} as Record<ButtonId, number>;
    this.pending = {} as Record<ButtonId, boolean>;
    this.drags = {} as Record<ButtonId, DragState>;
    for (const id of BUTTON_IDS) {
      this.holds[id] = 0;
      this.pending[id] = false;
      this.drags[id] = { active: false, sx: 0, sy: 0, power: 0 };
    }
  }

  setContext(c: InputContext): void {
    this.slots = c.slots;
    this.aimSpecs = c.aim;
    this.interactHold = c.interactHold ?? 0;
  }

  isHeld(id: ButtonId): boolean {
    return this.holds[id] > 0;
  }

  /** Aim description of a button's slot, or null when it always fires on press. */
  aimSpec(id: ButtonId): AimSpec | null {
    const slot = BUTTON_SLOT[id];
    if (slot === undefined || id === 'attack' || id === 'dash') return null;
    return (this.aimSpecs && this.aimSpecs[slot]) || null;
  }

  private usable(id: ButtonId): boolean {
    const slot = BUTTON_SLOT[id];
    if (slot === undefined) return true;
    const s = this.slots[slot];
    return s ? s.usable : true;
  }

  private empty(id: ButtonId): boolean {
    const slot = BUTTON_SLOT[id];
    if (slot === undefined || slot === Slot.Basic || slot === Slot.Dash) return false;
    const s = this.slots[slot];
    return s ? s.ability === '' : false;
  }

  /**
   * A button went down. `canAim` = the device can drag-aim (touch / mouse on the button): aimable skills then
   * wait for the release; everything else fires immediately.
   */
  press(id: ButtonId, now: number, canAim = false): PressResult {
    if (!this.enabled || this.empty(id)) return 'ignored';
    this.holds[id]++;
    if (this.holds[id] > 1) return 'held';
    const fb = this.o.feedback;
    switch (id) {
      case 'attack':
        this.attackLatchUntil = now + ATTACK_LATCH_MS;
        this.attackHoldFrom = now + ATTACK_HOLD_MS;
        fb?.('press', id);
        return 'held';
      case 'interact':
        fb?.('press', id);
        if (this.interactHold > 0) return 'held'; // Btn.Interact while held; the sim sees the press edge
        this.o.emit({ c: 'interact' });
        return 'fired';
      case 'potion':
        fb?.('press', id);
        this.o.emit({ c: 'potion' });
        return 'fired';
      case 'soul':
        fb?.('press', id);
        this.o.emit({ c: 'soulAct' });
        return 'fired';
      default: {
        fb?.(this.usable(id) ? 'press' : 'denied', id);
        if (canAim && this.manualAim && this.aimSpec(id)) {
          this.pending[id] = true;
          return 'aiming';
        }
        this.cast(id, 0, 0, false);
        return 'fired';
      }
    }
  }

  /** The drag of a pressed button (the caller rotates its direction into world axes for release()). */
  dragOf(id: ButtonId): Readonly<DragState> {
    return this.drags[id];
  }

  /** Update the manual aim of a pending skill press from the drag offset (px, screen space). */
  drag(id: ButtonId, dx: number, dy: number): void {
    if (!this.pending[id]) return;
    const spec = this.aimSpec(id);
    const len = Math.sqrt(dx * dx + dy * dy);
    const d = this.drags[id];
    if (!spec || len < AIM_THRESHOLD_PX) {
      this.endDrag(id);
      return;
    }
    d.active = true;
    d.sx = dx / len;
    d.sy = dy / len;
    d.power = Math.min(1, (len - AIM_THRESHOLD_PX) / (AIM_FULL_PX - AIM_THRESHOLD_PX));
    this.showAim(id);
  }

  /** Point the shared aim state (indicator, PlayerInput aim) at the drag of one button. */
  private showAim(id: ButtonId): void {
    const spec = this.aimSpec(id);
    if (!spec) return;
    const a = this.aim;
    const d = this.drags[id];
    this.aimButton = id;
    a.active = true;
    a.slot = BUTTON_SLOT[id] as number;
    a.sx = d.sx;
    a.sy = d.sy;
    a.power = d.power;
    a.ground = spec.ground;
    a.range = spec.range;
  }

  /** The drag of a button is over; another finger that is still aiming gets the indicator back. */
  private endDrag(id: ButtonId): void {
    this.drags[id].active = false;
    if (this.aimButton !== id) return;
    this.clearAim();
    for (const other of BUTTON_IDS) if (this.drags[other].active) this.showAim(other);
  }

  /**
   * A button went up. `cancelled` (pointercancel, blur) never casts. `wx/wy` is the aim direction already rotated
   * into world axes by the caller (only read when this button is being aimed).
   */
  release(id: ButtonId, cancelled = false, wx = 0, wy = 0): void {
    if (this.holds[id] <= 0) return;
    this.holds[id]--;
    if (this.holds[id] > 0) return;
    if (this.pending[id]) {
      this.pending[id] = false;
      const d = this.drags[id];
      if (!cancelled && this.enabled) {
        const spec = d.active ? this.aimSpec(id) : null;
        if (spec) {
          if (spec.ground) this.cast(id, wx * d.power * spec.range, wy * d.power * spec.range, true);
          else this.cast(id, wx, wy, false);
        } else {
          this.cast(id, 0, 0, false);
        }
      }
      this.endDrag(id);
    }
  }

  /**
   * World-space aim direction of a device that aims continuously (mouse cursor, gamepad right stick). Casts that
   * carry no drag aim use it instead of auto aim. Updated by InputSystem.sample().
   */
  setAimOverride(active: boolean, wx: number, wy: number): void {
    this.overrideActive = active;
    this.overrideX = wx;
    this.overrideY = wy;
  }

  private cast(id: ButtonId, ax: number, ay: number, ground: boolean): void {
    const slot = BUTTON_SLOT[id];
    if (slot === undefined) return;
    if (ax === 0 && ay === 0 && this.overrideActive && id !== 'dash') {
      ax = this.overrideX;
      ay = this.overrideY;
      ground = false;
    }
    this.o.feedback?.(id === 'ultimate' ? 'ultimate' : 'cast', id);
    if (ax !== 0 || ay !== 0) this.o.emit(ground ? { c: 'cast', slot, ax, ay, ground: true } : { c: 'cast', slot, ax, ay });
    else this.o.emit({ c: 'cast', slot });
  }

  private clearAim(): void {
    const a = this.aim;
    a.active = false;
    a.slot = -1;
    a.sx = 0;
    a.sy = 0;
    a.power = 0;
    this.aimButton = null;
  }

  /** Held `Btn` flags for PlayerInput.buttons. */
  buttons(now: number): number {
    if (!this.enabled) return 0;
    let b = 0;
    if (now < this.attackLatchUntil || (this.holds.attack > 0 && (this.autoAttack || now >= this.attackHoldFrom))) b |= Btn.Attack;
    if (this.holds.interact > 0 && this.interactHold > 0) b |= Btn.Interact;
    return b;
  }

  /** Drop everything that is held without casting (blur, disable, visibility change). */
  releaseAll(): void {
    for (const id of BUTTON_IDS) {
      this.holds[id] = 0;
      this.pending[id] = false;
      this.drags[id].active = false;
    }
    this.attackLatchUntil = 0;
    this.overrideActive = false;
    this.clearAim();
  }
}
