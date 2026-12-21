/**
 * Web Audio implementation of the AudioBus contract (src/audio/api.ts).
 *
 * Design rules:
 *  - Nothing here may throw into gameplay or keep a promise pending forever: every public method is guarded.
 *  - The AudioContext is created lazily inside the first user gesture (unlock() or the built-in gesture
 *    listener) — iOS Safari only starts audio from a gesture, and creating a context early produces warnings.
 *  - Requests made before the context exists / before the manifest is loaded are remembered (music, overlay,
 *    ambience) or recorded (missing events) and applied as soon as possible.
 *  - With an empty manifest every call is a silent no-op that is recorded in missingEvents().
 */
import type { AudioEventDef } from '../data/types';
import type { AudioSettings } from '../save/schema';
import type { AudioBus, PlayOptions } from './api';
import { BufferCache, type BufferStats, type FetchLike } from './buffers';
import { categoryOf } from './conventions';
import type { EngineEnv, TimerHandle } from './engine';
import { applyVolumes, clamp01, createMixGraph, DEFAULT_VOLUMES, rampTo, type MixGraph } from './graph';
import { LoopChannel } from './loops';
import { fileUrl, normalizeEvent, parseManifest, resolveAudioLocation, type ManifestEvent } from './manifest';
import { OneShotEngine, type OneShotStats } from './oneshot';
import { PlaceholderSynth } from './placeholder';
import { SpeechPlayer } from './speech';

/** Minimal document surface the bus needs (visibility + gesture listeners). */
export interface AudioDocumentLike {
  visibilityState?: string;
  addEventListener(type: string, fn: (ev: Event) => void, opts?: boolean | AddEventListenerOptions): void;
  removeEventListener(type: string, fn: (ev: Event) => void, opts?: boolean | EventListenerOptions): void;
}

export interface AudioBusOptions {
  /** Factory for the AudioContext (tests inject a fake). Default: window.AudioContext / webkitAudioContext. */
  createContext?: () => AudioContext;
  /** Fetch implementation; default globalThis.fetch. */
  fetch?: FetchLike | null;
  /** Document used for visibility and gesture listeners; null disables both. Default: global document. */
  doc?: AudioDocumentLike | null;
  /** Install gesture listeners that unlock / re-resume the context automatically (default true). */
  autoUnlock?: boolean;
  random?: () => number;
  setTimer?: (fn: () => void, ms: number) => TimerHandle;
  clearTimer?: (handle: TimerHandle) => void;
  /** Wall clock in seconds (buffer retry bookkeeping). */
  now?: () => number;
  /** Global polyphony limit for one-shots (default 24). */
  maxVoices?: number;
  /** Byte budget for decoded sfx / ui / voice / ambient buffers (default 32 MB). */
  bufferBudgetBytes?: number;
  /** Decoded music buffers kept at most (default 2: current + next). */
  maxMusicBuffers?: number;
  /** Level the base track is ducked to while an overlay plays (default 0.1; per event: ManifestEvent.baseLevel). */
  overlayBaseLevel?: number;
  /** Initial voice ducking amount, 0..1 (default 0.6 = music at 40 % while a line plays). */
  ducking?: number;
  /** Master safety limiter (default true). */
  limiter?: boolean;
  /** Diagnostics sink (default: silent). */
  log?: (message: string, detail?: unknown) => void;
}

export interface AudioBusStats {
  /** 'none' until the context exists, then the AudioContext state (including iOS 'interrupted'). */
  state: string;
  unlocked: boolean;
  events: number;
  playable: number;
  missing: number;
  music: string | null;
  overlay: string | null;
  ambient: string | null;
  voice: string | null;
  oneShots: OneShotStats | null;
  buffers: BufferStats | null;
  placeholderBlips: number;
  errors: number;
}

/** The concrete bus: the AudioBus contract plus tooling for app wiring, preloading and QA. */
export interface WebAudioBus extends AudioBus {
  /** Add / override event definitions (e.g. DB.audio.all()). Manifest entries loaded later override these. */
  register(defs: readonly AudioEventDef[]): void;
  /** Decode the files of these events ahead of time (unknown / file-less ids are ignored). Never rejects. */
  preload(ids: readonly string[]): Promise<void>;
  /** All known event definitions. */
  events(): readonly ManifestEvent[];
  /** Notes from manifest parsing (skipped or repaired entries). */
  manifestProblems(): readonly string[];
  /** File URLs that failed to load / decode. */
  failedFiles(): string[];
  stats(): AudioBusStats;
  /** Remove listeners, stop everything and close the context. */
  dispose(): void;
}

const GESTURE_EVENTS = ['pointerup', 'touchend', 'mousedown', 'keydown', 'click'];
const UNLOCK_TIMEOUT_MS = 800;

export function createAudioBus(options: AudioBusOptions = {}): WebAudioBus {
  return new Bus(options);
}

class Bus implements WebAudioBus, EngineEnv {
  // EngineEnv (valid once the context exists)
  ctx!: AudioContext;
  graph!: MixGraph;
  cache!: BufferCache;

  private hasCtx = false;
  private ctxFailures = 0;
  private everRan = false;
  private disposed = false;
  private userSuspended = false;
  private hidden = false;
  private lastAutoResume = -1;

  private readonly defs = new Map<string, ManifestEvent>();
  private readonly missing = new Set<string>();
  private problems: string[] = [];
  private root = './audio/';

  private settings: AudioSettings = { ...DEFAULT_VOLUMES };
  private listenerX = 0;
  private listenerY = 0;
  private duckAmount: number;

  private wantMusic: string | null = null;
  private wantMusicFade = 1.5;
  private wantOverlay: string | null = null;
  private wantOverlayFade = 1;
  private wantAmbient: string | null = null;
  private wantAmbientFade = 2;

  private oneShots: OneShotEngine | null = null;
  private base: LoopChannel | null = null;
  private overlay: LoopChannel | null = null;
  private ambientBed: LoopChannel | null = null;
  private readonly speech: SpeechPlayer;
  private readonly synth = new PlaceholderSynth();
  private errors = 0;

  private readonly doc: AudioDocumentLike | null;
  private readonly fetchFn: FetchLike | null;
  private readonly randomFn: () => number;
  private readonly setTimerFn: (fn: () => void, ms: number) => TimerHandle;
  private readonly clearTimerFn: (handle: TimerHandle) => void;
  private readonly nowFn: () => number;

  constructor(private readonly o: AudioBusOptions) {
    this.doc = o.doc !== undefined ? o.doc : typeof document !== 'undefined' ? (document as unknown as AudioDocumentLike) : null;
    const gFetch = (globalThis as { fetch?: unknown }).fetch;
    this.fetchFn = o.fetch !== undefined ? o.fetch : typeof gFetch === 'function' ? (url: string) => (gFetch as (u: string) => Promise<Response>)(url) : null;
    this.randomFn = o.random ?? Math.random;
    this.setTimerFn = o.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    this.clearTimerFn = o.clearTimer ?? ((h) => clearTimeout(h as ReturnType<typeof setTimeout>));
    this.nowFn = o.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000);
    this.duckAmount = clamp01(o.ducking ?? 0.6);
    this.speech = new SpeechPlayer(this, (on) => this.applyDuck(on));
    if (this.doc) {
      try {
        this.hidden = this.doc.visibilityState === 'hidden';
        this.doc.addEventListener('visibilitychange', this.onVisibility);
        if (o.autoUnlock !== false) {
          for (const type of GESTURE_EVENTS) this.doc.addEventListener(type, this.onGesture, { capture: true, passive: true });
        }
      } catch (err) {
        this.warn('listeners', err);
      }
    }
  }

  // ── EngineEnv ────────────────────────────────────────────────────────────

  random(): number {
    return this.randomFn();
  }
  setTimer(fn: () => void, ms: number): TimerHandle {
    return this.setTimerFn(fn, ms);
  }
  clearTimer(handle: TimerHandle): void {
    this.clearTimerFn(handle);
  }
  wallClock(): number {
    return this.nowFn();
  }
  running(): boolean {
    return this.hasCtx && this.ctx.state === 'running';
  }
  url(path: string): string {
    return fileUrl(this.root, path);
  }
  warn(what: string, err?: unknown): void {
    this.errors++;
    try {
      this.o.log?.(`[audio] ${what}`, err);
    } catch {
      // a broken logger must not break audio
    }
  }

  // ── context lifecycle ────────────────────────────────────────────────────

  get unlocked(): boolean {
    return this.everRan;
  }

  private shouldRun(): boolean {
    return !this.userSuspended && !(this.hidden && this.settings.muteInBackground);
  }

  /** Create the context + mixer on first use. Returns false if Web Audio is unavailable. */
  private ensureContext(): boolean {
    if (this.hasCtx) return true;
    if (this.disposed || this.ctxFailures >= 3) return false;
    try {
      const ctx = this.o.createContext ? this.o.createContext() : defaultContext();
      if (!ctx) {
        this.ctxFailures = 3;
        return false;
      }
      this.ctx = ctx;
      this.graph = createMixGraph(ctx, this.o.limiter !== false);
      this.cache = new BufferCache({
        fetch: this.fetchFn,
        decode: (data) => decode(ctx, data),
        now: this.nowFn,
        budgetBytes: this.o.bufferBudgetBytes ?? 32 * 1024 * 1024,
        maxMusic: this.o.maxMusicBuffers ?? 2,
        retrySeconds: 30,
        onError: (url, err) => this.warn(`load ${url}`, err),
      });
      this.oneShots = new OneShotEngine(this, {
        maxVoices: this.o.maxVoices ?? 24,
        lateTolerance: 0.15,
        refDistance: 5,
        maxDistance: 24,
        panWidth: 11,
        panStrength: 0.8,
      });
      this.base = new LoopChannel(this, this.graph.musicBase, 'music');
      this.overlay = new LoopChannel(this, this.graph.musicOverlay, 'music', (def, fade) => this.onOverlayChange(def, fade));
      this.ambientBed = new LoopChannel(this, this.graph.ambientDuck, 'other');
      this.hasCtx = true;
      applyVolumes(ctx, this.graph, this.settings, 0);
      if (typeof ctx.addEventListener === 'function') ctx.addEventListener('statechange', this.onState);
      else ctx.onstatechange = this.onState;
      if (ctx.state === 'running') this.everRan = true;
      this.applyLoops(true);
      return true;
    } catch (err) {
      this.ctxFailures++;
      this.hasCtx = false;
      this.warn('context', err);
      return false;
    }
  }

  unlock(): Promise<void> {
    try {
      if (this.disposed || !this.ensureContext()) return Promise.resolve();
      const ctx = this.ctx;
      let pending: Promise<void> | null = null;
      if (this.shouldRun() && ctx.state !== 'running') {
        // must be called synchronously inside the gesture
        pending = Promise.resolve(ctx.resume());
      }
      this.primeSilentBuffer(ctx);
      if (ctx.state === 'running') {
        this.everRan = true;
        return Promise.resolve();
      }
      if (!pending) return Promise.resolve();
      // resume() stays pending forever when the browser does not accept the gesture: never block callers on it
      return new Promise<void>((resolve) => {
        let settled = false;
        const done = (): void => {
          if (settled) return;
          settled = true;
          this.clearTimerFn(timer);
          if (this.hasCtx && this.ctx.state === 'running') this.everRan = true;
          resolve();
        };
        const timer = this.setTimerFn(done, UNLOCK_TIMEOUT_MS);
        pending.then(done, done);
      });
    } catch (err) {
      this.warn('unlock', err);
      return Promise.resolve();
    }
  }

  /** Classic iOS unlock: start a one-sample silent buffer inside the gesture. */
  private primeSilentBuffer(ctx: AudioContext): void {
    try {
      const src = ctx.createBufferSource();
      src.buffer = ctx.createBuffer(1, 1, ctx.sampleRate || 44100);
      src.connect(ctx.destination);
      src.onended = () => {
        src.onended = null;
        try {
          src.disconnect();
        } catch {
          // ignore
        }
      };
      src.start(0);
    } catch {
      // optional
    }
  }

  private readonly onGesture = (): void => {
    if (this.disposed) return;
    if (!this.hasCtx || (this.ctx.state !== 'running' && this.shouldRun())) void this.unlock();
  };

  private readonly onState = (): void => {
    if (!this.hasCtx || this.disposed) return;
    const state = this.ctx.state as string;
    if (state === 'running') {
      this.everRan = true;
      if (!this.shouldRun()) this.applyRunState();
      return;
    }
    if (state === 'closed') return;
    // 'suspended' or iOS 'interrupted' (phone call, Siri, another app took the audio session):
    // try to come back on our own; if the browser refuses, the next gesture resumes (onGesture).
    if (this.shouldRun() && !this.hidden) {
      const now = this.nowFn();
      if (now - this.lastAutoResume > 0.25) {
        this.lastAutoResume = now;
        this.tryResume();
      }
    }
  };

  private readonly onVisibility = (): void => {
    if (this.disposed || !this.doc) return;
    this.hidden = this.doc.visibilityState === 'hidden';
    this.applyRunState();
    // iOS sometimes needs a moment after returning to the foreground before resume() succeeds
    if (!this.hidden) this.setTimerFn(() => this.applyRunState(), 300);
  };

  private tryResume(): void {
    try {
      const p = this.ctx.resume();
      if (p && typeof p.then === 'function') p.then(undefined, () => undefined);
    } catch {
      // the next gesture retries
    }
  }

  private applyRunState(): void {
    if (!this.hasCtx || this.disposed) return;
    const state = this.ctx.state as string;
    if (state === 'closed') return;
    try {
      if (this.shouldRun()) {
        if (state !== 'running' && this.everRan) this.tryResume();
      } else if (state === 'running') {
        const p = this.ctx.suspend();
        if (p && typeof p.then === 'function') p.then(undefined, () => undefined);
      }
    } catch (err) {
      this.warn('run state', err);
    }
  }

  suspend(): void {
    this.userSuspended = true;
    this.applyRunState();
  }

  resume(): void {
    this.userSuspended = false;
    this.applyRunState();
  }

  // ── manifest ─────────────────────────────────────────────────────────────

  async init(baseUrl: string): Promise<void> {
    try {
      const loc = resolveAudioLocation(baseUrl);
      this.root = loc.root;
      if (!this.fetchFn) return;
      const res = await this.fetchFn(loc.manifestUrl);
      if (!res.ok) {
        this.o.log?.(`[audio] no manifest (${res.status}) at ${loc.manifestUrl} — running silent`);
        return;
      }
      const parsed = parseManifest(await res.json());
      this.problems = parsed.problems;
      this.addDefs(parsed.events);
    } catch (err) {
      // 404 pages, invalid JSON, offline: audio simply stays silent
      this.o.log?.('[audio] manifest not loaded — running silent', err);
    }
  }

  register(defs: readonly AudioEventDef[]): void {
    try {
      const list: ManifestEvent[] = [];
      for (const d of defs) {
        const ev = normalizeEvent(d);
        if (ev) list.push(ev);
      }
      this.addDefs(list);
    } catch (err) {
      this.warn('register', err);
    }
  }

  private addDefs(list: readonly ManifestEvent[]): void {
    for (const ev of list) {
      this.defs.set(ev.id, ev);
      if (ev.files.length > 0) this.missing.delete(ev.id);
    }
    if (this.hasCtx) this.applyLoops(true);
  }

  events(): readonly ManifestEvent[] {
    return Array.from(this.defs.values());
  }

  manifestProblems(): readonly string[] {
    return this.problems;
  }

  has(id: string): boolean {
    const def = this.defs.get(id);
    return def !== undefined && def.files.length > 0;
  }

  missingEvents(): string[] {
    return Array.from(this.missing).sort();
  }

  failedFiles(): string[] {
    return this.hasCtx ? this.cache.failedUrls() : [];
  }

  /** Playable definition, or undefined after recording the id as missing (+ optional placeholder blip). */
  private lookup(id: string): ManifestEvent | undefined {
    const def = this.defs.get(id);
    if (def && def.files.length > 0) return def;
    this.missing.add(id);
    if (this.settings.placeholderTones && this.running()) {
      const category = def ? def.category : categoryOf(id);
      this.synth.blip(this.ctx, this.graph.cat[category], category, id);
    }
    return undefined;
  }

  async preload(ids: readonly string[]): Promise<void> {
    try {
      if (!this.hasCtx || !this.oneShots) return;
      const jobs: Promise<unknown>[] = [];
      for (const id of ids) {
        const def = this.defs.get(id);
        if (def && def.files.length > 0 && def.category !== 'music') jobs.push(this.oneShots.preload(def));
      }
      await Promise.all(jobs);
    } catch (err) {
      this.warn('preload', err);
    }
  }

  // ── playback ─────────────────────────────────────────────────────────────

  play(id: string, opts?: PlayOptions): void {
    try {
      const def = this.lookup(id);
      if (!def || !this.oneShots || !this.running()) return;
      this.oneShots.play(def, opts, this.listenerX, this.listenerY);
    } catch (err) {
      this.warn(`play ${id}`, err);
    }
  }

  music(id: string | null, fadeSeconds = 1.5): void {
    try {
      if (id === this.wantMusic) return;
      this.wantMusic = id;
      this.wantMusicFade = fadeSeconds;
      if (id !== null) this.lookup(id);
      if (this.base) this.base.set(id, id === null ? undefined : this.defs.get(id), fadeSeconds);
    } catch (err) {
      this.warn(`music ${String(id)}`, err);
    }
  }

  musicOverlay(id: string | null, fadeSeconds = 1): void {
    try {
      if (id === this.wantOverlay) return;
      this.wantOverlay = id;
      this.wantOverlayFade = fadeSeconds;
      if (id !== null) this.lookup(id);
      if (this.overlay) this.overlay.set(id, id === null ? undefined : this.defs.get(id), fadeSeconds);
    } catch (err) {
      this.warn(`overlay ${String(id)}`, err);
    }
  }

  ambient(id: string | null, fadeSeconds = 2): void {
    try {
      if (id === this.wantAmbient) return;
      this.wantAmbient = id;
      this.wantAmbientFade = fadeSeconds;
      if (id !== null) this.lookup(id);
      if (this.ambientBed) this.ambientBed.set(id, id === null ? undefined : this.defs.get(id), fadeSeconds);
    } catch (err) {
      this.warn(`ambient ${String(id)}`, err);
    }
  }

  /** (Re)apply the wanted loops: after the context was created or new definitions arrived. */
  private applyLoops(force: boolean): void {
    try {
      const apply = (ch: LoopChannel | null, id: string | null, fade: number): void => {
        if (!ch) return;
        const def = id === null ? undefined : this.defs.get(id);
        if (force) ch.force(id, def, fade);
        else ch.set(id, def, fade);
      };
      apply(this.base, this.wantMusic, this.wantMusicFade);
      apply(this.overlay, this.wantOverlay, this.wantOverlayFade);
      apply(this.ambientBed, this.wantAmbient, this.wantAmbientFade);
    } catch (err) {
      this.warn('loops', err);
    }
  }

  /** The overlay started / stopped sounding: duck or restore the base track. */
  private onOverlayChange(def: ManifestEvent | null, fade: number): void {
    if (!this.hasCtx) return;
    const level = def ? clamp01(def.baseLevel ?? this.o.overlayBaseLevel ?? 0.1) : 1;
    rampTo(this.graph.musicBase.gain, level, this.ctx.currentTime, Math.max(0.05, fade));
  }

  voice(id: string | undefined, fallbackSeconds: number): Promise<void> {
    try {
      const def = id ? this.lookup(id) : undefined;
      return this.speech.speak(id, def, fallbackSeconds, this.hasCtx ? this : null);
    } catch (err) {
      this.warn(`voice ${String(id)}`, err);
      return Promise.resolve();
    }
  }

  stopVoice(): void {
    try {
      this.speech.stop();
    } catch (err) {
      this.warn('stopVoice', err);
    }
  }

  setDucking(amount: number): void {
    this.duckAmount = clamp01(amount);
    if (this.speech.audible) this.applyDuck(true);
  }

  private applyDuck(on: boolean): void {
    if (!this.hasCtx) return;
    const t = this.ctx.currentTime;
    rampTo(this.graph.musicDuck.gain, on ? 1 - this.duckAmount : 1, t, on ? 0.25 : 0.6);
    rampTo(this.graph.ambientDuck.gain, on ? 1 - this.duckAmount * 0.5 : 1, t, on ? 0.25 : 0.6);
  }

  setVolumes(settings: AudioSettings): void {
    try {
      this.settings = { ...this.settings, ...settings };
      if (this.hasCtx) {
        applyVolumes(this.ctx, this.graph, this.settings, 0.05);
        this.applyRunState();
      }
    } catch (err) {
      this.warn('volumes', err);
    }
  }

  setListener(x: number, y: number): void {
    this.listenerX = x;
    this.listenerY = y;
  }

  // ── diagnostics / teardown ───────────────────────────────────────────────

  stats(): AudioBusStats {
    let playable = 0;
    for (const d of this.defs.values()) if (d.files.length > 0) playable++;
    return {
      state: this.hasCtx ? (this.ctx.state as string) : 'none',
      unlocked: this.everRan,
      events: this.defs.size,
      playable,
      missing: this.missing.size,
      music: this.wantMusic,
      overlay: this.wantOverlay,
      ambient: this.wantAmbient,
      voice: this.speech.current,
      oneShots: this.oneShots ? this.oneShots.stats() : null,
      buffers: this.hasCtx ? this.cache.stats() : null,
      placeholderBlips: this.synth.count,
      errors: this.errors,
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    try {
      if (this.doc) {
        this.doc.removeEventListener('visibilitychange', this.onVisibility);
        for (const type of GESTURE_EVENTS) this.doc.removeEventListener(type, this.onGesture, { capture: true });
      }
      this.speech.stop();
      if (this.hasCtx) {
        this.oneShots?.stopAll();
        this.base?.stopAll();
        this.overlay?.stopAll();
        this.ambientBed?.stopAll();
        this.cache.clear();
        if (typeof this.ctx.removeEventListener === 'function') this.ctx.removeEventListener('statechange', this.onState);
        const p = this.ctx.close();
        if (p && typeof p.then === 'function') p.then(undefined, () => undefined);
      }
    } catch (err) {
      this.warn('dispose', err);
    }
  }
}

function defaultContext(): AudioContext | null {
  const g = globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  const Ctor = g.AudioContext ?? g.webkitAudioContext;
  if (!Ctor) return null;
  try {
    return new Ctor({ latencyHint: 'interactive' });
  } catch {
    return new Ctor();
  }
}

/** decodeAudioData with both the promise and the legacy callback signature (old Safari). */
function decode(ctx: AudioContext, data: ArrayBuffer): Promise<AudioBuffer> {
  return new Promise<AudioBuffer>((resolve, reject) => {
    try {
      const p = ctx.decodeAudioData(data, resolve, reject) as Promise<AudioBuffer> | undefined;
      if (p && typeof p.then === 'function') p.then(resolve, reject);
    } catch (err) {
      reject(err);
    }
  });
}
