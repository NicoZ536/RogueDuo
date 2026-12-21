/**
 * Performance overlay DOM: a small FPS counter or a detailed panel with a frame-time graph.
 *
 * The overlay never updates on its own — the monitor calls `update()` at most 4×/s. Text lives in two text
 * nodes that are only written when their string changed, the graph is one small 2D canvas. The element ignores
 * pointer input and sits inside the safe area. It works without a document (Node) as a no-op.
 */
import type { FrameRing } from './ring';

export type OverlayMode = 'off' | 'fps' | 'detail';
export type OverlayAnchor = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

/** The values the overlay prints (structural subset of PerfSnapshot, see ./monitor.ts). */
export interface OverlayData {
  fps: number;
  frameMs: number;
  frameMsP95: number;
  frameMsP99: number;
  low1Fps: number;
  longFrames: number;
  cpuMs: number;
  frameCpuMs: number;
  gpuMs: number;
  drawCalls: number;
  triangles: number;
  particles: number;
  lights: number;
  visibleEnts: number;
  totalEnts: number;
  width: number;
  height: number;
  renderScale: number;
  heapMb: number;
  refreshHz: number;
  qualityLevel: number;
  qualityMax: number;
  qualityLabel: string;
}

const STYLE_ID = 'rd-perf-style';
const GRAPH_W = 168;
const GRAPH_H = 44;
const GRAPH_BARS = 84;

const CSS = `
.rd-perf{position:fixed;z-index:var(--rd-z-perf,90);pointer-events:none;-webkit-user-select:none;user-select:none;
  margin:0;padding:3px 7px;border-radius:6px;border:1px solid rgba(217,179,106,.35);background:rgba(11,10,16,.74);
  color:#e8dfc8;font:600 11px/1.32 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-variant-numeric:tabular-nums;
  white-space:pre;contain:content;text-shadow:0 1px 1px rgba(0,0,0,.8)}
.rd-perf[data-anchor="top-left"]{top:calc(env(safe-area-inset-top,0px) + 4px);left:calc(env(safe-area-inset-left,0px) + 4px)}
.rd-perf[data-anchor="top-right"]{top:calc(env(safe-area-inset-top,0px) + 4px);right:calc(env(safe-area-inset-right,0px) + 4px)}
.rd-perf[data-anchor="bottom-left"]{bottom:calc(env(safe-area-inset-bottom,0px) + 4px);left:calc(env(safe-area-inset-left,0px) + 4px)}
.rd-perf[data-anchor="bottom-right"]{bottom:calc(env(safe-area-inset-bottom,0px) + 4px);right:calc(env(safe-area-inset-right,0px) + 4px)}
.rd-perf-fps{display:block;font-size:13px;color:#8fe36a}
.rd-perf[data-state="warn"] .rd-perf-fps{color:#ffd66a}
.rd-perf[data-state="bad"] .rd-perf-fps{color:#ff5a52}
.rd-perf-text{display:block;color:#cfc6ae;font-weight:500}
.rd-perf-graph{display:block;margin-top:3px;width:${GRAPH_W}px;height:${GRAPH_H}px;border-radius:3px;background:rgba(0,0,0,.35)}
.rd-perf[data-mode="fps"]{padding:1px 6px}
.rd-perf[data-mode="fps"] .rd-perf-text,.rd-perf[data-mode="fps"] .rd-perf-graph{display:none}
`;

function f1(v: number): string {
  return v.toFixed(1);
}

/** Headline of both modes, e.g. "118 fps"; one decimal below 10 fps, "– fps" before the first frame. */
export function formatFps(d: OverlayData): string {
  if (!(d.fps > 0)) return '– fps';
  if (d.fps < 9.95) return `${f1(d.fps)} fps`;
  return `${Math.round(d.fps)} fps`;
}

/** Text block of the detailed panel (German labels). Pure — unit tested. */
export function formatDetail(d: OverlayData): string {
  const gpu = d.gpuMs >= 0 ? f1(d.gpuMs) : '–';
  const frameCpu = d.frameCpuMs >= 0 ? ` (Frame ${f1(d.frameCpuMs)})` : '';
  const tris = d.triangles >= 1000 ? `${(d.triangles / 1000).toFixed(d.triangles >= 100000 ? 0 : 1)}k` : String(d.triangles);
  const dq = d.qualityLevel >= 0 ? `\nDyn. Qualität ${d.qualityLevel}/${d.qualityMax}${d.qualityLabel ? ' ' + d.qualityLabel : ''}` : '';
  const heap = d.heapMb >= 0 ? `\nHeap ${Math.round(d.heapMb)} MB` : '';
  const hz = d.refreshHz > 0 ? ` · ${d.refreshHz} Hz` : '';
  return (
    `Ø ${f1(d.frameMs)} · p95 ${f1(d.frameMsP95)} · p99 ${f1(d.frameMsP99)} ms\n` +
    `1%-Low ${Math.round(d.low1Fps)} fps · Ruckler ${d.longFrames}${hz}\n` +
    `CPU ${f1(d.cpuMs)}${frameCpu} · GPU ${gpu} ms\n` +
    `Draws ${d.drawCalls} · Dreiecke ${tris}\n` +
    `Effekte ${d.particles} · Lichter ${d.lights} · Ent ${d.visibleEnts}/${d.totalEnts}\n` +
    `${d.width}×${d.height} @ ${d.renderScale.toFixed(2)}` +
    dq +
    heap
  );
}

export class PerfOverlay {
  mode: OverlayMode = 'off';
  /** Number of DOM refreshes performed (throttling is the monitor's job; exposed for tests). */
  updates = 0;

  private readonly parent: HTMLElement | null;
  private readonly anchor: OverlayAnchor;
  private root: HTMLDivElement | null = null;
  private fpsNode: Text | null = null;
  private textNode: Text | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private lastFps = '';
  private lastText = '';
  private lastState = '';
  private pixelRatio = 1;

  constructor(parent?: HTMLElement | null, anchor: OverlayAnchor = 'bottom-left') {
    this.parent = parent ?? (typeof document !== 'undefined' ? document.body : null);
    this.anchor = anchor;
  }

  /** The overlay root element once it has been created (null while never shown). */
  get element(): HTMLElement | null {
    return this.root;
  }

  setMode(mode: OverlayMode): void {
    if (mode === this.mode) return;
    this.mode = mode;
    if (mode === 'off') {
      if (this.root) this.root.style.display = 'none';
      return;
    }
    const root = this.ensure();
    if (!root) return;
    root.style.display = '';
    root.dataset.mode = mode;
    // force a full repaint of text and graph on the next update
    this.lastFps = '';
    this.lastText = '';
  }

  private ensure(): HTMLDivElement | null {
    if (this.root) return this.root;
    if (typeof document === 'undefined' || !this.parent) return null;
    if (!document.getElementById(STYLE_ID)) {
      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = CSS;
      document.head.appendChild(style);
    }
    const root = document.createElement('div');
    root.className = 'rd-perf';
    root.dataset.anchor = this.anchor;
    root.dataset.state = 'ok';
    root.setAttribute('aria-hidden', 'true');
    const fps = document.createElement('span');
    fps.className = 'rd-perf-fps';
    this.fpsNode = document.createTextNode('– fps');
    fps.appendChild(this.fpsNode);
    const text = document.createElement('span');
    text.className = 'rd-perf-text';
    this.textNode = document.createTextNode('');
    text.appendChild(this.textNode);
    const canvas = document.createElement('canvas');
    canvas.className = 'rd-perf-graph';
    this.pixelRatio = Math.min(2, Math.max(1, Math.round((typeof window !== 'undefined' && window.devicePixelRatio) || 1)));
    canvas.width = GRAPH_W * this.pixelRatio;
    canvas.height = GRAPH_H * this.pixelRatio;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      ctx = null; // no 2D canvas (test DOM): text only
    }
    this.canvas = canvas;
    this.ctx = ctx;
    root.append(fps, text, canvas);
    this.parent.appendChild(root);
    this.root = root;
    return root;
  }

  /**
   * Refresh the visible parts. `targetMs` is the frame budget used for colouring (state colour of the headline,
   * guide lines and bar colours of the graph).
   */
  update(data: OverlayData, ring: FrameRing, targetMs: number): void {
    if (this.mode === 'off' || !this.root) return;
    this.updates++;
    const fps = formatFps(data);
    if (fps !== this.lastFps && this.fpsNode) {
      this.lastFps = fps;
      this.fpsNode.data = fps;
    }
    const state = data.frameMsP95 > targetMs * 1.6 ? 'bad' : data.frameMsP95 > targetMs * 1.15 ? 'warn' : 'ok';
    if (state !== this.lastState) {
      this.lastState = state;
      this.root.dataset.state = state;
    }
    if (this.mode !== 'detail') return;
    const text = formatDetail(data);
    if (text !== this.lastText && this.textNode) {
      this.lastText = text;
      this.textNode.data = text;
    }
    this.drawGraph(ring, targetMs);
  }

  private drawGraph(ring: FrameRing, targetMs: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const pr = this.pixelRatio;
    const w = GRAPH_W * pr;
    const h = GRAPH_H * pr;
    const top = targetMs * 3; // the target line sits at one third of the height
    const barW = w / GRAPH_BARS;
    const n = Math.min(GRAPH_BARS, ring.count);
    ctx.clearRect(0, 0, w, h);
    // guide lines: target and 2 × target
    ctx.fillStyle = 'rgba(232,223,200,0.28)';
    ctx.fillRect(0, Math.round(h - (h * 1) / 3), w, pr);
    ctx.fillStyle = 'rgba(232,223,200,0.14)';
    ctx.fillRect(0, Math.round(h - (h * 2) / 3), w, pr);
    // three passes (one fill per colour class) keep the number of canvas state changes constant
    for (let pass = 0; pass < 3; pass++) {
      ctx.fillStyle = pass === 0 ? '#8fe36a' : pass === 1 ? '#ffd66a' : '#ff5a52';
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const ms = ring.at(i);
        const cls = ms > targetMs * 1.6 ? 2 : ms > targetMs * 1.15 ? 1 : 0;
        if (cls !== pass) continue;
        const bh = Math.max(pr, Math.min(h, (ms / top) * h));
        // newest frame on the right
        ctx.rect(w - (i + 1) * barW, h - bh, Math.max(1, barW - pr * 0.5), bh);
      }
      ctx.fill();
    }
  }

  dispose(): void {
    if (this.root && this.root.parentNode) this.root.parentNode.removeChild(this.root);
    this.root = null;
    this.fpsNode = null;
    this.textNode = null;
    this.canvas = null;
    this.ctx = null;
    this.mode = 'off';
  }
}
