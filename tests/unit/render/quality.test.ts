import { describe, expect, it } from 'vitest';
import { DynamicResolution, MAX_POINT_LIGHTS, QUALITY_PRESETS, dynamicScaleRange, sanitizeQuality } from '../../../src/render/index';
import type { QualitySettings } from '../../../src/render/api';

const KEYS: (keyof QualitySettings)[] = [
  'preset', 'renderScale', 'maxDpr', 'shadows', 'shadowMapSize', 'bloom', 'vignette', 'colorGrading', 'antialias', 'particles', 'maxLights', 'fog', 'envDetail', 'liquids', 'ao', 'weather', 'animLod',
];

describe('quality presets', () => {
  it('define all four presets with every field', () => {
    expect(Object.keys(QUALITY_PRESETS).sort()).toEqual(['high', 'low', 'medium', 'ultra']);
    for (const name of ['low', 'medium', 'high', 'ultra'] as const) {
      const q = QUALITY_PRESETS[name];
      expect(q.preset).toBe(name);
      for (const k of KEYS) expect(q[k], `${name}.${k}`).not.toBeUndefined();
      expect(Object.keys(q).length).toBe(KEYS.length);
      expect(q.renderScale).toBeGreaterThan(0.4);
      expect(q.renderScale).toBeLessThanOrEqual(1);
      expect(q.maxDpr).toBeGreaterThanOrEqual(1);
      expect(q.maxDpr).toBeLessThanOrEqual(3);
      expect(q.maxLights).toBeLessThanOrEqual(MAX_POINT_LIGHTS);
      expect(q.particles).toBeGreaterThan(0);
      expect(q.particles).toBeLessThanOrEqual(1);
      expect(sanitizeQuality(q)).toEqual(q);
    }
  });

  it('are ordered from cheap to expensive with sensible mobile values', () => {
    const { low, medium, high, ultra } = QUALITY_PRESETS;
    expect(low.renderScale).toBeCloseTo(0.6);
    expect(low.shadows).toBe('blob');
    expect(low.bloom).toBe(false);
    expect(high.renderScale).toBe(1);
    expect(high.maxDpr).toBeLessThanOrEqual(2);
    expect(high.bloom).toBe(true);
    expect(high.shadowMapSize).toBeGreaterThanOrEqual(1024);
    expect(high.shadowMapSize).toBeLessThanOrEqual(2048);
    expect(high.maxLights).toBeLessThanOrEqual(4);
    const order = [low, medium, high, ultra];
    for (let i = 1; i < order.length; i++) {
      expect(order[i]!.renderScale * order[i]!.maxDpr).toBeGreaterThanOrEqual(order[i - 1]!.renderScale * order[i - 1]!.maxDpr);
      expect(order[i]!.maxLights).toBeGreaterThanOrEqual(order[i - 1]!.maxLights);
      expect(order[i]!.particles).toBeGreaterThanOrEqual(order[i - 1]!.particles);
      expect(order[i]!.envDetail).toBeGreaterThanOrEqual(order[i - 1]!.envDetail);
    }
  });

  it('sanitizes out-of-range settings', () => {
    const q = sanitizeQuality({ ...QUALITY_PRESETS.high, renderScale: 9, maxDpr: 0, shadowMapSize: 99999, particles: -1, maxLights: 50, envDetail: Number.NaN });
    expect(q.renderScale).toBeLessThanOrEqual(1.5);
    expect(q.maxDpr).toBe(1);
    expect(q.shadowMapSize).toBeLessThanOrEqual(4096);
    expect(q.particles).toBe(0);
    expect(q.maxLights).toBe(MAX_POINT_LIGHTS);
    expect(q.envDetail).toBe(1);
  });

  it('gives the dynamic resolution a range below the preset scale', () => {
    for (const q of Object.values(QUALITY_PRESETS)) {
      const r = dynamicScaleRange(q);
      expect(r.max).toBe(q.renderScale);
      expect(r.min).toBeLessThanOrEqual(r.max);
      expect(r.min).toBeGreaterThanOrEqual(0.45);
    }
  });
});

describe('dynamic resolution', () => {
  const run = (d: DynamicResolution, frameMs: number, seconds: number): number[] => {
    const seen: number[] = [];
    const dt = frameMs / 1000;
    for (let t = 0; t < seconds; t += dt) seen.push(d.update(frameMs, dt));
    return seen;
  };

  it('stays at the preset scale while disabled', () => {
    const d = new DynamicResolution();
    d.configure(0.6, 1);
    expect(run(d, 40, 3).every((s) => s === 1)).toBe(true);
  });

  it('drops under sustained overload, never below the minimum, and recovers slowly', () => {
    const d = new DynamicResolution();
    d.configure(0.65, 1);
    d.setEnabled(true, 60);
    const down = run(d, 26, 6);
    const lowest = Math.min(...down);
    expect(lowest).toBeLessThan(1);
    expect(lowest).toBeGreaterThanOrEqual(0.65 - 1e-9);
    // monotonic while overloaded: no flicker upwards
    for (let i = 1; i < down.length; i++) expect(down[i]!).toBeLessThanOrEqual(down[i - 1]! + 1e-9);
    const settled = d.value;
    const up = run(d, 16.6, 30);
    expect(d.value).toBeGreaterThan(settled);
    expect(Math.max(...up)).toBeLessThanOrEqual(1 + 1e-9);
    // steps are small and never more often than every ~2 s on the way up
    let changes = 0;
    for (let i = 1; i < up.length; i++) {
      if (up[i] !== up[i - 1]) {
        changes++;
        expect(Math.abs(up[i]! - up[i - 1]!)).toBeLessThanOrEqual(0.05 + 1e-9);
      }
    }
    expect(changes).toBeLessThanOrEqual(15);
  });

  it('ignores hitches and tab switches', () => {
    const d = new DynamicResolution();
    d.configure(0.65, 1);
    d.setEnabled(true, 60);
    run(d, 16.6, 1);
    d.update(900, 0.9);
    d.update(0, 0);
    expect(d.value).toBe(1);
  });

  it('holds steady at the target frame time', () => {
    const d = new DynamicResolution();
    d.configure(0.65, 1);
    d.setEnabled(true, 120);
    expect(run(d, 8.4, 10).every((s) => s === 1)).toBe(true);
  });
});
