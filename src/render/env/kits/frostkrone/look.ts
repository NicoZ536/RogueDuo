/** RegionLook per theme: light, plate, bank, contact shadows, haze. */
import type { RoomLayout } from '../../../../sim/api';
import type { GroundInfo, RegionLook } from '../../ink/inkEnvironment';
import { groundStyle } from './floors';
import { MOODS } from './moods';
import { fkTheme, isInside } from './palette';
import type { FkTheme } from './palette';

const NONE = { radius: 0, height: 0, shadowWidth: 0, roots: 0 };
const COLD = (radius: number, strength: number) => ({ ch: 'a' as const, radius, strength });
const WARM = (radius: number, strength: number) => ({ ch: 'b' as const, radius, strength });
/** First match wins. */
export const GROUND_INFO: readonly GroundInfo[] = [
  [/_far|dome_rib|ice_bridge|cornice|ice_rim/, NONE],
  [/brazier_frozen/, { radius: 0.5, height: 1.3, shadowWidth: 0.6, roots: 0, glow: COLD(1.8, 0.4) }],
  [/brazier/, { radius: 0.5, height: 1.0, shadowWidth: 0.6, roots: 0, glow: WARM(5, 0.8) }],
  [/frost_crystal/, { radius: 0.5, height: 0.9, shadowWidth: 0.4, roots: 0, glow: COLD(3, 0.6) }],
  [/ice_coffin/, { radius: 1.6, height: 0.9, shadowWidth: 2.2, roots: 0, glow: COLD(3.2, 0.35) }],
  [/_wall/, { radius: 1.1, height: 2.7, shadowWidth: 1.25, roots: 0 }],
  [/_curb/, { radius: 0.7, height: 0, shadowWidth: 0, roots: 0 }],
  [/steel_gate/, { radius: 2.0, height: 4.4, shadowWidth: 2.3, roots: 0 }],
  [/_pillar/, { radius: 0.95, height: 3.4, shadowWidth: 0.8, roots: 0 }],
  [/statue/, { radius: 1.05, height: 3.8, shadowWidth: 0.6, roots: 0 }],
  [/pine/, { radius: 0.55, height: 4.8, shadowWidth: 0.9, roots: 0 }],
  [/serac|crag/, { radius: 1.1, height: 2.6, shadowWidth: 0.9, roots: 0 }],
  [/icicle/, { radius: 0.5, height: 0.5, shadowWidth: 0.4, roots: 0 }],
  // (small: the painter darkens twice the radius, and a full disc of shade under open ribs reads as a hole)
  [/wyrm_bones/, { radius: 0.75, height: 1.5, shadowWidth: 1.0, roots: 0 }],
  [/sled|sarcophagus/, { radius: 0.9, height: 0.9, shadowWidth: 1.1, roots: 0 }],
  [/banner/, { radius: 0.3, height: 2.9, shadowWidth: 0.45, roots: 0 }],
  [/rock_frost/, { radius: 0.95, height: 1.2, shadowWidth: 0.7, roots: 0 }],
  [/figure/, { radius: 0.45, height: 1.6, shadowWidth: 0.35, roots: 0 }],
  [/weapon_rack/, { radius: 0.8, height: 1.7, shadowWidth: 0.9, roots: 0 }],
  [/lantern/, { radius: 0.25, height: 1.6, shadowWidth: 0.12, roots: 0 }],
  [/drift/, NONE],
  [/./, { radius: 0.45, height: 0.6, shadowWidth: 0.45, roots: 0 }],
];

interface ThemeLook {
  bank: RegionLook['bank'];
  growth: RegionLook['growth'];
  pools: RegionLook['pools'];
  atmosphere: RegionLook['atmosphere'];
  shade: number;
}
const air = (mist: number, mistColor: number, motes: number, shafts: number): RegionLook['atmosphere'] => ({ mist, mistColor, shafts, shaftStrength: 0.12, motes, moteColor: 0xbfe4ff, blink: 0.3, leaves: 0, leafColor: 0xdfe9ef });
const flat = (top: number, topDark: number): RegionLook['bank'] => ({ top, topDark, rock: top, rockDark: topDark, soft: false, flat: true });
/** `growth` is snow that settled on stone: the higher the amount, the less of it lies there (ink/glsl.ts). */
const LOOKS: Record<FkTheme, ThemeLook> = {
  fk_nordpass: { bank: flat(0xafc0ce, 0x8499ab), growth: { color: 0xcbd8e2, amount: 0.9 }, pools: { radius: 8, strength: 0.8, per100: 1.7, small: 0.68, onPath: 0.5 }, atmosphere: air(0.3, 0xa8c0d0, 0, 0), shade: 0.68 },
  fk_gefrorener_zug: { bank: flat(0xa6b7c5, 0x748899), growth: { color: 0xcbd8e2, amount: 0.94 }, pools: { radius: 7, strength: 0.78, per100: 1.6, small: 0.64, onPath: 0.7 }, atmosphere: air(0.4, 0xa0b8ca, 0, 2), shade: 0.68 },
  fk_gletscherspalte: { bank: flat(0x769fb6, 0x3c6480), growth: { color: 0xcbd8e2, amount: 1.0 }, pools: { radius: 6.4, strength: 0.76, per100: 1.4, small: 0.62, onPath: 0 }, atmosphere: air(0.35, 0x88b4cc, 14, 4), shade: 0.68 },
  fk_hochfirn: { bank: flat(0x3d4753, 0x232a35), growth: { color: 0xc0ced9, amount: 1.24 }, pools: { radius: 6, strength: 0.76, per100: 1.2, small: 0.64, onPath: 0.5 }, atmosphere: air(0.25, 0x88a0b4, 10, 5), shade: 0.74 },
  fk_stille_halle: { bank: flat(0x74828d, 0x3c4a56), growth: { color: 0xc8d6e0, amount: 1.24 }, pools: { radius: 7.4, strength: 0.8, per100: 1.1, small: 0.6, onPath: 0.4 }, atmosphere: air(0.3, 0xa0bccc, 18, 6), shade: 0.72 },
};

/** Pieces that step aside for the view (ink/glsl.ts, INK_CUT). Walls are only built where they hide nobody. */
export const TALL = /fk_(ice_pillar|pine_frozen|statue_king|steel_gate|ice_wall|wyrm_bones|weapon_rack|banner_hochfirn|icicle_cluster|steel_pillar|tomb_pillar|serac|crag|peak_far|dome_rib|rib_far|fortress_far)/;
const LOW: readonly [RegExp, string | null][] = [
  [/ice_pillar|icicle|serac|dome_rib/, 'fk_glacier_curb'],
  [/pine|crag|peak|fortress/, 'fk_stones'],
  [/statue|steel_pillar|rib_far/, 'fk_steel_curb'],
  [/tomb_pillar/, 'fk_tomb_curb'],
  [/banner/, null],
];

export function frostkroneLook(l: RoomLayout, openAir: boolean): RegionLook {
  const theme = fkTheme(l.theme);
  const t = LOOKS[theme];
  const boss = l.roomType === 'boss';
  return {
    profile: MOODS[theme],
    ground: { ...groundStyle(l, theme), island: openAir },
    bank: t.bank,
    species: [],
    groundInfo: GROUND_INFO,
    groundShade: t.shade,
    sight: isInside(theme) ? 0.3 : 0.2,
    growth: t.growth,
    pools: boss ? { ...t.pools, radius: 11, per100: 0.8 } : t.pools,
    atmosphere: t.atmosphere,
    tall: TALL,
    lowStandIn: (id) => {
      for (const [re, low] of LOW) if (re.test(id)) return low;
      return id;
    },
  };
}
