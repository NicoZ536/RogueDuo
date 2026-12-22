/**
 * Atmosphere of the "Kupferstich" look — four small vertex-animated layers, one draw call each, no per-frame
 * CPU work besides a time uniform:
 *
 *   mist     a ground-hugging plane: a thin wash plus flowing parallel lines, the way engravers draw fog and
 *            smoke; it thickens in the shade and catches gold where the eclipse reaches the ground
 *   shafts   light shafts leaning along the eclipse direction above the light pools (additive ribbons)
 *   motes    drifting dust in the shafts / blinking fireflies in the grove (additive point sprites)
 *   leaves   slowly falling leaves as small ink silhouettes
 *
 * Everything reads the shared ink block (cookie, eclipse direction, colours), so it follows profile blends.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  NormalBlending,
  ShaderMaterial,
  Vector3,
  Vector4,
} from 'three';
import { inkShared } from '../ink/shared';

export interface AtmosphereOptions {
  /** Room size in metres. */
  w: number;
  h: number;
  seed: number;
  /** Mist: 0 = none. */
  mist: number;
  mistColor: number;
  /** Light pools that get a shaft: sim x / y, radius. */
  shafts: { x: number; y: number; r: number }[];
  shaftStrength: number;
  /** Motes: count, colour, blink (fireflies) 0..1. */
  motes: number;
  moteColor: number;
  blink: number;
  leaves: number;
  leafColor: number;
}

function rnd(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MIST_VERT = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const MIST_FRAG = /* glsl */ `
uniform sampler2D tInkNoise;
uniform sampler2D tLightMap;
uniform vec4 uLightMapXf;
uniform vec4 uCorona;
uniform float uTime;
uniform vec4 uMist;      // rgb colour, a density
varying vec3 vWorld;
void main() {
  vec2 p = vWorld.xz;
  float t = uTime;
  float n1 = texture2D(tInkNoise, p * 0.021 + vec2(t * 0.004, t * 0.0017)).a;
  float n2 = texture2D(tInkNoise, p * 0.047 - vec2(t * 0.006, -t * 0.003)).b;
  float dens = smoothstep(0.56, 0.86, n1 * 0.62 + n2 * 0.38);
  // flowing engraved lines: they bend with a slow wave and break up where the mist thins out
  float wave = sin(p.x * 0.55 + t * 0.12 + n2 * 4.0) * 0.5 + (n1 - 0.5) * 1.6;
  float u = (p.y + wave) * 4.5;
  float fw = fwidth(u) + 1e-4;
  float s = abs(fract(u) - 0.5) * 2.0;
  // most of the plane carries no mist at all: stop before the other reads
  if (dens <= 0.0) {
    gl_FragColor = vec4(0.0);
    return;
  }
  vec4 lm = texture2D(tLightMap, p * uLightMapXf.xy + uLightMapXf.zw);
  float lit = smoothstep(0.3, 0.7, lm.r);
  float w = 0.08 + 0.2 * dens;
  float line = clamp((w - s) / fw + 0.5, 0.0, 1.0) * smoothstep(0.9, 0.35, fw);
  float seg = texture2D(tInkNoise, vec2(p.x * 0.06 + floor(u) * 0.173 + t * 0.01, floor(u) * 0.31)).r;
  line *= smoothstep(0.38, 0.6, seg + dens * 0.35);
  vec3 col = mix(uMist.rgb, uCorona.rgb * 0.8, lit * 0.6) + vec3(0.02, 0.1, 0.09) * lm.g * 1.5;
  float a = uMist.a * dens * (0.12 + line * 0.13) * (1.0 - 0.8 * lit);
  gl_FragColor = vec4(col, a);
}`;

const SHAFT_VERT = /* glsl */ `
attribute vec4 aBase;   // world xyz of the foot, radius
attribute vec2 aSeed;
uniform vec3 uEclipseDirW;
varying vec2 vUv;
varying vec2 vSeed;
void main() {
  // a ribbon from the pool up along the eclipse direction, turned towards the camera
  vec3 foot = aBase.xyz;
  vec3 dir = normalize(uEclipseDirW);
  vec3 toCam = normalize(cameraPosition - foot);
  vec3 side = normalize(cross(dir, toCam));
  float len = 9.0 + aSeed.x * 3.0;
  vec3 world = foot + dir * (position.y * len) + side * (position.x * aBase.w * (0.85 + 0.5 * position.y));
  vUv = position.xy;
  vSeed = aSeed;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}`;
const SHAFT_FRAG = /* glsl */ `
uniform sampler2D tInkNoise;
uniform vec4 uCorona;
uniform float uTime;
uniform float uStrength;
varying vec2 vUv;
varying vec2 vSeed;
void main() {
  float across = vUv.x;                 // -1..1
  float along = vUv.y;                  // 0 foot .. 1 top
  float edge = 1.0 - smoothstep(0.35, 1.0, abs(across));
  // rays: streaks across the width that drift slowly
  float rays = texture2D(tInkNoise, vec2(across * 0.21 + vSeed.y + uTime * 0.004, vSeed.x * 3.0 + along * 0.02)).r;
  rays = 0.35 + 0.65 * smoothstep(0.3, 0.75, rays);
  float fade = smoothstep(0.0, 0.1, along) * (1.0 - smoothstep(0.45, 1.0, along));
  float a = edge * rays * fade * uStrength;
  gl_FragColor = vec4(uCorona.rgb * a, 1.0);
}`;

const MOTE_VERT = /* glsl */ `
attribute vec4 aBase;   // xyz, size
attribute vec4 aSeed;
uniform float uTime;
uniform float uBlink;
varying vec2 vUv;
varying float vGlow;
void main() {
  float t = uTime;
  vec3 p = aBase.xyz;
  p.x += sin(t * (0.21 + aSeed.x * 0.3) + aSeed.y * 6.28) * (0.5 + aSeed.z);
  p.z += cos(t * (0.17 + aSeed.y * 0.3) + aSeed.z * 6.28) * (0.5 + aSeed.x);
  p.y += sin(t * (0.33 + aSeed.z * 0.4) + aSeed.w * 6.28) * 0.35;
  float pulse = sin(t * (0.7 + aSeed.w * 1.9) + aSeed.x * 6.28);
  vGlow = mix(0.6 + 0.4 * pulse, pow(max(pulse, 0.0), 3.0) * 1.6, uBlink);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 world = p + (right * position.x + up * position.y) * aBase.w;
  vUv = position.xy;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}`;
const MOTE_FRAG = /* glsl */ `
uniform vec3 uColor;
varying vec2 vUv;
varying float vGlow;
void main() {
  float d = length(vUv);
  float a = pow(max(0.0, 1.0 - d), 2.4) + step(d, 0.22) * 1.2;
  gl_FragColor = vec4(uColor * (a * vGlow), 1.0);
}`;

const LEAF_VERT = /* glsl */ `
attribute vec4 aBase;   // xz + phase, size
attribute vec4 aSeed;
uniform float uTime;
varying vec2 vUv;
varying float vFade;
varying float vTone;
void main() {
  float fall = 5.5;
  float cyc = fract(aBase.y + uTime * (0.045 + aSeed.x * 0.04));
  float y = fall * (1.0 - cyc);
  vec3 p = vec3(aBase.x, y, aBase.z);
  p.x += sin(cyc * 9.0 + aSeed.y * 6.28) * 0.7 + cyc * 1.2;
  p.z += cos(cyc * 7.0 + aSeed.z * 6.28) * 0.5 + cyc * 0.8;
  float rot = cyc * 14.0 + aSeed.w * 6.28;
  float tumble = cos(cyc * 22.0 + aSeed.x * 6.28);
  vec2 q = vec2(position.x * cos(rot) - position.y * sin(rot) * tumble, position.x * sin(rot) + position.y * cos(rot) * tumble);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 world = p + (right * q.x + up * q.y) * aBase.w;
  vUv = position.xy;
  vFade = smoothstep(0.0, 0.08, cyc) * (1.0 - smoothstep(0.9, 1.0, cyc));
  vTone = aSeed.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}`;
const LEAF_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uInk;
varying vec2 vUv;
varying float vFade;
varying float vTone;
void main() {
  // almond shape with an ink rim
  float d = abs(vUv.y) * 2.4 + vUv.x * vUv.x;
  if (d > 1.0) discard;
  vec3 col = mix(uColor * (0.6 + 0.6 * vTone), uInk, smoothstep(0.62, 0.8, d));
  gl_FragColor = vec4(col, vFade * 0.92);
}`;

const QUAD = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]);

export class Atmosphere {
  readonly group = new Group();
  private readonly materials: ShaderMaterial[] = [];
  private readonly geometries: BufferGeometry[] = [];
  private readonly uTime = { value: 0 };

  constructor(o: AtmosphereOptions) {
    this.group.name = 'env.atmosphere';
    const rng = rnd(o.seed * 31 + 7);
    const margin = 6;

    if (o.mist > 0) {
      const geo = new BufferGeometry();
      const x0 = -margin;
      const x1 = o.w + margin;
      const z0 = -margin;
      const z1 = o.h + margin;
      geo.setAttribute('position', new BufferAttribute(new Float32Array([x0, 0, z0, x0, 0, z1, x1, 0, z1, x0, 0, z0, x1, 0, z1, x1, 0, z0]), 3));
      const c = new Color(o.mistColor);
      const mat = new ShaderMaterial({
        vertexShader: MIST_VERT,
        fragmentShader: MIST_FRAG,
        uniforms: { tInkNoise: inkShared.tInkNoise, tLightMap: inkShared.tLightMap, uLightMapXf: inkShared.uLightMapXf, uCorona: inkShared.uCorona, uTime: this.uTime, uMist: { value: new Vector4(c.r, c.g, c.b, o.mist) } },
        transparent: true,
        depthWrite: false,
        blending: NormalBlending,
        side: DoubleSide,
      });
      const mesh = new Mesh(geo, mat);
      mesh.position.y = 0.42;
      mesh.renderOrder = 6;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.materials.push(mat);
      this.geometries.push(geo);
    }

    if (o.shafts.length > 0 && o.shaftStrength > 0) {
      const geo = new InstancedBufferGeometry();
      geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
      const n = o.shafts.length;
      const base = new Float32Array(n * 4);
      const seed = new Float32Array(n * 2);
      o.shafts.forEach((s, i) => {
        base[i * 4] = s.x;
        base[i * 4 + 1] = 0.05;
        base[i * 4 + 2] = s.y;
        base[i * 4 + 3] = s.r;
        seed[i * 2] = rng();
        seed[i * 2 + 1] = rng();
      });
      geo.setAttribute('aBase', new InstancedBufferAttribute(base, 4));
      geo.setAttribute('aSeed', new InstancedBufferAttribute(seed, 2));
      geo.instanceCount = n;
      const mat = new ShaderMaterial({
        vertexShader: SHAFT_VERT,
        fragmentShader: SHAFT_FRAG,
        uniforms: { tInkNoise: inkShared.tInkNoise, uCorona: inkShared.uCorona, uEclipseDirW: inkShared.uEclipseDirW, uTime: this.uTime, uStrength: { value: o.shaftStrength } },
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: AdditiveBlending,
        side: DoubleSide,
      });
      const mesh = new Mesh(geo, mat);
      mesh.renderOrder = 7;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.materials.push(mat);
      this.geometries.push(geo);
    }

    if (o.motes > 0) {
      const geo = new InstancedBufferGeometry();
      geo.setAttribute('position', new BufferAttribute(QUAD, 3));
      const n = o.motes;
      const base = new Float32Array(n * 4);
      const seed = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        // two thirds of the dust lives inside the shafts, the rest wanders the room
        const s = o.shafts.length > 0 && rng() < 0.66 ? o.shafts[Math.floor(rng() * o.shafts.length)] : null;
        const a = rng() * 6.283;
        const d = s ? Math.sqrt(rng()) * s.r * 1.2 : 0;
        base[i * 4] = s ? s.x + Math.cos(a) * d : rng() * o.w;
        base[i * 4 + 1] = 0.3 + rng() * 2.6;
        base[i * 4 + 2] = s ? s.y + Math.sin(a) * d : rng() * o.h;
        base[i * 4 + 3] = 0.035 + rng() * 0.05;
        for (let k = 0; k < 4; k++) seed[i * 4 + k] = rng();
      }
      geo.setAttribute('aBase', new InstancedBufferAttribute(base, 4));
      geo.setAttribute('aSeed', new InstancedBufferAttribute(seed, 4));
      geo.instanceCount = n;
      const mat = new ShaderMaterial({
        vertexShader: MOTE_VERT,
        fragmentShader: MOTE_FRAG,
        uniforms: { uTime: this.uTime, uBlink: { value: o.blink }, uColor: { value: new Color(o.moteColor).multiplyScalar(1.5) } },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
      });
      const mesh = new Mesh(geo, mat);
      mesh.renderOrder = 8;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.materials.push(mat);
      this.geometries.push(geo);
    }

    if (o.leaves > 0) {
      const geo = new InstancedBufferGeometry();
      geo.setAttribute('position', new BufferAttribute(QUAD, 3));
      const n = o.leaves;
      const base = new Float32Array(n * 4);
      const seed = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        base[i * 4] = rng() * o.w;
        base[i * 4 + 1] = rng();
        base[i * 4 + 2] = rng() * o.h;
        base[i * 4 + 3] = 0.07 + rng() * 0.05;
        for (let k = 0; k < 4; k++) seed[i * 4 + k] = rng();
      }
      geo.setAttribute('aBase', new InstancedBufferAttribute(base, 4));
      geo.setAttribute('aSeed', new InstancedBufferAttribute(seed, 4));
      geo.instanceCount = n;
      const mat = new ShaderMaterial({
        vertexShader: LEAF_VERT,
        fragmentShader: LEAF_FRAG,
        uniforms: { uTime: this.uTime, uColor: { value: new Color(o.leafColor) }, uInk: inkShared.uInk },
        transparent: true,
        depthWrite: false,
        blending: NormalBlending,
        side: DoubleSide,
      });
      const mesh = new Mesh(geo, mat);
      mesh.renderOrder = 8;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.materials.push(mat);
      this.geometries.push(geo);
    }
    void Vector3;
  }

  update(time: number): void {
    this.uTime.value = time % 4000;
  }

  dispose(): void {
    for (const m of this.materials) m.dispose();
    for (const g of this.geometries) g.dispose();
    this.group.clear();
  }
}
