/**
 * Shared immediate-mode instanced batches. Visuals "push" instances every frame; each batch is ONE draw call
 * regardless of how many projectiles / zones / pickups / telegraphs exist. All buffers are preallocated.
 *
 *   DecalBatch  ground shapes (circle / ring / cone / rect / soft blob / rune circle) with edge + fill progress
 *   GlowBatch   additive soft sprites: camera-facing billboards or upright beams
 *   ShapeBatch  unlit HDR solids (octahedron, sphere, box, arrow) for projectile cores and pickups
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  ShaderMaterial,
} from 'three';
import type { Object3D } from 'three';
import { box, cone, crystal, cyl, sphere } from '../models/primitives';
import type { Tris } from '../models/primitives';

export const DecalShape = { Blob: 0, Circle: 1, Ring: 2, Cone: 3, Rect: 4, Rune: 5 } as const;

const DECAL_VERT = /* glsl */ `
attribute vec4 aXform;   // x, z, rotation (radians, around Y), y offset
attribute vec4 aSize;    // half width (local x), half length (local z), shape, param1
attribute vec4 aColor;   // rgb (HDR), alpha
attribute vec4 aParams;  // fill 0..1, param2, edge width (uv units), time offset
varying vec2 vUv;
varying vec4 vColor;
varying vec4 vShape;     // shape, param1, fill, param2
varying vec2 vEdge;
#include <fog_pars_vertex>
void main() {
  vUv = position.xz;      // -1..1
  float c = cos(aXform.z);
  float s = sin(aXform.z);
  vec2 l = position.xz * aSize.xy;
  vec3 world = vec3(aXform.x + l.x * c + l.y * s, aXform.w, aXform.y - l.x * s + l.y * c);
  vColor = aColor;
  vShape = vec4(aSize.z, aSize.w, aParams.x, aParams.y);
  vEdge = vec2(aParams.z, aParams.w);
  vec4 mvPosition = viewMatrix * vec4(world, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const DECAL_FRAG = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
varying vec4 vColor;
varying vec4 vShape;
varying vec2 vEdge;
#include <fog_pars_fragment>
void main() {
  float shape = vShape.x;
  float r = length(vUv);
  float a = 0.0;
  float glow = 0.0;
  float ew = max(vEdge.x, 0.01);
  if (shape < 0.5) {
    // soft blob (shadows, glows)
    a = smoothstep(1.0, 0.25, r);
    a *= a;
  } else if (shape < 2.5) {
    // circle (1) / ring (2, inner radius = param1)
    float inner = shape < 1.5 ? 0.0 : vShape.y;
    float inside = step(r, 1.0) * step(inner, r);
    float edge = smoothstep(1.0 - ew * 2.0, 1.0 - ew * 0.4, r) * step(r, 1.0);
    if (inner > 0.0) edge = max(edge, smoothstep(inner + ew * 2.0, inner + ew * 0.4, r) * step(inner, r));
    float fillR = inner + (1.0 - inner) * vShape.z;
    float fill = step(r, fillR) * inside;
    float front = smoothstep(fillR - 0.1, fillR, r) * fill;
    a = inside * (0.16 + 0.1 * (1.0 - r)) + fill * 0.26 + front * 0.3 + edge * 0.9;
  } else if (shape < 3.5) {
    // cone: apex at the centre pointing along +v, half angle = param1
    float ang = abs(atan(vUv.x, vUv.y));
    float halfAng = vShape.y;
    float inside = step(r, 1.0) * step(ang, halfAng);
    float edgeR = smoothstep(1.0 - ew * 2.0, 1.0 - ew * 0.4, r);
    float edgeA = smoothstep(halfAng - ew * 1.6 / max(r, 0.15), halfAng - ew * 0.3 / max(r, 0.15), ang);
    float fill = step(r, vShape.z);
    float front = smoothstep(vShape.z - 0.1, vShape.z, r) * fill;
    a = inside * (0.16 + fill * 0.26 + front * 0.3 + max(edgeR, edgeA) * 0.9);
  } else if (shape < 4.5) {
    // rect: starts at v = -1 and fills towards v = +1
    vec2 q = abs(vUv);
    float d = max(q.x, q.y);
    float aspect = max(vShape.y, 0.05); // half width / half length
    float ex = smoothstep(1.0 - ew * 2.0, 1.0 - ew * 0.4, q.x);
    float ey = smoothstep(1.0 - ew * 2.0 * aspect, 1.0 - ew * 0.4 * aspect, q.y);
    float prog = vUv.y * 0.5 + 0.5;
    float fill = step(prog, vShape.z);
    float front = smoothstep(vShape.z - 0.08, vShape.z, prog) * fill;
    a = step(d, 1.0) * (0.16 + fill * 0.26 + front * 0.3 + max(ex, ey) * 0.9);
  } else {
    // rune circle: double ring with rotating dashes
    float ang = atan(vUv.x, vUv.y) + uTime * 0.6 + vEdge.y;
    float ring1 = smoothstep(ew, 0.0, abs(r - 0.94));
    float ring2 = smoothstep(ew, 0.0, abs(r - 0.7)) * step(0.0, sin(ang * 8.0));
    float spokes = smoothstep(0.12, 0.0, abs(sin(ang * 3.0))) * step(r, 0.7) * step(0.3, r) * 0.6;
    a = step(r, 1.0) * (0.1 * (1.0 - r) + ring1 + ring2 * 0.8 + spokes * 0.5) * (0.4 + 0.6 * vShape.z);
  }
  vec4 col = vec4(vColor.rgb, a * vColor.a);
  #ifdef PREMULT
    gl_FragColor = vec4(col.rgb * col.a, col.a);
  #else
    gl_FragColor = col;
  #endif
  #include <fog_fragment>
}`;

function setupInstanced(geo: InstancedBufferGeometry, name: string, itemSize: number, capacity: number): InstancedBufferAttribute {
  const attr = new InstancedBufferAttribute(new Float32Array(capacity * itemSize), itemSize);
  attr.setUsage(DynamicDrawUsage);
  geo.setAttribute(name, attr);
  return attr;
}

/** Mark only the used part of a dynamic attribute for upload. */
function commit(attr: InstancedBufferAttribute, count: number): void {
  attr.clearUpdateRanges();
  if (count > 0) {
    attr.addUpdateRange(0, count * attr.itemSize);
    attr.needsUpdate = true;
  }
}

export class DecalBatch {
  readonly mesh: Mesh;
  private readonly geo: InstancedBufferGeometry;
  private readonly xform: InstancedBufferAttribute;
  private readonly size: InstancedBufferAttribute;
  private readonly color: InstancedBufferAttribute;
  private readonly params: InstancedBufferAttribute;
  private readonly uTime = { value: 0 };
  private count = 0;
  private readonly tmp = new Color();

  /**
   * @param additive true: light (zones, telegraphs, glows); false: darkening (blob shadows)
   */
  constructor(
    readonly capacity: number,
    additive: boolean,
    renderOrder: number,
  ) {
    const geo = new InstancedBufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, -1, -1, 0, 1, 1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0, -1]), 3));
    this.xform = setupInstanced(geo, 'aXform', 4, capacity);
    this.size = setupInstanced(geo, 'aSize', 4, capacity);
    this.color = setupInstanced(geo, 'aColor', 4, capacity);
    this.params = setupInstanced(geo, 'aParams', 4, capacity);
    geo.instanceCount = 0;
    this.geo = geo;
    const mat = new ShaderMaterial({
      vertexShader: DECAL_VERT,
      fragmentShader: DECAL_FRAG,
      uniforms: { uTime: this.uTime, fogColor: { value: new Color() }, fogDensity: { value: 0 }, fogNear: { value: 1 }, fogFar: { value: 100 } },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: additive ? AdditiveBlending : NormalBlending,
      side: DoubleSide,
      fog: additive ? false : true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    if (additive) mat.defines = { PREMULT: '' };
    this.mesh = new Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
    this.mesh.matrixAutoUpdate = false;
  }

  begin(time: number): void {
    this.count = 0;
    this.uTime.value = time % 1000;
  }

  /**
   * Push one decal. Positions are sim coordinates (x, y); `dir` is the sim facing angle (0 = +x).
   * halfW = half extent across `dir`, halfL = half extent along `dir`. For circles pass the radius twice.
   */
  push(shape: number, x: number, y: number, halfW: number, halfL: number, dir: number, colorHex: number, intensity: number, alpha: number, fill = 1, param1 = 0, edge = 0.06, height = 0.03): void {
    const i = this.count;
    if (i >= this.capacity) return;
    this.count = i + 1;
    const o = i * 4;
    const c = this.tmp.setHex(colorHex);
    // local +z of the quad maps to the sim direction `dir`: rotation about Y = PI/2 - dir
    const xf = this.xform.array as Float32Array;
    xf[o] = x;
    xf[o + 1] = y;
    xf[o + 2] = Math.PI / 2 - dir;
    xf[o + 3] = height;
    const sz = this.size.array as Float32Array;
    sz[o] = halfW;
    sz[o + 1] = halfL;
    sz[o + 2] = shape;
    sz[o + 3] = shape === DecalShape.Rect ? halfW / Math.max(1e-3, halfL) : param1;
    const col = this.color.array as Float32Array;
    col[o] = c.r * intensity;
    col[o + 1] = c.g * intensity;
    col[o + 2] = c.b * intensity;
    col[o + 3] = alpha;
    const pr = this.params.array as Float32Array;
    pr[o] = fill;
    pr[o + 1] = 0;
    pr[o + 2] = edge;
    pr[o + 3] = i * 1.37;
  }

  end(): void {
    this.geo.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    commit(this.xform, this.count);
    commit(this.size, this.count);
    commit(this.color, this.count);
    commit(this.params, this.count);
  }

  get used(): number {
    return this.count;
  }

  dispose(): void {
    this.geo.dispose();
    (this.mesh.material as ShaderMaterial).dispose();
  }
}

const GLOW_VERT = /* glsl */ `
attribute vec4 aPos;    // world xyz, mode (0 billboard, 1 upright beam)
attribute vec4 aSize;   // half width, half height, softness power, unused
attribute vec4 aColor;  // rgb (HDR), alpha
varying vec2 vUv;
varying vec4 vColor;
varying float vPow;
void main() {
  vUv = position.xy;
  vColor = aColor;
  vPow = aSize.z;
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = aPos.w > 0.5 ? vec3(0.0, 1.0, 0.0) : vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float oy = aPos.w > 0.5 ? position.y + 1.0 : position.y; // beams grow upwards from their base
  vec3 world = aPos.xyz + right * (position.x * aSize.x) + up * (oy * aSize.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}`;

const GLOW_FRAG = /* glsl */ `
varying vec2 vUv;
varying vec4 vColor;
varying float vPow;
void main() {
  float d = vPow > 50.0 ? abs(vUv.x) : length(vUv);
  float a = pow(max(0.0, 1.0 - d), vPow > 50.0 ? 2.0 : vPow);
  if (vPow > 50.0) a *= smoothstep(1.0, 0.2, vUv.y) * smoothstep(-1.0, -0.8, vUv.y);
  gl_FragColor = vec4(vColor.rgb * (a * vColor.a), 1.0);
}`;

export class GlowBatch {
  readonly mesh: Mesh;
  private readonly geo: InstancedBufferGeometry;
  private readonly pos: InstancedBufferAttribute;
  private readonly size: InstancedBufferAttribute;
  private readonly color: InstancedBufferAttribute;
  private count = 0;
  private readonly tmp = new Color();

  constructor(
    readonly capacity: number,
    renderOrder: number,
  ) {
    const geo = new InstancedBufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    this.pos = setupInstanced(geo, 'aPos', 4, capacity);
    this.size = setupInstanced(geo, 'aSize', 4, capacity);
    this.color = setupInstanced(geo, 'aColor', 4, capacity);
    geo.instanceCount = 0;
    this.geo = geo;
    const mat = new ShaderMaterial({
      vertexShader: GLOW_VERT,
      fragmentShader: GLOW_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: AdditiveBlending,
      side: DoubleSide,
      fog: false,
    });
    this.mesh = new Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
    this.mesh.matrixAutoUpdate = false;
  }

  begin(): void {
    this.count = 0;
  }

  /** Soft round sprite at a sim position (x, y, z = height). */
  push(x: number, y: number, z: number, radius: number, colorHex: number, intensity: number, softness = 2): void {
    this.write(x, y, z, 0, radius, radius, softness, colorHex, intensity);
  }
  /** Upright light beam standing on (x, y). */
  pushBeam(x: number, y: number, z: number, halfWidth: number, height: number, colorHex: number, intensity: number): void {
    this.write(x, y, z, 1, halfWidth, height * 0.5, 100, colorHex, intensity);
  }

  private write(x: number, y: number, z: number, mode: number, hw: number, hh: number, pow: number, colorHex: number, intensity: number): void {
    const i = this.count;
    if (i >= this.capacity) return;
    this.count = i + 1;
    const o = i * 4;
    const p = this.pos.array as Float32Array;
    p[o] = x;
    p[o + 1] = z;
    p[o + 2] = y;
    p[o + 3] = mode;
    const s = this.size.array as Float32Array;
    s[o] = hw;
    s[o + 1] = hh;
    s[o + 2] = pow;
    s[o + 3] = 0;
    const c = this.tmp.setHex(colorHex);
    const col = this.color.array as Float32Array;
    col[o] = c.r;
    col[o + 1] = c.g;
    col[o + 2] = c.b;
    col[o + 3] = intensity;
  }

  end(): void {
    this.geo.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    commit(this.pos, this.count);
    commit(this.size, this.count);
    commit(this.color, this.count);
  }

  get used(): number {
    return this.count;
  }

  dispose(): void {
    this.geo.dispose();
    (this.mesh.material as ShaderMaterial).dispose();
  }
}

function trisToGeometry(tris: Tris): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(tris), 3));
  g.computeVertexNormals();
  return g;
}

export const SolidShape = { Octa: 0, Sphere: 1, Box: 2, Arrow: 3 } as const;
const SOLID_COUNT = 4;

/** Unlit HDR solids, one InstancedMesh per shape. Local +Z is the "forward" axis of every shape. */
export class ShapeBatch {
  readonly meshes: InstancedMesh[] = [];
  private readonly counts: number[] = [];
  private readonly m = new Matrix4();
  private readonly tmp = new Color();

  constructor(
    readonly capacity: number,
    renderOrder: number,
  ) {
    const geos: BufferGeometry[] = [];
    {
      const t: Tris = [];
      crystal(t, 0.5, 1, 4, 0.5);
      // crystal is along +Y: rotate so the long axis is +Z
      for (let i = 0; i < t.length; i += 3) {
        const y = t[i + 1] as number;
        t[i + 1] = -(t[i + 2] as number);
        t[i + 2] = y;
      }
      geos.push(trisToGeometry(t));
    }
    {
      const t: Tris = [];
      sphere(t, 0.5, 1);
      geos.push(trisToGeometry(t));
    }
    {
      const t: Tris = [];
      box(t, 1, 1, 1);
      geos.push(trisToGeometry(t));
    }
    {
      const t: Tris = [];
      cyl(t, 0.08, 0.08, 0.8, 4);
      const head: Tris = [];
      cone(head, 0.22, 0.32, 4);
      for (let i = 0; i < head.length; i += 3) head[i + 1] = (head[i + 1] as number) + 0.3;
      for (const v of head) t.push(v);
      for (let i = 0; i < t.length; i += 3) {
        const y = t[i + 1] as number;
        t[i + 1] = -(t[i + 2] as number);
        t[i + 2] = y;
      }
      geos.push(trisToGeometry(t));
    }
    const material = new MeshBasicMaterial({ color: 0xffffff, fog: false });
    material.toneMapped = false;
    for (let i = 0; i < SOLID_COUNT; i++) {
      const mesh = new InstancedMesh(geos[i] as BufferGeometry, material, capacity);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.setColorAt(0, this.tmp.setRGB(1, 1, 1));
      (mesh.instanceColor as InstancedBufferAttribute).setUsage(DynamicDrawUsage);
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.renderOrder = renderOrder;
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = false;
      this.meshes.push(mesh);
      this.counts.push(0);
    }
  }

  addTo(parent: Object3D): void {
    for (const m of this.meshes) parent.add(m);
  }

  begin(): void {
    for (let i = 0; i < SOLID_COUNT; i++) this.counts[i] = 0;
  }

  /**
   * Push a solid at a sim position. `yaw` = sim facing (0 = +x), `pitch` tilts the forward axis upwards,
   * `roll` spins around the forward axis. Scale: sx (across), sy (up), sz (along forward).
   */
  push(shape: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw: number, pitch: number, roll: number, colorHex: number, intensity: number): void {
    const n = this.counts[shape] as number;
    if (n >= this.capacity) return;
    this.counts[shape] = n + 1;
    const mesh = this.meshes[shape] as InstancedMesh;
    // rotation = Ry(PI/2 - yaw) · Rx(-pitch) · Rz(roll)
    const ay = Math.PI / 2 - yaw;
    const cy = Math.cos(ay);
    const sy_ = Math.sin(ay);
    const cp = Math.cos(-pitch);
    const sp = Math.sin(-pitch);
    const cr = Math.cos(roll);
    const sr = Math.sin(roll);
    // Rx·Rz
    const a00 = cr;
    const a01 = -sr;
    const a10 = cp * sr;
    const a11 = cp * cr;
    const a12 = -sp;
    const a20 = sp * sr;
    const a21 = sp * cr;
    const a22 = cp;
    const e = this.m.elements;
    e[0] = (cy * a00 + sy_ * a20) * sx;
    e[1] = a10 * sx;
    e[2] = (-sy_ * a00 + cy * a20) * sx;
    e[3] = 0;
    e[4] = (cy * a01 + sy_ * a21) * sy;
    e[5] = a11 * sy;
    e[6] = (-sy_ * a01 + cy * a21) * sy;
    e[7] = 0;
    e[8] = sy_ * a22 * sz;
    e[9] = a12 * sz;
    e[10] = cy * a22 * sz;
    e[11] = 0;
    e[12] = x;
    e[13] = z;
    e[14] = y;
    e[15] = 1;
    mesh.setMatrixAt(n, this.m);
    const c = this.tmp.setHex(colorHex);
    const col = (mesh.instanceColor as InstancedBufferAttribute).array as Float32Array;
    col[n * 3] = c.r * intensity;
    col[n * 3 + 1] = c.g * intensity;
    col[n * 3 + 2] = c.b * intensity;
  }

  end(): void {
    for (let i = 0; i < SOLID_COUNT; i++) {
      const mesh = this.meshes[i] as InstancedMesh;
      const n = this.counts[i] as number;
      mesh.count = n;
      mesh.visible = n > 0;
      if (n > 0) {
        mesh.instanceMatrix.clearUpdateRanges();
        mesh.instanceMatrix.addUpdateRange(0, n * 16);
        mesh.instanceMatrix.needsUpdate = true;
        const ic = mesh.instanceColor as InstancedBufferAttribute;
        ic.clearUpdateRanges();
        ic.addUpdateRange(0, n * 3);
        ic.needsUpdate = true;
      }
    }
  }

  get used(): number {
    let n = 0;
    for (let i = 0; i < SOLID_COUNT; i++) n += this.counts[i] as number;
    return n;
  }

  dispose(): void {
    for (const m of this.meshes) m.geometry.dispose();
    (this.meshes[0]?.material as MeshBasicMaterial | undefined)?.dispose();
  }
}
