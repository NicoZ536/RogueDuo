/**
 * Light of the Frostkrone: the brightest region and still a cold one. White key light, blue-violet shade, the rim of
 * the corona in ice blue; fires are the only warmth. The sun never moves (LOOK.md).
 *
 *   fk_nordpass         open plateau, clear and hard       fk_hochfirn      steel dusk, blue seams
 *   fk_gefrorener_zug   the road under the rock            fk_stille_halle  pale tomb, light through the dome
 *   fk_gletscherspalte  light that sank into ice
 */
import { deriveLightProfile } from '../../../lighting/profile';
import type { LightProfile, LightProfilePatch } from '../../../lighting/profile';
import type { FkTheme } from './palette';

const SCENE = 'frostkrone';
const SUN = { azimuth: -112, elevation: 50 };
const RIM = { azimuth: 58, elevation: 28 };
const INK = { color: 0x131826, corona: 0xd8f0ff, coronaStrength: 1.2, hatch: 0.9, hatchPeriod: 3.0, stipple: 0.75, outline: 0.94, crease: 0.45, glowA: 0x8fcbff, glowB: 0xffb25c };

const BASE: LightProfile = deriveLightProfile(SCENE, null, {
  key: { color: 0xeef4ff, intensity: 3.5, ...SUN },
  ambient: { sky: 0x94a4c0, ground: 0x646f8e, intensity: 1.85 },
  rim: { color: 0xa8d8ff, intensity: 0.7, ...RIM },
  charRim: { color: 0xbfe2ff, strength: 0.7 },
  fog: { color: 0x5d7488, density: 0.011 },
  background: 0x1a2432,
  shadowStrength: 1,
  grading: { exposure: 1.1, lift: [0.01, 0.013, 0.024], gamma: [1, 1, 1], gain: [0.97, 1.0, 1.05], tint: 0xffffff, saturation: 0.86, contrast: 1.08 },
  bloom: { threshold: 1.15, knee: 0.4, intensity: 0.7 },
  vignette: { intensity: 0.5, color: 0x0a1020 },
  ink: INK,
});
const mood = (name: string, from: string, patch: LightProfilePatch): LightProfile => deriveLightProfile(name, from, { ...patch, key: { color: 0xeef4ff, intensity: 3.5, ...SUN, ...patch.key } } as LightProfilePatch);

export const MOODS: Record<FkTheme, LightProfile> = {
  fk_nordpass: mood(SCENE + '/fk_nordpass', SCENE, {}),
  fk_gefrorener_zug: mood(SCENE + '/fk_gefrorener_zug', SCENE, {
    key: { color: 0xe8f0ff, intensity: 3.3 } as LightProfile['key'],
    ambient: { sky: 0x8898c0, ground: 0x566088, intensity: 1.7 },
  }),
  fk_gletscherspalte: mood(SCENE + '/fk_gletscherspalte', SCENE, {
    key: { color: 0xe4f4ff, intensity: 3.1 } as LightProfile['key'],
    ambient: { sky: 0x7fa8cc, ground: 0x4c6c94, intensity: 1.85 },
    rim: { color: 0x9cd8ff, intensity: 0.95, ...RIM },
    fog: { color: 0x26445c, density: 0.012 },
    background: 0x0c1826,
    vignette: { intensity: 0.56, color: 0x060e1c },
  }),
  fk_hochfirn: mood(SCENE + '/fk_hochfirn', SCENE, {
    key: { color: 0xe6eeff, intensity: 3.2 } as LightProfile['key'],
    ambient: { sky: 0x96a2b6, ground: 0x636d84, intensity: 2.0 },
    rim: { color: 0xa8d8ff, intensity: 0.8, ...RIM },
    fog: { color: 0x141c2a, density: 0.012 },
    background: 0x070b14,
    grading: { exposure: 1.16, lift: [0.01, 0.013, 0.024], gamma: [1, 1, 1], gain: [0.97, 1.0, 1.05], tint: 0xffffff, saturation: 0.78, contrast: 1.08 },
    vignette: { intensity: 0.56, color: 0x050812 },
  }),
  fk_stille_halle: mood(SCENE + '/fk_stille_halle', SCENE, {
    key: { color: 0xeaf4ff, intensity: 3.2 } as LightProfile['key'],
    ambient: { sky: 0x8aa2c8, ground: 0x586a94, intensity: 1.8 },
    rim: { color: 0xb8e0ff, intensity: 0.95, ...RIM },
    fog: { color: 0x1c2a3c, density: 0.011 },
    background: 0x0a1220,
    vignette: { intensity: 0.55, color: 0x070c1a },
  }),
};

// ── states of the arenas ('env' changes of the fights) ───────────────────────────────────────────────────────
const PASS = SCENE + '/fk_nordpass';
const FORT = SCENE + '/fk_hochfirn';
const HALL = SCENE + '/fk_stille_halle';
const phase = (from: string, base: LightProfile, name: string, key: number, amb: number, extra: LightProfilePatch = {}): void => {
  deriveLightProfile(from + ':' + name, from, { key: { ...base.key, intensity: base.key.intensity * key }, ambient: { ...base.ambient, intensity: base.ambient.intensity * amb }, ...extra } as LightProfilePatch);
};
/** The storm shows at the rim of the picture and in its strokes; over the fight it may only be a breath. */
const WHITE = { fog: { color: 0x7890a8, density: 0.016 }, vignette: { intensity: 0.56, color: 0x3f546a } };
phase(PASS, MOODS.fk_nordpass, 'grat_ruhe', 1, 1);
phase(PASS, MOODS.fk_nordpass, 'grat_sturm', 0.68, 1.12, WHITE);
phase(FORT, MOODS.fk_hochfirn, 'galerie_wache', 1, 1);
phase(FORT, MOODS.fk_hochfirn, 'galerie_eis', 0.82, 1.1, { ambient: { sky: 0x7fb0dc, ground: 0x4c6c9c, intensity: 1.9 }, rim: { color: 0x9cd8ff, intensity: 1.25, ...RIM }, fog: { color: 0x1c3850, density: 0.014 } });
phase(HALL, MOODS.fk_stille_halle, 'halle_still', 1, 1);
// the lullaby: every fire is out, only the corona is left in the dome
phase(HALL, MOODS.fk_stille_halle, 'halle_wiegenlied', 0.56, 0.86, { ambient: { sky: 0x6c84bc, ground: 0x48548c, intensity: 1.55 }, rim: { color: 0xa8d8ff, intensity: 1.35, ...RIM }, vignette: { intensity: 0.78, color: 0x050a1a } });
phase(HALL, MOODS.fk_stille_halle, 'halle_sturm', 0.7, 1.05, { ...WHITE, fog: { color: 0x5c748a, density: 0.015 } });
// after her: for the first time the light is not cold
phase(HALL, MOODS.fk_stille_halle, 'halle_nachklang', 1.05, 1.15, { key: { ...MOODS.fk_stille_halle.key, color: 0xfff2e0, intensity: 3.4 }, vignette: { intensity: 0.4, color: 0x0a1020 } });

for (const [key, b] of [[SCENE, BASE], ...Object.entries(MOODS).map(([k, v]) => [SCENE + '/' + k, v])] as [string, LightProfile][]) {
  for (const change of ['eclipse', 'eclipse_on', 'seal_break']) deriveLightProfile(key + ':' + change, key, {
    key: { ...b.key, intensity: b.key.intensity * 0.48, color: 0xb8c4ff },
    ambient: { ...b.ambient, intensity: b.ambient.intensity * 0.72 },
    rim: { ...b.rim, color: 0x8a94e0, intensity: b.rim.intensity * 1.3 },
    vignette: { intensity: 0.8, color: 0x05040f },
  });
  deriveLightProfile(key + ':seal_restore', key, {
    key: { ...b.key, intensity: b.key.intensity * 1.15, color: 0xfff6e8 },
    ambient: { ...b.ambient, intensity: b.ambient.intensity * 1.12 },
    vignette: { intensity: 0.36, color: 0x0a1020 },
  });
  deriveLightProfile(key + ':frost_spread', key, {
    key: { ...b.key, intensity: b.key.intensity * 0.8 },
    ambient: { ...b.ambient, sky: 0x86b8e0, intensity: b.ambient.intensity * 1.1 },
    rim: { ...b.rim, intensity: b.rim.intensity * 1.4 },
  });
  // the storm swallows the distance (weather_blizzard, whiteout of the ridge)
  deriveLightProfile(key + ':weather_blizzard', key, { key: { ...b.key, intensity: b.key.intensity * 0.74 }, ...WHITE });
  for (const change of ['weather_snow_still', 'weather_clear_cold', 'weather_none', 'weather_diamond_dust']) deriveLightProfile(key + ':' + change, key, {});
}
