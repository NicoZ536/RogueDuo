/**
 * Pannable / zoomable tree surface.
 *
 * DOM: .st-canvas > .st-canvas__surface (gesture target) > .st-world (one CSS transform) > SVG line layer +
 * absolutely positioned node buttons. Nodes are created once per tree and updated in place; while dragging
 * only the world transform changes (one write per animation frame, no layout reads).
 *
 * Gestures: one finger pans, two fingers pinch, wheel zooms, double tap on the background toggles between the
 * whole tree and the home zoom. When the tree is zoomed out so far that a node would be smaller than a
 * 44 px touch target, nodes stop being buttons and a tap zooms in at that spot instead.
 */
import type { TalentTreeDef } from '@/data/types';
import type { PoolId } from '@/meta';
import { iconButton } from '../../core/components';
import { h } from '../../core/dom';
import { icon } from '../../core/icon';
import type { Scope } from '../../core/lifecycle';
import { NODE, NODE_BOX_H, NODE_BOX_W, NODE_TOP, type TreeLayout } from './layout';
import { Minimap } from './minimap';
import type { NodeVisual } from './model';
import { KIND_NAMES } from './text';
import { HOME_ZOOM, MAX_ZOOM, NO_INSETS, centerOn, clampView, fitView, isVisible, minZoom, overflows, visibleRect, zoomAt, type Insets, type Size, type View } from './viewport';

const SVG_NS = 'http://www.w3.org/2000/svg';
const MIN_TOUCH = 44;
/** Below this zoom the node names would be unreadable: they are hidden. */
const COMPACT_ZOOM = 0.72;
const DOUBLE_TAP_MS = 320;
/** Tier bands run past the tree on both sides, so they span the canvas at every zoom. */
const BLEED = 2400;

export interface CanvasCallbacks {
  /** A node was tapped (null = background). */
  onSelect(nodeId: string | null): void;
}

interface NodeEls {
  btn: HTMLButtonElement;
  tag: HTMLElement;
  rank: HTMLElement;
  rankKey: string;
  tagKey: string;
}

function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const k in attrs) el.setAttribute(k, String(attrs[k]));
  return el;
}

export class TreeCanvas {
  readonly el: HTMLElement;
  /** Slot for overlays the panel adds (tree title, hints). */
  readonly overlay: HTMLElement;
  private readonly surface: HTMLElement;
  private readonly world: HTMLElement;
  private readonly svg: SVGSVGElement;
  private readonly nodeLayer: HTMLElement;
  private readonly minimap: Minimap;
  private readonly zoomIn: HTMLButtonElement;
  private readonly zoomOut: HTMLButtonElement;

  private layout: TreeLayout | null = null;
  private pool: PoolId = 'class';
  private worldSize: Size = { width: 1, height: 1 };
  private viewport: Size = { width: 0, height: 0 };
  private insets: Insets = NO_INSETS;
  private view: View = { x: 0, y: 0, z: HOME_ZOOM };
  private readonly savedViews = new Map<string, View>();
  private pendingHome: string | null | undefined;

  private nodes = new Map<string, NodeEls>();
  private edges: { from: string; to: string; el: SVGPathElement; on: boolean }[] = [];
  private bands: { requiredPoints: number; el: SVGGElement }[] = [];
  private groups: { members: string[]; el: SVGGElement; plate: SVGGElement }[] = [];
  private edgeLayer: SVGGElement | null = null;

  private frame = 0;
  private glideTimer: ReturnType<typeof setTimeout> | null = null;
  private movingTimer: ReturnType<typeof setTimeout> | null = null;
  private momentum = 0;
  private far = false;
  private compact = false;

  // gesture state
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private rect = { left: 0, top: 0 };
  private drag: { id: number; sx: number; sy: number; vx: number; vy: number; moved: boolean; lastX: number; lastY: number; lastT: number; velX: number; velY: number } | null = null;
  private pinch: { d0: number; z0: number; wx: number; wy: number } | null = null;
  private swallowClickUntil = 0;
  private lastTap = { t: 0, x: 0, y: 0 };

  constructor(
    scope: Scope,
    private readonly cb: CanvasCallbacks,
  ) {
    this.svg = svgEl('svg', { class: 'st-lines' });
    this.nodeLayer = h('div.st-nodes');
    this.world = h('div.st-world');
    this.world.append(this.svg, this.nodeLayer);
    this.surface = h('div.st-canvas__surface', { data: { allowTouch: '' } }, this.world);
    this.overlay = h('div.st-canvas__overlay');
    this.minimap = new Minimap((wx, wy) => {
      this.stopMotion();
      this.setView(centerOn(wx, wy, this.view.z, this.worldSize, this.viewport, this.insets));
    });
    this.zoomIn = iconButton({ icon: 'plus', label: 'Vergrößern', onClick: () => this.zoomBy(1.3) });
    this.zoomOut = iconButton({ icon: 'minus', label: 'Verkleinern', onClick: () => this.zoomBy(1 / 1.3) });
    const fit = iconButton({ icon: 'map', label: 'Ganzen Baum zeigen', onClick: () => this.toggleFit() });
    const zoom = h('div.st-zoom', this.zoomIn, this.zoomOut, fit);
    this.el = h('div.st-canvas', this.surface, this.overlay, this.minimap.el, zoom);

    const s = this.surface;
    scope.listen(s, 'pointerdown', (e) => this.onPointerDown(e));
    scope.listen(s, 'pointermove', (e) => this.onPointerMove(e));
    scope.listen(s, 'pointerup', (e) => this.onPointerUp(e));
    scope.listen(s, 'pointercancel', (e) => this.onPointerUp(e));
    scope.listen(s, 'click', (e) => this.onClickCapture(e), true);
    scope.listen(s, 'click', (e) => this.onClick(e));
    scope.listen(s, 'wheel', (e) => this.onWheel(e), { passive: false });
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        const box = entries[0]?.contentRect;
        if (box) this.setViewportSize(box.width, box.height);
      });
      ro.observe(this.surface);
      scope.add(() => ro.disconnect());
    }
    scope.add(() => {
      cancelAnimationFrame(this.frame);
      cancelAnimationFrame(this.momentum);
      if (this.glideTimer) clearTimeout(this.glideTimer);
      if (this.movingTimer) clearTimeout(this.movingTimer);
    });
  }

  // ── tree ───────────────────────────────────────────────────────────────────

  /** Build the DOM for a tree. `focus` = node to bring into view the first time the tree is shown. */
  setTree(tree: TalentTreeDef, layout: TreeLayout, pool: PoolId, color: string, focus: string | null): void {
    if (this.layout) this.savedViews.set(this.layout.treeId, { ...this.view });
    this.stopMotion();
    this.layout = layout;
    this.pool = pool;
    this.worldSize = { width: layout.width, height: layout.height };
    this.el.style.setProperty('--st-accent', color);
    this.world.style.width = `${layout.width}px`;
    this.world.style.height = `${layout.height}px`;
    this.svg.setAttribute('width', String(layout.width));
    this.svg.setAttribute('height', String(layout.height));
    this.svg.setAttribute('viewBox', `0 0 ${layout.width} ${layout.height}`);
    while (this.svg.firstChild) this.svg.removeChild(this.svg.firstChild);
    while (this.nodeLayer.firstChild) this.nodeLayer.removeChild(this.nodeLayer.firstChild);
    this.nodes.clear();
    this.edges = [];
    this.bands = [];
    this.groups = [];

    // tier bands
    const bandLayer = svgEl('g', { class: 'st-bands' });
    layout.bands.forEach((band, i) => {
      const g = svgEl('g', { class: `st-band${i % 2 ? ' is-odd' : ''}` });
      g.appendChild(svgEl('rect', { x: -BLEED, y: band.top, width: layout.width + 2 * BLEED, height: band.height }));
      if (band.requiredPoints !== null) {
        g.classList.add('has-gate');
        g.appendChild(svgEl('path', { class: 'st-band__rule', d: `M${-BLEED} ${band.top + 0.5}H${layout.width + BLEED}` }));
        const label = svgEl('text', { class: 'st-band__label', x: 12, y: band.top + NODE_TOP + NODE / 2 - 2 });
        label.textContent = band.requiredPointsMax !== null ? `${band.requiredPoints}–${band.requiredPointsMax}` : String(band.requiredPoints);
        const unit = svgEl('text', { class: 'st-band__unit', x: 12, y: band.top + NODE_TOP + NODE / 2 + 14 });
        unit.textContent = pool === 'permanent' ? 'Scherben' : band.requiredPointsMax === null && band.requiredPoints === 1 ? 'Punkt' : 'Punkte';
        g.append(label, unit);
        this.bands.push({ requiredPoints: band.requiredPoints, el: g });
      }
      bandLayer.appendChild(g);
    });
    this.svg.appendChild(bandLayer);

    // exclusive-group brackets
    const groupLayer = svgEl('g', { class: 'st-groups' });
    const plateLayer = svgEl('g', { class: 'st-groups st-groups--plates' });
    for (const group of layout.groups) {
      const g = svgEl('g', { class: 'st-group' });
      if (group.rect) g.appendChild(svgEl('rect', { class: 'st-group__box', x: group.rect.x, y: group.rect.y, width: group.rect.w, height: group.rect.h, rx: 14 }));
      else for (const link of group.links) g.appendChild(svgEl('path', { class: 'st-group__link', d: link.d }));
      const text = `1 aus ${group.members.length}`;
      const w = 66;
      // the "1 aus n" plate sits above the prerequisite lines (own layer, appended after the edges)
      const plate = svgEl('g', { class: 'st-group st-group--plate' });
      plate.appendChild(svgEl('rect', { class: 'st-group__plate', x: group.label.x - w / 2, y: group.label.y - 10, width: w, height: 20, rx: 10 }));
      const label = svgEl('text', { class: 'st-group__label', x: group.label.x, y: group.label.y + 5, 'text-anchor': 'middle' });
      label.textContent = text;
      plate.appendChild(label);
      plateLayer.appendChild(plate);
      groupLayer.appendChild(g);
      this.groups.push({ members: group.members, el: g, plate });
    }
    this.svg.appendChild(groupLayer);

    // prerequisite lines
    this.edgeLayer = svgEl('g', { class: 'st-edges' });
    for (const edge of layout.edges) {
      const el = svgEl('path', { class: `st-edge${edge.any ? ' is-any' : ''}`, d: edge.d });
      this.edgeLayer.appendChild(el);
      this.edges.push({ from: edge.from, to: edge.to, el, on: false });
    }
    this.svg.appendChild(this.edgeLayer);
    this.svg.appendChild(plateLayer);

    // nodes
    for (const node of tree.nodes) {
      const geo = layout.byId.get(node.id);
      if (!geo) continue;
      const tag = h('span.st-node__tag', { hidden: true });
      const rank = h('span.st-node__rank');
      const btn = h(
        'button.st-node',
        { type: 'button', data: { node: node.id, kind: node.kind, state: 'locked' }, style: { left: `${geo.x - NODE_BOX_W / 2}px`, top: `${geo.y - NODE / 2 - NODE_TOP}px`, width: `${NODE_BOX_W}px`, height: `${NODE_BOX_H}px` } },
        h('span.st-node__shape', h('span.st-node__face', icon(node.icon, 34)), h('span.st-node__mark')),
        tag,
        rank,
        h('span.st-node__name', node.name),
      );
      this.nodeLayer.appendChild(btn);
      this.nodes.set(node.id, { btn, tag, rank, rankKey: '', tagKey: '' });
    }

    this.minimap.setTree(layout);
    const saved = this.savedViews.get(layout.treeId);
    if (saved && this.viewport.width > 0) this.setView(clampView(saved, this.worldSize, this.viewport, this.insets));
    else if (this.viewport.width > 0) this.home(focus);
    else this.pendingHome = focus;
  }

  /** Paint the state of every node, line, band and bracket (no DOM is rebuilt). */
  update(visuals: readonly NodeVisual[], selected: string | null, matches: ReadonlySet<string> | null, spentInTree: number): void {
    const rankOf = new Map<string, number>();
    for (const v of visuals) {
      rankOf.set(v.node.id, v.rank);
      const els = this.nodes.get(v.node.id);
      if (!els) continue;
      const btn = els.btn;
      if (btn.dataset.state !== v.state) btn.dataset.state = v.state;
      btn.classList.toggle('is-selected', v.node.id === selected);
      btn.classList.toggle('can-learn', v.canLearn);
      btn.classList.toggle('is-reachable', v.reachable);
      btn.classList.toggle('is-match', !!matches && matches.has(v.node.id));
      btn.classList.toggle('is-dim', !!matches && !matches.has(v.node.id));

      const rankKey = `${v.rank}/${v.node.maxRank}`;
      if (els.rankKey !== rankKey) {
        els.rankKey = rankKey;
        while (els.rank.firstChild) els.rank.removeChild(els.rank.firstChild);
        if (v.node.maxRank <= 5) for (let i = 0; i < v.node.maxRank; i++) els.rank.appendChild(h('i.st-pip', { class: i < v.rank ? 'is-on' : undefined }));
        else els.rank.appendChild(h('span.st-node__ranktext', rankKey));
      }
      const tagKey = v.tag ? `${v.tag.kind}:${v.tag.text}` : '';
      if (els.tagKey !== tagKey) {
        els.tagKey = tagKey;
        while (els.tag.firstChild) els.tag.removeChild(els.tag.firstChild);
        els.tag.hidden = !v.tag;
        if (v.tag) {
          els.tag.dataset.kind = v.tag.kind;
          if (v.tag.kind === 'lock') els.tag.appendChild(icon('lock', 12));
          else if (this.pool === 'permanent') els.tag.appendChild(icon('shard:soul', 12));
          els.tag.appendChild(document.createTextNode(v.tag.text));
        }
      }
      const stateText = v.state === 'maxed' ? 'vollständig gelernt' : v.state === 'allocated' ? 'gelernt' : v.state === 'available' ? 'verfügbar' : v.state === 'excluded' ? 'ausgeschlossen' : 'gesperrt';
      btn.setAttribute('aria-label', `${v.node.name}, ${KIND_NAMES[v.node.kind]}, Rang ${v.rank} von ${v.node.maxRank}, ${stateText}`);
    }
    for (const e of this.edges) {
      const on = (rankOf.get(e.from) ?? 0) > 0;
      const live = on && (rankOf.get(e.to) ?? 0) > 0;
      e.el.classList.toggle('is-on', on);
      e.el.classList.toggle('is-live', live);
      // satisfied lines are drawn above the unsatisfied ones
      if (on && !e.on) this.edgeLayer?.appendChild(e.el);
      e.on = on;
    }
    for (const b of this.bands) b.el.classList.toggle('is-open', spentInTree >= b.requiredPoints);
    for (const g of this.groups) {
      const decided = g.members.some((id) => (rankOf.get(id) ?? 0) > 0);
      g.el.classList.toggle('is-decided', decided);
      g.plate.classList.toggle('is-decided', decided);
    }
    this.minimap.update(visuals, selected, matches);
  }

  // ── view ───────────────────────────────────────────────────────────────────

  get zoom(): number {
    return this.view.z;
  }
  get currentView(): View {
    return { ...this.view };
  }
  get isFar(): boolean {
    return this.far;
  }
  get minimapVisible(): boolean {
    return this.minimap.visible;
  }

  setViewportSize(width: number, height: number): void {
    if (width === this.viewport.width && height === this.viewport.height) return;
    const first = this.viewport.width === 0;
    this.viewport = { width, height };
    if (!this.layout || width <= 0) return;
    if (first || this.pendingHome !== undefined) {
      const saved = this.savedViews.get(this.layout.treeId);
      if (saved && this.pendingHome === undefined) this.setView(clampView(saved, this.worldSize, this.viewport, this.insets));
      else this.home(this.pendingHome ?? null);
    } else this.setView(clampView(this.view, this.worldSize, this.viewport, this.insets));
  }

  /** Area covered by overlays (the side sheet): content is centred in the remaining part. */
  setInsets(insets: Partial<Insets>): void {
    const next = { ...NO_INSETS, ...insets };
    const cur = this.insets;
    if (next.left === cur.left && next.right === cur.right && next.top === cur.top && next.bottom === cur.bottom) return;
    this.insets = next;
    // overlays (filter button, zoom controls) stay in the uncovered part
    this.el.style.setProperty('--st-inset-r', `${Math.round(next.right)}px`);
    // the mini-map and the zoom limits depend on the free area
    if (this.layout && this.viewport.width > 0 && !this.frame) this.frame = requestAnimationFrame(this.apply);
  }

  /** Home view: designed node size, focused on a node (or the top of the tree). */
  home(focus: string | null = null): void {
    this.pendingHome = undefined;
    if (!this.layout) return;
    const geo = (focus && this.layout.byId.get(focus)) || null;
    const wx = geo ? geo.x : this.worldSize.width / 2;
    // keep the focused row in the upper part so the rows it unlocks are visible below it
    const wy = geo ? geo.y + (this.viewport.height - this.insets.top - this.insets.bottom) * 0.12 : (this.viewport.height - this.insets.top - this.insets.bottom) / 2;
    this.setView(centerOn(wx, wy, HOME_ZOOM, this.worldSize, this.viewport, this.insets));
  }

  /** Bring a node into the free area (animated) when it is hidden, e.g. behind the detail sheet. */
  reveal(nodeId: string, always = false): void {
    const geo = this.layout?.byId.get(nodeId);
    if (!geo) return;
    if (this.viewport.width <= 0) {
      // not measured yet (panel just mounted): centre on the node once the size is known
      this.pendingHome = nodeId;
      return;
    }
    const z = this.far ? HOME_ZOOM : this.view.z;
    if (!always && !this.far && isVisible(this.view, geo.x, geo.y, this.viewport, this.insets, (NODE / 2 + 8) * this.view.z)) return;
    this.glideTo(centerOn(geo.x, geo.y, z, this.worldSize, this.viewport, this.insets));
  }

  zoomBy(factor: number): void {
    const cx = this.insets.left + (this.viewport.width - this.insets.left - this.insets.right) / 2;
    const cy = this.insets.top + (this.viewport.height - this.insets.top - this.insets.bottom) / 2;
    this.glideTo(zoomAt(this.view, this.view.z * factor, cx, cy, this.worldSize, this.viewport, this.insets));
  }

  /** Whole tree ↔ home zoom (double tap, fit button). */
  toggleFit(sx?: number, sy?: number): void {
    const fit = fitView(this.worldSize, this.viewport, this.insets);
    if (Math.abs(this.view.z - fit.z) > 0.02 && fit.z < HOME_ZOOM - 0.02) this.glideTo(fit);
    else this.zoomHomeAt(sx ?? this.viewport.width / 2, sy ?? this.viewport.height / 2);
  }

  /** Home zoom with the world point under the screen point (sx, sy) moved to the centre. */
  zoomHomeAt(sx: number, sy: number): void {
    const wx = (sx - this.view.x) / this.view.z;
    const wy = (sy - this.view.y) / this.view.z;
    this.glideTo(centerOn(wx, wy, HOME_ZOOM, this.worldSize, this.viewport, this.insets));
  }

  private setView(v: View): void {
    this.view = v;
    this.markMoving();
    if (!this.frame) this.frame = requestAnimationFrame(this.apply);
  }

  private glideTo(v: View): void {
    this.stopMotion();
    this.world.classList.add('is-gliding');
    if (this.glideTimer) clearTimeout(this.glideTimer);
    this.glideTimer = setTimeout(() => this.world.classList.remove('is-gliding'), 260);
    this.setView(v);
  }

  private stopMotion(): void {
    cancelAnimationFrame(this.momentum);
    this.momentum = 0;
    if (this.glideTimer) {
      clearTimeout(this.glideTimer);
      this.glideTimer = null;
    }
    this.world.classList.remove('is-gliding');
  }

  /** `will-change` only while moving, so text is re-rasterised crisply once the view rests. */
  private markMoving(): void {
    if (!this.movingTimer) this.world.classList.add('is-moving');
    else clearTimeout(this.movingTimer);
    this.movingTimer = setTimeout(() => {
      this.movingTimer = null;
      this.world.classList.remove('is-moving');
    }, 220);
  }

  /** One style write per frame; reads nothing from layout. */
  private readonly apply = (): void => {
    this.frame = 0;
    const v = this.view;
    this.world.style.transform = `translate3d(${v.x.toFixed(2)}px,${v.y.toFixed(2)}px,0) scale(${v.z.toFixed(4)})`;
    const far = NODE_BOX_W * v.z < MIN_TOUCH;
    if (far !== this.far) {
      this.far = far;
      this.el.classList.toggle('is-far', far);
    }
    const compact = v.z < COMPACT_ZOOM;
    if (compact !== this.compact) {
      this.compact = compact;
      this.el.classList.toggle('is-compact', compact);
    }
    const lo = minZoom(this.worldSize, this.viewport, this.insets);
    this.zoomOut.disabled = v.z <= lo + 0.005;
    this.zoomIn.disabled = v.z >= MAX_ZOOM - 0.005;
    this.minimap.setView(visibleRect(v, this.worldSize, this.viewport), this.insets.right === 0 && overflows(v, this.worldSize, this.viewport));
  };

  // ── gestures ───────────────────────────────────────────────────────────────

  private local(e: { clientX: number; clientY: number }): { x: number; y: number } {
    return { x: e.clientX - this.rect.left, y: e.clientY - this.rect.top };
  }

  private onPointerDown(e: PointerEvent): void {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (this.pointers.size === 0) {
      const r = this.surface.getBoundingClientRect(); // once per gesture, never per frame
      this.rect = { left: r.left, top: r.top };
    }
    this.stopMotion();
    const p = this.local(e);
    this.pointers.set(e.pointerId, p);
    if (this.pointers.size === 1) {
      this.drag = { id: e.pointerId, sx: p.x, sy: p.y, vx: this.view.x, vy: this.view.y, moved: false, lastX: p.x, lastY: p.y, lastT: e.timeStamp, velX: 0, velY: 0 };
    } else if (this.pointers.size === 2) {
      this.startPinch();
    }
  }

  private startPinch(): void {
    const [a, b] = Array.from(this.pointers.values()) as [{ x: number; y: number }, { x: number; y: number }];
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    this.pinch = { d0: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), z0: this.view.z, wx: (mx - this.view.x) / this.view.z, wy: (my - this.view.y) / this.view.z };
    this.drag = null;
    this.swallowClickUntil = Infinity; // released again on the last pointerup
    this.el.classList.add('is-dragging');
  }

  private onPointerMove(e: PointerEvent): void {
    const prev = this.pointers.get(e.pointerId);
    if (!prev) return;
    const p = this.local(e);
    prev.x = p.x;
    prev.y = p.y;
    if (this.pinch && this.pointers.size >= 2) {
      // no array allocation per move event: read the first two pointers through the iterator
      const it = this.pointers.values();
      const a = it.next().value as { x: number; y: number };
      const b = it.next().value as { x: number; y: number };
      const d = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y));
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const z = Math.max(minZoom(this.worldSize, this.viewport, this.insets), Math.min(MAX_ZOOM, (this.pinch.z0 * d) / this.pinch.d0));
      this.setView(clampView({ z, x: mx - this.pinch.wx * z, y: my - this.pinch.wy * z }, this.worldSize, this.viewport, this.insets));
      return;
    }
    const drag = this.drag;
    if (!drag || drag.id !== e.pointerId) return;
    const dx = p.x - drag.sx;
    const dy = p.y - drag.sy;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < (e.pointerType === 'mouse' ? 5 : 9)) return;
      drag.moved = true;
      this.el.classList.add('is-dragging');
      try {
        this.surface.setPointerCapture(e.pointerId);
      } catch {
        // not an active pointer (synthetic event)
      }
    }
    const dt = Math.max(1, e.timeStamp - drag.lastT);
    drag.velX = 0.7 * drag.velX + 0.3 * ((p.x - drag.lastX) / dt);
    drag.velY = 0.7 * drag.velY + 0.3 * ((p.y - drag.lastY) / dt);
    drag.lastX = p.x;
    drag.lastY = p.y;
    drag.lastT = e.timeStamp;
    this.setView(clampView({ z: this.view.z, x: drag.vx + dx, y: drag.vy + dy }, this.worldSize, this.viewport, this.insets));
  }

  private onPointerUp(e: PointerEvent): void {
    if (!this.pointers.delete(e.pointerId)) return;
    if (this.pinch) {
      this.pinch = null;
      const rest = Array.from(this.pointers.entries())[0];
      if (rest) {
        // one finger stays down after a pinch: continue as a pan without a tap at the end
        const [id, p] = rest;
        this.drag = { id, sx: p.x, sy: p.y, vx: this.view.x, vy: this.view.y, moved: true, lastX: p.x, lastY: p.y, lastT: e.timeStamp, velX: 0, velY: 0 };
        return;
      }
    }
    const drag = this.drag;
    if (drag && drag.id === e.pointerId) {
      this.drag = null;
      if (drag.moved) {
        this.swallowClickUntil = e.timeStamp + 80;
        if (e.timeStamp - drag.lastT < 60) this.fling(drag.velX, drag.velY);
      }
    }
    if (this.pointers.size === 0) {
      this.el.classList.remove('is-dragging');
      if (this.swallowClickUntil === Infinity) this.swallowClickUntil = e.timeStamp + 80;
    }
  }

  private fling(vx: number, vy: number): void {
    let velX = vx * 16;
    let velY = vy * 16;
    if (Math.hypot(velX, velY) < 2) return;
    const step = (): void => {
      velX *= 0.93;
      velY *= 0.93;
      if (Math.hypot(velX, velY) < 0.5) {
        this.momentum = 0;
        return;
      }
      const next = clampView({ z: this.view.z, x: this.view.x + velX, y: this.view.y + velY }, this.worldSize, this.viewport, this.insets);
      if (next.x === this.view.x && next.y === this.view.y) {
        this.momentum = 0;
        return;
      }
      this.setView(next);
      this.momentum = requestAnimationFrame(step);
    };
    this.momentum = requestAnimationFrame(step);
  }

  private onClickCapture(e: MouseEvent): void {
    if (e.timeStamp < this.swallowClickUntil) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (this.swallowClickUntil !== Infinity) this.swallowClickUntil = 0;
  }

  private onClick(e: MouseEvent): void {
    const target = e.target as HTMLElement | null;
    const btn = target?.closest?.('.st-node') as HTMLElement | null;
    if (btn && !this.far) {
      this.lastTap.t = 0;
      this.cb.onSelect(btn.dataset.node ?? null);
      return;
    }
    const r = this.surface.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const double = e.timeStamp - this.lastTap.t < DOUBLE_TAP_MS && Math.hypot(x - this.lastTap.x, y - this.lastTap.y) < 32;
    if (this.far) {
      // overview: nodes are too small to hit — a tap zooms in where the finger is
      this.lastTap.t = 0;
      this.zoomHomeAt(x, y);
      return;
    }
    if (double) {
      this.lastTap.t = 0;
      this.toggleFit(x, y);
      return;
    }
    this.lastTap = { t: e.timeStamp, x, y };
    this.cb.onSelect(null);
  }

  private onWheel(e: WheelEvent): void {
    e.preventDefault();
    const r = this.surface.getBoundingClientRect();
    this.stopMotion();
    const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018));
    this.setView(zoomAt(this.view, this.view.z * factor, e.clientX - r.left, e.clientY - r.top, this.worldSize, this.viewport, this.insets));
  }
}
