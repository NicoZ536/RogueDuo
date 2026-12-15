/** Thin wrapper around the icon library (src/ui/icons, owned by the icon agent) with UI-kit defaults. */
import { hasIcon, iconEl, iconSvg, type IconOpts } from '../icons';

export type { IconOpts };
export { hasIcon, iconSvg };

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Neutral diamond used when the icon library cannot draw an id (keeps layouts intact, never throws). */
function placeholder(size: number): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', 'M12 3l9 9-9 9-9-9z');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.5');
  svg.appendChild(path);
  return svg;
}

/** Inline SVG element for an icon id ('<glyph>' or '<glyph>:<tint>'). */
export function icon(id: string, size = 20, opts: Omit<IconOpts, 'size'> = {}): SVGSVGElement {
  let el: SVGSVGElement;
  try {
    el = iconEl(id, { ...opts, size });
  } catch (err) {
    console.warn(`[ui] icon "${id}" could not be drawn`, err);
    el = placeholder(size);
  }
  if (!opts.title) el.setAttribute('aria-hidden', 'true');
  el.style.flex = 'none';
  return el;
}
