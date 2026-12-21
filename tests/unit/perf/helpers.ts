/** Shared test doubles for the perf tests: a GameRenderer that records calls, and a manual clock. */
import type { FrameView, GameRenderer, QualitySettings, RenderStats } from '../../../src/render/api';
import type { RoomLayout, SimEvent } from '../../../src/sim/api';
import type { SceneId } from '../../../src/shared/ids';
import type { BenchContent } from '../../../src/perf/benchScene';

export const HIGH: QualitySettings = {
  preset: 'high',
  renderScale: 1,
  maxDpr: 2,
  shadows: 'high',
  shadowMapSize: 2048,
  bloom: true,
  vignette: true,
  colorGrading: true,
  antialias: 'fxaa',
  particles: 1,
  maxLights: 4,
  fog: 'volumetric',
  envDetail: 1,
  liquids: 'full',
  ao: true,
  weather: true,
  animLod: true,
};

export const LOW: QualitySettings = { ...HIGH, preset: 'low', renderScale: 0.6, shadows: 'blob', shadowMapSize: 512, bloom: false, antialias: 'none', particles: 0.4, maxLights: 2, fog: 'simple', envDetail: 0.35, liquids: 'simple', ao: false, weather: false };

export const TEST_CONTENT: BenchContent = {
  classDefs: [0, 1],
  enemyDefs: [0, 3, 5, 8],
  projectileDefs: [0, 2],
  zoneDefs: [1],
  scene: 'training' as SceneId,
  theme: '',
  props: ['prop_a', 'prop_b'],
};

export interface FakeRenderer extends GameRenderer {
  log: string[];
  renders: number;
  events: number;
  quality: QualitySettings;
  layouts: RoomLayout[];
  dynres: { enabled: boolean; targetFps: number } | null;
  fakeStats: RenderStats;
  lastFrame: FrameView | null;
  /** Called inside render() — lets a test advance a virtual clock by the "cost" of the frame. */
  onRender: ((frame: FrameView) => void) | null;
}

export function createFakeStats(): RenderStats {
  return { fps: 60, frameMs: 16.7, frameMsP99: 18, cpuMs: 3, gpuMs: -1, drawCalls: 90, triangles: 50000, geometries: 10, textures: 5, programs: 12, visibleEnts: 30, totalEnts: 40, particles: 120, lights: 4, width: 1704, height: 786, scale: 1, heapMb: 42 };
}

export function createFakeRenderer(initial: QualitySettings = HIGH): FakeRenderer {
  const noop = (): void => {};
  const canvas = { width: 1704, height: 786, clientWidth: 852, clientHeight: 393, addEventListener: noop, removeEventListener: noop, getContext: () => null } as unknown as HTMLCanvasElement;
  const r: FakeRenderer = {
    log: [],
    renders: 0,
    events: 0,
    quality: { ...initial },
    layouts: [],
    dynres: null,
    fakeStats: createFakeStats(),
    lastFrame: null,
    onRender: null,
    canvas,
    camera: {} as GameRenderer['camera'],
    setQuality(q: QualitySettings): void {
      r.quality = { ...q };
      r.fakeStats.scale = q.renderScale;
      r.log.push(`quality:${q.preset}:${q.renderScale}:${q.shadows}:${q.bloom ? 'bloom' : 'nobloom'}:${q.particles}:${q.envDetail}:${q.fog}`);
    },
    getQuality(): QualitySettings {
      return { ...r.quality };
    },
    setDynamicResolution(enabled: boolean, targetFps: number): void {
      r.dynres = { enabled, targetFps };
      r.log.push(`dynres:${enabled}:${targetFps}`);
    },
    setOptions: noop,
    async setLayout(layout: RoomLayout): Promise<void> {
      r.layouts.push(layout);
      r.log.push(`layout:${layout.roomId}`);
    },
    async preload(): Promise<void> {},
    handleEvent(_e: SimEvent): void {
      r.events++;
    },
    render(frame: FrameView): void {
      r.renders++;
      r.lastFrame = frame;
      if (r.onRender) r.onRender(frame);
    },
    resize: noop,
    stats(): RenderStats {
      return r.fakeStats;
    },
    setActive(active: boolean): void {
      r.log.push(`active:${active}`);
    },
    createPortrait: () => ({ update: noop, dispose: noop }),
    dispose: noop,
  };
  return r;
}

export class ManualClock {
  t = 1000;
  readonly now = (): number => this.t;
  advance(ms: number): void {
    this.t += ms;
  }
}
