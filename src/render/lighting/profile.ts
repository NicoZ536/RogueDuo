/**
 * Per-region light profiles: everything that defines the mood of a scene (key/ambient/rim light, fog, colour
 * grading, bloom, vignette). The environment agent fills / overrides these through registerLightProfile();
 * variants ('<scene>:<name>', e.g. 'fluesterwald:eclipse', 'fluesterwald:boss') are blended in on 'env' events.
 *
 * Angles: `azimuth` is the compass direction TOWARDS the light in the sim plane in degrees (0 = +x / screen right,
 * 90 = +y / screen down, towards the camera), `elevation` is degrees above the horizon.
 */
import { Color, Vector3 } from 'three';
import type { GradeState } from '../core/post';
import { createGradeState } from '../core/post';

export interface LightProfile {
  key: { color: number; intensity: number; azimuth: number; elevation: number };
  ambient: { sky: number; ground: number; intensity: number };
  /** Coloured back light (second directional light without shadows). */
  rim: { color: number; intensity: number; azimuth: number; elevation: number };
  /** View-dependent fresnel rim term on characters. */
  charRim: { color: number; strength: number };
  fog: { color: number; density: number };
  background: number;
  /** 0..1 darkness of the key light's shadows. */
  shadowStrength: number;
  /** Multiplier on all pooled point lights. */
  pointLightScale: number;
  grading: {
    exposure: number;
    lift: [number, number, number];
    gamma: [number, number, number];
    gain: [number, number, number];
    tint: number;
    saturation: number;
    contrast: number;
  };
  bloom: { threshold: number; knee: number; intensity: number };
  vignette: { intensity: number; color: number };
  /**
   * Ink language of the scene ("Kupferstich" look). Optional — the defaults below apply when a profile omits it.
   *   color            ink (hatching, contours): black with a hue cast
   *   corona           colour / strength of the thin rim every figure gets from the eclipse's direction
   *   hatch            0..1 strength of the engraved shadow lines, hatchPeriod = line spacing in CSS pixels
   *   stipple          0..1 strength of stippled tone (moss, foliage, stone, skin)
   *   outline / crease 0..1 strength of the depth contour and of crease lines
   *   glowA / glowB    colours of the two baked glow channels of a room's light cookie
   */
  ink?: Partial<InkProfile>;
}

export interface InkProfile {
  color: number;
  corona: number;
  coronaStrength: number;
  hatch: number;
  hatchPeriod: number;
  stipple: number;
  outline: number;
  crease: number;
  glowA: number;
  glowB: number;
}

export const DEFAULT_INK: InkProfile = {
  color: 0x120c1d,
  corona: 0xffd58a,
  coronaStrength: 1.1,
  hatch: 0.85,
  hatchPeriod: 2.6,
  stipple: 0.7,
  outline: 0.92,
  crease: 0.45,
  glowA: 0x35e8cc,
  glowB: 0xffb45a,
};

/** Deep-partial override used for variants. */
export type LightProfilePatch = { [K in keyof LightProfile]?: LightProfile[K] extends object ? Partial<LightProfile[K]> : LightProfile[K] };

const BASE: LightProfile = {
  key: { color: 0xcfd6ff, intensity: 3.38, azimuth: 152, elevation: 50 },
  ambient: { sky: 0x4a4f86, ground: 0x1a1420, intensity: 1.49 },
  rim: { color: 0x7a4fd0, intensity: 0.88, azimuth: -52, elevation: 24 },
  charRim: { color: 0x8f86ff, strength: 0.49 },
  fog: { color: 0x0d0b16, density: 0.022 },
  background: 0x07060b,
  shadowStrength: 0.82,
  pointLightScale: 1,
  grading: {
    exposure: 1.24,
    lift: [0.012, 0.008, 0.022],
    gamma: [1, 1, 1],
    gain: [1, 0.985, 0.97],
    tint: 0xffffff,
    saturation: 1.06,
    contrast: 1.06,
  },
  bloom: { threshold: 1.0, knee: 0.6, intensity: 0.6 },
  vignette: { intensity: 0.55, color: 0x030208 },
};

function patch(base: LightProfile, p: LightProfilePatch): LightProfile {
  const out = JSON.parse(JSON.stringify(base)) as LightProfile;
  for (const k of Object.keys(p) as (keyof LightProfile)[]) {
    const v = p[k];
    if (v === undefined) continue;
    if (typeof v === 'object') {
      const rec = out as unknown as Record<string, unknown>;
      if (rec[k] === undefined || rec[k] === null) rec[k] = {};
      Object.assign(rec[k] as object, v);
    }
    else (out as unknown as Record<string, unknown>)[k] = v;
  }
  return out;
}

const profiles = new Map<string, LightProfile>();

/** Register (or replace) the profile for a scene id, theme or variant key. */
export function registerLightProfile(key: string, profile: LightProfile): void {
  profiles.set(key, profile);
}
/** Derive a profile from another registered one (or the neutral base) and register it. */
export function deriveLightProfile(key: string, from: string | null, p: LightProfilePatch): LightProfile {
  const base = (from && profiles.get(from)) || BASE;
  const out = patch(base, p);
  profiles.set(key, out);
  return out;
}
export function hasLightProfile(key: string): boolean {
  return profiles.has(key);
}
/**
 * Resolve the profile for a scene (+ optional theme / variant). Lookup order:
 * '<scene>/<theme>:<variant>' → '<scene>:<variant>' → '<scene>/<theme>' → '<scene>' → base. Never throws.
 */
export function getLightProfile(scene: string, theme?: string, variant?: string): LightProfile {
  if (variant) {
    const a = theme ? profiles.get(scene + '/' + theme + ':' + variant) : undefined;
    if (a) return a;
    const b = profiles.get(scene + ':' + variant);
    if (b) return b;
  }
  if (theme) {
    const c = profiles.get(scene + '/' + theme);
    if (c) return c;
  }
  return profiles.get(scene) ?? BASE;
}
export function baseLightProfile(): LightProfile {
  return BASE;
}

// ── Default moods (the environment agent refines these per kit) ──────────────────────────────────────────────

deriveLightProfile('fluesterwald', null, {
  key: { color: 0xd4dfee, intensity: 3.3, azimuth: 150, elevation: 52 },
  ambient: { sky: 0x46557c, ground: 0x15181c, intensity: 1.45 },
  rim: { color: 0x45b8b4, intensity: 0.5, azimuth: -55, elevation: 22 },
  charRim: { color: 0x58e6d2, strength: 0.54 },
  fog: { color: 0x071416, density: 0.026 },
  background: 0x040a0b,
  grading: { exposure: 1.27, lift: [0.006, 0.014, 0.02], gamma: [1, 1, 1], gain: [0.97, 1, 0.985], tint: 0xffffff, saturation: 1.08, contrast: 1.07 },
});
deriveLightProfile('aschelande', null, {
  key: { color: 0xffc9a0, intensity: 3.12, azimuth: 160, elevation: 46 },
  ambient: { sky: 0x5a3a3a, ground: 0x1c0d08, intensity: 1.3 },
  rim: { color: 0xff5a1c, intensity: 1.12, azimuth: -60, elevation: 18 },
  charRim: { color: 0xff7a3c, strength: 0.54 },
  fog: { color: 0x160806, density: 0.028 },
  background: 0x0a0403,
  grading: { exposure: 1.24, lift: [0.02, 0.008, 0.004], gamma: [1, 1, 1], gain: [1, 0.97, 0.93], tint: 0xffffff, saturation: 1.1, contrast: 1.1 },
});
deriveLightProfile('versunkenes_reich', null, {
  key: { color: 0xb8d8ff, intensity: 2.86, azimuth: 148, elevation: 56 },
  ambient: { sky: 0x2f5a78, ground: 0x0c1a1a, intensity: 1.49 },
  rim: { color: 0x58b8c8, intensity: 0.88, azimuth: -50, elevation: 26 },
  charRim: { color: 0x7fd4ff, strength: 0.49 },
  fog: { color: 0x06121a, density: 0.03 },
  background: 0x03090d,
  grading: { exposure: 1.25, lift: [0.004, 0.012, 0.024], gamma: [1, 1, 1], gain: [0.95, 0.99, 1], tint: 0xffffff, saturation: 1.0, contrast: 1.05 },
});
deriveLightProfile('frostkrone', null, {
  key: { color: 0xe4f0ff, intensity: 3.77, azimuth: 150, elevation: 44 },
  ambient: { sky: 0x6d8cc4, ground: 0x1c2233, intensity: 1.62 },
  rim: { color: 0x7fd4ff, intensity: 0.96, azimuth: -45, elevation: 20 },
  charRim: { color: 0xbfe8ff, strength: 0.54 },
  fog: { color: 0x121a2a, density: 0.02 },
  background: 0x080c16,
  grading: { exposure: 1.18, lift: [0.01, 0.014, 0.03], gamma: [1, 1, 1], gain: [0.96, 0.99, 1], tint: 0xffffff, saturation: 0.95, contrast: 1.06 },
});
deriveLightProfile('vergessene_wueste', null, {
  key: { color: 0xffe2b0, intensity: 3.77, azimuth: 158, elevation: 48 },
  ambient: { sky: 0x6a5a6e, ground: 0x2a1c10, intensity: 1.49 },
  rim: { color: 0x3fd0c0, intensity: 0.72, azimuth: -58, elevation: 20 },
  charRim: { color: 0xffd28a, strength: 0.45 },
  fog: { color: 0x1a1208, density: 0.018 },
  background: 0x0c0804,
  grading: { exposure: 1.23, lift: [0.018, 0.012, 0.006], gamma: [1, 1, 1], gain: [1, 0.98, 0.92], tint: 0xffffff, saturation: 1.05, contrast: 1.08 },
});
deriveLightProfile('abgrund', null, {
  key: { color: 0xc8b8ff, intensity: 2.73, azimuth: 150, elevation: 58 },
  ambient: { sky: 0x3a2a6a, ground: 0x0c0614, intensity: 1.37 },
  rim: { color: 0xe040c8, intensity: 1.2, azimuth: -52, elevation: 20 },
  charRim: { color: 0xd06bff, strength: 0.63 },
  fog: { color: 0x0a0414, density: 0.03 },
  background: 0x04020a,
  grading: { exposure: 1.27, lift: [0.014, 0.004, 0.026], gamma: [1, 1, 1], gain: [0.98, 0.95, 1], tint: 0xffffff, saturation: 1.12, contrast: 1.1 },
});
deriveLightProfile('finsternis', null, {
  key: { color: 0xe8dfc8, intensity: 2.6, azimuth: 155, elevation: 60 },
  ambient: { sky: 0x2a2030, ground: 0x0a0608, intensity: 1.23 },
  rim: { color: 0xc8384a, intensity: 1.2, azimuth: -50, elevation: 18 },
  charRim: { color: 0xd9435a, strength: 0.63 },
  fog: { color: 0x0a0408, density: 0.032 },
  background: 0x030103,
  grading: { exposure: 1.25, lift: [0.016, 0.004, 0.008], gamma: [1, 1, 1], gain: [1, 0.95, 0.94], tint: 0xffffff, saturation: 0.98, contrast: 1.14 },
  vignette: { intensity: 0.7, color: 0x040003 },
});
deriveLightProfile('hub', null, {
  key: { color: 0xffe6c0, intensity: 3.38, azimuth: 155, elevation: 50 },
  ambient: { sky: 0x4a4a78, ground: 0x1e1612, intensity: 1.62 },
  rim: { color: 0xd9b36a, intensity: 0.8, azimuth: -50, elevation: 24 },
  charRim: { color: 0xd9b36a, strength: 0.45 },
  fog: { color: 0x100c14, density: 0.016 },
  background: 0x08060c,
  grading: { exposure: 1.3, lift: [0.014, 0.01, 0.014], gamma: [1, 1, 1], gain: [1, 0.985, 0.95], tint: 0xffffff, saturation: 1.05, contrast: 1.04 },
  vignette: { intensity: 0.45, color: 0x030208 },
});
deriveLightProfile('training', 'hub', {
  key: { color: 0xe6ecff, intensity: 3.38, azimuth: 150, elevation: 54 },
  rim: { color: 0x6fe3e1, intensity: 0.72, azimuth: -50, elevation: 24 },
  charRim: { color: 0x6fe3e1, strength: 0.45 },
});
deriveLightProfile('benchmark', 'fluesterwald', {});
/** Studio lighting for menu portraits (three-point: warm key, cool fill via ambient, violet rim). */
deriveLightProfile('portrait', null, {
  key: { color: 0xfff0dc, intensity: 3.9, azimuth: 125, elevation: 42 },
  ambient: { sky: 0x5a5f96, ground: 0x241c2c, intensity: 1.95 },
  rim: { color: 0x9a7cff, intensity: 1.92, azimuth: -70, elevation: 30 },
  charRim: { color: 0xb8a8ff, strength: 0.72 },
  fog: { color: 0x000000, density: 0 },
  grading: { exposure: 1.3, lift: [0.008, 0.006, 0.014], gamma: [1, 1, 1], gain: [1, 0.99, 0.97], tint: 0xffffff, saturation: 1.06, contrast: 1.05 },
  vignette: { intensity: 0, color: 0x000000 },
});
// One sun for the whole world: the eclipse stands in the north-west everywhere, so shadows fall towards the camera and
// every sheet of water can catch the disc. The cool fill comes from the opposite side.
// The older moods were authored for smooth shading; in ink the shade is a flat wash, so its colour is pulled towards the
// common violet-blue and only the light keeps the region's hue.
const mixHex = (a: number, b: number, k: number): number => new Color(a).lerp(new Color(b), k).getHex();
for (const [key, p] of profiles) {
  if (key === 'portrait') continue;
  p.ambient.sky = mixHex(p.ambient.sky, 0x5f6c98, 0.6);
  p.ambient.ground = mixHex(p.ambient.ground, 0x322e42, 0.6);
  p.rim.color = mixHex(p.rim.color, 0x6f86b8, 0.45);
  p.rim.intensity = Math.min(0.85, p.rim.intensity);
  p.grading.saturation = Math.min(1, p.grading.saturation);
  p.grading.exposure = Math.min(1.2, p.grading.exposure);
  p.key.azimuth = -112;
  p.key.elevation = 50;
  p.rim.azimuth = 58;
  p.rim.elevation = 28;
}
// A darker, redder mood while the eclipse is total (default for 'env' change 'eclipse').
for (const scene of ['fluesterwald', 'aschelande', 'versunkenes_reich', 'frostkrone', 'vergessene_wueste', 'abgrund', 'finsternis']) {
  const b = getLightProfile(scene);
  deriveLightProfile(scene + ':eclipse', scene, {
    key: { ...b.key, intensity: b.key.intensity * 0.55, color: 0xffd9a0 },
    ambient: { ...b.ambient, intensity: b.ambient.intensity * 0.7 },
    rim: { ...b.rim, color: 0xc8384a, intensity: b.rim.intensity * 1.3 },
    vignette: { intensity: 0.75, color: 0x080002 },
  });
}

// ── Runtime (blended) state ────────────────────────────────────────────────────────────────────────────────

/** Mutable, allocation-free representation used while rendering. */
export interface LightState {
  keyColor: Color;
  keyIntensity: number;
  keyDir: Vector3; // unit vector towards the light (three space)
  skyColor: Color;
  groundColor: Color;
  ambientIntensity: number;
  rimColor: Color;
  rimIntensity: number;
  rimDir: Vector3;
  charRimColor: Color;
  charRimStrength: number;
  fogColor: Color;
  fogDensity: number;
  background: Color;
  shadowStrength: number;
  pointLightScale: number;
  grade: GradeState;
  inkColor: Color;
  coronaColor: Color;
  coronaStrength: number;
  hatch: number;
  hatchPeriod: number;
  stipple: number;
  glowA: Color;
  glowB: Color;
}

export function createLightState(): LightState {
  return {
    keyColor: new Color(),
    keyIntensity: 1,
    keyDir: new Vector3(0, 1, 0),
    skyColor: new Color(),
    groundColor: new Color(),
    ambientIntensity: 1,
    rimColor: new Color(),
    rimIntensity: 1,
    rimDir: new Vector3(0, 1, 0),
    charRimColor: new Color(),
    charRimStrength: 0.5,
    fogColor: new Color(),
    fogDensity: 0.02,
    background: new Color(),
    shadowStrength: 0.8,
    pointLightScale: 1,
    grade: createGradeState(),
    inkColor: new Color(),
    coronaColor: new Color(),
    coronaStrength: 1,
    hatch: 0.85,
    hatchPeriod: 2.6,
    stipple: 0.7,
    glowA: new Color(),
    glowB: new Color(),
  };
}

const DEG = Math.PI / 180;
function dirFrom(azimuth: number, elevation: number, out: Vector3): void {
  const ce = Math.cos(elevation * DEG);
  // sim (x, y) → three (x, z); elevation → three y
  out.set(Math.cos(azimuth * DEG) * ce, Math.sin(elevation * DEG), Math.sin(azimuth * DEG) * ce).normalize();
}

/** Convert authoring data into runtime state (allocation-free; colours become linear). */
export function profileToState(p: LightProfile, out: LightState): void {
  out.keyColor.setHex(p.key.color);
  out.keyIntensity = p.key.intensity;
  dirFrom(p.key.azimuth, p.key.elevation, out.keyDir);
  out.skyColor.setHex(p.ambient.sky);
  out.groundColor.setHex(p.ambient.ground);
  out.ambientIntensity = p.ambient.intensity;
  out.rimColor.setHex(p.rim.color);
  out.rimIntensity = p.rim.intensity;
  dirFrom(p.rim.azimuth, p.rim.elevation, out.rimDir);
  out.charRimColor.setHex(p.charRim.color);
  out.charRimStrength = p.charRim.strength;
  out.fogColor.setHex(p.fog.color);
  out.fogDensity = p.fog.density;
  out.background.setHex(p.background);
  out.shadowStrength = p.shadowStrength;
  out.pointLightScale = p.pointLightScale;
  const g = out.grade;
  g.exposure = p.grading.exposure;
  g.lift.set(p.grading.lift[0], p.grading.lift[1], p.grading.lift[2]);
  g.gamma.set(p.grading.gamma[0], p.grading.gamma[1], p.grading.gamma[2]);
  g.gain.set(p.grading.gain[0], p.grading.gain[1], p.grading.gain[2]);
  g.tint.setHex(p.grading.tint);
  g.saturation = p.grading.saturation;
  g.contrast = p.grading.contrast;
  g.bloomThreshold = p.bloom.threshold;
  g.bloomKnee = p.bloom.knee;
  g.bloomIntensity = p.bloom.intensity;
  g.vignetteIntensity = p.vignette.intensity;
  g.vignetteColor.setHex(p.vignette.color);
  const ink = p.ink;
  out.inkColor.setHex(ink?.color ?? DEFAULT_INK.color);
  out.coronaColor.setHex(ink?.corona ?? DEFAULT_INK.corona);
  out.coronaStrength = ink?.coronaStrength ?? DEFAULT_INK.coronaStrength;
  out.hatch = ink?.hatch ?? DEFAULT_INK.hatch;
  out.hatchPeriod = ink?.hatchPeriod ?? DEFAULT_INK.hatchPeriod;
  out.stipple = ink?.stipple ?? DEFAULT_INK.stipple;
  out.glowA.setHex(ink?.glowA ?? DEFAULT_INK.glowA);
  out.glowB.setHex(ink?.glowB ?? DEFAULT_INK.glowB);
  g.outline = ink?.outline ?? DEFAULT_INK.outline;
  g.outlineCrease = ink?.crease ?? DEFAULT_INK.crease;
  g.inkColor.copy(out.inkColor);
}

function mix(x: number, y: number, t: number): number {
  return x + (y - x) * t;
}

export function lerpLightState(a: LightState, b: LightState, t: number, out: LightState): void {
  out.keyColor.lerpColors(a.keyColor, b.keyColor, t);
  out.keyIntensity = mix(a.keyIntensity, b.keyIntensity, t);
  out.keyDir.lerpVectors(a.keyDir, b.keyDir, t).normalize();
  out.skyColor.lerpColors(a.skyColor, b.skyColor, t);
  out.groundColor.lerpColors(a.groundColor, b.groundColor, t);
  out.ambientIntensity = mix(a.ambientIntensity, b.ambientIntensity, t);
  out.rimColor.lerpColors(a.rimColor, b.rimColor, t);
  out.rimIntensity = mix(a.rimIntensity, b.rimIntensity, t);
  out.rimDir.lerpVectors(a.rimDir, b.rimDir, t).normalize();
  out.charRimColor.lerpColors(a.charRimColor, b.charRimColor, t);
  out.charRimStrength = mix(a.charRimStrength, b.charRimStrength, t);
  out.fogColor.lerpColors(a.fogColor, b.fogColor, t);
  out.fogDensity = mix(a.fogDensity, b.fogDensity, t);
  out.background.lerpColors(a.background, b.background, t);
  out.shadowStrength = mix(a.shadowStrength, b.shadowStrength, t);
  out.pointLightScale = mix(a.pointLightScale, b.pointLightScale, t);
  const ga = a.grade;
  const gb = b.grade;
  const g = out.grade;
  g.exposure = mix(ga.exposure, gb.exposure, t);
  g.lift.lerpVectors(ga.lift, gb.lift, t);
  g.gamma.lerpVectors(ga.gamma, gb.gamma, t);
  g.gain.lerpVectors(ga.gain, gb.gain, t);
  g.tint.lerpColors(ga.tint, gb.tint, t);
  g.saturation = mix(ga.saturation, gb.saturation, t);
  g.contrast = mix(ga.contrast, gb.contrast, t);
  g.bloomThreshold = mix(ga.bloomThreshold, gb.bloomThreshold, t);
  g.bloomKnee = mix(ga.bloomKnee, gb.bloomKnee, t);
  g.bloomIntensity = mix(ga.bloomIntensity, gb.bloomIntensity, t);
  g.vignetteIntensity = mix(ga.vignetteIntensity, gb.vignetteIntensity, t);
  g.vignetteColor.lerpColors(ga.vignetteColor, gb.vignetteColor, t);
  out.inkColor.lerpColors(a.inkColor, b.inkColor, t);
  out.coronaColor.lerpColors(a.coronaColor, b.coronaColor, t);
  out.coronaStrength = mix(a.coronaStrength, b.coronaStrength, t);
  out.hatch = mix(a.hatch, b.hatch, t);
  out.hatchPeriod = mix(a.hatchPeriod, b.hatchPeriod, t);
  out.stipple = mix(a.stipple, b.stipple, t);
  out.glowA.lerpColors(a.glowA, b.glowA, t);
  out.glowB.lerpColors(a.glowB, b.glowB, t);
  g.outline = mix(ga.outline, gb.outline, t);
  g.outlineCrease = mix(ga.outlineCrease, gb.outlineCrease, t);
  g.inkColor.copy(out.inkColor);
}
