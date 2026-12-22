/**
 * CardBatch: every drawn sprite of the effect layer (particles, projectiles, impact stars, bolts) in ONE draw call.
 *
 * A card is spanned by an axis (half length, world space) and a half width across it, turned towards the camera, or
 * lying flat on the ground plane. Two rules make sure that effects never hide the fight:
 *   - `bias` > 0 pushes the DEPTH of a card away from the camera (never below the floor), so figures standing in a
 *     fire or a cloud stay in front of it while the drawing itself does not move;
 *   - cards write no depth, therefore the contour pass still inks the figures behind them.
 */
import { AddEquation, BufferAttribute, Color, CustomBlending, DoubleSide, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial } from 'three';
import type { InstancedBufferAttribute } from 'three';
import { inkShared } from '../ink/shared';
import { CELLS, ROWS, fxAtlas } from './atlas';
import { commitInstanced, dynamicInstanced } from './buffers';

const VERT = /* glsl */ `
attribute vec4 aPos;    // world xyz, depth bias (m, + = away from the camera)
attribute vec4 aAxis;   // half axis (world), signed half width: > 0 faces the camera, < 0 lies on the ground
attribute vec4 aColor;  // rgb (HDR), alpha
attribute vec4 aMisc;   // cell, cover, ink body 0..1, mirror (+1 / -1)
varying vec2 vUv;
varying vec4 vColor;
flat varying vec2 vMisc;
void main() {
  vec3 view = normalize(cameraPosition - aPos.xyz);
  vec3 ax = aAxis.xyz;
  vec3 side = aAxis.w < 0.0 ? cross(ax, vec3(0.0, 1.0, 0.0)) : cross(ax, view);
  float sl = length(side);
  side = sl > 1e-5 ? side / sl : vec3(1.0, 0.0, 0.0);
  vec3 world = aPos.xyz + ax * position.y + side * (position.x * abs(aAxis.w));
  vec4 clip = projectionMatrix * viewMatrix * vec4(world, 1.0);
  if (aPos.w != 0.0) {
    vec3 dir = normalize(world - cameraPosition);
    float s = aPos.w;
    if (s > 0.0) s = max(0.0, min(s, (world.y - 0.05) / max(-dir.y, 0.1)));
    vec4 moved = projectionMatrix * viewMatrix * vec4(world + dir * s, 1.0);
    clip.z = moved.z / moved.w * clip.w;
  }
  gl_Position = clip;
  float col = mod(aMisc.x, ${CELLS}.0);
  float row = floor(aMisc.x / ${CELLS}.0 + 0.001);
  vec2 uv = vec2(position.x * aMisc.w, -position.y) * 0.492 + 0.5;
  vUv = (vec2(col, row) + uv) / vec2(${CELLS}.0, ${ROWS}.0);
  vColor = aColor;
  vMisc = aMisc.yz;
}`;

const FRAG = /* glsl */ `
uniform sampler2D tPlate;
uniform vec3 uInk;
varying vec2 vUv;
varying vec4 vColor;
flat varying vec2 vMisc;
void main() {
  vec3 t = texture2D(tPlate, vUv).rgb;
  float cov = smoothstep(0.12, 0.62, t.r);
  if (cov < 0.01) discard;
  float inv = 1.0 / max(t.r, 0.05);
  float line = clamp(t.g * inv, 0.0, 1.0);
  float tone = clamp(t.b * inv / max(1.0 - line, 0.25), 0.0, 1.0);
  vec3 c = vColor.rgb;
  float m = max(max(c.r, c.g), c.b);
  vec3 shade = c * 0.26 + uInk * 0.4;
  vec3 hot = mix(c, vec3(1.0, 0.9, 0.62) * m, 0.6) * 1.3;
  vec3 col = tone < 0.62 ? mix(shade, c, smoothstep(0.22, 0.6, tone)) : mix(c, hot, smoothstep(0.62, 0.94, tone));
  // ink bodies (shadow, void): the flat is black, only the highest tone glows
  col = mix(col, uInk * 0.7 + c * smoothstep(0.66, 0.96, tone) * 1.2, vMisc.y);
  col = mix(col, uInk * 0.8, line);
  float a = cov * vColor.a;
  gl_FragColor = vec4(col * a, a * vMisc.x);
}`;

export class CardBatch {
  readonly mesh: Mesh;
  private readonly geo = new InstancedBufferGeometry();
  private readonly pos: InstancedBufferAttribute;
  private readonly axis: InstancedBufferAttribute;
  private readonly color: InstancedBufferAttribute;
  private readonly misc: InstancedBufferAttribute;
  private readonly tmp = new Color();
  private count = 0;
  private lastCount = 0;

  constructor(
    readonly capacity: number,
    renderOrder: number,
  ) {
    this.geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    this.pos = dynamicInstanced(this.geo, 'aPos', 4, capacity);
    this.axis = dynamicInstanced(this.geo, 'aAxis', 4, capacity);
    this.color = dynamicInstanced(this.geo, 'aColor', 4, capacity);
    this.misc = dynamicInstanced(this.geo, 'aMisc', 4, capacity);
    this.geo.instanceCount = 0;
    const mat = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { tPlate: { value: fxAtlas() }, uInk: inkShared.uInk },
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

  /**
   * Low-level push in sim coordinates (x, y, z = height). (ax, ay, az) = half axis in sim axes, `hw` = half width
   * (negative = lie flat). `mirror` -1 flips the drawing across its axis.
   */
  push(cell: number, x: number, y: number, z: number, ax: number, ay: number, az: number, hw: number, colorHex: number, intensity: number, alpha: number, cover = 1, dark = 0, bias = 0, mirror = 1): void {
    const i = this.count;
    if (i >= this.capacity) return;
    this.count = i + 1;
    const o = i * 4;
    const p = this.pos.array as Float32Array;
    p[o] = x;
    p[o + 1] = z;
    p[o + 2] = y;
    p[o + 3] = bias;
    const a = this.axis.array as Float32Array;
    a[o] = ax;
    a[o + 1] = az;
    a[o + 2] = ay;
    a[o + 3] = hw;
    const c = this.tmp.setHex(colorHex);
    const col = this.color.array as Float32Array;
    col[o] = c.r * intensity;
    col[o + 1] = c.g * intensity;
    col[o + 2] = c.b * intensity;
    col[o + 3] = alpha;
    const m = this.misc.array as Float32Array;
    m[o] = cell;
    m[o + 1] = cover;
    m[o + 2] = dark;
    m[o + 3] = mirror;
  }

  /** Upload what was pushed since the last call and start the next frame. */
  end(): void {
    const n = this.count;
    this.geo.instanceCount = n;
    this.mesh.visible = n > 0;
    commitInstanced(this.pos, n);
    commitInstanced(this.axis, n);
    commitInstanced(this.color, n);
    commitInstanced(this.misc, n);
    this.lastCount = n;
    this.count = 0;
  }

  /** Cards drawn in the last frame. */
  get used(): number {
    return this.lastCount;
  }

  dispose(): void {
    this.geo.dispose();
    (this.mesh.material as ShaderMaterial).dispose();
  }
}
