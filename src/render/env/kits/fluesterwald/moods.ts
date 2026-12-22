/**
 * Moods of the Flüsterwald: one light profile and one ground plate per theme.
 *
 *   clearing  lichtung     noon under a black sun: broad gold pools, olive shade, flowers
 *   temple    tempelruine  pale stone in violet daylight, amber lanterns, silver leaves
 *   grove     dunkelhain   moonlit teal night: a pale, calm floor between dark trunks, silver pools along the way
 *   roots     wurzelpfad   copper autumn: red earth, honey light, leaves always falling
 *   marsh     sumpf        sallow haze over jade water, a low washed-out sun
 *   roses     dornenhof    the queen's court: dusk rose, wine-dark shade
 *   heart     herzbaum     the oldest tree: deep green dusk, one great amber pool
 */
import { deriveLightProfile } from '../../../lighting/profile';
import type { LightProfile, LightProfilePatch } from '../../../lighting/profile';
import type { GroundProp, GroundStyle } from '../../inkGround';
import { FW } from './palette';

// ── moods ──────────────────────────────────────────────────────────────────────────────────────────────────

/** The eclipse stands in the north-west sky: shadows fall towards the camera, every puddle can catch the disc. */
export const ECLIPSE_AZIMUTH = -112;
export const ECLIPSE_ELEVATION = 50;

export const CLEARING: LightProfile = deriveLightProfile('fluesterwald', null, {
  key: { color: 0xffeed0, intensity: 4.0, azimuth: ECLIPSE_AZIMUTH, elevation: ECLIPSE_ELEVATION },
  ambient: { sky: 0x828aa2, ground: 0x504c58, intensity: 1.7 },
  rim: { color: 0x7f96b8, intensity: 1.0, azimuth: 58, elevation: 28 },
  charRim: { color: 0xffd58a, strength: 0.5 },
  fog: { color: 0x15142a, density: 0.013 },
  background: 0x0a0912,
  shadowStrength: 1,
  grading: { exposure: 1.34, lift: [0.012, 0.01, 0.02], gamma: [1, 1, 1], gain: [1.02, 1.0, 0.97], tint: 0xffffff, saturation: 0.92, contrast: 1.04 },
  bloom: { threshold: 1.05, knee: 0.5, intensity: 0.8 },
  vignette: { intensity: 0.4, color: 0x07050d },
  ink: { color: 0x160f24, corona: 0xffd58a, coronaStrength: 1.4, hatch: 0.9, hatchPeriod: 3.0, stipple: 0.7, outline: 0.94, crease: 0.45, glowA: 0x35c8b8, glowB: 0xff9a4a },
});

const profile = (name: string, patch: LightProfilePatch): LightProfile =>
  deriveLightProfile('fluesterwald/' + name, 'fluesterwald', { ...patch, key: { color: 0xffecc8, intensity: 3.4, azimuth: ECLIPSE_AZIMUTH, elevation: ECLIPSE_ELEVATION, ...patch.key } } as LightProfilePatch);

export const TEMPLE = profile('temple', {
  key: { color: 0xfff2e0, intensity: 3.8 },
  ambient: { sky: 0x8c90b2, ground: 0x544e64, intensity: 1.7 },
  rim: { color: 0x9698c0, intensity: 1.05, azimuth: 58, elevation: 28 },
  fog: { color: 0x171430, density: 0.013 },
  grading: { exposure: 1.36, lift: [0.012, 0.01, 0.026], gamma: [1, 1, 1], gain: [1.0, 1.0, 1.02], tint: 0xffffff, saturation: 0.94, contrast: 1.06 },
});
export const GROVE = profile('grove', {
  key: { color: 0xdce6f0, intensity: 3.6 },
  ambient: { sky: 0x7292a6, ground: 0x40505e, intensity: 1.95 },
  rim: { color: 0x6aa2ac, intensity: 1.0, azimuth: 58, elevation: 28 },
  fog: { color: 0x08151e, density: 0.022 },
  background: 0x04090e,
  grading: { exposure: 1.4, lift: [0.006, 0.014, 0.024], gamma: [1, 1, 1], gain: [0.95, 1.0, 1.02], tint: 0xffffff, saturation: 0.86, contrast: 1.07 },
  bloom: { threshold: 1.0, knee: 0.5, intensity: 0.95 },
  vignette: { intensity: 0.42, color: 0x03060a },
  ink: { color: 0x0b1020, corona: 0xfff0c8, coronaStrength: 1.2, hatch: 0.92, hatchPeriod: 3.0, stipple: 0.75, outline: 0.94, crease: 0.45, glowA: FW.cyan, glowB: 0xff8644 },
});
export const ROOTS = profile('roots', {
  key: { color: 0xffe2b4, intensity: 3.9 },
  ambient: { sky: 0x8e8896, ground: 0x5a4e52, intensity: 1.65 },
  rim: { color: 0x9c8c90, intensity: 0.95, azimuth: 58, elevation: 28 },
  fog: { color: 0x1c1220, density: 0.014 },
  background: 0x0e080c,
  grading: { exposure: 1.36, lift: [0.018, 0.01, 0.014], gamma: [1, 1, 1], gain: [1.04, 0.99, 0.94], tint: 0xffffff, saturation: 0.88, contrast: 1.05 },
  ink: { color: 0x1c0f1a, corona: 0xffcf80, coronaStrength: 1.4, hatch: 0.9, hatchPeriod: 3.0, stipple: 0.7, outline: 0.94, crease: 0.45, glowA: 0x35c8b8, glowB: 0xff9440 },
});
export const MARSH = profile('marsh', {
  key: { color: 0xf4f0cc, intensity: 3.6 },
  ambient: { sky: 0x86988e, ground: 0x4c5452, intensity: 1.7 },
  rim: { color: 0x90a69a, intensity: 0.9, azimuth: 58, elevation: 28 },
  fog: { color: 0x141c1a, density: 0.02 },
  background: 0x080d0b,
  grading: { exposure: 1.36, lift: [0.014, 0.018, 0.014], gamma: [1, 1, 1], gain: [1.0, 1.02, 0.93], tint: 0xffffff, saturation: 0.86, contrast: 1.03 },
  ink: { color: 0x101a1c, corona: 0xf2e8a0, coronaStrength: 1.3, hatch: 0.88, hatchPeriod: 3.0, stipple: 0.8, outline: 0.94, crease: 0.45, glowA: 0x3fd8b0, glowB: 0xffa850 },
});
export const ROSES = profile('roses', {
  key: { color: 0xffe2c8, intensity: 3.8 },
  ambient: { sky: 0x8e869e, ground: 0x564c58, intensity: 1.65 },
  rim: { color: 0x9a86a0, intensity: 1.0, azimuth: 58, elevation: 28 },
  fog: { color: 0x1c0f22, density: 0.014 },
  background: 0x0e070f,
  grading: { exposure: 1.36, lift: [0.018, 0.008, 0.018], gamma: [1, 1, 1], gain: [1.03, 0.98, 0.98], tint: 0xffffff, saturation: 0.86, contrast: 1.06 },
  ink: { color: 0x1c0c20, corona: 0xffc896, coronaStrength: 1.4, hatch: 0.9, hatchPeriod: 3.0, stipple: 0.7, outline: 0.94, crease: 0.45, glowA: 0xa886b0, glowB: 0xff9a5a },
});
export const HEART = profile('heart', {
  key: { color: 0xffe2b0, intensity: 4.0 },
  ambient: { sky: 0x7c9096, ground: 0x4a5050, intensity: 1.7 },
  rim: { color: 0x86a09c, intensity: 1.0, azimuth: 58, elevation: 28 },
  fog: { color: 0x0e1820, density: 0.014 },
  background: 0x070b0f,
  grading: { exposure: 1.4, lift: [0.01, 0.014, 0.018], gamma: [1, 1, 1], gain: [1.02, 1.0, 0.95], tint: 0xffffff, saturation: 0.88, contrast: 1.07 },
  bloom: { threshold: 1.0, knee: 0.5, intensity: 0.95 },
  ink: { color: 0x0f1420, corona: 0xffcf80, coronaStrength: 1.5, hatch: 0.92, hatchPeriod: 3.0, stipple: 0.75, outline: 0.94, crease: 0.45, glowA: 0x3fd0a8, glowB: 0xffa040 },
});
for (const [key, b] of [['fluesterwald', CLEARING], ['fluesterwald/temple', TEMPLE], ['fluesterwald/grove', GROVE], ['fluesterwald/roots', ROOTS], ['fluesterwald/marsh', MARSH], ['fluesterwald/roses', ROSES], ['fluesterwald/heart', HEART]] as const) {
  deriveLightProfile(key + ':eclipse', key, {
    key: { ...b.key, intensity: b.key.intensity * 0.5, color: 0xffc890 },
    ambient: { ...b.ambient, intensity: b.ambient.intensity * 0.7 },
    rim: { ...b.rim, color: 0xb3373f, intensity: b.rim.intensity * 1.2 },
    vignette: { intensity: 0.8, color: 0x0a0003 },
  });
}
deriveLightProfile('benchmark', 'fluesterwald', {});

// ── ground plates ──────────────────────────────────────────────────────────────────────────────────────────

export const CLEARING_GROUND: GroundStyle = {
  earth: '#77756a',
  earthDark: '#58594f',
  earthLight: '#a09a82',
  moss: '#788657',
  mossDark: '#4f6446',
  stone: '#98938a',
  stoneLight: '#bdb7a6',
  stoneDark: '#757273',
  root: '#5b4a3c',
  leaf: ['#a88a52', '#8f5f3e', '#6b6a3c', '#b79c62'],
  waterBed: '#26343f',
  ink: '#1a1226',
  gold: '#c9a35a',
  baseLight: 0.3,
  tufts: 4.4,
  leaves: 1.0,
  pebbles: 0.55,
  puddles: 0.004,
  sigil: true,
  mossiness: 0.55,
  dapples: 2.4,
  gobo: 1,
  softEarth: 0.1,
};
/** Temple halls: laid slabs instead of crazy paving, bleached dust between them, little undergrowth. */
export const TEMPLE_GROUND: GroundStyle = {
  ...CLEARING_GROUND,
  earth: '#6a6670',
  earthDark: '#4c4958',
  earthLight: '#928c8c',
  moss: '#74826a',
  mossDark: '#4d5f56',
  stone: '#a19c98',
  stoneLight: '#cbc5b6',
  stoneDark: '#7b767c',
  leaf: ['#9aa08c', '#8a7a5e', '#6e7c70', '#b0a884'],
  waterBed: '#24304a',
  mossiness: 0.14,
  softEarth: 0.22,
  tufts: 1.9,
  leaves: 0.8,
  pebbles: 1.1,
  paving: 'ashlar',
};
export const GROVE_GROUND: GroundStyle = {
  ...CLEARING_GROUND,
  earth: '#7c8b8c',
  earthDark: '#647476',
  earthLight: '#93a39c',
  moss: '#50745e',
  mossDark: '#33504a',
  stone: '#98a4a4',
  stoneLight: '#bcc6be',
  stoneDark: '#727e84',
  leaf: ['#6f7a52', '#4f6652', '#8a7a52', '#3f5a58'],
  waterBed: '#1c2a36',
  ink: '#0f1422',
  baseLight: 0.27,
  tufts: 3.2,
  leaves: 0.9,
  puddles: 0.004,
  sigil: false,
  mossiness: 0.75,
  dapples: 1.6,
  softEarth: 0.3,
};
/** Copper beech wood: trodden red earth under a carpet of leaves. */
export const ROOTS_GROUND: GroundStyle = {
  ...CLEARING_GROUND,
  earth: '#7f6c60',
  earthDark: '#5c4b48',
  earthLight: '#a68d74',
  moss: '#83783f',
  mossDark: '#5a5636',
  stone: '#968880',
  stoneLight: '#b9aa96',
  stoneDark: '#6f625f',
  root: '#6a4c3a',
  leaf: ['#c48a42', '#a65634', '#8a3f30', '#d0a458'],
  waterBed: '#2a2a3a',
  ink: '#1e101c',
  tufts: 1.2,
  leaves: 6,
  pebbles: 0.8,
  puddles: 0.003,
  sigil: false,
  mossiness: 0.2,
  softEarth: 0.07,
};
/** Marsh: sodden peat, standing water everywhere, few sunken stones. */
export const MARSH_GROUND: GroundStyle = {
  ...CLEARING_GROUND,
  earth: '#6e705c',
  earthDark: '#4e5345',
  earthLight: '#8f9062',
  moss: '#868c58',
  mossDark: '#596840',
  stone: '#8b8f82',
  stoneLight: '#afb09a',
  stoneDark: '#64685f',
  root: '#4e4636',
  leaf: ['#8a8648', '#6f6a3a', '#a09a5a'],
  waterBed: '#223c38',
  ink: '#10191c',
  tufts: 6,
  leaves: 0.4,
  pebbles: 0.3,
  puddles: 0.02,
  sigil: false,
  mossiness: 0.9,
};
/** Court of roses: broken flags under fallen petals. */
export const ROSES_GROUND: GroundStyle = {
  ...CLEARING_GROUND,
  earth: '#746e68',
  earthDark: '#534d4e',
  earthLight: '#94807a',
  moss: '#6a7450',
  mossDark: '#46503f',
  stone: '#9c918e',
  stoneLight: '#c4b8a8',
  stoneDark: '#74686e',
  leaf: ['#9a3440', '#b8505a', '#7a2836', '#c9b49a'],
  ink: '#1c0f20',
  leaves: 3.6,
  tufts: 1.8,
  puddles: 0,
  mossiness: 0.3,
};
/** Under the Herzbaum: dark humus and moss, nothing laid by hands except the old ritual circle. */
export const HEART_GROUND: GroundStyle = {
  ...CLEARING_GROUND,
  earth: '#6b6b5e',
  earthDark: '#4a4f48',
  earthLight: '#8a8462',
  moss: '#6d7b58',
  mossDark: '#48584a',
  stone: '#8f8d80',
  stoneLight: '#b4b099',
  stoneDark: '#686a66',
  leaf: ['#b8883e', '#8f5f3e', '#6b6a3c', '#c79c52'],
  waterBed: '#20333a',
  ink: '#121424',
  tufts: 3.6,
  leaves: 2.2,
  puddles: 0,
  mossiness: 0.55,
};

// ── what the painter needs to know about each prop ─────────────────────────────────────────────────────────

export const GROUND_INFO: [RegExp, Omit<GroundProp, 'x' | 'y'>][] = [
  [/heart_tree/, { radius: 2.6, height: 9, shadowWidth: 4.2, roots: 12, glow: { ch: 'b', radius: 6.5, strength: 0.9 } }],
  [/chasm|bridge|lily|reeds|meadow|charm/, { radius: 0, height: 0, shadowWidth: 0, roots: 0 }],
  [/root_arch|gate_living/, { radius: 0, height: 0, shadowWidth: 0, roots: 0 }],
  [/giant_shroom/, { radius: 0.5, height: 1.6, shadowWidth: 0.7, roots: 0, glow: { ch: 'a', radius: 3.6, strength: 0.95 } }],
  [/thorn_wall|tent|cart/, { radius: 0.9, height: 1.0, shadowWidth: 0.9, roots: 0 }],
  [/cairn/, { radius: 0.45, height: 0, shadowWidth: 0, roots: 0, pool: { radius: 1.5, strength: 0.4 } }],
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
  [/glowflower/, { radius: 0.15, height: 0, shadowWidth: 0, roots: 0, glow: { ch: 'a', radius: 1.3, strength: 0.45 } }],
  [/glowshroom/, { radius: 0.2, height: 0, shadowWidth: 0, roots: 0, glow: { ch: 'a', radius: 1.8, strength: 0.55 } }],
  [/sporepod/, { radius: 0.4, height: 0, shadowWidth: 0, roots: 0, glow: { ch: 'a', radius: 2.4, strength: 0.85 } }],
  [/bush/, { radius: 0.55, height: 0, shadowWidth: 0, roots: 0 }],
  [/fern/, { radius: 0.3, height: 0, shadowWidth: 0, roots: 0 }],
  [/lantern/, { radius: 0.25, height: 0, shadowWidth: 0, roots: 0, glow: { ch: 'b', radius: 3.4, strength: 0.72 } }],
  [/campfire/, { radius: 0.5, height: 0, shadowWidth: 0, roots: 0, glow: { ch: 'b', radius: 4.2, strength: 1 } }],
  [/crate|urn|banner|bones/, { radius: 0.4, height: 0, shadowWidth: 0, roots: 0 }],
];

