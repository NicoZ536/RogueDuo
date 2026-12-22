/**
 * The banners that hang in the trophy hall, drawn from the image id of the cosmetic (CosmeticDef.value of kind
 * 'banner'). Cloth 48 × 72 with a swallowtail; the emblem follows the description of the cosmetic.
 */
import { h } from '../../../core/dom';

interface BannerArt {
  cloth: string;
  trim: string;
  /** SVG content on the cloth (static strings only). */
  emblem: string;
}

/** Points on a circle around the middle of the cloth. */
function around(n: number, r: number, draw: (x: string, y: string, i: number) => string): string {
  let out = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    out += draw((24 + Math.cos(a) * r).toFixed(1), (30 + Math.sin(a) * r).toFixed(1), i);
  }
  return out;
}

const ART: Record<string, BannerArt> = {
  // a golden ring with a gap on black cloth
  banner_saumwacht: { cloth: '#17141d', trim: '#d9b36a', emblem: '<path d="M29 18.2A13 13 0 1 1 19 18.2" fill="none" stroke="#d9b36a" stroke-width="3.4" stroke-linecap="round"/>' },
  // half black, half bright, a golden seam: the keep on the seam
  banner_zuflucht: {
    cloth: '#15121b',
    trim: '#d9b36a',
    emblem:
      '<path d="M24 4H44V66L34 58 24 66Z" fill="#cfc6b2"/><path d="M24 4V66" stroke="#d9b36a" stroke-width="2"/>' +
      '<path d="M13 41V25h4v4h4v-9h6v9h4v-4h4v16Z" fill="#8a6a3a" stroke="#d9b36a" stroke-width="1.2"/><path d="M21 41v-6a3 3 0 0 1 6 0v6Z" fill="#15121b"/>',
  },
  // a black sun on black, given away by its corona
  banner_ewige_finsternis: {
    cloth: '#0d0b12',
    trim: '#6b5836',
    emblem:
      around(12, 16, (x, y) => `<path d="M24 30L${x} ${y}" stroke="#b08a4a" stroke-width="1.6" stroke-linecap="round"/>`) +
      '<circle cx="24" cy="30" r="11.6" fill="#08070b" stroke="#e0c07a" stroke-width="1.6"/>',
  },
  // a pale golden sun on midnight blue
  banner_haus_elar: {
    cloth: '#1b2c4a',
    trim: '#d8c48a',
    emblem: around(8, 15, (x, y) => `<path d="M24 30L${x} ${y}" stroke="#d8c48a" stroke-width="2.4" stroke-linecap="round"/>`) + '<circle cx="24" cy="30" r="8" fill="#e6d6a4" stroke="#1b2c4a" stroke-width="1.6"/>',
  },
  // fourteen pairs of iron rings on night violet, thirteen of them filled in
  banner_vierzehn: {
    cloth: '#221b33',
    trim: '#8d93a0',
    emblem: around(14, 15.5, (x, y, i) => `<circle cx="${x}" cy="${y}" r="2.5" fill="${i === 0 ? 'none' : '#8d93a0'}" stroke="#c3c8d2" stroke-width="1"/>`) + '<circle cx="21.5" cy="30" r="5" fill="none" stroke="#8d93a0" stroke-width="1.6"/><circle cx="26.5" cy="30" r="5" fill="none" stroke="#8d93a0" stroke-width="1.6"/>',
  },
  // two golden rings linked into each other on dark violet
  banner_ewiger_pakt: {
    cloth: '#2a1b40',
    trim: '#d9b36a',
    emblem:
      '<circle cx="18.5" cy="30" r="9" fill="none" stroke="#d9b36a" stroke-width="3"/><circle cx="29.5" cy="30" r="9" fill="none" stroke="#f0d79a" stroke-width="3"/>' +
      '<path d="M22.4 21.9A9 9 0 0 1 27.4 28.4" fill="none" stroke="#d9b36a" stroke-width="3"/>',
  },
};

export function hasBannerArt(imageId: string): boolean {
  return ART[imageId] !== undefined;
}

/** Banner on its rod, `height` CSS pixels tall. Unknown image ids (later content) hang as plain cloth. */
export function bannerArt(imageId: string, height: number): HTMLElement {
  const art = ART[imageId] ?? { cloth: '#2a2536', trim: '#8a6a3a', emblem: '' };
  const el = h('span.rd-cx-banner', { data: { banner: imageId }, aria: { hidden: true }, style: { height: `${height}px`, width: `${Math.round((height * 48) / 72)}px` } });
  el.innerHTML =
    '<svg viewBox="0 0 48 72" width="100%" height="100%">' +
    `<path d="M4 4H44V66L34 58 24 66 14 58 4 66Z" fill="${art.cloth}"/>${art.emblem}` +
    `<path d="M4 4H44V66L34 58 24 66 14 58 4 66Z" fill="none" stroke="${art.trim}" stroke-width="1.4"/>` +
    '<path d="M1 3H47" stroke="#8a6a3a" stroke-width="3" stroke-linecap="round"/></svg>';
  return el;
}
