/** Tiny hex colour helpers for the icon frames (static hex output, no CSS colour functions needed). */

export type Rgb = readonly [number, number, number];

const HEX_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

export function isHex(s: string): boolean {
  return HEX_RE.test(s);
}

export function parseHex(hex: string): Rgb {
  let h = hex.slice(1);
  if (h.length === 3) h = h[0]! + h[0]! + h[1]! + h[1]! + h[2]! + h[2]!;
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function channel(v: number): string {
  const c = Math.max(0, Math.min(255, Math.round(v)));
  return (c < 16 ? '0' : '') + c.toString(16);
}

export function toHex(c: Rgb): string {
  return '#' + channel(c[0]) + channel(c[1]) + channel(c[2]);
}

/** Linear mix: t = 0 → a, t = 1 → b. */
export function mix(a: string, b: string, t: number): string {
  const ca = parseHex(a);
  const cb = parseHex(b);
  return toHex([ca[0] + (cb[0] - ca[0]) * t, ca[1] + (cb[1] - ca[1]) * t, ca[2] + (cb[2] - ca[2]) * t]);
}

/** Pulls a colour towards its own luma (amount 1 = fully grey). */
export function desaturate(hex: string, amount: number): string {
  const c = parseHex(hex);
  const l = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
  return toHex([c[0] + (l - c[0]) * amount, c[1] + (l - c[1]) * amount, c[2] + (l - c[2]) * amount]);
}
