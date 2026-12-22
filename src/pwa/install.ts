/** Install prompt capture and standalone detection. Import early so `beforeinstallprompt` is not missed. */
import type { Unsubscribe } from '@/shared/emitter';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface InstallState {
  /** Started as an installed app (home screen / standalone / fullscreen display mode), or installed just now. */
  standalone: boolean;
  /** A native install prompt is available (Chromium / Android). */
  canPrompt: boolean;
  /** iPhone / iPad: installation only via Safari's share sheet. */
  ios: boolean;
  /** iOS but not Safari (Chrome / Firefox on iOS cannot install PWAs before iOS 16.4; show the Safari hint). */
  iosOtherBrowser: boolean;
}

let deferred: BeforeInstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();

function notify(): void {
  for (const fn of Array.from(listeners)) fn();
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    installed = true;
    notify();
  });
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;
  if (typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches || window.matchMedia('(display-mode: minimal-ui)').matches;
}

export function isIos(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  // iPadOS reports as Mac; touch points tell them apart
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/**
 * Taken once at the start: the title asks for full screen in a browser tab, and from then on the display mode there reads
 * 'fullscreen' as well. The tab would pass for the installed app: no way to install, but an offer to import a save.
 */
const startedStandalone = isStandalone();

export function installState(): InstallState {
  const ios = isIos();
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  return {
    standalone: installed || startedStandalone,
    canPrompt: deferred !== null,
    ios,
    iosOtherBrowser: ios && /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua),
  };
}

export function onInstallChange(fn: () => void): Unsubscribe {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Show the native install prompt (must be called from a user gesture). */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const ev = deferred;
  if (!ev) return 'unavailable';
  deferred = null;
  try {
    await ev.prompt();
    const choice = await ev.userChoice;
    notify();
    return choice.outcome;
  } catch {
    notify();
    return 'unavailable';
  }
}
