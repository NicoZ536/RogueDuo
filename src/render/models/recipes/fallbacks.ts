/**
 * Neutral stand-in recipes, one per archetype. Used when a model id has no registered recipe: the registry picks an
 * archetype from the id / hints and a palette from the region prefix, so unknown content still shows a plausible,
 * art-direction-conform figure (and never crashes). The model agent replaces them id by id.
 */
import { leafOutline, radial } from '../compose';
import type { Archetype, ModelRecipe, Palette, PartDef } from '../types';

function biped(palette: Palette, heavy: boolean, construct: boolean): PartDef[] {
  const w = heavy ? 1.7 : 1;
  const parts: PartDef[] = [
    { shape: 'box', bone: 'hips', size: [0.3 * w, 0.2, 0.22 * w], color: 'dark', bevel: 0.15 },
    { shape: 'box', bone: 'spine', size: [0.28 * w, 0.24, 0.2 * w], pos: [0, 0.06, 0], color: 'base' },
    { shape: 'box', bone: 'chest', size: [0.38 * w, 0.34, 0.26 * w], pos: [0, 0.08, 0], color: 'base', taper: [1.2, 1.05], bevel: 0.14 },
    { shape: 'crystal', bone: 'chest', r: 0.05 * w, h: 0.12 * w, pos: [0, 0.1, 0.14 * w], color: 'accent', emissive: 1 },
    { shape: 'box', bone: 'head', size: [0.22 * (heavy ? 1.3 : 1), 0.24, 0.24 * (heavy ? 1.3 : 1)], pos: [0, 0.1, 0.01], color: construct ? 'metal' : 'skin', bevel: 0.2, taper: 0.9 },
    { shape: 'box', bone: 'head', size: [0.15, 0.03, 0.03], pos: [0, 0.12, heavy ? 0.16 : 0.125], color: 'accent', emissive: 1 },
    { shape: 'box', bone: 'upperarm_L', size: [0.13 * w, heavy ? 0.44 : 0.28, 0.14 * w], pos: [0, heavy ? -0.2 : -0.13, 0], color: 'secondary', taper: 1.1, mirror: true },
    { shape: 'box', bone: 'upperarm_L', size: [0.2 * w, 0.14, 0.22 * w], pos: [0.02, 0.04, 0], color: 'metal', taper: 0.75, bevel: 0.16, mirror: true },
    { shape: 'box', bone: 'forearm_L', size: [0.12 * w, heavy ? 0.42 : 0.25, 0.13 * w], pos: [0, heavy ? -0.2 : -0.12, 0], color: 'skin', taper: 1.2, mirror: true },
    { shape: 'box', bone: 'hand_L', size: [0.11 * w, 0.12 * w, 0.11 * w], pos: [0, -0.05, 0], color: 'dark', mirror: true },
    { shape: 'box', bone: 'thigh_L', size: [0.15 * w, heavy ? 0.38 : 0.4, 0.17 * w], pos: [0, -0.19, 0], color: 'base', taper: 1.12, mirror: true },
    { shape: 'box', bone: 'shin_L', size: [0.13 * w, 0.34, 0.15 * w], pos: [0, -0.17, 0], color: 'secondary', mirror: true },
    { shape: 'box', bone: 'foot_L', size: [0.14 * w, 0.1, 0.28 * w], pos: [0, -0.02, 0.05], color: 'dark', taper: [0.9, 0.8], mirror: true },
  ];
  if (!construct) parts.push({ shape: 'cyl', bone: 'neck', r: 0.06 * w, h: 0.1, pos: [0, 0.03, 0], color: 'skin', sides: 6 });
  if (heavy) parts.push({ shape: 'horn', bone: 'chest', r: 0.07, len: 0.34, curve: 40, pos: [0.3, 0.3, -0.05], rot: [-20, 90, -20], color: 'bone', sides: 4, mirror: true });
  return parts;
}

const BUILD: Record<Archetype, (p: Palette) => Omit<ModelRecipe, 'palette' | 'archetype'>> = {
  humanoid: (p) => ({ parts: biped(p, false, false) }),
  heavy: (p) => ({ parts: biped(p, true, false), anim: { tempo: 0.85 } }),
  construct: (p) => ({ parts: biped(p, true, true), anim: { tempo: 0.8 } }),
  quadruped: () => ({
    parts: [
      { shape: 'box', bone: 'chest', size: [0.36, 0.4, 0.48], color: 'base', taper: [0.85, 0.95], bevel: 0.16 },
      { shape: 'box', bone: 'body', size: [0.28, 0.3, 0.44], pos: [0, 0, -0.1], color: 'dark', bevel: 0.2 },
      { shape: 'box', bone: 'hips', size: [0.3, 0.32, 0.34], color: 'base', bevel: 0.16 },
      { shape: 'box', bone: 'neck', size: [0.22, 0.24, 0.3], pos: [0, 0.02, 0.05], rot: [-26, 0, 0], color: 'secondary' },
      { shape: 'box', bone: 'head', size: [0.22, 0.2, 0.24], pos: [0, 0.03, 0], color: 'base', bevel: 0.2 },
      { shape: 'box', bone: 'head', size: [0.14, 0.11, 0.24], pos: [0, 0, 0.2], color: 'skin', taper: [0.75, 1] },
      { shape: 'sphere', bone: 'head', r: 0.034, pos: [0.09, 0.05, 0.11], color: 'accent', emissive: 1, mirror: true },
      { shape: 'box', bone: 'jaw', size: [0.12, 0.05, 0.22], pos: [0, -0.02, 0.08], color: 'dark' },
      { shape: 'box', bone: 'leg_FL_0', size: [0.12, 0.34, 0.16], pos: [0, -0.15, 0], color: 'base', taper: 1.3, mirror: true },
      { shape: 'box', bone: 'leg_FL_1', size: [0.08, 0.3, 0.1], pos: [0, -0.15, 0], color: 'skin', mirror: true },
      { shape: 'box', bone: 'leg_FL_2', size: [0.12, 0.08, 0.18], pos: [0, -0.02, 0.04], color: 'dark', mirror: true },
      { shape: 'box', bone: 'leg_BL_0', size: [0.13, 0.36, 0.22], pos: [0, -0.15, -0.02], color: 'base', taper: 1.3, mirror: true },
      { shape: 'box', bone: 'leg_BL_1', size: [0.08, 0.3, 0.1], pos: [0, -0.15, 0.02], color: 'skin', mirror: true },
      { shape: 'box', bone: 'leg_BL_2', size: [0.12, 0.08, 0.18], pos: [0, -0.02, 0.04], color: 'dark', mirror: true },
      { shape: 'chain', bone: '', chain: 'tail', shrink: 0.8, link: { shape: 'box', bone: '', size: [0.1, 0.1, 0.24], pos: [0, 0, -0.1], color: 'secondary' } },
    ],
  }),
  floater: () => ({
    anim: { hover: 0.2, bob: 0.07 },
    parts: [
      { shape: 'lathe', bone: 'hips', profile: [[0.26, -0.2], [0.22, -0.06], [0.16, 0.16]], sides: 7, color: 'base' },
      { shape: 'chain', bone: '', chain: 'tail', shrink: 0.8, link: { shape: 'lathe', bone: '', profile: [[0.2, -0.3], [0.28, -0.2], [0.25, 0.02]], sides: 7, color: 'base', shade: 0.85 } },
      { shape: 'box', bone: 'chest', size: [0.3, 0.3, 0.22], pos: [0, 0.03, 0], color: 'secondary', taper: 1.15, bevel: 0.2 },
      { shape: 'sphere', bone: 'head', r: 0.13, pos: [0, 0.08, 0.02], color: 'dark' },
      { shape: 'cone', bone: 'head', r: 0.2, h: 0.34, pos: [0, 0.1, -0.02], color: 'base', sides: 6 },
      { shape: 'sphere', bone: 'head', r: 0.028, pos: [0.05, 0.09, 0.12], color: 'accent', emissive: 1, mirror: true },
      { shape: 'cyl', bone: 'upperarm_L', r: 0.04, r2: 0.055, h: 0.28, pos: [0, -0.13, 0], color: 'base', sides: 5, mirror: true },
      { shape: 'lathe', bone: 'forearm_L', profile: [[0.1, -0.24], [0.04, 0.02]], sides: 5, color: 'base', mirror: true },
      { shape: 'box', bone: 'hand_L', size: [0.06, 0.1, 0.06], pos: [0, -0.04, 0], color: 'skin', mirror: true },
      { shape: 'crystal', bone: 'hand_R', r: 0.05, h: 0.14, pos: [0, -0.16, 0.04], color: 'accent', emissive: 1 },
    ],
  }),
  serpent: () => ({
    parts: [
      { shape: 'box', bone: 'body', size: [0.3, 0.26, 0.44], color: 'base', bevel: 0.25 },
      { shape: 'box', bone: 'spine_0', size: [0.27, 0.25, 0.36], pos: [0, 0.08, 0.1], rot: [-30, 0, 0], color: 'base', bevel: 0.25 },
      { shape: 'box', bone: 'spine_1', size: [0.24, 0.36, 0.24], pos: [0, 0.14, 0.04], rot: [20, 0, 0], color: 'secondary', bevel: 0.25 },
      { shape: 'box', bone: 'neck', size: [0.36, 0.3, 0.1], pos: [0, 0.12, 0.02], color: 'base', taper: 0.7 },
      { shape: 'box', bone: 'head', size: [0.2, 0.14, 0.3], pos: [0, 0.03, 0.08], color: 'skin', taper: [0.8, 1], bevel: 0.2 },
      { shape: 'sphere', bone: 'head', r: 0.03, pos: [0.08, 0.07, 0.14], color: 'accent', emissive: 1, mirror: true },
      { shape: 'box', bone: 'jaw', size: [0.16, 0.05, 0.24], pos: [0, -0.02, 0.06], color: 'dark' },
      { shape: 'cone', bone: 'jaw', r: 0.016, h: 0.08, pos: [0.05, 0, 0.16], color: 'bone', sides: 4, mirror: true },
      { shape: 'chain', bone: '', chain: 'tail', shrink: 0.8, link: { shape: 'box', bone: '', size: [0.26, 0.22, 0.4], pos: [0, 0, -0.16], color: 'base', bevel: 0.25 } },
      { shape: 'crystal', bone: 'tail_3', r: 0.05, h: 0.2, pos: [0, 0.02, -0.26], rot: [-90, 0, 0], color: 'accent', emissive: 1 },
    ],
  }),
  insectoid: () => ({
    parts: [
      { shape: 'sphere', bone: 'body', r: 0.24, squash: [1, 0.7, 1.2], color: 'base', detail: 1 },
      { shape: 'sphere', bone: 'abdomen', r: 0.3, squash: [1, 0.8, 1.3], pos: [0, 0.04, -0.2], color: 'secondary', detail: 1 },
      { shape: 'crystal', bone: 'abdomen', r: 0.1, h: 0.26, pos: [0, 0.22, -0.24], color: 'accent', emissive: 1 },
      { shape: 'box', bone: 'head', size: [0.24, 0.16, 0.2], pos: [0, 0, 0.06], color: 'dark', bevel: 0.25 },
      { shape: 'sphere', bone: 'head', r: 0.035, pos: [0.08, 0.05, 0.14], color: 'accent', emissive: 1, mirror: true },
      { shape: 'horn', bone: 'mandible_L', r: 0.03, len: 0.22, curve: 60, rot: [90, -30, 0], color: 'bone', sides: 4, mirror: true },
      ...[0, 1, 2].flatMap((i): PartDef[] => [
        { shape: 'cyl', bone: `leg_L${i}_0`, r: 0.035, h: 0.4, pos: [0.17, 0.11, 0.03 * (1 - i)], rot: [0, 0, -57], color: 'base', sides: 4, mirror: true },
        { shape: 'horn', bone: `leg_L${i}_1`, r: 0.035, len: 0.72, curve: 20, pos: [0, 0, 0], rot: [0, 90, -152], color: 'dark', sides: 4, mirror: true },
      ]),
    ],
  }),
  plant: () => ({
    parts: [
      { shape: 'lathe', bone: 'stem_0', profile: [[0.3, -0.08], [0.22, 0.04], [0.1, 0.3]], sides: 6, color: 'dark' },
      { shape: 'cyl', bone: 'stem_1', r: 0.08, r2: 0.07, h: 0.4, pos: [0, 0.16, 0], color: 'secondary', sides: 5 },
      { shape: 'cyl', bone: 'stem_2', r: 0.07, r2: 0.06, h: 0.36, pos: [0, 0.14, 0.03], rot: [12, 0, 0], color: 'secondary', sides: 5 },
      { shape: 'sphere', bone: 'head', r: 0.2, squash: [1, 0.7, 1.2], pos: [0, 0.06, 0.04], color: 'base', detail: 1 },
      { shape: 'sphere', bone: 'jaw', r: 0.18, squash: [1, 0.45, 1.2], pos: [0, -0.02, 0.0], color: 'skin', detail: 1 },
      { shape: 'crystal', bone: 'head', r: 0.06, h: 0.14, pos: [0, 0.02, 0.2], color: 'accent', emissive: 1 },
      ...radial({ shape: 'cone', bone: 'head', r: 0.03, h: 0.14, color: 'bone', sides: 4 }, 6, 0.16, { y: 0.0, startDeg: -60, arcDeg: 120, tiltDeg: 60 }),
      ...radial({ shape: 'extrude', bone: 'stem_0', outline: leafOutline(0.12, 0.5), depth: 0.02, color: 'secondary' }, 5, 0.1, { y: 0.02, tiltDeg: 64 }),
      { shape: 'horn', bone: 'vine_L_0', r: 0.04, len: 0.44, curve: 30, rot: [0, 90, -36], color: 'secondary', sides: 4, mirror: true },
      { shape: 'horn', bone: 'vine_L_1', r: 0.03, len: 0.4, curve: 60, rot: [0, 90, -10], color: 'secondary', sides: 4, mirror: true },
    ],
  }),
  blob: () => ({
    parts: [
      { shape: 'sphere', bone: 'body', r: 0.42, squash: [1, 0.8, 1], detail: 1, color: 'base', gloss: 0.8 },
      { shape: 'sphere', bone: 'core', r: 0.14, color: 'accent', emissive: 1, pos: [0, -0.04, 0.2] },
      { shape: 'sphere', bone: 'lobe_0', r: 0.2, color: 'secondary', gloss: 0.8 },
      { shape: 'sphere', bone: 'lobe_1', r: 0.18, color: 'secondary', gloss: 0.8 },
      { shape: 'sphere', bone: 'lobe_2', r: 0.19, color: 'base', gloss: 0.8 },
      { shape: 'sphere', bone: 'lobe_3', r: 0.17, color: 'base', gloss: 0.8 },
    ],
  }),
  winged: () => ({
    anim: { hover: 0, bob: 0.03 },
    parts: [
      { shape: 'sphere', bone: 'body', r: 0.18, squash: [0.9, 0.9, 1.4], detail: 1, color: 'base' },
      { shape: 'box', bone: 'head', size: [0.16, 0.15, 0.18], pos: [0, 0.02, 0.02], color: 'dark', bevel: 0.25 },
      { shape: 'cone', bone: 'head', r: 0.04, h: 0.16, pos: [0, 0, 0.1], rot: [90, 0, 0], color: 'bone', sides: 4 },
      { shape: 'sphere', bone: 'head', r: 0.028, pos: [0.06, 0.05, 0.08], color: 'accent', emissive: 1, mirror: true },
      { shape: 'extrude', bone: 'wing_L_0', outline: [[0, 0.02], [0.5, 0.06], [0.5, -0.28], [0.2, -0.22], [0, -0.3]], depth: 0.02, rot: [-90, 0, 0], color: 'secondary', mirror: true },
      { shape: 'extrude', bone: 'wing_L_1', outline: [[0, 0.06], [0.5, 0], [0.34, -0.2], [0.16, -0.16], [0, -0.28]], depth: 0.02, rot: [-90, 0, 0], color: 'base', mirror: true },
      { shape: 'horn', bone: 'leg_L', r: 0.02, len: 0.18, curve: 40, rot: [170, 0, 0], color: 'bone', sides: 3, mirror: true },
      { shape: 'chain', bone: '', chain: 'tail', shrink: 0.8, link: { shape: 'extrude', bone: '', outline: [[-0.08, 0], [0.08, 0], [0.1, -0.26], [0, -0.2], [-0.1, -0.26]], depth: 0.02, rot: [90, 0, 0], color: 'secondary' } },
    ],
  }),
};

/** Material language per region prefix (art direction) and for generic categories. */
export const REGION_PALETTES: Record<string, Palette> = {
  fw: { base: 0x4a3a2a, secondary: 0x4c6b34, metal: 0x77705e, skin: 0x8b7450, accent: 0x35e8cc, dark: 0x1e1812, bone: 0xcfc4a2 },
  al: { base: 0x26202a, secondary: 0x54301f, metal: 0x4a4248, skin: 0x6b4030, accent: 0xff6a2c, dark: 0x100c10, bone: 0xbfb09a },
  vr: { base: 0x33655c, secondary: 0x74623c, metal: 0x62967f, skin: 0x8fa6a4, accent: 0x8fd8ff, dark: 0x122420, bone: 0xc8d0c0 },
  fk: { base: 0xb4c6d8, secondary: 0x2c3846, metal: 0x44505e, skin: 0x9eb4c8, accent: 0x6fe8ff, dark: 0x18202a, bone: 0xe6eef4 },
  vw: { base: 0xa08058, secondary: 0x5e4a32, metal: 0xcda44c, skin: 0x8e6e4a, accent: 0x3fd8c8, dark: 0x2a2014, bone: 0xe2d4b0 },
  ab: { base: 0x1a1622, secondary: 0x30204a, metal: 0x44305c, skin: 0x40364e, accent: 0xe24ad8, dark: 0x0a0810, bone: 0xa89cc0 },
  fi: { base: 0xc6ba9e, secondary: 0x16121a, metal: 0x322a30, skin: 0xa89c84, accent: 0xe02a40, dark: 0x0c0a0e, bone: 0xe8dfc8 },
  summon: { base: 0x2c4c54, secondary: 0x1a323a, metal: 0x5c8c8c, skin: 0xa8d8d8, accent: 0x6fe3e1, dark: 0x0e1c20, bone: 0xd8ecec },
  npc: { base: 0x4c4038, secondary: 0x2c2832, metal: 0x8a6a3a, skin: 0xb48c6c, accent: 0xd9b36a, dark: 0x1a1614, bone: 0xe8dfc8 },
  boss: { base: 0x2a2430, secondary: 0x5a1c26, metal: 0x6a6460, skin: 0x7a6a66, accent: 0xff4a3a, dark: 0x0e0c10, bone: 0xd8ccb0 },
  neutral: { base: 0x4a4650, secondary: 0x35323c, metal: 0x86827c, skin: 0x9a8c7c, accent: 0xd9b36a, dark: 0x18161c, bone: 0xdcd2ba },
};

export function fallbackRecipe(archetype: Archetype, palette: Palette, scale = 1): ModelRecipe {
  const build = BUILD[archetype] ?? BUILD.humanoid;
  return { archetype, palette, scale, ...build(palette) };
}
