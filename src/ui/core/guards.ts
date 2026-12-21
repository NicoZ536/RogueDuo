/**
 * Document-level guards that make the page behave like a native game: no pinch / double-tap zoom, no context
 * menus or callouts, no rubber-band scrolling outside of scroll areas.
 */
import type { Unsubscribe } from '@/shared/emitter';

const SCROLLABLE = '.rd-scroll, input, textarea, select, [data-allow-touch]';

export function installGuards(): Unsubscribe {
  const prevent = (e: Event): void => e.preventDefault();

  const onContext = (e: Event): void => {
    const t = e.target as HTMLElement | null;
    if (t && t.closest && t.closest('input, textarea')) return;
    e.preventDefault();
  };
  const onTouchMove = (e: TouchEvent): void => {
    if (e.touches.length > 1) {
      // multi-touch (joystick + buttons) may arrive while a move is no longer cancelable: never force it
      if (e.cancelable) e.preventDefault();
      return;
    }
    const t = e.target as HTMLElement | null;
    if (t && t.closest && t.closest(SCROLLABLE)) return;
    if (e.cancelable) e.preventDefault();
  };
  const onWheel = (e: WheelEvent): void => {
    // ctrl + wheel = browser zoom on desktop / trackpad pinch
    if (e.ctrlKey) e.preventDefault();
  };

  document.addEventListener('contextmenu', onContext);
  document.addEventListener('gesturestart', prevent);
  document.addEventListener('gesturechange', prevent);
  document.addEventListener('dblclick', prevent);
  document.addEventListener('touchmove', onTouchMove, { passive: false });
  document.addEventListener('wheel', onWheel, { passive: false });
  document.addEventListener('dragstart', prevent);
  return () => {
    document.removeEventListener('contextmenu', onContext);
    document.removeEventListener('gesturestart', prevent);
    document.removeEventListener('gesturechange', prevent);
    document.removeEventListener('dblclick', prevent);
    document.removeEventListener('touchmove', onTouchMove);
    document.removeEventListener('wheel', onWheel);
    document.removeEventListener('dragstart', prevent);
  };
}
