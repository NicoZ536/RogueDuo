/**
 * Weather in the air of a room, for every kit without one of its own: flakes, strokes of a storm, glints, ripples of
 * silent rain. One instanced draw call; everything moves in the vertex shader inside a box that travels with the
 * picture. A change of weather thins the old one out before the new one comes in.
 */
import { AddEquation, BufferAttribute, Color, CustomBlending, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector4 } from 'three';
import { inkShared } from '../../ink/shared';
import { hash01 } from '../util';
import { weatherLook } from './data';
import type { WeatherLook } from './data';

const MAX = 320;

const VERT = /* glsl */ `
attribute vec4 aSeed;
uniform float uClock;     // seconds, runs faster in a gale
uniform vec4 uBox;        // focus x / z, wind x / z (unit)
uniform vec4 uMove;       // wind speed, fall speed, sway, share of sheets
uniform vec4 uShape;      // shape, half length, half width, strength
varying vec2 vUv;
flat varying vec3 vTone;  // seed, sheet, fade
void main() {
  vec3 box = vec3(32.0, 8.5, 23.0);
  float sheet = step(1.0 - uMove.w, aSeed.w);
  float r = aSeed.z;
  float ripple = step(2.5, uShape.x);
  float sp = (0.75 + 0.5 * r) * mix(1.0, 0.6, sheet);
  vec2 wind = uBox.zw * uMove.x * sp;
  float fall = uMove.y * (0.7 + 0.6 * r);
  vec2 q = aSeed.xy * box.xz + wind * uClock;
  q += uMove.z * vec2(sin(uClock * (0.6 + r) + aSeed.w * 40.0), cos(uClock * 0.5 + aSeed.x * 31.0)) * (1.0 - sheet);
  q = mod(q - uBox.xy + box.xz * 0.5, box.xz) + uBox.xy - box.xz * 0.5;
  float h = mod(aSeed.w * 97.0 + r * 13.0 - fall * uClock / box.y, 1.0) * box.y;
  float life = fract(uClock * (0.3 + 0.2 * r) + aSeed.w * 7.0);
  h = mix(h, 0.05, ripple);
  vec3 p = vec3(q.x, h * mix(1.0, 0.45, sheet), q.y);
  vec3 fade2 = vec3(smoothstep(0.0, 0.7, p.y) + ripple, 1.0 - smoothstep(box.y * 0.8, box.y, h), 0.0);
  vec2 e = 0.5 - abs((q - uBox.xy) / box.xz);
  float fade = clamp(fade2.x, 0.0, 1.0) * fade2.y * smoothstep(0.0, 0.08, min(e.x, e.y));
  vec3 view = normalize(cameraPosition - p);
  vec3 up;
  vec3 side;
  vec2 size = vec2(uShape.z, uShape.y) * (0.7 + 0.7 * r);
  if (ripple > 0.5) {
    up = vec3(0.0, 0.0, 1.0);
    side = vec3(1.0, 0.0, 0.0);
    size *= 0.3 + 1.2 * life;
    fade *= 1.0 - life;
  } else if (uShape.x > 0.5 && uShape.x < 1.5) {
    up = normalize(vec3(wind.x, -fall, wind.y) + vec3(1e-4, 0.0, 0.0));
    side = normalize(cross(up, view));
    size = mix(size, vec2(0.85, 4.6), sheet);
  } else {
    float a = aSeed.x * 40.0 + uClock * (r - 0.5) * 1.6;
    vec3 sx = normalize(cross(vec3(0.0, 1.0, 0.0), view));
    vec3 sy = cross(view, sx);
    up = sx * sin(a) + sy * cos(a);
    side = cross(up, view);
    if (uShape.x > 1.5) {
      float tw = sin(uClock * (1.4 + r * 2.0) + aSeed.w * 60.0);
      size *= max(0.0, tw) * 1.3;
    }
  }
  p += up * position.y * size.y + side * position.x * size.x;
  vUv = position.xy;
  vTone = vec3(aSeed.w, sheet, fade);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

const FRAG = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uInk;
uniform vec4 uShape;
uniform vec2 uTone;       // alpha, share of dark flakes
uniform sampler2D tInkNoise;
varying vec2 vUv;
flat varying vec3 vTone;
void main() {
  float a = 0.0;
  vec3 c = uColor;
  float dark = step(fract(vTone.x * 13.7), uTone.y);
  if (vTone.y > 0.5) {
    // torn veil: parallel cuts inside a cloud of dust
    float n = texture2D(tInkNoise, vec2(vUv.y * 0.3 + vTone.x * 7.0, vUv.x * 0.16 + vTone.x * 3.0)).r;
    float ln = step(0.62, fract(vUv.x * 12.0 + n * 2.6));
    a = smoothstep(0.42, 0.56, n) * (1.0 - smoothstep(0.55, 1.0, abs(vUv.x))) * (1.0 - smoothstep(0.5, 1.0, abs(vUv.y))) * (0.05 + 0.15 * ln);
    dark = 0.0;
  } else if (uShape.x < 0.5) {
    // flake: a torn crumb with an inked lower edge
    float d = length(vUv) + 0.2 * sin(atan(vUv.y, vUv.x) * 3.0 + vTone.x * 20.0);
    a = 1.0 - smoothstep(0.8, 1.0, d);
    c = mix(c, uInk, smoothstep(0.52, 0.86, d) * 0.7);
  } else if (uShape.x < 1.5) {
    a = (1.0 - smoothstep(0.35, 1.0, abs(vUv.x))) * smoothstep(-1.0, -0.2, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y));
  } else if (uShape.x < 2.5) {
    // glint: a thin cross of light
    vec2 q = abs(vUv);
    a = clamp((0.16 * (1.0 - max(q.x, q.y)) - min(q.x, q.y)) * 14.0, 0.0, 1.0);
    c *= 1.5;
  } else {
    float d = length(vUv);
    a = 1.0 - smoothstep(0.0, 0.05, abs(d - 0.85) - 0.03);
    a = max(a, (1.0 - smoothstep(0.0, 0.04, abs(d - 0.5) - 0.015)) * 0.5);
  }
  c = mix(c, uInk * 1.4, dark * 0.9);
  a *= vTone.z * uTone.x * uShape.w;
  if (a < 0.004) discard;
  gl_FragColor = vec4(c * a, a);
}`;

export class Weather {
  readonly mesh: Mesh;
  /** What the air is heading for (tests read it). */
  id = '';
  private look: WeatherLook | null = null;
  private next: WeatherLook | null = null;
  private strength = 0;
  private clock = 0;
  private readonly geo = new InstancedBufferGeometry();
  private readonly mat: ShaderMaterial;
  private readonly uClock = { value: 0 };
  private readonly box = new Vector4(0, 0, 1, 0);
  private readonly move = new Vector4();
  private readonly shape = new Vector4();
  private readonly tone = { x: 1, y: 0 };
  private readonly color = new Color();

  constructor() {
    this.geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    const seed = new Float32Array(MAX * 4);
    for (let i = 0; i < seed.length; i++) seed[i] = hash01(i * 1.93 + 17);
    this.geo.setAttribute('aSeed', new InstancedBufferAttribute(seed, 4));
    this.geo.instanceCount = 0;
    this.mat = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uClock: this.uClock, uBox: { value: this.box }, uMove: { value: this.move }, uShape: { value: this.shape }, uTone: { value: this.tone }, uColor: { value: this.color }, uInk: inkShared.uInk, tInkNoise: inkShared.tInkNoise },
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      fog: false,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    });
    this.mesh = new Mesh(this.geo, this.mat);
    this.mesh.name = 'fx.weather';
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = 7;
    this.mesh.visible = false;
  }

  /** Unknown ids mean clear air. `atOnce`: a new room starts with its weather. */
  set(id: string, atOnce = false): void {
    this.id = id;
    this.next = weatherLook(id) ?? null;
    if (atOnce) {
      this.strength = 0;
      this.take();
      this.strength = this.look ? 1 : 0;
    }
  }
  /** Direction of the wind (radians). */
  turn(dir: number): void {
    this.box.z = Math.cos(dir);
    this.box.w = Math.sin(dir);
  }

  private take(): void {
    const l = (this.look = this.next);
    if (!l) return;
    this.move.set(l.wind, l.fall, l.sway, l.sheets);
    this.shape.set(l.shape, l.len, l.wide, 0);
    this.tone.x = l.alpha;
    this.tone.y = l.dark;
    this.color.setHex(l.color);
  }

  update(dt: number, fx: number, fy: number, density: number): void {
    const settled = this.look === this.next;
    this.strength += ((settled && this.look ? 1 : 0) - this.strength) * (1 - Math.exp(-dt * (settled ? 1.6 : 4)));
    if (!settled && this.strength < 0.04) this.take();
    const n = this.look ? Math.min(MAX, Math.round(this.look.count * density)) : 0;
    this.geo.instanceCount = n;
    this.mesh.visible = n > 0 && this.strength > 0.02;
    if (!this.mesh.visible) return;
    this.clock = (this.clock + dt) % 3600;
    this.uClock.value = this.clock;
    this.box.x = fx;
    this.box.y = fy;
    this.shape.w = this.strength;
  }

  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}
