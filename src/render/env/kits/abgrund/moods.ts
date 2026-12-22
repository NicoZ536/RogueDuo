/**
 * Light of the abyss. The sun of the plate never moves (LOOK.md); what makes the place is where the rest comes from:
 * pale gold that rises out of the drop (void layer), a violet night in every shade, a magenta rim on the figures.
 *
 *   ab_rand                 dusk above the drop           ab_spiegelhalle   cold and clear, light in the joints
 *   ab_schwebende_ruinen    the last warm stone           ab_kanzel         the brightest gold of the region
 *   ab_kettengrube          iron and soot
 */
import { deriveLightProfile } from '../../../lighting/profile';
import type { LightProfile, LightProfilePatch } from '../../../lighting/profile';
import type { AbTheme } from './palette';

const SCENE = 'abgrund';
const SUN = { azimuth: -112, elevation: 50 };
const RIM = { azimuth: 58, elevation: 28 };
// (the rim light also grazes the ground: strong magenta belongs to the figures, `charRim`)
// The night is grey, not blue: saturated violet is left to warnings, magic and the eyes of the creatures.
const INK = { color: 0x1b1720, corona: 0xffdf9e, coronaStrength: 1.3, hatch: 0.64, hatchPeriod: 3.0, stipple: 0.6, outline: 0.94, crease: 0.42, glowA: 0x9a86a8, glowB: 0xf2c27c };
const GRADE = (exposure: number, saturation = 0.82): LightProfile['grading'] => ({ exposure, lift: [0.009, 0.008, 0.013], gamma: [1, 1, 1], gain: [1.02, 1.0, 0.98], tint: 0xffffff, saturation, contrast: 1.02 });

const BASE: LightProfile = deriveLightProfile(SCENE, null, {
  key: { color: 0xffe9c6, intensity: 3.5, ...SUN },
  ambient: { sky: 0x96939f, ground: 0x68626a, intensity: 1.85 },
  rim: { color: 0xa898b4, intensity: 0.34, ...RIM },
  charRim: { color: 0xd884f0, strength: 0.85 },
  fog: { color: 0x241f2a, density: 0.011 },
  background: 0x16121b,
  shadowStrength: 1,
  grading: GRADE(1.32),
  bloom: { threshold: 1.1, knee: 0.4, intensity: 0.75 },
  vignette: { intensity: 0.42, color: 0x0b0810 },
  ink: INK,
});
const mood = (name: string, from: string, patch: LightProfilePatch): LightProfile => deriveLightProfile(name, from, { ...patch, key: { color: 0xffe9c6, intensity: 3.5, ...SUN, ...patch.key } } as LightProfilePatch);

export const MOODS: Record<AbTheme, LightProfile> = {
  ab_rand: mood(SCENE + '/ab_rand', SCENE, {}),
  ab_schwebende_ruinen: mood(SCENE + '/ab_schwebende_ruinen', SCENE, {
    key: { color: 0xffe4b8, intensity: 3.45 } as LightProfile['key'],
    ambient: { sky: 0x98949c, ground: 0x6e6264, intensity: 1.8 },
  }),
  ab_kettengrube: mood(SCENE + '/ab_kettengrube', SCENE, {
    key: { color: 0xffe2c4, intensity: 3.45 } as LightProfile['key'],
    ambient: { sky: 0x939297, ground: 0x6e605a, intensity: 1.85 },
    rim: { color: 0xb89c98, intensity: 0.34, ...RIM },
    grading: GRADE(1.34, 0.8),
  }),
  ab_spiegelhalle: mood(SCENE + '/ab_spiegelhalle', SCENE, {
    key: { color: 0xece4ff, intensity: 3.4 } as LightProfile['key'],
    ambient: { sky: 0x959aa8, ground: 0x6a6870, intensity: 2.0 },
    rim: { color: 0x9aa2d0, intensity: 0.45, ...RIM },
    charRim: { color: 0xc49aff, strength: 0.85 },
    fog: { color: 0x1f2029, density: 0.01 },
    background: 0x14141b,
    grading: GRADE(1.34, 0.8),
  }),
  ab_kanzel: mood(SCENE + '/ab_kanzel', SCENE, {
    key: { color: 0xffe6b4, intensity: 3.6 } as LightProfile['key'],
    ambient: { sky: 0x98949c, ground: 0x74665f, intensity: 1.8 },
    grading: GRADE(1.32, 0.86),
  }),
};

/** Colours of the bearers that the voice quotes (A-39). */
export const QUOTES: Record<string, number> = { urdan: 0x4fd6b0, malgrath: 0xff6a3c, oswin: 0x9fd6e6, ylvara: 0xa8d8ff, merek: 0x3fd0c0 };
/** Every profile key a phase of a fight may ask for (tests). */
export const PHASE_KEYS: string[] = [];

const phase = (theme: AbTheme, name: string, key: number, amb: number, extra: LightProfilePatch = {}): void => {
  const from = SCENE + '/' + theme;
  const b = MOODS[theme];
  PHASE_KEYS.push(from + ':' + name);
  deriveLightProfile(from + ':' + name, from, { key: { ...b.key, intensity: b.key.intensity * key }, ambient: { ...b.ambient, intensity: b.ambient.intensity * amb }, ...extra } as LightProfilePatch);
};
// Risswandler: whole, then torn — the violet half of the light wins
phase('ab_schwebende_ruinen', 'ab_riss_ganz', 1, 1);
phase('ab_schwebende_ruinen', 'ab_riss_geteilt', 0.82, 1.05, { ambient: { sky: 0x9684a4, ground: 0x7a6070, intensity: 1.95 }, rim: { color: 0xc48cd0, intensity: 0.6, ...RIM }, vignette: { intensity: 0.54, color: 0x0e0814 } });
// Spiegelzwilling: the mirrors burst
phase('ab_spiegelhalle', 'ab_spiegel_heil', 1, 1);
phase('ab_spiegelhalle', 'ab_spiegel_bruch', 0.74, 1.0, { ambient: { sky: 0xa08a96, ground: 0x7c6268, intensity: 1.95 }, rim: { color: 0xd09ab8, intensity: 0.6, ...RIM }, vignette: { intensity: 0.54, color: 0x100810 } });
// Stimme der Leere: verse, the voices, the silence
phase('ab_kanzel', 'ab_kanzel_vers', 1.02, 1);
phase('ab_kanzel', 'ab_kanzel_stimmen', 0.88, 1.05, { ambient: { sky: 0x9486a4, ground: 0x80686c, intensity: 1.9 }, rim: { color: 0xc094cc, intensity: 0.5, ...RIM } });
phase('ab_kanzel', 'ab_kanzel_schweigen', 0.6, 0.92, { key: { ...MOODS.ab_kanzel.key, color: 0xffd894, intensity: 2.6 }, ambient: { sky: 0x7f7a90, ground: 0xa0785c, intensity: 1.8 }, vignette: { intensity: 0.6, color: 0x0b0709 } });

for (const [key, b] of [[SCENE, BASE], ...Object.entries(MOODS).map(([k, v]) => [SCENE + '/' + k, v])] as [string, LightProfile][]) {
  for (const change of ['eclipse', 'eclipse_on', 'seal_break']) deriveLightProfile(key + ':' + change, key, {
    key: { ...b.key, intensity: b.key.intensity * 0.62, color: 0xd8ccf0 },
    ambient: { ...b.ambient, intensity: b.ambient.intensity * 0.86 },
    rim: { ...b.rim, intensity: b.rim.intensity * 1.4 },
    vignette: { intensity: 0.62, color: 0x08050c },
  });
  deriveLightProfile(key + ':seal_restore', key, {
    key: { ...b.key, intensity: b.key.intensity * 1.12, color: 0xfff0d4 },
    ambient: { ...b.ambient, intensity: b.ambient.intensity * 1.14 },
    vignette: { intensity: 0.4, color: 0x0a0614 },
  });
  // the storm of the pull: less sky, more rim
  deriveLightProfile(key + ':weather_gravity_storm', key, { key: { ...b.key, intensity: b.key.intensity * 0.82 }, rim: { ...b.rim, intensity: b.rim.intensity * 1.35 }, vignette: { intensity: 0.54, color: 0x0c0812 } });
  deriveLightProfile(key + ':weather_echo_rain', key, { key: { ...b.key, intensity: b.key.intensity * 0.86 }, ambient: { ...b.ambient, intensity: b.ambient.intensity * 1.06 } });
  for (const change of ['weather_void_drift', 'weather_stillness', 'weather_none']) deriveLightProfile(key + ':' + change, key, {});
}
