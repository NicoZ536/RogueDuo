/**
 * Flüsterwald room generator ('gen_fluesterwald'): five themes built from the shared region generator kit.
 *   lichtung     open clearing ringed by trees, poison blossoms
 *   tempelruine  rectangular ruin hall with pillar rows and statues
 *   dunkelhain   darkness 1, dead trees and brambles, deep-shadow zones, hidden side pockets (secret walls)
 *   wurzelpfad   winding root path through clearings, grasping roots
 *   sumpf        shallow water, spore clouds, islands
 * Uses exactly the prop / hazard / interactable ids fixed in docs/CONTENT_IDS.md.
 */
import { Tile } from '../api';
import { addHazard, addLight, addProp } from './grid';
import { carveShape, makeRegionGen, type ThemeSpec } from './regiongen';
import { registerRoomGen, type RoomBuilder } from './roomgen';
import type { StageStyle } from './staging';
import { decorateRim, paintPatches, placeHazards, placeLights, placePillars, scatterByDensity } from './toolkit';

const WARM = 0xffc27a;
const SOUL = 0x6fe3e1;
const SHROOM = 0x7af0c0;
const FIREFLY = 0xd8f08a;

const FOREST_STYLE: StageStyle = { light: WARM, accent: SOUL, pillar: 'fw_ruin_pillar_broken', statue: 'fw_statue', lantern: 'fw_lantern', clutter: ['urn', 'crate'], decor: ['fw_glowflower', 'fw_fern', 'fw_glowshroom'] };
const RUIN_STYLE: StageStyle = { light: WARM, accent: SOUL, pillar: 'fw_ruin_pillar', statue: 'fw_statue', lantern: 'fw_lantern', clutter: ['urn', 'crate'], decor: ['fw_glowflower', 'fw_fern', 'bones'] };
const DARK_STYLE: StageStyle = { light: SHROOM, accent: 0x9a6be0, pillar: 'fw_tree_dead', statue: 'fw_statue', lantern: 'fw_lantern', clutter: ['urn'], decor: ['fw_glowshroom', 'bones', 'fw_roots'] };

function undergrowth(b: RoomBuilder, density: number, defs: readonly string[]): void {
  scatterByDensity(b.l, b.rng, { defs, density, spacing: 1.5, scale: [0.8, 1.25], tiles: [Tile.Floor, Tile.FloorAlt, Tile.Water] }, b.keepOut, b.area, b.mask);
}
function sporepods(b: RoomBuilder, max: number): void {
  scatterByDensity(b.l, b.rng, { defs: ['fw_sporepod'], density: 0.6, spacing: 4, radius: 0.45, max }, b.keepOut, b.area, b.mask);
}
function lanterns(b: RoomBuilder, count: number): void {
  placeLights(b.l, b.rng, count, WARM, 1, 7, b.keepOut, { prop: 'fw_lantern', propRadius: 0.25, mask: b.mask, flicker: 0.12, z: 1.8 });
}
function exitArches(b: RoomBuilder): void {
  for (const e of b.meta.exits) addProp(b.l, 'fw_ruin_arch', e.x, e.y + 1.2, { rot: 0 });
}

const lichtung: ThemeSpec = {
  id: 'lichtung',
  weather: ['fireflies', 'mist', 'none'],
  style: FOREST_STYLE,
  shape(b, calm) {
    carveShape(b, 'blob', { core: calm ? 0.66 : 0.55, fill: calm ? 0.34 : 0.4 });
  },
  dress(b, calm) {
    const l = b.l;
    const rng = b.rng;
    decorateRim(l, rng, ['fw_tree', 'fw_tree', 'fw_tree_giant'], 0.4, [0.9, 1.4]);
    paintPatches(l, rng, rng.int(2, 4), Tile.Floor, Tile.FloorAlt, [2, 4.5], []);
    scatterByDensity(l, rng, { defs: ['fw_tree', 'fw_stump', 'fw_rock_mossy', 'fw_log'], density: calm ? 0.5 : 1.1, spacing: 5, radius: 0.8 }, b.keepOut, b.area, b.mask);
    if (!calm) {
      scatterByDensity(l, rng, { defs: ['fw_rock', 'fw_rock_mossy'], density: 0.5, spacing: 6, radius: 0.8, scale: [1, 1.3] }, b.keepOut, b.area, b.mask);
      placeHazards(l, rng, { def: 'hz_poison_plant', count: rng.int(2, 3), radius: [1.8, 2.4], margin: 2.5 }, b.keepOut, b.mask);
      if (rng.chance(0.5)) placeHazards(l, rng, { def: 'hz_grasping_roots', count: rng.int(1, 2), radius: [1.5, 2], margin: 2.5 }, b.keepOut, b.mask);
      sporepods(b, 3);
    }
    undergrowth(b, 5, ['fw_fern', 'fw_bush', 'fw_glowflower', 'fw_glowflower']);
    placeLights(l, rng, Math.max(2, Math.round(b.area / 120)), FIREFLY, 0.7, 6, b.keepOut, { mask: b.mask, flicker: 0.3, z: 1.4 });
  },
};

const tempelruine: ThemeSpec = {
  id: 'tempelruine',
  weather: ['mist', 'none'],
  style: RUIN_STYLE,
  secretChance: 0.18,
  shape(b, calm) {
    carveShape(b, 'hall', { chamfer: b.rng.int(1, 3), alcoves: calm ? 0 : b.rng.int(0, 2) });
  },
  dress(b, calm) {
    const l = b.l;
    const rng = b.rng;
    // tiled nave down the middle
    for (let y = 3; y < l.h - 3; y++) {
      for (let x = Math.floor(b.cx) - 2; x <= Math.floor(b.cx) + 2; x++) if (l.tiles[y * l.w + x] === Tile.Floor) l.tiles[y * l.w + x] = Tile.FloorAlt;
    }
    // two pillar rows; broken stumps where the keep-out forbids a solid pillar
    const stepY = calm ? 6 : 5;
    const inset = Math.max(5, Math.round(l.w * 0.22));
    placePillars(l, inset, 8, 0, l.h - 16, 1000, stepY, b.keepOut, 1, 'fw_ruin_pillar');
    placePillars(l, l.w - inset - 1, 8, 0, l.h - 16, 1000, stepY, b.keepOut, 1, 'fw_ruin_pillar');
    b.refreshMask();
    scatterByDensity(l, rng, { defs: ['fw_ruin_pillar_broken', 'fw_ruin_wall', 'fw_statue'], density: calm ? 0.35 : 0.8, spacing: 6, radius: 1 }, b.keepOut, b.area, b.mask);
    if (!calm) {
      scatterByDensity(l, rng, { defs: ['urn', 'urn', 'crate'], density: 1, spacing: 2.2, radius: 0.5, max: 9 }, b.keepOut, b.area, b.mask);
      if (rng.chance(0.7)) placeHazards(l, rng, { def: 'hz_grasping_roots', count: rng.int(1, 3), radius: [1.5, 2], margin: 2.5 }, b.keepOut, b.mask);
      if (rng.chance(0.35)) placeHazards(l, rng, { def: 'hz_poison_plant', count: 1, radius: [1.8, 2.2], margin: 2.5 }, b.keepOut, b.mask);
    }
    exitArches(b);
    undergrowth(b, 2.5, ['fw_fern', 'fw_roots', 'bones', 'fw_glowflower']);
    lanterns(b, Math.max(2, Math.round(b.area / 110)));
  },
};

const dunkelhain: ThemeSpec = {
  id: 'dunkelhain',
  darkness: 1,
  weather: ['mist', 'spore_drift'],
  style: DARK_STYLE,
  // hidden paths: most dark rooms hide a pocket behind brambles (a secret wall at the end of a dark approach)
  secretChance: 0.6,
  shape(b, calm) {
    carveShape(b, 'blob', { core: calm ? 0.6 : 0.42, fill: calm ? 0.38 : 0.45 });
  },
  dress(b, calm) {
    const l = b.l;
    const rng = b.rng;
    decorateRim(l, rng, ['fw_tree_dead', 'fw_tree_dead', 'fw_tree_giant'], 0.45, [0.9, 1.5]);
    // the approach to a hidden pocket lies in deep shadow, marked only by glowing mushrooms
    const door = b.meta.anchors.secret_approach ?? b.meta.anchors.secret_door;
    if (door) {
      addHazard(l, 'hz_dark_zone', 'circle', door.x, door.y, 3.2);
      addProp(l, 'fw_glowshroom', door.x, door.y + 1.4, { variant: rng.int(0, 255) });
      addLight(l, door.x, door.y + 1.4, SHROOM, 0.5, 2.5, 0.5, 0.2);
    }
    scatterByDensity(l, rng, { defs: ['fw_tree_dead', 'fw_bramble', 'fw_bramble', 'fw_stump'], density: calm ? 0.6 : 1.3, spacing: 4.5, radius: 0.7 }, b.keepOut, b.area, b.mask);
    if (!calm) {
      placeHazards(l, rng, { def: 'hz_dark_zone', count: rng.int(2, 4), radius: [3, 4.5], margin: 1.5 }, b.keepOut, b.mask);
      if (rng.chance(0.6)) placeHazards(l, rng, { def: 'hz_spore_cloud', count: 1, radius: [2, 2.6], margin: 4 }, b.keepOut, b.mask);
      if (rng.chance(0.5)) placeHazards(l, rng, { def: 'hz_grasping_roots', count: rng.int(1, 2), radius: [1.5, 2], margin: 2.5 }, b.keepOut, b.mask);
      sporepods(b, 2);
    }
    undergrowth(b, 3.5, ['fw_roots', 'fw_fern', 'bones', 'fw_bush']);
    placeLights(l, rng, Math.max(3, Math.round(b.area / 90)), SHROOM, 0.8, 4.5, b.keepOut, { prop: 'fw_glowshroom', mask: b.mask, flicker: 0.15, z: 0.6 });
  },
};

const wurzelpfad: ThemeSpec = {
  id: 'wurzelpfad',
  weather: ['mist', 'fireflies', 'none'],
  style: FOREST_STYLE,
  shape(b, calm) {
    if (calm) carveShape(b, 'blob', { core: 0.62, fill: 0.36 });
    else carveShape(b, 'path', { nodes: b.rng.int(3, 5), width: 6 });
  },
  dress(b, calm) {
    const l = b.l;
    const rng = b.rng;
    decorateRim(l, rng, ['fw_tree_giant', 'fw_tree', 'fw_tree'], 0.5, [1, 1.5]);
    paintPatches(l, rng, rng.int(3, 5), Tile.Floor, Tile.FloorAlt, [1.5, 3], []);
    scatterByDensity(l, rng, { defs: ['fw_log', 'fw_stump', 'fw_rock_mossy'], density: calm ? 0.4 : 0.9, spacing: 5.5, radius: 0.8 }, b.keepOut, b.area, b.mask);
    if (!calm) {
      placeHazards(l, rng, { def: 'hz_grasping_roots', count: rng.int(3, 5), radius: [1.5, 2.1], margin: 2.5 }, b.keepOut, b.mask);
      if (rng.chance(0.4)) placeHazards(l, rng, { def: 'hz_poison_plant', count: 1, radius: [1.8, 2.2], margin: 2.5 }, b.keepOut, b.mask);
      sporepods(b, 2);
    }
    undergrowth(b, 5, ['fw_roots', 'fw_roots', 'fw_fern', 'fw_bush', 'fw_glowshroom']);
    placeLights(l, rng, Math.max(2, Math.round(b.area / 110)), FIREFLY, 0.7, 6, b.keepOut, { mask: b.mask, flicker: 0.3, z: 1.4 });
  },
};

const sumpf: ThemeSpec = {
  id: 'sumpf',
  weather: ['drizzle', 'mist', 'spore_drift'],
  style: FOREST_STYLE,
  shape(b, calm) {
    // islands in shallow (walkable) water, or a wet clearing
    if (!calm && b.rng.chance(0.4)) carveShape(b, 'islands', { sea: Tile.Water });
    else carveShape(b, 'blob', { core: calm ? 0.64 : 0.5, fill: calm ? 0.36 : 0.4 });
  },
  dress(b, calm) {
    const l = b.l;
    const rng = b.rng;
    decorateRim(l, rng, ['fw_tree_dead', 'fw_tree', 'fw_tree_dead'], 0.35, [0.9, 1.3]);
    // pools keep clear of spawns, exits and stations (reserved keep-out circles)
    paintPatches(l, rng, calm ? rng.int(1, 2) : rng.int(4, 7), Tile.Floor, Tile.Water, [2, 4.5], b.keepOut);
    scatterByDensity(l, rng, { defs: ['fw_tree_dead', 'fw_log', 'fw_stump', 'fw_rock_mossy'], density: calm ? 0.4 : 0.9, spacing: 5, radius: 0.8, tiles: [Tile.Floor, Tile.FloorAlt, Tile.Bridge] }, b.keepOut, b.area, b.mask);
    if (!calm) {
      placeHazards(l, rng, { def: 'hz_spore_cloud', count: rng.int(2, 3), radius: [2, 2.8], margin: 4, tiles: [Tile.Floor, Tile.Water, Tile.FloorAlt] }, b.keepOut, b.mask);
      placeHazards(l, rng, { def: 'hz_poison_plant', count: rng.int(1, 2), radius: [1.8, 2.3], margin: 2.5 }, b.keepOut, b.mask);
      sporepods(b, 3);
    }
    undergrowth(b, 4, ['fw_fern', 'fw_bush', 'fw_glowshroom', 'fw_roots']);
    placeLights(l, rng, Math.max(2, Math.round(b.area / 110)), SHROOM, 0.7, 5.5, b.keepOut, { prop: 'fw_glowshroom', mask: b.mask, flicker: 0.2, z: 0.6 });
  },
};

export const FW_THEMES: readonly ThemeSpec[] = [lichtung, tempelruine, dunkelhain, wurzelpfad, sumpf];

const byId = (id: string): ThemeSpec | undefined => FW_THEMES.find((t) => t.id === id);

registerRoomGen(
  'gen_fluesterwald',
  makeRegionGen(FW_THEMES, (req) => {
    // staging hints and room types with a natural home
    const hint = req.staging ?? '';
    if (hint.includes('ruin') || hint.includes('statue') || hint.includes('seal')) return tempelruine;
    if (hint.includes('vision')) return dunkelhain;
    if (req.roomType === 'puzzle' || req.roomType === 'shrine') return tempelruine;
    if (req.roomType === 'start') return lichtung;
    if (req.roomType === 'secret') return byId('dunkelhain');
    return undefined;
  }),
);
