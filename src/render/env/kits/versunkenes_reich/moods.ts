/**
 * Light of the drowned kingdom: one profile per theme, one per state of the three arenas. The sun never moves
 * (LOOK.md); what changes is how much water lies between it and the stone.
 *
 *   schleusen  silver rain light over lime stone           gassen  blue dusk, warm windows
 *   gaerten    milky green morning over coral              kanal   hardly any day, lamps and conduits
 *   thron      pale gold shafts through petrol             koenig / hofdame  their halls and phases
 */
import { deriveLightProfile } from '../../../lighting/profile';
import type { LightProfile, LightProfilePatch } from '../../../lighting/profile';
import type { VrArena, VrTheme } from './palette';

const SCENE = 'versunkenes_reich';
const SUN = { azimuth: -112, elevation: 50 };
const INK = { color: 0x0c1420, corona: 0xf6dca4, coronaStrength: 1.3, hatch: 0.62, hatchPeriod: 3.4, stipple: 0.65, outline: 0.94, crease: 0.45, glowA: 0x62b4cc, glowB: 0xffb45c };

const BASE: LightProfile = deriveLightProfile(SCENE, null, {
  key: { color: 0xf0efe0, intensity: 3.9, ...SUN },
  ambient: { sky: 0x7898a4, ground: 0x46606a, intensity: 1.75 },
  rim: { color: 0x86b6c2, intensity: 1.05, azimuth: 58, elevation: 28 },
  charRim: { color: 0xcfe2dc, strength: 0.5 },
  fog: { color: 0x0f2a33, density: 0.014 },
  background: 0x091a21,
  shadowStrength: 1,
  grading: { exposure: 1.2, lift: [0.004, 0.014, 0.02], gamma: [1, 1, 1], gain: [0.99, 1.0, 1.0], tint: 0xffffff, saturation: 0.92, contrast: 1.05 },
  bloom: { threshold: 1.05, knee: 0.5, intensity: 0.85 },
  vignette: { intensity: 0.56, color: 0x040d12 },
  ink: INK,
});
const mood = (name: string, from: string, patch: LightProfilePatch): LightProfile => deriveLightProfile(name, from, { ...patch, key: { color: 0xf0efe0, intensity: 3.8, ...SUN, ...patch.key } } as LightProfilePatch);

const THEMES: Record<VrTheme, LightProfile> = {
  schleusen: BASE,
  gassen: mood(SCENE + '/gassen', SCENE, {
    key: { color: 0xdfe6f0, intensity: 3.4 } as LightProfile['key'],
    ambient: { sky: 0x6f88ac, ground: 0x43536e, intensity: 1.75 },
    fog: { color: 0x101f36, density: 0.016 },
    background: 0x0a1322,
    grading: { exposure: 1.18, lift: [0.006, 0.01, 0.026], gamma: [1, 1, 1], gain: [0.98, 0.99, 1.03], tint: 0xffffff, saturation: 0.92, contrast: 1.06 },
    ink: { ...INK, color: 0x0e1226, glowB: 0xffa648 },
  }),
  gaerten: mood(SCENE + '/gaerten', SCENE, {
    key: { color: 0xfaf3d4, intensity: 4.0 } as LightProfile['key'],
    ambient: { sky: 0x8aa89c, ground: 0x4f665e, intensity: 1.75 },
    rim: { color: 0x9cc4b0, intensity: 1.0, azimuth: 58, elevation: 28 },
    fog: { color: 0x14302e, density: 0.018 },
    background: 0x0b1e1c,
    grading: { exposure: 1.18, lift: [0.01, 0.018, 0.016], gamma: [1, 1, 1], gain: [1.0, 1.01, 0.97], tint: 0xffffff, saturation: 0.92, contrast: 1.03 },
    ink: { ...INK, color: 0x0e1a1c },
  }),
  kanal: mood(SCENE + '/kanal', SCENE, {
    key: { color: 0xc8d6d4, intensity: 3.1 } as LightProfile['key'],
    ambient: { sky: 0x5c7c88, ground: 0x3c4c50, intensity: 1.75 },
    rim: { color: 0x74b8cc, intensity: 1.15, azimuth: 58, elevation: 28 },
    fog: { color: 0x0a1c22, density: 0.018 },
    background: 0x060f13,
    grading: { exposure: 1.16, lift: [0.006, 0.012, 0.018], gamma: [1, 1, 1], gain: [1.0, 1.0, 1.0], tint: 0xffffff, saturation: 0.9, contrast: 1.08 },
    bloom: { threshold: 1.0, knee: 0.5, intensity: 1.0 },
    vignette: { intensity: 0.64, color: 0x02070a },
    ink: { ...INK, color: 0x0a1118, glowA: 0x74cfe8, glowB: 0xffa040 },
  }),
  thron: mood(SCENE + '/thron', SCENE, {
    key: { color: 0xffeac0, intensity: 3.8 } as LightProfile['key'],
    ambient: { sky: 0x6c8c9e, ground: 0x42566a, intensity: 1.7 },
    rim: { color: 0x84b0c8, intensity: 1.05, azimuth: 58, elevation: 28 },
    fog: { color: 0x0d2430, density: 0.014 },
    background: 0x07151d,
    grading: { exposure: 1.18, lift: [0.006, 0.012, 0.022], gamma: [1, 1, 1], gain: [1.01, 1.0, 1.0], tint: 0xffffff, saturation: 0.94, contrast: 1.07 },
    ink: { ...INK, color: 0x0d1322 },
  }),
};

const THRON = SCENE + '/thron';
export const HOFDAME = mood(SCENE + '/hofdame', THRON, {
  key: { color: 0xe8ecf0, intensity: 3.6 } as LightProfile['key'],
  ambient: { sky: 0x7e98b4, ground: 0x4a5a74, intensity: 1.75 },
  fog: { color: 0x101f34, density: 0.013 },
});
export const KOENIG = mood(SCENE + '/koenig', THRON, { key: { color: 0xffe6b4, intensity: 3.9 } as LightProfile['key'] });

// ── arena states ('<scene>:<change>' is blended by the renderer) ───────────────────────────────────────────
const state = (change: string, from: string, patch: LightProfilePatch): void => void deriveLightProfile(SCENE + ':' + change, from, patch);
const dim = (p: LightProfile, key: number, amb: number, more: LightProfilePatch = {}): LightProfilePatch => ({ key: { ...p.key, intensity: p.key.intensity * key }, ambient: { ...p.ambient, intensity: p.ambient.intensity * amb }, ...more });

state('gw_niedrigwasser', SCENE, {});
state('gw_hochwasser', SCENE, dim(BASE, 0.86, 1.02, { fog: { color: 0x123640, density: 0.019 } }));
state('gw_abgelassen', SCENE, dim(BASE, 1.04, 0.95, { fog: { color: 0x16262a, density: 0.012 } }));
state('hd_spiegelwasser', SCENE + '/hofdame', {});
state('hd_schlaflied', SCENE + '/hofdame', dim(HOFDAME, 0.52, 0.82, { fog: { color: 0x0c1a3c, density: 0.024 }, vignette: { intensity: 0.74, color: 0x03071a }, grading: { exposure: 1.16, lift: [0.006, 0.01, 0.034], gamma: [1, 1, 1], gain: [0.93, 0.97, 1.06], tint: 0xffffff, saturation: 0.86, contrast: 1.06 } }));
state('lk_audienz', SCENE + '/koenig', {});
state('lk_knietief', SCENE + '/koenig', dim(KOENIG, 0.92, 1.0, { fog: { color: 0x0f2e3a, density: 0.016 } }));
state('lk_flut', SCENE + '/koenig', dim(KOENIG, 0.74, 0.95, { fog: { color: 0x0e3440, density: 0.021 }, vignette: { intensity: 0.66, color: 0x021016 } }));
state('lk_abgelassen', SCENE + '/koenig', dim(KOENIG, 0.84, 0.9, { fog: { color: 0x141e26, density: 0.013 } }));
state('lk_vater', SCENE + '/koenig', dim(KOENIG, 0.36, 0.74, { fog: { color: 0x071622, density: 0.026 }, vignette: { intensity: 0.8, color: 0x01060c }, grading: { exposure: 1.14, lift: [0.002, 0.008, 0.02], gamma: [1, 1, 1], gain: [0.96, 0.98, 1.04], tint: 0xffffff, saturation: 0.86, contrast: 1.1 } }));
state('lk_ewige_audienz', SCENE + '/koenig', dim(KOENIG, 0.6, 0.9, { fog: { color: 0x2a2418, density: 0.018 }, grading: { exposure: 1.18, lift: [0.014, 0.01, 0.008], gamma: [1, 1, 1], gain: [1.06, 1.0, 0.9], tint: 0xffffff, saturation: 0.9, contrast: 1.08 } }));

for (const [key, p] of [[SCENE, BASE], ...(['gassen', 'gaerten', 'kanal', 'thron'] as const).map((k) => [SCENE + '/' + k, THEMES[k]] as const), [SCENE + '/hofdame', HOFDAME], [SCENE + '/koenig', KOENIG]] as const) {
  deriveLightProfile(key + ':eclipse', key, {
    key: { ...p.key, intensity: p.key.intensity * 0.5, color: 0xffc890 },
    ambient: { ...p.ambient, intensity: p.ambient.intensity * 0.72 },
    rim: { ...p.rim, color: 0xb3373f, intensity: p.rim.intensity * 1.2 },
    vignette: { intensity: 0.8, color: 0x0a0003 },
  });
}

export function profileOf(theme: VrTheme, arena: VrArena): LightProfile {
  return arena === 'hofdame' ? HOFDAME : arena === 'koenig' ? KOENIG : THEMES[theme];
}
