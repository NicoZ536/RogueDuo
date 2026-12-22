/** The five themes of the region as data: compositions, dressing, light, weather and the weights of their dangers. */
import { circle, FRONT, type BackdropSpec, type Cluster } from '../../../world/dressing';
import type { StageStyle } from '../../../world/staging';
import type { Board } from './board';
import { knick, markt, zeilen } from './gassen';
import type { Danger } from './hazards';
import { gruben, kessel, wirbel } from './knochenfeld';
import { halle, registratur, zweischiff } from './richthof';
import { bahn, saat, waage } from './schwelle';
import { galerie, ritualhof, vorhof } from './sonnenhof';

export type SizeRange = readonly [number, number, number, number];
export interface Fight {
  id: string;
  draw: (s: Board) => void;
  size: SizeRange;
  w: number;
  /** Buttresses and house corners along the outer walls. */
  rim?: boolean;
  /** Symmetrical drawings are not mirrored. */
  fixed?: boolean;
}
export interface FiTheme {
  id: string;
  darkness: number;
  weather: string;
  fights: readonly Fight[];
  /** Weight per danger; missing = never. */
  dangers: Partial<Record<Danger, number>>;
  rows: number;
  pools: readonly [number, number];
  /** Lanterns in rooms with and without the pulse; `cover` = nobody stands farther from one (0 = scarce on purpose). */
  lanterns: number;
  cover: number;
  landmarks: readonly Cluster[];
  scenes: readonly Cluster[];
  shelter: readonly Cluster[];
  /** m² per piece of cover and the most of them. */
  coverArea: number;
  coverMax: number;
  backdrop: BackdropSpec;
  soft: readonly string[];
  growth: number;
  breakables: readonly string[];
  houses: number;
  banners: number;
  /** Bone piles strewn along the edges (sources for a Totenrufer), corona shards. */
  piles: readonly [number, number];
  shards: readonly [number, number];
  style: StageStyle;
}

const CORONA = 0xd9b36a;
const VOID = 0x9a6be0;
const BLOOD = 0xc2263a;
export const STYLE: StageStyle = { light: CORONA, accent: VOID, pillar: 'fi_statue_headless', statue: 'fi_statue_sun', lantern: 'fi_ritual_brazier', clutter: ['urn', 'crate'], decor: ['fi_candle_field', 'bones'] };

// ── landmarks ────────────────────────────────────────────────────────────────
const FOUNTAIN: Cluster = { r: 3.6, light: { color: VOID, intensity: 1.1, radius: 9, z: 1.6 }, parts: [{ def: 'fi_fountain_black', x: 0, y: 0 }, { def: 'fi_hollow_citizen', x: -3, y: 0.7, rot: 0 }, { def: 'fi_hollow_citizen', x: 2.9, y: 1.1, rot: Math.PI }, { def: 'fi_candle_field', x: 0.4, y: 3 }] };
const DIAL: Cluster = { r: 3.2, light: { color: CORONA, intensity: 1.1, radius: 8, z: 1.4 }, parts: [{ def: 'fi_sun_dial', x: 0, y: 0, scale: 1.35, rot: FRONT }, ...circle('fi_ritual_brazier', 4, 2.9, { from: 0.785 }), { def: 'fi_candle_field', x: 0, y: 2 }] };
const BEHEADED: Cluster = { r: 3.1, light: { color: BLOOD, intensity: 0.9, radius: 7, z: 2 }, parts: [{ def: 'fi_statue_sun', x: 0, y: 0, rot: FRONT, scale: 1.2 }, { def: 'fi_statue_headless', x: -2.8, y: 0.6, rot: FRONT }, { def: 'fi_statue_headless', x: 2.8, y: 0.6, rot: FRONT }, { def: 'fi_candle_field', x: 0, y: 2 }] };
const TRIBUNAL: Cluster = { r: 3.4, light: { color: BLOOD, intensity: 1, radius: 8, z: 2 }, parts: [{ def: 'fi_judge_desk', x: 0.6, y: 0, rot: Math.PI, scale: 1.15 }, { def: 'fi_statue_sun', x: 1.6, y: -3, rot: FRONT }, { def: 'fi_candle_field', x: -1.8, y: 1.5 }, { def: 'fi_candle_field', x: -1.8, y: -1.5 }, { def: 'fi_banner_black_sun', x: 2, y: 2.6, rot: Math.PI }] };
const RIBCAGE: Cluster = { r: 3.6, light: { color: VOID, intensity: 0.8, radius: 8, z: 1.6 }, parts: [{ def: 'fi_bone_arch', x: -1.9, y: -0.6, rot: FRONT, scale: 1.2 }, { def: 'fi_bone_arch', x: 1.5, y: -0.9, rot: FRONT, scale: 1.4 }, { def: 'fi_bone_pile', x: 0, y: 1.9 }, { def: 'bones', x: -2.6, y: 1.8 }, { def: 'bones', x: 2.4, y: 1.7 }] };
const SUNKEN_BELL: Cluster = { r: 3, light: { color: CORONA, intensity: 0.8, radius: 7, z: 1.2 }, parts: [{ def: 'fi_cracked_bell', x: 0, y: 0, scale: 1.5 }, { def: 'fi_bone_pile', x: -2.6, y: 0.9, scale: 0.9 }, { def: 'fi_statue_headless', x: 2.6, y: -0.6, rot: FRONT }, { def: 'bones', x: 1, y: 2 }] };
const LOST_ANCHOR: Cluster = { r: 2.6, light: { color: CORONA, intensity: 1, radius: 8, z: 1.8 }, parts: [{ def: 'fi_chain_anchor', x: 0, y: 0, scale: 1.1 }, { def: 'fi_candle_field', x: -1.8, y: 1.2 }, { def: 'fi_candle_field', x: 1.7, y: 1.4 }] };

// ── small scenes ─────────────────────────────────────────────────────────────
const VIGIL: Cluster = { r: 2.2, w: 2, parts: [...circle('fi_candle_field', 5, 1.5, { from: 0.3 }), { def: 'fi_statue_headless', x: 0, y: -1.5, rot: FRONT }] };
const LAST_LOAF: Cluster = { r: 2, w: 2, parts: [{ def: 'fi_cart', x: -0.6, y: -0.5, rot: 0.3 }, { def: 'crate', x: 1.2, y: -0.8 }, { def: 'crate', x: 1.5, y: 0.3, p: 0.7 }, { def: 'urn', x: 0.5, y: 1.2, p: 0.7 }] };
const TWO_NEIGHBOURS: Cluster = { r: 1.9, w: 1.5, parts: [{ def: 'fi_hollow_citizen', x: -0.8, y: -0.6, rot: 0.2 }, { def: 'fi_hollow_citizen', x: 0.8, y: -0.5, rot: Math.PI - 0.2 }, { def: 'urn', x: 0, y: -1.5 }, { def: 'fi_candle_field', x: 0.2, y: 0.9 }] };
const STREWN_FILES: Cluster = { r: 2.2, w: 2, parts: [{ def: 'fi_register_shelf', x: 0, y: -1.2, rot: FRONT, scale: 0.9 }, { def: 'crate', x: -1.6, y: 0.4 }, { def: 'fi_candle_field', x: 1.2, y: 0.8 }] };
const WITNESS: Cluster = { r: 2, w: 1.5, parts: [{ def: 'fi_hollow_citizen', x: 0, y: 0.2, rot: FRONT }, { def: 'fi_banner_black_sun', x: -1.2, y: -1.4, rot: FRONT }, { def: 'fi_banner_black_sun', x: 1.2, y: -1.4, rot: FRONT }, { def: 'fi_candle_field', x: 0, y: -1 }] };
const SORTED_BONES: Cluster = { r: 2.2, w: 2, parts: [{ def: 'fi_bone_pile', x: -1, y: -0.4, scale: 0.85 }, { def: 'fi_bone_pile', x: 1.2, y: -0.5, scale: 0.7 }, { def: 'bones', x: 0, y: 1.1 }, { def: 'fi_candle_field', x: 0.2, y: -1.5 }] };
const SHARD_NEST: Cluster = { r: 2, w: 1.6, light: { color: CORONA, intensity: 0.7, radius: 5, z: 0.8 }, parts: [{ def: 'fi_corona_shard', x: 0, y: -0.4 }, { def: 'fi_void_growth', x: -1.4, y: 0.7, scale: 0.8 }, { def: 'bones', x: 1.1, y: 0.8 }] };
const SHRINE_OF_RAYS: Cluster = { r: 2.1, w: 2, parts: [{ def: 'fi_statue_sun', x: 0, y: -1, rot: FRONT, scale: 0.85 }, { def: 'fi_ritual_brazier', x: -1.6, y: 0.5 }, { def: 'fi_ritual_brazier', x: 1.6, y: 0.5 }] };

// ── cover ────────────────────────────────────────────────────────────────────
const STALL: Cluster = { r: 1.9, w: 3, parts: [{ def: 'fi_market_stall', x: 0, y: 0, rot: FRONT }, { def: 'crate', x: 1.7, y: 0.5, p: 0.7 }, { def: 'urn', x: -1.6, y: 0.7, p: 0.5 }] };
const CART: Cluster = { r: 1.7, w: 2, spin: true, parts: [{ def: 'fi_cart', x: 0, y: 0 }, { def: 'crate', x: 1.5, y: 0.6, p: 0.6 }] };
const PLINTH: Cluster = { r: 1.4, w: 1.2, parts: [{ def: 'fi_statue_headless', x: 0, y: 0, rot: FRONT }, { def: 'fi_candle_field', x: 0, y: 1.2, p: 0.6 }] };
const SHELF: Cluster = { r: 1.8, w: 2, parts: [{ def: 'fi_register_shelf', x: 0, y: 0, rot: 0 }, { def: 'crate', x: 1.4, y: 1.2, p: 0.5 }] };
const CLERK: Cluster = { r: 1.9, w: 1.4, parts: [{ def: 'fi_judge_desk', x: 0, y: 0, rot: FRONT, scale: 0.85 }, { def: 'fi_candle_field', x: 1.5, y: 0.6 }] };
const PILES: Cluster = { r: 1.9, w: 3, spin: true, parts: [{ def: 'fi_bone_pile', x: 0, y: 0 }, { def: 'fi_bone_pile', x: 1.8, y: 0.5, scale: 0.75, p: 0.7 }, { def: 'bones', x: -1.3, y: 0.7 }] };
const ARCH: Cluster = { r: 1.7, w: 1.4, spin: true, parts: [{ def: 'fi_bone_arch', x: 0, y: 0 }, { def: 'bones', x: 1.4, y: 0.7 }] };
const BRAZIERS: Cluster = { r: 1.5, w: 2, parts: [{ def: 'fi_ritual_brazier', x: 0, y: 0, scale: 1.2 }, { def: 'fi_candle_field', x: 1.1, y: 0.5, p: 0.6 }] };
const IDOL: Cluster = { r: 1.6, w: 1.6, parts: [{ def: 'fi_statue_sun', x: 0, y: 0, rot: FRONT, scale: 0.9 }] };

const HOUSES: BackdropSpec = { tall: ['fi_statue_headless'], low: ['fi_ritual_brazier', 'fi_candle_field'], chance: 0.06, scale: [0.9, 1.15] };
const FILES: BackdropSpec = { tall: ['fi_register_shelf', 'fi_register_shelf', 'fi_statue_headless'], low: ['fi_candle_field', 'crate'], chance: 0.22, scale: [0.9, 1.1] };
const BONEWALL: BackdropSpec = { tall: ['fi_bone_arch', 'fi_bone_pile'], low: ['bones', 'fi_bone_pile', 'bones'], chance: 0.42, scale: [0.9, 1.5] };
const PALACE: BackdropSpec = { tall: ['fi_statue_sun', 'fi_statue_headless'], low: ['fi_ritual_brazier', 'fi_candle_field'], chance: 0.16, scale: [0.95, 1.2] };
const DRIFT: BackdropSpec = { tall: [], low: [], chance: 0 };

export const FI_THEMES: readonly FiTheme[] = [
  {
    id: 'fi_auren_gassen',
    darkness: 0.35,
    weather: 'black_sun',
    fights: [
      { id: 'zeilen', draw: zeilen, size: [48, 52, 29, 32], w: 3.6, rim: true },
      { id: 'markt', draw: markt, size: [48, 52, 28, 32], w: 3, rim: true },
      { id: 'knick', draw: knick, size: [46, 52, 29, 32], w: 3.4, rim: true },
    ],
    dangers: { rows: 6, pulse: 3, drain: 2 },
    rows: 2,
    pools: [0, 0],
    lanterns: 5,
    cover: 14,
    landmarks: [FOUNTAIN],
    scenes: [VIGIL, LAST_LOAF, TWO_NEIGHBOURS],
    shelter: [STALL, CART, PLINTH],
    coverArea: 78,
    coverMax: 8,
    backdrop: HOUSES,
    soft: ['fi_candle_field', 'bones'],
    growth: 0.3,
    breakables: ['urn', 'crate'],
    houses: 11,
    banners: 6,
    piles: [0, 0],
    shards: [0, 1],
    style: STYLE,
  },
  {
    id: 'fi_richthof',
    darkness: 0.35,
    weather: 'black_sun',
    fights: [
      { id: 'halle', draw: halle, size: [48, 52, 22, 24], w: 3 },
      { id: 'zweischiff', draw: zweischiff, size: [48, 52, 23, 24], w: 2.6 },
      { id: 'registratur', draw: registratur, size: [48, 52, 21, 24], w: 2.6 },
    ],
    dangers: { fracture: 4, rows: 4, pulse: 3 },
    rows: 1,
    pools: [0, 0],
    lanterns: 5,
    cover: 14,
    landmarks: [TRIBUNAL],
    scenes: [STREWN_FILES, WITNESS, VIGIL],
    shelter: [SHELF, CLERK, PLINTH],
    coverArea: 85,
    coverMax: 6,
    backdrop: FILES,
    soft: ['fi_candle_field', 'bones'],
    growth: 0.24,
    breakables: ['urn', 'crate'],
    houses: 0,
    banners: 8,
    piles: [0, 0],
    shards: [0, 1],
    style: STYLE,
  },
  {
    id: 'fi_knochenfeld',
    darkness: 0.35,
    weather: 'ash_of_souls',
    fights: [
      { id: 'gruben', draw: gruben, size: [44, 48, 35, 40], w: 3 },
      { id: 'wirbel', draw: wirbel, size: [44, 48, 36, 40], w: 3 },
      { id: 'kessel', draw: kessel, size: [44, 48, 34, 38], w: 2.6 },
    ],
    dangers: { pools: 6, drain: 3, pulse: 2.4, fracture: 2 },
    rows: 0,
    pools: [2, 4],
    lanterns: 2,
    cover: 0,
    landmarks: [RIBCAGE, SUNKEN_BELL],
    scenes: [SORTED_BONES, SHARD_NEST, VIGIL],
    shelter: [PILES, ARCH],
    coverArea: 110,
    coverMax: 7,
    backdrop: BONEWALL,
    soft: ['bones', 'bones', 'fi_candle_field'],
    growth: 0.7,
    breakables: ['urn', 'crate'],
    houses: 0,
    banners: 0,
    piles: [2, 4],
    shards: [1, 2],
    style: STYLE,
  },
  {
    id: 'fi_sonnenhof',
    darkness: 0.35,
    weather: 'black_sun',
    fights: [
      { id: 'ritualhof', draw: ritualhof, size: [40, 40, 40, 40], w: 3, fixed: true },
      { id: 'galerie', draw: galerie, size: [48, 48, 32, 32], w: 3, fixed: true },
      { id: 'vorhof', draw: vorhof, size: [44, 48, 34, 37], w: 2.4, fixed: true },
    ],
    dangers: { fracture: 5, pulse: 3.4, rows: 2.4, pools: 2 },
    rows: 1,
    pools: [1, 2],
    lanterns: 6,
    cover: 14,
    landmarks: [DIAL],
    scenes: [SHRINE_OF_RAYS, VIGIL, SHARD_NEST],
    shelter: [BRAZIERS, IDOL],
    coverArea: 150,
    coverMax: 5,
    backdrop: PALACE,
    soft: ['fi_candle_field'],
    growth: 0.26,
    breakables: ['urn'],
    houses: 0,
    banners: 7,
    piles: [0, 0],
    shards: [1, 2],
    style: STYLE,
  },
  {
    id: 'fi_schwelle',
    darkness: 0.5,
    weather: 'ash_of_souls',
    fights: [
      { id: 'bahn', draw: bahn, size: [45, 48, 33, 36], w: 3 },
      { id: 'saat', draw: saat, size: [44, 48, 32, 36], w: 3 },
      { id: 'waage', draw: waage, size: [44, 48, 33, 36], w: 2.6, fixed: true },
    ],
    dangers: { fracture: 3, pulse: 3, rows: 3, drain: 2, pools: 2 },
    rows: 1,
    pools: [1, 2],
    lanterns: 6,
    cover: 18,
    landmarks: [LOST_ANCHOR],
    scenes: [SHARD_NEST, VIGIL],
    shelter: [BRAZIERS, PLINTH],
    coverArea: 130,
    coverMax: 4,
    backdrop: DRIFT,
    soft: ['fi_candle_field'],
    growth: 0.22,
    breakables: ['fi_corona_shard'],
    houses: 0,
    banners: 0,
    piles: [0, 0],
    shards: [1, 3],
    style: STYLE,
  },
];
export function themeOf(id: string): FiTheme {
  return FI_THEMES.find((t) => t.id === id) ?? FI_THEMES[0];
}
