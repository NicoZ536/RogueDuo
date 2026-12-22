/** Small pure helpers shared by the effect modules. */
export function hash01(n: number): number {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
}
/** Mix a 0xRRGGBB colour towards warm paper white (k 0..1). */
export function hotter(hex: number, k: number): number {
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  return (Math.round(r + (255 - r) * k) << 16) | (Math.round(g + (240 - g) * k) << 8) | Math.round(b + (206 - b) * k);
}
export function mixHex(a: number, b: number, k: number): number {
  const r = ((a >> 16) & 255) * (1 - k) + ((b >> 16) & 255) * k;
  const g = ((a >> 8) & 255) * (1 - k) + ((b >> 8) & 255) * k;
  const c = (a & 255) * (1 - k) + (b & 255) * k;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(c);
}
export const easeOut3 = (u: number): number => 1 - (1 - u) * (1 - u) * (1 - u);
export const clampRange = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
