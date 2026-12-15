/** Eclipse progress ring (the game's leitmotif): a dark disc with a golden corona arc showing a fraction. */
import { h } from '../../../core/dom';

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(name: string, attrs: Record<string, string | number>): SVGElement {
  const el = document.createElementNS(SVG_NS, name);
  for (const k of Object.keys(attrs)) el.setAttribute(k, String(attrs[k]));
  return el;
}

export function emblemRing(fraction: number, value: string, label: string, size = 104): HTMLElement {
  const f = Math.max(0, Math.min(1, fraction));
  const r = 44;
  const len = 2 * Math.PI * r;
  const svg = svgEl('svg', { viewBox: '0 0 100 100', width: size, height: size, 'aria-hidden': 'true' });
  svg.append(
    svgEl('circle', { cx: 50, cy: 50, r, class: 'rd-cx-ring__track' }),
    svgEl('circle', { cx: 50, cy: 50, r, class: 'rd-cx-ring__arc', 'stroke-dasharray': `${(len * f).toFixed(2)} ${len.toFixed(2)}`, transform: 'rotate(-90 50 50)' }),
    svgEl('circle', { cx: 50, cy: 50, r: 36, class: 'rd-cx-ring__disc' }),
  );
  return h('div.rd-cx-ring', { role: 'img', aria: { label: `${label}: ${value}` }, style: { width: `${size}px`, height: `${size}px` } }, svg, h('div.rd-cx-ring__text', h('span.rd-cx-ring__value.rd-num', value), h('span.rd-cx-ring__label', label)));
}
