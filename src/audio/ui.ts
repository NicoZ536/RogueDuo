/**
 * UI sound helper. UI modules call `uiSound('confirm')` (or the full id 'ui_confirm') without needing a
 * reference to the bus; the app (or createAudioDirector) binds the bus once.
 * Unbound or missing sounds are silent no-ops.
 */
import type { AudioBus, PlayOptions } from './api';
import type { UiSoundId } from './conventions';

type Short<T extends string> = T extends `ui_${infer R}` ? R : never;
/** 'ui_confirm' or the short form 'confirm'. Other strings are accepted for content-defined ui sounds. */
export type UiSoundName = UiSoundId | Short<UiSoundId> | (string & {});

let uiBus: AudioBus | null = null;
let lastId = '';
let lastAt = -1;
const MIN_REPEAT_MS = 35;

/** Bind (or unbind with null) the bus used by uiSound(). */
export function bindUiSounds(bus: AudioBus | null): void {
  uiBus = bus;
}

/** Full event id for a ui sound name: 'confirm' -> 'ui_confirm'. */
export function uiSoundId(name: UiSoundName): string {
  return name.startsWith('ui_') ? name : `ui_${name}`;
}

/** Play a UI sound. Identical sounds within 35 ms are collapsed (double events from touch + click). */
export function uiSound(name: UiSoundName, opts?: PlayOptions): void {
  const bus = uiBus;
  if (!bus) return;
  const id = uiSoundId(name);
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (id === lastId && now >= lastAt && now - lastAt < MIN_REPEAT_MS) return;
  lastId = id;
  lastAt = now;
  try {
    bus.play(id, opts);
  } catch {
    // audio must never break the UI
  }
}
