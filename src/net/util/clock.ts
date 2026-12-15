import type { LinkStats } from '../api';

/** Monotonic milliseconds (performance.now where available). */
export function monoNow(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now();
}

/** German description of the selected ICE route for the diagnostics log. */
export function routeText(route: LinkStats['route']): string {
  switch (route) {
    case 'host':
      return 'direkt im lokalen Netz';
    case 'srflx':
      return 'direkt über das Internet (STUN)';
    case 'prflx':
      return 'direkt (peer-reflexiv)';
    case 'relay':
      return 'über TURN-Relay';
    default:
      return 'unbekannt';
  }
}
