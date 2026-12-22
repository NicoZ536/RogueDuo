/**
 * Light of the realm of darkness. The sun never moves (LOOK.md): what lies over Auren is its pale corona, warm and
 * thin, over bone and ash; the shade is slate, never violet. The second light (`rim`) also grazes the floor, so it is
 * kept pale: crimson belongs to the edges of the figures (`charRim`) and to warnings. One profile per theme, one per
 * state of the arenas.
 */
import { deriveLightProfile } from '../../../lighting/profile';
import type { LightProfile, LightProfilePatch } from '../../../lighting/profile';
import type { FiArena, FiTheme } from './palette';

const SCENE = 'finsternis';
const SUN = { azimuth: -112, elevation: 50 };
const RIM = { azimuth: 58, elevation: 28 };
const INK = { color: 0x19171d, corona: 0xffdc9c, coronaStrength: 1.35, hatch: 0.64, hatchPeriod: 3.2, stipple: 0.55, outline: 0.95, crease: 0.42, glowA: 0x8a56dc, glowB: 0xf0bc72 };
const grade = (exposure: number, saturation = 0.86, contrast = 1.03): LightProfile['grading'] => ({ exposure, lift: [0.009, 0.009, 0.011], gamma: [1, 1, 1], gain: [1.02, 1.0, 0.97], tint: 0xffffff, saturation, contrast });

const BASE: LightProfile = deriveLightProfile(SCENE, null, {
  key: { color: 0xffe9c4, intensity: 3.5, ...SUN },
  ambient: { sky: 0x9a9892, ground: 0x6a665f, intensity: 1.85 },
  rim: { color: 0xb3aa98, intensity: 0.34, ...RIM },
  charRim: { color: 0xe6a89c, strength: 0.6 },
  fog: { color: 0x2b2a2f, density: 0.011 },
  background: 0x232227,
  shadowStrength: 1,
  grading: grade(1.28),
  bloom: { threshold: 1.1, knee: 0.4, intensity: 0.8 },
  vignette: { intensity: 0.42, color: 0x0b0a0d },
  ink: INK,
});
const mood = (name: string, from: string, patch: LightProfilePatch): LightProfile => deriveLightProfile(name, from, { ...patch, key: { color: 0xffe9c4, intensity: 3.5, ...SUN, ...patch.key } } as LightProfilePatch);

const THEMES: Record<FiTheme, LightProfile> = {
  gassen: BASE,
  // candles on old wood: the warmest rooms
  richthof: mood(SCENE + '/fi_richthof', SCENE, {
    key: { color: 0xffe4b4, intensity: 3.5 } as LightProfile['key'],
    ambient: { sky: 0x9c968c, ground: 0x6e665b, intensity: 1.8 },
    fog: { color: 0x2b2826, density: 0.011 },
    background: 0x232020,
  }),
  // open field under ash: pale, almost without colour
  knochenfeld: mood(SCENE + '/fi_knochenfeld', SCENE, {
    key: { color: 0xf8ecd6, intensity: 3.4 } as LightProfile['key'],
    ambient: { sky: 0x9b9a96, ground: 0x6c6963, intensity: 1.9 },
    fog: { color: 0x37353a, density: 0.014 },
    background: 0x2b2a2e,
    grading: grade(1.22, 0.8),
  }),
  sonnenhof: mood(SCENE + '/fi_sonnenhof', SCENE, {
    key: { color: 0xffe3ac, intensity: 3.6 } as LightProfile['key'],
    ambient: { sky: 0x959590, ground: 0x69665f, intensity: 1.85 },
    fog: { color: 0x28272d, density: 0.01 },
    background: 0x212026,
    grading: grade(1.28, 0.88),
  }),
  schwelle: mood(SCENE + '/fi_schwelle', SCENE, {
    key: { color: 0xffdca0, intensity: 3.3 } as LightProfile['key'],
    ambient: { sky: 0x96928c, ground: 0x746a5e, intensity: 1.8 },
    rim: { color: 0xd8b074, intensity: 0.4, ...RIM },
    fog: { color: 0x1a181c, density: 0.009 },
    background: 0x161419,
    grading: grade(1.3, 0.88),
    bloom: { threshold: 1.0, knee: 0.5, intensity: 1.0 },
    vignette: { intensity: 0.5, color: 0x080609 },
  }),
};

const dim = (p: LightProfile, key: number, amb: number, more: LightProfilePatch = {}): LightProfilePatch => ({ key: { ...p.key, intensity: p.key.intensity * key }, ambient: { ...p.ambient, intensity: p.ambient.intensity * amb }, ...more });
export const RICHTER = mood(SCENE + '/arena_seelenrichter', SCENE + '/fi_richthof', {});
export const KOLOSS = mood(SCENE + '/arena_knochenkoloss', SCENE + '/fi_knochenfeld', {});
export const NHAROS = mood(SCENE + '/arena_nharos', SCENE + '/fi_sonnenhof', { fog: { color: 0x1f1e23, density: 0.009 } });

// ── arena states ('<scene>:<change>' is blended by the renderer) ───────────────────────────────────────────
// A phase speaks through what opens, burns and tears in the arena (arena.ts); the light only leans that way. The floor
// stays the lightest area in every one of them.
const state = (change: string, from: string, patch: LightProfilePatch): void => void deriveLightProfile(SCENE + ':' + change, from, patch);
state('session', SCENE + '/arena_seelenrichter', {});
state('verdict', SCENE + '/arena_seelenrichter', dim(RICHTER, 0.84, 0.96, { rim: { color: 0xc88a70, intensity: 0.5, ...RIM }, vignette: { intensity: 0.56, color: 0x14060a } }));
state('rising', SCENE + '/arena_knochenkoloss', {});
state('split', SCENE + '/arena_knochenkoloss', dim(KOLOSS, 0.94, 0.97));
state('court', SCENE + '/arena_nharos', {});
state('faces', SCENE + '/arena_nharos', dim(NHAROS, 0.86, 1, { ambient: { sky: 0x928ea0, ground: 0x68626c, intensity: 1.85 } }));
state('chains', SCENE + '/arena_nharos', dim(NHAROS, 0.86, 0.98, { rim: { color: 0xc88474, intensity: 0.5, ...RIM }, vignette: { intensity: 0.54, color: 0x16060a } }));
// 'split' is shared by two arenas; the kit picks the one that belongs to the court of Nharos (theme first, then scene)
export const NHAROS_SPLIT = mood(SCENE + '/fi_sonnenhof:split', SCENE + '/arena_nharos', dim(NHAROS, 0.66, 0.95, { ambient: { sky: 0x8a8c98, ground: 0x625f68, intensity: 1.8 }, vignette: { intensity: 0.58, color: 0x08070b }, rim: { color: 0xb88880, intensity: 0.44, ...RIM } }));
state('corona', SCENE + '/fi_schwelle', {});

for (const [key, p] of [[SCENE, BASE], ...(['richthof', 'knochenfeld', 'sonnenhof', 'schwelle'] as const).map((k) => [SCENE + '/fi_' + k, THEMES[k]] as const), [SCENE + '/arena_seelenrichter', RICHTER], [SCENE + '/arena_knochenkoloss', KOLOSS], [SCENE + '/arena_nharos', NHAROS]] as const) {
  deriveLightProfile(key + ':eclipse', key, {
    key: { ...p.key, intensity: p.key.intensity * 0.62, color: 0xffcf98 },
    ambient: { ...p.ambient, intensity: p.ambient.intensity * 0.9 },
    rim: { ...p.rim, color: 0xc88474, intensity: 0.5 },
    vignette: { intensity: 0.62, color: 0x0e0406 },
  });
}

export function profileOf(theme: FiTheme, arena: FiArena): LightProfile {
  return arena === 'richter' ? RICHTER : arena === 'koloss' ? KOLOSS : arena === 'nharos' ? NHAROS : THEMES[theme];
}
