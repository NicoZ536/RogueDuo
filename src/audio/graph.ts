/**
 * Mixer graph of the audio bus.
 *
 *   one-shots ─────────────────────────────► sfx ─┐
 *   ui one-shots ──────────────────────────► ui ──┤
 *   voice-over ────────────────────────────► voice┤
 *   ambient bed ──► ambientDuck ───────────► ambient ─► master ─► (limiter) ─► destination
 *   base track ───► musicBase ─┐                  │
 *   overlay track ► musicOverlay ─► musicDuck ─► music
 *
 * musicBase is ducked while an overlay plays; musicDuck / ambientDuck are ducked while a voice line plays.
 * Category gains carry the AudioSettings volumes (ui follows the sfx slider).
 */
import type { AudioSettings } from '../save/schema';
import type { AudioCategory } from './conventions';

export interface MixGraph {
  master: GainNode;
  cat: Record<AudioCategory, GainNode>;
  musicDuck: GainNode;
  musicBase: GainNode;
  musicOverlay: GainNode;
  ambientDuck: GainNode;
}

export const DEFAULT_VOLUMES: AudioSettings = {
  master: 0.8,
  music: 0.6,
  sfx: 0.8,
  voice: 0.9,
  ambient: 0.5,
  muteInBackground: true,
  placeholderTones: false,
};

export function clamp01(v: number): number {
  return Number.isFinite(v) ? (v < 0 ? 0 : v > 1 ? 1 : v) : 0;
}

/** Ramp an AudioParam from its current value (never throws; falls back to a direct assignment). */
export function rampTo(param: AudioParam, value: number, now: number, seconds: number): void {
  try {
    param.cancelScheduledValues(now);
    if (seconds <= 0) {
      param.setValueAtTime(value, now);
    } else {
      param.setValueAtTime(param.value, now);
      param.linearRampToValueAtTime(value, now + seconds);
    }
  } catch {
    try {
      param.value = value;
    } catch {
      // a broken param must not break the game
    }
  }
}

export function createMixGraph(ctx: AudioContext, useLimiter: boolean): MixGraph {
  const gain = (): GainNode => ctx.createGain();
  const master = gain();
  let out: AudioNode = ctx.destination;
  if (useLimiter && typeof ctx.createDynamicsCompressor === 'function') {
    try {
      // gentle safety limiter: many overlapping one-shots must not clip on phone speakers
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -8;
      comp.knee.value = 6;
      comp.ratio.value = 12;
      comp.attack.value = 0.003;
      comp.release.value = 0.15;
      comp.connect(ctx.destination);
      out = comp;
    } catch {
      out = ctx.destination;
    }
  }
  master.connect(out);

  const cat = { music: gain(), sfx: gain(), voice: gain(), ambient: gain(), ui: gain() } satisfies Record<AudioCategory, GainNode>;
  cat.music.connect(master);
  cat.sfx.connect(master);
  cat.voice.connect(master);
  cat.ambient.connect(master);
  cat.ui.connect(master);

  const musicDuck = gain();
  const musicBase = gain();
  const musicOverlay = gain();
  const ambientDuck = gain();
  musicBase.connect(musicDuck);
  musicOverlay.connect(musicDuck);
  musicDuck.connect(cat.music);
  ambientDuck.connect(cat.ambient);
  return { master, cat, musicDuck, musicBase, musicOverlay, ambientDuck };
}

/** Push AudioSettings volumes into the category gains. `seconds` > 0 avoids zipper noise while dragging a slider. */
export function applyVolumes(ctx: AudioContext, g: MixGraph, s: AudioSettings, seconds: number): void {
  const t = ctx.currentTime;
  rampTo(g.master.gain, clamp01(s.master), t, seconds);
  rampTo(g.cat.music.gain, clamp01(s.music), t, seconds);
  rampTo(g.cat.sfx.gain, clamp01(s.sfx), t, seconds);
  rampTo(g.cat.ui.gain, clamp01(s.sfx), t, seconds);
  rampTo(g.cat.voice.gain, clamp01(s.voice), t, seconds);
  rampTo(g.cat.ambient.gain, clamp01(s.ambient), t, seconds);
}
