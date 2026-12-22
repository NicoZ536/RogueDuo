/**
 * Moods of the Flüsterwald: light profiles and ground styles.
 *
 *   clearing  pale-gold eclipse light through the canopy; warm bone / olive / umber against violet ink shade; soul
 *             cyan only on the glowing flora
 *   grove     closed canopy: cold blue-teal shade, light from mushrooms and fireflies, the eclipse only shows in
 *             the puddles, on the rims and around the heroes
 */
import { deriveLightProfile, getLightProfile } from '../../../lighting/profile';
import type { LightProfile } from '../../../lighting/profile';
import type { GroundProp, GroundStyle } from '../../inkGround';
import { FW } from './palette';

// ── moods ──────────────────────────────────────────────────────────────────────────────────────────────────

/** The eclipse stands in the north-west sky: shadows fall towards the camera, every puddle can catch the disc. */
export const ECLIPSE_AZIMUTH = -112;
export const ECLIPSE_ELEVATION = 50;

export const CLEARING: LightProfile = deriveLightProfile('fluesterwald', null, {
  key: { color: 0xffecd0, intensity: 3.5, azimuth: ECLIPSE_AZIMUTH, elevation: ECLIPSE_ELEVATION },
  ambient: { sky: 0x5f6c98, ground: 0x322e42, intensity: 1.25 },
  rim: { color: 0x6f86b8, intensity: 0.95, azimuth: 58, elevation: 28 },
  charRim: { color: 0xffd58a, strength: 0.5 },
  fog: { color: 0x15122a, density: 0.016 },
  background: 0x09070f,
  shadowStrength: 1,
  grading: { exposure: 1.2, lift: [0.012, 0.008, 0.02], gamma: [1, 1, 1], gain: [1.02, 1.0, 0.98], tint: 0xffffff, saturation: 0.98, contrast: 1.04 },
  bloom: { threshold: 1.05, knee: 0.5, intensity: 0.8 },
  vignette: { intensity: 0.6, color: 0x07050d },
  ink: { color: 0x160f24, corona: 0xffd58a, coronaStrength: 1.4, hatch: 0.9, hatchPeriod: 3.0, stipple: 0.7, outline: 0.94, crease: 0.45, glowA: 0x35c8b8, glowB: 0xff9a4a },
});
export const GROVE: LightProfile = deriveLightProfile('fluesterwald/grove', 'fluesterwald', {
  key: { color: 0xd2def2, intensity: 3.0, azimuth: ECLIPSE_AZIMUTH, elevation: ECLIPSE_ELEVATION },
  ambient: { sky: 0x4c7396, ground: 0x22304a, intensity: 1.35 },
  rim: { color: 0x38c8ba, intensity: 0.8, azimuth: 58, elevation: 28 },
  fog: { color: 0x08131c, density: 0.026 },
  background: 0x04080d,
  grading: { exposure: 1.16, lift: [0.006, 0.014, 0.024], gamma: [1, 1, 1], gain: [0.95, 1.0, 1.02], tint: 0xffffff, saturation: 0.96, contrast: 1.08 },
  bloom: { threshold: 1.0, knee: 0.5, intensity: 0.95 },
  vignette: { intensity: 0.6, color: 0x03060a },
  ink: { color: 0x0b1020, corona: 0xfff0c8, coronaStrength: 1.2, hatch: 0.92, hatchPeriod: 3.0, stipple: 0.75, outline: 0.94, crease: 0.45, glowA: FW.cyan, glowB: 0xff8644 },
});
for (const key of ['fluesterwald', 'fluesterwald/grove']) {
  const b = getLightProfile(key.split('/')[0] as string, key.split('/')[1]);
  deriveLightProfile(key + ':eclipse', key, {
    key: { ...b.key, intensity: b.key.intensity * 0.5, color: 0xffc890 },
    ambient: { ...b.ambient, intensity: b.ambient.intensity * 0.7 },
    rim: { ...b.rim, color: 0xb3373f, intensity: b.rim.intensity * 1.2 },
    vignette: { intensity: 0.8, color: 0x0a0003 },
  });
}
deriveLightProfile('benchmark', 'fluesterwald', {});

export const CLEARING_GROUND: GroundStyle = {
  earth: '#67625c',
  earthDark: '#4b4850',
  earthLight: '#8c8677',
  moss: '#6d7a55',
  mossDark: '#465648',
  stone: '#918c84',
  stoneLight: '#b7b1a2',
  stoneDark: '#716e70',
  root: '#5b4a3c',
  leaf: ['#a88a52', '#8f5f3e', '#6b6a3c', '#b79c62'],
  waterBed: '#262c40',
  ink: '#1a1226',
  gold: '#c9a35a',
  baseLight: 0.3,
  tufts: 2.6,
  leaves: 1.3,
  pebbles: 0.55,
  puddles: 0.02,
  sigil: true,
  mossiness: 0.22,
  dapples: 2.4,
};
/** Temple halls: laid, near rectangular slabs instead of crazy paving, less undergrowth on the floor. */
export const TEMPLE_GROUND: GroundStyle = { ...CLEARING_GROUND, mossiness: 0.12, tufts: 1.8, paving: 'ashlar' };
export const GROVE_GROUND: GroundStyle = {
  ...CLEARING_GROUND,
  earth: '#5c6562',
  earthDark: '#434c50',
  earthLight: '#76816f',
  moss: '#4f6a56',
  mossDark: '#33493f',
  stone: '#7f8a88',
  stoneLight: '#a1aaa0',
  stoneDark: '#586064',
  leaf: ['#6f7a52', '#4f6652', '#8a7a52', '#3f5a58'],
  waterBed: '#1c2a36',
  ink: '#0f1422',
  baseLight: 0.16,
  tufts: 3.2,
  leaves: 0.9,
  puddles: 0.034,
  sigil: false,
  mossiness: 0.6,
  dapples: 1.6,
};

// ── what the painter needs to know about each prop ─────────────────────────────────────────────────────────

export const GROUND_INFO: [RegExp, Omit<GroundProp, 'x' | 'y'>][] = [
  [/tree_giant/, { radius: 0.8, height: 5.2, shadowWidth: 2.3, roots: 4 }],
  [/tree_dead/, { radius: 0.55, height: 3.2, shadowWidth: 0.6, roots: 5 }],
  [/tree/, { radius: 0.6, height: 3.8, shadowWidth: 1.7, roots: 3 }],
  [/pillar_broken/, { radius: 0.6, height: 1.3, shadowWidth: 0.5, roots: 0 }],
  [/pillar/, { radius: 0.55, height: 3.6, shadowWidth: 0.5, roots: 0 }],
  [/statue/, { radius: 0.65, height: 2.6, shadowWidth: 0.55, roots: 0, pool: { radius: 2.4, strength: 0.45 } }],
  [/wall/, { radius: 1.1, height: 1.5, shadowWidth: 1.2, roots: 0 }],
  [/stump/, { radius: 0.55, height: 0, shadowWidth: 0, roots: 5 }],
  [/log/, { radius: 0.8, height: 0, shadowWidth: 0, roots: 0 }],
  [/rock/, { radius: 0.5, height: 0.55, shadowWidth: 0.5, roots: 0 }],
  [/glowshroom/, { radius: 0.2, height: 0, shadowWidth: 0, roots: 0, glow: { ch: 'a', radius: 1.9, strength: 0.8 } }],
  [/sporepod/, { radius: 0.4, height: 0, shadowWidth: 0, roots: 0, glow: { ch: 'a', radius: 2.4, strength: 0.85 } }],
  [/bush/, { radius: 0.55, height: 0, shadowWidth: 0, roots: 0, glow: { ch: 'a', radius: 0.9, strength: 0.2 } }],
  [/fern/, { radius: 0.3, height: 0, shadowWidth: 0, roots: 0 }],
  [/lantern/, { radius: 0.25, height: 0, shadowWidth: 0, roots: 0, glow: { ch: 'b', radius: 3.4, strength: 0.72 } }],
  [/campfire/, { radius: 0.5, height: 0, shadowWidth: 0, roots: 0, glow: { ch: 'b', radius: 4.2, strength: 1 } }],
  [/crate|urn|banner|bones/, { radius: 0.4, height: 0, shadowWidth: 0, roots: 0 }],
];

