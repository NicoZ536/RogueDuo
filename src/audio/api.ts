/**
 * AUDIO CONTRACT — event based audio. Gameplay never references audio files, only event ids.
 *
 * Event id naming (see docs/AUDIO_PLAN.md):
 *   music_<context>            music_main_menu, music_hub, music_fluesterwald, music_combat_<region>, music_boss_phase_1 …
 *   ambient_<context>          ambient_fluesterwald, ambient_lava …
 *   sfx_<domain>_<what>        sfx_sword_heavy_hit, sfx_fireball_cast, sfx_enemy_death, sfx_loot_legendary, sfx_dash …
 *   ui_<what>                  ui_select, ui_confirm, ui_back, ui_error, ui_levelup …
 *   voice_<speaker>_<line>     voice_nharos_intro_01, voice_malgrath_phase_2 …
 *
 * The manifest (public/audio/manifest.json, AudioEventDef[]) maps ids to files. Until the final audio phase the
 * manifest has no files: every call is then a silent no-op (or a short synthesised placeholder blip when
 * AudioSettings.placeholderTones is enabled). Missing events must never throw or block gameplay.
 */
import type { AudioSettings } from '../save/schema';

export interface PlayOptions {
  /** World position for stereo panning / distance attenuation relative to the listener. */
  x?: number;
  y?: number;
  volume?: number;
  /** Playback rate variation, e.g. 0.06 = ±6 %. */
  pitchVar?: number;
}

export interface AudioBus {
  /** Must be called from a user gesture (iOS/Android unlock). Safe to call repeatedly. */
  unlock(): Promise<void>;
  readonly unlocked: boolean;
  /** Load the manifest; resolves even if it is missing. */
  init(baseUrl: string): Promise<void>;
  /** True if the event has at least one playable file. */
  has(id: string): boolean;
  /** One-shot sound effect / UI sound. */
  play(id: string, opts?: PlayOptions): void;
  /** Switch music with a crossfade; null fades out. Calling it with the current id is a no-op. */
  music(id: string | null, fadeSeconds?: number): void;
  /** Temporarily layer intensity (e.g. combat) over the exploration track; pops back with null. */
  musicOverlay(id: string | null, fadeSeconds?: number): void;
  ambient(id: string | null, fadeSeconds?: number): void;
  /**
   * Play a voice line. Resolves when playback finished — or after `fallbackSeconds` when no file exists, so
   * dialog pacing works before voice-over is produced. Starting a new voice line stops the previous one.
   */
  voice(id: string | undefined, fallbackSeconds: number): Promise<void>;
  stopVoice(): void;
  setVolumes(settings: AudioSettings): void;
  setListener(x: number, y: number): void;
  /** Duck music while voices play. */
  setDucking(amount: number): void;
  /** Suspend / resume the audio context (app background). */
  suspend(): void;
  resume(): void;
  /** Ids requested at runtime that have no manifest entry (for the audio asset plan / QA). */
  missingEvents(): string[];
}
