/** RegionLook per theme: light, plate, bank, contact shadows, haze. */
import type { RoomLayout } from '../../../../sim/api';
import type { GroundInfo, RegionLook } from '../../ink/inkEnvironment';
import { groundStyle } from './floors';
import { MOODS } from './moods';
import { abTheme } from './palette';
import type { AbTheme } from './palette';

const NONE = { radius: 0, height: 0, shadowWidth: 0, roots: 0 };
const VIOLET = (radius: number, strength: number) => ({ ch: 'a' as const, radius, strength });
const GOLD = (radius: number, strength: number) => ({ ch: 'b' as const, radius, strength });
/** First match wins. */
export const GROUND_INFO: readonly GroundInfo[] = [
  [/_far|_rim|_hang/, NONE],
  [/void_lantern/, { radius: 0.4, height: 1.2, shadowWidth: 0.35, roots: 0, glow: VIOLET(2.6, 0.2) }],
  [/rift_tear/, { radius: 0.3, height: 0, shadowWidth: 0, roots: 0, glow: VIOLET(3.4, 0.46) }],
  [/crystal_cluster/, { radius: 0.75, height: 1.0, shadowWidth: 0.7, roots: 0, glow: VIOLET(2.0, 0.34) }],
  [/song_pipes/, { radius: 0.8, height: 2.6, shadowWidth: 0.8, roots: 0, glow: GOLD(2.4, 0.4) }],
  [/gravity_pylon/, { radius: 0.6, height: 1.8, shadowWidth: 0.6, roots: 0, glow: VIOLET(2.2, 0.28) }],
  [/echo_bell/, { radius: 0.8, height: 1.8, shadowWidth: 1.0, roots: 0, glow: VIOLET(2.2, 0.3) }],
  [/bundring/, { radius: 0.6, height: 0.15, shadowWidth: 0.4, roots: 0 }],
  [/mirror_wall|crystal_wall/, { radius: 1.1, height: 3.2, shadowWidth: 1.25, roots: 0 }],
  [/_curb/, { radius: 0.7, height: 0, shadowWidth: 0, roots: 0 }],
  [/crystal_spire/, { radius: 0.95, height: 4.0, shadowWidth: 0.75, roots: 0 }],
  [/link_giant/, { radius: 1.3, height: 3.4, shadowWidth: 0.7, roots: 0 }],
  [/arch_floating/, { radius: 1.6, height: 4.0, shadowWidth: 2.0, roots: 0 }],
  [/wall_tilted/, { radius: 1.5, height: 3.0, shadowWidth: 1.5, roots: 0 }],
  [/mirror_slab/, { radius: 1.1, height: 2.7, shadowWidth: 1.15, roots: 0, glow: VIOLET(1.4, 0.15) }],
  [/statue_inverted/, { radius: 0.9, height: 2.8, shadowWidth: 0.8, roots: 0 }],
  [/anchor_ring/, { radius: 1.4, height: 0.5, shadowWidth: 1.3, roots: 0 }],
  [/floating_rock/, { radius: 0.95, height: 1.0, shadowWidth: 0.8, roots: 0 }],
  [/debris_drift/, { radius: 0.9, height: 0, shadowWidth: 0.9, roots: 0 }],
  [/stair_fragment/, { radius: 1.2, height: 0.8, shadowWidth: 1.0, roots: 0 }],
  [/pulpit_rail/, { radius: 1.15, height: 0.8, shadowWidth: 1.1, roots: 0 }],
  [/mirror_broken/, { radius: 0.9, height: 0.7, shadowWidth: 0.9, roots: 0 }],
  [/./, { radius: 0.45, height: 0.6, shadowWidth: 0.45, roots: 0 }],
];

interface ThemeLook {
  bank: RegionLook['bank'];
  pools: RegionLook['pools'];
  atmosphere: RegionLook['atmosphere'];
  shade: number;
}
const air = (mist: number, mistColor: number, shafts: number): RegionLook['atmosphere'] => ({ mist, mistColor, shafts, shaftStrength: 0.1, motes: 0, moteColor: 0xe6bb6c, blink: 0.3, leaves: 0, leafColor: 0x8d82a6 });
const flat = (top: number, topDark: number): RegionLook['bank'] => ({ top, topDark, rock: top, rockDark: topDark, soft: false, flat: true });
const LOOKS: Record<AbTheme, ThemeLook> = {
  ab_rand: { bank: flat(0x4a4060, 0x251e33), pools: { radius: 7.4, strength: 0.8, per100: 1.7, small: 0.66, onPath: 0.4 }, atmosphere: air(0.16, 0x7a6aa8, 0), shade: 0.68 },
  ab_schwebende_ruinen: { bank: flat(0x5a5169, 0x2b2438), pools: { radius: 7, strength: 0.8, per100: 1.6, small: 0.66, onPath: 0.5 }, atmosphere: air(0.14, 0x9a84a8, 0), shade: 0.68 },
  ab_kettengrube: { bank: flat(0x4b4555, 0x25212c), pools: { radius: 6.6, strength: 0.8, per100: 1.5, small: 0.64, onPath: 0.5 }, atmosphere: air(0.16, 0x9a7a70, 0), shade: 0.7 },
  ab_spiegelhalle: { bank: flat(0x4a4458, 0x2a2634), pools: { radius: 6.8, strength: 0.84, per100: 2.0, small: 0.66, onPath: 0.4 }, atmosphere: air(0.18, 0x7a6cc0, 3), shade: 0.72 },
  ab_kanzel: { bank: flat(0x5a5169, 0x2b2438), pools: { radius: 7.4, strength: 0.8, per100: 1.5, small: 0.68, onPath: 0.5 }, atmosphere: air(0.14, 0xb89a70, 0), shade: 0.66 },
};

/** Pieces that step aside for the view (ink/glsl.ts, INK_CUT). */
export const TALL = /ab_(crystal_spire|chain_link_giant|ruin_arch_floating|ruin_wall_tilted|statue_inverted|song_pipes|mirror_wall|crystal_wall|\w+_far)/;
const LOW: readonly [RegExp, string | null][] = [
  [/spire|mirror_wall|crystal_wall|_far|pipes/, 'ab_crystal_curb'],
  [/link_giant/, 'ab_chain_curb'],
  [/arch|wall_tilted|statue/, 'ab_stone_curb'],
];

export function abgrundLook(l: RoomLayout, openAir: boolean, src: RoomLayout = l): RegionLook {
  const theme = abTheme(l.theme);
  const t = LOOKS[theme];
  const boss = l.roomType === 'boss' || l.roomType === 'miniboss';
  return {
    profile: MOODS[theme],
    ground: { ...groundStyle(l, theme, src), island: openAir },
    bank: t.bank,
    species: [],
    groundInfo: GROUND_INFO,
    groundShade: t.shade,
    sight: 0.25,
    growth: { color: 0x6a5f86, amount: 2 },
    pools: boss ? { ...t.pools, radius: 10.5, per100: 0.9 } : t.pools,
    atmosphere: t.atmosphere,
    tall: TALL,
    lowStandIn: (id) => {
      for (const [re, low] of LOW) if (re.test(id)) return low;
      return id;
    },
  };
}
