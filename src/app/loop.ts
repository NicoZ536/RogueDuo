/**
 * The one requestAnimationFrame loop of the app.
 *
 *   frame = game.update(dt)  →  listeners.frame(dt, frame, game)  →  renderer.render(frame, dt)
 *
 * Listeners (game screen / HUD, audio director, perf monitor) register once; the loop itself never allocates.
 */
import type { GameClient } from './api';
import type { FrameView, GameRenderer } from '../render/api';
import type { SimEvent } from '../sim/api';

export interface FrameListener {
  /** Called once per rendered frame while a session exists, before the renderer draws. */
  frame?(dt: number, frame: FrameView, game: GameClient): void;
  /** Called for every simulation event of the running session, in order. */
  event?(e: SimEvent, game: GameClient): void;
  /** Called once per rendered frame even without a session (menus), after rendering. */
  idle?(dt: number): void;
  /**
   * Called for every animation frame of the browser with the interval to the previous one in ms, also for frames the
   * cap skips: the only place that sees the real rhythm of the display.
   */
  display?(intervalMs: number): void;
  /** Session started / ended. */
  session?(game: GameClient | null): void;
}

export interface GameLoopOptions {
  renderer: GameRenderer;
  getGame: () => GameClient | null;
  /** Wall clock in ms. */
  now?: () => number;
}

const MAX_DT = 0.1;
/** A display frame that comes this much too early for the cap (in ms) still counts as on time: Safari rounds to 1 ms. */
const CAP_TOLERANCE_MS = 1;

export class GameLoop {
  private readonly listeners: FrameListener[] = [];
  private readonly renderer: GameRenderer;
  private readonly getGame: () => GameClient | null;
  private readonly now: () => number;
  private raf = 0;
  private last = 0;
  private running = false;
  private visible = true;
  /** Minimum frame interval in ms (0 = display rate). */
  private minInterval = 0;
  /** Start of the running cap interval (not the last drawn frame: the remainder carries over). */
  private capStart = 0;
  /** Time of the previous animation frame, drawn or not (0 = none since start / pause). */
  private lastTick = 0;
  /** Measured frame delta of the last rendered frame in seconds. */
  frameDt = 0;

  private readonly tick = (t: number): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.tick);
    if (!this.visible) return;
    const interval = this.lastTick > 0 ? t - this.lastTick : 0;
    this.lastTick = t;
    if (interval > 0) this.notifyDisplay(interval);
    if (this.minInterval > 0 && !this.dueUnderCap(t)) return;
    let dt = (t - this.last) / 1000;
    this.last = t;
    if (dt <= 0) return;
    if (dt > MAX_DT) dt = MAX_DT;
    this.frameDt = dt;
    this.step(dt);
  };

  /**
   * Frame cap. The time a frame came too late is credited to the next interval, so the average reaches the chosen rate
   * on displays whose refresh is no multiple of it (60 on 90 Hz: two of three frames, not every second one).
   */
  private dueUnderCap(t: number): boolean {
    const cap = this.minInterval;
    const elapsed = t - this.capStart;
    if (elapsed < cap - CAP_TOLERANCE_MS) return false;
    const rest = elapsed % cap;
    // on time within the tolerance: a display that runs at the chosen rate must never build up a debt and skip a frame
    this.capStart = cap - rest <= CAP_TOLERANCE_MS ? t : t - rest;
    return true;
  }

  private notifyDisplay(intervalMs: number): void {
    const ls = this.listeners;
    for (let i = 0; i < ls.length; i++) {
      const l = ls[i]!;
      if (l.display) l.display(intervalMs);
    }
  }

  constructor(opts: GameLoopOptions) {
    this.renderer = opts.renderer;
    this.getGame = opts.getGame;
    this.now = opts.now ?? (() => performance.now());
  }

  add(listener: FrameListener): () => void {
    this.listeners.push(listener);
    return () => {
      const i = this.listeners.indexOf(listener);
      if (i >= 0) this.listeners.splice(i, 1);
    };
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = this.now();
    this.capStart = this.last;
    this.lastTick = 0;
    this.raf = requestAnimationFrame(this.tick);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  /** 0 = uncapped (display refresh rate). */
  setFpsCap(fps: number): void {
    this.minInterval = fps > 0 ? 1000 / fps : 0;
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    if (visible) {
      this.last = this.now();
      this.capStart = this.last;
      this.lastTick = 0;
    }
  }

  /** Dispatch a simulation event to all listeners (wired to GameClient 'event'). */
  dispatchEvent(e: SimEvent, game: GameClient): void {
    const ls = this.listeners;
    for (let i = 0; i < ls.length; i++) {
      const l = ls[i]!;
      if (l.event) l.event(e, game);
    }
  }

  notifySession(game: GameClient | null): void {
    const ls = this.listeners;
    for (let i = 0; i < ls.length; i++) {
      const l = ls[i]!;
      if (l.session) l.session(game);
    }
  }

  /** One frame (exposed for tests and for manual stepping in automated checks). */
  step(dt: number): void {
    const game = this.getGame();
    const ls = this.listeners;
    if (game) {
      const frame = game.update(dt);
      for (let i = 0; i < ls.length; i++) {
        const l = ls[i]!;
        if (l.frame) l.frame(dt, frame, game);
      }
      this.renderer.render(frame, dt);
    }
    for (let i = 0; i < ls.length; i++) {
      const l = ls[i]!;
      if (l.idle) l.idle(dt);
    }
  }
}
