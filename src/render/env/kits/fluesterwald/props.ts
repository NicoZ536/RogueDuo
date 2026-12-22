/**
 * Flüsterwald kit pieces in the "Kupferstich" look, registered as prop visuals so layouts place them by id and the
 * kit merges them into a handful of draw calls. This file composes the generators (growth, trees, flora, ruins,
 * gates, camp) into the ids of docs/CONTENT_IDS.md.
 *
 * Material language: bark = wood (grain strokes along the trunk), canopy / moss = foliage (stippled tone, sways in
 * the wind), masonry = stone (hatch + stipple, worn edges catch the light), glow = soul cyan / corona gold.
 */
import { tine } from '../../../models/anatomy';
import { radial } from '../../../models/compose';
import type { PartDef } from '../../../models/types';
import { registerInteractableVisual, registerPropVisual } from '../../props';
import type { StaticVisualDef } from '../../props';
import { bannerParts, bonesParts, bridgeRailParts, cairnParts, campfireParts, cartParts, charmParts, chasmLipParts, tentParts } from './camp';
import { giantShroom, lily, meadow, reeds, roseBramble, shroom, thornWall, verge } from './flora';
import { exitDoorParts, livingGate } from './gates';
import { brambleParts, fernParts, flowerParts, grassParts, hash, rootParts } from './growth';
import { FW, TONES } from './palette';
import { archParts, chestParts, columnParts, crateParts, lanternParts, portalParts, ruinWallParts, runeStoneParts, shrineParts, statueParts, urnParts } from './ruins';
import { bush, canopy, deadTree, giant, heartTree, log, rootArch, rootBow, stump, tree } from './trees';
import type { Habit } from './trees';

export { FW } from './palette';

const B = 'root';

const rock = (mossy: boolean) => (v: number): PartDef[] => {
  const s = 0.8 + hash(v) * 0.55;
  const parts: PartDef[] = [
    { shape: 'sphere', bone: B, r: 0.55 * s, detail: 1, squash: [1.15, 0.72, 0.9], pos: [0, 0.2 * s, 0], rot: [hash(v + 1) * 30, hash(v + 2) * 360, 0], noise: [0.12 * s, 2.2, v], color: FW.stone, shade: 0.9 + hash(v + 4) * 0.2, mat: 'stone', smooth: 30 },
    { shape: 'sphere', bone: B, r: 0.3 * s, detail: 1, squash: [1, 0.8, 1.1], pos: [0.44 * s, 0.1 * s, 0.22 * s], rot: [0, hash(v + 3) * 360, 15], noise: [0.07 * s, 3, v + 5], color: FW.stoneDark, mat: 'stone', smooth: 30 },
    ...grassParts(v + 40, [FW.leaf], 7, 0.62 * s, 0.34),
  ];
  if (mossy) parts.push({ shape: 'shell', bone: B, r: [0.5 * s, 0.3 * s, 0.42 * s], az: [0, 360], pol: [0, 78], thickness: 0, segs: [9, 3], pos: [-0.02, 0.3 * s, 0], noise: [0.06, 3, v], color: FW.moss, mat: 'foliage' });
  return parts;
};

const sporepod: PartDef[] = [
  { shape: 'lathe', bone: B, profile: [[0.14, 0], [0.36, 0.28], [0.34, 0.6], [0.16, 0.86], [0.05, 0.94]], sides: 14, subdiv: 1, lobes: 7, lobeDepth: 0.1, color: 0x55604a, mat: 'foliage' },
  ...radial({ shape: 'extrude', bone: B, outline: [[0, -0.2], [0.035, 0], [0, 0.2], [-0.035, 0]], depth: 0.05, color: FW.cyan, emissive: 1 }, 7, 0.33, { y: 0.45, startDeg: 26 }),
  { shape: 'sphere', bone: B, r: 0.09, detail: 0, pos: [0, 0.96, 0], color: FW.cyan, emissive: 1 },
  ...[0, 90, 180, 270].map((a): PartDef => ({ ...tine(B, [[0.14, 0.05, 0], [0.45, 0.16, 0], [0.62, 0.02, 0.05]], 0.05, { color: 0x3d4a3c, mat: 'wood', sides: 4, subdiv: 0 }), rot: [0, a + 30, 0] })),
];

/** A surfacing root as thick as a leg, with a smaller one twisting around it. */
const rootBowParts = (v: number): PartDef[] => [
  rootBow([-1.5, 0, 0], [1.4, 0, 0.35], 0.62 + hash(v) * 0.3, 0.24, FW.bark, v + 11),
  rootBow([-1.1, 0, 0.4], [1.0, 0, -0.35], 0.42 + hash(v + 1) * 0.3, 0.12, FW.barkDark, v + 12),
  ...grassParts(v + 230, [FW.leaf], 6, 0.9, 0.3),
];

let registered = false;
/** Register the kit pieces (idempotent). */
export function registerFluesterwaldProps(): void {
  if (registered) return;
  registered = true;
  // static dressing: shadows are baked into the light cookie, never drawn into the shadow map
  const prop = (id: string, parts: StaticVisualDef['parts'], height: number, variants = 1, more: Partial<StaticVisualDef> = {}): void => registerPropVisual(id, { parts, variants, height, castShadow: false, ...more });

  // woods: one habit and leaf colour per theme
  const woods: [string, keyof typeof TONES, Habit, number][] = [['', 'clearing', 'round', 11], ['_dark', 'dark', 'tiered', 23], ['_silver', 'silver', 'round', 35], ['_copper', 'copper', 'tiered', 47], ['_marsh', 'marsh', 'willow', 59]];
  for (const [suffix, tones, habit, seed] of woods) {
    const t = TONES[tones];
    prop('fw_tree_giant' + suffix, giant(t), 6, 3);
    prop('fw_tree' + suffix, (v) => tree(t, habit)(v + seed), 5, 4);
    prop('fw_bush' + suffix, bush(t), 0.8, 3);
    prop('fw_canopy' + suffix, canopy(t), 2, 3);
    prop('fw_verge' + suffix, verge(t.moss, FW.stoneDark), 0.2, 5);
  }
  prop('fw_tree_dead', deadTree(FW.barkDark), 4, 3);
  prop('fw_tree_dead_marsh', deadTree(0x5a5446, TONES.marsh.moss), 4, 3);
  prop('fw_heart_tree', heartTree, 12);
  prop('fw_root_arch', rootArch(TONES.copper), 4, 3);
  prop('fw_gate_living', livingGate(TONES.clearing), 4.4, 3);
  prop('fw_root_bow', rootBowParts, 0.9, 4);
  prop('fw_stump', stump, 0.6, 3);
  prop('fw_log', log, 0.5, 3);

  // undergrowth
  prop('fw_grass', (v) => grassParts(v, [v % 2 === 0 ? FW.leaf : FW.leafLight], 16, 0.5, 0.5), 0.5, 4);
  prop('fw_meadow', meadow, 0.5, 5);
  prop('fw_fern', (v) => fernParts(v, v % 2 === 0 ? [FW.leafLight, FW.leaf] : [FW.leaf, FW.leafDeep]), 0.5, 4);
  prop('fw_roots', (v) => rootParts(v, FW.bark), 0.2, 4);
  prop('fw_bramble', (v) => brambleParts(v, FW.barkDark, 0xb9a07c, FW.leafDeep), 1, 3);
  prop('fw_rose_bramble', roseBramble, 1, 3);
  prop('fw_thorn_wall', thornWall, 2, 4);
  prop('fw_glowshroom', shroom, 0.5, 4);
  prop('fw_giant_shroom', giantShroom, 2.4, 2);
  prop('fw_glowflower', (v) => flowerParts(v, FW.leafDeep, 0x8fb8c8, FW.cyan), 0.6, 4);
  prop('fw_reeds', reeds, 1.2, 4);
  prop('fw_lily', lily, 0.15, 5);
  prop('fw_rock', rock(false), 0.7, 4);
  prop('fw_rock_mossy', rock(true), 0.7, 4);
  prop('fw_sporepod', sporepod, 1, 1, { castShadow: true, light: { color: FW.cyan, intensity: 0.5, radius: 3.5, z: 0.7 } });

  // masonry
  prop('fw_ruin_pillar', (v) => columnParts(3.2, false, v), 4.2, 2);
  prop('fw_ruin_pillar_broken', (v) => columnParts(0.7 + hash(v) * 1.1, true, v), 1.8, 3);
  prop('fw_ruin_arch', archParts(0), 4.4);
  prop('fw_ruin_arch_broken', archParts(5), 4.4);
  prop('fw_ruin_wall', ruinWallParts, 1.4, 3);
  prop('fw_statue', statueParts, 3.4);
  prop('fw_lantern', lanternParts, 2.1, 1, { light: { color: FW.gold, intensity: 1.1, radius: 7, z: 1.4, flicker: 0.18 } });

  // traces of people
  prop('tent', tentParts, 1.7);
  prop('campfire', campfireParts, 0.7, 1, { light: { color: 0xff8a3c, intensity: 1.3, radius: 8, z: 0.8, flicker: 0.35 } });
  prop('bones', bonesParts, 0.25, 2);
  prop('banner', bannerParts, 3.4);
  prop('crate', crateParts, 0.9, 1, { castShadow: true });
  prop('urn', urnParts, 1.05, 1, { castShadow: true });
  prop('fw_cart', cartParts, 1);
  prop('fw_charm', charmParts, 2.8, 3);
  prop('fw_cairn', cairnParts, 1.3, 3);
  prop('fw_bridge_rail', bridgeRailParts, 0.7, 4);
  prop('fw_chasm_lip', chasmLipParts, 0.2, 6);

  // interactables that carry the leitmotif: every gate, portal, shrine and rune stone is a small eclipse
  registerInteractableVisual('exit_door', { parts: exitDoorParts, castShadow: true, height: 3.6, glow: FW.gold, light: { color: FW.gold, intensity: 1.0, radius: 6, z: 1.2 } });
  registerInteractableVisual('exit_portal', { parts: portalParts, castShadow: true, height: 3.2, glow: FW.cyan, light: { color: FW.cyan, intensity: 1.1, radius: 7, z: 1.6 } });
  registerInteractableVisual('shrine', { parts: shrineParts, castShadow: true, height: 2.1, glow: FW.gold, light: { color: FW.gold, intensity: 0.9, radius: 6, z: 1.3 } });
  registerInteractableVisual('rune_stone', { parts: runeStoneParts, castShadow: true, height: 1.8, glow: FW.cyan });
  registerInteractableVisual('chest', { parts: chestParts, castShadow: true, height: 0.95, glow: FW.gold });
}
