/** RegionLook per theme: light, plate, bank, what stands on the wall mass, contact shadows, haze. */
import type { RoomLayout } from '../../../../sim/api';
import type { GroundInfo, RegionLook } from '../../ink/inkEnvironment';
import type { Species } from '../../ink/planting';
import { groundStyle } from './floors';
import { MOODS } from './moods';
import { alTheme, isHall } from './palette';
import type { AlTheme } from './palette';

const NONE = { radius: 0, height: 0, shadowWidth: 0, roots: 0 };
const EMBER = (radius: number, strength: number) => ({ ch: 'b' as const, radius, strength });
/** First match wins. */
export const GROUND_INFO: readonly GroundInfo[] = [
  [/_far|crane|winch_chain|bell|rails|ash_grass|pit_/, NONE],
  [/pyre/, { ...NONE, radius: 1.5, glow: EMBER(4.6, 0.75) }],
  [/furnace/, { radius: 1.7, height: 3.4, shadowWidth: 1.4, roots: 0, glow: EMBER(4.6, 0.7) }],
  [/brazier/, { radius: 0.45, height: 1.1, shadowWidth: 0.4, roots: 0, glow: EMBER(3.4, 0.62) }],
  [/campfire|ember_nest/, { ...NONE, radius: 0.5, glow: EMBER(2.4, 0.6) }],
  [/lava_crust|vent/, { ...NONE, radius: 0.5, glow: EMBER(1.9, 0.5) }],
  [/slag_heap/, { radius: 0.95, height: 1, shadowWidth: 0.7, roots: 0, glow: EMBER(1.6, 0.4) }],
  [/fort_wall|hall_wall|fresco_wall|basalt_wall/, { radius: 1.1, height: 2.7, shadowWidth: 1.25, roots: 0 }],
  [/_block/, { radius: 0.55, height: 0.9, shadowWidth: 0.5, roots: 0 }],
  [/_curb/, { radius: 0.8, height: 0, shadowWidth: 0, roots: 0 }],
  [/gate_house/, { radius: 2.4, height: 3.6, shadowWidth: 2.4, roots: 0 }],
  [/hall_pillar/, { radius: 0.8, height: 3.8, shadowWidth: 0.65, roots: 0 }],
  [/spire/, { radius: 0.9, height: 4.4, shadowWidth: 0.35, roots: 0 }],
  [/column_broken/, { radius: 0.9, height: 1, shadowWidth: 0.8, roots: 0 }],
  [/column/, { radius: 0.95, height: 3.2, shadowWidth: 0.8, roots: 0 }],
  [/charred_tree/, { radius: 0.5, height: 3.8, shadowWidth: 0.7, roots: 4 }],
  [/chain_mold/, { radius: 4.1, height: 3.2, shadowWidth: 3.8, roots: 0 }],
  [/siege_wreck/, { radius: 1.9, height: 1.7, shadowWidth: 1.6, roots: 0 }],
  [/banner/, { radius: 0.3, height: 3, shadowWidth: 0.55, roots: 0 }],
  [/hollow_rank/, { radius: 1.35, height: 1.6, shadowWidth: 1.2, roots: 0 }],
  [/link_buried/, { radius: 1.4, height: 1.3, shadowWidth: 1.2, roots: 0 }],
  [/tally|lectern|sword_row|tub|anvil/, { radius: 0.65, height: 1.2, shadowWidth: 0.6, roots: 0 }],
  [/hilt/, { radius: 0.2, height: 0.6, shadowWidth: 0.14, roots: 0 }],
  [/dune|drift/, { ...NONE, radius: 0.5 }],
  [/./, { radius: 0.45, height: 0.6, shadowWidth: 0.45, roots: 0 }],
];

const FIELD_SPECIES: Species[] = [
  { id: 'al_obsidian_spire', from: 0.7, to: 1.01, spacing: 4.2, density: 0.24, scale: [0.75, 1.2], tint: 0.95, tall: true, sink: 0.3, clear: 0.9, veil: 4.5 },
  { id: 'al_charred_tree', from: 0.64, to: 0.98, spacing: 5.5, density: 0.16, scale: [0.85, 1.15], tint: 0.95, tall: true, sink: 0.15, veil: 4.5 },
  { id: 'al_cliff', from: 0.5, to: 0.72, spacing: 1.75, density: 0.85, scale: [0.85, 1.35], tint: 1, low: true, sink: 0.35, faces: true, squash: 0.5 },
  { id: 'al_hollow_far', from: 0.9, to: 1.01, spacing: 3.6, density: 0.2, scale: [0.95, 1.05], tint: 0.8, tall: true, sink: 0.05, faces: true, veil: 2.5 },
  { id: 'al_graves_far', from: 0.74, to: 1.01, spacing: 2.2, density: 0.36, scale: [0.9, 1.3], tint: 0.8, low: true, sink: 0.05, faces: true, squash: 0.8 },
  { id: 'al_stones', from: 0.38, to: 0.7, spacing: 1.1, density: 0.6, scale: [0.8, 1.5], tint: 1, low: true, detail: true },
  { id: 'al_ash_grass', from: 0.3, to: 0.8, spacing: 0.9, density: 0.5, scale: [0.8, 1.4], tint: 1, low: true, detail: true },
];
const GORGE_SPECIES: Species[] = [
  { id: 'al_basalt_column', from: 0.86, to: 1.01, spacing: 2.2, density: 0.55, scale: [0.95, 1.6], tint: 0.8, tall: true, sink: 0.4, clear: 0.9, veil: 4.5 },
  { id: 'al_obsidian_spire', from: 0.8, to: 1.01, spacing: 6, density: 0.1, scale: [0.9, 1.3], tint: 0.9, tall: true, sink: 0.3, clear: 0.9, veil: 5 },
  { id: 'al_basalt_column_broken', from: 0.6, to: 1.01, spacing: 2.2, density: 0.32, scale: [0.8, 1.3], tint: 0.9, low: true, sink: 0.3, squash: 0.5 },
  { id: 'al_lava_crust', from: 0.72, to: 0.96, spacing: 3.6, density: 0.14, scale: [0.8, 1.2], tint: 1, low: true, sink: -0.02 },
  { id: 'al_stones', from: 0.38, to: 0.8, spacing: 1.0, density: 0.6, scale: [0.8, 1.6], tint: 0.9, low: true, detail: true },
];

interface ThemeLook {
  bank: RegionLook['bank'];
  species: readonly Species[];
  growth: RegionLook['growth'];
  pools: RegionLook['pools'];
  atmosphere: RegionLook['atmosphere'];
}
const air = (mist: number, mistColor: number, motes: number, shafts: number): RegionLook['atmosphere'] => ({ mist, mistColor, shafts, shaftStrength: 0.13, motes, moteColor: 0xff8a4c, blink: 0.35, leaves: 0, leafColor: 0x5a5350 });
const FLAT = { top: 0x57504d, topDark: 0x3a3332, rock: 0x57504d, rockDark: 0x3a3332, soft: false, flat: true };
/** `growth` is the ash that settled on stone: the higher the amount, the less of it lies there (ink/glsl.ts). */
const LOOKS: Record<AlTheme, ThemeLook> = {
  al_aschefeld: { bank: { top: 0x635b59, topDark: 0x443d3f, rock: 0x504a4f, rockDark: 0x3a353b, soft: false, rise: 0.5 }, species: FIELD_SPECIES, growth: { color: 0x6f6765, amount: 1.2 }, pools: { radius: 7, strength: 0.78, per100: 1.5, small: 0.62, onPath: 0.7 }, atmosphere: air(0.55, 0x9c8a84, 50, 2) },
  al_lavastrom: { bank: { top: 0x524c53, topDark: 0x3a353c, rock: 0x4a454c, rockDark: 0x353038, soft: false, rise: 0.5 }, species: GORGE_SPECIES, growth: { color: 0x7a7274, amount: 1.22 }, pools: { radius: 6.4, strength: 0.72, per100: 1.3, small: 0.55, onPath: 0.5 }, atmosphere: air(0.45, 0x8e6c64, 80, 2) },
  al_glutwerke: { bank: FLAT, species: [], growth: { color: 0x4c4442, amount: 1.4 }, pools: { radius: 5.6, strength: 0.7, per100: 1.1, small: 0.6, onPath: 0.5 }, atmosphere: air(0.32, 0x80625a, 70, 5) },
  al_kettenschmiede: { bank: FLAT, species: [], growth: { color: 0x7d6d58, amount: 1.36 }, pools: { radius: 5.8, strength: 0.72, per100: 1.1, small: 0.6, onPath: 0.4 }, atmosphere: air(0.32, 0x7a685a, 60, 5) },
  al_scheiterfeste: { bank: FLAT, species: [], growth: { color: 0x8a817b, amount: 1.24 }, pools: { radius: 7, strength: 0.76, per100: 1.4, small: 0.6, onPath: 0.4 }, atmosphere: air(0.5, 0x94786e, 70, 3) },
};

/** Pieces that step aside for the view (ink/glsl.ts, INK_CUT). Walls are only built where they hide nobody. */
export const TALL = /al_(obsidian_spire|basalt_column$|charred_tree|forge_furnace|chain_mold|war_banner|hall_pillar|hollow_far)/;
const LOW: readonly [RegExp, string | null][] = [
  [/basalt_column$|hall_pillar/, 'al_basalt_column_broken'],
  [/obsidian_spire|charred_tree|siege_wreck/, 'al_stones'],
  [/war_banner/, 'al_sword_row'],
  [/hollow_far/, 'al_graves_far'],
];

/** Dressing steps back behind the fight: a shade darker than the ground it stands on. */
const quiet = (id: string): number => (/_curb|_block/.test(id) ? 0.8 : /_wall/.test(id) ? 0.88 : /broken|stones|cliff|graves|hilt|sword_row|tally|dune|rails|chain_link|chain_pile|hollow/.test(id) ? 0.78 : 1);

export function aschelandeLook(l: RoomLayout): RegionLook {
  const theme = alTheme(l.theme);
  const t = LOOKS[theme];
  const boss = l.roomType === 'boss';
  return {
    profile: MOODS[theme],
    ground: groundStyle(l, theme),
    bank: t.bank,
    species: t.species,
    groundInfo: GROUND_INFO,
    groundShade: 0.84,
    growth: t.growth,
    pools: boss ? { ...t.pools, radius: 11, per100: 0.7 } : t.pools,
    atmosphere: t.atmosphere,
    tall: TALL,
    propTint: quiet,
    remap: isHall(theme) ? (id) => (id === 'al_basalt_column' ? 'al_hall_pillar' : id) : undefined,
    lowStandIn: (id) => {
      for (const [re, low] of LOW) if (re.test(id)) return low;
      return id;
    },
  };
}
