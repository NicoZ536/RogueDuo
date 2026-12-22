/**
 * Light of the realm of darkness. The sun never moves (LOOK.md): what lies over Auren is its pale corona, warm and
 * thin, against violet shade; crimson only runs along the edges. One profile per theme, one per state of the arenas.
 */
import { deriveLightProfile } from '../../../lighting/profile';
import type { LightProfile, LightProfilePatch } from '../../../lighting/profile';
import type { FiArena, FiTheme } from './palette';

const SCENE = 'finsternis';
const SUN = { azimuth: -112, elevation: 50 };
const INK = { color: 0x130c1e, corona: 0xffd08a, coronaStrength: 1.5, hatch: 0.66, hatchPeriod: 3.3, stipple: 0.6, outline: 0.96, crease: 0.45, glowA: 0x8a56dc, glowB: 0xffb04c };
const grade = (exposure: number, saturation: number, contrast: number, lift: [number, number, number] = [0.012, 0.004, 0.024], gain: [number, number, number] = [1.02, 0.99, 1.0]): LightProfile['grading'] => ({ exposure, lift, gamma: [1, 1, 1], gain, tint: 0xffffff, saturation, contrast });

const BASE: LightProfile = deriveLightProfile(SCENE, null, {
  key: { color: 0xffe8c2, intensity: 3.7, ...SUN },
  ambient: { sky: 0x8b8898, ground: 0x625c68, intensity: 1.7 },
  rim: { color: 0xb8404e, intensity: 1.15, azimuth: 58, elevation: 28 },
  charRim: { color: 0xe6c8c0, strength: 0.55 },
  fog: { color: 0x1a1226, density: 0.013 },
  background: 0x0c0814,
  shadowStrength: 1,
  grading: grade(1.04, 0.84, 1.08),
  bloom: { threshold: 1.0, knee: 0.5, intensity: 0.95 },
  vignette: { intensity: 0.6, color: 0x07030c },
  ink: INK,
});
const mood = (name: string, from: string, patch: LightProfilePatch): LightProfile => deriveLightProfile(name, from, { ...patch, key: { color: 0xffe8c2, intensity: 3.7, ...SUN, ...patch.key } } as LightProfilePatch);

const THEMES: Record<FiTheme, LightProfile> = {
  gassen: BASE,
  richthof: mood(SCENE + '/fi_richthof', SCENE, {
    key: { color: 0xffe2b0, intensity: 3.6 } as LightProfile['key'],
    ambient: { sky: 0x8c8696, ground: 0x665d62, intensity: 1.65 },
    fog: { color: 0x1c1222, density: 0.013 },
    background: 0x0c0711,
    vignette: { intensity: 0.64, color: 0x07030a },
  }),
  knochenfeld: mood(SCENE + '/fi_knochenfeld', SCENE, {
    key: { color: 0xf6e6cc, intensity: 3.5 } as LightProfile['key'],
    ambient: { sky: 0x8f8c98, ground: 0x68636a, intensity: 1.75 },
    fog: { color: 0x221b2a, density: 0.018 },
    background: 0x120d18,
    grading: grade(0.98, 0.84, 1.1, [0.014, 0.008, 0.02]),
  }),
  sonnenhof: mood(SCENE + '/fi_sonnenhof', SCENE, {
    key: { color: 0xffe0a4, intensity: 3.8 } as LightProfile['key'],
    ambient: { sky: 0x868296, ground: 0x5e5866, intensity: 1.65 },
    fog: { color: 0x170f24, density: 0.012 },
    background: 0x0a0612,
    grading: grade(1.05, 0.84, 1.1),
  }),
  schwelle: mood(SCENE + '/fi_schwelle', SCENE, {
    key: { color: 0xffd896, intensity: 3.3 } as LightProfile['key'],
    ambient: { sky: 0x837f94, ground: 0x6a5f5e, intensity: 1.6 },
    rim: { color: 0xffa850, intensity: 1.3, azimuth: 58, elevation: 28 },
    fog: { color: 0x07040c, density: 0.01 },
    background: 0x040208,
    grading: grade(1.12, 0.86, 1.1, [0.006, 0.002, 0.014]),
    bloom: { threshold: 0.95, knee: 0.5, intensity: 1.15 },
    vignette: { intensity: 0.7, color: 0x020104 },
    ink: { ...INK, color: 0x0c0716 },
  }),
};

const dim = (p: LightProfile, key: number, amb: number, more: LightProfilePatch = {}): LightProfilePatch => ({ key: { ...p.key, intensity: p.key.intensity * key }, ambient: { ...p.ambient, intensity: p.ambient.intensity * amb }, ...more });
export const RICHTER = mood(SCENE + '/arena_seelenrichter', SCENE + '/fi_richthof', { key: { color: 0xffdca0, intensity: 3.7 } as LightProfile['key'] });
export const KOLOSS = mood(SCENE + '/arena_knochenkoloss', SCENE + '/fi_knochenfeld', { ambient: { sky: 0x918e9a, ground: 0x6a656c, intensity: 1.75 } });
export const NHAROS = mood(SCENE + '/arena_nharos', SCENE + '/fi_sonnenhof', { key: { color: 0xffdc9c, intensity: 3.7 } as LightProfile['key'], fog: { color: 0x140c20, density: 0.01 } });

// ── arena states ('<scene>:<change>' is blended by the renderer) ───────────────────────────────────────────
const state = (change: string, from: string, patch: LightProfilePatch): void => void deriveLightProfile(SCENE + ':' + change, from, patch);
state('session', SCENE + '/arena_seelenrichter', {});
state('verdict', SCENE + '/arena_seelenrichter', dim(RICHTER, 0.82, 0.92, { rim: { color: 0xd83a4c, intensity: 1.5, azimuth: 58, elevation: 28 }, vignette: { intensity: 0.74, color: 0x10020a } }));
state('rising', SCENE + '/arena_knochenkoloss', {});
state('split', SCENE + '/arena_knochenkoloss', dim(KOLOSS, 0.94, 0.95, { fog: { color: 0x261c2a, density: 0.014 } }));
state('court', SCENE + '/arena_nharos', {});
state('faces', SCENE + '/arena_nharos', dim(NHAROS, 0.86, 0.96, { ambient: { sky: 0x7c7094, ground: 0x50465e, intensity: 1.7 }, fog: { color: 0x1a0f2c, density: 0.013 } }));
state('chains', SCENE + '/arena_nharos', dim(NHAROS, 0.86, 0.92, { rim: { color: 0xe0304a, intensity: 1.7, azimuth: 58, elevation: 28 }, fog: { color: 0x200c18, density: 0.012 } }));
// 'split' is shared by two arenas; the kit picks the one that belongs to the court of Nharos (theme first, then scene)
export const NHAROS_SPLIT = mood(SCENE + '/fi_sonnenhof:split', SCENE + '/arena_nharos', dim(NHAROS, 0.6, 0.84, { fog: { color: 0x0c0714, density: 0.018 }, vignette: { intensity: 0.8, color: 0x030106 }, rim: { color: 0xe0304a, intensity: 1.5, azimuth: 58, elevation: 28 } }));
state('corona', SCENE + '/fi_schwelle', {});

for (const [key, p] of [[SCENE, BASE], ...(['richthof', 'knochenfeld', 'sonnenhof', 'schwelle'] as const).map((k) => [SCENE + '/fi_' + k, THEMES[k]] as const), [SCENE + '/arena_seelenrichter', RICHTER], [SCENE + '/arena_knochenkoloss', KOLOSS], [SCENE + '/arena_nharos', NHAROS]] as const) {
  deriveLightProfile(key + ':eclipse', key, {
    key: { ...p.key, intensity: p.key.intensity * 0.5, color: 0xffc484 },
    ambient: { ...p.ambient, intensity: p.ambient.intensity * 0.74 },
    rim: { ...p.rim, color: 0xd83a4c, intensity: p.rim.intensity * 1.3 },
    vignette: { intensity: 0.82, color: 0x0a0004 },
  });
}

export function profileOf(theme: FiTheme, arena: FiArena): LightProfile {
  return arena === 'richter' ? RICHTER : arena === 'koloss' ? KOLOSS : arena === 'nharos' ? NHAROS : THEMES[theme];
}
