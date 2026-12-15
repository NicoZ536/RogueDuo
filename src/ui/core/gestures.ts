/** Touch helpers: long-press, drag-scroll for non-touch pointers, scroll fade edges. */
import type { Unsubscribe } from '@/shared/emitter';

export interface LongPressOptions {
  /** Hold time in ms (default 420). */
  ms?: number;
  /** Movement in px that cancels the press (default 10). */
  tolerance?: number;
}

/**
 * Call `fn` when the element is held. The click that would follow the release is swallowed, so an element can
 * have both a tap action and a long-press action (e.g. tap = equip, hold = details).
 */
export function longPress(el: HTMLElement, fn: (e: PointerEvent) => void, opts: LongPressOptions = {}): Unsubscribe {
  const ms = opts.ms ?? 420;
  const tol = opts.tolerance ?? 10;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let sx = 0;
  let sy = 0;
  let fired = false;

  const cancel = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  const down = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    fired = false;
    sx = e.clientX;
    sy = e.clientY;
    cancel();
    timer = setTimeout(() => {
      timer = null;
      fired = true;
      fn(e);
    }, ms);
  };
  const move = (e: PointerEvent): void => {
    if (timer !== null && Math.hypot(e.clientX - sx, e.clientY - sy) > tol) cancel();
  };
  const click = (e: MouseEvent): void => {
    if (fired) {
      fired = false;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };
  const ctx = (e: Event): void => e.preventDefault();

  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', cancel);
  el.addEventListener('pointercancel', cancel);
  el.addEventListener('pointerleave', cancel);
  el.addEventListener('click', click, true);
  el.addEventListener('contextmenu', ctx);
  return () => {
    cancel();
    el.removeEventListener('pointerdown', down);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', cancel);
    el.removeEventListener('pointercancel', cancel);
    el.removeEventListener('pointerleave', cancel);
    el.removeEventListener('click', click, true);
    el.removeEventListener('contextmenu', ctx);
  };
}

/**
 * Drag-to-scroll with momentum for mouse / pen pointers (desktop testing, DeX, iPad with trackpad).
 * Touch pointers are left to the browser's native momentum scrolling, which already separates taps from pans.
 * A drag beyond `threshold` px swallows the following click so that list rows are not triggered by a scroll.
 */
export function dragScroll(el: HTMLElement, opts: { axis?: 'y' | 'x'; threshold?: number } = {}): Unsubscribe {
  const axis = opts.axis ?? 'y';
  const threshold = opts.threshold ?? 6;
  let active = false;
  let dragging = false;
  let start = 0;
  let startScroll = 0;
  let last = 0;
  let lastT = 0;
  let vel = 0;
  let raf = 0;
  let swallow = false;

  const pos = (e: PointerEvent): number => (axis === 'y' ? e.clientY : e.clientX);
  const get = (): number => (axis === 'y' ? el.scrollTop : el.scrollLeft);
  const set = (v: number): void => {
    if (axis === 'y') el.scrollTop = v;
    else el.scrollLeft = v;
  };

  const down = (e: PointerEvent): void => {
    if (e.pointerType === 'touch' || e.button !== 0) return;
    const t = e.target as HTMLElement | null;
    if (t && t.closest('input, textarea, select')) return;
    cancelAnimationFrame(raf);
    active = true;
    dragging = false;
    start = last = pos(e);
    startScroll = get();
    lastT = e.timeStamp;
    vel = 0;
  };
  const move = (e: PointerEvent): void => {
    if (!active) return;
    const p = pos(e);
    if (!dragging && Math.abs(p - start) > threshold) {
      dragging = true;
      el.classList.add('is-dragging');
    }
    if (dragging) {
      const dt = Math.max(1, e.timeStamp - lastT);
      vel = 0.7 * vel + 0.3 * ((last - p) / dt);
      set(startScroll + (start - p));
      e.preventDefault();
    }
    last = p;
    lastT = e.timeStamp;
  };
  const up = (): void => {
    if (!active) return;
    active = false;
    if (!dragging) return;
    dragging = false;
    swallow = true;
    setTimeout(() => (swallow = false), 0);
    el.classList.remove('is-dragging');
    let v = vel * 16;
    const glide = (): void => {
      if (Math.abs(v) < 0.4) return;
      set(get() + v);
      v *= 0.94;
      raf = requestAnimationFrame(glide);
    };
    raf = requestAnimationFrame(glide);
  };
  const click = (e: MouseEvent): void => {
    if (swallow) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  el.addEventListener('pointerdown', down);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  el.addEventListener('click', click, true);
  return () => {
    cancelAnimationFrame(raf);
    el.removeEventListener('pointerdown', down);
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    el.removeEventListener('click', click, true);
  };
}

/** Keep the `can-up` / `can-down` classes (fade edges) of a vertical scroll area in sync. */
export function watchScrollEdges(el: HTMLElement): Unsubscribe {
  let queued = false;
  const update = (): void => {
    queued = false;
    const max = el.scrollHeight - el.clientHeight;
    el.classList.toggle('can-up', el.scrollTop > 2);
    el.classList.toggle('can-down', el.scrollTop < max - 2);
  };
  const schedule = (): void => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };
  el.addEventListener('scroll', schedule, { passive: true });
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
  ro?.observe(el);
  const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(schedule) : null;
  mo?.observe(el, { childList: true, subtree: true });
  schedule();
  return () => {
    el.removeEventListener('scroll', schedule);
    ro?.disconnect();
    mo?.disconnect();
  };
}
