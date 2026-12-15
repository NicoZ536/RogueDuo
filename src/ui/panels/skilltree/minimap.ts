/** Overview mini-map of the tree canvas: one dot per node, a frame for the visible part, drag to navigate. */
import { h } from '../../core/dom';
import type { TreeLayout } from './layout';
import type { NodeVisual } from './model';

const SVG_NS = 'http://www.w3.org/2000/svg';
const MAX_W = 132;
const MAX_H = 92;

export class Minimap {
  readonly el: HTMLElement;
  private readonly svg: SVGSVGElement;
  private readonly frame: SVGRectElement;
  private readonly dots = new Map<string, SVGCircleElement>();
  private world = { width: 1, height: 1 };
  private shown = false;

  /** `onNavigate` receives the world point that should move to the centre of the canvas. */
  constructor(onNavigate: (wx: number, wy: number) => void) {
    this.svg = document.createElementNS(SVG_NS, 'svg');
    this.svg.setAttribute('class', 'st-minimap__svg');
    this.frame = document.createElementNS(SVG_NS, 'rect');
    this.frame.setAttribute('class', 'st-minimap__view');
    this.el = h('div.st-minimap', { hidden: true, role: 'img', aria: { label: 'Übersicht des Talentbaums – ziehen, um den Ausschnitt zu verschieben' }, data: { allowTouch: '' } });
    this.el.appendChild(this.svg);

    let active = false;
    const go = (e: PointerEvent): void => {
      const r = this.el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      onNavigate(((e.clientX - r.left) / r.width) * this.world.width, ((e.clientY - r.top) / r.height) * this.world.height);
    };
    this.el.addEventListener('pointerdown', (e) => {
      active = true;
      try {
        this.el.setPointerCapture(e.pointerId);
      } catch {
        // synthetic events have no active pointer
      }
      go(e);
      e.stopPropagation();
    });
    this.el.addEventListener('pointermove', (e) => {
      if (active) go(e);
    });
    const end = (): void => void (active = false);
    this.el.addEventListener('pointerup', end);
    this.el.addEventListener('pointercancel', end);
    this.el.addEventListener('click', (e) => e.stopPropagation());
  }

  setTree(layout: TreeLayout): void {
    this.world = { width: layout.width, height: layout.height };
    const scale = Math.min(MAX_W / layout.width, MAX_H / layout.height);
    this.el.style.width = `${Math.max(48, Math.round(layout.width * scale))}px`;
    this.el.style.height = `${Math.max(44, Math.round(layout.height * scale))}px`;
    this.svg.setAttribute('viewBox', `0 0 ${layout.width} ${layout.height}`);
    this.svg.setAttribute('preserveAspectRatio', 'none');
    while (this.svg.firstChild) this.svg.removeChild(this.svg.firstChild);
    this.dots.clear();
    const r = Math.max(14, 3.2 / scale);
    for (const n of layout.nodes) {
      const dot = document.createElementNS(SVG_NS, 'circle');
      dot.setAttribute('cx', String(n.x));
      dot.setAttribute('cy', String(n.y));
      dot.setAttribute('r', String(Math.round(r)));
      dot.setAttribute('class', 'st-minimap__dot');
      this.svg.appendChild(dot);
      this.dots.set(n.id, dot);
    }
    this.frame.setAttribute('stroke-width', String(Math.round(2 / scale)));
    this.svg.appendChild(this.frame);
  }

  update(visuals: readonly NodeVisual[], selected: string | null, matches: ReadonlySet<string> | null): void {
    for (const v of visuals) {
      const dot = this.dots.get(v.node.id);
      if (!dot) continue;
      let cls = `st-minimap__dot is-${v.state}`;
      if (v.node.id === selected) cls += ' is-selected';
      if (matches) cls += matches.has(v.node.id) ? ' is-match' : ' is-dim';
      if (dot.getAttribute('class') !== cls) dot.setAttribute('class', cls);
    }
  }

  /** Called from the canvas' frame callback: no layout reads, attributes only. */
  setView(rect: { x: number; y: number; w: number; h: number }, show: boolean): void {
    if (show !== this.shown) {
      this.shown = show;
      this.el.hidden = !show;
    }
    if (!show) return;
    this.frame.setAttribute('x', rect.x.toFixed(1));
    this.frame.setAttribute('y', rect.y.toFixed(1));
    this.frame.setAttribute('width', rect.w.toFixed(1));
    this.frame.setAttribute('height', rect.h.toFixed(1));
  }

  get visible(): boolean {
    return this.shown;
  }
}
