/**
 * ModelKit data types. A ModelRecipe is pure data: archetype (skeleton) + proportions + parts + palette.
 * See docs/RENDER_GUIDE.md for the authoring guide and a worked example.
 *
 * Model space: +Y up, +Z forward (the direction the character faces), +X = the character's LEFT.
 * All bones have identity rest rotation, so a part's local axes equal the model axes in the bind pose.
 * Units are metres at recipe scale 1.
 */
import type { WeaponFamilyId } from '../../shared/ids';

export type Archetype =
  | 'humanoid'
  | 'heavy'
  | 'quadruped'
  | 'floater'
  | 'serpent'
  | 'insectoid'
  | 'plant'
  | 'blob'
  | 'winged'
  | 'construct';

export const ARCHETYPES: readonly Archetype[] = [
  'humanoid',
  'heavy',
  'quadruped',
  'floater',
  'serpent',
  'insectoid',
  'plant',
  'blob',
  'winged',
  'construct',
];

export type Vec3Tuple = [number, number, number];

/** Palette slot name or a literal 0xRRGGBB colour. */
export type ColorRef = 'base' | 'secondary' | 'metal' | 'skin' | 'accent' | 'dark' | 'bone' | number;

/**
 * Surface kind of a part — selects the material response of the ink shader (bands, glints, grain, stipple).
 * Default: derived from the colour slot (metal → metal, skin → skin, bone → bone, dark → leather, glowing accent
 * → crystal, everything else cloth; static props: metal → stone, base / dark → wood, secondary → foliage).
 */
export type SurfaceKind = 'cloth' | 'leather' | 'metal' | 'bone' | 'skin' | 'crystal' | 'stone' | 'foliage' | 'fur' | 'wood' | 'bark';

export interface Palette {
  base: number;
  secondary: number;
  metal: number;
  skin: number;
  /** The ONE emissive accent colour of the figure (art direction). */
  accent: number;
  /** Optional overrides; default: darkened base / bone white. */
  dark?: number;
  bone?: number;
}

interface PartCommon {
  /** Bone name the part is rigidly bound to (unknown names fall back to the root bone). */
  bone: string;
  /** Offset from the bone origin (bind pose, model axes). */
  pos?: Vec3Tuple;
  /** Euler rotation in degrees, applied X then Y then Z. */
  rot?: Vec3Tuple;
  /** Extra scale (uniform or per axis) applied before rotation. */
  scale?: number | Vec3Tuple;
  color?: ColorRef;
  /** Brightness multiplier on the colour (default 1). */
  shade?: number;
  /** 0..1 emissive mask: the part glows in the instance's accent colour. */
  emissive?: number;
  /** 0..1 glossiness (metal / wet / crystal). Default: 0.75 for 'metal' colour, else 0. */
  gloss?: number;
  /** Surface kind (material response). Default: from the colour slot, see SurfaceKind. */
  mat?: SurfaceKind;
  /**
   * Organic irregularity: [amplitude (m), frequency (1/m), seed] — vertices are pushed along their direction from
   * the part's origin by smooth 3D noise (rocks, foliage clumps, bark, flesh). Welded vertices stay welded.
   */
  noise?: [number, number, number];
  /** Crease angle in degrees for the vertex normals: faces meeting at a flatter angle are smoothed (default 62, 0 = faceted). */
  smooth?: number;
  /**
   * Also build the mirrored copy on the other side: the bone name's `_L`/`_R` suffix is swapped (if any) and the
   * part is reflected across the YZ plane.
   */
  mirror?: boolean;
  /**
   * 0..1: skirts, robes and hems follow the thighs (vertices blend from their own bone to thigh_L / thigh_R towards the
   * hem and the sides), so a lunge moves the cloth instead of poking through it.
   */
  legs?: number;
  /** Cloth that takes the colour of the cosmetic dye (PlayerAppearance.tint). */
  dye?: boolean;
  /** Part only exists in these weapon variants (class recipes). */
  onlyWeapons?: readonly WeaponFamilyId[];
}

export type PartDef =
  /** Faceted box. `taper` scales the top face (+Y) in x/z; `bevel` chamfers the vertical edges (0..0.5). */
  | (PartCommon & { shape: 'box'; size: Vec3Tuple; taper?: number | [number, number]; bevel?: number })
  /** Tapered cylinder along +Y, centred. `r2` = top radius (default r). */
  | (PartCommon & { shape: 'cyl'; r: number; r2?: number; h: number; sides?: number; open?: boolean })
  /** Low-poly sphere (icosahedron, detail 0..2); `squash` scales the axes. */
  | (PartCommon & { shape: 'sphere'; r: number; detail?: number; squash?: Vec3Tuple })
  /** Octahedral crystal / gem: radius r, total height h. */
  | (PartCommon & { shape: 'crystal'; r: number; h: number; sides?: number; mid?: number })
  /** Cone along +Y with the base at the origin. */
  | (PartCommon & { shape: 'cone'; r: number; h: number; sides?: number })
  /** Curved horn / claw / tentacle: starts at the origin along +Y and bends towards +Z by `curve` degrees. */
  | (PartCommon & { shape: 'horn'; r: number; len: number; curve: number; segs?: number; sides?: number; tip?: number })
  /**
   * Surface of revolution around Y from a profile of [radius, y] points (bottom to top). `subdiv` rounds the
   * profile (Catmull-Rom), `lobes` + `lobeDepth` modulate the radius around the axis (pleated robes, fluted
   * columns, scalloped caps); `lobeTwist` (degrees over the height) lets the pleats spiral, `lobeFade` 0..1 fades
   * them out towards the top, `squash` scales x / z (oval bodies).
   */
  | (PartCommon & { shape: 'lathe'; profile: [number, number][]; sides?: number; subdiv?: number; lobes?: number; lobeDepth?: number; lobeTwist?: number; lobeFade?: number; squash?: [number, number] })
  /** Box with rounded edges; `round` 0..1 (fraction of the smallest half extent), `taper` (top face), `bulge` (belly). */
  | (PartCommon & { shape: 'rbox'; size: Vec3Tuple; round?: number; taper?: number | [number, number]; bulge?: number; segs?: number })
  /**
   * Tube swept along stations [x, y, z, rx, rz?, twist?] (relative to the part's bone) with elliptical cross
   * sections: torsos, limbs, snouts, trunks, antlers. `bones` binds each station's ring to its own bone, so one
   * continuous limb bends at its joints with rigid skinning (coordinates stay relative to `bone`).
   */
  | (PartCommon & {
      shape: 'loft';
      path: [number, number, number, number, number?, number?][];
      sides?: number;
      subdiv?: number;
      power?: number;
      capStart?: 'round' | 'flat' | 'none';
      capEnd?: 'round' | 'flat' | 'none';
      side?: Vec3Tuple;
      bones?: string[];
    })
  /**
   * Partial ellipsoid shell with thickness: radii `r`, azimuth range `az` (degrees around +Y, 0 = front / +Z,
   * 90 = +X), polar range `pol` (0 = top pole, 90 = equator). Pauldrons, helmets, hoods, breast plates, carapaces.
   */
  | (PartCommon & { shape: 'shell'; r: Vec3Tuple; az?: [number, number]; pol?: [number, number]; thickness?: number; segs?: [number, number]; flare?: number })
  /** 2D outline (XY plane, counter-clockwise) extruded along Z by `depth` (centred). Blades, shields, leaves. */
  | (PartCommon & { shape: 'extrude'; outline: [number, number][]; depth: number; bevel?: number })
  /**
   * Raw triangles (9 numbers each, counter clockwise) from a generator function: gnarled trunks, leaf crowns, ferns
   * (env/kits/fluesterwald/growth.ts). `normals` overrides the computed vertex normals (leaf cards shaded like the crown they
   * sit on), `tint` is a brightness factor per triangle (leaves that differ from their neighbours).
   */
  | (PartCommon & { shape: 'tris'; tris: readonly number[]; normals?: readonly number[]; tint?: readonly number[] })
  /** Torus in the XZ plane (halo rings, bracelets). */
  | (PartCommon & { shape: 'torus'; r: number; tube: number; segs?: number; sides?: number; arc?: number })
  /**
   * Cloth strip bound to a chain of bones (two-bone blended for a smooth bend): cape, scarf, hair, tabard.
   * The strip follows the chain's rest positions; `width` at the first bone, `width2` at the chain end.
   * `bone` is ignored (the chain decides); `across` is the strip's width axis in model space (default x).
   * Cloth detail: `cols` columns across the width, `folds` pleats (sine waves across the width, growing towards
   * the hem by `foldDepth` metres), `bow` bends the strip around the body (metres the edges come forward),
   * `rows` extra rows per chain segment, `jag` tatters the hem.
   */
  | (PartCommon & {
      shape: 'ribbon';
      chain: string;
      width: number;
      width2?: number;
      thickness?: number;
      across?: 'x' | 'z';
      jag?: number;
      cols?: number;
      folds?: number;
      foldDepth?: number;
      bow?: number;
      rows?: number;
    })
  /** One copy of `link` rigidly bound to every bone of a chain (tails, spines, chains of segments). */
  | (PartCommon & { shape: 'chain'; chain: string; link: PartDef; shrink?: number });

/**
 * Extra chain of bones with spring-simulated secondary motion (capes, hair, scarves, tails, chains).
 * Bones are named `<name>_0 … <name>_{n-1}`.
 */
export interface ChainDef {
  name: string;
  /** Parent bone of the first chain bone. */
  bone: string;
  /** Offset of the first chain bone from the parent bone. */
  pos: Vec3Tuple;
  /** Direction (model axes, need not be normalised) and length of each segment. */
  dir: Vec3Tuple;
  segments: number;
  segLen: number;
  /** Spring stiffness (default 60) and damping (default 9). Lower stiffness = floatier. */
  stiffness?: number;
  damping?: number;
  /** How strongly the chain trails behind motion (default 1). */
  drag?: number;
  /** Gravity bias in degrees towards hanging straight down (default 0). */
  sag?: number;
  /** Idle wind sway in degrees (default 2). */
  sway?: number;
  /**
   * 0..1: how strongly the chain keeps hanging towards the ground when its parent bends or turns, and lags behind the
   * parent's rotation (default 0 = rides rigidly with the parent, as before).
   */
  hang?: number;
  /** Free rope instead of springs around the rest shape (scarves, flails), see anim/cloth.ts. */
  rope?: RopeDef;
}

export interface RopeDef {
  /** m/s². Real cloth falls slowly (4–7), iron fast (16–20). */
  gravity: number;
  /** Air drag per second: scarf 3–5, iron ball 0.4. */
  air: number;
  /** Pull towards the rest direction per second (0 = none). */
  shape: number;
  /** Inertia of the last link, 0..1 (0.5 = like the others, 0.9 = a heavy ball drags the chain along). */
  weight: number;
  /** Wind flutter in m/s². */
  flutter: number;
  /** Radius of the body cylinder it cannot enter (m, 0 = off) and lowest height of the end. */
  body: number;
  floor: number;
}

/** Extra bone with continuous procedural motion — orbiting runes, soul lights, halo rings, floating shards. */
export interface SpinnerDef {
  name: string;
  bone: string;
  pos: Vec3Tuple;
  /** Degrees per second around the bone's Y axis. */
  spin: number;
  /** Vertical bob amplitude (m) and frequency (Hz). */
  bob?: number;
  bobHz?: number;
  /** Static tilt of the spin axis in degrees (x, z). */
  tilt?: [number, number];
}

/** How a held item sits in the hands (selects the arm base pose overlay). */
export type GripStyle = 'none' | 'onehand' | 'twohand' | 'staff' | 'book' | 'dual' | 'polearm' | 'shield' | 'crossbow' | 'orb';

export interface HeldSet {
  grip: GripStyle;
  /** Parts for the main hand (authored in hand space, see models/weapons.ts) and the off hand. */
  parts: PartDef[];
  /**
   * Clip set of this item (heroes: one move set per class and weapon). Replaces ModelAnimHints.set; the set's own
   * idle / walk / run already hold the item, so the grip overlay is skipped.
   */
  set?: string;
  /** Extra spring chains that belong to the item (flail). Appended after the recipe's own chains. */
  chains?: ChainDef[];
}

/** Per-archetype proportion knobs (metres). Unknown keys are ignored; see models/rig.ts for the defaults. */
export type Proportions = Record<string, number>;

export interface ModelAnimHints {
  /** Clip set name (defaults to the archetype). */
  set?: string;
  /** Ground speed (m/s at scale 1) where the walk cycle is fully blended in / the run cycle takes over. */
  walkSpeed?: number;
  runSpeed?: number;
  /** Idle hover height and bob for floating things (m). */
  hover?: number;
  bob?: number;
  /** Degrees of lean into movement (default per archetype). */
  lean?: number;
  /** Multiplier on idle breathing / sway amplitude. */
  idleScale?: number;
  /** Playback-rate multiplier for all action clips of this model (heavy creatures < 1). */
  tempo?: number;
  /** Bosses that change shape: one clip set per BossDef phase (Animator.setForm); replaces `set` while it applies. */
  phases?: readonly string[];
}

export interface ModelRecipe {
  archetype: Archetype;
  proportions?: Proportions;
  palette: Palette;
  parts: PartDef[];
  chains?: ChainDef[];
  spinners?: SpinnerDef[];
  /** Default held items (enemies, NPCs). */
  held?: HeldSet;
  /** Class recipes: one held set per weapon family; the first key is the default. */
  weapons?: Partial<Record<WeaponFamilyId, HeldSet>>;
  /** Uniform scale baked into instances (default 1). EnemyDef.scale / SnapEntity.scale multiply on top. */
  scale?: number;
  /** Total height in metres at scale 1 (health bar / portrait framing). Measured from the geometry if omitted. */
  height?: number;
  /** Blob shadow radius in metres at scale 1 (default from the bounds). */
  shadowRadius?: number;
  /** Emissive strength of the accent (default 1.6; values > 1 bloom). */
  glow?: number;
  anim?: ModelAnimHints;
  /** Portrait framing overrides: camera yaw (deg), vertical centre (fraction of height), distance multiplier. */
  portrait?: { yaw?: number; center?: number; zoom?: number };
}
