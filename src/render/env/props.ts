/**
 * Static visual registries for props and interactables (PropDef.visual / InteractableDef.visual).
 *
 * A StaticVisualDef is either a ModelKit part list (the simple path — same primitives as characters, bones are
 * ignored) or a custom geometry factory. Geometry is cached per (id, variant). Unknown ids resolve to generic
 * built-in shapes by keyword so every room is populated before the environment kits exist.
 *
 * Used by: the default environment kit (instanced layout props), the entity layer (destructible props and
 * interactables). The environment agent registers real kit pieces with registerPropVisual().
 */
import type { BufferGeometry, Material } from 'three';
import { buildStaticGeometry } from '../models/builder';
import { leafOutline, radial } from '../models/compose';
import { REGION_PALETTES } from '../models/recipes/fallbacks';
import type { Palette, PartDef } from '../models/types';
import { ART } from '../visualIds';

export interface StaticLight {
  color: number;
  intensity: number;
  radius: number;
  /** Height above the object's origin. */
  z: number;
  flicker?: number;
}

export interface StaticVisualDef {
  /** Part list + palette (bones ignored). May be a function of the variant index for variety. */
  parts?: PartDef[] | ((variant: number) => PartDef[]);
  palette?: Palette;
  /** Alternative: custom geometry (must provide position / normal / color / aFx when the prop material is used). */
  geometry?: (variant: number) => BufferGeometry;
  /** Number of distinct geometry variants (PropInst.variant is folded into this range). Default 1. */
  variants?: number;
  /** Custom material; default is the shared prop material (vertex colours + emissive mask). */
  material?: Material;
  castShadow?: boolean;
  receiveShadow?: boolean;
  /** Optional light emitted by every instance (the light pool picks the nearest / strongest). */
  light?: StaticLight;
  /** Height of the object in metres (prompt / highlight placement). */
  height?: number;
  /** Interactables: colour of the highlight / active glow. */
  glow?: number;
  /** Do not render anything (markers such as 'npc_spot'). */
  hidden?: boolean;
  /** Small, but not a plant: keeps its ink contour at every size (grass and fern lose theirs, see measureShape). */
  inked?: boolean;
  /**
   * Interactables with visible states (open / closed, building levels): maps the entity's EntFlag bits and `extra` to
   * a geometry variant. The mesh is exchanged when the result changes; without it the variant is fixed by the id.
   */
  stateVariant?: (flags: number, extra: number) => number;
  /** Active means "spent" for this visual (opened chest): the affordance ring under it is not drawn. */
  quietActive?: boolean;
  /**
   * Interactables that protect while they are lit (EntFlag.Active): a warm circle on the floor at the real radius in
   * metres; crossed out while nobody may light them (EntFlag.Locked).
   */
  shelter?: { radius: number; color: number };
  /** Light multiplier by geometry variant (0 = spent shrine). Default 1. */
  lightByVariant?: readonly number[];
}

function hash(n: number): number {
  let h = (n | 0) * 374761393 + 668265263;
  h = (h ^ (h >>> 13)) * 1274126177;
  return (((h ^ (h >>> 16)) >>> 0) % 1000) / 1000;
}

function paletteFor(id: string): Palette {
  const prefix = id.split('_')[0] ?? '';
  return REGION_PALETTES[prefix] ?? (REGION_PALETTES.neutral as Palette);
}

// ── generic shape library ──────────────────────────────────────────────────────────────────────────────────

const B = 'root';

const tree = (big: boolean, dead: boolean) => (v: number): PartDef[] => {
  const s = (big ? 1.7 : 1) * (0.9 + hash(v) * 0.3);
  const lean = (hash(v + 7) - 0.5) * 10;
  const parts: PartDef[] = [
    { shape: 'cyl', bone: B, r: 0.3 * s, r2: 0.2 * s, h: 1.7 * s, pos: [0, 0.8 * s, 0], rot: [lean, 0, lean * 0.5], sides: 6, color: 'base' },
    { shape: 'cone', bone: B, r: 0.48 * s, h: 0.5 * s, pos: [0, -0.05, 0], sides: 6, color: 'dark' },
    { shape: 'horn', bone: B, r: 0.1 * s, len: 0.9 * s, curve: 50, pos: [0.2 * s, 0.05, 0.1 * s], rot: [0, 60, -78], sides: 4, color: 'dark' },
    { shape: 'horn', bone: B, r: 0.1 * s, len: 0.8 * s, curve: 50, pos: [-0.15 * s, 0.05, -0.2 * s], rot: [0, -120, -80], sides: 4, color: 'dark' },
  ];
  if (dead) {
    parts.push(
      { shape: 'horn', bone: B, r: 0.12 * s, len: 1.3 * s, curve: 50, pos: [0, 1.5 * s, 0], rot: [10, 30, 30], sides: 4, color: 'base' },
      { shape: 'horn', bone: B, r: 0.1 * s, len: 1.1 * s, curve: -60, pos: [0, 1.4 * s, 0], rot: [-10, 100, -40], sides: 4, color: 'base' },
      { shape: 'horn', bone: B, r: 0.07 * s, len: 0.8 * s, curve: 40, pos: [0, 1.2 * s, 0], rot: [0, 200, 60], sides: 4, color: 'dark' },
    );
  } else {
    parts.push(
      { shape: 'sphere', bone: B, r: 1.1 * s, squash: [1, 0.62, 1], pos: [0.1 * s, 2.1 * s, 0], color: 'secondary', shade: 0.62, detail: 1 },
      { shape: 'sphere', bone: B, r: 0.8 * s, squash: [1, 0.7, 1], pos: [-0.5 * s, 2.6 * s, 0.3 * s], color: 'secondary', shade: 0.76, detail: 1 },
      { shape: 'sphere', bone: B, r: 0.7 * s, squash: [1, 0.7, 1], pos: [0.5 * s, 2.75 * s, -0.3 * s], color: 'secondary', shade: 0.88, detail: 1 },
    );
  }
  return parts;
};

const rock = (mossy: boolean) => (v: number): PartDef[] => {
  const s = 0.75 + hash(v) * 0.6;
  const parts: PartDef[] = [
    { shape: 'sphere', bone: B, r: 0.55 * s, squash: [1.1, 0.7, 0.9], pos: [0, 0.22 * s, 0], rot: [hash(v + 1) * 40, hash(v + 2) * 360, 0], color: 'metal', shade: 0.55 },
    { shape: 'sphere', bone: B, r: 0.34 * s, squash: [1, 0.8, 1.1], pos: [0.42 * s, 0.12 * s, 0.2 * s], rot: [0, hash(v + 3) * 360, 20], color: 'metal', shade: 0.45 },
  ];
  if (mossy) parts.push({ shape: 'sphere', bone: B, r: 0.44 * s, squash: [1, 0.4, 0.9], pos: [-0.05, 0.5 * s, 0], color: 'secondary', shade: 0.9 });
  return parts;
};

const pillar = (broken: boolean) => (v: number): PartDef[] => {
  const h = broken ? 1.0 + hash(v) * 0.7 : 3.0;
  const parts: PartDef[] = [
    { shape: 'box', bone: B, size: [0.9, 0.3, 0.9], pos: [0, 0.15, 0], color: 'metal', shade: 0.5, bevel: 0.12 },
    { shape: 'cyl', bone: B, r: 0.32, r2: 0.28, h, pos: [0, 0.3 + h / 2, 0], sides: 8, color: 'metal', shade: 0.62 },
    { shape: 'torus', bone: B, r: 0.33, tube: 0.05, pos: [0, 0.5, 0], color: 'metal', shade: 0.5, segs: 8, sides: 3 },
  ];
  if (broken) parts.push({ shape: 'box', bone: B, size: [0.5, 0.36, 0.44], pos: [0.7, 0.18, 0.3], rot: [0, 30, 14], color: 'metal', shade: 0.5 });
  else parts.push({ shape: 'box', bone: B, size: [0.84, 0.26, 0.84], pos: [0, 0.3 + h + 0.13, 0], color: 'metal', shade: 0.56, bevel: 0.12 });
  return parts;
};

const shroom = (v: number): PartDef[] => {
  const out: PartDef[] = [];
  const n = 2 + Math.floor(hash(v) * 3);
  for (let i = 0; i < n; i++) {
    const a = hash(v * 3 + i) * 6.28;
    const d = i === 0 ? 0 : 0.16 + hash(v + i * 5) * 0.2;
    const h = 0.22 + hash(v + i * 11) * 0.34;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    out.push({ shape: 'cyl', bone: B, r: 0.035, r2: 0.025, h, pos: [x, h / 2, z], sides: 5, color: 'bone', shade: 0.6 });
    out.push({ shape: 'lathe', bone: B, profile: [[0.15, 0], [0.11, 0.06], [0.02, 0.11]], sides: 6, pos: [x, h - 0.01, z], color: 'accent', emissive: 0.75, scale: 0.8 + hash(v + i) * 0.7 });
  }
  return out;
};

const fern = (v: number): PartDef[] => radial({ shape: 'extrude', bone: B, outline: leafOutline(0.12, 0.62), depth: 0.02, color: 'secondary', shade: 0.6 + hash(v) * 0.3 }, 6, 0.05, { y: 0.02, tiltDeg: 52, startDeg: hash(v) * 60 });

const bush = (v: number): PartDef[] => [
  { shape: 'sphere', bone: B, r: 0.5, squash: [1.1, 0.75, 1], pos: [0, 0.3, 0], rot: [0, hash(v) * 360, 0], color: 'secondary', shade: 0.6, detail: 1 },
  { shape: 'sphere', bone: B, r: 0.34, squash: [1, 0.8, 1], pos: [0.36, 0.26, 0.2], color: 'secondary', shade: 0.75, detail: 1 },
  { shape: 'sphere', bone: B, r: 0.3, squash: [1, 0.8, 1], pos: [-0.3, 0.22, -0.2], color: 'secondary', shade: 0.5, detail: 1 },
];

const lantern: PartDef[] = [
  { shape: 'cyl', bone: B, r: 0.06, r2: 0.045, h: 1.9, pos: [0, 0.95, 0], sides: 5, color: 'dark' },
  { shape: 'horn', bone: B, r: 0.04, len: 0.5, curve: 100, pos: [0, 1.86, 0], sides: 4, color: 'dark', tip: 0.6 },
  { shape: 'crystal', bone: B, r: 0.13, h: 0.3, pos: [0, 1.62, 0.34], color: 'accent', emissive: 1, sides: 5, mid: 0.5 },
  { shape: 'cone', bone: B, r: 0.15, h: 0.1, pos: [0, 1.78, 0.34], color: 'metal', sides: 5 },
  { shape: 'box', bone: B, size: [0.3, 0.12, 0.3], pos: [0, 0.06, 0], color: 'metal', shade: 0.5 },
];

const campfire: PartDef[] = [
  ...radial({ shape: 'cyl', bone: B, r: 0.06, h: 0.6, color: 'dark', sides: 5 }, 5, 0.16, { y: 0.14, tiltDeg: 62 }),
  ...radial({ shape: 'sphere', bone: B, r: 0.11, color: 'metal', shade: 0.45, squash: [1, 0.6, 1] }, 7, 0.42, { y: 0.04 }),
  { shape: 'cone', bone: B, r: 0.16, h: 0.5, pos: [0, 0.1, 0], color: 0xff7a2c, emissive: 1, sides: 5 },
  { shape: 'cone', bone: B, r: 0.09, h: 0.34, pos: [0.08, 0.1, 0.05], color: 0xffc45c, emissive: 1, sides: 4 },
];

const crate: PartDef[] = [
  { shape: 'box', bone: B, size: [0.8, 0.8, 0.8], pos: [0, 0.4, 0], color: 0x5a4632, bevel: 0.06 },
  { shape: 'box', bone: B, size: [0.86, 0.1, 0.86], pos: [0, 0.14, 0], color: 0x3a2c20 },
  { shape: 'box', bone: B, size: [0.86, 0.1, 0.86], pos: [0, 0.66, 0], color: 0x3a2c20 },
  { shape: 'box', bone: B, size: [0.1, 0.84, 0.1], pos: [0.38, 0.4, 0.38], color: 0x6a6258, gloss: 0.6 },
  { shape: 'box', bone: B, size: [0.1, 0.84, 0.1], pos: [-0.38, 0.4, 0.38], color: 0x6a6258, gloss: 0.6 },
  { shape: 'box', bone: B, size: [0.1, 0.84, 0.1], pos: [0.38, 0.4, -0.38], color: 0x6a6258, gloss: 0.6 },
  { shape: 'box', bone: B, size: [0.1, 0.84, 0.1], pos: [-0.38, 0.4, -0.38], color: 0x6a6258, gloss: 0.6 },
];

const urn: PartDef[] = [
  { shape: 'lathe', bone: B, profile: [[0.16, 0], [0.3, 0.22], [0.3, 0.44], [0.15, 0.68], [0.2, 0.78]], sides: 8, color: 0x6c5a48 },
  { shape: 'torus', bone: B, r: 0.3, tube: 0.03, pos: [0, 0.36, 0], color: 0x8a6a3a, gloss: 0.6, segs: 8, sides: 3 },
];

const sporepod: PartDef[] = [
  { shape: 'sphere', bone: B, r: 0.36, squash: [1, 1.15, 1], pos: [0, 0.4, 0], color: 'secondary', shade: 0.7, detail: 1 },
  ...radial({ shape: 'sphere', bone: B, r: 0.1, color: 'accent', emissive: 0.9 }, 5, 0.3, { y: 0.46 }),
  { shape: 'sphere', bone: B, r: 0.12, pos: [0, 0.8, 0], color: 'accent', emissive: 1 },
  ...radial({ shape: 'horn', bone: B, r: 0.05, len: 0.4, curve: 60, color: 'dark', sides: 4 }, 4, 0.2, { y: 0.02, tiltDeg: 100, startDeg: 45 }),
];

const ruinWall = (v: number): PartDef[] => [
  { shape: 'box', bone: B, size: [2.2, 1.3 + hash(v) * 0.8, 0.5], pos: [0, 0.7, 0], color: 'metal', shade: 0.5, taper: [0.92, 0.9], bevel: 0.05 },
  { shape: 'box', bone: B, size: [0.8, 0.5, 0.52], pos: [-0.6, 1.6, 0], rot: [0, 0, 6], color: 'metal', shade: 0.58 },
  { shape: 'box', bone: B, size: [0.5, 0.36, 0.4], pos: [1.3, 0.18, 0.5], rot: [0, 40, 0], color: 'metal', shade: 0.45 },
];

const arch: PartDef[] = [
  { shape: 'box', bone: B, size: [0.6, 3.0, 0.6], pos: [-1.3, 1.5, 0], color: 'metal', shade: 0.55, bevel: 0.1 },
  { shape: 'box', bone: B, size: [0.6, 3.0, 0.6], pos: [1.3, 1.5, 0], color: 'metal', shade: 0.55, bevel: 0.1 },
  { shape: 'torus', bone: B, r: 1.3, tube: 0.3, arc: 180, rot: [90, 0, 0], pos: [0, 3.0, 0], color: 'metal', shade: 0.6, segs: 8, sides: 4 },
];

const statue: PartDef[] = [
  { shape: 'box', bone: B, size: [1, 0.5, 1], pos: [0, 0.25, 0], color: 'metal', shade: 0.5, bevel: 0.1 },
  { shape: 'box', bone: B, size: [0.5, 1.2, 0.36], pos: [0, 1.1, 0], color: 'metal', shade: 0.6, taper: 1.2 },
  { shape: 'sphere', bone: B, r: 0.2, pos: [0, 1.92, 0], color: 'metal', shade: 0.62 },
  { shape: 'box', bone: B, size: [0.1, 1.5, 0.1], pos: [0, 1.2, 0.26], color: 'metal', shade: 0.7 },
  { shape: 'box', bone: B, size: [0.2, 0.03, 0.03], pos: [0, 1.94, 0.18], color: 'accent', emissive: 0.9 },
];

const log: PartDef[] = [
  { shape: 'cyl', bone: B, r: 0.24, r2: 0.2, h: 1.8, pos: [0, 0.22, 0], rot: [0, 0, 90], sides: 7, color: 'base' },
  { shape: 'sphere', bone: B, r: 0.2, squash: [1.4, 0.4, 1], pos: [0.2, 0.42, 0], color: 'secondary', shade: 0.8 },
];

const bones: PartDef[] = [
  { shape: 'sphere', bone: B, r: 0.13, squash: [1, 0.9, 1.1], pos: [0, 0.1, 0], color: 'bone', shade: 0.75 },
  { shape: 'cyl', bone: B, r: 0.03, h: 0.5, pos: [0.3, 0.03, 0.1], rot: [0, 30, 90], sides: 4, color: 'bone', shade: 0.7 },
  { shape: 'cyl', bone: B, r: 0.03, h: 0.44, pos: [-0.2, 0.03, 0.26], rot: [0, -50, 90], sides: 4, color: 'bone', shade: 0.7 },
  { shape: 'torus', bone: B, r: 0.14, tube: 0.02, arc: 200, pos: [0.1, 0.1, -0.3], rot: [70, 20, 0], color: 'bone', shade: 0.65, segs: 6, sides: 3 },
];

const banner: PartDef[] = [
  { shape: 'cyl', bone: B, r: 0.04, h: 2.8, pos: [0, 1.4, 0], sides: 5, color: 'dark' },
  { shape: 'box', bone: B, size: [0.7, 0.05, 0.05], pos: [0.3, 2.7, 0], color: 'metal' },
  { shape: 'extrude', bone: B, outline: [[0, 0], [0.6, 0], [0.6, -1.2], [0.3, -0.95], [0, -1.2]], depth: 0.02, pos: [0.02, 2.66, 0], color: ART.blood, shade: 0.7 },
  { shape: 'torus', bone: B, r: 0.12, tube: 0.02, pos: [0.32, 2.2, 0.02], rot: [90, 0, 0], color: ART.coronaGold, emissive: 0.5, segs: 8, sides: 3 },
];

const tent: PartDef[] = [
  { shape: 'cone', bone: B, r: 1.5, h: 1.9, sides: 6, color: 0x5a4a3c },
  { shape: 'box', bone: B, size: [0.5, 0.9, 0.06], pos: [0, 0.45, 1.24], rot: [-34, 0, 0], color: 0x1a1512 },
];

const GENERIC: [RegExp, StaticVisualDef][] = [
  [/tree_giant/, { parts: tree(true, false), variants: 3, castShadow: true, height: 5 }],
  [/tree_dead|dead_tree/, { parts: tree(false, true), variants: 3, castShadow: true, height: 3 }],
  [/tree|baum/, { parts: tree(false, false), variants: 4, castShadow: true, height: 3.4 }],
  [/stump/, { parts: () => [{ shape: 'cyl', bone: B, r: 0.42, r2: 0.34, h: 0.5, pos: [0, 0.25, 0], sides: 7, color: 'base' }, { shape: 'cyl', bone: B, r: 0.3, h: 0.02, pos: [0, 0.51, 0], sides: 7, color: 'skin' }], castShadow: true, height: 0.5 }],
  [/rock_mossy|mossy/, { parts: rock(true), variants: 4, castShadow: true, height: 0.8 }],
  [/rock|stone|fels|boulder/, { parts: rock(false), variants: 4, castShadow: true, height: 0.8 }],
  [/pillar_broken|broken/, { parts: pillar(true), variants: 3, castShadow: true, height: 1.6 }],
  [/pillar|column|saeule/, { parts: pillar(false), castShadow: true, height: 3.6 }],
  [/arch/, { parts: arch, castShadow: true, height: 4 }],
  [/wall|mauer/, { parts: ruinWall, variants: 3, castShadow: true, height: 2 }],
  [/statue/, { parts: statue, castShadow: true, height: 2.2 }],
  [/shroom|flower|pilz|bluete/, { parts: shroom, variants: 4, castShadow: false, height: 0.5, light: { color: 0x35e8cc, intensity: 0.55, radius: 4, z: 0.5 } }],
  [/sporepod|pod/, { parts: sporepod, castShadow: true, height: 0.9, light: { color: 0x35e8cc, intensity: 0.5, radius: 3.5, z: 0.7 } }],
  [/fern|grass|farn/, { parts: fern, variants: 3, castShadow: false, height: 0.5 }],
  [/bush|bramble|busch|roots|wurzel/, { parts: bush, variants: 3, castShadow: true, height: 0.8 }],
  [/log|stamm/, { parts: log, castShadow: true, height: 0.5 }],
  [/lantern|laterne|torch|fackel|brazier/, { parts: lantern, castShadow: true, height: 2, light: { color: 0x35e8cc, intensity: 1.2, radius: 7, z: 1.6, flicker: 0.15 } }],
  [/campfire|fire|feuer/, { parts: campfire, castShadow: false, height: 0.6, light: { color: 0xff8a3c, intensity: 1.1, radius: 8, z: 0.8, flicker: 0.35 } }],
  [/banner/, { parts: banner, castShadow: true, height: 2.8 }],
  [/bones|skull|knochen/, { parts: bones, castShadow: false, height: 0.2 }],
  [/tent|zelt/, { parts: tent, castShadow: true, height: 1.9 }],
  [/urn|vase|pot/, { parts: urn, castShadow: true, height: 0.8 }],
  [/crate|barrel|kiste|fass/, { parts: crate, castShadow: true, height: 0.8 }],
];

const DEFAULT_PROP: StaticVisualDef = { parts: rock(false), variants: 3, castShadow: true, height: 0.8 };

// ── interactables ──────────────────────────────────────────────────────────────────────────────────────────

const chest = (rich: boolean, cursed: boolean): PartDef[] => {
  const trim = cursed ? ART.eclipseViolet : ART.coronaGold;
  return [
    { shape: 'box', bone: B, size: [1.0, 0.5, 0.66], pos: [0, 0.25, 0], color: cursed ? 0x2a2230 : 0x4a3626, bevel: 0.08 },
    { shape: 'cyl', bone: B, r: 0.33, h: 1.0, pos: [0, 0.5, 0], rot: [0, 0, 90], sides: 8, color: cursed ? 0x332a3c : 0x5a4230 },
    { shape: 'box', bone: B, size: [0.1, 0.62, 0.7], pos: [0.36, 0.34, 0], color: trim, gloss: 0.7, shade: rich || cursed ? 1 : 0.55 },
    { shape: 'box', bone: B, size: [0.1, 0.62, 0.7], pos: [-0.36, 0.34, 0], color: trim, gloss: 0.7, shade: rich || cursed ? 1 : 0.55 },
    { shape: 'crystal', bone: B, r: 0.07, h: 0.16, pos: [0, 0.5, 0.35], color: trim, emissive: 1 },
  ];
};

const portal = (color: number): PartDef[] => [
  { shape: 'torus', bone: B, r: 1.1, tube: 0.16, rot: [90, 0, 0], pos: [0, 1.3, 0], color: 'metal', shade: 0.55, segs: 10, sides: 4 },
  { shape: 'box', bone: B, size: [2.6, 0.24, 0.8], pos: [0, 0.12, 0], color: 'metal', shade: 0.5, bevel: 0.1 },
  { shape: 'cyl', bone: B, r: 0.98, h: 0.03, rot: [90, 0, 0], pos: [0, 1.3, 0], sides: 10, color, emissive: 0.85 },
  ...radial({ shape: 'crystal', bone: B, r: 0.07, h: 0.2, color, emissive: 1 }, 5, 1.1, { arcDeg: 180, startDeg: -90 }).map((p) => ({ ...p, pos: [p.pos![0], 1.3 + p.pos![2], 0], rot: [0, 0, 0] }) as PartDef),
];

const door: PartDef[] = [
  { shape: 'box', bone: B, size: [0.5, 2.8, 0.6], pos: [-1.1, 1.4, 0], color: 'metal', shade: 0.55, bevel: 0.1 },
  { shape: 'box', bone: B, size: [0.5, 2.8, 0.6], pos: [1.1, 1.4, 0], color: 'metal', shade: 0.55, bevel: 0.1 },
  { shape: 'box', bone: B, size: [2.9, 0.5, 0.66], pos: [0, 3.0, 0], color: 'metal', shade: 0.6, bevel: 0.1 },
  { shape: 'box', bone: B, size: [1.7, 2.7, 0.08], pos: [0, 1.36, 0], color: ART.coronaGold, emissive: 0.55 },
  { shape: 'torus', bone: B, r: 0.3, tube: 0.05, rot: [90, 0, 0], pos: [0, 3.0, 0.34], color: ART.coronaGold, emissive: 1, segs: 8, sides: 3 },
];

const pedestal = (color: number, tall: boolean): PartDef[] => [
  { shape: 'lathe', bone: B, profile: [[0.6, 0], [0.5, 0.14], [0.3, 0.26], [0.26, tall ? 1.0 : 0.6], [0.4, tall ? 1.14 : 0.72]], sides: 8, color: 'metal', shade: 0.55 },
  { shape: 'crystal', bone: B, r: 0.2, h: 0.6, pos: [0, (tall ? 1.14 : 0.72) + 0.5, 0], color, emissive: 1, sides: 5, mid: 0.42 },
  { shape: 'torus', bone: B, r: 0.36, tube: 0.03, pos: [0, (tall ? 1.14 : 0.72) + 0.2, 0], color, emissive: 0.8, segs: 8, sides: 3 },
];

const tablet = (color: number): PartDef[] => [
  { shape: 'box', bone: B, size: [0.9, 1.5, 0.3], pos: [0, 0.75, 0], rot: [-6, 0, 3], color: 'metal', shade: 0.5, taper: [0.8, 0.9], bevel: 0.08 },
  { shape: 'box', bone: B, size: [0.4, 0.06, 0.02], pos: [0, 1.0, 0.16], rot: [-6, 0, 3], color, emissive: 1 },
  { shape: 'box', bone: B, size: [0.3, 0.06, 0.02], pos: [0, 0.8, 0.18], rot: [-6, 0, 3], color, emissive: 1 },
  { shape: 'box', bone: B, size: [0.36, 0.06, 0.02], pos: [0, 0.6, 0.2], rot: [-6, 0, 3], color, emissive: 1 },
];

const stall: PartDef[] = [
  { shape: 'box', bone: B, size: [2.0, 0.8, 0.8], pos: [0, 0.4, 0], color: 0x4a3626, bevel: 0.05 },
  { shape: 'cyl', bone: B, r: 0.05, h: 2.2, pos: [-0.95, 1.1, -0.35], sides: 5, color: 0x2a2018 },
  { shape: 'cyl', bone: B, r: 0.05, h: 2.2, pos: [0.95, 1.1, -0.35], sides: 5, color: 0x2a2018 },
  { shape: 'box', bone: B, size: [2.3, 0.08, 1.3], pos: [0, 2.2, 0.05], rot: [14, 0, 0], color: ART.blood, shade: 0.6 },
  { shape: 'crystal', bone: B, r: 0.1, h: 0.26, pos: [0.5, 1.0, 0], color: ART.coronaGold, emissive: 1 },
  { shape: 'box', bone: B, size: [0.3, 0.2, 0.3], pos: [-0.5, 0.9, 0], color: ART.bronze, gloss: 0.6 },
];

const plate: PartDef[] = [
  { shape: 'cyl', bone: B, r: 0.8, h: 0.08, pos: [0, 0.04, 0], sides: 8, color: 'metal', shade: 0.5 },
  { shape: 'torus', bone: B, r: 0.6, tube: 0.03, pos: [0, 0.09, 0], color: ART.soulCyan, emissive: 0.9, segs: 8, sides: 3 },
];

const lever: PartDef[] = [
  { shape: 'box', bone: B, size: [0.5, 0.3, 0.5], pos: [0, 0.15, 0], color: 'metal', shade: 0.5, bevel: 0.1 },
  { shape: 'cyl', bone: B, r: 0.04, h: 0.9, pos: [0, 0.66, 0.1], rot: [24, 0, 0], sides: 5, color: 'dark' },
  { shape: 'sphere', bone: B, r: 0.09, pos: [0, 1.06, 0.28], color: ART.coronaGold, emissive: 0.9 },
];

const gate: PartDef[] = [
  { shape: 'box', bone: B, size: [0.4, 2.6, 0.4], pos: [-1.2, 1.3, 0], color: 'metal', shade: 0.5 },
  { shape: 'box', bone: B, size: [0.4, 2.6, 0.4], pos: [1.2, 1.3, 0], color: 'metal', shade: 0.5 },
  ...[-0.8, -0.4, 0, 0.4, 0.8].map((x): PartDef => ({ shape: 'cyl', bone: B, r: 0.05, h: 2.4, pos: [x, 1.2, 0], sides: 4, color: 0x3a3438, gloss: 0.7 })),
  { shape: 'box', bone: B, size: [2.2, 0.1, 0.1], pos: [0, 1.8, 0], color: 0x3a3438, gloss: 0.7 },
  { shape: 'box', bone: B, size: [2.2, 0.1, 0.1], pos: [0, 0.6, 0], color: 0x3a3438, gloss: 0.7 },
];

const cage: PartDef[] = [
  { shape: 'cyl', bone: B, r: 0.7, h: 0.1, pos: [0, 0.05, 0], sides: 8, color: 0x3a3438 },
  { shape: 'cyl', bone: B, r: 0.7, h: 0.1, pos: [0, 1.9, 0], sides: 8, color: 0x3a3438 },
  ...radial({ shape: 'cyl', bone: B, r: 0.035, h: 1.8, color: 0x3a3438, gloss: 0.7, sides: 4 }, 8, 0.64, { y: 0.98 }),
];

const INTERACTABLES: [RegExp, StaticVisualDef][] = [
  [/chest_cursed/, { parts: chest(true, true), castShadow: true, height: 0.9, glow: ART.eclipseViolet }],
  [/chest_rich/, { parts: chest(true, false), castShadow: true, height: 0.9, glow: ART.coronaGold }],
  [/chest/, { parts: chest(false, false), castShadow: true, height: 0.9, glow: ART.coronaGold }],
  [/exit_portal|hub_portal|portal/, { parts: portal(ART.soulCyan), castShadow: true, height: 2.6, glow: ART.soulCyan, light: { color: ART.soulCyan, intensity: 1.2, radius: 7, z: 1.4 } }],
  [/exit_door|door/, { parts: door, castShadow: true, height: 3.2, glow: ART.coronaGold, light: { color: ART.coronaGold, intensity: 1.0, radius: 6, z: 1.6 } }],
  [/secret_wall/, { parts: ruinWall(1), castShadow: true, height: 2, glow: ART.eclipseViolet }],
  [/gate/, { parts: gate, castShadow: true, height: 2.6, glow: ART.ember }],
  [/shrine|altar/, { parts: pedestal(ART.coronaGold, true), castShadow: true, height: 2.2, glow: ART.coronaGold, light: { color: ART.coronaGold, intensity: 0.9, radius: 6, z: 1.8 } }],
  [/fountain/, { parts: pedestal(0x7fd4ff, false), castShadow: true, height: 1.8, glow: 0x7fd4ff, light: { color: 0x7fd4ff, intensity: 0.8, radius: 6, z: 1.4 } }],
  [/soul_crystal|crystal/, { parts: pedestal(ART.soulCyan, false), castShadow: true, height: 1.8, glow: ART.soulCyan, light: { color: ART.soulCyan, intensity: 0.9, radius: 6, z: 1.4 } }],
  [/rune_stone|rune/, { parts: tablet(ART.soulCyan), castShadow: true, height: 1.5, glow: ART.soulCyan }],
  [/lore_tablet|lore|memory/, { parts: tablet(ART.coronaGold), castShadow: true, height: 1.5, glow: ART.coronaGold }],
  [/merchant|hub_|training_console/, { parts: stall, castShadow: true, height: 2.2, glow: ART.coronaGold }],
  [/plate/, { parts: plate, castShadow: false, height: 0.1, glow: ART.soulCyan }],
  [/lever/, { parts: lever, castShadow: true, height: 1.1, glow: ART.coronaGold }],
  [/cage/, { parts: cage, castShadow: true, height: 2, glow: ART.coronaGold }],
  [/campfire/, { parts: campfire, castShadow: false, height: 0.6, glow: ART.ember, light: { color: 0xff8a3c, intensity: 1.5, radius: 8, z: 0.8, flicker: 0.35 } }],
  [/npc_spot/, { hidden: true, height: 0, glow: ART.coronaGold }],
];

const DEFAULT_INTERACTABLE: StaticVisualDef = { parts: tablet(ART.coronaGold), castShadow: true, height: 1.5, glow: ART.coronaGold };

// ── registry ───────────────────────────────────────────────────────────────────────────────────────────────

class StaticRegistry {
  private defs = new Map<string, StaticVisualDef>();
  private resolved = new Map<string, StaticVisualDef>();
  private geometries = new Map<string, BufferGeometry>();

  constructor(
    private readonly generic: [RegExp, StaticVisualDef][],
    private readonly fallback: StaticVisualDef,
  ) {}

  register(id: string, def: StaticVisualDef): void {
    this.defs.set(id, def);
    this.resolved.clear();
    for (const [key, geo] of this.geometries) {
      if (key.startsWith(id + '#')) {
        geo.dispose();
        this.geometries.delete(key);
      }
    }
  }
  has(id: string): boolean {
    return this.defs.has(id);
  }
  resolve(id: string): StaticVisualDef {
    const key = typeof id === 'string' ? id : '';
    let def = this.resolved.get(key);
    if (def) return def;
    def = this.defs.get(key);
    if (!def) {
      for (const [re, d] of this.generic) {
        if (re.test(key)) {
          def = d;
          break;
        }
      }
    }
    if (!def) def = this.fallback;
    this.resolved.set(key, def);
    return def;
  }
  variantOf(def: StaticVisualDef, variant: number): number {
    const n = Math.max(1, def.variants ?? 1);
    return ((variant | 0) % n + n) % n;
  }
  /** Cached geometry for (id, variant). Returns null for hidden visuals. Never throws. */
  geometry(id: string, variant: number): BufferGeometry | null {
    const def = this.resolve(id);
    if (def.hidden) return null;
    const v = this.variantOf(def, variant);
    const key = id + '#' + v;
    let geo = this.geometries.get(key);
    if (geo) return geo;
    try {
      if (def.geometry) geo = def.geometry(v);
      else {
        const parts = typeof def.parts === 'function' ? def.parts(v) : (def.parts ?? []);
        geo = buildStaticGeometry(parts, def.palette ?? paletteFor(id));
      }
    } catch (err) {
      console.warn(`[render] static visual "${id}" failed to build`, err);
      geo = buildStaticGeometry([{ shape: 'box', bone: B, size: [0.6, 0.6, 0.6], pos: [0, 0.3, 0] }], paletteFor(id));
    }
    if (def.inked) geo.userData.inked = true;
    this.geometries.set(key, geo);
    return geo;
  }
  disposeGeometries(): void {
    for (const g of this.geometries.values()) g.dispose();
    this.geometries.clear();
  }
}

export const propVisuals = new StaticRegistry(GENERIC, DEFAULT_PROP);
export const interactableVisuals = new StaticRegistry(INTERACTABLES, DEFAULT_INTERACTABLE);

/** Register the visual of a prop (PropDef.visual). */
export function registerPropVisual(id: string, def: StaticVisualDef): void {
  propVisuals.register(id, def);
}
/** Register the visual of an interactable (InteractableDef.visual). */
export function registerInteractableVisual(id: string, def: StaticVisualDef): void {
  interactableVisuals.register(id, def);
}
