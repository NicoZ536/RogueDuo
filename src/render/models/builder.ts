/**
 * ModelKit builder: ModelRecipe → ModelTemplate (rig + ONE merged, rigidly skinned geometry).
 *
 * Vertex layout (non-indexed):
 *   position  f32 x3   bind-pose model space
 *   normal    f32 x3   weighted vertex normal (smooth below the part's crease angle, hard above it)
 *   color     f32 x3   linear colour (palette * shade * baked height gradient)
 *   aFx       f32 x4   emissive mask (+2 = held item, -1 = dyeable cloth), gloss, material id (ink/glsl.ts InkMat), cavity (1 = open, lower = occluded)
 *   skinIndex u8  x4   bone in .x; optional second bone in .y with weight .z / 255 (cloth over the legs)
 *
 * Build-time code — allocations are fine; templates are cached by the registry.
 */
import { drainSteps } from '../core/steps';
import type { Steps } from '../core/steps';
import { BufferAttribute, BufferGeometry, Color, Sphere, Vector3 } from 'three';
import type { WeaponFamilyId } from '../../shared/ids';
import { InkMat } from '../ink/glsl';
import { buildPartTris } from './primitives';
import type { Tris } from './primitives';
import { buildRig, mirrorBoneName } from './rig';
import type { Rig } from './rig';
import { loft, smoothNormals } from './sculpt';
import type { ColorRef, GripStyle, HeldSet, ModelRecipe, Palette, PartDef, SurfaceKind, Vec3Tuple } from './types';

export interface ModelTemplate {
  /** Registry id the template was built for (may be a fallback recipe for an unknown id). */
  id: string;
  /** Cache key: id + weapon variant. */
  key: string;
  recipe: ModelRecipe;
  rig: Rig;
  geometry: BufferGeometry;
  triangles: number;
  /** Model-space bounds at recipe scale 1 (before recipe.scale). */
  min: Vec3Tuple;
  max: Vec3Tuple;
  /** Height in metres including recipe.scale. */
  height: number;
  /** Horizontal radius including recipe.scale. */
  radius: number;
  shadowRadius: number;
  scale: number;
  accent: Color;
  glow: number;
  grip: GripStyle;
  weapon: WeaponFamilyId | null;
  /** Clip set of the held item (HeldSet.set), if it brings its own. */
  clipSet?: string;
  /** First vertex of the held part (0 / absent = it holds nothing); everything before it is the body. */
  heldFrom?: number;
}

interface Sink {
  pos: number[];
  nrm: number[];
  col: number[];
  fx: number[];
  skin: number[];
}

const DEG = Math.PI / 180;
const tmpColor = new Color();
const DEFAULT_CREASE = 62;

/** Resolve a palette reference to a linear RGB triple. */
export function resolveColor(ref: ColorRef | undefined, palette: Palette, out: Vec3Tuple): void {
  let hex: number;
  if (typeof ref === 'number') hex = ref;
  else {
    switch (ref ?? 'base') {
      case 'secondary':
        hex = palette.secondary;
        break;
      case 'metal':
        hex = palette.metal;
        break;
      case 'skin':
        hex = palette.skin;
        break;
      case 'accent':
        hex = palette.accent;
        break;
      case 'bone':
        hex = palette.bone ?? 0xd9cfb4;
        break;
      case 'dark':
        if (palette.dark !== undefined) hex = palette.dark;
        else {
          tmpColor.setHex(palette.base).multiplyScalar(0.35);
          out[0] = tmpColor.r;
          out[1] = tmpColor.g;
          out[2] = tmpColor.b;
          return;
        }
        break;
      default:
        hex = palette.base;
    }
  }
  tmpColor.setHex(hex);
  out[0] = tmpColor.r;
  out[1] = tmpColor.g;
  out[2] = tmpColor.b;
}

const SURFACE_IDS: Record<SurfaceKind, number> = {
  cloth: InkMat.Cloth,
  leather: InkMat.Leather,
  metal: InkMat.Metal,
  bone: InkMat.Bone,
  skin: InkMat.Skin,
  crystal: InkMat.Crystal,
  stone: InkMat.Stone,
  foliage: InkMat.Foliage,
  fur: InkMat.Fur,
  wood: InkMat.Wood,
  bark: InkMat.Bark,
};

/** Material id of a part: explicit `mat`, else derived from the colour slot (figures vs. static props). */
export function surfaceId(part: PartDef, statics: boolean): number {
  if (part.mat) return SURFACE_IDS[part.mat];
  if ((part.emissive ?? 0) > 0.5) return InkMat.Crystal;
  const c = part.color ?? 'base';
  if (statics) {
    switch (c) {
      case 'metal':
        return (part.gloss ?? 0) > 0.4 ? InkMat.Metal : InkMat.Stone;
      case 'secondary':
        return InkMat.Foliage;
      case 'bone':
        return InkMat.Bone;
      case 'skin':
      case 'base':
      case 'dark':
        return InkMat.Wood;
      default:
        return (part.gloss ?? 0) > 0.4 ? InkMat.Metal : InkMat.Wood;
    }
  }
  switch (c) {
    case 'metal':
      return InkMat.Metal;
    case 'skin':
      return InkMat.Skin;
    case 'bone':
      return InkMat.Bone;
    case 'dark':
      return InkMat.Leather;
    default:
      return InkMat.Cloth;
  }
}

/** Rotation matrix (row-major 3x3) for Euler XYZ degrees: v' = Rz · Ry · Rx · v. */
function eulerMatrix(rot: Vec3Tuple | undefined, m: number[]): void {
  const x = (rot ? rot[0] : 0) * DEG;
  const y = (rot ? rot[1] : 0) * DEG;
  const z = (rot ? rot[2] : 0) * DEG;
  const cx = Math.cos(x);
  const sx = Math.sin(x);
  const cy = Math.cos(y);
  const sy = Math.sin(y);
  const cz = Math.cos(z);
  const sz = Math.sin(z);
  m[0] = cz * cy;
  m[1] = cz * sy * sx - sz * cx;
  m[2] = cz * sy * cx + sz * sx;
  m[3] = sz * cy;
  m[4] = sz * sy * sx + cz * cx;
  m[5] = sz * sy * cx - cz * sx;
  m[6] = -sy;
  m[7] = cy * sx;
  m[8] = cy * cx;
}

interface Surface {
  rgb: Vec3Tuple;
  shade: number;
  emissive: number;
  gloss: number;
  mat: number;
}

/**
 * Emit a triangle soup (local part space, already scaled) with its vertex normals: rotate, translate, optionally
 * mirror across the YZ plane, bind every vertex to a bone.
 */
function emitSoup(sink: Sink, tris: readonly number[], normals: Float32Array, m: number[], tx: number, ty: number, tz: number, mirror: boolean, bones: number | readonly number[], surf: Surface, curv?: Float32Array, tint?: readonly number[]): void {
  const k = surf.shade;
  const r = surf.rgb[0] * k;
  const g = surf.rgb[1] * k;
  const b = surf.rgb[2] * k;
  const order = mirror ? [0, 2, 1] : [0, 1, 2];
  for (let t = 0; t < tris.length; t += 9) {
    const f = tint ? (tint[t / 9] ?? 1) : 1;
    for (let vi = 0; vi < 3; vi++) {
      const v = order[vi] as number;
      const o = t + v * 3;
      const lx = tris[o] as number;
      const ly = tris[o + 1] as number;
      const lz = tris[o + 2] as number;
      let x = (m[0] as number) * lx + (m[1] as number) * ly + (m[2] as number) * lz;
      const y = (m[3] as number) * lx + (m[4] as number) * ly + (m[5] as number) * lz;
      const z = (m[6] as number) * lx + (m[7] as number) * ly + (m[8] as number) * lz;
      const nx0 = normals[o] as number;
      const ny0 = normals[o + 1] as number;
      const nz0 = normals[o + 2] as number;
      let nx = (m[0] as number) * nx0 + (m[1] as number) * ny0 + (m[2] as number) * nz0;
      const ny = (m[3] as number) * nx0 + (m[4] as number) * ny0 + (m[5] as number) * nz0;
      const nz = (m[6] as number) * nx0 + (m[7] as number) * ny0 + (m[8] as number) * nz0;
      if (mirror) {
        x = -x;
        nx = -nx;
      }
      sink.pos.push(x + tx, y + ty, z + tz);
      sink.nrm.push(nx, ny, nz);
      sink.col.push(r * f, g * f, b * f);
      sink.fx.push(surf.emissive, surf.gloss, surf.mat, curv ? cavityOf(curv[t / 3 + v] as number) : 1);
      sink.skin.push(typeof bones === 'number' ? bones : (bones[t / 3 + v] as number), 0, 0, 0);
    }
  }
}

/**
 * Curvature → the cavity channel (aFx.w): below 1 in valleys (the shader hatches them: folds, gaps between
 * plates), above 1 on ridges and hard edges (a thin worn highlight).
 */
function cavityOf(c: number): number {
  if (c > 0) return 1 - Math.min(0.6, c * 2.2);
  return 1 + Math.min(0.5, -c * 0.9);
}

function hash3(x: number, y: number, z: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise3(x: number, y: number, z: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const fx = x - xi;
  const fy = y - yi;
  const fz = z - zi;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const sz = fz * fz * (3 - 2 * fz);
  const l = (a: number, b: number, t: number): number => a + (b - a) * t;
  return l(
    l(l(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), sx), l(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), sx), sy),
    l(l(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), sx), l(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), sx), sy),
    sz,
  );
}
/** Push vertices along their direction from the origin by smooth noise (same position → same offset). */
function displace(tris: number[], amp: number, freq: number, seed: number): void {
  for (let i = 0; i < tris.length; i += 3) {
    const x = tris[i] as number;
    const y = tris[i + 1] as number;
    const z = tris[i + 2] as number;
    const l = Math.hypot(x, y, z);
    if (l < 1e-6) continue;
    // quantise so welded vertices get identical offsets despite float noise
    const qx = Math.round(x * 4096) / 4096;
    const qy = Math.round(y * 4096) / 4096;
    const qz = Math.round(z * 4096) / 4096;
    const n = noise3(qx * freq + seed * 7.13, qy * freq + seed * 3.71, qz * freq + seed * 5.19) * 0.65 + noise3(qx * freq * 2.3 + seed, qy * freq * 2.3, qz * freq * 2.3) * 0.35;
    const k = ((n - 0.5) * 2 * amp) / l;
    tris[i] = x + x * k;
    tris[i + 1] = y + y * k;
    tris[i + 2] = z + z * k;
  }
}

function partScale(s: number | Vec3Tuple | undefined): Vec3Tuple {
  if (s === undefined) return [1, 1, 1];
  if (typeof s === 'number') return [s, s, s];
  return s;
}

function defaultGloss(part: PartDef): number {
  if (part.gloss !== undefined) return part.gloss;
  return part.color === 'metal' ? 0.75 : 0;
}

function surfaceOf(part: PartDef, palette: Palette, statics: boolean): Surface {
  const rgb: Vec3Tuple = [0, 0, 0];
  resolveColor(part.color, palette, rgb);
  return { rgb, shade: part.shade ?? 1, emissive: part.emissive ?? (part.dye ? -1 : 0), gloss: defaultGloss(part), mat: surfaceId(part, statics) };
}

function addPart(sink: Sink, rig: Rig, palette: Palette, part: PartDef, statics: boolean, scaleMul = 1): void {
  if (part.shape === 'ribbon') {
    addRibbon(sink, rig, palette, part, statics);
    if (part.mirror) addRibbon(sink, rig, palette, part, statics, true);
    return;
  }
  if (part.shape === 'chain') {
    const chain = rig.chains.find((c) => c.name === part.chain);
    if (!chain) return;
    let s = 1;
    for (let i = 0; i < chain.bones.length; i++) {
      const link: PartDef = { ...part.link, bone: rig.names[chain.bones[i] as number] as string };
      addPart(sink, rig, palette, link, statics, s);
      s *= part.shrink ?? 1;
    }
    return;
  }
  const tris: Tris = [];
  let stationOf: number[] | null = null;
  if (part.shape === 'tris') for (const v of part.tris) tris.push(v);
  else if (part.shape === 'loft') {
    stationOf = [];
    loft(tris, part.path, part, stationOf);
  } else buildPartTris(part, tris);
  if (tris.length === 0) return;
  const sc = partScale(part.scale);
  const sx = sc[0] * scaleMul;
  const sy = sc[1] * scaleMul;
  const sz = sc[2] * scaleMul;
  if (sx !== 1 || sy !== 1 || sz !== 1) {
    for (let i = 0; i < tris.length; i += 3) {
      tris[i] = (tris[i] as number) * sx;
      tris[i + 1] = (tris[i + 1] as number) * sy;
      tris[i + 2] = (tris[i + 2] as number) * sz;
    }
  }
  if (part.noise) displace(tris, part.noise[0], part.noise[1], part.noise[2]);
  const crease = part.smooth ?? (part.shape === 'crystal' ? 0 : DEFAULT_CREASE);
  const curv = new Float32Array(tris.length / 3);
  let normals = smoothNormals(tris, crease, curv);
  const tint = part.shape === 'tris' ? part.tint : undefined;
  if (part.shape === 'tris' && part.normals) {
    normals = new Float32Array(part.normals);
    curv.fill(0);
  }
  const surf = surfaceOf(part, palette, statics);
  const m: number[] = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  eulerMatrix(part.rot, m);
  const emit = (boneName: string, mirror: boolean): void => {
    const bi = rig.index.get(boneName) ?? 0;
    const px = part.pos ? part.pos[0] : 0;
    const tx = (rig.restWorld[bi * 3] as number) + (mirror ? -px : px);
    const ty = (rig.restWorld[bi * 3 + 1] as number) + (part.pos ? part.pos[1] : 0);
    const tz = (rig.restWorld[bi * 3 + 2] as number) + (part.pos ? part.pos[2] : 0);
    let bones: number | number[] = bi;
    if (part.shape === 'loft' && part.bones && stationOf) {
      const names = part.bones;
      const idx = names.map((nm) => rig.index.get(mirror ? mirrorBoneName(nm) : nm) ?? bi);
      bones = stationOf.map((st) => idx[Math.min(st, idx.length - 1)] ?? bi);
    }
    emitSoup(sink, tris, normals, m, tx, ty, tz, mirror, bones, surf, curv, tint);
  };
  emit(part.bone, false);
  if (part.mirror) emit(mirrorBoneName(part.bone), true);
}

/**
 * Cloth strip on a chain of bones: a grid of rows (chain joints, optionally subdivided) × columns with pleats,
 * a bow around the body and a tattered hem. Both faces are emitted (slightly apart), every row follows one bone.
 */
function addRibbon(sink: Sink, rig: Rig, palette: Palette, part: Extract<PartDef, { shape: 'ribbon' }>, statics: boolean, mirrored = false): void {
  const name = mirrored ? mirrorBoneName(part.chain) : part.chain;
  const chain = rig.chains.find((c) => c.name === name);
  if (!chain || chain.bones.length === 0) return;
  const surf = surfaceOf(part, palette, statics);
  const n = chain.bones.length;
  const w0 = part.width / 2;
  const w1 = (part.width2 ?? part.width) / 2;
  const th = (part.thickness ?? 0.02) / 2;
  const acrossX = (part.across ?? 'x') === 'x';
  const cols = Math.max(1, Math.round(part.cols ?? (part.folds ? Math.max(4, part.folds * 4) : 2)));
  const sub = Math.max(1, Math.round(part.rows ?? 1));
  const folds = part.folds ?? 0;
  const foldDepth = part.foldDepth ?? 0;
  const bow = part.bow ?? 0;
  const jag = part.jag ?? 0;
  // joints: every chain bone + the free end
  const joints: number[][] = [];
  for (let i = 0; i <= n; i++) {
    const bi = chain.bones[Math.min(i, n - 1)] as number;
    let x = rig.restWorld[bi * 3] as number;
    let y = rig.restWorld[bi * 3 + 1] as number;
    let z = rig.restWorld[bi * 3 + 2] as number;
    if (i === n) {
      const prev = n > 1 ? (chain.bones[n - 2] as number) : -1;
      const len = prev >= 0 ? Math.hypot(x - (rig.restWorld[prev * 3] as number), y - (rig.restWorld[prev * 3 + 1] as number), z - (rig.restWorld[prev * 3 + 2] as number)) : 0.25;
      x += chain.dir[0] * len;
      y += chain.dir[1] * len;
      z += chain.dir[2] * len;
    }
    joints.push([x, y, z]);
  }
  // width axis and the outward (thickness / fold) axis
  const ax = acrossX ? 1 : 0;
  const az = acrossX ? 0 : 1;
  let ox = chain.dir[1] * az - chain.dir[2] * 0;
  let oy = chain.dir[2] * ax - chain.dir[0] * az;
  let oz = chain.dir[0] * 0 - chain.dir[1] * ax;
  const ol = Math.hypot(ox, oy, oz) || 1;
  ox /= ol;
  oy /= ol;
  oz /= ol;
  // rows
  const rowCount = n * sub + 1;
  const grid: number[][][] = [];
  const rowBone: number[] = [];
  for (let r = 0; r < rowCount; r++) {
    const seg = Math.min(n - 1, Math.floor(r / sub));
    const f = r === rowCount - 1 ? 1 : (r - seg * sub) / sub;
    const a = joints[seg] as number[];
    const b = joints[seg + 1] as number[];
    const t = r / (rowCount - 1);
    const cx = (a[0] as number) + ((b[0] as number) - (a[0] as number)) * f;
    const cy = (a[1] as number) + ((b[1] as number) - (a[1] as number)) * f;
    const cz = (a[2] as number) + ((b[2] as number) - (a[2] as number)) * f;
    const w = w0 + (w1 - w0) * t;
    const row: number[][] = [];
    for (let c = 0; c <= cols; c++) {
      const s = (c / cols) * 2 - 1;
      // pleats grow towards the hem; the bow wraps the strip around the wearer
      const fold = folds > 0 ? Math.sin(s * folds * Math.PI + (mirrored ? 1.3 : 0)) * foldDepth * (0.25 + 0.75 * t) : 0;
      const wrap = -bow * s * s * (0.4 + 0.6 * t);
      let hem = 0;
      if (jag > 0 && r === rowCount - 1) {
        const zig = c % 2 === 0 ? 1 : 0;
        hem = jag * (0.35 + 0.65 * zig) * ((Math.sin(c * 12.9898 + n * 4.1) * 0.5 + 0.5) * 0.6 + 0.4) * (joints.length > 1 ? Math.hypot((b[0] as number) - (a[0] as number), (b[1] as number) - (a[1] as number), (b[2] as number) - (a[2] as number)) : 0.2);
      }
      const off = fold + wrap;
      row.push([cx + ax * w * s + ox * off - chain.dir[0] * hem, cy + oy * off - chain.dir[1] * hem, cz + az * w * s + oz * off - chain.dir[2] * hem]);
    }
    grid.push(row);
    rowBone.push(chain.bones[r === rowCount - 1 ? n - 1 : seg] as number);
  }
  // two faces, slightly apart
  const tris: number[] = [];
  const bones: number[] = [];
  for (let face = -1; face <= 1; face += 2) {
    const dx = ox * th * face;
    const dy = oy * th * face;
    const dz = oz * th * face;
    for (let r = 0; r < rowCount - 1; r++) {
      for (let c = 0; c < cols; c++) {
        const p00 = (grid[r] as number[][])[c] as number[];
        const p01 = (grid[r] as number[][])[c + 1] as number[];
        const p10 = (grid[r + 1] as number[][])[c] as number[];
        const p11 = (grid[r + 1] as number[][])[c + 1] as number[];
        const b0 = rowBone[r] as number;
        const b1 = rowBone[r + 1] as number;
        const quad: [number[], number, number[], number, number[], number][] =
          face > 0
            ? [
                [p00, b0, p11, b1, p01, b0],
                [p00, b0, p10, b1, p11, b1],
              ]
            : [
                [p00, b0, p01, b0, p11, b1],
                [p00, b0, p11, b1, p10, b1],
              ];
        for (const q of quad) {
          for (let k = 0; k < 6; k += 2) {
            const p = q[k] as number[];
            tris.push((p[0] as number) + dx, (p[1] as number) + dy, (p[2] as number) + dz);
            bones.push(q[k + 1] as number);
          }
        }
      }
    }
  }
  // make sure "face > 0" really looks along +offset; flip everything otherwise
  if (tris.length >= 9) {
    const half = tris.length / 2;
    const ux = (tris[half + 3] as number) - (tris[half] as number);
    const uy = (tris[half + 4] as number) - (tris[half + 1] as number);
    const uz = (tris[half + 5] as number) - (tris[half + 2] as number);
    const vx = (tris[half + 6] as number) - (tris[half] as number);
    const vy = (tris[half + 7] as number) - (tris[half + 1] as number);
    const vz = (tris[half + 8] as number) - (tris[half + 2] as number);
    const d = (uy * vz - uz * vy) * ox + (uz * vx - ux * vz) * oy + (ux * vy - uy * vx) * oz;
    if (d < 0) {
      for (let t = 0; t < tris.length; t += 9) {
        for (let k = 0; k < 3; k++) {
          const tmp = tris[t + 3 + k] as number;
          tris[t + 3 + k] = tris[t + 6 + k] as number;
          tris[t + 6 + k] = tmp;
        }
        const tb = bones[t / 3 + 1] as number;
        bones[t / 3 + 1] = bones[t / 3 + 2] as number;
        bones[t / 3 + 2] = tb;
      }
    }
  }
  const curv = new Float32Array(tris.length / 3);
  const normals = smoothNormals(tris, part.smooth ?? 70, curv);
  // the back face of a fold is the front face's ridge: only keep the valleys, cloth has no worn edges
  for (let i = 0; i < curv.length; i++) curv[i] = Math.max(0, curv[i] as number) * 1.4;
  emitSoup(sink, tris, normals, [1, 0, 0, 0, 1, 0, 0, 0, 1], 0, 0, 0, false, bones, surf, curv);
}

function heldFor(recipe: ModelRecipe, weapon: WeaponFamilyId | null): { held: HeldSet | null; weapon: WeaponFamilyId | null } {
  if (recipe.weapons) {
    const keys = Object.keys(recipe.weapons) as WeaponFamilyId[];
    const w = weapon && recipe.weapons[weapon] ? weapon : (keys[0] ?? null);
    if (w) return { held: recipe.weapons[w] ?? null, weapon: w };
  }
  return { held: recipe.held ?? null, weapon: null };
}

/** Blend cloth from its bone to the thighs: fully at the sides and the hem, not at the waist or in the middle. */
function bindToLegs(sink: Sink, rig: Rig, from: number, amount: number): void {
  const l = rig.index.get('thigh_L') ?? -1;
  const r = rig.index.get('thigh_R') ?? -1;
  if (l < 0 || r < 0) return;
  const top = rig.restWorld[l * 3 + 1] as number;
  const s01 = (v: number): number => {
    const t = Math.max(0, Math.min(1, v));
    return t * t * (3 - 2 * t);
  };
  for (let v = from; v < sink.skin.length / 4; v++) {
    const x = sink.pos[v * 3] as number;
    const down = (top + 0.02 - (sink.pos[v * 3 + 1] as number)) / Math.max(0.2, top * 0.62);
    const w = amount * s01(down) * s01((Math.abs(x) + 0.03) / 0.2);
    if (w < 0.01) continue;
    sink.skin[v * 4 + 1] = x >= 0 ? l : r;
    sink.skin[v * 4 + 2] = Math.round(w * 255);
  }
}

/** Build a template. `weapon` selects a held set of class recipes (unknown → the recipe's first weapon). */
export function buildTemplate(id: string, recipe: ModelRecipe, weapon: WeaponFamilyId | null = null): ModelTemplate {
  return drainSteps(buildTemplateSteps(id, recipe, weapon));
}

/** The same in resumable pieces, one part at a time (loading screens). */
export function* buildTemplateSteps(id: string, recipe: ModelRecipe, weapon: WeaponFamilyId | null = null): Steps<ModelTemplate> {
  const { held, weapon: usedWeapon } = heldFor(recipe, weapon);
  const rig = buildRig(recipe.archetype, recipe.proportions, held?.chains ? [...(recipe.chains ?? []), ...held.chains] : recipe.chains, recipe.spinners);
  const sink: Sink = { pos: [], nrm: [], col: [], fx: [], skin: [] };
  for (const part of recipe.parts) {
    if (part.onlyWeapons && (!usedWeapon || !part.onlyWeapons.includes(usedWeapon))) continue;
    const from = sink.skin.length / 4;
    addPart(sink, rig, recipe.palette, part, false);
    if (part.legs) bindToLegs(sink, rig, from, part.legs);
    yield;
  }
  const bodyEnd = sink.fx.length;
  if (held) for (const part of held.parts) {
    addPart(sink, rig, recipe.palette, part, false);
    yield;
  }
  // glowing parts of the held item carry their own mark: the weapon glow cosmetic recolours only them
  for (let i = bodyEnd; i < sink.fx.length; i += 4) if ((sink.fx[i] as number) > 0) sink.fx[i] = (sink.fx[i] as number) + 2;
  if (sink.pos.length === 0) {
    // never hand out an empty mesh
    addPart(sink, rig, recipe.palette, { shape: 'box', bone: 'root', size: [0.4, 0.4, 0.4], pos: [0, 0.2, 0] }, false);
  }

  const vcount = sink.pos.length / 3;
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < sink.pos.length; i += 3) {
    const x = sink.pos[i] as number;
    const y = sink.pos[i + 1] as number;
    const z = sink.pos[i + 2] as number;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  yield;
  // baked grounding: a little darker towards the feet; the cavity term (aFx.w) deepens the hatching under
  // overhangs (faces pointing down) — cheap ambient occlusion in the line language of the look
  const span = Math.max(0.2, maxY - Math.max(0, minY));
  for (let v = 0; v < vcount; v++) {
    if ((sink.fx[v * 4] as number) > 0.5) continue;
    const y = sink.pos[v * 3 + 1] as number;
    const ny = sink.nrm[v * 3 + 1] as number;
    let t = (y - Math.max(0, minY)) / (span * 0.5);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const k = 0.82 + 0.18 * (t * t * (3 - 2 * t));
    sink.col[v * 3] = (sink.col[v * 3] as number) * k;
    sink.col[v * 3 + 1] = (sink.col[v * 3 + 1] as number) * k;
    sink.col[v * 3 + 2] = (sink.col[v * 3 + 2] as number) * k;
    const under = 0.55 + 0.45 * Math.min(1, ny + 1.05);
    const w = sink.fx[v * 4 + 3] as number;
    sink.fx[v * 4 + 3] = w > 1 ? (under > 0.9 ? w : under) : w * under;
  }
  yield;

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(sink.pos), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(sink.nrm), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(sink.col), 3));
  geometry.setAttribute('aFx', new BufferAttribute(new Float32Array(sink.fx), 4));
  geometry.setAttribute('skinIndex', new BufferAttribute(new Uint8Array(sink.skin), 4));
  const cy = (minY + maxY) / 2;
  const r = Math.hypot(Math.max(Math.abs(minX), Math.abs(maxX)), (maxY - minY) / 2, Math.max(Math.abs(minZ), Math.abs(maxZ)));
  // generous: animation moves limbs and weapons well outside the bind pose
  geometry.boundingSphere = new Sphere(new Vector3(0, cy, 0), r * 1.8 + 0.5);

  const scale = recipe.scale ?? 1;
  const height = (recipe.height ?? maxY) * scale;
  const bodyRadius = Math.max(Math.abs(minX), Math.abs(maxX), Math.abs(minZ), Math.abs(maxZ));
  const template: ModelTemplate = {
    id,
    key: usedWeapon ? id + '|' + usedWeapon : id,
    recipe,
    rig,
    geometry,
    triangles: vcount / 3,
    min: [minX, minY, minZ],
    max: [maxX, maxY, maxZ],
    height,
    radius: bodyRadius * scale,
    shadowRadius: (recipe.shadowRadius ?? Math.min(bodyRadius, 0.22 + maxY * 0.26)) * scale,
    scale,
    accent: new Color(recipe.palette.accent),
    glow: recipe.glow ?? 1.6,
    grip: held ? held.grip : 'none',
    weapon: usedWeapon,
    clipSet: held?.set,
    heldFrom: held ? bodyEnd / 4 : 0,
  };
  return template;
}

/** Build a static (unskinned) geometry from parts — props, interactables, pickups. Bones are ignored. */
export function buildStaticGeometry(parts: readonly PartDef[], palette: Palette): BufferGeometry {
  const rig = buildRig('blob');
  // a rig with a single origin: every part binds to the root at (0,0,0)
  const flat: Rig = { ...rig, index: new Map([['root', 0]]), chains: [] };
  const sink: Sink = { pos: [], nrm: [], col: [], fx: [], skin: [] };
  for (const part of parts) {
    if (part.shape === 'ribbon' || part.shape === 'chain') continue;
    addPart(sink, flat, palette, { ...part, bone: 'root' }, true);
  }
  // cavity: faces pointing down sit in their own shadow
  for (let v = 0; v < sink.pos.length / 3; v++) {
    const under = 0.6 + 0.4 * Math.min(1, (sink.nrm[v * 3 + 1] as number) + 1.05);
    const w = sink.fx[v * 4 + 3] as number;
    sink.fx[v * 4 + 3] = w > 1 ? (under > 0.9 ? w : under) : w * under;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(sink.pos), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(sink.nrm), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(sink.col), 3));
  geometry.setAttribute('aFx', new BufferAttribute(new Float32Array(sink.fx), 4));
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  return geometry;
}
