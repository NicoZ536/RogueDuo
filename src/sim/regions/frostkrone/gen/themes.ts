/** The five themes of the region as data (E-R1 … E-R5): compositions, props, light, weather, hazard quotas, shares. */
import type { BackdropSpec, Cluster } from '../../../world/dressing';
import type { StageStyle } from '../../../world/staging';
import * as K from './clusters';
import { doppelgruft, oktogon, rund } from './halle';
import { saalflucht, torhaus, wehrgang } from './hochfirn';
import { grat, horst, sattel } from './nordpass';
import type { FkSite } from './site';
import { schollen, zunge } from './spalte';
import { hoehenweg, kehre } from './zug';

export type SizeRange = readonly [number, number, number, number];
export interface Fight {
  id: string;
  draw: (s: FkSite) => void;
  size: SizeRange;
  w: number;
}
export interface FkTheme {
  id: string;
  roofed: boolean;
  darkness: number;
  /** Weather with weights. */
  weather: readonly (readonly [string, number])[];
  fights: readonly Fight[];
  /** Freezing fields of the drawing that are used. */
  fields: readonly [number, number];
  /** Rise of the cold meter in fights. */
  aura: boolean;
  /** Icicles fall from the ceiling. */
  icicles: boolean;
  style: StageStyle;
  landmarks: readonly Cluster[];
  scenes: readonly Cluster[];
  cover: readonly Cluster[];
  backdrop: BackdropSpec;
  soft: readonly string[];
  growth: number;
  breakables: readonly string[];
  /** Smashable groups along the walls. */
  smash: readonly [number, number];
  banners: number;
  /** Frozen people standing at the edges. */
  people: readonly [number, number];
  lamp: string | undefined;
  glow: number;
}

const FIRE = 0xffa35a;
const ICE = 0x9fd8f0;
const SKY = [['snow_still', 50], ['blizzard', 25], ['clear_cold', 15], ['diamond_dust', 10]] as const;
const STYLE: StageStyle = { light: FIRE, accent: ICE, pillar: 'fk_ice_pillar', statue: 'fk_statue_king', lantern: 'fk_lantern_procession', clutter: ['urn', 'crate'], decor: ['fk_snow_drift'] };
const RIDGE: BackdropSpec = { tall: ['fk_pine_frozen', 'fk_rock_frost', 'fk_rock_frost'], low: ['fk_snow_drift', 'fk_rock_frost'], chance: 0.26, scale: [0.9, 1.5] };
const GLACIER: BackdropSpec = { tall: ['fk_ice_pillar', 'fk_rock_frost'], low: ['fk_snow_drift', 'fk_rock_frost'], chance: 0.22, scale: [0.9, 1.4] };
const KEEP: BackdropSpec = { tall: ['fk_ice_pillar'], low: ['fk_snow_drift'], chance: 0.05, scale: [0.8, 1] };

export const FK_THEMES: readonly FkTheme[] = [
  {
    id: 'fk_nordpass',
    roofed: false,
    darkness: 0,
    weather: SKY,
    fights: [
      { id: 'grat', draw: grat, size: [44, 51, 25, 28], w: 2.4 },
      { id: 'sattel', draw: sattel, size: [44, 51, 26, 29], w: 2.2 },
      { id: 'horst', draw: horst, size: [42, 48, 27, 30], w: 2 },
    ],
    fields: [0, 0],
    aura: true,
    icicles: false,
    style: STYLE,
    landmarks: [K.WYRM_GRAVE, K.SIGNAL_POST],
    scenes: [K.LOST_SLED, K.PINE_SHELTER, K.CRYSTAL_NEST, K.RESTING],
    cover: [K.BOULDERS, K.PINES, K.CRYSTALS, K.WRECK],
    backdrop: RIDGE,
    soft: ['fk_snow_drift'],
    growth: 0.6,
    breakables: ['fk_frost_crystal', 'crate', 'urn'],
    smash: [4, 6],
    banners: 2,
    people: [0, 0],
    lamp: undefined,
    glow: ICE,
  },
  {
    id: 'fk_gefrorener_zug',
    roofed: false,
    darkness: 0,
    weather: SKY,
    fights: [
      { id: 'hoehenweg', draw: hoehenweg, size: [46, 52, 24, 27], w: 2.4 },
      { id: 'kehre', draw: kehre, size: [46, 52, 28, 31], w: 2.2 },
    ],
    fields: [1, 3],
    aura: true,
    icicles: false,
    style: STYLE,
    landmarks: [K.BIER_LIGHT],
    scenes: [K.LOST_SLED, K.RESTING, K.PINE_SHELTER, K.VIGIL],
    cover: [K.BOULDERS, K.WRECK, K.CRYSTALS],
    backdrop: RIDGE,
    soft: ['fk_snow_drift'],
    growth: 0.6,
    breakables: ['crate', 'urn', 'fk_frost_crystal'],
    smash: [4, 6],
    banners: 3,
    people: [0, 2],
    lamp: 'fk_lantern_procession',
    glow: ICE,
  },
  {
    id: 'fk_gletscherspalte',
    roofed: false,
    darkness: 0,
    weather: SKY,
    fights: [
      { id: 'schollen', draw: schollen, size: [42, 48, 32, 36], w: 2.4 },
      { id: 'zunge', draw: zunge, size: [40, 46, 33, 36], w: 2.2 },
    ],
    fields: [0, 0],
    aura: true,
    icicles: false,
    style: STYLE,
    landmarks: [K.ICE_HEART, K.WYRM_GRAVE],
    scenes: [K.CRYSTAL_NEST, K.LOST_SLED, K.RESTING],
    cover: [K.SPIRES, K.BOULDERS, K.CRYSTALS],
    backdrop: GLACIER,
    soft: ['fk_snow_drift'],
    growth: 0.6,
    breakables: ['fk_frost_crystal', 'crate', 'urn'],
    smash: [4, 6],
    banners: 0,
    people: [0, 1],
    lamp: undefined,
    glow: ICE,
  },
  {
    id: 'fk_hochfirn',
    roofed: true,
    darkness: 0.25,
    weather: [['diamond_dust', 80], ['snow_still', 20]],
    fights: [
      { id: 'torhaus', draw: torhaus, size: [40, 44, 28, 31], w: 2.4 },
      { id: 'saalflucht', draw: saalflucht, size: [42, 46, 28, 31], w: 2.4 },
      { id: 'wehrgang', draw: wehrgang, size: [42, 46, 30, 33], w: 2.2 },
    ],
    fields: [2, 4],
    aura: false,
    icicles: true,
    style: STYLE,
    landmarks: [K.KING, K.PRISON_PILLAR],
    scenes: [K.ARMOURY, K.VIGIL, K.MOURNERS],
    cover: [K.GUARD, K.CRACKED, K.RACKS, K.ICICLES],
    backdrop: KEEP,
    soft: ['fk_snow_drift'],
    growth: 0.35,
    breakables: ['fk_weapon_rack_frozen', 'crate', 'urn', 'fk_icicle_cluster'],
    smash: [5, 7],
    banners: 8,
    people: [1, 3],
    lamp: undefined,
    glow: ICE,
  },
  {
    id: 'fk_stille_halle',
    roofed: true,
    darkness: 0.15,
    weather: [['snow_still', 1]],
    fights: [
      { id: 'rund', draw: rund, size: [36, 40, 36, 40], w: 2.4 },
      { id: 'oktogon', draw: oktogon, size: [36, 40, 36, 40], w: 2.2 },
      { id: 'doppelgruft', draw: doppelgruft, size: [46, 50, 32, 35], w: 2 },
    ],
    fields: [2, 4],
    aura: true,
    icicles: false,
    style: STYLE,
    landmarks: [K.TOMB],
    scenes: [K.MOURNERS, K.VIGIL, K.CRYSTAL_NEST],
    cover: [K.COFFINS, K.CRACKED, K.GUARD],
    backdrop: KEEP,
    soft: ['fk_snow_drift'],
    growth: 0.3,
    breakables: ['urn', 'urn', 'fk_frost_crystal'],
    smash: [5, 7],
    banners: 3,
    people: [1, 3],
    lamp: undefined,
    glow: ICE,
  },
];
export const themeOf = (id: string): FkTheme => FK_THEMES.find((t) => t.id === id) ?? FK_THEMES[0];

const MIX: Record<string, readonly (readonly [string, number])[]> = {
  fk_exp1: [['fk_nordpass', 45], ['fk_gefrorener_zug', 35], ['fk_gletscherspalte', 20]],
  fk_exp2: [['fk_hochfirn', 70], ['fk_gletscherspalte', 20], ['fk_gefrorener_zug', 10]],
  fk_exp3: [['fk_stille_halle', 65], ['fk_hochfirn', 35]],
};
export function themeMix(expedition: string | undefined): readonly (readonly [string, number])[] {
  return (expedition ? MIX[expedition] : undefined) ?? FK_THEMES.map((t) => [t.id, 1] as const);
}
