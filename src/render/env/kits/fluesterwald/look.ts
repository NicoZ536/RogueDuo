/**
 * RegionLook of the Flüsterwald per theme — the reference for the other regions. A theme is a wood of its own: tree
 * habit and leaf colour, ground plate, light, haze (moods.ts), and what grows at the edge of the open ground.
 */
import { ritualDitch } from './ditch';
import type { RoomLayout } from '../../../../sim/api';
import type { LightProfile } from '../../../lighting/profile';
import type { RegionLook } from '../../ink/inkEnvironment';
import type { Species } from '../../ink/planting';
import type { BankStyle } from '../../ink/terrain';
import type { GroundStyle } from '../../inkGround';
import { CLEARING, CLEARING_GROUND, GROUND_INFO, GROVE, GROVE_GROUND, HEART, HEART_GROUND, MARSH, MARSH_GROUND, ROOTS, ROOTS_GROUND, ROSES, ROSES_GROUND, TEMPLE, TEMPLE_GROUND } from './moods';
import { FW, TONES } from './palette';
import type { ToneId } from './palette';

export type FwTheme = 'clearing' | 'temple' | 'grove' | 'roots' | 'marsh' | 'roses' | 'heart';

/** Theme of a layout (sub-biomes of the region, staged arenas, unknown names fall back to the clearing). */
export function fwTheme(theme: string): FwTheme {
  if (/dornen|rose/.test(theme)) return 'roses';
  if (/herz|heart/.test(theme)) return 'heart';
  if (/tempel|ruin|hainweg/.test(theme)) return 'temple';
  if (/grove|dunkel|hain|dark/.test(theme)) return 'grove';
  if (/wurzel|root/.test(theme)) return 'roots';
  if (/sumpf|marsh|moor/.test(theme)) return 'marsh';
  return 'clearing';
}

/** Wood of a theme: suffix of the tree / bush / canopy visuals ('' = the olive default). */
export const WOOD: Record<FwTheme, { tones: ToneId; suffix: string }> = {
  clearing: { tones: 'clearing', suffix: '' },
  temple: { tones: 'silver', suffix: '_silver' },
  grove: { tones: 'dark', suffix: '_dark' },
  roots: { tones: 'copper', suffix: '_copper' },
  marsh: { tones: 'marsh', suffix: '_marsh' },
  roses: { tones: 'wine', suffix: '_wine' },
  heart: { tones: 'clearing', suffix: '' },
};

/** What a theme adds to (or takes from) the common edge of the wood. */
interface EdgeSpec {
  trees: number;
  dead: number;
  giants: number;
  rocks: number;
  bushes: number;
  ferns: number;
  grass: number;
  roots: number;
  shrooms: number;
  extra?: Species[];
}
const EDGE: Record<FwTheme, EdgeSpec> = {
  clearing: {
    trees: 0.5, dead: 0.03, giants: 0.2, rocks: 0.22, bushes: 0.45, ferns: 0.7, grass: 1.0, roots: 0.1, shrooms: 0.03,
    extra: [{ id: 'fw_meadow', from: 0.2, to: 0.66, spacing: 0.75, density: 1.3, scale: [0.9, 1.35], tint: 1.05, low: true, detail: true }],
  },
  temple: {
    trees: 0.24, dead: 0.03, giants: 0.05, rocks: 0.12, bushes: 0.13, ferns: 0.45, grass: 1.1, roots: 0.05, shrooms: 0,
    // the wood has not won here yet: walls and columns still stand on the bank
    extra: [
      { id: 'fw_ruin_wall', from: 0.5, to: 0.72, spacing: 2.9, density: 0.3, scale: [0.95, 1.2], tint: 0.95, low: true, sink: 0.25, faces: true, squash: 0.5 },
      { id: 'fw_ruin_pillar', from: 0.6, to: 0.9, spacing: 3.6, density: 0.2, scale: [1.05, 1.35], tint: 0.9, tall: true, sink: 0.4, clear: 0.9 },
      { id: 'fw_ruin_pillar_broken', from: 0.5, to: 0.95, spacing: 2.6, density: 0.22, scale: [0.9, 1.3], tint: 0.92, tall: true, sink: 0.2 },
    ],
  },
  grove: {
    trees: 0.4, dead: 0.2, giants: 0.24, rocks: 0.24, bushes: 0.3, ferns: 1.0, grass: 0.8, roots: 0.24, shrooms: 0.12,
    extra: [
      { id: 'fw_giant_shroom', from: 0.5, to: 0.68, spacing: 6.0, density: 0.12, scale: [0.85, 1.35], tint: 1, tall: true, sink: 0.15, faces: true },
      { id: 'fw_bramble', from: 0.46, to: 0.66, spacing: 2.2, density: 0.18, scale: [1.0, 1.6], tint: 0.9, low: true, sink: 0.05, squash: 0.6 },
    ],
  },
  roots: {
    trees: 0.44, dead: 0.05, giants: 0.3, rocks: 0.3, bushes: 0.26, ferns: 0.35, grass: 0.5, roots: 0.7, shrooms: 0.04,
    extra: [{ id: 'fw_root_bow', from: 0.46, to: 0.8, spacing: 2.4, density: 0.4, scale: [0.8, 1.5], tint: 0.95, low: true, sink: 0.12, squash: 0.45 }],
  },
  marsh: {
    trees: 0.34, dead: 0.2, giants: 0.06, rocks: 0.08, bushes: 0.2, ferns: 0.6, grass: 1.5, roots: 0.2, shrooms: 0.06,
    extra: [{ id: 'fw_reeds', from: 0.34, to: 0.72, spacing: 1.0, density: 0.9, scale: [0.8, 1.25], tint: 1, low: true, detail: true, squash: 0.62 }],
  },
  roses: {
    trees: 0.24, dead: 0.14, giants: 0.06, rocks: 0.12, bushes: 0.2, ferns: 0.35, grass: 0.9, roots: 0.1, shrooms: 0,
    extra: [
      { id: 'fw_thorn_wall', from: 0.5, to: 0.72, spacing: 2.0, density: 0.6, scale: [1.0, 1.55], tint: 1, low: true, sink: 0.1, faces: true, squash: 0.42 },
      { id: 'fw_thorn_wall', from: 0.72, to: 0.96, spacing: 2.8, density: 0.4, scale: [1.6, 2.3], tint: 0.75, tall: true, sink: 0.2, faces: true },
    ],
  },
  heart: {
    trees: 0.3, dead: 0.03, giants: 0.5, rocks: 0.2, bushes: 0.35, ferns: 1.1, grass: 1.2, roots: 0.4, shrooms: 0.06,
    extra: [{ id: 'fw_root_bow', from: 0.46, to: 0.85, spacing: 2.8, density: 0.4, scale: [1.0, 1.9], tint: 0.95, low: true, sink: 0.12, squash: 0.45 }],
  },
};

/**
 * The lower rim of the picture: undergrowth between the open ground and the camera. Low and dark, so it frames the
 * fight and carries the buttons without hiding anything.
 */
function foreground(theme: FwTheme, s: string): Species[] {
  const base = { from: 0.86, to: 1.01, low: true, front: true, reach: 7 } as const;
  const own: Partial<Record<FwTheme, Species[]>> = {
    temple: [
      { ...base, id: 'fw_ruin_wall', spacing: 5.0, density: 0.1, scale: [1.0, 1.3], tint: 0.62, sink: 0.55, faces: true, squash: 0.5 },
      { ...base, id: 'fw_ruin_pillar_broken', spacing: 5.5, density: 0.07, scale: [1.0, 1.3], tint: 0.62, sink: 0.5, squash: 0.5 },
    ],
    grove: [
      { ...base, id: 'fw_bramble', spacing: 3.0, density: 0.16, scale: [1.2, 1.9], tint: 0.7, sink: 0.05, squash: 0.55 },
      { ...base, id: 'fw_glowshroom', spacing: 5.5, density: 0.06, scale: [1.2, 1.8], tint: 0.9 },
    ],
    roots: [{ ...base, id: 'fw_root_bow', spacing: 4.0, density: 0.12, scale: [1.0, 1.6], tint: 0.66, sink: 0.2, squash: 0.35 }],
    marsh: [{ ...base, id: 'fw_reeds', spacing: 1.2, density: 0.55, scale: [0.9, 1.3], tint: 0.7, detail: true, squash: 0.6 }],
    roses: [{ ...base, id: 'fw_thorn_wall', spacing: 3.2, density: 0.14, scale: [1.0, 1.5], tint: 0.62, sink: 0.1, faces: true, squash: 0.4 }],
    heart: [{ ...base, id: 'fw_root_bow', spacing: 4.0, density: 0.12, scale: [1.0, 1.7], tint: 0.66, sink: 0.2, squash: 0.35 }],
  };
  return [
    ...(own[theme] ?? []),
    { ...base, id: 'fw_rock_mossy', spacing: 4.4, density: 0.09, scale: [1.2, 2.0], tint: 0.58, sink: 0.15, squash: 0.6 },
    { ...base, id: 'fw_stump', spacing: 6.0, density: 0.05, scale: [1.1, 1.7], tint: 0.6, sink: 0.1, squash: 0.7 },
    { ...base, id: 'fw_bush' + s, spacing: 2.1, density: 0.3, scale: [1.2, 2.0], tint: theme === 'grove' ? 0.74 : 0.62, sink: 0.08, squash: 0.66 },
    { ...base, id: 'fw_fern', spacing: 1.7, density: 0.4, scale: [1.3, 2.0], tint: 0.54, detail: true, squash: 0.8 },
    { ...base, id: 'fw_grass', spacing: 0.9, density: 0.5, scale: [1.0, 1.5], tint: 0.64, detail: true },
  ];
}

function forest(theme: FwTheme): Species[] {
  const s = WOOD[theme].suffix;
  const e = EDGE[theme];
  const list: Species[] = [
    ...foreground(theme, s),
    { id: 'fw_tree_giant' + s, from: 0.66, to: 1.01, spacing: 7.5, density: e.giants, scale: [0.8, 1.15], tint: 0.88, tall: true, sink: 0.35, clear: 1.7, faces: true, veil: 5 },
    ...(e.extra ?? []),
    { id: 'fw_tree' + s, from: 0.62, to: 1.01, spacing: 2.7, density: e.trees, scale: [1.0, 1.45], tint: 0.9, tall: true, sink: 0.25, veil: 6.5 },
    { id: theme === 'marsh' ? 'fw_tree_dead_marsh' : 'fw_tree_dead', from: 0.6, to: 0.98, spacing: 3.0, density: e.dead, scale: [0.9, 1.4], tint: 0.9, tall: true, sink: 0.2, veil: 3.5 },
    { id: 'fw_verge' + s, from: 0.36, to: 0.56, spacing: 0.95, density: 1.5, scale: [0.8, 1.5], tint: 0.95, low: true, sink: 0.02 },
    { id: 'fw_rock_mossy', from: 0.47, to: 0.74, spacing: 1.6, density: e.rocks, scale: [0.9, 1.7], tint: 0.95, low: true, sink: 0.12, squash: 0.72 },
    { id: 'fw_bush' + s, from: 0.52, to: 0.9, spacing: 1.4, density: e.bushes, scale: [0.8, 1.25], tint: theme === 'temple' ? 0.74 : theme === 'roots' ? 0.8 : 0.92, low: true, sink: 0.05, detail: true, squash: 0.72 },
    { id: 'fw_fern', from: 0.42, to: 0.8, spacing: 0.8, density: e.ferns, scale: [0.9, 1.5], tint: 1, low: true, detail: true },
    { id: 'fw_grass', from: 0.36, to: 0.7, spacing: 0.55, density: e.grass, scale: [0.8, 1.3], tint: 1, low: true, detail: true },
    { id: 'fw_roots', from: 0.42, to: 0.6, spacing: 2.2, density: e.roots, scale: [1.0, 1.6], tint: 0.95, low: true, detail: true },
    { id: 'fw_glowshroom', from: 0.46, to: 0.62, spacing: 3.6, density: e.shrooms, scale: [0.9, 1.6], tint: 1, low: true },
    // the roof behind the first row, and dark leaves at the lower rim of the picture (far enough south to cover nothing)
    { id: 'fw_canopy' + s, from: 0.97, to: 1.01, spacing: 2.6, density: 0.26, scale: [0.95, 1.25], tint: 0.42, tall: true, overhead: true, sink: -2.0, reach: 6, veil: 5 },
  ];
  return list.filter((sp) => sp.density > 0);
}

interface ThemeLook {
  profile: LightProfile;
  /** Brightness of the open ground in the shade (0..1 of the lit tone). */
  shade: number;
  ground: GroundStyle;
  bank: BankStyle;
  pools: RegionLook['pools'];
  atmosphere: RegionLook['atmosphere'];
}
const LOOKS: Record<FwTheme, ThemeLook> = {
  clearing: {
    profile: CLEARING,
    shade: 0.8,
    ground: CLEARING_GROUND,
    bank: { top: 0x74824c, topDark: 0x46573f, rock: 0x857c6c, rockDark: 0x5c5552, soft: true, rise: 0.45 },
    pools: { radius: 6.6, strength: 0.76, per100: 1.5, small: 0.68, onPath: 0.9 },
    atmosphere: { mist: 0.5, mistColor: 0xb9b8b8, shafts: 5, shaftStrength: 0.17, motes: 110, moteColor: 0xffd58a, blink: 0.25, leaves: 30, leafColor: 0x9a8a48 },
  },
  temple: {
    profile: TEMPLE,
    shade: 0.8,
    ground: TEMPLE_GROUND,
    bank: { top: 0x6c7566, topDark: 0x474f56, rock: 0x9a948c, rockDark: 0x68626c, soft: true, rise: 0.45 },
    pools: { radius: 5.6, strength: 0.74, per100: 1.2, small: 0.66, onPath: 0.9 },
    atmosphere: { mist: 0.5, mistColor: 0xb4b2d2, shafts: 6, shaftStrength: 0.2, motes: 120, moteColor: 0xffe2b0, blink: 0.1, leaves: 18, leafColor: 0x9aa08c },
  },
  grove: {
    profile: GROVE,
    shade: 0.86,
    ground: GROVE_GROUND,
    bank: { top: 0x486c66, topDark: 0x33525c, rock: 0x5f7078, rockDark: 0x42525e, soft: true, rise: 0.45 },
    pools: { radius: 5.4, strength: 0.72, per100: 1.3, small: 0.66, onPath: 0.9 },
    atmosphere: { mist: 0.7, mistColor: 0x8fb4c0, shafts: 4, shaftStrength: 0.07, motes: 160, moteColor: FW.cyan, blink: 1, leaves: 20, leafColor: 0x4a6a58 },
  },
  roots: {
    profile: ROOTS,
    shade: 0.86,
    ground: ROOTS_GROUND,
    bank: { top: 0x6c5642, topDark: 0x443634, rock: 0x86766a, rockDark: 0x5a4c49, soft: true, rise: 0.45 },
    pools: { radius: 5.4, strength: 0.74, per100: 1.4, small: 0.66, onPath: 0.9 },
    atmosphere: { mist: 0.45, mistColor: 0xc8a898, shafts: 6, shaftStrength: 0.2, motes: 80, moteColor: 0xffc070, blink: 0.1, leaves: 95, leafColor: 0xb8662e },
  },
  marsh: {
    profile: MARSH,
    shade: 0.86,
    ground: MARSH_GROUND,
    bank: { top: 0x7c8450, topDark: 0x4e5a42, rock: 0x6c6a58, rockDark: 0x484a42, soft: true, rise: 0.45 },
    pools: { radius: 5.0, strength: 0.7, per100: 1.1, small: 0.62, onPath: 0.9 },
    atmosphere: { mist: 1.35, mistColor: 0xb4c49a, shafts: 3, shaftStrength: 0.12, motes: 150, moteColor: 0xc8f08a, blink: 0.8, leaves: 6, leafColor: 0x8a8648 },
  },
  roses: {
    profile: ROSES,
    shade: 0.84,
    ground: ROSES_GROUND,
    bank: { top: 0x666450, topDark: 0x454346, rock: 0x86807c, rockDark: 0x584c58, soft: true, rise: 0.45 },
    pools: { radius: 8, strength: 0.78, per100: 0.9, small: 0.62, onPath: 0.9 },
    atmosphere: { mist: 0.45, mistColor: 0xb4a4b4, shafts: 4, shaftStrength: 0.16, motes: 90, moteColor: 0xffc0a0, blink: 0.2, leaves: 80, leafColor: 0xa03a48 },
  },
  heart: {
    profile: HEART,
    shade: 0.84,
    ground: HEART_GROUND,
    bank: { top: 0x64704f, topDark: 0x3f4c42, rock: 0x74705e, rockDark: 0x4a4a48, soft: true, rise: 0.45 },
    // a stage: one great pool of light around the ritual circle
    pools: { radius: 8, strength: 0.76, per100: 0.8, small: 0.6, onPath: 0.6 },
    atmosphere: { mist: 0.7, mistColor: 0x9ab8a8, shafts: 5, shaftStrength: 0.11, motes: 150, moteColor: 0xffc860, blink: 0.6, leaves: 45, leafColor: 0xb8883e },
  },
};

export function fluesterwaldLook(layout: RoomLayout): RegionLook {
  const theme = fwTheme(layout.theme);
  const t = LOOKS[theme];
  const { suffix, tones } = WOOD[theme];
  // the medallion is a landmark: always in temples and arenas, in every other clearing only now and then
  const boss = layout.roomType === 'boss' || layout.roomType === 'miniboss';
  const sigil = theme === 'temple' || boss || (theme === 'clearing' && (layout.roomType === 'start' || (layout.seed * 7) % 10 < 4));
  return {
    profile: t.profile,
    ground: { ...t.ground, sigil, wet: theme === 'heart' ? ritualDitch(layout) : undefined },
    bank: t.bank,
    species: forest(theme),
    groundInfo: GROUND_INFO,
    groundShade: t.shade,
    growth: { color: TONES[tones].moss, amount: theme === 'temple' ? 0.8 : 1 },
    pools: t.pools,
    atmosphere: t.atmosphere,
    tall: /tree|arch|gate_living|giant_shroom|pillar|statue|banner|canopy/,
    // the grove is night by its colour; hatched shut on top of that, wolves would be found too late
    sight: 0.15,
    propTint: theme === 'grove' || theme === 'temple' ? (v) => (/fern|bush|grass/.test(v) ? 0.78 : 1) : undefined,
    lowStandIn: (v) => (/tree|shroom/.test(v) ? 'fw_bush' + suffix : v),
    remap: (v) => (suffix && /^fw_(tree|bush|tree_giant|root_arch|gate_living)$/.test(v) ? v + suffix : theme === 'marsh' && v === 'fw_tree_dead' ? 'fw_tree_dead_marsh' : theme === 'roses' && v === 'fw_bramble' ? 'fw_rose_bramble' : v),
  };
}
