/**
 * Quality presets (contract: QualityPresets in ./api.ts) and derived limits.
 *
 * Sizing model: canvas backing store = css size * min(devicePixelRatio, maxDpr). The 3D scene renders into an
 * HDR target of (backing store * renderScale); dynamic resolution moves the scale inside
 * [dynamicScaleRange(q).min, q.renderScale] by changing the viewport only (no reallocation).
 */
import type { QualityPresets, QualitySettings } from './api';

export const QUALITY_PRESETS: QualityPresets = {
  low: {
    preset: 'low',
    renderScale: 0.6,
    maxDpr: 2,
    shadows: 'blob',
    shadowMapSize: 512,
    bloom: false,
    vignette: true,
    colorGrading: true,
    antialias: 'none',
    particles: 0.4,
    maxLights: 2,
    fog: 'simple',
    envDetail: 0.35,
    liquids: 'simple',
    ao: false,
    weather: false,
    animLod: true,
  },
  medium: {
    preset: 'medium',
    renderScale: 0.8,
    maxDpr: 2,
    shadows: 'low',
    shadowMapSize: 1024,
    bloom: true,
    vignette: true,
    colorGrading: true,
    antialias: 'none',
    particles: 0.7,
    maxLights: 3,
    fog: 'simple',
    envDetail: 0.65,
    liquids: 'simple',
    ao: true,
    weather: true,
    animLod: true,
  },
  high: {
    preset: 'high',
    renderScale: 1.0,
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
  },
  ultra: {
    preset: 'ultra',
    renderScale: 1.0,
    maxDpr: 3,
    shadows: 'high',
    shadowMapSize: 2048,
    bloom: true,
    vignette: true,
    colorGrading: true,
    antialias: 'fxaa',
    particles: 1,
    maxLights: 6,
    fog: 'volumetric',
    envDetail: 1,
    liquids: 'full',
    ao: true,
    weather: true,
    animLod: false,
  },
};

/** Hard upper bound of pooled dynamic point lights regardless of settings (shader cost). */
export const MAX_POINT_LIGHTS = 6;

export function cloneQuality(q: QualitySettings): QualitySettings {
  return { ...q };
}

/** Clamp free-form settings (user overrides, perf module) into safe ranges. */
export function sanitizeQuality(q: QualitySettings): QualitySettings {
  const out = cloneQuality(q);
  out.renderScale = Math.min(1.5, Math.max(0.35, finite(q.renderScale, 1)));
  out.maxDpr = Math.min(3, Math.max(1, finite(q.maxDpr, 2)));
  out.shadowMapSize = Math.min(4096, Math.max(256, Math.round(finite(q.shadowMapSize, 1024))));
  out.particles = Math.min(1, Math.max(0, finite(q.particles, 1)));
  out.envDetail = Math.min(1, Math.max(0, finite(q.envDetail, 1)));
  out.maxLights = Math.min(MAX_POINT_LIGHTS, Math.max(0, Math.round(finite(q.maxLights, 4))));
  return out;
}

function finite(v: number, fallback: number): number {
  return Number.isFinite(v) ? v : fallback;
}

/** Range the dynamic resolution controller may use for a preset. */
export function dynamicScaleRange(q: QualitySettings): { min: number; max: number } {
  const max = q.renderScale;
  const min = Math.max(0.45, Math.min(max, max * 0.65));
  return { min, max };
}
