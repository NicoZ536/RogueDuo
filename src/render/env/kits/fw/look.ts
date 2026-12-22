/**
 * RegionLook of the Flüsterwald per theme — the reference for the other regions.
 *   lichtung / wurzelpfad / start   clearing mood, crazy paving, medallion now and then
 *   tempelruine, arenas             clearing mood, laid slabs, always the medallion
 *   dunkelhain                      closed canopy: teal ink, fireflies
 *   sumpf                           clearing mood with heavy mist
 */
import type { RoomLayout } from '../../../../sim/api';
import type { RegionLook } from '../../ink/inkEnvironment';
import type { Species } from '../../ink/planting';
import { CLEARING, CLEARING_GROUND, GROUND_INFO, GROVE, GROVE_GROUND, TEMPLE_GROUND } from './moods';
import { FW, FW_DARK } from './palette';

function forest(dark: boolean): Species[] {
  const tree = dark ? 'fw_tree_dark' : 'fw_tree';
  const bush = dark ? 'fw_bush_dark' : 'fw_bush';
  return [
    { id: 'fw_tree_giant', from: 0.66, to: 1.01, spacing: 7.5, density: 0.25, scale: [0.8, 1.05], tint: 0.85, tall: true, sink: 0.35, clear: 1.7, faces: true },
    { id: tree, from: 0.62, to: 1.01, spacing: 2.6, density: 0.5, scale: [1.0, 1.45], tint: 0.82, tall: true, sink: 0.25 },
    { id: 'fw_tree_dead', from: 0.6, to: 0.98, spacing: 3.0, density: 0.1, scale: [0.9, 1.3], tint: 0.8, tall: true, sink: 0.2 },
    { id: 'fw_rock_mossy', from: 0.47, to: 0.74, spacing: 1.5, density: 0.34, scale: [0.9, 1.7], tint: 0.95, low: true, sink: 0.12, squash: 0.72 },
    { id: bush, from: 0.52, to: 0.9, spacing: 1.3, density: 0.4, scale: [0.8, 1.25], tint: 0.9, low: true, sink: 0.05, detail: true, squash: 0.72 },
    { id: 'fw_fern', from: 0.42, to: 0.8, spacing: 0.7, density: 1.0, scale: [0.9, 1.5], tint: 1, low: true, detail: true },
    { id: 'fw_grass', from: 0.38, to: 0.7, spacing: 0.5, density: 1.6, scale: [0.8, 1.3], tint: 1, low: true, detail: true },
    { id: 'fw_roots', from: 0.42, to: 0.6, spacing: 2.2, density: 0.16, scale: [1.0, 1.6], tint: 0.95, low: true, detail: true },
    { id: 'fw_glowshroom', from: 0.46, to: 0.62, spacing: 3.6, density: dark ? 0.12 : 0.05, scale: [0.9, 1.6], tint: 1, low: true },
    { id: dark ? 'fw_canopy_dark' : 'fw_canopy', from: 0.96, to: 1.01, spacing: 2.3, density: 0.3, scale: [1.1, 1.5], tint: 0.55, tall: true, overhead: true, sink: -4.2, reach: 6 },
  ];
}

export function fluesterwaldLook(layout: RoomLayout): RegionLook {
  const grove = /grove|hain|dark|dunkel/.test(layout.theme);
  const temple = /tempel|ruin/.test(layout.theme);
  const ground = grove ? GROVE_GROUND : temple ? TEMPLE_GROUND : CLEARING_GROUND;
  // the medallion is a landmark: always in temples and arenas, in every other clearing only now and then
  const sigil = !grove && (temple || layout.roomType === 'boss' || layout.roomType === 'start' || (layout.seed * 7) % 10 < 4);
  const wet = /sumpf/.test(layout.theme) ? 1.25 : 1;
  return {
    profile: grove ? GROVE : CLEARING,
    ground: { ...ground, sigil },
    bank: grove ? { top: 0x3f5a50, topDark: 0x26373c, rock: 0x5a646c, rockDark: 0x3a434c, soft: true } : { top: 0x667048, topDark: 0x3f4a3c, rock: 0x7d766a, rockDark: 0x575052, soft: true },
    species: forest(grove),
    groundInfo: GROUND_INFO,
    growth: { color: grove ? FW_DARK.moss : FW.moss, amount: 1 },
    // boss arenas are stages: one great pool of light around the seal
    pools: layout.roomType === 'boss' ? { radius: 10, strength: 0.8, per100: 0.7, small: 0.6 } : grove ? { radius: 3.0, strength: 0.5, per100: 0.35, small: 0.45 } : { radius: 5.8, strength: 0.72, per100: 1.0, small: 0.6 },
    atmosphere: grove
      ? { mist: 0.95 * wet, mistColor: 0x7fa6b4, shafts: 2, shaftStrength: 0.09, motes: 150, moteColor: FW.cyan, blink: 1, leaves: 36, leafColor: 0x4a6a58 }
      : { mist: 0.7 * wet, mistColor: 0xb9b4c8, shafts: 5, shaftStrength: 0.17, motes: 110, moteColor: 0xffd58a, blink: 0.25, leaves: 36, leafColor: 0x9a7a48 },
    tall: /tree|arch|pillar(?!_broken)|statue|banner|canopy/,
    lowStandIn: (v) => (/tree/.test(v) ? (grove ? 'fw_bush_dark' : 'fw_bush') : v),
    remap: grove ? (v) => (v === 'fw_tree' || v === 'fw_bush' ? v + '_dark' : v) : undefined,
  };
}
