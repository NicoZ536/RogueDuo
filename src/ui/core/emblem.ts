/**
 * The eclipse emblem — brand mark of ROGUE DUO – ECLIPSE: a black disc with a pale-gold corona, the "diamond
 * ring" bead and two orbiting soul motes (the duo). Pure SVG; animation comes from CSS (.rd-emblem--animated).
 * Also used by scripts/gen-icons.mjs to render the PWA icons.
 */
export interface EmblemOptions {
  size?: number;
  animated?: boolean;
  /** Unique prefix for gradient ids when several emblems are on one page. */
  idPrefix?: string;
  /** Draw the two orbiting motes (default true). */
  orbit?: boolean;
  title?: string;
}

let counter = 0;

/** Deterministic pseudo random in [0,1) so the corona looks hand-drawn but never changes between renders. */
function rnd(i: number, salt: number): number {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function rays(count: number, salt: number, inner: number, minLen: number, maxLen: number, width: number): string {
  let out = '';
  for (let i = 0; i < count; i++) {
    const a = ((i + rnd(i, salt) * 0.6) / count) * Math.PI * 2;
    const len = minLen + (maxLen - minLen) * Math.pow(rnd(i, salt + 1), 1.6);
    const w = (width * (0.6 + rnd(i, salt + 2) * 0.8)) / inner;
    const x1 = 100 + Math.cos(a - w) * inner;
    const y1 = 100 + Math.sin(a - w) * inner;
    const x2 = 100 + Math.cos(a + w) * inner;
    const y2 = 100 + Math.sin(a + w) * inner;
    const x3 = 100 + Math.cos(a) * (inner + len);
    const y3 = 100 + Math.sin(a) * (inner + len);
    out += `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x3.toFixed(1)} ${y3.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}Z`;
  }
  return out;
}

export function emblemSvg(opts: EmblemOptions = {}): string {
  const size = opts.size ?? 120;
  const p = opts.idPrefix ?? `rde${++counter}`;
  const orbit = opts.orbit !== false;
  const cls = `rd-emblem${opts.animated ? ' rd-emblem--animated' : ''}`;
  const title = opts.title ? `<title>${opts.title}</title>` : '';
  return (
    `<svg class="${cls}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${size}" height="${size}"${opts.title ? ' role="img"' : ' aria-hidden="true"'}>${title}` +
    `<defs>` +
    `<radialGradient id="${p}h" cx="100" cy="100" r="100" gradientUnits="userSpaceOnUse">` +
    `<stop offset=".40" stop-color="#f3dba6" stop-opacity=".0"/><stop offset=".47" stop-color="#f3dba6" stop-opacity=".55"/>` +
    `<stop offset=".60" stop-color="#d9b36a" stop-opacity=".20"/><stop offset=".80" stop-color="#7a4fd0" stop-opacity=".07"/>` +
    `<stop offset="1" stop-color="#7a4fd0" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="${p}r" cx="100" cy="100" r="100" gradientUnits="userSpaceOnUse">` +
    `<stop offset=".46" stop-color="#fff3d2" stop-opacity=".95"/><stop offset=".62" stop-color="#d9b36a" stop-opacity=".5"/>` +
    `<stop offset=".95" stop-color="#d9b36a" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="${p}d" cx="88" cy="86" r="62" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0" stop-color="#1a1524"/><stop offset=".7" stop-color="#0b0a10"/><stop offset="1" stop-color="#050408"/></radialGradient>` +
    `<linearGradient id="${p}e" x1="60" y1="150" x2="150" y2="50" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0" stop-color="#fffbe9"/><stop offset=".35" stop-color="#f3dba6"/><stop offset="1" stop-color="#8a6a3a"/></linearGradient>` +
    `</defs>` +
    `<circle class="rd-emblem__halo" cx="100" cy="100" r="100" fill="url(#${p}h)"/>` +
    `<path class="rd-emblem__rays-b" d="${rays(18, 7, 47, 16, 50, 1.6)}" fill="url(#${p}r)" opacity=".8"/>` +
    `<path class="rd-emblem__rays-a" d="${rays(30, 3, 47, 7, 24, 2.4)}" fill="url(#${p}r)"/>` +
    (orbit
      ? `<g class="rd-emblem__orbit"><circle cx="100" cy="100" r="78" fill="none" stroke="#8a6a3a" stroke-opacity=".5" stroke-width=".7" stroke-dasharray="1 5"/>` +
        `<circle cx="178" cy="100" r="3.2" fill="#f3dba6"/><circle cx="178" cy="100" r="6" fill="#d9b36a" opacity=".25"/>` +
        `<circle cx="22" cy="100" r="3.2" fill="#6fe3e1"/><circle cx="22" cy="100" r="6" fill="#6fe3e1" opacity=".25"/></g>`
      : '') +
    `<circle cx="100" cy="100" r="50.5" fill="none" stroke="url(#${p}e)" stroke-width="3"/>` +
    `<circle cx="101.6" cy="98.4" r="49" fill="url(#${p}d)"/>` +
    `<g class="rd-emblem__bead"><circle cx="64.5" cy="135.5" r="5" fill="#fffbe9"/>` +
    `<path d="M64.5 121l2 12.5 12.5 2-12.5 2-2 12.5-2-12.5-12.5-2 12.5-2z" fill="#fff6d8" opacity=".9"/></g>` +
    `</svg>`
  );
}

export function emblemEl(opts: EmblemOptions = {}): SVGSVGElement {
  const tpl = document.createElement('template');
  tpl.innerHTML = emblemSvg(opts);
  return tpl.content.firstElementChild as SVGSVGElement;
}
