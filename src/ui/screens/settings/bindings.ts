/**
 * Settings bindings: every control reads from the live profile and writes through
 * `ctx.profile.updateSettings()`. Cheap effects that the UI can apply itself through the contracts happen right
 * away (audio volumes, camera zoom); everything else is applied by the app, which listens to the profile's
 * 'change' event with `what === 'settings'`.
 */
import type { AppContext } from '@/app/api';
import type { Settings } from '@/save/schema';
import { HUD_USER_MAX, HUD_USER_MIN } from '@/input/scale';
import { field, segmented, slider, textInput, toggle } from '../../core/components';
import { fmtPercent } from '../../core/format';

/** Value ranges of numeric settings (single source for the UI; defaults live in the save layer). */
export const SETTING_RANGES = {
  /** Multiplier on the default joystick diameter. */
  joystickSize: { min: 0.7, max: 1.5, step: 0.05 },
  /** Fraction of the joystick radius. */
  joystickDeadzone: { min: 0, max: 0.4, step: 0.01 },
  sensitivity: { min: 0.5, max: 1.5, step: 0.05 },
  hudScale: { min: HUD_USER_MIN, max: HUD_USER_MAX, step: 0.05 },
  buttonScale: { min: 0.7, max: 1.4, step: 0.05 },
  buttonOpacity: { min: 0.3, max: 1, step: 0.05 },
  screenShake: { min: 0, max: 1, step: 0.05 },
  cameraZoom: { min: 0.8, max: 1.3, step: 0.05 },
  /** Multiplier on the dialog text speed. */
  textSpeed: { min: 0.5, max: 2, step: 0.1 },
  volume: { min: 0, max: 1, step: 0.01 },
} as const;

export type Getter<T> = (s: Settings) => T;
export type Setter<T> = (s: Settings, value: T) => void;

export class SettingsBinder {
  constructor(private readonly ctx: AppContext) {}

  get settings(): Settings {
    return this.ctx.profile.profile.settings;
  }

  /** Write through the profile store and apply what the UI can apply directly. */
  write(fn: (s: Settings) => void): void {
    this.ctx.profile.updateSettings(fn);
    this.applyDirect();
  }

  private applyDirect(): void {
    const s = this.settings;
    try {
      this.ctx.audio.setVolumes(s.audio);
      this.ctx.renderer.camera.setZoom(s.graphics.cameraZoom);
    } catch (err) {
      console.warn('[settings] direct apply failed', err);
    }
  }

  /** `unavailable`: why this device cannot do it; the switch is then shown off and locked, the stored choice stays. */
  toggle(label: string, hint: string | undefined, get: Getter<boolean>, set: Setter<boolean>, unavailable?: string): HTMLElement {
    const t = toggle({ label, value: !unavailable && get(this.settings), onChange: (v) => this.write((s) => set(s, v)) });
    if (unavailable) {
      t.el.disabled = true;
      const locked = field({ label, hint: unavailable }, t.el);
      locked.classList.add('is-unavailable');
      return locked;
    }
    return field({ label, hint }, t.el);
  }

  slider(
    label: string,
    hint: string | undefined,
    range: { min: number; max: number; step: number },
    get: Getter<number>,
    set: Setter<number>,
    opts: { format?: (v: number) => string; onRelease?: (v: number) => void } = {},
  ): HTMLElement {
    const sl = slider({
      label,
      min: range.min,
      max: range.max,
      step: range.step,
      value: get(this.settings),
      format: opts.format ?? ((v) => fmtPercent(v)),
      onInput: (v) => this.write((s) => set(s, v)),
      onChange: opts.onRelease,
    });
    return field({ label, hint }, sl.el);
  }

  segmented<T extends string | number>(label: string, hint: string | undefined, options: { value: T; label: string }[], get: Getter<T>, set: Setter<T>, onChange?: (v: T) => void): HTMLElement {
    const seg = segmented<T>({
      label,
      options,
      value: get(this.settings),
      onChange: (v) => {
        this.write((s) => set(s, v));
        onChange?.(v);
      },
    });
    return field({ label, hint, stack: options.length > 3 }, seg.el);
  }

  text(label: string, hint: string | undefined, get: Getter<string>, set: Setter<string>, opts: { placeholder?: string; maxLength?: number; type?: 'text' | 'password' | 'url' } = {}): HTMLElement {
    const input = textInput({ label, value: get(this.settings), placeholder: opts.placeholder, maxLength: opts.maxLength, type: opts.type, onCommit: (v) => this.write((s) => set(s, v)) });
    return field({ label, hint, stack: true }, input);
  }
}
