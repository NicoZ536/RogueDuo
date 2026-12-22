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
const INK = { color: 0x15121a, corona: 0xffb878, coronaStrength: 1.2, hatch: 0.84, hatchPeriod: 3.0, stipple: 0.7, outline: 0.94, crease: 0.45, glowA: 0x38c8bc, glowB: 0xff9458 };

const BASE: LightProfile = deriveLightProfile(SCENE, null, {
  key: { color: 0xf5dcc0, intensity: 3.7, ...SUN },
  ambient: { sky: 0x959aa8, ground: 0x625c60, intensity: 1.85 },
  rim: { color: 0xa88e7c, intensity: 0.8, ...RIM },
  charRim: { color: 0xffa070, strength: 0.65 },
  fog: { color: 0x231c1b, density: 0.013 },
  background: 0x120b0e,
  shadowStrength: 1,
  grading: { exposure: 1.34, lift: [0.016, 0.014, 0.022], gamma: [1, 1, 1], gain: [1.02, 1.0, 0.95], tint: 0xffffff, saturation: 0.85, contrast: 1.0 },
  bloom: { threshold: 1.05, knee: 0.5, intensity: 0.8 },
  vignette: { intensity: 0.4, color: 0x0a0507 },
  ink: INK,
});
const mood = (name: string, from: string, patch: LightProfilePatch): LightProfile => deriveLightProfile(name, from, { ...patch, key: { color: 0xf5dcc0, intensity: 3.6, ...SUN, ...patch.key } } as LightProfilePatch);

export const MOODS: Record<AlTheme, LightProfile> = {
  al_aschefeld: mood(SCENE + '/al_aschefeld', SCENE, {}),
  al_lavastrom: mood(SCENE + '/al_lavastrom', SCENE, {
    key: { color: 0xf2d6bc, intensity: 3.3 } as LightProfile['key'],
    ambient: { sky: 0x9294a6, ground: 0x685a5a, intensity: 1.85 },
    rim: { color: 0xc48868, intensity: 0.9, ...RIM },
    fog: { color: 0x261818, density: 0.013 },
    background: 0x12080a,
    bloom: { threshold: 1.05, knee: 0.5, intensity: 0.9 },
    ink: { ...INK, color: 0x14101a },
  }),
  al_glutwerke: mood(SCENE + '/al_glutwerke', SCENE, {
    key: { color: 0xf6d8b4, intensity: 3.4 } as LightProfile['key'],
    ambient: { sky: 0x948e9a, ground: 0x685a56, intensity: 1.9 },
    rim: { color: 0xc89070, intensity: 0.9, ...RIM },
    fog: { color: 0x1c1311, density: 0.013 },
    background: 0x0b0607,
    grading: { exposure: 1.32, lift: [0.018, 0.013, 0.018], gamma: [1, 1, 1], gain: [1.03, 0.99, 0.94], tint: 0xffffff, saturation: 0.86, contrast: 1.01 },
    bloom: { threshold: 1.0, knee: 0.5, intensity: 0.9 },
    vignette: { intensity: 0.4, color: 0x070303 },
    ink: { ...INK, color: 0x161014 },
  }),
  al_kettenschmiede: mood(SCENE + '/al_kettenschmiede', SCENE, {
    key: { color: 0xf5d8b4, intensity: 3.4 } as LightProfile['key'],
    ambient: { sky: 0x92909c, ground: 0x645a54, intensity: 1.9 },
    rim: { color: 0xbe9878, intensity: 0.85, ...RIM },
    fog: { color: 0x191312, density: 0.013 },
    background: 0x090607,
    grading: { exposure: 1.32, lift: [0.017, 0.013, 0.02], gamma: [1, 1, 1], gain: [1.03, 0.99, 0.93], tint: 0xffffff, saturation: 0.84, contrast: 1.01 },
    bloom: { threshold: 1.0, knee: 0.5, intensity: 0.9 },
    vignette: { intensity: 0.4, color: 0x060304 },
    ink: { ...INK, color: 0x151116 },
  }),
  al_scheiterfeste: mood(SCENE + '/al_scheiterfeste', SCENE, {
    key: { color: 0xf7dcbc, intensity: 3.5 } as LightProfile['key'],
    ambient: { sky: 0x9496a6, ground: 0x645c5e, intensity: 1.85 },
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
  deriveLightProfile(from + ':' + name, from, { key: { ...base.key, intensity: base.key.intensity * key }, ambient: amb, rim: { ...base.rim, color: 0xd8805c, intensity: base.rim.intensity * rim }, ...extra } as LightProfilePatch);
};
phase(YARD, MOODS.al_scheiterfeste, 'channels_closed', 1, MOODS.al_scheiterfeste.ambient, 1);
phase(YARD, MOODS.al_scheiterfeste, 'channels_open', 0.82, { sky: 0x80748a, ground: 0x685048, intensity: 1.55 }, 1.35);
phase(YARD, MOODS.al_scheiterfeste, 'channels_all', 0.62, { sky: 0x7a6a80, ground: 0x74504a, intensity: 1.55 }, 1.6);
phase(YARD, MOODS.al_scheiterfeste, 'pyre_ablaze', 0.5, { sky: 0x80687a, ground: 0x805048, intensity: 1.6 }, 1.8, { vignette: { intensity: 0.76, color: 0x120302 } });
phase(FIELD, MOODS.al_aschefeld, 'al_halde_ruhig', 1, MOODS.al_aschefeld.ambient, 1);
phase(FIELD, MOODS.al_aschefeld, 'al_halde_aufgewuehlt', 0.72, { sky: 0x82768a, ground: 0x6a524c, intensity: 1.6 }, 1.5);
phase(NAVE, MOODS.al_kettenschmiede, 'al_kapelle_litanei', 1, MOODS.al_kettenschmiede.ambient, 1);
phase(NAVE, MOODS.al_kettenschmiede, 'al_kapelle_oelung', 0.75, { sky: 0x7c6c80, ground: 0x6c5248, intensity: 1.65 }, 1.5);

for (const [key, b] of [[SCENE, BASE], ...Object.entries(MOODS).map(([k, v]) => [SCENE + '/' + k, v])] as [string, LightProfile][]) {
  for (const change of ['eclipse', 'eclipse_on', 'seal_break']) deriveLightProfile(key + ':' + change, key, {
    key: { ...b.key, intensity: b.key.intensity * 0.5, color: 0xffb890 },
    ambient: { ...b.ambient, intensity: b.ambient.intensity * 0.7 },
    rim: { ...b.rim, color: 0xb0565c, intensity: b.rim.intensity * 1.2 },
    vignette: { intensity: 0.8, color: 0x0a0003 },
  });
  // the seal holds again: for a while the smoke lets daylight through
  deriveLightProfile(key + ':seal_restore', key, {
    key: { ...b.key, intensity: b.key.intensity * 1.2, color: 0xfff0dc },
    ambient: { ...b.ambient, intensity: b.ambient.intensity * 1.15 },
    vignette: { intensity: 0.42, color: 0x0a0507 },
  });
}
