/**
 * RibbonBatch: all strips of the effect layer (weapon swooshes, projectile tails, beams, tethers) in ONE draw call.
 * Strips are rebuilt every frame from point histories; vertex and index buffers are preallocated.
 */
import { AddEquation, BufferAttribute, BufferGeometry, Color, CustomBlending, DoubleSide, DynamicDrawUsage, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial } from 'three';
import { inkNoiseTexture, inkShared } from '../ink/shared';
import { commitInstanced, dynamicVertex } from './buffers';

/** Brush = sword stroke (v = 1 is the cutting edge) · Beam = burning line · Tail = comet tail · Tether = soul cord. */
export const RibbonStyle = { Brush: 0, Beam: 1, Tail: 2, Tether: 3 } as const;

const VERT = /* glsl */ `
attribute vec4 aUv;     // u (0 head .. 1 tail, or metres for beams), v (-1..1), style, seed
attribute vec4 aColor;
varying vec4 vUv;
varying vec4 vColor;
void main() {
  vUv = aUv;
  vColor = aColor;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`;

const FRAG = /* glsl */ `
uniform sampler2D tNoise;
uniform vec3 uInk;
uniform float uTime;
varying vec4 vUv;
varying vec4 vColor;
float band(float d, float w) { float aa = fwidth(d) + 1e-4; return clamp((w - abs(d)) / aa + 0.5, 0.0, 1.0); }
void main() {
  float u = vUv.x;
  float v = vUv.y;
  float style = vUv.z;
  float a = 0.0;    // light
  float cov = 0.0;  // ink cover
  float hot = 0.0;
  if (style < 0.5) {
    // dry brush: solid at the edge of the blade, breaking into single hairs towards the hilt and the tail
    float hair = texture2D(tNoise, vec2(v * 1.35 + vUv.w, u * 0.2 + vUv.w * 1.7)).r;
    float th = 0.98 - v * 0.46 - (1.0 - u) * 0.36;
    float body = smoothstep(th, th + 0.07, hair + 0.42);
    float rimmed = smoothstep(th - 0.13, th - 0.06, hair + 0.42);   // ink around every hair
    float lip = band(v - 0.8, 0.13) * smoothstep(1.0, 0.7, u);
    float edge = band(v - 0.96, 0.07) * smoothstep(1.0, 0.75, u);
    a = body * (0.45 + 0.55 * (1.0 - u)) + lip * 1.1;
    hot = lip * 0.7 + body * (1.0 - u) * 0.15;
    cov = max(max(rimmed * 0.85, lip), edge) * (1.0 - u * 0.55);
    a *= 1.0 - edge * 0.95;
  } else if (style < 1.5) {
    // beam: white core between two ink lines, thin parallel cuts racing along
    float av = abs(v);
    float core = band(v, 0.3);
    float flow = texture2D(tNoise, vec2(u * 0.22 - uTime * 2.6, v * 0.35 + vUv.w)).r;
    float wob = av + (flow - 0.5) * 0.24;
    float halo = clamp((0.72 - wob) / (fwidth(wob) + 1e-4), 0.0, 1.0);
    float cuts = step(0.62, texture2D(tNoise, vec2(u * 0.12 - uTime * 3.4, floor(v * 6.0) * 0.19 + vUv.w)).r) * band(fract(v * 6.0) - 0.5, 0.2) * step(av, 0.98);
    a = core * 1.3 + halo * 0.55 + cuts * 0.7;
    hot = core * 0.85;
    cov = max(max(halo, core), band(wob - 0.72, 0.09) * 0.95);
    a *= 1.0 - band(wob - 0.74, 0.07) * 0.9;
  } else if (style < 2.5) {
    // comet tail: tapers to a point, cut by lines that run with the flight
    float av = abs(v);
    float w = (1.0 - u) * smoothstep(-0.02, 0.16, u) * (0.8 + 0.4 * (texture2D(tNoise, vec2(u * 0.5 - uTime * 1.3, vUv.w)).r - 0.5));
    float m = clamp((w - av) / (fwidth(av) + 1e-4) + 0.5, 0.0, 1.0);
    float line = band(av - w, 0.1);
    float cut = smoothstep(0.55, 0.62, texture2D(tNoise, vec2(v * 0.45 + vUv.w, u * 0.1)).r);
    a = m * (0.75 - 0.45 * cut) * (1.0 - u * 0.4);
    hot = m * smoothstep(0.45, 0.0, av / max(w, 0.05)) * (1.0 - u);
    cov = max(m * 0.75, line * 0.8 * (1.0 - u));
    a *= 1.0 - line * 0.7;
  } else {
    // soul cord: two strands twisted around each other, beads of light between them
    float s1 = sin(u * 3.4 - uTime * 5.0) * 0.5;
    float l1 = band(v - s1, 0.13);
    float l2 = band(v + s1, 0.1);
    float bead = clamp((0.2 - length(vec2(fract(u * 0.54 - uTime * 0.8) - 0.5, v * 0.28) * vec2(2.0, 1.0))) * 18.0, 0.0, 1.0);
    a = l1 * 1.0 + l2 * 0.7 + bead * 0.9;
    hot = bead * 0.5;
    cov = max(max(band(v - s1, 0.24), band(v + s1, 0.2)) * 0.8, bead);
  }
  vec3 c = vColor.rgb;
  float m = max(max(c.r, c.g), c.b);
  c = mix(c, vec3(1.0, 0.92, 0.74) * m, clamp(hot, 0.0, 1.0));
  vec3 lit = c * a;
  gl_FragColor = vec4((lit + uInk * 0.5 * cov * (1.0 - min(1.0, a))) * vColor.a, clamp(cov * 0.9, 0.0, 1.0) * vColor.a);
}`;

export class RibbonBatch {
  readonly mesh: Mesh;
  private readonly geo = new BufferGeometry();
  private readonly pos: BufferAttribute;
  private readonly uv: BufferAttribute;
  private readonly color: BufferAttribute;
  private readonly index: BufferAttribute;
  private readonly uTime = { value: 0 };
  private readonly tmp = new Color();
  private verts = 0;
  private indices = 0;
  private inStrip = 0;
  private style = 0;
  private seed = 0;
  private lastVerts = 0;

  constructor(
    readonly capacity: number,
    renderOrder: number,
  ) {
    this.pos = dynamicVertex(this.geo, 'position', 3, capacity);
    this.uv = dynamicVertex(this.geo, 'aUv', 4, capacity);
    this.color = dynamicVertex(this.geo, 'aColor', 4, capacity);
    this.index = new BufferAttribute(new Uint16Array(capacity * 3), 1);
    this.index.setUsage(DynamicDrawUsage);
    this.geo.setIndex(this.index);
    this.geo.setDrawRange(0, 0);
    const mat = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uTime: this.uTime, tNoise: { value: inkNoiseTexture }, uInk: inkShared.uInk },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: DoubleSide,
      fog: false,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    });
    this.mesh = new Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
    this.mesh.matrixAutoUpdate = false;
  }

  /** Start a strip. `v` = +1 is the leading / cutting edge. */
  begin(style: number, colorHex: number, intensity: number, seed: number): void {
    this.inStrip = 0;
    this.style = style;
    this.seed = seed % 1;
    const c = this.tmp.setHex(colorHex);
    c.multiplyScalar(intensity);
  }

  /** Add one cross section: the two border points in sim coordinates (z = height), u and alpha. */
  section(ax: number, ay: number, az: number, bx: number, by: number, bz: number, u: number, alpha: number): void {
    const i = this.verts;
    if (i + 2 > this.capacity) return;
    this.verts = i + 2;
    const p = this.pos.array as Float32Array;
    p[i * 3] = ax;
    p[i * 3 + 1] = az;
    p[i * 3 + 2] = ay;
    p[i * 3 + 3] = bx;
    p[i * 3 + 4] = bz;
    p[i * 3 + 5] = by;
    const t = this.uv.array as Float32Array;
    const c = this.color.array as Float32Array;
    for (let k = 0; k < 2; k++) {
      const o = (i + k) * 4;
      t[o] = u;
      t[o + 1] = k === 0 ? -1 : 1;
      t[o + 2] = this.style;
      t[o + 3] = this.seed;
      c[o] = this.tmp.r;
      c[o + 1] = this.tmp.g;
      c[o + 2] = this.tmp.b;
      c[o + 3] = alpha;
    }
    if (this.inStrip > 0) {
      const ix = this.index.array as Uint16Array;
      const o = this.indices;
      ix[o] = i - 2;
      ix[o + 1] = i - 1;
      ix[o + 2] = i;
      ix[o + 3] = i;
      ix[o + 4] = i - 1;
      ix[o + 5] = i + 1;
      this.indices = o + 6;
    }
    this.inStrip++;
  }

  /** Straight strip between two points, lying across the view (width in metres, half). */
  line(style: number, x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, half: number, colorHex: number, intensity: number, alpha: number, seed: number, tail = 0): void {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len < 1e-3) return;
    // across the ground direction; tilted towards the camera so that lines running up the screen keep their width
    const nx = (-dy / len) * half;
    const ny = (dx / len) * half;
    const lift = Math.abs(nx) < half * 0.6 ? half * 0.55 : 0;
    const s = ny > 0 ? -1 : 1;
    this.begin(style, colorHex, intensity, seed);
    const n = Math.max(1, Math.min(8, Math.ceil(len / 2)));
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      const x = x1 + dx * f;
      const y = y1 + dy * f;
      const z = z1 + (z2 - z1) * f;
      this.section(x - nx, y - ny, z - lift * s, x + nx, y + ny, z + lift * s, tail > 0 ? f : len * f, alpha);
    }
  }

  end(time: number): void {
    this.uTime.value = time % 600;
    this.geo.setDrawRange(0, this.indices);
    this.mesh.visible = this.indices > 0;
    commitInstanced(this.pos, this.verts);
    commitInstanced(this.uv, this.verts);
    commitInstanced(this.color, this.verts);
    this.index.clearUpdateRanges();
    if (this.indices > 0) {
      this.index.addUpdateRange(0, this.indices);
      this.index.needsUpdate = true;
    }
    this.lastVerts = this.verts;
    this.verts = 0;
    this.indices = 0;
  }

  get used(): number {
    return this.lastVerts;
  }

  dispose(): void {
    this.geo.dispose();
    (this.mesh.material as ShaderMaterial).dispose();
  }
}
