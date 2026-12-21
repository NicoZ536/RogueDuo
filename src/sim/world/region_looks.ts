/**
 * Looks of the regions that use the generic generator ('gen_generic'): one ThemeLook per RegionDef.themes entry.
 * Compositions, clusters and hazards follow docs/regions/<region>.md where the generic pipeline can express
 * them; mechanics that need their own generator (rails, flooding cycles, moving platforms …) are not covered.
 * Only props of the region's kit (src/data/content/world/<region>/props.ts) and the generic props are used.
 */
import { Tile } from '../api';
import { FRONT, circle, type Cluster, type ClusterPart } from './dressing';
import { addHazard } from './grid';
import type { ThemeLook } from './regiongen';
import type { RoomBuilder } from './roomgen';
import { DEFAULT_STYLE } from './staging';
import { hitsAny } from './toolkit';

type Light = NonNullable<Cluster['light']>;
const lit = (color: number, intensity = 1, radius = 7, z = 1.6, flicker = 0.12): Light => ({ color, intensity, radius, z, flicker });
const p = (def: string, x: number, y: number, o: Partial<ClusterPart> = {}): ClusterPart => ({ def, x, y, ...o });
const F = FRONT;

/** One room-wide strike hazard (ember rain, seal cracks); only active in fights. */
function roomWide(b: RoomBuilder, def: string): void {
  addHazard(b.l, def, 'circle', b.l.w / 2, b.l.h / 2, 0, { phase: b.rng.range(0, 3) });
}

/** A pair of teleport fields on two far-apart areas (a shortcut, never the only way). */
function teleportPair(b: RoomBuilder, def: string, r: number): void {
  if (!b.plan) return;
  const spots = b.plan.areas.filter((a) => (a.role === 'glade' || a.role === 'nook') && b.mask[Math.floor(a.y) * b.l.w + Math.floor(a.x)] === 1 && !hitsAny(b.fair, a.x, a.y, r + 0.6));
  if (spots.length < 2) return;
  let best: [number, number] = [0, 1];
  let far = 0;
  for (let i = 0; i < spots.length; i++) {
    for (let k = i + 1; k < spots.length; k++) {
      const d = Math.hypot(spots[i].x - spots[k].x, spots[i].y - spots[k].y);
      if (d > far) {
        far = d;
        best = [i, k];
      }
    }
  }
  if (far < 12) return;
  const glyph = b.rng.int(0, 5);
  for (const i of best) addHazard(b.l, def, 'circle', spots[i].x, spots[i].y, r, { phase: glyph });
}

// ─────────────────────────────────────────────────────────────────────────────
// Aschelande
// ─────────────────────────────────────────────────────────────────────────────
const EMBER = 0xff8a3c;
const SWORDS: Cluster = { r: 2.6, w: 3, parts: [p('al_sword_row', -1.8, 0, { rot: F }), p('al_sword_row', 0, 0.1, { rot: F }), p('al_sword_row', 1.8, 0, { rot: F, p: 0.7 }), p('al_sword_hilt', -0.6, 1.1), p('al_sword_hilt', 1, 1.3)] };
const BASALT: Cluster = { r: 2, w: 3, parts: [p('al_basalt_column', 0, 0), p('al_basalt_column_broken', 1.5, 0.4), p('al_basalt_column_broken', -1.4, 0.6, { p: 0.6, scale: 0.8 }), p('al_ash_dune', 0.3, 1.3)] };
const OBSIDIAN: Cluster = { r: 1.9, w: 2, light: lit(EMBER, 0.6, 4, 0.6), parts: [p('al_obsidian_spire', 0, 0, { scale: 1.2 }), p('al_obsidian_spire', 1.3, 0.6, { scale: 0.7 }), p('al_lava_crust', -0.8, 0.9)] };
const WRECK: Cluster = { r: 4, w: 2, parts: [p('al_siege_wreck', 0, 0, { scale: 1.2 }), p('al_war_banner', -2.8, 0.4, { rot: F }), p('al_sword_hilt', 2.4, 1.2), p('al_sword_hilt', 1.4, 2.4), p('bones', -1.6, 2.2), p('al_tally_stone', 3, -0.6)] };
const PYRE: Cluster = { r: 3.4, w: 2, light: lit(EMBER, 1.5, 10, 1.6, 0.3), floor: { tile: Tile.FloorAlt, r: 2.6 }, parts: [p('al_pyre', 0, 0, { scale: 1.2 }), ...circle('al_sword_hilt', 8, 2.6), p('al_war_banner', -3, -1, { rot: F }), p('al_war_banner', 3, -1, { rot: F })] };
const RANK: Cluster = { r: 3.4, w: 1, parts: [p('al_hollow_rank', 0, 0), p('al_tally_stone', -2.4, 0.6), p('al_war_banner', 2.2, -0.4, { rot: F }), p('al_ash_dune', 0, 1.8)] };
const FORGE: Cluster = { r: 3, light: lit(EMBER, 1.4, 9, 1.4, 0.25), parts: [p('al_forge_furnace', 0, -1.6, { rot: F }), p('al_anvil', -1.6, 0.4), p('al_anvil', 1.7, 0.2, { p: 0.6 }), p('al_ember_brazier', 2.5, -1.2)] };
const CHAINS: Cluster = { r: 2.2, w: 2, parts: [p('al_chain_link', 0, 0, { rot: 0.4 }), p('al_chain_link', 2.1, 0.5, { rot: 1.8, p: 0.6 })] };
const MOLD: Cluster = { r: 4.8, w: 2, light: lit(EMBER, 1.3, 10, 2), parts: [p('al_chain_mold', 0, 0, { scale: 0.9 })] };
const TALLY: Cluster = { r: 2.3, light: lit(EMBER, 0.8, 6), parts: [p('al_tally_stone', -1.5, -1.3), p('al_tally_stone', 0, -1.6), p('al_tally_stone', 1.5, -1.3), p('al_ember_brazier', 2.3, -0.4), p('bones', -0.8, 0.2)] };
const ASH_CAMP: Cluster = { r: 2.6, light: lit(0xff9a4a, 1.1, 7, 0.8, 0.3), parts: [p('campfire', 0, 0.4), p('tent', -2, -1.2, { rot: 0.6 }), p('crate', 1.6, -1.2), p('al_war_banner', 2.4, -1.5, { rot: F }), p('bones', 1, 1.2)] };
const AL_BASE = {
  style: { ...DEFAULT_STYLE, light: 0xffb070, accent: EMBER, pillar: 'al_basalt_column_broken', statue: 'al_tally_stone', lantern: 'al_ember_brazier', clutter: ['urn', 'crate'], decor: ['al_sword_hilt', 'al_ash_dune', 'bones'] },
  sea: Tile.Lava,
  backdrop: { tall: ['al_basalt_column', 'al_obsidian_spire', 'al_charred_tree'], low: ['al_basalt_column_broken', 'al_ash_dune', 'al_lava_crust'], chance: 0.42 },
  fringe: { soft: ['al_ash_dune', 'al_ash_dune', 'al_sword_hilt', 'bones', 'al_lava_crust'], solid: ['al_basalt_column_broken', 'al_tally_stone'], density: 0.75, max: 75 },
  cover: [SWORDS, BASALT, OBSIDIAN],
  landmarks: [WRECK, PYRE, RANK],
  vignettes: [ASH_CAMP, TALLY, FORGE],
  lamp: 'al_ember_brazier',
  lampColor: EMBER,
  glow: 'al_lava_crust',
  glowColor: EMBER,
  breakables: ['urn', 'crate', 'al_slag_heap'],
  explosive: { def: 'al_powder_keg', max: 3 },
  hazards: [{ def: 'hz_geyser', count: [1, 3], radius: [2.2, 2.2] }],
} satisfies Partial<ThemeLook>;

const ASCHELANDE: ThemeLook[] = [
  { ...AL_BASE, id: 'al_aschefeld', shapes: [['ring', 3], ['twin', 3], ['crescent', 1]], cover: [{ ...SWORDS, w: 6 }, OBSIDIAN], patches: 0.3, extra: (b, calm) => void (!calm && b.l.weather === 'ember_rain' && roomWide(b, 'hz_ember_rain')) },
  { ...AL_BASE, id: 'al_lavastrom', shapes: [['ravine', 5], ['crescent', 3]], cover: [BASALT, OBSIDIAN], pools: { tile: Tile.Lava, count: [1, 2], size: [1.4, 2.2] } },
  { ...AL_BASE, id: 'al_glutwerke', square: true, rough: 0.8, weather: ['heat_haze', 'ash_fall'], shapes: [['halls', 5], ['courtyard', 1]], cover: [CHAINS, BASALT], landmarks: [PYRE, MOLD], vignettes: [FORGE, TALLY], pools: { tile: Tile.Lava, count: [1, 2], size: [1.3, 1.9] } },
  { ...AL_BASE, id: 'al_kettenschmiede', square: true, rough: 0.8, weather: ['heat_haze', 'ash_fall'], shapes: [['halls', 3], ['twin', 1]], cover: [CHAINS, BASALT], landmarks: [MOLD], vignettes: [FORGE, TALLY] },
  { ...AL_BASE, id: 'al_scheiterfeste', shapes: [['courtyard', 5], ['fork', 2]], rough: 1.1, landmarks: [PYRE, RANK], cover: [SWORDS, BASALT], hazards: [{ def: 'hz_geyser', count: [1, 2], radius: [2.2, 2.2] }] },
];

// ─────────────────────────────────────────────────────────────────────────────
// Das versunkene Königreich
// ─────────────────────────────────────────────────────────────────────────────
const SUNGLASS = 0xffd98a;
const LAKE = 0x7fd4ff;
const COLUMNS: Cluster = { r: 2.1, w: 3, parts: [p('vr_column_verdigris', 0, 0), p('vr_column_broken', 2.1, 0.5), p('vr_kelp', 0.8, 0.9), p('vr_shell_heap', -1, 0.8)] };
const CORAL: Cluster = { r: 1.9, w: 3, spin: true, light: lit(LAKE, 0.6, 4, 0.6), parts: [p('vr_statue_coral', 0, 0), p('vr_coral_cluster', 1.5, 0.5), p('vr_coral_cluster', -1.2, 0.8, { p: 0.6 }), p('vr_kelp', 0.3, 1.2)] };
const BOAT: Cluster = { r: 2.3, w: 2, spin: true, parts: [p('vr_boat_wreck', 0, 0), p('vr_amphora', 1.9, 0.4), p('vr_amphora', 1.6, 1.1, { p: 0.6 }), p('vr_kelp', -1.6, 0.8)] };
const COURT_SEATS: Cluster = { r: 2.2, w: 2, parts: [p('vr_bench_court', -1.2, 0, { rot: F }), p('vr_hollow_courtier', 0.5, 0.1, { rot: F }), p('vr_bench_court', 2, 0.1, { rot: F, p: 0.6 }), p('vr_shell_heap', 0, 1)] };
const BELL: Cluster = { r: 3, w: 2, light: lit(LAKE, 1.1, 8, 2), floor: { tile: Tile.FloorAlt, r: 2.4 }, parts: [p('vr_bell', 0, 0, { scale: 1.5 }), ...circle('vr_column_broken', 4, 2.8, { from: 0.8, p: 0.8 }), p('vr_kelp', 1.2, 1.2)] };
const DRY_FOUNTAIN: Cluster = { r: 3.4, w: 3, light: lit(SUNGLASS, 1, 8), floor: { tile: Tile.FloorAlt, r: 3 }, parts: [p('vr_fountain_dry', 0, 0, { scale: 1.2 }), p('vr_bronze_statue', -3, -0.6, { rot: F }), p('vr_bronze_statue', 3, -0.6, { rot: F }), p('vr_shell_heap', 1.6, 1.8), p('vr_kelp', -1.4, 1.9)] };
const CHANDELIER: Cluster = { r: 2.8, w: 1, light: lit(SUNGLASS, 1.2, 8, 0.8), parts: [p('vr_chandelier_fallen', 0, 0, { scale: 1.4 }), p('vr_hollow_courtier', -2.2, 0.4), p('vr_hollow_courtier', 2.1, 0.8), p('vr_banner_elar', 0, -2, { rot: F })] };
const SLUICE: Cluster = { r: 2.6, light: lit(SUNGLASS, 0.9, 6), parts: [p('vr_sluice_wheel', 0, -1.5, { rot: F }), p('vr_pipe_conduit', -1.9, -1.4), p('vr_pipe_conduit', 1.9, -1.4), p('vr_amphora', -1.1, 0.2), p('vr_sunglass_lamp', 2.3, 0)] };
const TREASURE_DROWNED: Cluster = { r: 2.2, light: lit(SUNGLASS, 0.8, 5), parts: [p('vr_amphora', -1.4, -1), p('vr_amphora', -0.7, -1.4), p('vr_treasure_coffer', 1.1, -1.2, { p: 0.35 }), p('vr_shell_heap', 0.1, -0.7), p('vr_banner_elar', 1.9, -1.6, { rot: F })] };
const VR_BASE = {
  style: { ...DEFAULT_STYLE, light: SUNGLASS, accent: LAKE, pillar: 'vr_column_broken', statue: 'vr_bronze_statue', lantern: 'vr_sunglass_lamp', clutter: ['vr_amphora', 'crate'], decor: ['vr_kelp', 'vr_shell_heap'] },
  sea: Tile.Water,
  backdrop: { tall: ['vr_column_verdigris', 'vr_statue_coral', 'vr_bronze_statue'], low: ['vr_kelp', 'vr_shell_heap', 'vr_column_broken'], chance: 0.36 },
  fringe: { soft: ['vr_kelp', 'vr_kelp', 'vr_shell_heap'], solid: ['vr_column_broken', 'vr_bridge_rail'], density: 0.85, max: 80 },
  cover: [COLUMNS, CORAL, BOAT],
  landmarks: [DRY_FOUNTAIN, BELL],
  vignettes: [SLUICE, TREASURE_DROWNED, COURT_SEATS],
  lamp: 'vr_sunglass_lamp',
  lampColor: SUNGLASS,
  glow: 'vr_shell_heap',
  glowColor: LAKE,
  breakables: ['vr_amphora', 'vr_amphora', 'vr_coral_cluster'],
  explosive: { def: 'vr_sunglass_capacitor', max: 2 },
  pools: { tile: Tile.Water, count: [2, 4], size: [1.8, 3] },
  hazards: [{ def: 'hz_electrified_water', count: [1, 2], radius: [2.4, 3.2], where: 'pool', chance: 0.6 }],
} satisfies Partial<ThemeLook>;
const VERSUNKEN: ThemeLook[] = [
  { ...VR_BASE, id: 'vr_kronschleusen', shapes: [['ravine', 5], ['isles', 2]], sea: Tile.Pit, landmarks: [BELL, DRY_FOUNTAIN] },
  { ...VR_BASE, id: 'vr_ertrunkene_gassen', square: true, rough: 1, shapes: [['halls', 3], ['fork', 2], ['courtyard', 2]], cover: [BOAT, COLUMNS] },
  { ...VR_BASE, id: 'vr_hofgaerten', shapes: [['courtyard', 3], ['crescent', 3], ['ring', 2]], cover: [CORAL, COURT_SEATS, COLUMNS], patches: 0.35 },
  { ...VR_BASE, id: 'vr_kanalwerk', square: true, rough: 0.8, shapes: [['ravine', 3], ['halls', 3]], vignettes: [SLUICE, TREASURE_DROWNED] },
  { ...VR_BASE, id: 'vr_thronhalle', square: true, rough: 0.8, shapes: [['halls', 3], ['courtyard', 3]], cover: [COURT_SEATS, COLUMNS], landmarks: [CHANDELIER, DRY_FOUNTAIN], pools: { tile: Tile.Water, count: [1, 2], size: [1.6, 2.4] } },
];

// ─────────────────────────────────────────────────────────────────────────────
// Frostkrone
// ─────────────────────────────────────────────────────────────────────────────
const ICE = 0x9fe0ff;
const FLAME = 0xffa04a;
const ICE_PILLARS: Cluster = { r: 2.2, w: 3, light: lit(ICE, 0.6, 4.5, 1), parts: [p('fk_ice_pillar', 0, 0), p('fk_ice_pillar_cracked', 2.2, 0.6, { p: 0.6 }), p('fk_snow_drift', -1.1, 0.9), p('fk_snow_drift', 1.1, 1.2)] };
const FROST_ROCKS: Cluster = { r: 2, w: 3, spin: true, parts: [p('fk_rock_frost', 0, 0, { scale: 1.15 }), p('fk_rock_frost', 1.7, 0.5, { scale: 0.65 }), p('fk_snow_drift', -1.2, 0.8)] };
const SLED: Cluster = { r: 2.2, w: 2, parts: [p('fk_sled_wreck', 0, 0), p('fk_frozen_figure', 1.9, 0.3), p('fk_weapon_rack_frozen', -2, 0.3, { p: 0.5 }), p('fk_snow_drift', 0.4, 1.3)] };
const FROZEN_MARCH: Cluster = { r: 3.6, w: 3, light: lit(FLAME, 0.9, 7, 1.6), parts: [p('fk_bier_empty', 0, 0, { rot: F }), p('fk_frozen_figure', -1.8, -0.4), p('fk_frozen_figure', 1.8, -0.4), p('fk_frozen_figure', -2.6, 1.2), p('fk_frozen_figure', 2.7, 1), p('fk_lantern_procession', 0, -1.8), p('fk_banner_hochfirn', -3.2, -1.2, { rot: F })] };
const KING: Cluster = { r: 3.4, w: 2, light: lit(ICE, 1.1, 8, 2.4), floor: { tile: Tile.FloorAlt, r: 2.6 }, parts: [p('fk_statue_king', 0, 0, { scale: 1.3, rot: F }), p('fk_brazier', -2.6, 0.8), p('fk_brazier', 2.6, 0.8), p('fk_banner_hochfirn', -1.6, -1.2, { rot: F }), p('fk_banner_hochfirn', 1.6, -1.2, { rot: F })] };
const WYRM_BONES: Cluster = { r: 3.2, w: 2, parts: [p('fk_wyrm_bones', 0, 0, { scale: 1.4 }), p('fk_wyrm_bones', 3, 0.7, { scale: 0.8 }), p('bones', -1.8, 1.4), p('fk_snow_drift', 1.4, 1.8)] };
const CRYPT: Cluster = { r: 2.6, light: lit(ICE, 0.9, 6), parts: [p('fk_sarcophagus', 0, -1.4, { rot: F }), p('fk_brazier', -2.1, -0.8), p('fk_banner_hochfirn', 2, -1.6, { rot: F }), p('fk_snow_drift', 1.1, 0.4)] };
const FROST_CAMP: Cluster = { r: 2.6, light: lit(FLAME, 1.2, 7, 0.8, 0.3), parts: [p('campfire', 0, 0.4), p('tent', -2, -1.2, { rot: 0.6 }), p('fk_sled_wreck', 2, -1.2), p('crate', 0.4, -1.8), p('fk_snow_drift', -1, 1.6)] };
const CRYSTALS: Cluster = { r: 2.2, light: lit(ICE, 1, 6, 0.8), parts: [p('fk_frost_crystal', -1.1, -0.9), p('fk_frost_crystal', 1, -1.1), p('fk_icicle_cluster', 0.1, 0.9, { p: 0.6 }), ...circle('fk_snow_drift', 4, 1.9)] };
const FK_BASE = {
  style: { ...DEFAULT_STYLE, light: FLAME, accent: ICE, pillar: 'fk_ice_pillar', statue: 'fk_statue_king', lantern: 'fk_brazier', clutter: ['urn', 'crate'], decor: ['fk_snow_drift', 'bones'] },
  sea: Tile.Pit,
  backdrop: { tall: ['fk_pine_frozen', 'fk_pine_frozen', 'fk_ice_pillar', 'fk_rock_frost'], low: ['fk_snow_drift', 'fk_rock_frost', 'fk_snow_drift'], chance: 0.44 },
  fringe: { soft: ['fk_snow_drift', 'fk_snow_drift', 'bones'], solid: ['fk_rock_frost'], density: 0.75, max: 75 },
  cover: [ICE_PILLARS, FROST_ROCKS, SLED],
  landmarks: [FROZEN_MARCH, WYRM_BONES, KING],
  vignettes: [FROST_CAMP, CRYPT, CRYSTALS],
  lamp: 'fk_brazier',
  lampColor: FLAME,
  glow: 'fk_snow_drift',
  glowColor: ICE,
  breakables: ['crate', 'urn', 'fk_weapon_rack_frozen'],
  explosive: { def: 'fk_frost_crystal', max: 3 },
  pools: { tile: Tile.Ice, count: [2, 4], size: [2.4, 4] },
  hazards: [{ def: 'hz_freeze_zone', count: [1, 2], radius: [2.2, 2.6] }],
} satisfies Partial<ThemeLook>;
const FROSTKRONE: ThemeLook[] = [
  { ...FK_BASE, id: 'fk_nordpass', shapes: [['trail', 3], ['fork', 2], ['ravine', 2]] },
  { ...FK_BASE, id: 'fk_gefrorener_zug', shapes: [['twin', 3], ['ring', 3]], landmarks: [FROZEN_MARCH], cover: [SLED, FROST_ROCKS] },
  { ...FK_BASE, id: 'fk_gletscherspalte', shapes: [['ravine', 4], ['isles', 2], ['crescent', 2]], crumble: 0.12, cover: [ICE_PILLARS, FROST_ROCKS] },
  { ...FK_BASE, id: 'fk_hochfirn', square: true, rough: 0.9, shapes: [['courtyard', 4], ['halls', 3]], landmarks: [KING], vignettes: [CRYPT, CRYSTALS] },
  { ...FK_BASE, id: 'fk_stille_halle', square: true, rough: 0.7, shapes: [['halls', 4], ['courtyard', 2]], landmarks: [KING], cover: [ICE_PILLARS], vignettes: [CRYPT, CRYSTALS] },
];

// ─────────────────────────────────────────────────────────────────────────────
// Die vergessene Wüste
// ─────────────────────────────────────────────────────────────────────────────
const TURQUOISE = 0x5fe0d0;
const LAMP_OIL = 0xffc06a;
const SANDSTONE: Cluster = { r: 2.2, w: 3, parts: [p('vw_sandstone_pillar', 0, 0), p('vw_sandstone_pillar_broken', 2.2, 0.5), p('vw_dune_ridge', 0.6, 1.3)] };
const SHELVES: Cluster = { r: 2.6, w: 3, parts: [p('vw_bookshelf', -1.3, 0, { rot: F }), p('vw_bookshelf', 1.4, 0.1, { rot: F }), p('vw_scroll_heap', 0.2, 1.5), p('vw_lectern', 2.7, 1, { p: 0.6 })] };
const GLASS: Cluster = { r: 2, w: 3, light: lit(TURQUOISE, 0.7, 5, 1), parts: [p('vw_glass_spire', 0, 0), p('vw_glass_spire', 1.5, 0.6, { scale: 0.8 }), p('vw_glass_spire', -1.1, 0.8, { scale: 0.7, p: 0.6 })] };
const ROOFS: Cluster = { r: 3.2, w: 2, parts: [p('vw_roof_buried', 0, 0), p('vw_awning_tattered', 2.4, 1.2), p('vw_signpost_blank', -2.7, 0.8), p('vw_dune_ridge', 0.4, 2.4)] };
const OBELISK: Cluster = { r: 3.2, w: 3, light: lit(TURQUOISE, 1.1, 8, 2), floor: { tile: Tile.FloorAlt, r: 2.8 }, parts: [p('vw_obelisk_blank', 0, 0, { scale: 1.5 }), ...circle('vw_blank_gravestone', 6, 2.6, { from: 0.3, face: true }), p('vw_gold_tablet', 0.9, 1.2)] };
const HOURGLASS: Cluster = { r: 3, w: 2, light: lit(TURQUOISE, 1.2, 8, 1.8), parts: [p('vw_hourglass_large', 0, 0, { scale: 1.5 }), p('vw_gear_pile', -2.2, 0.6), p('vw_clockwork_servant', 2.1, 0.5), p('vw_gold_tablet', 0.6, 1.8)] };
const TOWER: Cluster = { r: 3.4, w: 2, parts: [p('vw_tower_top', 0, 0, { scale: 1.2 }), p('vw_awning_tattered', -2.4, 0.8), p('vw_dune_ridge', 1.6, 1.9), p('vw_rib_arch', 3.2, 0.6, { p: 0.6 })] };
const SCRIBE: Cluster = { r: 2.5, light: lit(LAMP_OIL, 1, 6, 1.2, 0.2), parts: [p('vw_statue_scribe', 0, -1.6, { rot: F }), p('vw_lectern', -1.4, -0.6), p('vw_scroll_heap', 1.5, -1.1), p('vw_brazier', 2.3, -0.2), p('vw_gold_tablet', 0.2, -0.3)] };
const URNS: Cluster = { r: 2.2, parts: [p('vw_urn_scroll', -1.4, -1.1), p('vw_urn_scroll', -0.5, -1.4), p('vw_urn_scroll', 0.5, -1.4), p('vw_urn_scroll', 1.4, -1.1), p('vw_brazier', 0, -0.4)] };
const CARAVAN: Cluster = { r: 2.6, light: lit(0xff9a4a, 1.1, 7, 0.8, 0.3), parts: [p('campfire', 0, 0.4), p('tent', -2, -1.2, { rot: 0.6 }), p('vw_awning_tattered', 1.8, -1), p('crate', 1.4, -1.7), p('bones', 1.2, 1.2), p('vw_signpost_blank', 2.5, 0.4)] };
const VW_BASE = {
  style: { ...DEFAULT_STYLE, light: LAMP_OIL, accent: TURQUOISE, pillar: 'vw_sandstone_pillar_broken', statue: 'vw_statue_scribe', lantern: 'vw_brazier', clutter: ['vw_urn_scroll', 'crate'], decor: ['vw_dune_ridge', 'bones', 'vw_gold_tablet'] },
  sea: Tile.Pit,
  backdrop: { tall: ['vw_sandstone_pillar', 'vw_obelisk_blank', 'vw_rib_arch'], low: ['vw_dune_ridge', 'vw_dune_ridge', 'vw_sandstone_pillar_broken', 'vw_blank_gravestone'], chance: 0.34 },
  fringe: { soft: ['vw_dune_ridge', 'vw_dune_ridge', 'bones', 'vw_awning_tattered'], solid: ['vw_sandstone_pillar_broken', 'vw_blank_gravestone', 'vw_rib_arch'], density: 0.7, max: 70 },
  cover: [SANDSTONE, ROOFS],
  landmarks: [OBELISK, TOWER],
  vignettes: [CARAVAN, SCRIBE, URNS],
  lamp: 'vw_brazier',
  lampColor: LAMP_OIL,
  glow: 'vw_gold_tablet',
  glowColor: TURQUOISE,
  breakables: ['vw_urn_scroll', 'vw_urn_scroll', 'vw_scroll_heap', 'crate'],
  explosive: { def: 'vw_glass_spire', max: 2 },
  hazards: [{ def: 'hz_quicksand', count: [1, 3], radius: [2.4, 3.2], where: 'pool' }],
  pools: { tile: Tile.Sand, count: [2, 3], size: [2.6, 3.6] },
} satisfies Partial<ThemeLook>;
const WUESTE: ThemeLook[] = [
  { ...VW_BASE, id: 'vw_duenenmeer', rough: 2.2, shapes: [['ring', 3], ['twin', 3], ['crescent', 1]] },
  { ...VW_BASE, id: 'vw_begrabene_stadt', square: true, rough: 1.3, shapes: [['fork', 3], ['courtyard', 3], ['halls', 2]], cover: [ROOFS, SANDSTONE], landmarks: [TOWER, OBELISK] },
  { ...VW_BASE, id: 'vw_grabkammern', square: true, rough: 0.7, weather: ['still_noon'], shapes: [['halls', 4], ['courtyard', 1]], vignettes: [URNS, SCRIBE], landmarks: [HOURGLASS, OBELISK], cover: [SANDSTONE], pools: undefined, hazards: [] },
  { ...VW_BASE, id: 'vw_stundenarchiv', square: true, rough: 0.7, weather: ['still_noon'], shapes: [['halls', 4], ['courtyard', 1]], cover: [SHELVES], landmarks: [HOURGLASS], vignettes: [SCRIBE, URNS], pools: undefined, hazards: [], breakables: ['vw_scroll_heap', 'vw_urn_scroll'] },
  { ...VW_BASE, id: 'vw_glaswueste', rough: 2, shapes: [['ravine', 3], ['ring', 2], ['twin', 2]], cover: [GLASS, SANDSTONE], pools: { tile: Tile.Ice, count: [1, 2], size: [2, 3] }, hazards: [], crumble: 0.08 },
];

// ─────────────────────────────────────────────────────────────────────────────
// Der Abgrund
// ─────────────────────────────────────────────────────────────────────────────
const VOID = 0xb46cff;
const MAGENTA = 0xff6ad5;
const SPIRES: Cluster = { r: 2, w: 3, spin: true, light: lit(VOID, 0.8, 5, 1.2), parts: [p('ab_crystal_spire', 0, 0, { scale: 1.1 }), p('ab_crystal_spire', 1.5, 0.5, { scale: 0.7 }), p('ab_crystal_cluster', -1.3, 0.8, { p: 0.6 }), p('ab_debris_drift', 0.4, 1.4)] };
const TILTED: Cluster = { r: 2.4, w: 3, parts: [p('ab_ruin_wall_tilted', 0, 0, { rot: F + 0.2 }), p('ab_stair_fragment', 2.2, 0.6), p('ab_debris_drift', -1.5, 0.9)] };
const MIRRORS: Cluster = { r: 2.2, w: 3, light: lit(MAGENTA, 0.6, 4.5, 1), parts: [p('ab_mirror_slab', 0, 0, { rot: F }), p('ab_mirror_broken', 2.1, 0.7), p('ab_bundring_pile', -1.2, 1, { p: 0.4 })] };
const FLOATING_ARCH: Cluster = { r: 3.4, w: 2, light: lit(VOID, 1.2, 9, 2.2), floor: { tile: Tile.FloorAlt, r: 2.8 }, parts: [p('ab_ruin_arch_floating', 0, 0, { scale: 1.3, rot: F }), p('ab_statue_inverted', -3, 0.4), p('ab_statue_inverted', 3, 0.4), p('ab_rift_tear', 0, 1.6)] };
const ANCHOR: Cluster = { r: 3.2, w: 2, light: lit(VOID, 1.1, 8, 1.6), parts: [p('ab_anchor_ring', 0, 0, { scale: 1.4 }), p('ab_chain_link_giant', 2.9, -0.4, { scale: 0.8 }), p('ab_debris_drift', -1.6, 1.6)] };
const PIPES: Cluster = { r: 2.3, light: lit(MAGENTA, 0.8, 5.5), parts: [p('ab_song_pipes', 0, -1.4, { rot: F }), p('ab_echo_bell', -1.7, -0.7), p('ab_void_lantern', 1.8, -0.8), p('ab_bundring_pile', 0.4, 0.2)] };
const GALLERY: Cluster = { r: 2.4, light: lit(MAGENTA, 0.9, 6), parts: [p('ab_mirror_slab', -1.5, -1.4, { rot: F }), p('ab_mirror_slab', 1.5, -1.4, { rot: F }), p('ab_void_lantern', 0, -1.7), p('ab_mirror_broken', 2.4, 0.3, { p: 0.5 })] };
const AB_BASE = {
  style: { ...DEFAULT_STYLE, light: 0xd9c4ff, accent: VOID, pillar: 'ab_crystal_spire', statue: 'ab_statue_inverted', lantern: 'ab_void_lantern', clutter: ['urn', 'crate'], decor: ['ab_debris_drift', 'ab_rift_tear'] },
  sea: Tile.Pit,
  backdrop: { tall: ['ab_crystal_spire', 'ab_ruin_wall_tilted', 'ab_floating_rock'], low: ['ab_floating_rock', 'ab_debris_drift', 'ab_pulpit_rail'], chance: 0.34 },
  fringe: { soft: ['ab_debris_drift', 'ab_debris_drift', 'ab_rift_tear'], solid: ['ab_floating_rock', 'ab_stair_fragment'], density: 0.6, max: 65 },
  cover: [SPIRES, TILTED],
  landmarks: [FLOATING_ARCH, ANCHOR],
  vignettes: [PIPES, GALLERY],
  lamp: 'ab_void_lantern',
  lampColor: 0xd9c4ff,
  glow: 'ab_rift_tear',
  glowColor: VOID,
  breakables: ['urn', 'crate', 'ab_crystal_cluster'],
  explosive: { def: 'ab_crystal_cluster', max: 3 },
  crumble: 0.14,
  hazards: [],
} satisfies Partial<ThemeLook>;
const ABGRUND: ThemeLook[] = [
  { ...AB_BASE, id: 'ab_rand', shapes: [['ravine', 3], ['crescent', 4]] },
  { ...AB_BASE, id: 'ab_schwebende_ruinen', shapes: [['isles', 1]], extra: (b, calm) => void (!calm && teleportPair(b, 'hz_teleport_field', 1.2)) },
  { ...AB_BASE, id: 'ab_kettengrube', shapes: [['isles', 3], ['ravine', 2]], landmarks: [ANCHOR], bridge: Tile.Bridge },
  { ...AB_BASE, id: 'ab_spiegelhalle', square: true, rough: 0.6, shapes: [['halls', 4], ['courtyard', 2]], cover: [MIRRORS, { ...SPIRES, w: 1 }], vignettes: [GALLERY], pools: { tile: Tile.Ice, count: [1, 3], size: [2, 3] }, crumble: undefined },
  { ...AB_BASE, id: 'ab_kanzel', shapes: [['crescent', 3], ['isles', 2]], landmarks: [FLOATING_ARCH], vignettes: [PIPES], cover: [TILTED, SPIRES] },
];

// ─────────────────────────────────────────────────────────────────────────────
// Finsternis
// ─────────────────────────────────────────────────────────────────────────────
const CORONA = 0xffd070;
const CRIMSON = 0xff5a5a;
const STALLS: Cluster = { r: 2.7, w: 3, parts: [p('fi_market_stall', -1.4, 0, { rot: F }), p('fi_cart', 1.7, 0.3), p('fi_bread_stall', 0.3, 1.5), p('fi_hollow_citizen', -0.2, 1.6, { p: 0.5 })] };
const BONES: Cluster = { r: 2.3, w: 3, parts: [p('fi_bone_pile', 0, 0), p('fi_bone_pile', 2.1, 0.5, { scale: 0.7, p: 0.6 }), p('bones', -1.5, 0.6), p('bones', 0.7, 1.5)] };
const SHELF_ROW: Cluster = { r: 2.9, w: 3, parts: [p('fi_register_shelf', -1.7, 0, { rot: F }), p('fi_register_shelf', 1.7, 0.1, { rot: F }), p('fi_judge_desk', 0, 2.3, { p: 0.3, rot: F })] };
const SUN_DIAL: Cluster = { r: 3.3, w: 2, light: lit(CORONA, 1.2, 9, 1.4), floor: { tile: Tile.FloorAlt, r: 3 }, parts: [p('fi_sun_dial', 0, 0, { scale: 1.3 }), ...circle('fi_ritual_brazier', 4, 2.9, { from: 0.785 }), p('fi_candle_field', 0, 1.9)] };
const BLACK_FOUNTAIN: Cluster = { r: 3.8, w: 2, light: lit(0x9a6be0, 1.2, 9, 1.4), floor: { tile: Tile.FloorAlt, r: 3.4 }, parts: [p('fi_fountain_black', 0, 0), p('fi_hollow_citizen', -3.1, 0.6), p('fi_hollow_citizen', 3.1, 0.9), p('fi_banner_black_sun', 0, -2.8, { rot: F })] };
const HEADLESS: Cluster = { r: 3, w: 2, light: lit(CRIMSON, 0.9, 7, 2), parts: [p('fi_statue_sun', 0, 0, { rot: F, scale: 1.2 }), p('fi_statue_headless', -2.9, 0.5, { rot: F }), p('fi_statue_headless', 2.9, 0.5, { rot: F }), p('fi_candle_field', 0, 1.9)] };
const CANDLES: Cluster = { r: 2.3, light: lit(CORONA, 1.1, 6.5, 0.8, 0.3), parts: [...circle('fi_candle_field', 5, 1.6), p('fi_statue_headless', 0, -1.6, { rot: F }), p('bones', 0.5, 0.2)] };
const BELL_CRACKED: Cluster = { r: 2.4, light: lit(CORONA, 0.8, 6), parts: [p('fi_cracked_bell', 0, -1.3), p('fi_corona_shard', -1.8, -0.7, { p: 0.6 }), p('fi_lantern_post', 1.9, -1), p('fi_banner_black_sun', -1.3, -1.9, { rot: F })] };
const FI_BASE = {
  style: { ...DEFAULT_STYLE, light: CORONA, accent: 0x9a6be0, pillar: 'fi_statue_headless', statue: 'fi_statue_sun', lantern: 'fi_lantern_post', clutter: ['urn', 'crate'], decor: ['fi_candle_field', 'bones'] },
  sea: Tile.Pit,
  backdrop: { tall: ['fi_bone_arch', 'fi_statue_headless', 'fi_chain_anchor'], low: ['bones', 'fi_candle_field', 'fi_ritual_brazier'], chance: 0.32 },
  fringe: { soft: ['bones', 'fi_candle_field', 'fi_banner_black_sun'], solid: ['fi_ritual_brazier', 'fi_statue_headless'], density: 0.55, max: 60 },
  cover: [STALLS, BONES],
  landmarks: [BLACK_FOUNTAIN, SUN_DIAL, HEADLESS],
  vignettes: [CANDLES, BELL_CRACKED],
  lamp: 'fi_lantern_post',
  lampColor: CORONA,
  glow: 'fi_candle_field',
  glowColor: CORONA,
  breakables: ['urn', 'crate', 'fi_corona_shard'],
  explosive: { def: 'fi_void_growth', max: 3 },
  hazards: [],
} satisfies Partial<ThemeLook>;
const FINSTERNIS: ThemeLook[] = [
  { ...FI_BASE, id: 'fi_auren_gassen', square: true, rough: 1, shapes: [['fork', 3], ['halls', 3]], cover: [STALLS] },
  { ...FI_BASE, id: 'fi_richthof', square: true, rough: 0.7, shapes: [['halls', 3], ['courtyard', 2]], cover: [SHELF_ROW], landmarks: [HEADLESS] },
  { ...FI_BASE, id: 'fi_knochenfeld', rough: 2.1, shapes: [['ring', 3], ['twin', 3]], cover: [BONES] },
  { ...FI_BASE, id: 'fi_sonnenhof', square: true, rough: 0.8, shapes: [['courtyard', 4], ['ring', 1]], landmarks: [SUN_DIAL], cover: [BONES, SHELF_ROW] },
  { ...FI_BASE, id: 'fi_schwelle', shapes: [['isles', 4], ['ravine', 1]], crumble: 0.06, extra: (b, calm) => void (!calm && roomWide(b, 'hz_seal_fracture')) },
];

export const REGION_LOOKS: Readonly<Record<string, readonly ThemeLook[]>> = {
  aschelande: ASCHELANDE,
  versunkenes_reich: VERSUNKEN,
  frostkrone: FROSTKRONE,
  vergessene_wueste: WUESTE,
  abgrund: ABGRUND,
  finsternis: FINSTERNIS,
};
