/**
 * Light of the forgotten desert. Outside the eclipse is a bleached noon: pale ochre ground, long violet shadows with
 * hard edges. Below ground the same light falls through cracks; turquoise sand and brass answer it.
 *
 *   duenen  bone-white noon           stadt   the same light, warmer, broken by house fronts
 *   gruft   amber dusk under stone    archiv  brown dark, turquoise hourglasses
 *   glas    white glare, cold shade   grab / lesesaal / rotunde: the arenas and their phases
 */
import { deriveLightProfile } from '../../../lighting/profile';
import type { LightProfile, LightProfilePatch } from '../../../lighting/profile';
import type { VwArena, VwTheme } from './palette';

const SCENE = 'vergessene_wueste';
const SUN = { azimuth: -112, elevation: 50 };
const INK = { color: 0x1c1226, corona: 0xffe0a0, coronaStrength: 1.2, hatch: 0.66, hatchPeriod: 3.3, stipple: 0.6, outline: 0.94, crease: 0.45, glowA: 0x3fd0c0, glowB: 0xffa050 };

const BASE: LightProfile = deriveLightProfile(SCENE, null, {
  key: { color: 0xffecc8, intensity: 3.9, ...SUN },
  ambient: { sky: 0x726c90, ground: 0x6e5a52, intensity: 1.5 },
  rim: { color: 0x8fb0b0, intensity: 0.8, azimuth: 58, elevation: 28 },
  charRim: { color: 0xffe6b8, strength: 0.45 },
  fog: { color: 0x8c7a62, density: 0.008 },
  background: 0x7a6852,
  shadowStrength: 1,
  pointLightScale: 0.85,
  grading: { exposure: 1.06, lift: [0.006, 0.002, 0.016], gamma: [1, 1, 1], gain: [1.045, 0.98, 0.965], tint: 0xffffff, saturation: 0.9, contrast: 1.14 },
  bloom: { threshold: 1.35, knee: 0.4, intensity: 0.7 },
  vignette: { intensity: 0.44, color: 0x1a0f1c },
  ink: INK,
});
const mood = (name: string, from: string, patch: LightProfilePatch): LightProfile => deriveLightProfile(name, from, { ...patch, key: { color: 0xffecc8, intensity: 3.9, ...SUN, ...patch.key } } as LightProfilePatch);
type K = LightProfile['key'];

const THEMES: Record<VwTheme, LightProfile> = {
  duenen: mood(SCENE + '/vw_duenenmeer', SCENE, {}),
  stadt: mood(SCENE + '/vw_begrabene_stadt', SCENE, {
    key: { color: 0xffe2b4, intensity: 3.7 } as K,
    ambient: { sky: 0x8a7c9c, ground: 0x705848, intensity: 1.75 },
    fog: { color: 0x7c6850, density: 0.01 },
    background: 0x655342,
  }),
  gruft: mood(SCENE + '/vw_grabkammern', SCENE, {
    key: { color: 0xffdca4, intensity: 3.3 } as K,
    ambient: { sky: 0x7a6a86, ground: 0x54443a, intensity: 1.75 },
    rim: { color: 0x5fc4b8, intensity: 0.9, azimuth: 58, elevation: 28 },
    fog: { color: 0x33271f, density: 0.014 },
    background: 0x1d1512,
    grading: { exposure: 1.14, lift: [0.012, 0.006, 0.016], gamma: [1, 1, 1], gain: [1.02, 0.985, 0.94], tint: 0xffffff, saturation: 0.9, contrast: 1.08 },
    bloom: { threshold: 1.05, knee: 0.5, intensity: 0.9 },
    vignette: { intensity: 0.6, color: 0x120a0c },
  }),
  archiv: mood(SCENE + '/vw_stundenarchiv', SCENE, {
    key: { color: 0xffe0b0, intensity: 3.2 } as K,
    ambient: { sky: 0x6c6880, ground: 0x483c38, intensity: 1.75 },
    rim: { color: 0x55c8be, intensity: 1.0, azimuth: 58, elevation: 28 },
    fog: { color: 0x1c1a20, density: 0.017 },
    background: 0x100d12,
    grading: { exposure: 1.16, lift: [0.008, 0.007, 0.016], gamma: [1, 1, 1], gain: [1.01, 0.99, 0.96], tint: 0xffffff, saturation: 0.92, contrast: 1.08 },
    bloom: { threshold: 1.0, knee: 0.5, intensity: 0.95 },
    vignette: { intensity: 0.64, color: 0x080610 },
    ink: { ...INK, color: 0x140e1c, glowB: 0xffac5c },
  }),
  glas: mood(SCENE + '/vw_glaswueste', SCENE, {
    key: { color: 0xfff4dc, intensity: 4.2 } as K,
    ambient: { sky: 0x7e8cb0, ground: 0x746a68, intensity: 1.8 },
    rim: { color: 0x84d4cc, intensity: 1.0, azimuth: 58, elevation: 28 },
    fog: { color: 0x7d7a78, density: 0.009 },
    background: 0x68625e,
    grading: { exposure: 1.1, lift: [0.008, 0.01, 0.024], gamma: [1, 1, 1], gain: [1.0, 0.995, 0.97], tint: 0xffffff, saturation: 0.86, contrast: 1.09 },
    bloom: { threshold: 1.15, knee: 0.4, intensity: 0.85 },
  }),
};

export const GRAB = mood(SCENE + '/grab', SCENE + '/vw_grabkammern', { key: { color: 0xffd89c, intensity: 3.4 } as K });
export const LESESAAL = mood(SCENE + '/lesesaal', SCENE + '/vw_stundenarchiv', { key: { color: 0xffe8c4, intensity: 3.5 } as K, ambient: { sky: 0x74708a, ground: 0x50443e, intensity: 1.75 } });
export const ROTUNDE = mood(SCENE + '/rotunde', SCENE + '/vw_stundenarchiv', { key: { color: 0xffe8bc, intensity: 3.5 } as K, ambient: { sky: 0x78708a, ground: 0x584a40, intensity: 1.75 }, fog: { color: 0x2a2220, density: 0.012 }, background: 0x16110f, pointLightScale: 0.36 });

const state = (change: string, from: string, patch: LightProfilePatch): void => void deriveLightProfile(SCENE + ':' + change, from, patch);
const dim = (p: LightProfile, key: number, amb: number, more: LightProfilePatch = {}): LightProfilePatch => ({ key: { ...p.key, intensity: p.key.intensity * key }, ambient: { ...p.ambient, intensity: p.ambient.intensity * amb }, ...more });
state('vw_gw_p1_sealed', SCENE + '/grab', {});
state('vw_gw_p2_walls', SCENE + '/grab', dim(GRAB, 0.72, 0.92, { rim: { ...GRAB.rim, intensity: 1.5 }, fog: { color: 0x1f2624, density: 0.018 }, vignette: { intensity: 0.7, color: 0x08100f } }));
state('vw_sm_p1_brood', SCENE + '/lesesaal', {});
state('vw_sm_p2_torches', SCENE + '/lesesaal', dim(LESESAAL, 0.56, 0.86, { key: { ...LESESAAL.key, intensity: 2.1, color: 0xffc890 }, fog: { color: 0x2a1a14, density: 0.019 }, vignette: { intensity: 0.74, color: 0x140806 } }));
state('vw_sv_p1_buried', SCENE + '/rotunde', {});
state('vw_sv_p2_archive', SCENE + '/rotunde', dim(ROTUNDE, 0.72, 0.95, { rim: { ...ROTUNDE.rim, intensity: 1.5 }, fog: { color: 0x16282a, density: 0.014 }, background: 0x0a1414 }));
state('vw_sv_p3_maelstrom', SCENE + '/rotunde', dim(ROTUNDE, 0.5, 0.78, { key: { ...ROTUNDE.key, intensity: 2.0, color: 0xffcf8a }, fog: { color: 0x2c1f18, density: 0.021 }, vignette: { intensity: 0.8, color: 0x0c0608 }, grading: { exposure: 1.16, lift: [0.01, 0.006, 0.012], gamma: [1, 1, 1], gain: [1.03, 0.98, 0.92], tint: 0xffffff, saturation: 0.88, contrast: 1.12 } }));

/** Names of the arenas' own profiles. */
const ARENAS = { grab: GRAB, lesesaal: LESESAAL, rotunde: ROTUNDE } as const;
export const profileOf = (theme: VwTheme, arena: VwArena): LightProfile => (arena ? ARENAS[arena] : THEMES[theme]);
export const PROFILE_KEYS: readonly string[] = [SCENE, ...['vw_duenenmeer', 'vw_begrabene_stadt', 'vw_grabkammern', 'vw_stundenarchiv', 'vw_glaswueste'].map((t) => SCENE + '/' + t)];

/** A storm swallows the light of any profile it meets; dust colours what is left. */
export function stormProfile(p: LightProfile): LightProfile {
  return { ...p, key: { ...p.key, intensity: p.key.intensity * 0.5, color: 0xf0c890 }, ambient: { ...p.ambient, intensity: p.ambient.intensity * 1.02, sky: 0x94806c }, fog: { color: 0x9a7f58, density: Math.max(0.034, p.fog.density * 2) }, background: 0x7a6446, vignette: { intensity: 0.72, color: 0x2a1c10 } };
}
const sources: [string, LightProfile][] = [[SCENE, BASE], [SCENE + '/vw_duenenmeer', THEMES.duenen], [SCENE + '/vw_begrabene_stadt', THEMES.stadt], [SCENE + '/vw_grabkammern', THEMES.gruft], [SCENE + '/vw_stundenarchiv', THEMES.archiv], [SCENE + '/vw_glaswueste', THEMES.glas]];
for (const [key, p] of sources) deriveLightProfile(key + ':eclipse', key, {
  key: { ...p.key, intensity: p.key.intensity * 0.5, color: 0xffc080 },
  ambient: { ...p.ambient, intensity: p.ambient.intensity * 0.74 },
  rim: { ...p.rim, color: 0xb3373f, intensity: p.rim.intensity * 1.2 },
  vignette: { intensity: 0.8, color: 0x0a0003 },
});
