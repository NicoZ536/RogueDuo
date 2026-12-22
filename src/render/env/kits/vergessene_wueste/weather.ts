/**
 * Air of the desert: a storm of long horizontal strokes that can rise at any moment, dust that hangs in the light of
 * the halls, heat that trembles over the glass. One instanced draw call, moved in the vertex shader.
 */
import { BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NormalBlending, ShaderMaterial, Vector4 } from 'three';
import { inkShared } from '../../../ink/shared';
import { hash } from '../fluesterwald/growth';
import type { WaterLight } from '../versunkenes_reich/liquid';

const VERT = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform vec4 uFocus;     // x, z of the picture, phase of the wind
uniform vec4 uStorm;     // wind x, z, strength 0..1, heat 0..1
varying vec2 vUv;
varying vec2 vTone;
void main() {
  vec3 box = vec3( 30.0, 5.0, 22.0 );
  float sheet = step( 0.86, aSeed.w );
  vec2 w = uStorm.xy;
  float sp = ( 0.7 + aSeed.z * 0.6 ) * mix( 1.0, 0.62, sheet );
  vec2 q = aSeed.xy * box.xz + w * uFocus.z * sp * 15.0;
  q = mod( q - uFocus.xy + box.xz * 0.5, box.xz ) + uFocus.xy - box.xz * 0.5;
  float y = 0.12 + aSeed.z * aSeed.z * box.y * mix( 1.0, 0.4, sheet );
  y += sin( uFocus.z * 3.0 + aSeed.x * 40.0 ) * 0.16;
  vec3 p = vec3( q.x, y, q.y );
  vec3 dir = normalize( vec3( w.x, 0.05 * sin( aSeed.y * 30.0 ), w.y ) );
  vec3 side = normalize( cross( dir, normalize( cameraPosition - p ) ) );
  float len = mix( 1.6 + aSeed.w * 2.6, 6.5, sheet );
  float wid = mix( 0.018 + 0.02 * aSeed.z, 0.9, sheet );
  p += dir * ( position.y - 0.5 ) * len + side * position.x * wid;
  vUv = position.xy;
  vTone = vec2( aSeed.w, sheet );
  gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
}`;
const FRAG = /* glsl */ `
uniform sampler2D tInkNoise;
uniform vec3 uAmb;
uniform vec3 uKey;
uniform vec3 uInk;
uniform vec4 uStorm;
uniform vec4 uFocus;
varying vec2 vUv;
varying vec2 vTone;
void main() {
  float s = uStorm.z;
  float ends = smoothstep( 0.0, 0.3, vUv.y ) * ( 1.0 - smoothstep( 0.6, 1.0, vUv.y ) );
  vec3 pale = ( uAmb * 1.1 + uKey * 0.5 ) * vec3( 1.0, 0.83, 0.58 );
  if ( vTone.y > 0.5 ) {
    // a curtain of sand: parallel lines inside a torn band
    float n = texture2D( tInkNoise, vec2( vUv.y * 0.35 - uFocus.z * 0.5 + vTone.x * 7.0, vUv.x * 0.18 + vTone.x * 3.0 ) ).r;
    float ln = step( 0.5, fract( vUv.x * 5.0 + n * 1.6 ) );
    float body = smoothstep( 0.42, 0.56, n ) * ( 1.0 - smoothstep( 0.6, 1.0, abs( vUv.x ) ) ) * ends;
    gl_FragColor = vec4( pale * mix( 0.86, 1.05, ln ), body * ( 0.16 + 0.24 * ln ) * s );
  } else {
    float dark = step( 0.72, fract( vTone.x * 9.0 ) );
    gl_FragColor = vec4( mix( pale, uInk * 1.6, dark ), ends * ( dark > 0.5 ? 0.4 : 0.72 ) * s );
  }
  if ( gl_FragColor.a < 0.004 ) discard;
}`;

export class Sandstorm {
  readonly mesh: Mesh;
  /** Wind x / z, strength, -. */
  readonly state = new Vector4(1, 0.2, 0, 0);
  private to = 0;
  private readonly focus = new Vector4();
  private readonly geo = new InstancedBufferGeometry();
  private readonly mat: ShaderMaterial;

  constructor(count: number, light: WaterLight, wind: number) {
    this.state.x = Math.cos(wind);
    this.state.y = Math.sin(wind);
    this.geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
    const seed = new Float32Array(count * 4);
    for (let i = 0; i < seed.length; i++) seed[i] = hash(i * 2 + 91);
    this.geo.setAttribute('aSeed', new InstancedBufferAttribute(seed, 4));
    this.geo.instanceCount = count;
    this.mat = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uTime: inkShared.uTime, tInkNoise: inkShared.tInkNoise, uInk: inkShared.uInk, uFocus: { value: this.focus }, uStorm: { value: this.state }, uAmb: light.uAmb, uKey: light.uKey }, transparent: true, depthWrite: false, side: DoubleSide, blending: NormalBlending });
    this.mat.toneMapped = false;
    this.mesh = new Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 9;
    this.mesh.name = 'vw.storm';
    this.mesh.visible = false;
  }
  /** Strength 0..1 the air is heading for. */
  set(k: number): void {
    this.to = k;
  }
  get target(): number {
    return this.to;
  }
  turn(dir: number): void {
    this.state.x = Math.cos(dir);
    this.state.y = Math.sin(dir);
  }
  update(dt: number, fx: number, fy: number): void {
    const s = this.state;
    s.z += (this.to - s.z) * (1 - Math.exp(-Math.min(0.1, dt) * 1.8));
    this.mesh.visible = s.z > 0.01;
    this.focus.x = fx;
    this.focus.y = fy;
    this.focus.z += dt * (0.35 + s.z);
    if (this.focus.z > 4000) this.focus.z -= 4000;
  }
  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}
