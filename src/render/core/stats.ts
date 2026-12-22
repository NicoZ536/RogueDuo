/**
 * Frame statistics for RenderStats: frame time average / 99th percentile over a ring buffer, CPU time inside
 * render(), optional GPU time through EXT_disjoint_timer_query_webgl2, draw calls and triangles of the last frame.
 */
import type { WebGLRenderer } from 'three';
import type { RenderStats } from '../api';

const WINDOW = 120;

interface TimerExt {
  TIME_ELAPSED_EXT: number;
  GPU_DISJOINT_EXT: number;
}

export class FrameStats {
  readonly snapshot: RenderStats = {
    fps: 0,
    frameMs: 0,
    frameMsP99: 0,
    cpuMs: 0,
    gpuMs: -1,
    drawCalls: 0,
    triangles: 0,
    geometries: 0,
    textures: 0,
    programs: 0,
    visibleEnts: 0,
    totalEnts: 0,
    particles: 0,
    lights: 0,
    width: 0,
    height: 0,
    scale: 1,
    heapMb: -1,
  };
  private readonly samples = new Float32Array(WINDOW);
  private readonly sorted = new Float32Array(WINDOW);
  private count = 0;
  private cursor = 0;
  private cpuEma = 0;
  private sinceP99 = 0;
  // gpu timer
  private ext: TimerExt | null | undefined;
  private query: WebGLQuery | null = null;
  private pending: WebGLQuery | null = null;
  private idle: WebGLQuery | null = null;
  private gpuEma = -1;

  reset(): void {
    this.count = 0;
    this.cursor = 0;
    this.cpuEma = 0;
  }

  beginGpu(r: WebGLRenderer): void {
    const gl = r.getContext() as WebGL2RenderingContext;
    if (this.ext === undefined) this.ext = (gl.getExtension('EXT_disjoint_timer_query_webgl2') as TimerExt | null) ?? null;
    const ext = this.ext;
    if (!ext || typeof gl.createQuery !== 'function') return;
    // collect the previous result first
    if (this.pending) {
      const done = gl.getQueryParameter(this.pending, gl.QUERY_RESULT_AVAILABLE) as boolean;
      const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT) as boolean;
      if (done) {
        if (!disjoint) {
          const ms = (gl.getQueryParameter(this.pending, gl.QUERY_RESULT) as number) / 1e6;
          this.gpuEma = this.gpuEma < 0 ? ms : this.gpuEma + (ms - this.gpuEma) * 0.1;
        }
        this.idle = this.pending; // one query object is reused for the whole session
        this.pending = null;
      } else {
        return; // still waiting: do not stack queries
      }
    }
    this.query = this.idle ?? gl.createQuery();
    this.idle = null;
    if (this.query) gl.beginQuery(ext.TIME_ELAPSED_EXT, this.query);
  }

  endGpu(r: WebGLRenderer): void {
    if (!this.ext || !this.query) return;
    const gl = r.getContext() as WebGL2RenderingContext;
    gl.endQuery(this.ext.TIME_ELAPSED_EXT);
    this.pending = this.query;
    this.query = null;
  }

  /** `intervalMs` = time since the previous render() (0 on the first frame), `cpuMs` = time spent in render(). */
  frame(intervalMs: number, cpuMs: number, drawCalls: number, triangles: number): void {
    const s = this.snapshot;
    s.drawCalls = drawCalls;
    s.triangles = triangles;
    this.cpuEma = this.cpuEma === 0 ? cpuMs : this.cpuEma + (cpuMs - this.cpuEma) * 0.1;
    s.cpuMs = this.cpuEma;
    s.gpuMs = this.gpuEma;
    if (intervalMs > 0 && intervalMs < 1000) {
      this.samples[this.cursor] = intervalMs;
      this.cursor = (this.cursor + 1) % WINDOW;
      if (this.count < WINDOW) this.count++;
      let sum = 0;
      for (let i = 0; i < this.count; i++) sum += this.samples[i] as number;
      s.frameMs = sum / this.count;
      s.fps = s.frameMs > 0 ? 1000 / s.frameMs : 0;
      // the percentile needs a sort: refresh it a few times per second only
      if (++this.sinceP99 >= 20 || this.count < 20) {
        this.sinceP99 = 0;
        // insertion sort into the scratch buffer (no typed-array views: zero garbage)
        const sorted = this.sorted;
        for (let i = 0; i < this.count; i++) {
          const v = this.samples[i] as number;
          let j = i - 1;
          while (j >= 0 && (sorted[j] as number) > v) {
            sorted[j + 1] = sorted[j] as number;
            j--;
          }
          sorted[j + 1] = v;
        }
        s.frameMsP99 = sorted[Math.min(this.count - 1, Math.floor(this.count * 0.99))] as number;
      }
    }
  }

  dispose(r: WebGLRenderer): void {
    const gl = r.getContext() as WebGL2RenderingContext;
    if (typeof gl.deleteQuery !== 'function') return;
    if (this.pending) gl.deleteQuery(this.pending);
    if (this.query) gl.deleteQuery(this.query);
    if (this.idle) gl.deleteQuery(this.idle);
    this.idle = null;
    this.pending = null;
    this.query = null;
  }
}
