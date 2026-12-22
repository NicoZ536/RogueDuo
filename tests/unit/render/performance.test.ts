import { BufferAttribute, BufferGeometry, Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import type { Steps } from '../../../src/render/core/steps';
import { StepRunner, StepsCancelled, drainSteps } from '../../../src/render/core/steps';
import { ActorLods, CROWD_OFF, CROWD_ON, drawShadowRange, simplifySteps } from '../../../src/render/entities/lod';
import { InkEnvironment } from '../../../src/render/env/ink/inkEnvironment';
import { patchMask, patchRegion } from '../../../src/render/env/ink/roomGround';
import type { EnvContext } from '../../../src/render/env/environment';
import { fluesterwaldLook } from '../../../src/render/env/kits/fluesterwald/look';
import { registerFluesterwaldProps } from '../../../src/render/env/kits/fluesterwald/props';
import { buildShowcaseLayout } from '../../../src/render/harness/showcaseLayout';
import '../../../src/render/models';
import { getModel } from '../../../src/render/models/registry';
import { QUALITY_PRESETS } from '../../../src/render/quality';

/** Runner with a hand-cranked clock and frame. */
function bench(budgetMs = 6) {
  let t = 0;
  const frames: (() => void)[] = [];
  const runner = new StepRunner({ budgetMs, now: () => t, schedule: (cb) => frames.push(cb) });
  return {
    runner,
    work: (ms: number) => (t += ms),
    frame: () => {
      const cb = frames.shift();
      cb?.();
      return cb !== undefined;
    },
  };
}

describe('step runner', () => {
  it('keeps every slice inside the budget and returns the result', async () => {
    const b = bench();
    function* job(): Steps<number> {
      for (let i = 0; i < 50; i++) {
        b.work(1);
        yield;
      }
      return 7;
    }
    const p = b.runner.run(job());
    let frames = 0;
    while (b.frame()) frames++;
    expect(await p).toBe(7);
    expect(b.runner.longestSlice).toBeLessThanOrEqual(6);
    expect(frames).toBeGreaterThanOrEqual(9);
    expect(b.runner.busy).toBe(false);
  });

  it('gives the frame back while a job waits for a worker', async () => {
    const b = bench();
    let answered = false;
    let polls = 0;
    function* job(): Steps {
      while (!answered) {
        polls++;
        yield 'wait';
      }
    }
    const p = b.runner.run(job());
    b.frame();
    b.frame();
    expect(polls).toBe(2);
    answered = true;
    b.frame();
    await p;
  });

  it('cancels with clean-up and reports the first error of a build', async () => {
    const b = bench();
    let cleaned = false;
    function* endless(): Steps {
      try {
        for (;;) yield 'wait';
      } finally {
        cleaned = true;
      }
    }
    const p = b.runner.run(endless());
    b.frame();
    b.runner.cancel();
    await expect(p).rejects.toBeInstanceOf(StepsCancelled);
    expect(cleaned).toBe(true);

    const c = bench();
    // eslint-disable-next-line require-yield
    function* broken(): Steps {
      throw new Error('kaputt');
    }
    const q = c.runner.run(broken());
    const idle = c.runner.idle();
    c.frame();
    await expect(q).rejects.toThrow('kaputt');
    await expect(idle).rejects.toThrow('kaputt');
  });
});

const lights = { acquireLight: () => null, releaseLight: () => undefined };
function context(steps?: StepRunner): EnvContext {
  return { quality: { ...QUALITY_PRESETS.high }, lights: lights as unknown as EnvContext['lights'], camera: {} as EnvContext['camera'], reducedEffects: false, ...(steps ? { steps } : {}) };
}
function geometryOf(env: InkEnvironment): { name: string; sum: number; count: number }[] {
  const out: { name: string; sum: number; count: number }[] = [];
  env.group.traverse((o) => {
    const p = o instanceof Mesh ? (o.geometry as BufferGeometry).getAttribute('position') : null;
    if (!p) return;
    let sum = 0;
    for (let i = 0; i < p.count; i++) sum += p.getX(i) * 1.3 + p.getY(i) * 0.7 + p.getZ(i);
    out.push({ name: o.name, sum: Math.round(sum * 100), count: p.count });
  });
  return out;
}

describe('ink environment in steps', () => {
  registerFluesterwaldProps();
  const layout = buildShowcaseLayout();
  const look = fluesterwaldLook(layout);
  const crank = async (frame: () => boolean) => {
    while (frame()) await Promise.resolve();
  };

  it('builds exactly the room of the synchronous path', async () => {
    const sync = new InkEnvironment(layout, context(), look);
    let t = 0;
    const frames: (() => void)[] = [];
    const runner = new StepRunner({ now: () => (t += 0.5), schedule: (cb) => frames.push(cb) });
    const stepped = new InkEnvironment(layout, context(runner), look);
    expect(stepped.group.children).toHaveLength(0);
    await crank(() => {
      const cb = frames.shift();
      cb?.();
      return cb !== undefined;
    });
    expect(runner.slices).toBeGreaterThan(20);
    expect(geometryOf(stepped)).toEqual(geometryOf(sync));
    sync.dispose();
    stepped.dispose();
  }, 60_000);

  it('applies quality changes to the living room', () => {
    const env = new InkEnvironment(layout, context(), look);
    const total = () => geometryOf(env).reduce((a, g) => a + g.count, 0);
    const full = geometryOf(env);
    const count = total();
    env.setQuality({ ...QUALITY_PRESETS.high, envDetail: 0.35 });
    env.update(0.016, 0);
    expect(total()).toBeLessThan(count);
    env.setQuality({ ...QUALITY_PRESETS.high, envDetail: 0.35, fog: 'off', weather: false });
    env.update(0.016, 0);
    env.setQuality({ ...QUALITY_PRESETS.high });
    env.update(0.016, 0);
    const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
    expect(geometryOf(env).sort(byName)).toEqual([...full].sort(byName));
    env.dispose();
  }, 60_000);

  it('blends a repaint in around the changed tile only', () => {
    const w = 20;
    const region = patchRegion([5 * w + 7], w, 20);
    const mask = patchMask([5 * w + 7], w, region);
    const mw = region.w * 8;
    const at = (x: number, y: number) => mask[Math.floor((y - region.y) * 8) * mw + Math.floor((x - region.x) * 8)];
    expect(at(7.5, 5.5)).toBe(1);
    expect(at(region.x + 0.05, region.y + 0.05)).toBe(0);
    for (let i = 0; i < mw; i++) expect(mask[i]).toBe(0);
  });
});

describe('crowd geometry', () => {
  const t = getModel('fw_moderwolf', null, { kind: 'enemy' });
  const options = { maxError: 0.02, ratio: 0.4, shadowError: 0.07, shadowRatio: 0.2 };

  it('saves triangles, keeps the outline and invents no attributes', () => {
    const lod = drainSteps(simplifySteps(t.geometry, options))!;
    const shadow = lod.userData.shadow as { start: number; count: number; body: number };
    expect(shadow.body / 3).toBeLessThan(t.triangles * 0.75);
    expect(shadow.count / 3).toBeLessThan(t.triangles * 0.4);
    lod.computeBoundingBox();
    const box = lod.boundingBox!;
    const full = t.geometry.clone();
    full.computeBoundingBox();
    expect(box.min.distanceTo(full.boundingBox!.min)).toBeLessThan(0.05);
    expect(box.max.distanceTo(full.boundingBox!.max)).toBeLessThan(0.05);
    // every place of the copy exists in the original
    const key = (g: BufferGeometry, i: number): string => {
      const p = g.getAttribute('position') as BufferAttribute;
      const s = g.getAttribute('skinIndex') as BufferAttribute;
      return [p.getX(i), p.getY(i), p.getZ(i), s.getX(i)].join();
    };
    const known = new Set<string>();
    for (let i = 0; i < t.geometry.getAttribute('position').count; i++) known.add(key(t.geometry, i));
    for (let i = 0; i < lod.getAttribute('position').count; i++) expect(known.has(key(lod, i))).toBe(true);
    expect(Math.max(...(lod.index!.array as Uint16Array))).toBeLessThan(lod.getAttribute('position').count);
  });

  it('shows the coarse range only while the shadow map is drawn', () => {
    const lod = drainSteps(simplifySteps(t.geometry, options))!;
    const mesh = new Mesh(lod);
    drawShadowRange(mesh);
    const call = (f: unknown) => (f as (...a: unknown[]) => void).call(mesh, null, mesh, null, null, lod, null, null);
    const body = lod.drawRange.count;
    call(mesh.onBeforeShadow);
    expect(lod.drawRange.start).toBe(body);
    call(mesh.onAfterShadow);
    expect(lod.drawRange).toEqual({ start: 0, count: body });
  });

  it('switches with hysteresis and falls back to full detail', () => {
    const lods = new ActorLods();
    lods.want(t);
    lods.count(CROWD_ON);
    expect(lods.pick(t.geometry)).toBe(t.geometry); // not built yet
    drainSteps(lods.build());
    const small = lods.pick(t.geometry);
    expect(small).not.toBe(t.geometry);
    lods.count(CROWD_OFF);
    expect(lods.pick(t.geometry)).toBe(small);
    lods.count(CROWD_OFF - 1);
    expect(lods.pick(t.geometry)).toBe(t.geometry);
    lods.always = true;
    expect(lods.pick(t.geometry)).toBe(small);
    lods.dispose();
  });

  it('leaves tiny figures alone', () => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
    const lods = new ActorLods();
    lods.want({ geometry: g, triangles: 1, scale: 1 });
    lods.count(40);
    expect(lods.pick(g)).toBe(g);
  });
});
