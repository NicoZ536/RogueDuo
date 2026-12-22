/**
 * Merges static geometry into spatial chunks (one mesh per occupied grid cell and material), so a room costs a
 * handful of draw calls and everything outside the camera is culled. Vertex data is packed: normal i8x4,
 * colour u16x3 (normalised, stride 8), aFx half floats — 32 bytes per vertex instead of 52. The sinks write the
 * packed form directly into growing typed arrays: no intermediate lists, no garbage.
 *
 * Two extras for the shader (ink/glsl.ts): the spare fourth colour component carries `aLift` (how far a fine-leaved
 * little plant rises above its root, so its contour can thin out on coarse pictures), and tall pieces carry `aBase`
 * (foot, lateral reach, stump height), so a piece in the foreground can draw back into its foot as a whole.
 */
import { BufferAttribute, BufferGeometry, DataUtils, InterleavedBuffer, InterleavedBufferAttribute, Matrix4, Mesh, Quaternion, Sphere, Vector3 } from 'three';
import type { Object3D } from 'three';
import { drainSteps } from '../../core/steps';
import type { Steps } from '../../core/steps';
import { getCutPropMaterial, getPropMaterial } from '../../models/material';

class Sink {
  /** Vertices written. */
  n = 0;
  pos = new Float32Array(3 * 1536);
  nrm = new Int8Array(4 * 1536);
  col = new Uint16Array(4 * 1536);
  fx = new Uint16Array(4 * 1536);
  /** Tall pieces only: foot x / z, lateral reach, stump height (half floats). */
  base: Uint16Array | null;

  constructor(tall: boolean) {
    this.base = tall ? new Uint16Array(4 * 1536) : null;
  }

  reserve(more: number): void {
    const need = this.n + more;
    let cap = this.pos.length / 3;
    if (need <= cap) return;
    while (cap < need) cap *= 2;
    const grow = <T extends Float32Array | Int8Array | Uint16Array>(a: T, b: T): T => {
      b.set(a);
      return b;
    };
    this.pos = grow(this.pos, new Float32Array(cap * 3));
    this.nrm = grow(this.nrm, new Int8Array(cap * 4));
    this.col = grow(this.col, new Uint16Array(cap * 4));
    this.fx = grow(this.fx, new Uint16Array(cap * 4));
    if (this.base) this.base = grow(this.base, new Uint16Array(cap * 4));
  }
}

const UP = new Vector3(0, 1, 0);
const snorm8 = (v: number): number => Math.round(Math.max(-1, Math.min(1, v)) * 127);
const unorm16 = (v: number): number => Math.round(Math.max(0, Math.min(1, v)) * 65535);

/** Half-float aFx of a source geometry: converted once, copied for every placed instance. */
const packedFx = new WeakMap<BufferGeometry, Uint16Array>();
function fxOf(geo: BufferGeometry, count: number): Uint16Array {
  let out = packedFx.get(geo);
  if (!out) {
    out = new Uint16Array(count * 4);
    const f = geo.getAttribute('aFx');
    for (let k = 0; k < count; k++) {
      out[k * 4] = DataUtils.toHalfFloat(f ? f.getX(k) : 0);
      out[k * 4 + 1] = DataUtils.toHalfFloat(f ? f.getY(k) : 0);
      out[k * 4 + 2] = DataUtils.toHalfFloat(f ? f.getZ(k) : 6);
      out[k * 4 + 3] = DataUtils.toHalfFloat(f ? f.getW(k) : 1);
    }
    packedFx.set(geo, out);
  }
  return out;
}

/** Metres of `aLift` at 1.0. */
export const LIFT_RANGE = 8;

/** What the shader has to know about the build of a piece (measured once per geometry, in model units). */
interface Shape {
  /** Lowest and highest point. */
  min: number;
  max: number;
  /** Half width of what hangs overhead (above 1.4 m). */
  over: number;
  /** As wide where it is cut as above (walls, columns): it may only get lower, narrowing it would tear a wall open. */
  straight: boolean;
  /** Straight, slim and as deep as wide: what is far above the cut closes into the shaft instead of landing on it. */
  column: boolean;
  /** 0..1: thin leaves and twigs that turn into scribbles when they are drawn small. */
  fine: number;
  /** Two separate feet (arches): x / z of the left and the right one. */
  feet: readonly [number, number, number, number] | null;
}
const shapes = new WeakMap<BufferGeometry, Shape>();

export function measureShape(geo: BufferGeometry): Shape {
  let out = shapes.get(geo);
  if (out) return out;
  const p = geo.getAttribute('position');
  let min = Infinity;
  let max = -Infinity;
  let over = 0;
  let overX = 0;
  let overZ = 0;
  let under = 0;
  let neck = 0;
  let wide = 0;
  let gap = Infinity;
  const foot = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    min = Math.min(min, y);
    max = Math.max(max, y);
    if (y > 1.4) {
      over = Math.max(over, Math.hypot(x, z));
      overX = Math.max(overX, Math.abs(x));
      overZ = Math.max(overZ, Math.abs(z));
    } else if (y > 0.5) neck = Math.max(neck, Math.hypot(x, z));
    if (y > 0.5) continue;
    under = Math.max(under, Math.hypot(x, z));
    wide = Math.max(wide, Math.abs(x));
    gap = Math.min(gap, Math.abs(x));
    const o = x < 0 ? 0 : 3;
    foot[o] = (foot[o] as number) + x;
    foot[o + 1] = (foot[o + 1] as number) + z;
    foot[o + 2] = (foot[o + 2] as number) + 1;
  }
  let area = 0;
  let open = true;
  for (let i = 0; i + 2 < p.count; i += 3) {
    const ax = p.getX(i + 1) - p.getX(i);
    const ay = p.getY(i + 1) - p.getY(i);
    const az = p.getZ(i + 1) - p.getZ(i);
    const bx = p.getX(i + 2) - p.getX(i);
    const by = p.getY(i + 2) - p.getY(i);
    const bz = p.getZ(i + 2) - p.getZ(i);
    // something solid near the ground spans the middle: a wall, not an arch
    if (Math.min(p.getY(i), p.getY(i + 1), p.getY(i + 2)) < 0.5 && Math.min(p.getX(i), p.getX(i + 1), p.getX(i + 2)) < -0.05 && Math.max(p.getX(i), p.getX(i + 1), p.getX(i + 2)) > 0.05) open = false;
    area += Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) * 0.5;
  }
  const grain = Math.sqrt(area / Math.max(1, p.count / 3));
  const nl = foot[2] as number;
  const nr = foot[5] as number;
  const arch = open && max > 1.8 && nl > 0 && nr > 0 && gap > wide * 0.35;
  // Roots spread, so the trunk decides (a plain wall has no point between its foot and its top); a slim column may
  // have a plinth and a capital.
  const straight = !arch && (over <= (neck > 0 ? neck : under) * 1.25 || (over < 1.1 && over <= under * 1.25));
  out = {
    min,
    max,
    over,
    straight,
    column: straight && over > 0 && over < 1.1 && Math.max(overX, overZ) < Math.min(overX, overZ) * 1.35,
    fine: max > 1.3 || geo.userData.inked === true ? 0 : Math.max(0, Math.min(1, (0.2 - grain) / 0.08)),
    feet: arch ? [(foot[0] as number) / nl, (foot[1] as number) / nl, (foot[3] as number) / nr, (foot[4] as number) / nr] : null,
  };
  shapes.set(geo, out);
  return out;
}

export class ChunkedMesh {
  /** Meshes made by build() (the room streams their buffers to the GPU one by one). */
  readonly meshes: Mesh[] = [];
  private readonly cells = new Map<string, Sink>();
  private readonly geometries: BufferGeometry[] = [];
  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly p = new Vector3();
  private readonly s = new Vector3();
  private readonly v = new Vector3();

  /** `flat`: cell size of the low pieces (default the same); wider cells save draw calls in rooms with many of them. */
  constructor(private readonly size: number, private readonly flat = size) {}

  private sink(x: number, z: number, tall: boolean): Sink {
    const s = tall ? this.size : this.flat;
    const key = Math.floor(x / s) + ',' + Math.floor(z / s) + (tall ? 't' : 'p');
    let c = this.cells.get(key);
    if (!c) {
      c = new Sink(tall);
      this.cells.set(key, c);
    }
    return c;
  }

  /**
   * Place a prop geometry (position / normal / color / aFx) at a ground point; `tint` multiplies its colours.
   * `stump` = absolute height a tall piece draws back to (default: knee-high above its own foot).
   */
  add(geo: BufferGeometry, x: number, y: number, z: number, yaw: number, scale: number, scaleY = scale, tint = 1, tall = false, stump?: number): void {
    const gp = geo.getAttribute('position');
    const gn = geo.getAttribute('normal');
    const gc = geo.getAttribute('color');
    if (!gp || !gn || !gc) return;
    const out = this.sink(x, z, tall);
    const count = gp.count;
    out.reserve(count);
    this.q.setFromAxisAngle(UP, yaw);
    this.m.compose(this.p.set(x, y, z), this.q, this.s.set(scale, scaleY, scale));
    const v = this.v;
    const { pos, nrm, col } = out;
    let i3 = out.n * 3;
    let i4 = out.n * 4;
    out.fx.set(fxOf(geo, count), i4);
    const shape = measureShape(geo);
    const lift = shape.fine > 0 ? shape.fine / LIFT_RANGE : 0;
    const base = out.base;
    const { feet } = shape;
    // the stump that stays: knee-high; what floats (crowns without a trunk) leaves nothing behind
    const cut = DataUtils.toHalfFloat(stump !== undefined ? stump : shape.min > 1 ? y + shape.min * scaleY : y + Math.min(0.85, 0.3 * shape.max * scaleY));
    // a slim piece only steps aside for what is right behind it, a crown covers half the picture
    const wide = shape.over * scale;
    // how it draws back, see INK_CUT: > 0 into its foot, 0 .. -30 a column, below -30 a wall that only sinks;
    // the rest of a division by 30 is the reach sideways in metres
    // 29.5 marks an arch: one walks under it, so it is out of the way before the hero is
    const side = wide > 1.1 && !shape.column ? (feet ? 29.5 : 29) : Math.min(28, wide + 1.2);
    const reach = DataUtils.toHalfFloat(shape.column ? -side : shape.straight ? -30 - side : side);
    const cs = Math.cos(yaw);
    const sn = Math.sin(yaw);
    const fxA = DataUtils.toHalfFloat(feet ? x + (feet[0] * cs + feet[1] * sn) * scale : x);
    const fzA = DataUtils.toHalfFloat(feet ? z + (feet[1] * cs - feet[0] * sn) * scale : z);
    const fxB = DataUtils.toHalfFloat(feet ? x + (feet[2] * cs + feet[3] * sn) * scale : x);
    const fzB = DataUtils.toHalfFloat(feet ? z + (feet[3] * cs - feet[2] * sn) * scale : z);
    for (let k = 0; k < count; k++) {
      v.fromBufferAttribute(gp, k).applyMatrix4(this.m);
      pos[i3] = v.x;
      pos[i3 + 1] = v.y;
      pos[i3 + 2] = v.z;
      const v0y = v.y;
      v.fromBufferAttribute(gn, k).applyQuaternion(this.q);
      nrm[i4] = snorm8(v.x);
      nrm[i4 + 1] = snorm8(v.y);
      nrm[i4 + 2] = snorm8(v.z);
      col[i4] = unorm16(gc.getX(k) * tint);
      col[i4 + 1] = unorm16(gc.getY(k) * tint);
      col[i4 + 2] = unorm16(gc.getZ(k) * tint);
      col[i4 + 3] = lift > 0 ? unorm16((v0y - y) * lift) : 0;
      if (base) {
        const right = gp.getX(k) >= 0;
        base[i4] = right ? fxB : fxA;
        base[i4 + 1] = right ? fzB : fzA;
        base[i4 + 2] = reach;
        base[i4 + 3] = cut;
      }
      i3 += 3;
      i4 += 4;
    }
    out.n += count;
  }

  /**
   * One raw vertex-coloured triangle in world space (terrain). With `stump` it is part of a tall mass that sinks to
   * that height like the straight pieces of add() do, every vertex on its own spot, so the mass never tears.
   */
  tri(p: readonly number[], n: readonly number[], c: readonly number[], mat: number, cavity: number, stump?: number): void {
    const out = this.sink(((p[0] as number) + (p[3] as number) + (p[6] as number)) / 3, ((p[2] as number) + (p[5] as number) + (p[8] as number)) / 3, stump !== undefined);
    out.reserve(3);
    const hm = DataUtils.toHalfFloat(mat);
    const hc = DataUtils.toHalfFloat(cavity);
    for (let k = 0; k < 3; k++) {
      const i3 = (out.n + k) * 3;
      const i4 = (out.n + k) * 4;
      for (let a = 0; a < 3; a++) {
        out.pos[i3 + a] = p[k * 3 + a] as number;
        out.nrm[i4 + a] = snorm8(n[k * 3 + a] as number);
        out.col[i4 + a] = unorm16(c[k * 3 + a] as number);
      }
      out.col[i4 + 3] = 0;
      out.fx[i4] = 0;
      out.fx[i4 + 1] = 0;
      out.fx[i4 + 2] = hm;
      out.fx[i4 + 3] = hc;
      if (out.base && stump !== undefined) {
        out.base[i4] = DataUtils.toHalfFloat(p[k * 3] as number);
        out.base[i4 + 1] = DataUtils.toHalfFloat(p[k * 3 + 2] as number);
        out.base[i4 + 2] = DataUtils.toHalfFloat(-59);
        out.base[i4 + 3] = DataUtils.toHalfFloat(stump);
      }
    }
    out.n += 3;
  }

  build(parent: Object3D): void {
    drainSteps(this.buildSteps(parent));
  }

  /** build() in resumable pieces (one chunk at a time). */
  *buildSteps(parent: Object3D): Steps {
    for (const [key, c] of this.cells) {
      const n = c.n;
      if (n === 0) continue;
      const g = new BufferGeometry();
      this.geometries.push(g);
      g.setAttribute('position', new BufferAttribute(c.pos.slice(0, n * 3), 3));
      g.setAttribute('normal', new BufferAttribute(c.nrm.slice(0, n * 4), 4, true));
      // three components in an eight byte stride: a four component colour would compile an extra program variant
      const col = new InterleavedBuffer(c.col.slice(0, n * 4), 4);
      g.setAttribute('color', new InterleavedBufferAttribute(col, 3, 0, true));
      g.setAttribute('aLift', new InterleavedBufferAttribute(col, 1, 3, true));
      if (c.base) {
        const b = new BufferAttribute(c.base.slice(0, n * 4), 4);
        (b as unknown as { isFloat16BufferAttribute: boolean }).isFloat16BufferAttribute = true;
        g.setAttribute('aBase', b);
      }
      const f = new BufferAttribute(c.fx.slice(0, n * 4), 4);
      (f as unknown as { isFloat16BufferAttribute: boolean }).isFloat16BufferAttribute = true;
      g.setAttribute('aFx', f);
      yield;
      g.computeBoundingSphere();
      if (!g.boundingSphere) g.boundingSphere = new Sphere();
      const mesh = new Mesh(g, c.base ? getCutPropMaterial() : getPropMaterial());
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      mesh.matrixAutoUpdate = false;
      mesh.name = 'env.chunk.' + key;
      parent.add(mesh);
      this.meshes.push(mesh);
      yield;
    }
    this.cells.clear();
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose();
    this.geometries.length = 0;
    this.meshes.length = 0;
    this.cells.clear();
  }
}
