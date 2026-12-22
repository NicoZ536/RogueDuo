/** The five themes as data: drawings, dressing, light, weather and hazard quotas (docs/regions/vergessene_wueste.md (f)). */
import type { StageStyle } from '../../../world/staging';
import { circle, FRONT, type BackdropSpec, type Cluster } from '../../../world/dressing';
import { lesesaal, magazin, uhrwerk } from './archive';
import type { Draw } from './board';
import { senke, sicheln, windgasse } from './dunes';
import { kuppel, lesering, markt, mulde, scheibe } from './elite';
import { einschlag, klueften, spiegel } from './glass';
import { achse, kreuz, schnecke } from './tombs';
import { dachviertel, gassen, karawanserei } from './town';

export type SizeRange = readonly [number, number, number, number];
export interface Fight {
  id: string;
  draw: Draw;
  size: SizeRange;
  w: number;
}
export interface VwTheme {
  id: string;
  darkness: number;
  /** Weather and its weight. */
  weather: readonly (readonly [string, number])[];
  fights: readonly Fight[];
  elite: Fight;
  style: StageStyle;
  /** Hidden traps per fighting room. */
  traps: readonly [number, number];
  shards: readonly [number, number];
  landmarks: readonly Cluster[];
  scenes: readonly Cluster[];
  cover: readonly Cluster[];
  /** Square metres per cover group. */
  coverArea: number;
  backdrop: BackdropSpec;
  soft: readonly string[];
  solid?: readonly string[];
  growth: number;
  breakables: readonly string[];
  /** Lamp prop of the ways (indoors only) and its colour. */
  lamp?: string;
  warm: number;
  glow: number;
  /** Urn rows along the walls. */
  urns: readonly [number, number];
  /** Low dune ridges: sand against every wall that faces the wind. */
  drifts: number;
}

const OIL = 0xffb46a;
const TEAL = 0x3fd0c0;
const DUSK = 0xe8b878;
const STYLE: StageStyle = { light: OIL, accent: TEAL, pillar: 'vw_sandstone_pillar_broken', statue: 'vw_statue_scribe', lantern: 'vw_brazier', clutter: ['vw_urn_scroll', 'crate'], decor: ['vw_dune_ridge', 'bones', 'vw_gold_tablet'] };
const teal = (intensity: number, radius: number, z = 2): Cluster['light'] => ({ color: TEAL, intensity, radius, z });
const fire = (intensity: number, radius: number, z = 1.4): Cluster['light'] => ({ color: OIL, intensity, radius, z, flicker: 0.2 });

// ── landmarks ────────────────────────────────────────────────────────────────
const BURIED_TOWER: Cluster = { r: 3.4, light: fire(0.7, 8, 2.6), parts: [{ def: 'vw_tower_top', x: 0, y: 0, scale: 1.35, rot: FRONT }, { def: 'vw_awning_tattered', x: -2.6, y: 1, rot: FRONT }, { def: 'vw_dune_ridge', x: 2, y: 1.7 }, { def: 'vw_dune_ridge', x: -1.6, y: 2.2 }, { def: 'vw_rib_arch', x: 3.6, y: 0.4, p: 0.6 }] };
const NAMELESS_OBELISK: Cluster = { r: 3.4, light: teal(1, 9), parts: [{ def: 'vw_obelisk_blank', x: 0, y: 0, scale: 1.7, rot: FRONT }, ...circle('vw_blank_gravestone', 6, 3, { from: 0.4, face: true, p: 0.9 }), { def: 'vw_gold_tablet', x: 1, y: 1.4, rot: FRONT }] };
const LEVIATHAN: Cluster = { r: 4, parts: [{ def: 'vw_rib_arch', x: -3.2, y: 0.4, rot: FRONT, scale: 1.3 }, { def: 'vw_rib_arch', x: -0.6, y: 0, rot: FRONT, scale: 1.6 }, { def: 'vw_rib_arch', x: 2.2, y: 0.2, rot: FRONT, scale: 1.35 }, { def: 'bones', x: 3.8, y: 1.2 }, { def: 'bones', x: -1.6, y: 1.7 }, { def: 'vw_dune_ridge', x: 0.6, y: 1.9 }] };
const LAST_ROOF: Cluster = { r: 3.4, light: fire(0.8, 8), parts: [{ def: 'vw_roof_buried', x: 0, y: 0, scale: 1.2, rot: FRONT }, { def: 'vw_awning_tattered', x: 3, y: 1, rot: FRONT }, { def: 'vw_signpost_blank', x: -3, y: 1.2, rot: FRONT }, { def: 'vw_urn_scroll', x: 2.6, y: 2 }, { def: 'vw_dune_ridge', x: -0.6, y: 2.7 }] };
const SCRIBE_SQUARE: Cluster = { r: 3, light: teal(0.9, 8, 2.4), parts: [{ def: 'vw_statue_scribe', x: 0, y: 0, scale: 1.7, rot: FRONT }, { def: 'vw_lectern', x: -1.9, y: 1.3, rot: FRONT }, { def: 'vw_scroll_heap', x: 1.9, y: 1.2 }, { def: 'vw_gold_tablet', x: 0, y: 1.9, rot: FRONT }] };
const DRY_WELL: Cluster = { r: 3, light: teal(0.8, 7, 1), parts: [{ def: 'vw_gear_pile', x: 0, y: 0, scale: 1.4 }, { def: 'vw_sandstone_pillar_broken', x: -2.4, y: -0.6 }, { def: 'vw_sandstone_pillar', x: 2.4, y: -0.6 }, { def: 'vw_urn_scroll', x: -1.6, y: 1.6 }, { def: 'vw_urn_scroll', x: -0.7, y: 2.1 }, { def: 'vw_dune_ridge', x: 1.6, y: 2 }] };
const SARCOPHAGUS: Cluster = { r: 3, light: teal(1.1, 8), parts: [{ def: 'vw_gold_tablet', x: 0, y: -0.6, scale: 1.7, rot: FRONT }, { def: 'vw_statue_scribe', x: -2.6, y: -0.8, rot: 0.3 }, { def: 'vw_statue_scribe', x: 2.6, y: -0.8, rot: Math.PI - 0.3 }, { def: 'vw_brazier', x: -1.6, y: 1.4 }, { def: 'vw_brazier', x: 1.6, y: 1.4 }] };
const CLOCK: Cluster = { r: 3.2, light: teal(1.4, 10, 2.4), parts: [{ def: 'vw_hourglass_large', x: 0, y: 0, scale: 1.7 }, { def: 'vw_gear_pile', x: -2.6, y: 0.5 }, { def: 'vw_gear_pile', x: 2.5, y: 0.7, scale: 0.8 }, { def: 'vw_clockwork_servant', x: 1, y: 2.4, rot: -FRONT }, { def: 'vw_gold_tablet', x: -1, y: 2 }] };
const CATALOGUE: Cluster = { r: 3, light: fire(1, 8), parts: [{ def: 'vw_lectern', x: 0, y: 0, scale: 1.3, rot: FRONT }, { def: 'vw_bookshelf', x: -2.7, y: -0.6, rot: 0 }, { def: 'vw_bookshelf', x: 2.7, y: -0.6, rot: Math.PI }, { def: 'vw_scroll_heap', x: -1.3, y: 1.5 }, { def: 'vw_gold_tablet', x: 1.1, y: 1.4 }] };
const IMPACT: Cluster = { r: 3.4, light: teal(1.6, 11, 1.6), parts: [{ def: 'vw_glass_spire', x: 0, y: 0, scale: 1.8 }, ...circle('vw_glass_spire', 5, 2.4, { from: 0.5, scale: 0.75, p: 0.75 }), { def: 'vw_gold_tablet', x: 0.6, y: 1.6 }] };
const BURNING_LENS: Cluster = { r: 3, light: teal(1.3, 9, 2), parts: [{ def: 'vw_obelisk_blank', x: 0, y: -0.5, scale: 1.4, rot: FRONT }, { def: 'vw_sunglass_lens', x: -2.2, y: 0.9, rot: 0.7 }, { def: 'vw_sunglass_lens', x: 2.2, y: 0.9, rot: 2.4 }, { def: 'vw_gold_tablet', x: 0, y: 1.5 }] };

// ── little scenes ────────────────────────────────────────────────────────────
/** Nobody knows any more who lies here, but somebody kept the row straight. */
const GRAVE_ROW: Cluster = { r: 2.2, w: 2, parts: [-1.5, -0.5, 0.5, 1.5].map((x) => ({ def: 'vw_blank_gravestone', x, y: -0.8 + Math.abs(x) * 0.1, rot: FRONT, p: 0.92 })).concat([{ def: 'bones', x: 0.7, y: 0.5, rot: 0, p: 0.7 }]) };
const LAST_CAMP: Cluster = { r: 2.2, w: 1.6, light: fire(0.8, 6, 0.8), parts: [{ def: 'campfire', x: 0, y: 0.5, rot: 0 }, { def: 'tent', x: -1.3, y: -1.1, rot: 0.5 }, { def: 'crate', x: 1.4, y: -0.9 }, { def: 'vw_awning_tattered', x: 1.2, y: -1.4, rot: FRONT }] };
const FORK: Cluster = { r: 2, w: 1.4, parts: [{ def: 'vw_signpost_blank', x: 0, y: -0.4, rot: FRONT, scale: 1.2 }, { def: 'vw_urn_scroll', x: 1.1, y: 0.2 }, { def: 'bones', x: -1.2, y: 0.7 }, { def: 'vw_dune_ridge', x: 0.5, y: 1.2 }] };
const SHOP: Cluster = { r: 2, w: 1.6, parts: [{ def: 'vw_awning_tattered', x: 0, y: -1, rot: FRONT }, { def: 'vw_urn_scroll', x: -1.1, y: -0.7 }, { def: 'vw_urn_scroll', x: -0.3, y: -1 }, { def: 'vw_scroll_heap', x: 1, y: -0.8 }, { def: 'crate', x: -1.4, y: 0.5, p: 0.6 }] };
/** He still sweeps. */
const SERVANT: Cluster = { r: 2, w: 1.6, parts: [{ def: 'vw_clockwork_servant', x: 0, y: -0.2, rot: FRONT }, { def: 'vw_gear_pile', x: -1.5, y: -0.9, scale: 0.8 }, { def: 'vw_dune_ridge', x: 1.3, y: 0.6 }] };
const URN_NICHE: Cluster = { r: 2, w: 2, light: fire(0.8, 5), parts: [{ def: 'vw_urn_scroll', x: -1.4, y: -1 }, { def: 'vw_urn_scroll', x: -0.5, y: -1.3 }, { def: 'vw_urn_scroll', x: 0.4, y: -1.3 }, { def: 'vw_urn_scroll', x: 1.3, y: -1 }, { def: 'vw_brazier', x: 0, y: -0.2 }] };
const COPYIST: Cluster = { r: 2, w: 1.8, light: fire(0.8, 5), parts: [{ def: 'vw_lectern', x: 0, y: -0.7, rot: FRONT }, { def: 'vw_scroll_heap', x: 1.4, y: -0.7 }, { def: 'vw_brazier', x: -1.3, y: -0.9 }, { def: 'vw_gold_tablet', x: 0.1, y: 0.5, p: 0.7 }] };
const REPAIR: Cluster = { r: 2, w: 1.4, light: teal(0.7, 5, 1.2), parts: [{ def: 'vw_gear_pile', x: 0, y: -0.7 }, { def: 'vw_clockwork_servant', x: 1.3, y: -0.3, rot: Math.PI }, { def: 'vw_gear_pile', x: -1.4, y: -0.6, scale: 0.7 }] };
const SPLINTERS: Cluster = { r: 2, w: 2, spin: true, light: teal(0.8, 5, 1), parts: [{ def: 'vw_glass_spire', x: 0, y: 0, scale: 1.1 }, { def: 'vw_glass_spire', x: 1.3, y: 0.5, scale: 0.7 }, { def: 'vw_glass_spire', x: -1, y: 0.8, scale: 0.6 }] };
const GLASSED_WAGON: Cluster = { r: 2, w: 1.3, parts: [{ def: 'crate', x: -0.8, y: -0.5 }, { def: 'vw_awning_tattered', x: 0.4, y: -0.8, rot: FRONT }, { def: 'vw_rib_arch', x: 1.4, y: 0.4, scale: 0.9 }, { def: 'bones', x: -1, y: 0.9 }] };

// ── cover ────────────────────────────────────────────────────────────────────
const PILLARS: Cluster = { r: 1.8, w: 2, parts: [{ def: 'vw_sandstone_pillar', x: 0, y: 0 }, { def: 'vw_sandstone_pillar_broken', x: 1.8, y: 0.6, p: 0.7 }, { def: 'vw_dune_ridge', x: -0.4, y: 1.2 }] };
const STUMPS: Cluster = { r: 1.8, w: 1.4, spin: true, parts: [{ def: 'vw_sandstone_pillar_broken', x: -0.9, y: 0 }, { def: 'vw_sandstone_pillar_broken', x: 1, y: 0.4, scale: 0.85 }, { def: 'vw_dune_ridge', x: 0, y: 1 }] };
const OBELISK: Cluster = { r: 1.4, w: 1.2, parts: [{ def: 'vw_obelisk_blank', x: 0, y: 0, rot: FRONT }, { def: 'vw_blank_gravestone', x: 1.3, y: 0.5, rot: FRONT, p: 0.6 }] };
const RIBS: Cluster = { r: 1.8, w: 1, spin: true, parts: [{ def: 'vw_rib_arch', x: -0.8, y: 0 }, { def: 'vw_rib_arch', x: 1.1, y: 0.1, scale: 0.9 }, { def: 'bones', x: 0.2, y: 1.1 }] };
const ROOF: Cluster = { r: 2.6, w: 1.4, parts: [{ def: 'vw_roof_buried', x: 0, y: 0, rot: FRONT, scale: 0.85 }, { def: 'vw_dune_ridge', x: 1.1, y: 1.8 }, { def: 'vw_urn_scroll', x: -2.3, y: 0.7, p: 0.6 }] };
const SCRIBE: Cluster = { r: 1.4, w: 1, parts: [{ def: 'vw_statue_scribe', x: 0, y: 0, rot: FRONT }, { def: 'vw_scroll_heap', x: 1.4, y: 0.4, p: 0.6 }] };
const SHELF_PAIR: Cluster = { r: 2.2, w: 2, parts: [{ def: 'vw_bookshelf', x: -1.2, y: 0, rot: FRONT }, { def: 'vw_bookshelf', x: 1.25, y: 0.1, rot: FRONT, p: 0.75 }, { def: 'vw_scroll_heap', x: 0.2, y: 1.5, p: 0.7 }] };
const DESK: Cluster = { r: 1.5, w: 1.4, parts: [{ def: 'vw_lectern', x: 0, y: 0, rot: FRONT }, { def: 'vw_scroll_heap', x: 1.2, y: 0.2 }, { def: 'vw_gold_tablet', x: -0.8, y: 0.8, p: 0.6 }] };
const GEARS: Cluster = { r: 1.6, w: 1.2, parts: [{ def: 'vw_gear_pile', x: 0, y: 0 }, { def: 'vw_gear_pile', x: 1.4, y: 0.4, scale: 0.75, p: 0.7 }] };
const SPIRES: Cluster = { r: 1.9, w: 3, spin: true, light: teal(0.7, 5, 1.2), parts: [{ def: 'vw_glass_spire', x: 0, y: 0, scale: 1.2 }, { def: 'vw_glass_spire', x: 1.3, y: 0.6, scale: 0.8 }, { def: 'vw_glass_spire', x: -1.2, y: 0.6, scale: 0.7, p: 0.7 }] };
const LENS: Cluster = { r: 1.5, w: 1.6, light: teal(0.8, 5, 1.4), parts: [{ def: 'vw_sunglass_lens', x: 0, y: 0 }, { def: 'vw_sandstone_pillar_broken', x: 1.7, y: 0.3, p: 0.6 }] };

const DUNES: BackdropSpec = { tall: ['vw_dune_ridge', 'vw_sandstone_pillar', 'vw_rib_arch', 'vw_obelisk_blank'], low: ['vw_dune_ridge', 'vw_dune_ridge', 'vw_dune_ridge', 'vw_blank_gravestone', 'vw_sandstone_pillar_broken'], chance: 0.26, scale: [0.9, 1.5] };
const TOWN: BackdropSpec = { tall: ['vw_roof_buried', 'vw_tower_top', 'vw_roof_buried', 'vw_dune_ridge'], low: ['vw_dune_ridge', 'vw_awning_tattered', 'vw_dune_ridge'], chance: 0.2, scale: [0.9, 1.25] };
const CRYPT: BackdropSpec = { tall: ['vw_sandstone_pillar', 'vw_statue_scribe'], low: ['vw_sandstone_pillar_broken', 'vw_dune_ridge'], chance: 0.12, scale: [0.9, 1.1] };
const STACKS: BackdropSpec = { tall: ['vw_bookshelf', 'vw_bookshelf', 'vw_bookshelf', 'vw_hourglass_large'], low: ['vw_scroll_heap', 'vw_gear_pile'], chance: 0.3, scale: [0.95, 1.15] };
const GLASS: BackdropSpec = { tall: ['vw_glass_spire', 'vw_glass_spire', 'vw_obelisk_blank'], low: ['vw_glass_spire', 'vw_dune_ridge', 'vw_sandstone_pillar_broken'], chance: 0.3, scale: [0.9, 1.9] };

export const VW_THEMES: readonly VwTheme[] = [
  {
    id: 'vw_duenenmeer',
    darkness: 0.05,
    weather: [['still_noon', 40], ['heat_shimmer', 20], ['sandstorm', 25], ['dust_devils', 15]],
    fights: [
      { id: 'sicheln', draw: sicheln, size: [44, 52, 32, 40], w: 3 },
      { id: 'windgasse', draw: windgasse, size: [44, 52, 32, 38], w: 2.4 },
      { id: 'senke', draw: senke, size: [44, 50, 34, 40], w: 2.4 },
    ],
    elite: { id: 'mulde', draw: mulde, size: [38, 42, 32, 35], w: 1 },
    style: STYLE,
    traps: [0, 0],
    shards: [0, 0],
    landmarks: [LEVIATHAN, NAMELESS_OBELISK, BURIED_TOWER],
    scenes: [GRAVE_ROW, LAST_CAMP, FORK],
    cover: [PILLARS, STUMPS, OBELISK, RIBS],
    coverArea: 110,
    backdrop: DUNES,
    soft: ['vw_dune_ridge', 'vw_dune_ridge', 'vw_dune_ridge', 'bones'],
    solid: ['vw_sandstone_pillar_broken', 'vw_blank_gravestone'],
    growth: 0.75,
    breakables: ['vw_urn_scroll', 'vw_urn_scroll', 'crate'],
    warm: DUSK,
    glow: TEAL,
    urns: [0, 0],
    drifts: 1,
  },
  {
    id: 'vw_begrabene_stadt',
    darkness: 0.12,
    weather: [['still_noon', 44], ['heat_shimmer', 22], ['sandstorm', 20], ['dust_devils', 14]],
    fights: [
      { id: 'gassen', draw: gassen, size: [40, 48, 29, 36], w: 3 },
      { id: 'karawanserei', draw: karawanserei, size: [42, 48, 30, 36], w: 2.4 },
      { id: 'dachviertel', draw: dachviertel, size: [40, 46, 30, 35], w: 2.4 },
    ],
    elite: { id: 'markt', draw: markt, size: [38, 42, 31, 34], w: 1 },
    style: STYLE,
    traps: [0, 0],
    shards: [0, 0],
    landmarks: [LAST_ROOF, SCRIBE_SQUARE, DRY_WELL, BURIED_TOWER],
    scenes: [SHOP, SERVANT, URN_NICHE, COPYIST],
    cover: [PILLARS, ROOF, SCRIBE, STUMPS],
    coverArea: 105,
    backdrop: TOWN,
    soft: ['vw_dune_ridge', 'vw_dune_ridge', 'bones', 'vw_gold_tablet'],
    solid: ['vw_urn_scroll', 'vw_sandstone_pillar_broken'],
    growth: 0.6,
    breakables: ['vw_urn_scroll', 'vw_scroll_heap', 'crate'],
    warm: DUSK,
    glow: TEAL,
    urns: [2, 5],
    drifts: 0.8,
  },
  {
    id: 'vw_grabkammern',
    darkness: 0.5,
    weather: [['still_noon', 1]],
    fights: [
      { id: 'achse', draw: achse, size: [32, 36, 25, 28], w: 3 },
      { id: 'kreuz', draw: kreuz, size: [33, 36, 25, 28], w: 2.4 },
      { id: 'schnecke', draw: schnecke, size: [32, 36, 25, 28], w: 2.4 },
    ],
    elite: { id: 'kuppel', draw: kuppel, size: [34, 36, 26, 28], w: 1 },
    style: STYLE,
    traps: [3, 6],
    shards: [0, 0],
    landmarks: [SARCOPHAGUS],
    scenes: [URN_NICHE, COPYIST, SERVANT],
    cover: [PILLARS, SCRIBE, STUMPS],
    coverArea: 130,
    backdrop: CRYPT,
    soft: ['vw_gold_tablet', 'vw_dune_ridge', 'bones'],
    growth: 0.35,
    breakables: ['vw_urn_scroll', 'vw_urn_scroll', 'vw_scroll_heap'],
    lamp: 'vw_brazier',
    warm: OIL,
    glow: TEAL,
    urns: [8, 14],
    drifts: 0.3,
  },
  {
    id: 'vw_stundenarchiv',
    darkness: 0.4,
    weather: [['still_noon', 1]],
    fights: [
      { id: 'lesesaal', draw: lesesaal, size: [38, 44, 28, 32], w: 3 },
      { id: 'uhrwerk', draw: uhrwerk, size: [38, 44, 28, 32], w: 2.4 },
      { id: 'magazin', draw: magazin, size: [38, 44, 28, 32], w: 2.4 },
    ],
    elite: { id: 'lesering', draw: lesering, size: [38, 42, 28, 32], w: 1 },
    style: STYLE,
    traps: [0, 0],
    shards: [0, 0],
    landmarks: [CLOCK, CATALOGUE],
    scenes: [COPYIST, REPAIR, SERVANT],
    cover: [SHELF_PAIR, DESK, GEARS, LENS],
    coverArea: 115,
    backdrop: STACKS,
    soft: ['vw_gold_tablet', 'vw_dune_ridge'],
    growth: 0.3,
    breakables: ['vw_scroll_heap', 'vw_scroll_heap', 'vw_urn_scroll'],
    lamp: 'vw_brazier',
    warm: OIL,
    glow: TEAL,
    urns: [0, 3],
    drifts: 0.25,
  },
  {
    id: 'vw_glaswueste',
    darkness: 0.05,
    weather: [['heat_shimmer', 50], ['still_noon', 35], ['sandstorm', 15]],
    fights: [
      { id: 'einschlag', draw: einschlag, size: [40, 48, 32, 36], w: 3 },
      { id: 'spiegel', draw: spiegel, size: [42, 48, 30, 35], w: 2.4 },
      { id: 'klueften', draw: klueften, size: [42, 48, 31, 36], w: 2.4 },
    ],
    elite: { id: 'scheibe', draw: scheibe, size: [40, 44, 31, 34], w: 1 },
    style: { ...STYLE, pillar: 'vw_glass_spire' },
    traps: [0, 0],
    shards: [4, 7],
    landmarks: [IMPACT, BURNING_LENS],
    scenes: [SPLINTERS, GLASSED_WAGON, GRAVE_ROW],
    cover: [SPIRES, LENS, OBELISK, STUMPS],
    coverArea: 105,
    backdrop: GLASS,
    soft: ['vw_gold_tablet', 'vw_dune_ridge', 'bones'],
    solid: ['vw_glass_spire'],
    growth: 0.45,
    breakables: ['vw_glass_spire', 'vw_urn_scroll'],
    warm: DUSK,
    glow: TEAL,
    urns: [0, 0],
    drifts: 0.3,
  },
];

export const themeOf = (id: string): VwTheme => VW_THEMES.find((t) => t.id === id) ?? VW_THEMES[0];

/** Which theme a layer of an expedition shows (layers are counted from 1). */
export function themeFor(expedition: string | undefined, layer: number | undefined, layers: number | undefined): readonly (readonly [string, number])[] {
  const l = layer ?? 0;
  const n = layers ?? 0;
  if (expedition === 'vw_exp1') return n > 0 && l > n - 3 && l < n ? [['vw_grabkammern', 1]] : l > n * 0.45 ? [['vw_begrabene_stadt', 3], ['vw_duenenmeer', 1]] : [['vw_duenenmeer', 4], ['vw_begrabene_stadt', 1]];
  if (expedition === 'vw_exp2') return l > n * 0.45 ? [['vw_stundenarchiv', 4], ['vw_grabkammern', 1]] : [['vw_grabkammern', 4], ['vw_begrabene_stadt', 1]];
  if (expedition === 'vw_exp3') return l > 5 ? [['vw_stundenarchiv', 1]] : [['vw_glaswueste', 1]];
  return VW_THEMES.map((t) => [t.id, 1] as const);
}
