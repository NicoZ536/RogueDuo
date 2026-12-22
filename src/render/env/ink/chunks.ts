/**
 * Merges static geometry into spatial chunks (one mesh per occupied grid cell and material), so a room costs a
 * handful of draw calls and everything outside the camera is culled. Vertex data is packed: normal i8x4,
 * colour u16x4 (normalised), aFx half floats — 32 bytes per vertex instead of 52.
 */
import { BufferAttribute, BufferGeometry, DataUtils, Matrix4, Mesh, Quaternion, Sphere, Vector3 } from 'three';
import type { Object3D } from 'three';
import { getPropMaterial, getTallPropMaterial } from '../../models/material';

interface Sink {
  pos: number[];
  nrm: number[];
  col: number[];
  fx: number[];
}
const UP = new Vector3(0, 1, 0);

export class ChunkedMesh {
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
      c = { pos: [], nrm: [], col: [], fx: [] };
      this.cells.set(key, c);
    }
    return c;
  }

  /** Place a prop geometry (position / normal / color / aFx) at a ground point; `tint` multiplies its colours. */
  add(geo: BufferGeometry, x: number, y: number, z: number, yaw: number, scale: number, scaleY = scale, tint = 1, tall = false): void {
    const gp = geo.getAttribute('position');
    const gn = geo.getAttribute('normal');
    const gc = geo.getAttribute('color');
    const gf = geo.getAttribute('aFx');
    if (!gp || !gn || !gc) return;
    const out = this.sink(x, z, tall);
    this.q.setFromAxisAngle(UP, yaw);
    this.m.compose(this.p.set(x, y, z), this.q, this.s.set(scale, scaleY, scale));
    const v = this.v;
    for (let k = 0; k < gp.count; k++) {
      v.fromBufferAttribute(gp, k).applyMatrix4(this.m);
      out.pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(gn, k).applyQuaternion(this.q);
      out.nrm.push(v.x, v.y, v.z);
      out.col.push(gc.getX(k) * tint, gc.getY(k) * tint, gc.getZ(k) * tint);
      if (gf) out.fx.push(gf.getX(k), gf.getY(k), gf.getZ(k), gf.getW(k));
      else out.fx.push(0, 0, 6, 1);
    }
  }

  /** One raw vertex-coloured triangle in world space (terrain). */
  tri(p: readonly number[], n: readonly number[], c: readonly number[], mat: number, cavity: number): void {
    const out = this.sink(((p[0] as number) + (p[3] as number) + (p[6] as number)) / 3, ((p[2] as number) + (p[5] as number) + (p[8] as number)) / 3, false);
    for (let i = 0; i < 9; i++) {
      out.pos.push(p[i] as number);
      out.nrm.push(n[i] as number);
      out.col.push(c[i] as number);
    }
    for (let i = 0; i < 3; i++) out.fx.push(0, 0, mat, cavity);
  }

  build(parent: Object3D): void {
    for (const [key, c] of this.cells) {
      const n = c.pos.length / 3;
      if (n === 0) continue;
      const nrm = new Int8Array(n * 4);
      const col = new Uint16Array(n * 4);
      const fx = new Uint16Array(n * 4);
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < 3; k++) {
          nrm[i * 4 + k] = Math.round(Math.max(-1, Math.min(1, c.nrm[i * 3 + k] as number)) * 127);
          col[i * 4 + k] = Math.round(Math.max(0, Math.min(1, c.col[i * 3 + k] as number)) * 65535);
        }
        col[i * 4 + 3] = 65535;
        for (let k = 0; k < 4; k++) fx[i * 4 + k] = DataUtils.toHalfFloat(c.fx[i * 4 + k] as number);
      }
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(c.pos), 3));
      g.setAttribute('normal', new BufferAttribute(nrm, 4, true));
      g.setAttribute('color', new BufferAttribute(col, 4, true));
      const f = new BufferAttribute(fx, 4);
      (f as unknown as { isFloat16BufferAttribute: boolean }).isFloat16BufferAttribute = true;
      g.setAttribute('aFx', f);
      g.computeBoundingSphere();
      if (!g.boundingSphere) g.boundingSphere = new Sphere();
      const tall = key.endsWith('t');
      const mesh = new Mesh(g, tall ? getTallPropMaterial() : getPropMaterial());
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      mesh.matrixAutoUpdate = false;
      mesh.name = 'env.chunk.' + key;
      parent.add(mesh);
      this.geometries.push(g);
    }
    this.cells.clear();
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose();
    this.geometries.length = 0;
  }
}
