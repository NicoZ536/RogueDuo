/**
 * Flüsterwald kit pieces in the "Kupferstich" look, registered as prop visuals so layouts place them by id and the
 * kit merges them into a handful of draw calls. The generators live in ./fw: growth.ts (trunks, crowns, ferns …)
 * and ruins.ts (masonry); this file composes them into the ids of docs/CONTENT_IDS.md.
 *
 * Material language: bark = wood (grain strokes along the trunk), canopy / moss = foliage (stippled tone, sways in
 * the wind), masonry = stone (hatch + stipple, worn edges catch the light), glow = soul cyan / corona gold.
 */
import { tine } from '../../models/anatomy';
import { radial } from '../../models/compose';
import type { PartDef } from '../../models/types';
import { registerInteractableVisual, registerPropVisual } from '../props';
import { brambleParts, crownParts, fernParts, flowerParts, grassParts, hash, rootParts, trunkFace, trunkParts } from './fw/growth';
import type { TrunkSpec } from './fw/growth';
import { FW, FW_DARK } from './fw/palette';
import { archParts, chestParts, columnParts, crateParts, lanternParts, portalParts, ruinWallParts, runeStoneParts, shrineParts, statueParts, urnParts } from './fw/ruins';

export { FW } from './fw/palette';

const B = 'root';

interface Tones {
  leaf: readonly [number, number, number];
  core: number;
  bark: number;
}
const LIGHT: Tones = { leaf: [FW.leafLight, FW.leaf, FW.leafDeep], core: FW.leafCore, bark: FW.bark };
const DARK: Tones = { leaf: [FW_DARK.leafLight, FW_DARK.leaf, FW_DARK.leafDeep], core: FW_DARK.leafCore, bark: FW_DARK.bark };

const branch = (from: [number, number, number], az: number, len: number, rise: number, r: number, color: number): PartDef => {
  const s = Math.sin(az);
  const c = Math.cos(az);
  return { ...tine(B, [[0, 0, 0], [s * len * 0.35, rise * 0.25, c * len * 0.35], [s * len * 0.75 + c * len * 0.1, rise * 0.7, c * len * 0.75 - s * len * 0.1], [s * len, rise, c * len]], r, { color, mat: 'wood', sides: 6, subdiv: 1, tip: r * 0.2 }), pos: from };
};

/** The ancients: massive buttressed trunks that carry the scene; their crowns stay above the camera frustum. */
const giant = (v: number): PartDef[] => {
  const t: TrunkSpec = { seed: v * 13 + 5, r: 0.92, h: 6.4, lobes: 6 + (v % 2), sides: 26, rings: 12, rootLen: 3.0, lean: [(hash(v + 3) - 0.5) * 1.6, -0.5] };
  const parts = trunkParts(t, FW.bark);
  for (let i = 0; i < 4; i++) parts.push(branch([(t.lean as [number, number])[0] * 0.55, 3.9 + i * 0.55, -0.2], i * 1.7 + hash(v + i) * 0.8, 1.8 + hash(v + 9 + i), 1.2, 0.24 - i * 0.03, FW.bark));
  parts.push(...trunkFace(t, 1.45, FW.cyan, 0x17121c, FW.bark));
  // shelf fungi climbing the trunk
  for (let i = 0; i < 4; i++) {
    const a = 1.0 + i * 0.16 + hash(v + 60) * 0.5;
    const y = 0.75 + i * 0.36;
    parts.push({ shape: 'shell', bone: B, r: [0.24 - i * 0.03, 0.07, 0.2 - i * 0.02], az: [0, 360], pol: [0, 100], thickness: 0, segs: [9, 3], pos: [Math.sin(a) * (1.06 - i * 0.05), y, Math.cos(a) * (1.06 - i * 0.05)], color: 0x4c7c7c, mat: 'skin' });
    parts.push({ shape: 'torus', bone: B, r: 0.215 - i * 0.028, tube: 0.014, segs: 12, sides: 3, pos: [Math.sin(a) * (1.06 - i * 0.05), y - 0.008, Math.cos(a) * (1.06 - i * 0.05)], scale: [1, 1, 0.84], color: FW.cyan, emissive: 1 });
  }
  return parts;
};

/** Forest tree: slimmer trunk, forked, layered crown of leaf clumps. */
const tree = (v: number, tones: Tones): PartDef[] => {
  const h = 4.3 + hash(v + 2) * 1.2;
  const t: TrunkSpec = { seed: v * 7 + 3, r: 0.34 + hash(v) * 0.12, h, lobes: 4 + (v % 2), sides: 14, rings: 8, rootLen: 2.6 };
  const lean: [number, number] = [(hash(v + 5) - 0.5) * 1.0, (hash(v + 6) - 0.5) * 0.5];
  t.lean = lean;
  const parts = trunkParts(t, tones.bark);
  for (let i = 0; i < 2; i++) parts.push(branch([lean[0] * 0.5, h * (0.55 + i * 0.14), lean[1] * 0.5], hash(v + 20 + i) * 6.28, 1.2, 0.9, 0.12, tones.bark));
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + hash(v + 31) * 6;
    const ring = i === 0 ? 0 : 1.0 + hash(v + 40 + i) * 0.35;
    const r = i === 0 ? 1.25 : 0.85 + hash(v + 50 + i) * 0.3;
    parts.push(...crownParts({ seed: v * 17 + i, c: [lean[0] + Math.cos(a) * ring, h + (i === 0 ? 0.55 : (hash(v + 60 + i) - 0.4) * 0.8), lean[1] + Math.sin(a) * ring], r: [r, r * 0.66, r], leaves: i === 0 ? 40 : 26, size: 0.58 }, tones.leaf[i % 3] as number, tones.core));
  }
  return parts;
};

const deadTree = (v: number): PartDef[] => {
  const h = 3.4;
  const t: TrunkSpec = { seed: v * 19 + 2, r: 0.36, h, lobes: 4, sides: 14, rings: 8, rootLen: 2.8, lean: [(hash(v) - 0.5) * 1.2, (hash(v + 1) - 0.5) * 0.6] };
  const parts = trunkParts(t, FW.barkDark, 1.1);
  for (let i = 0; i < 5; i++) {
    const u = 0.45 + i * 0.13;
    parts.push(branch([(t.lean as [number, number])[0] * u * u, h * u, (t.lean as [number, number])[1] * u * u], i * 2.1 + hash(v + i) * 1.2, 1.5 - i * 0.12, 0.9 + hash(v + 8 + i) * 0.7, 0.13 - i * 0.012, FW.barkDark));
  }
  return parts;
};

const bush = (v: number, tones: Tones): PartDef[] => [
  ...crownParts({ seed: v + 401, c: [0, 0.3, 0], r: [0.56, 0.42, 0.5], leaves: 26, size: 0.38 }, tones.leaf[1], tones.core),
  ...crownParts({ seed: v + 431, c: [0.42, 0.2, 0.2], r: [0.36, 0.28, 0.34], leaves: 14, size: 0.34 }, tones.leaf[v % 2 === 0 ? 0 : 2], tones.core),
  ...crownParts({ seed: v + 461, c: [-0.36, 0.18, 0.12], r: [0.32, 0.25, 0.3], leaves: 11, size: 0.32 }, tones.leaf[2], tones.core),
];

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

const shroom = (v: number): PartDef[] => {
  const out: PartDef[] = [];
  const n = 3 + Math.floor(hash(v) * 2);
  for (let i = 0; i < n; i++) {
    const a = hash(v * 3 + i) * 6.28;
    const d = i === 0 ? 0 : 0.16 + hash(v + i * 5) * 0.24;
    const h = (i === 0 ? 0.42 : 0.2) + hash(v + i * 11) * 0.22;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const k = (i === 0 ? 1.25 : 0.75) + hash(v + i) * 0.4;
    out.push({ shape: 'loft', bone: B, path: [[x, 0, z, 0.035 * k], [x, h, z, 0.028 * k]], sides: 4, capStart: 'none', capEnd: 'none', color: FW.bone, shade: 0.8, mat: 'bone' });
    out.push({ shape: 'lathe', bone: B, profile: [[0.12, -0.025], [0.13, 0.0], [0.1, 0.045], [0.04, 0.078], [0, 0.085]], sides: 8, subdiv: 0, pos: [x, h, z], rot: [(hash(v + i * 2) - 0.5) * 30, 0, (hash(v + i * 3) - 0.5) * 30], scale: k, color: 0x3a5f66, mat: 'skin' });
    out.push({ shape: 'torus', bone: B, r: 0.122 * k, tube: 0.012 * k, segs: 9, sides: 3, pos: [x, h - 0.012 * k, z], color: FW.cyan, emissive: 1 });
    out.push({ shape: 'sphere', bone: B, r: 0.022 * k, detail: 0, pos: [x + 0.04 * k, h + 0.06 * k, z + 0.02 * k], color: FW.cyan, emissive: 1 });
  }
  return out;
};

/** A felled ancient: buttressed foot, broken rim, growth rings and a heart crack (also used three times as large). */
const stump: PartDef[] = [
  ...trunkParts({ seed: 71, r: 0.4, h: 0.52, lobes: 5, sides: 22, rings: 6, rootLen: 2.0, lean: [0, 0] }, FW.bark),
  { shape: 'cyl', bone: B, r: 0.375, h: 0.05, sides: 20, pos: [0, 0.56, 0], noise: [0.02, 6, 3], color: 0xa08a68, mat: 'wood' },
  ...[0.31, 0.24, 0.17, 0.1].map((r, i): PartDef => ({ shape: 'torus', bone: B, r, tube: 0.008, segs: 18, sides: 3, pos: [0.012 * i, 0.587, 0.008 * i], color: 0x5e4a38, mat: 'wood' })),
  { shape: 'extrude', bone: B, outline: [[-0.3, 0.012], [-0.08, -0.018], [0.05, 0.022], [0.33, -0.01], [0.06, 0.05], [-0.1, 0.02]], depth: 0.01, pos: [0, 0.588, 0], rot: [-90, 30, 0], color: 0x2a1f1c, mat: 'wood', smooth: 0 },
  ...[0, 1, 2, 3, 4, 5, 6].map((i): PartDef => ({ shape: 'cone', bone: B, r: 0.06, h: 0.1 + hash(i + 3) * 0.16, sides: 4, pos: [Math.cos(i * 0.62 + 2.2) * 0.37, 0.52, Math.sin(i * 0.62 + 2.2) * 0.37], color: FW.bark, mat: 'wood', smooth: 0 })),
  ...grassParts(12, [FW.leaf], 8, 0.7, 0.3),
];

const log: PartDef[] = [
  { shape: 'loft', bone: B, path: [[-0.95, 0.24, 0, 0.25], [-0.3, 0.25, 0.04, 0.24], [0.5, 0.24, -0.02, 0.22], [0.95, 0.23, 0.02, 0.21]], sides: 9, capStart: 'flat', capEnd: 'flat', noise: [0.03, 4, 2], color: FW.bark, mat: 'bark' },
  { ...tine(B, [[0.2, 0.4, 0], [0.3, 0.62, 0.1], [0.32, 0.8, 0.22]], 0.06, { color: FW.barkDark, mat: 'wood', sides: 5, subdiv: 0 }) },
  { shape: 'shell', bone: B, r: [0.5, 0.14, 0.24], az: [0, 360], pol: [0, 85], thickness: 0, segs: [8, 2], pos: [-0.3, 0.42, 0], noise: [0.05, 4, 6], color: FW.moss, mat: 'foliage' },
];

const sporepod: PartDef[] = [
  { shape: 'lathe', bone: B, profile: [[0.14, 0], [0.36, 0.28], [0.34, 0.6], [0.16, 0.86], [0.05, 0.94]], sides: 14, subdiv: 1, lobes: 7, lobeDepth: 0.1, color: 0x55604a, mat: 'foliage' },
  ...radial({ shape: 'extrude', bone: B, outline: [[0, -0.2], [0.035, 0], [0, 0.2], [-0.035, 0]], depth: 0.05, color: FW.cyan, emissive: 1 }, 7, 0.33, { y: 0.45, startDeg: 26 }),
  { shape: 'sphere', bone: B, r: 0.09, detail: 0, pos: [0, 0.96, 0], color: FW.cyan, emissive: 1 },
  ...[0, 90, 180, 270].map((a): PartDef => ({ ...tine(B, [[0.14, 0.05, 0], [0.45, 0.16, 0], [0.62, 0.02, 0.05]], 0.05, { color: 0x3d4a3c, mat: 'wood', sides: 4, subdiv: 0 }), rot: [0, a + 30, 0] })),
];

const campfire: PartDef[] = [
  ...radial({ shape: 'sphere', bone: B, r: 0.13, detail: 0, squash: [1, 0.7, 1], noise: [0.03, 5, 1], color: FW.stoneDark, mat: 'stone', smooth: 30 }, 8, 0.5, { y: 0.06 }),
  ...radial({ shape: 'loft', bone: B, path: [[0, 0.05, 0.44, 0.06], [0, 0.2, 0.0, 0.05]], sides: 5, capStart: 'flat', capEnd: 'flat', color: FW.barkDark, mat: 'wood' }, 5, 0, { y: 0 }),
  // the flame: layered tongues of burning gold leaf
  { shape: 'lathe', bone: B, profile: [[0.02, 0.06], [0.19, 0.18], [0.13, 0.42], [0.03, 0.72]], sides: 7, lobes: 3, lobeDepth: 0.25, lobeTwist: 80, color: FW.ember, emissive: 1 },
  { shape: 'lathe', bone: B, profile: [[0.02, 0.08], [0.1, 0.2], [0.06, 0.4], [0.01, 0.56]], sides: 6, lobes: 3, lobeDepth: 0.2, lobeTwist: -60, color: 0xffd98a, emissive: 1 },
];

const bones: PartDef[] = [
  { shape: 'sphere', bone: B, r: 0.13, detail: 1, squash: [0.95, 0.9, 1.15], pos: [0, 0.11, 0], color: FW.bone, mat: 'bone' },
  { shape: 'rbox', bone: B, size: [0.11, 0.06, 0.1], pos: [0, 0.05, 0.14], round: 0.5, color: FW.bone, shade: 0.9, mat: 'bone' },
  { shape: 'sphere', bone: B, r: 0.03, detail: 0, pos: [0.05, 0.13, 0.115], color: FW.disc, mirror: true },
  ...[0, 1, 2, 3].map((i): PartDef => ({ shape: 'torus', bone: B, r: 0.17 - i * 0.012, tube: 0.016, arc: 190, segs: 7, sides: 4, pos: [0.38 + i * 0.1, 0.02, -0.25], rot: [0, 95, 82], color: FW.bone, shade: 0.9, mat: 'bone' })),
  { shape: 'loft', bone: B, path: [[-0.5, 0.03, 0.1, 0.03], [-0.3, 0.03, 0.2, 0.02], [-0.1, 0.03, 0.34, 0.03]], sides: 5, color: FW.bone, shade: 0.85, mat: 'bone' },
];

const banner: PartDef[] = [
  { shape: 'loft', bone: B, path: [[0, -0.05, 0, 0.05], [0.03, 1.6, 0.02, 0.04], [-0.02, 3.2, 0, 0.032]], sides: 6, color: FW.woodDark, mat: 'wood' },
  { shape: 'torus', bone: B, r: 0.13, tube: 0.022, segs: 14, sides: 4, pos: [-0.02, 3.36, 0], rot: [90, 0, 0], color: FW.gold, mat: 'metal', gloss: 0.8 },
  { shape: 'loft', bone: B, path: [[-0.1, 2.92, 0, 0.026], [0.86, 2.9, 0, 0.022]], sides: 5, color: FW.woodDark, mat: 'wood' },
  { shape: 'extrude', bone: B, outline: [[0, 0], [0.74, 0], [0.72, -0.8], [0.76, -1.6], [0.6, -1.34], [0.5, -1.72], [0.36, -1.36], [0.2, -1.66], [0.14, -1.3], [-0.02, -1.5], [0.03, -0.8]], depth: 0.025, pos: [0.08, 2.88, 0], color: FW.blood, mat: 'cloth' },
  { shape: 'cyl', bone: B, r: 0.15, h: 0.03, sides: 16, pos: [0.45, 2.2, 0.012], rot: [90, 0, 0], color: FW.disc },
  { shape: 'torus', bone: B, r: 0.18, tube: 0.024, segs: 16, sides: 4, pos: [0.45, 2.2, 0.02], rot: [90, 0, 0], color: FW.gold, emissive: 0.7 },
  ...radial({ shape: 'sphere', bone: B, r: 0.1, detail: 0, squash: [1.2, 0.8, 1], color: FW.stoneDark, mat: 'stone', smooth: 20 }, 5, 0.13, { y: 0.05 }),
];

let registered = false;
/** Register the kit pieces (idempotent). */
export function registerFluesterwaldProps(): void {
  if (registered) return;
  registered = true;
  const st = { castShadow: false };
  registerPropVisual('fw_tree_giant', { parts: giant, variants: 3, height: 6, ...st });
  registerPropVisual('fw_tree', { parts: (v) => tree(v + 11, LIGHT), variants: 4, height: 5, ...st });
  registerPropVisual('fw_tree_dark', { parts: (v) => tree(v + 23, DARK), variants: 4, height: 5, ...st });
  registerPropVisual('fw_tree_dead', { parts: deadTree, variants: 3, height: 4, ...st });
  registerPropVisual('fw_canopy', { parts: (v) => crownParts({ seed: v * 9 + 1, c: [0, 0.4, 0], r: [1.6, 0.9, 1.5], leaves: 40, size: 0.7 }, LIGHT.leaf[v % 3] as number, LIGHT.core), variants: 3, height: 2, ...st });
  registerPropVisual('fw_canopy_dark', { parts: (v) => crownParts({ seed: v * 9 + 4, c: [0, 0.4, 0], r: [1.6, 0.9, 1.5], leaves: 40, size: 0.7 }, DARK.leaf[v % 3] as number, DARK.core), variants: 3, height: 2, ...st });
  registerPropVisual('fw_grass', { parts: (v) => grassParts(v, [v % 2 === 0 ? FW.leaf : FW.leafLight], 16, 0.5, 0.5), variants: 4, height: 0.5, ...st });
  registerPropVisual('fw_stump', { parts: stump, height: 0.5, ...st });
  registerPropVisual('fw_rock', { parts: rock(false), variants: 4, height: 0.7, ...st });
  registerPropVisual('fw_rock_mossy', { parts: rock(true), variants: 4, height: 0.7, ...st });
  registerPropVisual('fw_ruin_pillar', { parts: (v) => columnParts(3.2, false, v), variants: 2, height: 4.2, ...st });
  registerPropVisual('fw_ruin_pillar_broken', { parts: (v) => columnParts(0.7 + hash(v) * 1.1, true, v), variants: 3, height: 1.8, ...st });
  registerPropVisual('fw_ruin_arch', { parts: archParts(0), height: 4.4, ...st });
  registerPropVisual('fw_ruin_arch_broken', { parts: archParts(5), height: 4.4, ...st });
  registerPropVisual('fw_ruin_wall', { parts: ruinWallParts, variants: 3, height: 1.4, ...st });
  registerPropVisual('fw_statue', { parts: statueParts, height: 3.4, ...st });
  registerPropVisual('fw_glowshroom', { parts: shroom, variants: 4, height: 0.5, ...st });
  registerPropVisual('fw_glowflower', { parts: (v) => flowerParts(v, FW.leafDeep, 0x8fb8c8, FW.cyan), variants: 4, height: 0.6, ...st });
  registerPropVisual('fw_fern', { parts: (v) => fernParts(v, v % 2 === 0 ? [FW.leafLight, FW.leaf] : [FW.leaf, FW.leafDeep]), variants: 4, height: 0.5, ...st });
  registerPropVisual('fw_roots', { parts: (v) => rootParts(v, FW.bark), variants: 4, height: 0.2, ...st });
  registerPropVisual('fw_bramble', { parts: (v) => brambleParts(v, FW.barkDark, 0xb9a07c, FW.leafDeep), variants: 3, height: 1, ...st });
  registerPropVisual('fw_bush', { parts: (v) => bush(v, LIGHT), variants: 3, height: 0.8, ...st });
  registerPropVisual('fw_bush_dark', { parts: (v) => bush(v, DARK), variants: 3, height: 0.8, ...st });
  registerPropVisual('fw_log', { parts: log, height: 0.5, ...st });
  registerPropVisual('fw_lantern', { parts: lanternParts, height: 2.1, light: { color: FW.gold, intensity: 1.1, radius: 7, z: 1.4, flicker: 0.18 }, ...st });
  registerPropVisual('fw_sporepod', { parts: sporepod, castShadow: true, height: 1, light: { color: FW.cyan, intensity: 0.5, radius: 3.5, z: 0.7 } });
  registerPropVisual('campfire', { parts: campfire, height: 0.7, light: { color: 0xff8a3c, intensity: 1.3, radius: 8, z: 0.8, flicker: 0.35 }, ...st });
  registerPropVisual('bones', { parts: bones, height: 0.25, ...st });
  registerPropVisual('banner', { parts: banner, height: 3.4, ...st });
  registerPropVisual('crate', { parts: crateParts, castShadow: true, height: 0.9 });
  registerPropVisual('urn', { parts: urnParts, castShadow: true, height: 1.05 });
  // interactables that carry the leitmotif: every portal, shrine and rune stone is a small eclipse
  registerInteractableVisual('exit_portal', { parts: portalParts, castShadow: true, height: 3.2, glow: FW.cyan, light: { color: FW.cyan, intensity: 1.1, radius: 7, z: 1.6 } });
  registerInteractableVisual('shrine', { parts: shrineParts, castShadow: true, height: 2.1, glow: FW.gold, light: { color: FW.gold, intensity: 0.9, radius: 6, z: 1.3 } });
  registerInteractableVisual('rune_stone', { parts: runeStoneParts, castShadow: true, height: 1.8, glow: FW.cyan });
  registerInteractableVisual('chest', { parts: chestParts, castShadow: true, height: 0.95, glow: FW.gold });
}
