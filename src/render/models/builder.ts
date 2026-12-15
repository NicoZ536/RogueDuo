/**
 * ModelKit builder: ModelRecipe → ModelTemplate (rig + ONE merged, rigidly skinned, flat shaded geometry).
 *
 * Vertex layout (non-indexed, every triangle owns its vertices so normals stay faceted):
 *   position  f32 x3   bind-pose model space
 *   normal    f32 x3   flat face normal
 *   color     f32 x3   linear colour (palette * shade * baked facet jitter / height gradient / under-side AO)
 *   aFx       f32 x2   emissive mask, gloss
 *   skinIndex u8  x4   bone index in .x (single-bone rigid skinning; the character shader only reads .x)
 *
 * Build-time code — allocations are fine; templates are cached by the registry.
 */
import { BufferAttribute, BufferGeometry, Color, Sphere, Vector3 } from 'three';
import type { WeaponFamilyId } from '../../shared/ids';
import { buildPartTris } from './primitives';
import type { Tris } from './primitives';
import { buildRig, mirrorBoneName } from './rig';
import type { Rig } from './rig';
import type { ColorRef, GripStyle, HeldSet, ModelRecipe, Palette, PartDef, Vec3Tuple } from './types';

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

function hash01(n: number): number {
  let h = (n | 0) * 374761393 + 668265263;
  h = (h ^ (h >>> 13)) * 1274126177;
  h ^= h >>> 16;
  return ((h >>> 0) % 10007) / 10007;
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

interface Xform {
  /** bone rest position + part offset */
  tx: number;
  ty: number;
  tz: number;
  m: number[];
  sx: number;
  sy: number;
  sz: number;
  mirror: boolean;
}

function emitTris(sink: Sink, tris: Tris, xf: Xform, bone: number, rgb: Vec3Tuple, shade: number, emissive: number, gloss: number, seed: number): void {
  const m = xf.m;
  const p: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let t = 0; t < tris.length; t += 9) {
    for (let v = 0; v < 3; v++) {
      const lx = (tris[t + v * 3] as number) * xf.sx;
      const ly = (tris[t + v * 3 + 1] as number) * xf.sy;
      const lz = (tris[t + v * 3 + 2] as number) * xf.sz;
      let x = (m[0] as number) * lx + (m[1] as number) * ly + (m[2] as number) * lz;
      const y = (m[3] as number) * lx + (m[4] as number) * ly + (m[5] as number) * lz;
      const z = (m[6] as number) * lx + (m[7] as number) * ly + (m[8] as number) * lz;
      if (xf.mirror) x = -x;
      p[v * 3] = x + xf.tx;
      p[v * 3 + 1] = y + xf.ty;
      p[v * 3 + 2] = z + xf.tz;
    }
    if (xf.mirror) {
      // reflection flips the winding: swap vertices 1 and 2
      for (let k = 0; k < 3; k++) {
        const tmp = p[3 + k] as number;
        p[3 + k] = p[6 + k] as number;
        p[6 + k] = tmp;
      }
    }
    pushTri(sink, p, bone, bone, bone, rgb, shade, emissive, gloss, seed + t);
  }
}

function pushTri(sink: Sink, p: number[], b0: number, b1: number, b2: number, rgb: Vec3Tuple, shade: number, emissive: number, gloss: number, seed: number): void {
  const ux = (p[3] as number) - (p[0] as number);
  const uy = (p[4] as number) - (p[1] as number);
  const uz = (p[5] as number) - (p[2] as number);
  const vx = (p[6] as number) - (p[0] as number);
  const vy = (p[7] as number) - (p[1] as number);
  const vz = (p[8] as number) - (p[2] as number);
  let nx = uy * vz - uz * vy;
  let ny = uz * vx - ux * vz;
  let nz = ux * vy - uy * vx;
  const nl = Math.hypot(nx, ny, nz);
  if (nl < 1e-12) return;
  nx /= nl;
  ny /= nl;
  nz /= nl;
  // carved look: tiny per-facet brightness variation (emissive parts stay clean)
  const jitter = emissive > 0.5 ? 1 : 0.93 + hash01(seed) * 0.14;
  const k = shade * jitter;
  for (let v = 0; v < 3; v++) {
    sink.pos.push(p[v * 3] as number, p[v * 3 + 1] as number, p[v * 3 + 2] as number);
    sink.nrm.push(nx, ny, nz);
    sink.col.push(rgb[0] * k, rgb[1] * k, rgb[2] * k);
    sink.fx.push(emissive, gloss);
  }
  sink.skin.push(b0, 0, 0, 0, b1, 0, 0, 0, b2, 0, 0, 0);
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

function addPart(sink: Sink, rig: Rig, palette: Palette, part: PartDef, seed: number, scaleMul = 1): void {
  if (part.shape === 'ribbon') {
    addRibbon(sink, rig, palette, part, seed);
    if (part.mirror) addRibbon(sink, rig, palette, part, seed + 7919, true);
    return;
  }
  if (part.shape === 'chain') {
    const chain = rig.chains.find((c) => c.name === part.chain);
    if (!chain) return;
    let s = 1;
    for (let i = 0; i < chain.bones.length; i++) {
      const link: PartDef = { ...part.link, bone: rig.names[chain.bones[i] as number] as string };
      addPart(sink, rig, palette, link, seed + i * 131, s);
      s *= part.shrink ?? 1;
    }
    return;
  }
  const tris: Tris = [];
  buildPartTris(part, tris);
  if (tris.length === 0) return;
  const rgb: Vec3Tuple = [0, 0, 0];
  resolveColor(part.color, palette, rgb);
  const sc = partScale(part.scale);
  const m: number[] = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  eulerMatrix(part.rot, m);
  const emit = (boneName: string, mirror: boolean): void => {
    const bi = rig.index.get(boneName) ?? 0;
    const px = part.pos ? part.pos[0] : 0;
    const xf: Xform = {
      tx: (rig.restWorld[bi * 3] as number) + (mirror ? -px : px),
      ty: (rig.restWorld[bi * 3 + 1] as number) + (part.pos ? part.pos[1] : 0),
      tz: (rig.restWorld[bi * 3 + 2] as number) + (part.pos ? part.pos[2] : 0),
      m,
      sx: sc[0] * scaleMul,
      sy: sc[1] * scaleMul,
      sz: sc[2] * scaleMul,
      mirror,
    };
    emitTris(sink, tris, xf, bi, rgb, part.shade ?? 1, part.emissive ?? 0, defaultGloss(part), seed + (mirror ? 4099 : 0));
  };
  emit(part.bone, false);
  if (part.mirror) emit(mirrorBoneName(part.bone), true);
}

function addRibbon(sink: Sink, rig: Rig, palette: Palette, part: Extract<PartDef, { shape: 'ribbon' }>, seed: number, mirrored = false): void {
  const name = mirrored ? mirrorBoneName(part.chain) : part.chain;
  const chain = rig.chains.find((c) => c.name === name);
  if (!chain || chain.bones.length === 0) return;
  const rgb: Vec3Tuple = [0, 0, 0];
  resolveColor(part.color, palette, rgb);
  const n = chain.bones.length;
  const w0 = part.width / 2;
  const w1 = (part.width2 ?? part.width) / 2;
  const th = (part.thickness ?? 0.02) / 2;
  const acrossX = (part.across ?? 'x') === 'x';
  // rows at every chain joint + the free end
  const rows: number[][] = [];
  const rowBone: number[] = [];
  for (let i = 0; i <= n; i++) {
    const bi = chain.bones[Math.min(i, n - 1)] as number;
    let x = rig.restWorld[bi * 3] as number;
    let y = rig.restWorld[bi * 3 + 1] as number;
    let z = rig.restWorld[bi * 3 + 2] as number;
    if (i === n) {
      // extend past the last bone by one segment
      const prev = n > 1 ? (chain.bones[n - 2] as number) : -1;
      const len = prev >= 0 ? Math.hypot(x - (rig.restWorld[prev * 3] as number), y - (rig.restWorld[prev * 3 + 1] as number), z - (rig.restWorld[prev * 3 + 2] as number)) : 0.25;
      x += chain.dir[0] * len;
      y += chain.dir[1] * len;
      z += chain.dir[2] * len;
    }
    const t = i / n;
    let w = w0 + (w1 - w0) * t;
    if (part.jag && i === n) w *= 1 - part.jag * 0.5;
    rows.push([x, y, z, w]);
    rowBone.push(bi);
  }
  // offset direction for thickness: perpendicular to the chain direction and the width axis
  const ax = acrossX ? 1 : 0;
  const az = acrossX ? 0 : 1;
  let ox = chain.dir[1] * az - chain.dir[2] * 0;
  let oy = chain.dir[2] * ax - chain.dir[0] * az;
  let oz = chain.dir[0] * 0 - chain.dir[1] * ax;
  const ol = Math.hypot(ox, oy, oz) || 1;
  ox = (ox / ol) * th;
  oy = (oy / ol) * th;
  oz = (oz / ol) * th;
  const shade = part.shade ?? 1;
  const em = part.emissive ?? 0;
  const gl = part.gloss ?? 0;
  const p: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  const corner = (row: number[], side: number, face: number, o: number): void => {
    p[o] = (row[0] as number) + ax * (row[3] as number) * side + ox * face;
    p[o + 1] = (row[1] as number) + oy * face;
    p[o + 2] = (row[2] as number) + az * (row[3] as number) * side + oz * face;
  };
  for (let i = 0; i < n; i++) {
    const a = rows[i] as number[];
    const b = rows[i + 1] as number[];
    const ba = rowBone[i] as number;
    const bb = rowBone[i + 1] as number;
    for (let face = -1; face <= 1; face += 2) {
      // two triangles per face; the unflipped winding has its normal along −offset
      const flip = face > 0;
      // tri 1: a(-), a(+), b(+)
      corner(a, -1, face, 0);
      corner(a, 1, face, flip ? 6 : 3);
      corner(b, 1, face, flip ? 3 : 6);
      pushTri(sink, p, ba, flip ? bb : ba, flip ? ba : bb, rgb, shade, em, gl, seed + i * 4 + (face + 1));
      // tri 2: a(-), b(+), b(-)
      corner(a, -1, face, 0);
      corner(b, 1, face, flip ? 6 : 3);
      corner(b, -1, face, flip ? 3 : 6);
      pushTri(sink, p, ba, bb, bb, rgb, shade, em, gl, seed + i * 4 + (face + 1) + 1);
    }
  }
}

function heldFor(recipe: ModelRecipe, weapon: WeaponFamilyId | null): { held: HeldSet | null; weapon: WeaponFamilyId | null } {
  if (recipe.weapons) {
    const keys = Object.keys(recipe.weapons) as WeaponFamilyId[];
    const w = weapon && recipe.weapons[weapon] ? weapon : (keys[0] ?? null);
    if (w) return { held: recipe.weapons[w] ?? null, weapon: w };
  }
  return { held: recipe.held ?? null, weapon: null };
}

/** Build a template. `weapon` selects a held set of class recipes (unknown → the recipe's first weapon). */
export function buildTemplate(id: string, recipe: ModelRecipe, weapon: WeaponFamilyId | null = null): ModelTemplate {
  const rig = buildRig(recipe.archetype, recipe.proportions, recipe.chains, recipe.spinners);
  const sink: Sink = { pos: [], nrm: [], col: [], fx: [], skin: [] };
  const { held, weapon: usedWeapon } = heldFor(recipe, weapon);
  let seed = 17;
  for (const part of recipe.parts) {
    if (part.onlyWeapons && (!usedWeapon || !part.onlyWeapons.includes(usedWeapon))) continue;
    addPart(sink, rig, recipe.palette, part, (seed += 1009));
  }
  if (held) for (const part of held.parts) addPart(sink, rig, recipe.palette, part, (seed += 1009));
  if (sink.pos.length === 0) {
    // never hand out an empty mesh
    addPart(sink, rig, recipe.palette, { shape: 'box', bone: 'root', size: [0.4, 0.4, 0.4], pos: [0, 0.2, 0] }, 1);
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
  // baked grounding: darker towards the feet, darker on faces pointing down (cheap ambient occlusion)
  const span = Math.max(0.2, maxY - Math.max(0, minY));
  for (let v = 0; v < vcount; v++) {
    if ((sink.fx[v * 2] as number) > 0.5) continue;
    const y = sink.pos[v * 3 + 1] as number;
    const ny = sink.nrm[v * 3 + 1] as number;
    let t = (y - Math.max(0, minY)) / (span * 0.55);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const grad = 0.7 + 0.3 * (t * t * (3 - 2 * t));
    const under = 0.78 + 0.22 * Math.min(1, ny + 1);
    const k = grad * under;
    sink.col[v * 3] = (sink.col[v * 3] as number) * k;
    sink.col[v * 3 + 1] = (sink.col[v * 3 + 1] as number) * k;
    sink.col[v * 3 + 2] = (sink.col[v * 3 + 2] as number) * k;
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(sink.pos), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(sink.nrm), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(sink.col), 3));
  geometry.setAttribute('aFx', new BufferAttribute(new Float32Array(sink.fx), 2));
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
  };
  return template;
}

/** Build a static (unskinned) geometry from parts — props, interactables, pickups. Bones are ignored. */
export function buildStaticGeometry(parts: readonly PartDef[], palette: Palette): BufferGeometry {
  const rig = buildRig('blob');
  // a rig with a single origin: every part binds to the root at (0,0,0)
  const flat: Rig = { ...rig, index: new Map([['root', 0]]), chains: [] };
  const sink: Sink = { pos: [], nrm: [], col: [], fx: [], skin: [] };
  let seed = 5;
  for (const part of parts) {
    if (part.shape === 'ribbon' || part.shape === 'chain') continue;
    addPart(sink, flat, palette, { ...part, bone: 'root' }, (seed += 1009));
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(sink.pos), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(sink.nrm), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(sink.col), 3));
  geometry.setAttribute('aFx', new BufferAttribute(new Float32Array(sink.fx), 2));
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  return geometry;
}
