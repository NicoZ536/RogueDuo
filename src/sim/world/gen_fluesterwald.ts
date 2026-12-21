/**
 * Flüsterwald room generator ('gen_fluesterwald'): five looks on the shared composition pipeline.
 *   lichtung     sunken glades around giant stumps and stone circles, poison blossoms
 *   tempelruine  overgrown courts and halls of the old kings, statues, broken walls
 *   dunkelhain   darkness 1, dead trees and bramble thickets that can be hacked open, hidden side paths
 *   wurzelpfad   winding chain of glades with shortcuts, sink holes bridged by roots, grasping roots
 *   sumpf        shallow lakes and islands, spore clouds
 * Uses exactly the prop / hazard / interactable ids fixed in docs/CONTENT_IDS.md.
 */
import { Tile } from '../api';
import { FRONT, circle, type Cluster } from './dressing';
import { addHazard, addLight, addProp } from './grid';
import { makeRegionGen, type ThemeLook } from './regiongen';
import { registerRoomGen } from './roomgen';
import type { StageStyle } from './staging';

const WARM = 0xffc27a;
const SOUL = 0x6fe3e1;
const SHROOM = 0x7af0c0;
const FIREFLY = 0xd8f08a;

const FOREST_STYLE: StageStyle = { light: WARM, accent: SOUL, pillar: 'fw_ruin_pillar_broken', statue: 'fw_statue', lantern: 'fw_lantern', clutter: ['urn', 'crate'], decor: ['fw_glowflower', 'fw_fern', 'fw_glowshroom'] };
const RUIN_STYLE: StageStyle = { light: WARM, accent: SOUL, pillar: 'fw_ruin_pillar', statue: 'fw_statue', lantern: 'fw_lantern', clutter: ['urn', 'crate'], decor: ['fw_glowflower', 'fw_fern', 'bones'] };
const DARK_STYLE: StageStyle = { light: SHROOM, accent: 0x9a6be0, pillar: 'fw_tree_dead', statue: 'fw_statue', lantern: 'fw_lantern', clutter: ['urn'], decor: ['fw_glowshroom', 'bones', 'fw_roots'] };

// ── landmarks ────────────────────────────────────────────────────────────────
/** A stump wide as a hut, mushrooms growing on its roots. */
const GIANT_STUMP: Cluster = {
  r: 4,
  w: 3,
  light: { color: SHROOM, intensity: 1.2, radius: 8, z: 1.8 },
  parts: [{ def: 'fw_stump', x: 0, y: 0, scale: 3.4 }, ...circle('fw_roots', 7, 2.2, { scale: 1.5 }), ...circle('fw_glowshroom', 6, 2.7, { from: 0.4, scale: 1.6 }), ...circle('fw_fern', 7, 3.3, { from: 0.2, scale: 1.2 })],
};
/** Old standing stones around the statue of a king. */
const STONE_CIRCLE: Cluster = {
  r: 4.4,
  w: 2,
  light: { color: SOUL, intensity: 1.1, radius: 8, z: 2 },
  parts: [{ def: 'fw_statue', x: 0, y: 0, scale: 1.4, rot: FRONT }, ...circle('fw_ruin_pillar_broken', 5, 3.5, { from: 0.3, p: 0.85, face: true }), ...circle('fw_glowflower', 7, 1.7, { from: 0.2 })],
};
/** A fallen giant: trunk, root plate, saplings growing from the bark. */
const FALLEN_GIANT: Cluster = {
  r: 4.2,
  w: 2,
  parts: [
    { def: 'fw_log', x: -2.2, y: 0.5, scale: 1.9, rot: FRONT + 0.2 },
    { def: 'fw_log', x: 0.8, y: -0.1, scale: 2, rot: FRONT + 0.2 },
    { def: 'fw_stump', x: 3.4, y: -0.7, scale: 1.9 },
    { def: 'fw_roots', x: 4.4, y: -0.9, scale: 1.7 },
    { def: 'fw_glowshroom', x: -0.7, y: 0.9, scale: 1.3 },
    { def: 'fw_glowshroom', x: 1.8, y: 0.8, scale: 1.1 },
    { def: 'fw_fern', x: -3.6, y: 1.2, scale: 1.4 },
    { def: 'fw_bush', x: 2.6, y: 0.9 },
  ],
};
/** A gate that no longer leads anywhere. */
const LONE_GATE: Cluster = {
  r: 4,
  w: 2,
  floor: { tile: Tile.FloorAlt, r: 2.6 },
  light: { color: SOUL, intensity: 1, radius: 7, z: 2.4 },
  parts: [
    { def: 'fw_ruin_arch', x: 0, y: 0, scale: 1.25, rot: FRONT },
    { def: 'fw_ruin_wall', x: -3.1, y: 0, rot: FRONT },
    { def: 'fw_ruin_wall', x: 3.1, y: 0.1, rot: FRONT + 0.1, p: 0.8 },
    { def: 'fw_ruin_pillar_broken', x: 4.7, y: 0.9, p: 0.6 },
    { def: 'fw_glowflower', x: -1.9, y: 1 },
    { def: 'fw_glowflower', x: 2, y: 1.1 },
  ],
};

// ── cover ────────────────────────────────────────────────────────────────────
const ROCKS: Cluster = { r: 1.7, w: 3, spin: true, parts: [{ def: 'fw_rock_mossy', x: 0, y: 0, scale: 1.35 }, { def: 'fw_rock', x: 1.25, y: 0.5, scale: 0.75 }, { def: 'fw_fern', x: -1.1, y: 0.7 }, { def: 'fw_fern', x: 0.4, y: 1.2, scale: 0.8 }] };
const LOGPILE: Cluster = { r: 1.8, w: 2, spin: true, parts: [{ def: 'fw_log', x: 0, y: 0, scale: 1.25, rot: FRONT }, { def: 'fw_stump', x: 1.7, y: 0.5 }, { def: 'fw_glowshroom', x: -0.4, y: 0.8 }, { def: 'fw_roots', x: 2.2, y: -0.4 }] };
const WALL_CORNER: Cluster = { r: 2.1, w: 3, parts: [{ def: 'fw_ruin_wall', x: 0, y: 0, rot: FRONT }, { def: 'fw_ruin_pillar_broken', x: 1.9, y: 0.2 }, { def: 'fw_ruin_wall', x: 2.1, y: 1.7, rot: 0, scale: 0.85, p: 0.6 }, { def: 'fw_bush', x: -0.7, y: 0.9 }, { def: 'fw_glowflower', x: 0.8, y: 0.9 }] };
const PILLARS: Cluster = { r: 1.9, w: 2, parts: [{ def: 'fw_ruin_pillar', x: 0, y: 0 }, { def: 'fw_ruin_pillar_broken', x: 2.6, y: 0.5, p: 0.7 }, { def: 'fw_roots', x: 0.7, y: 0.7 }] };
const THICKET: Cluster = { r: 1.8, w: 3, spin: true, parts: [{ def: 'fw_bramble', x: 0, y: 0, scale: 1.2 }, { def: 'fw_bramble', x: 1.2, y: 0.3 }, { def: 'fw_bramble', x: 0.4, y: -1.1, scale: 0.9, p: 0.7 }, { def: 'fw_roots', x: -0.9, y: 0.6 }] };
const SNAG: Cluster = { r: 1.6, w: 2, parts: [{ def: 'fw_tree_dead', x: 0, y: 0 }, { def: 'fw_roots', x: 0.7, y: 0.6 }, { def: 'fw_glowshroom', x: -0.7, y: 0.5 }, { def: 'bones', x: 0.4, y: 1.2, p: 0.5 }] };

// ── vignettes ────────────────────────────────────────────────────────────────
const MUSHROOM_RING: Cluster = { r: 2.2, light: { color: SHROOM, intensity: 1, radius: 6, z: 0.7, flicker: 0.1 }, parts: [...circle('fw_glowshroom', 9, 1.8, { scale: 1.1 }), { def: 'fw_glowflower', x: 0.2, y: -0.2 }] };
const LOST_CAMP: Cluster = {
  r: 2.6,
  light: { color: 0xff9a4a, intensity: 1.1, radius: 7, z: 0.8, flicker: 0.3 },
  parts: [
    { def: 'campfire', x: 0, y: 0.4 },
    { def: 'tent', x: -2.1, y: -1.2, rot: 0.6 },
    { def: 'crate', x: 1.7, y: -1.1 },
    { def: 'urn', x: 2.2, y: -0.3 },
    { def: 'bones', x: 1.1, y: 1.3 },
    { def: 'fw_log', x: 0.2, y: 2.1, rot: FRONT, scale: 0.8, p: 0.6 },
  ],
};
const GRAVES: Cluster = {
  r: 2.4,
  light: { color: SOUL, intensity: 0.9, radius: 5.5, z: 1 },
  parts: [
    { def: 'fw_ruin_pillar_broken', x: -1.6, y: -1.5, scale: 0.75 },
    { def: 'fw_ruin_pillar_broken', x: 0.1, y: -1.8, scale: 0.75 },
    { def: 'fw_ruin_pillar_broken', x: 1.8, y: -1.4, scale: 0.75 },
    { def: 'bones', x: -1.4, y: -0.4 },
    { def: 'bones', x: 1.6, y: -0.3 },
    { def: 'fw_glowflower', x: 0.1, y: -0.7 },
    { def: 'fw_glowflower', x: -0.9, y: 0.4 },
    { def: 'banner', x: 2.6, y: -1.8, rot: FRONT },
  ],
};
const SPORE_GARDEN: Cluster = { r: 2.4, light: { color: SHROOM, intensity: 0.8, radius: 5, z: 0.6 }, parts: [{ def: 'fw_sporepod', x: -1.1, y: -0.8 }, { def: 'fw_sporepod', x: 1, y: -1 }, { def: 'fw_sporepod', x: 0.1, y: 1, p: 0.6 }, ...circle('fw_glowshroom', 6, 2), { def: 'fw_roots', x: 0, y: -0.1 }] };
const STORES: Cluster = { r: 2.1, parts: [{ def: 'crate', x: -1.1, y: -1 }, { def: 'crate', x: 0, y: -1.3 }, { def: 'crate', x: -0.6, y: -0.1, p: 0.6 }, { def: 'urn', x: 1.1, y: -0.9 }, { def: 'urn', x: 1.6, y: -0.2 }, { def: 'urn', x: 0.9, y: 0.4, p: 0.5 }, { def: 'banner', x: -1.8, y: -1.5, rot: FRONT, p: 0.6 }] };
const SHRINE_RUIN: Cluster = { r: 2.5, w: 1, light: { color: SOUL, intensity: 0.9, radius: 6, z: 1.8 }, parts: [{ def: 'fw_statue', x: 0, y: -1.7, rot: FRONT }, { def: 'fw_ruin_pillar', x: -2.1, y: -1.2 }, { def: 'fw_ruin_pillar_broken', x: 2.1, y: -1.2 }, { def: 'urn', x: -0.9, y: -1.4 }, { def: 'urn', x: 0.9, y: -1.4 }, { def: 'fw_glowflower', x: 0, y: -0.6 }] };
const DEAD_GROVE: Cluster = { r: 2.3, light: { color: 0x9a6be0, intensity: 0.8, radius: 5, z: 1 }, parts: [{ def: 'fw_tree_dead', x: -1.6, y: -1.4 }, { def: 'fw_tree_dead', x: 1.7, y: -1.1, scale: 0.9 }, { def: 'bones', x: 0, y: -0.6 }, { def: 'bones', x: 0.8, y: 0.5 }, { def: 'fw_bramble', x: -1.9, y: 0.6 }, { def: 'fw_glowshroom', x: 0.4, y: -1.5, scale: 1.3 }] };

const FOREST_FRINGE = { soft: ['fw_fern', 'fw_fern', 'fw_bush', 'fw_glowflower', 'fw_roots'], solid: ['fw_rock_mossy', 'fw_rock', 'fw_stump', 'fw_log'], density: 1.05, max: 95 } as const;
const TREES = { tall: ['fw_tree', 'fw_tree', 'fw_tree_giant'], low: ['fw_bush', 'fw_rock_mossy', 'fw_fern', 'fw_stump'], chance: 0.5 } as const;

const lichtung: ThemeLook = {
  id: 'lichtung',
  weather: ['fireflies', 'mist', 'none'],
  style: FOREST_STYLE,
  shapes: [['ring', 4], ['twin', 3], ['crescent', 2], ['ravine', 1]],
  sea: Tile.Water,
  patches: 0.3,
  backdrop: TREES,
  fringe: FOREST_FRINGE,
  cover: [ROCKS, LOGPILE, WALL_CORNER],
  landmarks: [GIANT_STUMP, STONE_CIRCLE, FALLEN_GIANT],
  vignettes: [MUSHROOM_RING, LOST_CAMP, GRAVES, SPORE_GARDEN, STORES],
  lamp: 'fw_lantern',
  lampColor: WARM,
  glow: 'fw_glowshroom',
  glowColor: SHROOM,
  breakables: ['urn', 'crate', 'crate'],
  explosive: { def: 'fw_sporepod', max: 3 },
  wallProp: 'fw_ruin_wall',
  hazards: [
    { def: 'hz_poison_plant', count: [2, 3], radius: [1.8, 2.4] },
    { def: 'hz_grasping_roots', count: [1, 2], radius: [1.5, 2], chance: 0.6, where: 'choke' },
  ],
  extra(b) {
    // fireflies: a few soft lights drifting over the glade
    for (let i = 0; i < 2; i++) addLight(b.l, b.rng.range(b.l.w * 0.3, b.l.w * 0.7), b.rng.range(b.l.h * 0.3, b.l.h * 0.6), FIREFLY, 0.55, 7, 2, 0.35);
  },
};

const tempelruine: ThemeLook = {
  id: 'tempelruine',
  weather: ['mist', 'none'],
  style: RUIN_STYLE,
  secretChance: 0.25,
  shapes: [['courtyard', 5], ['halls', 3], ['twin', 1]],
  calm: ['cloister', 'grove'],
  rough: 1.4,
  patches: 0.18,
  backdrop: { tall: ['fw_ruin_pillar', 'fw_tree', 'fw_tree', 'fw_tree_giant'], low: ['fw_bush', 'fw_rock_mossy', 'fw_ruin_pillar_broken', 'fw_fern'], chance: 0.42 },
  fringe: { soft: ['fw_fern', 'fw_roots', 'fw_glowflower', 'fw_bush', 'bones'], solid: ['fw_ruin_pillar_broken', 'fw_rock_mossy'], density: 0.85, max: 80 },
  cover: [WALL_CORNER, PILLARS, { ...ROCKS, w: 1 }],
  landmarks: [STONE_CIRCLE, LONE_GATE],
  vignettes: [SHRINE_RUIN, GRAVES, STORES, MUSHROOM_RING],
  lamp: 'fw_lantern',
  lampColor: WARM,
  glow: 'fw_glowflower',
  glowColor: SOUL,
  breakables: ['urn', 'urn', 'crate'],
  explosive: { def: 'fw_sporepod', max: 2 },
  wallProp: 'fw_ruin_wall',
  doorProp: 'fw_ruin_arch',
  hazards: [
    { def: 'hz_grasping_roots', count: [1, 3], radius: [1.5, 2], where: 'choke' },
    { def: 'hz_poison_plant', count: [1, 2], radius: [1.8, 2.2], chance: 0.6 },
  ],
};

const dunkelhain: ThemeLook = {
  id: 'dunkelhain',
  darkness: 1,
  weather: ['mist', 'spore_drift'],
  style: DARK_STYLE,
  // hidden paths: most dark rooms hide a pocket (a secret wall at the end of a dark approach)
  secretChance: 0.65,
  shapes: [['fork', 3], ['trail', 2], ['ring', 2], ['twin', 1]],
  rough: 2.1,
  patches: 0.2,
  trail: false,
  backdrop: { tall: ['fw_tree_dead', 'fw_tree_dead', 'fw_tree_giant'], low: ['fw_bramble', 'fw_roots', 'fw_stump', 'fw_rock'], chance: 0.5 },
  fringe: { soft: ['fw_roots', 'fw_roots', 'fw_fern', 'bones', 'fw_bush'], solid: ['fw_stump', 'fw_rock'], density: 0.95, max: 85 },
  cover: [THICKET, SNAG, { ...ROCKS, w: 1 }],
  landmarks: [GIANT_STUMP, { ...STONE_CIRCLE, light: { color: 0x9a6be0, intensity: 1.2, radius: 8, z: 2 } }],
  vignettes: [DEAD_GROVE, MUSHROOM_RING, GRAVES, SPORE_GARDEN],
  lamp: undefined,
  lampColor: SHROOM,
  glow: 'fw_glowshroom',
  glowColor: SHROOM,
  breakables: ['urn', 'fw_bramble', 'fw_bramble'],
  explosive: { def: 'fw_sporepod', max: 2 },
  hazards: [
    { def: 'hz_dark_zone', count: [2, 3], radius: [3, 4.2], margin: 1 },
    { def: 'hz_spore_cloud', count: [1, 1], radius: [2, 2.6], margin: 4, chance: 0.6 },
    { def: 'hz_grasping_roots', count: [1, 2], radius: [1.5, 2], chance: 0.6, where: 'choke' },
  ],
  extra(b) {
    // the approach to a hidden pocket lies in deep shadow, marked only by glowing mushrooms
    const door = b.meta.anchors.secret_approach ?? b.meta.anchors.secret_door;
    if (!door) return;
    addHazard(b.l, 'hz_dark_zone', 'circle', door.x, door.y, 3.2);
    addProp(b.l, 'fw_glowshroom', door.x, door.y + 1.4, { variant: b.rng.int(0, 255) });
    addLight(b.l, door.x, door.y + 1.4, SHROOM, 0.5, 2.5, 0.5, 0.2);
  },
};

const wurzelpfad: ThemeLook = {
  id: 'wurzelpfad',
  weather: ['mist', 'fireflies', 'none'],
  style: FOREST_STYLE,
  shapes: [['trail', 4], ['ravine', 4], ['fork', 2]],
  sea: Tile.Pit,
  patches: 0.22,
  backdrop: { ...TREES, tall: ['fw_tree_giant', 'fw_tree', 'fw_tree'], chance: 0.55 },
  fringe: { ...FOREST_FRINGE, soft: ['fw_roots', 'fw_roots', 'fw_fern', 'fw_bush', 'fw_glowshroom'], density: 1.15 },
  cover: [LOGPILE, ROCKS, THICKET],
  landmarks: [FALLEN_GIANT, GIANT_STUMP],
  vignettes: [LOST_CAMP, MUSHROOM_RING, STORES, GRAVES],
  lamp: 'fw_lantern',
  lampColor: WARM,
  glow: 'fw_glowshroom',
  glowColor: SHROOM,
  breakables: ['crate', 'urn', 'fw_bramble'],
  explosive: { def: 'fw_sporepod', max: 3 },
  hazards: [
    { def: 'hz_grasping_roots', count: [3, 5], radius: [1.5, 2.1], where: 'choke' },
    { def: 'hz_poison_plant', count: [1, 2], radius: [1.8, 2.2], chance: 0.5 },
  ],
};

const sumpf: ThemeLook = {
  id: 'sumpf',
  weather: ['mist', 'drizzle', 'spore_drift'],
  style: { ...FOREST_STYLE, light: SHROOM },
  shapes: [['crescent', 4], ['ravine', 3], ['ring', 2]],
  sea: Tile.Water,
  patches: 0.35,
  pools: { tile: Tile.Water, count: [3, 5], size: [1.8, 3.4] },
  backdrop: { tall: ['fw_tree_dead', 'fw_tree', 'fw_tree_giant'], low: ['fw_bush', 'fw_roots', 'fw_fern'], chance: 0.5 },
  fringe: { soft: ['fw_fern', 'fw_fern', 'fw_bush', 'fw_glowshroom', 'fw_roots'], solid: ['fw_log', 'fw_stump', 'fw_rock_mossy'], density: 1.2, max: 100 },
  cover: [LOGPILE, SNAG, ROCKS],
  landmarks: [FALLEN_GIANT, GIANT_STUMP, LONE_GATE],
  vignettes: [SPORE_GARDEN, LOST_CAMP, MUSHROOM_RING, DEAD_GROVE],
  lamp: 'fw_lantern',
  lampColor: SHROOM,
  glow: 'fw_glowshroom',
  glowColor: SHROOM,
  breakables: ['urn', 'crate'],
  explosive: { def: 'fw_sporepod', max: 4 },
  hazards: [
    { def: 'hz_spore_cloud', count: [2, 3], radius: [2, 2.8], margin: 4 },
    { def: 'hz_poison_plant', count: [1, 2], radius: [1.8, 2.3] },
  ],
};

export const FW_THEMES: readonly ThemeLook[] = [lichtung, tempelruine, dunkelhain, wurzelpfad, sumpf];
/** Clusters reused by the forest arenas. */
export const FW_CLUSTERS = { GIANT_STUMP, STONE_CIRCLE, FALLEN_GIANT, LONE_GATE, ROCKS, LOGPILE, WALL_CORNER, PILLARS, THICKET, SNAG, MUSHROOM_RING, GRAVES };

registerRoomGen(
  'gen_fluesterwald',
  makeRegionGen(FW_THEMES, (req) => {
    // staging hints and room types with a natural home
    const hint = req.staging ?? '';
    if (hint.includes('ruin') || hint.includes('statue') || hint.includes('seal')) return tempelruine;
    if (hint.includes('vision')) return dunkelhain;
    if (req.roomType === 'puzzle' || req.roomType === 'shrine') return tempelruine;
    if (req.roomType === 'start') return lichtung;
    if (req.roomType === 'secret') return dunkelhain;
    return undefined;
  }),
);
