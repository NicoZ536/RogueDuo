/**
 * Look of "Die Letzte Zuflucht": the broken inner ward of a keep under the eclipse. Pale-gold corona light on worn
 * bone-coloured paving, violet ink in the shade, and warm hearth pools at every workshop — the one place in the game
 * where the glow is mostly orange. Cyan is reserved for the gate and the memorial.
 */
import type { RoomLayout } from '../../../../sim/api';
import { deriveLightProfile } from '../../../lighting/profile';
import type { LightProfile } from '../../../lighting/profile';
import type { GroundStyle } from '../../inkGround';
import type { GroundInfo, RegionLook } from '../../ink/inkEnvironment';
import type { Species } from '../../ink/planting';

/** One sun for the whole world: north-west, 50° (docs/lookdev/A/LOOK.md). */
const SUN = { azimuth: -112, elevation: 50 };

export const REFUGE: LightProfile = deriveLightProfile('hub', null, {
  key: { color: 0xffe9c8, intensity: 4.4, ...SUN },
  ambient: { sky: 0x8884a8, ground: 0x54485a, intensity: 1.66 },
  rim: { color: 0x7f83b4, intensity: 0.85, azimuth: 58, elevation: 28 },
  charRim: { color: 0xffd58a, strength: 0.5 },
  fog: { color: 0x17122a, density: 0.013 },
  background: 0x0a0711,
  shadowStrength: 1,
  grading: { exposure: 1.2, lift: [0.014, 0.009, 0.018], gamma: [1, 1, 1], gain: [1.03, 1.0, 0.96], tint: 0xffffff, saturation: 0.92, contrast: 1.04 },
  bloom: { threshold: 1.05, knee: 0.5, intensity: 0.75 },
  vignette: { intensity: 0.55, color: 0x07050d },
  ink: { color: 0x160f24, corona: 0xffd58a, coronaStrength: 1.4, hatch: 0.68, hatchPeriod: 2.7, stipple: 0.65, outline: 0.94, crease: 0.45, glowA: 0x35c8b8, glowB: 0xff9440 },
});

const GROUND: GroundStyle = {
  earth: '#6f655f',
  earthDark: '#4f474d',
  earthLight: '#948876',
  moss: '#6f7551',
  mossDark: '#4a5245',
  stone: '#98908a',
  stoneLight: '#c0b6a4',
  stoneDark: '#756f74',
  root: '#5b4a3e',
  leaf: ['#a8894f', '#8a5a3c', '#7a6a44', '#b79c62'],
  waterBed: '#262c40',
  ink: '#1a1226',
  gold: '#d3a95c',
  baseLight: 0.39,
  tufts: 1.7,
  leaves: 0.7,
  pebbles: 0.9,
  puddles: 0.012,
  sigil: true,
  mossiness: 0.14,
  dapples: 1.8,
};

/** Walls of the ward: rock, fallen masonry and hardy green; the ramparts themselves are placed by dressing.ts. */
const SPECIES: readonly Species[] = [
  { id: 'fw_tree_dead', from: 0.74, to: 1.01, spacing: 6.5, density: 0.12, scale: [1.0, 1.4], tint: 0.8, tall: true, sink: 0.25, clear: 1.2 },
  { id: 'fw_rock', from: 0.5, to: 1.01, spacing: 2.1, density: 0.2, scale: [0.7, 1.25], tint: 0.92, low: true, sink: 0.12, squash: 0.68 },
  { id: 'hubk_rubble', from: 0.47, to: 0.9, spacing: 2.0, density: 0.34, scale: [0.8, 1.3], tint: 0.95, low: true, sink: 0.08, squash: 0.8 },
  { id: 'fw_bush', from: 0.52, to: 0.95, spacing: 1.9, density: 0.26, scale: [0.75, 1.15], tint: 0.88, low: true, sink: 0.05, detail: true, squash: 0.72 },
  { id: 'fw_bush', from: 0.72, to: 1.01, spacing: 2.3, density: 0.3, scale: [1.1, 1.6], tint: 0.74, low: true, sink: 0.1, squash: 0.72 },
  { id: 'fw_fern', from: 0.44, to: 0.8, spacing: 1.0, density: 0.5, scale: [0.8, 1.3], tint: 0.95, low: true, detail: true },
  { id: 'fw_grass', from: 0.38, to: 0.72, spacing: 0.55, density: 1.4, scale: [0.7, 1.2], tint: 1, low: true, detail: true },
];

const none = { height: 0, shadowWidth: 0, roots: 0 } as const;
export const HUB_GROUND_INFO: readonly GroundInfo[] = [
  // invisible helpers placed by dressing.ts: contact, light and warmth of the buildings
  [/hubk_hearth/, { radius: 0.2, ...none, glow: { ch: 'b', radius: 4.4, strength: 0.95 } }],
  [/hubk_warm/, { radius: 0.2, ...none, glow: { ch: 'b', radius: 2.6, strength: 0.7 } }],
  [/hubk_cool/, { radius: 0.2, ...none, glow: { ch: 'a', radius: 4.6, strength: 0.9 } }],
  [/hubk_lit/, { radius: 0.2, ...none, pool: { radius: 4.3, strength: 1 } }],
  [/hubk_base/, { radius: 1.7, ...none }],
  [/hubk_hovel/, { radius: 1.3, height: 2.0, shadowWidth: 1.4, roots: 0, glow: { ch: 'b', radius: 2.6, strength: 0.55 } }],
  [/hubk_tower/, { radius: 1.4, height: 4.6, shadowWidth: 1.5, roots: 0 }],
  [/hubk_rampart/, { radius: 1.2, height: 2.3, shadowWidth: 1.4, roots: 0 }],
  [/hubk_/, { radius: 0.5, height: 0.6, shadowWidth: 0.45, roots: 0 }],
  [/tree_dead/, { radius: 0.55, height: 3.2, shadowWidth: 0.6, roots: 5 }],
  [/pillar_broken/, { radius: 0.6, height: 1.3, shadowWidth: 0.5, roots: 0 }],
  [/pillar/, { radius: 0.55, height: 3.6, shadowWidth: 0.5, roots: 0 }],
  [/statue/, { radius: 0.65, height: 2.6, shadowWidth: 0.55, roots: 0, pool: { radius: 2.4, strength: 0.45 } }],
  [/wall/, { radius: 1.1, height: 1.5, shadowWidth: 1.2, roots: 0 }],
  [/tent/, { radius: 1.25, height: 1.3, shadowWidth: 0.9, roots: 0, glow: { ch: 'b', radius: 2.2, strength: 0.5 } }],
  [/lantern/, { radius: 0.25, height: 0, shadowWidth: 0, roots: 0, glow: { ch: 'b', radius: 3.4, strength: 0.75 } }],
  [/campfire/, { radius: 0.5, height: 0, shadowWidth: 0, roots: 0, glow: { ch: 'b', radius: 5.4, strength: 1 } }],
  [/glowshroom|glowflower/, { radius: 0.2, height: 0, shadowWidth: 0, roots: 0, glow: { ch: 'a', radius: 1.7, strength: 0.7 } }],
  [/banner/, { radius: 0.3, height: 2.4, shadowWidth: 0.35, roots: 0 }],
  [/stump/, { radius: 0.55, height: 0, shadowWidth: 0, roots: 5 }],
  [/rock/, { radius: 0.5, height: 0.5, shadowWidth: 0.5, roots: 0 }],
  [/./, { radius: 0.42, height: 0.3, shadowWidth: 0.35, roots: 0 }],
];

/** The refuge gets tidier as it grows: less rubble and weed, laid paving instead of patched stones. */
export function refugeLook(layout: RoomLayout): RegionLook {
  const stage = /bastion/.test(layout.theme) ? 2 : /hof/.test(layout.theme) ? 1 : 0;
  return {
    profile: REFUGE,
    ground: { ...GROUND, mossiness: [0.24, 0.13, 0.05][stage] as number, tufts: [2.2, 1.5, 0.9][stage] as number, pebbles: [1.2, 0.8, 0.4][stage] as number, paving: stage === 2 ? 'ashlar' : 'crazy' },
    bank: { top: 0x645c56, topDark: 0x47404a, rock: 0x70675f, rockDark: 0x4a434a, soft: true },
    species: SPECIES,
    groundInfo: HUB_GROUND_INFO,
    // the ink shader reads the amount inversely above 1: every tenth takes a little more moss away
    growth: { color: 0x66684c, amount: [1.1, 1.18, 1.26][stage] as number },
    pools: { radius: 7, strength: 0.8, per100: 1.0, small: 0.7, onPath: 0.6 },
    atmosphere: { mist: 0.5, mistColor: 0xb5a8c4, shafts: 4, shaftStrength: 0.15, motes: 120, moteColor: 0xffb05e, blink: 0.35, leaves: 22, leafColor: 0x8f8078 },
    tall: /tree|pillar(?!_broken)|statue|banner|rampart|tower|hovel/,
    lowStandIn: (v) => (/tree/.test(v) ? 'fw_bush' : /rampart|tower/.test(v) ? 'hubk_rubble' : v),
  };
}
