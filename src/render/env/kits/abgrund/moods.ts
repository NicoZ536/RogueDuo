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
const INK = { color: 0x140c20, corona: 0xffdf9e, coronaStrength: 1.15, hatch: 0.9, hatchPeriod: 3.0, stipple: 0.7, outline: 0.96, crease: 0.5, glowA: 0xa862c4, glowB: 0xffc878 };
const GRADE = (exposure: number, saturation = 0.82): LightProfile['grading'] => ({ exposure, lift: [0.012, 0.008, 0.024], gamma: [1, 1, 1], gain: [1.03, 0.99, 1.0], tint: 0xffffff, saturation, contrast: 1.1 });

const BASE: LightProfile = deriveLightProfile(SCENE, null, {
  key: { color: 0xffe9c6, intensity: 3.3, ...SUN },
  ambient: { sky: 0x87839a, ground: 0x6a606a, intensity: 1.65 },
  rim: { color: 0xb48cc8, intensity: 0.34, ...RIM },
  charRim: { color: 0xd884f0, strength: 0.85 },
  fog: { color: 0x1a0f24, density: 0.011 },
  background: 0x0b0714,
  shadowStrength: 1,
  grading: GRADE(1.14),
  bloom: { threshold: 1.1, knee: 0.4, intensity: 0.75 },
  vignette: { intensity: 0.58, color: 0x08040f },
  ink: INK,
});
const mood = (name: string, from: string, patch: LightProfilePatch): LightProfile => deriveLightProfile(name, from, { ...patch, key: { color: 0xffe9c6, intensity: 3.3, ...SUN, ...patch.key } } as LightProfilePatch);

export const MOODS: Record<AbTheme, LightProfile> = {
  ab_rand: mood(SCENE + '/ab_rand', SCENE, {}),
  ab_schwebende_ruinen: mood(SCENE + '/ab_schwebende_ruinen', SCENE, {
    key: { color: 0xffe4b8, intensity: 3.2 } as LightProfile['key'],
    ambient: { sky: 0x898596, ground: 0x705e66, intensity: 1.6 },
  }),
  ab_kettengrube: mood(SCENE + '/ab_kettengrube', SCENE, {
    key: { color: 0xffdcae, intensity: 3.2 } as LightProfile['key'],
    ambient: { sky: 0x7d7d8d, ground: 0x735a54, intensity: 1.65 },
    rim: { color: 0xc89aa8, intensity: 0.34, ...RIM },
    grading: GRADE(1.16, 0.82),
  }),
  ab_spiegelhalle: mood(SCENE + '/ab_spiegelhalle', SCENE, {
    key: { color: 0xece4ff, intensity: 3.1 } as LightProfile['key'],
    ambient: { sky: 0x8a90a6, ground: 0x6c6a7a, intensity: 2.1 },
    rim: { color: 0x9aa2d0, intensity: 0.45, ...RIM },
    charRim: { color: 0xc49aff, strength: 0.85 },
    fog: { color: 0x11111f, density: 0.01 },
    grading: GRADE(1.16, 0.8),
  }),
  ab_kanzel: mood(SCENE + '/ab_kanzel', SCENE, {
    key: { color: 0xffe6b4, intensity: 3.4 } as LightProfile['key'],
    ambient: { sky: 0x8c879a, ground: 0x796462, intensity: 1.6 },
    grading: GRADE(1.15, 0.85),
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
phase('ab_schwebende_ruinen', 'ab_riss_geteilt', 0.78, 1.05, { ambient: { sky: 0x8872b0, ground: 0x7a586c, intensity: 1.7 }, rim: { color: 0xd87ce8, intensity: 0.7, ...RIM }, vignette: { intensity: 0.68, color: 0x0c0416 } });
// Spiegelzwilling: the mirrors burst
phase('ab_spiegelhalle', 'ab_spiegel_heil', 1, 1);
phase('ab_spiegelhalle', 'ab_spiegel_bruch', 0.66, 1.0, { ambient: { sky: 0x8478a8, ground: 0x725878, intensity: 1.75 }, rim: { color: 0xc87cf0, intensity: 0.75, ...RIM }, vignette: { intensity: 0.7, color: 0x0a0418 } });
// Stimme der Leere: verse, the voices, the silence
phase('ab_kanzel', 'ab_kanzel_vers', 1.02, 1);
phase('ab_kanzel', 'ab_kanzel_stimmen', 0.84, 1.05, { ambient: { sky: 0x8876b2, ground: 0x84666e, intensity: 1.65 }, rim: { color: 0xc888e8, intensity: 0.6, ...RIM } });
phase('ab_kanzel', 'ab_kanzel_schweigen', 0.6, 0.92, { key: { ...MOODS.ab_kanzel.key, color: 0xffd894, intensity: 2.2 }, ambient: { sky: 0x6a6090, ground: 0xa06c4c, intensity: 1.6 }, vignette: { intensity: 0.76, color: 0x070309 } });

for (const [key, b] of [[SCENE, BASE], ...Object.entries(MOODS).map(([k, v]) => [SCENE + '/' + k, v])] as [string, LightProfile][]) {
  for (const change of ['eclipse', 'eclipse_on', 'seal_break']) deriveLightProfile(key + ':' + change, key, {
    key: { ...b.key, intensity: b.key.intensity * 0.5, color: 0xd8c0ff },
    ambient: { ...b.ambient, intensity: b.ambient.intensity * 0.74 },
    rim: { ...b.rim, intensity: b.rim.intensity * 1.4 },
    vignette: { intensity: 0.82, color: 0x05020c },
  });
  deriveLightProfile(key + ':seal_restore', key, {
    key: { ...b.key, intensity: b.key.intensity * 1.12, color: 0xfff0d4 },
    ambient: { ...b.ambient, intensity: b.ambient.intensity * 1.14 },
    vignette: { intensity: 0.4, color: 0x0a0614 },
  });
  // the storm of the pull: less sky, more rim
  deriveLightProfile(key + ':weather_gravity_storm', key, { key: { ...b.key, intensity: b.key.intensity * 0.82 }, rim: { ...b.rim, intensity: b.rim.intensity * 1.35 }, vignette: { intensity: 0.68, color: 0x0a0414 } });
  deriveLightProfile(key + ':weather_echo_rain', key, { key: { ...b.key, intensity: b.key.intensity * 0.86 }, ambient: { ...b.ambient, intensity: b.ambient.intensity * 1.06 } });
  for (const change of ['weather_void_drift', 'weather_stillness', 'weather_none']) deriveLightProfile(key + ':' + change, key, {});
}
