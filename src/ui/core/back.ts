/**
 * Back handling: Android back button / browser back (popstate) and Escape.
 *
 * A sentinel history entry is kept on top of the real one. Pressing back pops it; when the UI handled the back
 * (closed a sheet / modal / panel, navigated to the parent screen) the sentinel is pushed again. When nothing
 * handled it (root screen), the sentinel stays popped so the next back leaves the app as the platform expects.
 */
const STATE_KEY = 'rdeBack';

export class BackController {
  private armed = false;
  private disposed = false;

  constructor(private readonly handler: () => boolean) {
    window.addEventListener('popstate', this.onPop);
    window.addEventListener('keydown', this.onKey);
    this.arm();
  }

  /** Make sure the sentinel is in place (called after every navigation / panel change). */
  arm(): void {
    if (this.disposed || this.armed) return;
    try {
      const state = (history.state ?? {}) as Record<string, unknown>;
      if (state[STATE_KEY] !== true) history.pushState({ ...state, [STATE_KEY]: true }, '');
      this.armed = true;
    } catch {
      // history may be unavailable (sandboxed iframes); Escape still works
    }
  }

  private onPop = (e: PopStateEvent): void => {
    const state = (e.state ?? null) as Record<string, unknown> | null;
    if (state && state[STATE_KEY] === true) {
      // forward navigation back onto the sentinel
      this.armed = true;
      return;
    }
    this.armed = false;
    if (this.handler()) this.arm();
  };

  private onKey = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    const active = document.activeElement as HTMLElement | null;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
      active.blur();
      e.preventDefault();
      return;
    }
    if (this.handler()) e.preventDefault();
  };

  dispose(): void {
    this.disposed = true;
    window.removeEventListener('popstate', this.onPop);
    window.removeEventListener('keydown', this.onKey);
  }
}
