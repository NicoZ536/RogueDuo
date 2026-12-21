/**
 * Haptic feedback through the Vibration API.
 *
 * Platform note: iOS Safari (and every iOS browser / installed PWA, all WebKit) does NOT implement
 * navigator.vibrate — on the primary target device these calls are silent no-ops; feedback there is visual and
 * audible only. Android Chrome supports it once the page has received a user gesture.
 */
export const HAPTIC = {
  press: 8,
  cast: 12,
  denied: [10, 40, 10] as number[],
  ultimate: [18, 30, 28] as number[],
  hurt: 24,
  downed: [60, 60, 120] as number[],
} as const;

export function hapticsSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

/** Fire a vibration pattern when enabled and supported; never throws. */
export function vibrate(enabled: boolean, pattern: number | readonly number[]): void {
  if (!enabled || !hapticsSupported()) return;
  // Chrome blocks (and logs) vibration before the first user gesture: stay silent until the page was activated
  const activation = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  if (activation && !activation.hasBeenActive) return;
  try {
    navigator.vibrate(pattern as number | number[]);
  } catch {
    // some embedded browsers throw when the document has not been interacted with yet
  }
}
