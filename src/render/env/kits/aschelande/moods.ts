/**
 * Light of the Aschelande: a black sun behind smoke. Outside the key is a tired ochre, inside it sinks and the fires
 * take over; the marshal's yard has a profile per state of its channels. The sun never moves (LOOK.md).
 *
 *   al_aschefeld      ochre haze, ash grey, violet shade       al_glutwerke      brick dusk, furnace light
 *   al_lavastrom      dark basalt, ember rim from below        al_kettenschmiede deeper, sand and brass
 *   al_scheiterfeste  smoke over the yard, warm walls
 */
import { deriveLightProfile } from '../../../lighting/profile';
import type { LightProfile, LightProfilePatch } from '../../../lighting/profile';
import type { AlTheme } from './palette';

const SCENE = 'aschelande';
const SUN = { azimuth: -112, elevation: 50 };
const RIM = { azimuth: 58, elevation: 28 };
const INK = { color: 0x15121a, corona: 0xffb878, coronaStrength: 1.2, hatch: 0.92, hatchPeriod: 3.0, stipple: 0.8, outline: 0.94, crease: 0.45, glowA: 0x38c8bc, glowB: 0xff9458 };

const BASE: LightProfile = deriveLightProfile(SCENE, null, {
  key: { color: 0xf5dcc0, intensity: 3.7, ...SUN },
  ambient: { sky: 0x8e929c, ground: 0x545052, intensity: 1.8 },
  rim: { color: 0xa88e7c, intensity: 0.8, ...RIM },
  charRim: { color: 0xffa070, strength: 0.65 },
  fog: { color: 0x231c1b, density: 0.013 },
  background: 0x120b0e,
  shadowStrength: 1,
  grading: { exposure: 1.2, lift: [0.012, 0.011, 0.016], gamma: [1, 1, 1], gain: [1.02, 1.0, 0.95], tint: 0xffffff, saturation: 0.85, contrast: 1.06 },
  bloom: { threshold: 1.05, knee: 0.5, intensity: 0.8 },
  vignette: { intensity: 0.58, color: 0x0a0507 },
  ink: INK,
});
const mood = (name: string, from: string, patch: LightProfilePatch): LightProfile => deriveLightProfile(name, from, { ...patch, key: { color: 0xf5dcc0, intensity: 3.6, ...SUN, ...patch.key } } as LightProfilePatch);

export const MOODS: Record<AlTheme, LightProfile> = {
  al_aschefeld: mood(SCENE + '/al_aschefeld', SCENE, {}),
  al_lavastrom: mood(SCENE + '/al_lavastrom', SCENE, {
    key: { color: 0xf2d6bc, intensity: 3.3 } as LightProfile['key'],
    ambient: { sky: 0x8a8a98, ground: 0x5e4c48, intensity: 1.75 },
    rim: { color: 0xc48868, intensity: 0.9, ...RIM },
    fog: { color: 0x261818, density: 0.013 },
    background: 0x12080a,
    bloom: { threshold: 1.05, knee: 0.5, intensity: 0.9 },
    ink: { ...INK, color: 0x14101a },
  }),
  al_glutwerke: mood(SCENE + '/al_glutwerke', SCENE, {
    key: { color: 0xf6d8b4, intensity: 3.4 } as LightProfile['key'],
    ambient: { sky: 0x8a848c, ground: 0x5a4c46, intensity: 1.85 },
    rim: { color: 0xc89070, intensity: 0.9, ...RIM },
    fog: { color: 0x1c1311, density: 0.013 },
    background: 0x0b0607,
    grading: { exposure: 1.18, lift: [0.013, 0.01, 0.013], gamma: [1, 1, 1], gain: [1.03, 0.99, 0.94], tint: 0xffffff, saturation: 0.86, contrast: 1.08 },
    bloom: { threshold: 1.0, knee: 0.5, intensity: 0.9 },
    vignette: { intensity: 0.56, color: 0x070303 },
    ink: { ...INK, color: 0x161014 },
  }),
  al_kettenschmiede: mood(SCENE + '/al_kettenschmiede', SCENE, {
    key: { color: 0xf5d8b4, intensity: 3.4 } as LightProfile['key'],
    ambient: { sky: 0x88868e, ground: 0x544c44, intensity: 1.85 },
    rim: { color: 0xbe9878, intensity: 0.85, ...RIM },
    fog: { color: 0x191312, density: 0.013 },
    background: 0x090607,
    grading: { exposure: 1.18, lift: [0.012, 0.01, 0.018], gamma: [1, 1, 1], gain: [1.03, 0.99, 0.93], tint: 0xffffff, saturation: 0.84, contrast: 1.08 },
    bloom: { threshold: 1.0, knee: 0.5, intensity: 0.9 },
    vignette: { intensity: 0.56, color: 0x060304 },
    ink: { ...INK, color: 0x151116 },
  }),
  al_scheiterfeste: mood(SCENE + '/al_scheiterfeste', SCENE, {
    key: { color: 0xf7dcbc, intensity: 3.5 } as LightProfile['key'],
    ambient: { sky: 0x8c8c98, ground: 0x565050, intensity: 1.8 },
    rim: { color: 0xb88e78, intensity: 0.85, ...RIM },
    fog: { color: 0x241918, density: 0.012 },
    background: 0x11090a,
  }),
};

// ── states of the arenas ('env' changes of the fights) ───────────────────────────────────────────────────────
const YARD = SCENE + '/al_scheiterfeste';
const FIELD = SCENE + '/al_aschefeld';
const NAVE = SCENE + '/al_kettenschmiede';
const phase = (from: string, base: LightProfile, name: string, key: number, amb: { sky: number; ground: number; intensity: number }, rim: number, extra: LightProfilePatch = {}): void => {
  deriveLightProfile(from + ':' + name, from, { key: { ...base.key, intensity: base.key.intensity * key }, ambient: amb, rim: { ...base.rim, color: 0xff6a3c, intensity: base.rim.intensity * rim }, ...extra } as LightProfilePatch);
};
phase(YARD, MOODS.al_scheiterfeste, 'channels_closed', 1, MOODS.al_scheiterfeste.ambient, 1);
phase(YARD, MOODS.al_scheiterfeste, 'channels_open', 0.82, { sky: 0x80748a, ground: 0x74443a, intensity: 1.55 }, 1.35);
phase(YARD, MOODS.al_scheiterfeste, 'channels_all', 0.62, { sky: 0x7a6a80, ground: 0x844036, intensity: 1.55 }, 1.6);
phase(YARD, MOODS.al_scheiterfeste, 'pyre_ablaze', 0.5, { sky: 0x826070, ground: 0x8a3e32, intensity: 1.6 }, 1.8, { vignette: { intensity: 0.76, color: 0x120302 } });
phase(FIELD, MOODS.al_aschefeld, 'al_halde_ruhig', 1, MOODS.al_aschefeld.ambient, 1);
phase(FIELD, MOODS.al_aschefeld, 'al_halde_aufgewuehlt', 0.72, { sky: 0x82768a, ground: 0x7a463a, intensity: 1.6 }, 1.5);
phase(NAVE, MOODS.al_kettenschmiede, 'al_kapelle_litanei', 1, MOODS.al_kettenschmiede.ambient, 1);
phase(NAVE, MOODS.al_kettenschmiede, 'al_kapelle_oelung', 0.75, { sky: 0x7c6c80, ground: 0x7c4434, intensity: 1.65 }, 1.5);

for (const [key, b] of [[SCENE, BASE], ...Object.entries(MOODS).map(([k, v]) => [SCENE + '/' + k, v])] as [string, LightProfile][]) {
  deriveLightProfile(key + ':eclipse', key, {
    key: { ...b.key, intensity: b.key.intensity * 0.5, color: 0xffb890 },
    ambient: { ...b.ambient, intensity: b.ambient.intensity * 0.7 },
    rim: { ...b.rim, color: 0xb3373f, intensity: b.rim.intensity * 1.2 },
    vignette: { intensity: 0.8, color: 0x0a0003 },
  });
}
