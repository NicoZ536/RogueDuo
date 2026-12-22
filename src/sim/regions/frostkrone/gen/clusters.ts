/** Composed groups of props: landmarks, small scenes, cover. Player-facing nothing, but each tells one sentence. */
import { FRONT, circle, type Cluster } from '../../../world/dressing';

const FIRE = 0xffa35a;
const ICE = 0x9fd8f0;
const PALE = 0xcfe6ff;

// ── landmarks ────────────────────────────────────────────────────────────────
/** The wyrm that lay down here before the last one. */
export const WYRM_GRAVE: Cluster = {
  r: 3.6,
  parts: [{ def: 'fk_wyrm_bones', x: 0, y: 0, scale: 1.7, rot: 0.3 }, { def: 'fk_wyrm_bones', x: 3.4, y: 0.9, scale: 0.8, rot: 1.2 }, { def: 'fk_frost_crystal', x: -2.8, y: 1.2 }, { def: 'fk_snow_drift', x: -1, y: 1.9, scale: 1.3 }, { def: 'fk_snow_drift', x: 1.8, y: 2 }],
  light: { color: ICE, intensity: 0.9, radius: 8, z: 1.6 },
};
/** Signal post of the pass: cairn, banners, a pine that has stood through everything. */
export const SIGNAL_POST: Cluster = {
  r: 3.2,
  parts: [{ def: 'fk_rock_frost', x: 0, y: 0, scale: 1.7 }, { def: 'fk_banner_hochfirn', x: -1.7, y: -0.6, rot: FRONT }, { def: 'fk_banner_hochfirn', x: 1.7, y: -0.6, rot: FRONT }, { def: 'fk_pine_frozen', x: 2.6, y: 0.8, scale: 1.3 }, { def: 'fk_rock_frost', x: -2.2, y: 0.9, scale: 0.8 }, { def: 'fk_snow_drift', x: 0.4, y: 1.9, scale: 1.2 }],
  light: { color: PALE, intensity: 0.8, radius: 8, z: 2.6 },
};
/** A heart of ice that has grown out of the glacier. */
export const ICE_HEART: Cluster = {
  r: 3,
  parts: [{ def: 'fk_ice_pillar', x: 0, y: 0, scale: 1.7 }, ...circle('fk_frost_crystal', 4, 2.6, { from: 0.5, scale: 1, p: 0.9 }), { def: 'fk_ice_pillar', x: 1.9, y: -1.2, scale: 0.9 }, { def: 'fk_snow_drift', x: -1.4, y: 1.6 }],
  light: { color: ICE, intensity: 1.4, radius: 10, z: 2 },
};
/** The king on his plinth, two guards who have not been relieved. */
export const KING: Cluster = {
  r: 3,
  parts: [{ def: 'fk_statue_king', x: 0, y: -0.4, scale: 1.55, rot: FRONT }, { def: 'fk_banner_hochfirn', x: -2.3, y: -0.8, rot: FRONT }, { def: 'fk_banner_hochfirn', x: 2.3, y: -0.8, rot: FRONT }, { def: 'fk_frozen_figure', x: -2, y: 1.3, rot: FRONT }, { def: 'fk_frozen_figure', x: 2, y: 1.3, rot: FRONT }],
  light: { color: PALE, intensity: 1, radius: 9, z: 3 },
};
/** A pillar that holds up nothing any more, with somebody inside. */
export const PRISON_PILLAR: Cluster = {
  r: 3,
  parts: [{ def: 'fk_ice_pillar_cracked', x: 0, y: 0, scale: 1.5 }, { def: 'fk_weapon_rack_frozen', x: -2.8, y: 0.4 }, { def: 'fk_frozen_figure', x: 2.2, y: 0.9, rot: Math.PI }, { def: 'fk_icicle_cluster', x: 1.4, y: 2.2 }],
  light: { color: ICE, intensity: 1.2, radius: 9, z: 2.2 },
};
/** The tomb in the middle: the lid stays closed. */
export const TOMB: Cluster = {
  r: 2.6,
  parts: [{ def: 'fk_sarcophagus', x: 0, y: 0, scale: 1.35, rot: 0 }, { def: 'fk_frozen_figure', x: 0, y: 2.4, rot: -FRONT }, { def: 'fk_lantern_procession', x: -2.3, y: -0.8 }, { def: 'fk_lantern_procession', x: 2.3, y: -0.8 }],
  light: { color: PALE, intensity: 1.2, radius: 9, z: 1.8 },
};
/** Around the bier (which belongs to the drawing). */
export const BIER_LIGHT: Cluster = {
  r: 2.6,
  parts: [{ def: 'fk_snow_drift', x: 0, y: 2.4 }, { def: 'fk_lantern_procession', x: 0.2, y: -2.6 }],
  light: { color: FIRE, intensity: 0.9, radius: 7, z: 1.4, flicker: 0.1 },
};

// ── little scenes ────────────────────────────────────────────────────────────
/** A sled that ran out of road. */
export const LOST_SLED: Cluster = { r: 2, w: 2, parts: [{ def: 'fk_sled_wreck', x: 0, y: 0, rot: 0.4 }, { def: 'crate', x: 1.6, y: 0.8 }, { def: 'fk_snow_drift', x: -1.2, y: 1 }, { def: 'fk_frozen_figure', x: -1.7, y: -0.7, rot: 0.2, p: 0.6 }] };
/** Two who sat down for a moment. */
export const RESTING: Cluster = { r: 2, w: 1.6, parts: [{ def: 'fk_frozen_figure', x: -0.7, y: -0.6, rot: 0.4, scale: 0.9 }, { def: 'fk_frozen_figure', x: 0.8, y: -0.5, rot: Math.PI - 0.4, scale: 0.9 }, { def: 'fk_rock_frost', x: 0.1, y: -1.7, scale: 0.7 }, { def: 'fk_snow_drift', x: 0, y: 0.8 }] };
export const PINE_SHELTER: Cluster = { r: 2.2, w: 1.6, parts: [{ def: 'fk_pine_frozen', x: -0.9, y: -0.6, scale: 1.2 }, { def: 'fk_pine_frozen', x: 0.8, y: -0.9 }, { def: 'fk_snow_drift', x: 0.2, y: 0.7, scale: 1.2 }, { def: 'urn', x: 1.4, y: 0.4, p: 0.6 }] };
export const CRYSTAL_NEST: Cluster = { r: 1.9, w: 1.6, parts: [{ def: 'fk_frost_crystal', x: -0.8, y: -0.5 }, { def: 'fk_frost_crystal', x: 0.7, y: -0.7, scale: 0.8 }, { def: 'fk_snow_drift', x: 0, y: 0.9 }, { def: 'bones', x: 1.2, y: 0.6 }] };
/** The armourer's corner. */
export const ARMOURY: Cluster = { r: 2, w: 2, parts: [{ def: 'fk_weapon_rack_frozen', x: -1.1, y: -1, rot: FRONT }, { def: 'fk_weapon_rack_frozen', x: 0.9, y: -1.1, rot: FRONT }, { def: 'crate', x: 1.6, y: 0.4 }, { def: 'fk_banner_hochfirn', x: 0, y: -1.7, rot: FRONT }] };
/** A guard who brought his own candle. */
export const VIGIL: Cluster = { r: 1.9, w: 1.6, parts: [{ def: 'fk_frozen_figure', x: 0, y: -0.7, rot: FRONT }, { def: 'fk_lantern_procession', x: 1.1, y: -0.5 }, { def: 'urn', x: -1.2, y: -0.3 }, { def: 'urn', x: -1.5, y: 0.6, p: 0.7 }] };
export const MOURNERS: Cluster = { r: 2.1, w: 1.8, parts: [{ def: 'fk_sarcophagus', x: 0, y: -0.9, scale: 0.85, rot: 0 }, { def: 'fk_frozen_figure', x: -0.9, y: 0.9, rot: -FRONT }, { def: 'fk_frozen_figure', x: 0.8, y: 1, rot: -FRONT }] };

// ── cover ────────────────────────────────────────────────────────────────────
export const BOULDERS: Cluster = { r: 1.9, w: 3, spin: true, parts: [{ def: 'fk_rock_frost', x: 0, y: 0, scale: 1.15 }, { def: 'fk_rock_frost', x: 1.6, y: 0.5, scale: 0.75, p: 0.7 }, { def: 'fk_snow_drift', x: -1.1, y: 0.8 }] };
export const PINES: Cluster = { r: 1.8, w: 2.4, spin: true, parts: [{ def: 'fk_pine_frozen', x: 0, y: 0, scale: 1.1 }, { def: 'fk_pine_frozen', x: 1.3, y: 0.7, scale: 0.8, p: 0.6 }, { def: 'fk_snow_drift', x: -0.8, y: 0.7 }] };
export const SPIRES: Cluster = { r: 1.8, w: 2.2, parts: [{ def: 'fk_ice_pillar', x: 0, y: 0 }, { def: 'fk_frost_crystal', x: 1.4, y: 0.6, p: 0.6 }, { def: 'fk_snow_drift', x: -0.9, y: 0.9 }] };
export const CRYSTALS: Cluster = { r: 1.6, w: 1.4, parts: [{ def: 'fk_frost_crystal', x: 0, y: 0 }, { def: 'fk_frost_crystal', x: 1.2, y: 0.4, scale: 0.8, p: 0.6 }] };
export const WRECK: Cluster = { r: 1.8, w: 1.2, spin: true, parts: [{ def: 'fk_sled_wreck', x: 0, y: 0 }, { def: 'crate', x: 1.6, y: 0.5, p: 0.7 }, { def: 'fk_snow_drift', x: -1, y: 0.9 }] };
export const GUARD: Cluster = { r: 1.6, w: 1.6, parts: [{ def: 'fk_ice_pillar', x: 0, y: 0 }, { def: 'fk_frozen_figure', x: 1.7, y: 0.5, rot: FRONT, p: 0.8 }] };
export const CRACKED: Cluster = { r: 1.7, w: 1.6, parts: [{ def: 'fk_ice_pillar_cracked', x: 0, y: 0 }, { def: 'fk_icicle_cluster', x: 1.6, y: 0.4, p: 0.5 }] };
export const RACKS: Cluster = { r: 1.7, w: 1.4, parts: [{ def: 'fk_weapon_rack_frozen', x: -0.8, y: 0, rot: FRONT }, { def: 'fk_weapon_rack_frozen', x: 1, y: 0.2, rot: FRONT, p: 0.6 }, { def: 'crate', x: 0.2, y: 1.2, p: 0.6 }] };
export const ICICLES: Cluster = { r: 1.6, w: 1.4, parts: [{ def: 'fk_icicle_cluster', x: 0, y: 0 }, { def: 'fk_icicle_cluster', x: 1.4, y: 0.7, p: 0.7 }] };
export const COFFINS: Cluster = { r: 1.9, w: 1.6, parts: [{ def: 'fk_sarcophagus', x: 0, y: 0, scale: 0.95, rot: 0 }, { def: 'urn', x: 1.7, y: 0.3 }, { def: 'urn', x: -1.7, y: 0.4, p: 0.6 }] };
