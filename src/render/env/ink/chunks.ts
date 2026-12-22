/**
 * Merges static geometry into spatial chunks (one mesh per occupied grid cell and material), so a room costs a
 * handful of draw calls and everything outside the camera is culled. Vertex data is packed: normal i8x4,
 * colour u16x3 (normalised, stride 8), aFx half floats — 32 bytes per vertex instead of 52. The sinks write the
 * packed form directly into growing typed arrays: no intermediate lists, no garbage.
 */
import { BufferAttribute, BufferGeometry, DataUtils, InterleavedBuffer, InterleavedBufferAttribute, Matrix4, Mesh, Quaternion, Sphere, Vector3 } from 'three';
import type { Object3D } from 'three';
import { drainSteps } from '../../core/steps';
import type { Steps } from '../../core/steps';
import { getPropMaterial, getTallPropMaterial } from '../../models/material';

class Sink {
  /** Vertices written. */
  n = 0;
  pos = new Float32Array(3 * 1536);
  nrm = new Int8Array(4 * 1536);
  col = new Uint16Array(4 * 1536);
  fx = new Uint16Array(4 * 1536);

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

  constructor(private readonly size: number) {}

  private sink(x: number, z: number, tall: boolean): Sink {
    const key = Math.floor(x / this.size) + ',' + Math.floor(z / this.size) + (tall ? 't' : 'p');
    let c = this.cells.get(key);
    if (!c) {
      c = new Sink();
      this.cells.set(key, c);
    }
    return c;
  }

  /** Place a prop geometry (position / normal / color / aFx) at a ground point; `tint` multiplies its colours. */
  add(geo: BufferGeometry, x: number, y: number, z: number, yaw: number, scale: number, scaleY = scale, tint = 1, tall = false): void {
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
    for (let k = 0; k < count; k++) {
      v.fromBufferAttribute(gp, k).applyMatrix4(this.m);
      pos[i3] = v.x;
      pos[i3 + 1] = v.y;
      pos[i3 + 2] = v.z;
      v.fromBufferAttribute(gn, k).applyQuaternion(this.q);
      nrm[i4] = snorm8(v.x);
      nrm[i4 + 1] = snorm8(v.y);
      nrm[i4 + 2] = snorm8(v.z);
      col[i4] = unorm16(gc.getX(k) * tint);
      col[i4 + 1] = unorm16(gc.getY(k) * tint);
      col[i4 + 2] = unorm16(gc.getZ(k) * tint);
      col[i4 + 3] = 65535;
      i3 += 3;
      i4 += 4;
    }
    out.n += count;
  }

  /** One raw vertex-coloured triangle in world space (terrain). */
  tri(p: readonly number[], n: readonly number[], c: readonly number[], mat: number, cavity: number): void {
    const out = this.sink(((p[0] as number) + (p[3] as number) + (p[6] as number)) / 3, ((p[2] as number) + (p[5] as number) + (p[8] as number)) / 3, false);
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
      out.col[i4 + 3] = 65535;
      out.fx[i4] = 0;
      out.fx[i4 + 1] = 0;
      out.fx[i4 + 2] = hm;
      out.fx[i4 + 3] = hc;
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
      g.setAttribute('color', new InterleavedBufferAttribute(new InterleavedBuffer(c.col.slice(0, n * 4), 4), 3, 0, true));
      const f = new BufferAttribute(c.fx.slice(0, n * 4), 4);
      (f as unknown as { isFloat16BufferAttribute: boolean }).isFloat16BufferAttribute = true;
      g.setAttribute('aFx', f);
      yield;
      g.computeBoundingSphere();
      if (!g.boundingSphere) g.boundingSphere = new Sphere();
      const tall = key.endsWith('t');
      const mesh = new Mesh(g, tall ? getTallPropMaterial() : getPropMaterial());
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
