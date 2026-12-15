/** Screen wake lock, fullscreen and orientation lock — all best effort; every call is safe where unsupported. */

interface WakeLockSentinelLike {
  released: boolean;
  release(): Promise<void>;
  addEventListener(type: 'release', fn: () => void): void;
}

let wanted = false;
let sentinel: WakeLockSentinelLike | null = null;
let listening = false;

async function acquire(): Promise<void> {
  const wl = (navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> } }).wakeLock;
  if (!wl || !wanted || (sentinel && !sentinel.released) || document.visibilityState !== 'visible') return;
  try {
    const s = await wl.request('screen');
    sentinel = s;
    s.addEventListener('release', () => {
      if (sentinel === s) sentinel = null;
    });
    if (!wanted) void s.release();
  } catch {
    // denied (battery saver, not visible) — retried on the next visibility change
  }
}

/** Keep the screen awake while playing. The lock is dropped by the browser in the background and re-acquired here. */
export function setWakeLock(on: boolean): void {
  wanted = on;
  if (typeof document === 'undefined') return;
  if (!listening) {
    listening = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void acquire();
    });
  }
  if (on) void acquire();
  else if (sentinel) {
    const s = sentinel;
    sentinel = null;
    void s.release().catch(() => undefined);
  }
}

export function wakeLockActive(): boolean {
  return sentinel !== null && !sentinel.released;
}

export function wakeLockSupported(): boolean {
  return typeof navigator !== 'undefined' && 'wakeLock' in navigator;
}

/** Fullscreen is available on Android / desktop; iPhone Safari has no element fullscreen (installed PWA is fullscreen anyway). */
export function fullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
  return typeof el.requestFullscreen === 'function' || typeof el.webkitRequestFullscreen === 'function';
}

/** Request fullscreen from a user gesture. Resolves false when unsupported / refused. */
export async function requestFullscreen(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  if (document.fullscreenElement) return true;
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
  try {
    if (typeof el.requestFullscreen === 'function') {
      await el.requestFullscreen({ navigationUI: 'hide' });
      return true;
    }
    if (typeof el.webkitRequestFullscreen === 'function') {
      await el.webkitRequestFullscreen();
      return true;
    }
  } catch {
    // refused
  }
  return false;
}

/** Try to lock the orientation to landscape (Android: needs fullscreen or an installed PWA; iOS: unsupported). */
export async function lockLandscape(): Promise<boolean> {
  const o = (typeof screen !== 'undefined' ? screen.orientation : undefined) as (ScreenOrientation & { lock?: (o: string) => Promise<void> }) | undefined;
  if (!o || typeof o.lock !== 'function') return false;
  try {
    await o.lock('landscape');
    return true;
  } catch {
    return false;
  }
}
