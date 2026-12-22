import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameLoop } from '../../../src/app/loop';
import { PerfControl } from '../../../src/app/perfControl';
import { DynamicResolution, dynamicScaleRange } from '../../../src/render/index';
import type { GameClient } from '../../../src/app/api';
import type { GraphicsSettings } from '../../../src/save/schema';
import { defaultSettings } from '../../../src/meta/profile';
import { ManualClock, createFakeRenderer, type FakeRenderer } from '../perf/helpers';

/** Work of one frame in ms: `gpu` shrinks with the resolution and with every step of the quality ladder. */
interface Load {
  cpu: number;
  gpu: number;
}

/** The real loop, monitor, controller and dynamic resolution on a virtual display that only shows whole refreshes. */
class Device {
  readonly clock = new ManualClock();
  readonly renderer: FakeRenderer = createFakeRenderer();
  readonly control: PerfControl;
  readonly loop: GameLoop;
  drawn = 0;
  work: Load | null = null;
  private callback: FrameRequestCallback | null = null;
  private readonly dynres = new DynamicResolution();
  private quality: unknown = null;
  private wanted: unknown = null;
  private busy = 0;

  constructor(
    readonly hz: number,
    graphics: Partial<GraphicsSettings>,
  ) {
    const g = { ...defaultSettings('Test').graphics, ...graphics };
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      this.callback = cb;
      return 1;
    });
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
    this.control = new PerfControl(this.renderer, g, { now: this.clock.now });
    this.control.apply(g);
    const game = { update: () => ({ roomId: 1 }) } as unknown as GameClient;
    this.loop = new GameLoop({ renderer: this.renderer, getGame: () => (this.work ? game : null), now: this.clock.now });
    this.loop.setFpsCap(g.fpsCap);
    this.loop.add({
      display: (ms) => this.control.display(ms, this.work !== null),
      idle: (dt) => this.control.frame(dt, this.work !== null),
    });
    this.renderer.onRender = () => this.draw();
    this.loop.start();
  }

  private draw(): void {
    const { renderer, dynres } = this;
    if (this.quality !== renderer.quality) {
      this.quality = renderer.quality;
      const range = dynamicScaleRange(renderer.quality);
      dynres.configure(range.min, range.max);
    }
    if (this.wanted !== renderer.dynres) {
      this.wanted = renderer.dynres;
      dynres.setEnabled(renderer.dynres?.enabled ?? false, renderer.dynres?.targetFps ?? 60);
    }
    const dt = this.loop.frameDt;
    const scale = dynres.update(dt * 1000, dt);
    const full = dynamicScaleRange(renderer.quality).max;
    renderer.fakeStats.scale = scale;
    renderer.fakeStats.cpuMs = this.work!.cpu;
    this.drawn++;
    const features = Math.pow(0.88, this.control.quality.level);
    this.busy = this.work!.cpu + this.work!.gpu * features * Math.pow(scale / full, 2);
  }

  /** Let the display run; returns the frames per second that were drawn. */
  run(seconds: number): number {
    const refresh = 1000 / this.hz;
    const from = this.drawn;
    const start = this.clock.t;
    while (this.clock.t - start < seconds * 1000) {
      // a frame that takes longer than one refresh is shown at the next one after it is done
      this.clock.advance(refresh * Math.max(1, Math.ceil(this.busy / refresh - 1e-6)));
      this.busy = 0;
      this.callback!(this.clock.t);
    }
    return (this.drawn - from) / ((this.clock.t - start) / 1000);
  }

  startGame(load: Load): void {
    this.work = load;
    this.control.sessionStarted();
  }

  get displayHz(): number {
    return this.control.monitor.snapshot().displayHz;
  }
}

afterEach(() => vi.unstubAllGlobals());

const HZ = [60, 90, 120, 144];
/** Keeps every one of these displays from its full rate at full resolution, but fits once the pixels are reduced. */
const heavy = (hz: number): Load => ({ cpu: 200 / hz, gpu: 1050 / hz });

describe('recovery of a device that is too slow from the first frame', () => {
  for (const hz of HZ) {
    for (const fpsCap of [0, 120]) {
      const goal = fpsCap > 0 ? Math.min(hz, fpsCap) : hz;
      it(`${hz} Hz, limit ${fpsCap}: starts below the display rate and reaches it`, () => {
        const d = new Device(hz, { fpsCap });
        d.run(3); // title and menu
        expect(d.displayHz).toBe(hz);
        expect(d.renderer.log.filter((l) => l.startsWith('quality'))).toHaveLength(1); // menus never steer the quality
        d.startGame(heavy(hz));
        expect(d.run(0.5)).toBeLessThan(goal * 0.75);
        d.run(25);
        expect(d.run(10)).toBeGreaterThan(goal * 0.95);
      });

      it(`${hz} Hz, limit ${fpsCap}: also when the menu taught nothing about the display`, () => {
        const d = new Device(hz, { fpsCap });
        d.startGame(heavy(hz));
        expect(d.run(0.5)).toBeLessThan(goal * 0.75);
        d.run(25);
        expect(d.run(10)).toBeGreaterThan(goal * 0.95);
      });
    }
  }

  it('constant 33.3 ms on a 60 Hz display is not taken for a 30 Hz display', () => {
    const d = new Device(60, { fpsCap: 60 });
    d.startGame({ cpu: 10, gpu: 20 });
    expect(d.run(2)).toBeCloseTo(30, 0);
    expect(d.control.monitor.snapshot()).toMatchObject({ refreshHz: 0, displayHz: 0 });
    expect(d.control.quality.effectiveTargetFps).toBeCloseTo(60, 5);
    d.run(20);
    expect(d.run(10)).toBeGreaterThan(57);
  });

  it('steady 60 fps on a 120 Hz display is not taken for a 60 Hz display', () => {
    const d = new Device(120, { fpsCap: 0 });
    d.startGame({ cpu: 3, gpu: 13 });
    expect(d.run(1)).toBeCloseTo(60, 0);
    expect(d.displayHz).toBe(0);
    d.run(20);
    expect(d.run(10)).toBeGreaterThan(114);
  });

  it('leaves a device alone that keeps up', () => {
    for (const hz of HZ) {
      const d = new Device(hz, { fpsCap: 0 });
      d.run(3);
      d.startGame({ cpu: 1, gpu: 3 });
      expect(d.run(30)).toBeCloseTo(hz, 0);
      expect(d.control.quality.level).toBe(0);
      expect(d.renderer.fakeStats.scale).toBeCloseTo(dynamicScaleRange(d.renderer.quality).max, 5);
    }
  });

  it('accepts a real 60 Hz display once reductions had no effect, and gives them back for good', () => {
    const d = new Device(60, { fpsCap: 120 });
    d.startGame({ cpu: 1, gpu: 3 });
    d.run(20);
    expect(d.displayHz).toBe(60);
    expect(d.control.quality.level).toBe(0);
    const changes = d.renderer.log.length;
    d.run(400); // longer than any retry interval of the rate cap
    expect(d.renderer.log).toHaveLength(changes);
  });

  it('does not keep the picture reduced on a display it never saw in a menu, however busy the CPU is', () => {
    for (const hz of [60, 90]) {
      const d = new Device(hz, { fpsCap: 0 });
      d.startGame({ cpu: 450 / hz, gpu: 2 });
      d.run(90);
      expect(d.run(10)).toBeCloseTo(hz, 0);
      expect(d.displayHz).toBe(hz);
      expect(d.control.quality.level).toBe(0);
      expect(d.renderer.fakeStats.scale).toBeCloseTo(dynamicScaleRange(d.renderer.quality).max, 5);
    }
  });
});

describe('what the performance test knows about the display', () => {
  it('counts when it was locked to the display', () => {
    const d = new Device(120, {});
    d.control.benchmarkDone({ refreshHz: 90, refreshSnapped: false });
    expect(d.displayHz).toBe(0);
    d.control.benchmarkDone({ refreshHz: 30, refreshSnapped: true });
    expect(d.displayHz).toBe(0);
    d.control.benchmarkDone({ refreshHz: 120, refreshSnapped: true });
    expect(d.displayHz).toBe(120);
  });
});

describe('frame cap', () => {
  for (const hz of HZ) {
    for (const cap of [30, 60, 120]) {
      const goal = Math.min(hz, cap);
      it(`${cap} on ${hz} Hz gives ${goal} fps`, () => {
        const d = new Device(hz, { fpsCap: cap });
        d.startGame({ cpu: 1, gpu: 1 });
        expect(d.run(20)).toBeCloseTo(goal, 0);
      });
    }
  }

  it('never skips a frame of a display that runs slightly faster than the cap', () => {
    const d = new Device(60.05, { fpsCap: 60 });
    d.startGame({ cpu: 1, gpu: 1 });
    expect(d.run(60)).toBeCloseTo(60.05, 2);
  });

  it('time stamps rounded to 1 ms (Safari) do not disturb it', () => {
    let t = 1000;
    let callback: FrameRequestCallback = () => undefined;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => ((callback = cb), 1));
    const steps: number[] = [];
    const loop = new GameLoop({ renderer: createFakeRenderer(), getGame: () => null, now: () => t });
    loop.add({ idle: (dt) => steps.push(Math.round(dt * 1000)) });
    loop.setFpsCap(60);
    loop.start();
    for (let i = 1; i <= 1200; i++) callback((t = Math.round(1000 + (i * 1000) / 120)));
    expect(steps).toHaveLength(600);
    expect(new Set(steps)).toEqual(new Set([16, 17]));
  });
});
