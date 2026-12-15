/**
 * Scope: collects everything a view sets up (subscriptions, DOM listeners, timers, RAF loops) and tears it all
 * down in one call. Every Screen / Panel owns one; it is disposed automatically on unmount.
 */
import type { Unsubscribe } from '@/shared/emitter';

export type Disposable = Unsubscribe | { dispose(): void };

export class Scope {
  private items: Disposable[] = [];
  private dead = false;

  get disposed(): boolean {
    return this.dead;
  }

  /** Register a cleanup (emitter unsubscribe, object with dispose()). Returns the argument for chaining. */
  add<T extends Disposable>(item: T): T {
    if (this.dead) {
      run(item);
      return item;
    }
    this.items.push(item);
    return item;
  }

  /** addEventListener that is removed on dispose. */
  listen<K extends keyof HTMLElementEventMap>(target: EventTarget, type: K, fn: (e: HTMLElementEventMap[K]) => void, opts?: AddEventListenerOptions | boolean): void;
  listen(target: EventTarget, type: string, fn: (e: Event) => void, opts?: AddEventListenerOptions | boolean): void;
  listen(target: EventTarget, type: string, fn: (e: never) => void, opts?: AddEventListenerOptions | boolean): void {
    target.addEventListener(type, fn as EventListener, opts);
    this.add(() => target.removeEventListener(type, fn as EventListener, opts));
  }

  timeout(fn: () => void, ms: number): () => void {
    const id = setTimeout(() => {
      if (!this.dead) fn();
    }, ms);
    const cancel = (): void => clearTimeout(id);
    this.add(cancel);
    return cancel;
  }

  interval(fn: () => void, ms: number): () => void {
    const id = setInterval(() => {
      if (!this.dead) fn();
    }, ms);
    const cancel = (): void => clearInterval(id);
    this.add(cancel);
    return cancel;
  }

  /** requestAnimationFrame loop with delta seconds (clamped to 0.1 s); stops on dispose. */
  raf(fn: (dt: number, time: number) => void): () => void {
    let id = 0;
    let last = 0;
    let stopped = false;
    const tick = (t: number): void => {
      if (stopped || this.dead) return;
      const dt = last === 0 ? 0 : Math.min(0.1, (t - last) / 1000);
      last = t;
      fn(dt, t / 1000);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    const cancel = (): void => {
      stopped = true;
      cancelAnimationFrame(id);
    };
    this.add(cancel);
    return cancel;
  }

  /** A child scope that dies with this one but can be disposed earlier (re-rendered sub-views). */
  child(): Scope {
    const c = new Scope();
    this.add(c);
    return c;
  }

  dispose(): void {
    if (this.dead) return;
    this.dead = true;
    const items = this.items;
    this.items = [];
    for (let i = items.length - 1; i >= 0; i--) {
      try {
        run(items[i] as Disposable);
      } catch (err) {
        console.error('[ui] cleanup failed', err);
      }
    }
  }
}

function run(item: Disposable): void {
  if (typeof item === 'function') item();
  else item.dispose();
}
