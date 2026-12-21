/**
 * Voice-over playback with a pacing guarantee.
 *
 * speak() always resolves and never rejects:
 *  - when the line finished playing,
 *  - after `fallbackSeconds` when there is no file, audio is not running or the file fails to load,
 *  - immediately when stop() is called or a new line starts.
 * While a line is audible the bus ducks music / ambience (onDuck).
 */
import { pickFile, safeDisconnect, safeStop, type EngineEnv, type TimerHandle } from './engine';
import type { ManifestEvent } from './manifest';

export interface SpeechTimers {
  setTimer(fn: () => void, ms: number): TimerHandle;
  clearTimer(handle: TimerHandle): void;
  /** Wall clock in seconds. */
  wallClock(): number;
}

/** A voice file that is not decoded yet gets at least this long to arrive before the line is skipped. */
const LOAD_GRACE_MS = 1200;

export class SpeechPlayer {
  private token = 0;
  private resolve: (() => void) | null = null;
  private timer: TimerHandle | null = null;
  private src: AudioBufferSourceNode | null = null;
  private gain: GainNode | null = null;
  private ducked = false;
  /** Id of the line currently pending / playing. */
  current: string | null = null;

  constructor(
    private readonly timers: SpeechTimers,
    private readonly onDuck: (on: boolean) => void,
  ) {}

  /** True while a voice file is audible (not during silent fallback pacing). */
  get audible(): boolean {
    return this.src !== null;
  }

  speak(id: string | undefined, def: ManifestEvent | undefined, fallbackSeconds: number, env: EngineEnv | null): Promise<void> {
    this.stop();
    const token = ++this.token;
    this.current = id ?? null;
    const fallbackMs = Math.max(0, Number.isFinite(fallbackSeconds) ? fallbackSeconds : 0) * 1000;
    return new Promise<void>((resolve) => {
      this.resolve = resolve;
      if (!env || !def || def.files.length === 0 || !env.running()) {
        // no audio for this line: pure pacing
        this.pace(token, fallbackMs);
        return;
      }
      const url = env.url(pickFile(def, env));
      const cached = env.cache.get(url);
      if (cached) {
        this.begin(token, env, def, cached);
        return;
      }
      // decode on demand: give the file a moment to arrive even if the fallback time is shorter
      const startedAt = this.timers.wallClock();
      this.timer = this.timers.setTimer(() => this.finish(token), Math.max(fallbackMs, LOAD_GRACE_MS));
      void env.cache.load(url, 'other').then((buffer) => {
        if (token !== this.token) return;
        try {
          if (buffer && env.running()) {
            this.begin(token, env, def, buffer);
            return;
          }
        } catch (err) {
          env.warn(`voice ${def.id}`, err);
        }
        // the file cannot be played: fall back to the pacing time, counted from the start of the line
        this.pace(token, fallbackMs - (this.timers.wallClock() - startedAt) * 1000);
      });
    });
  }

  /** Resolve after `ms` (immediately when it is not positive). */
  private pace(token: number, ms: number): void {
    if (this.timer !== null) {
      this.timers.clearTimer(this.timer);
      this.timer = null;
    }
    if (ms <= 0) this.finish(token);
    else this.timer = this.timers.setTimer(() => this.finish(token), ms);
  }

  private begin(token: number, env: EngineEnv, def: ManifestEvent, buffer: AudioBuffer): void {
    const ctx = env.ctx;
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = buffer;
    gain.gain.setValueAtTime(def.volume ?? 1, ctx.currentTime);
    src.connect(gain);
    gain.connect(env.graph.cat.voice);
    src.onended = () => this.finish(token);
    src.start(ctx.currentTime);
    this.src = src;
    this.gain = gain;
    // the file now defines the pacing; keep a safety timer in case `ended` never fires (interruption)
    if (this.timer !== null) this.timers.clearTimer(this.timer);
    this.timer = this.timers.setTimer(() => this.finish(token), (buffer.duration + 0.75) * 1000);
    this.ducked = true;
    this.onDuck(true);
  }

  private finish(token: number): void {
    if (token !== this.token) return;
    this.token++;
    if (this.timer !== null) {
      this.timers.clearTimer(this.timer);
      this.timer = null;
    }
    const src = this.src;
    const gain = this.gain;
    this.src = null;
    this.gain = null;
    if (src) {
      src.onended = null;
      safeStop(src);
      safeDisconnect(src);
      safeDisconnect(gain);
    }
    if (this.ducked) {
      this.ducked = false;
      try {
        this.onDuck(false);
      } catch {
        // ducking is cosmetic
      }
    }
    this.current = null;
    const resolve = this.resolve;
    this.resolve = null;
    if (resolve) resolve();
  }

  /** Stop the current line (its promise resolves). */
  stop(): void {
    if (this.resolve || this.src) this.finish(this.token);
  }
}
